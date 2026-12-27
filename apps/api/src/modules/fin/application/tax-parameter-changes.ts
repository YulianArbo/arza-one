import { Inject, Injectable } from '@nestjs/common';
import {
  taxValueProblem,
  type CorrectTaxParameterRequest,
  type CreateTaxParameterVersionRequest,
  type DecideTaxParameterRequest,
  type TaxGroup,
  type TaxUnit,
} from '@arza/contracts';

import type { FinTaxParameter } from '../../../generated/prisma/client.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import {
  bogotaToday,
  fromCalendarDate,
  previousValidTo,
  toCalendarDate,
  validFromProblem,
} from '../../core/index.js';
import {
  taxLabelRequired,
  taxParameterUnknown,
  taxTentative,
  taxValidFromInvalid,
} from './fin-messages.js';
import { recordInvalid, segregationRequired, statusInvalid } from './ledger-messages.js';
import { recordFinEvent, type FinActor } from './ledger-support.js';
import { approvedOf, proposerOf, rateText, versionsByKey, type Dated } from './tax-parameters.js';

// Cambios de los parámetros tributarios y laborales (B23 y B52, etapa 5). Una persona de Finanzas
// carga el valor y otra lo autoriza o lo rechaza; hasta entonces no rige. Al autorizarlo se cierra
// la vigencia anterior el día antes: ningún valor se sobrescribe.

const ENTITY = 'fin_tax_parameter';

interface Kind {
  readonly label: string;
  readonly groupKey: TaxGroup;
  readonly unit: TaxUnit;
  readonly annual: boolean;
}

/** Un parámetro existente conserva su nombre, grupo y unidad; uno nuevo los define. */
function kindOf(input: CreateTaxParameterVersionRequest, latest: Dated | undefined): Kind {
  if (latest !== undefined) {
    const { label, annual } = latest.row;
    const groupKey = latest.row.groupKey as TaxGroup;
    return { label: input.label ?? label, groupKey, unit: latest.row.unit as TaxUnit, annual };
  }
  if (input.label === null) throw taxLabelRequired();
  return { label: input.label, groupKey: input.group, unit: input.unit, annual: input.annual };
}

function assertValue(group: string, unit: string, rate: string): void {
  const problem = taxValueProblem(group as TaxGroup, unit as TaxUnit, rate);
  if (problem !== null) throw recordInvalid(problem.message);
}

/**
 * La fecha de inicio va después de la última autorizada. El IVA, además, empieza hoy o más
 * adelante porque cambia las cotizaciones; un decreto laboral puede cargarse días después del 1 de
 * enero desde el que rige.
 */
function assertStart(group: string, start: string, today: string, versions: Dated[]): void {
  const latest = approvedOf(versions)[0]?.validFrom ?? null;
  const problem = validFromProblem(start, group === 'vat' ? today : start, latest);
  if (problem !== null) throw taxValidFromInvalid(problem);
  const taken = versions.some(
    ({ row, validFrom }) => row.status === 'proposed' && validFrom === start,
  );
  if (taken) {
    throw statusInvalid('Ya hay un valor por autorizar para esa fecha. Corríjalo o rechácelo.');
  }
}

/** Los cambios de una misma clave se hacen de a uno. */
async function lockKey(tx: TenantTransaction, key: string): Promise<void> {
  const lock = `fin.tax_parameter:${key}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(core_current_tenant_id()::text || ${lock}, 0))`;
}

/** El valor por autorizar, con los demás de su clave, ya bloqueados. */
async function openProposal(
  tx: TenantTransaction,
  id: string,
): Promise<{ row: FinTaxParameter; versions: Dated[] }> {
  const found = await tx.finTaxParameter.findFirst({ where: { id, deletedAt: null } });
  if (found === null) throw taxParameterUnknown();
  await lockKey(tx, found.key);
  const versions = (await versionsByKey(tx, { key: found.key })).get(found.key) ?? [];
  const row = versions.find((version) => version.row.id === id)?.row;
  if (row?.status !== 'proposed') throw statusInvalid('Ese valor ya se autorizó o se rechazó.');
  return { row, versions };
}

/** Cierra la vigencia anterior el día antes de la nueva; su valor queda intacto. */
async function closePrevious(
  tx: TenantTransaction,
  latest: Dated | undefined,
  validFrom: string,
): Promise<string | null> {
  if (latest === undefined) return null;
  const previousTo = previousValidTo(validFrom);
  await tx.finTaxParameter.update({
    where: { id: latest.row.id },
    data: { validTo: fromCalendarDate(previousTo) },
  });
  return previousTo;
}

@Injectable()
export class TaxParameterChangesUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Carga un valor nuevo, por autorizar; si la clave es nueva, exige su nombre. */
  async propose(actor: FinActor, input: CreateTaxParameterVersionRequest): Promise<void> {
    const at = this.clock.now();
    const { tenantId, userId } = actor.principal;
    await this.database.withTenant(actor.principal, async (tx) => {
      await lockKey(tx, input.key);
      const versions = (await versionsByKey(tx, { key: input.key })).get(input.key) ?? [];
      const kind = kindOf(input, versions[0]);
      assertValue(kind.groupKey, kind.unit, input.rate);
      assertStart(kind.groupKey, input.valid_from, bogotaToday(at), versions);
      const created = await tx.finTaxParameter.create({
        data: {
          tenantId,
          key: input.key,
          ...kind,
          rate: input.rate,
          validFrom: fromCalendarDate(input.valid_from),
          legalBasis: input.legal_basis,
          tentative: input.tentative,
          status: 'proposed',
          proposedBy: userId,
        },
      });
      await recordTax(tx, actor, at, { verb: 'propose', event: 'proposed', row: created });
    });
  }

  /** Corrige un valor por autorizar; quien lo corrige pasa a ser quien lo cargó. */
  async correct(
    actor: FinActor,
    target: { readonly id: string; readonly version: number },
    input: CorrectTaxParameterRequest,
  ): Promise<void> {
    const at = this.clock.now();
    await this.database.withTenant(actor.principal, async (tx) => {
      const { row } = await openProposal(tx, target.id);
      assertValue(row.groupKey, row.unit, input.rate);
      const data = {
        rate: input.rate,
        legalBasis: input.legal_basis,
        tentative: input.tentative,
        proposedBy: actor.principal.userId,
      };
      const updated = await saveProposal(tx, target, data);
      const change = { verb: 'correct', event: 'proposed', row: updated, previous: row } as const;
      await recordTax(tx, actor, at, change);
    });
  }

  /** Autoriza o rechaza un valor cargado por otra persona. */
  async decide(
    actor: FinActor,
    target: { readonly id: string; readonly version: number },
    input: DecideTaxParameterRequest,
  ): Promise<void> {
    const at = this.clock.now();
    await this.database.withTenant(actor.principal, async (tx) => {
      const { row, versions } = await openProposal(tx, target.id);
      const decision = {
        decidedBy: actor.principal.userId,
        decidedAt: at,
        decisionNote: input.note,
      };
      if (input.decision === 'reject') {
        const rejected = await saveProposal(tx, target, { ...decision, status: 'rejected' });
        await recordTax(tx, actor, at, { verb: 'reject', event: 'rejected', row: rejected });
        return;
      }
      assertApprovable(actor, row, versions);
      const latest = approvedOf(versions)[0];
      const previousTo = await closePrevious(tx, latest, toCalendarDate(row.validFrom));
      const approved = await saveProposal(tx, target, { ...decision, status: 'approved' });
      const previous = latest?.row ?? null;
      const change = { verb: 'update', event: 'changed', row: approved, previous, previousTo };
      await recordTax(tx, actor, at, change);
    });
  }
}

function assertApprovable(actor: FinActor, row: FinTaxParameter, versions: Dated[]): void {
  if (proposerOf(row) === actor.principal.userId) throw segregationRequired('El valor');
  if (row.tentative) throw taxTentative();
  const start = toCalendarDate(row.validFrom);
  const earlier = versions.some(
    (version) => version.row.status === 'proposed' && version.validFrom < start,
  );
  if (earlier) {
    throw statusInvalid('Hay un valor anterior por autorizar. Autorícelo o rechácelo primero.');
  }
  const problem = validFromProblem(start, start, approvedOf(versions)[0]?.validFrom ?? null);
  if (problem !== null) throw taxValidFromInvalid(problem);
}

/** Guarda el valor por autorizar si nadie lo cambió desde que la persona lo vio. */
async function saveProposal(
  tx: TenantTransaction,
  target: { readonly id: string; readonly version: number },
  data: Partial<Omit<FinTaxParameter, 'rate'>> & { readonly rate?: string },
): Promise<FinTaxParameter> {
  const { count } = await tx.finTaxParameter.updateMany({
    where: { id: target.id, version: target.version, status: 'proposed', deletedAt: null },
    data,
  });
  if (count === 0) throw versionConflict();
  return tx.finTaxParameter.findUniqueOrThrow({ where: { id: target.id } });
}

/** Auditoría con el valor anterior y el nuevo, y el evento de la bandeja de salida. */
async function recordTax(
  tx: TenantTransaction,
  actor: FinActor,
  at: Date,
  change: {
    readonly verb: string;
    readonly event: string;
    readonly row: FinTaxParameter;
    readonly previous?: FinTaxParameter | null;
    readonly previousTo?: string | null;
  },
): Promise<void> {
  const { row, previous = null, previousTo = null } = change;
  const validFrom = toCalendarDate(row.validFrom);
  await recordFinEvent(tx, actor, at, {
    action: `finance.tax_parameter.${change.verb}`,
    event: `fin.tax.parameter.${change.event}`,
    entityType: ENTITY,
    entityId: row.id,
    payload: { key: row.key, valid_from: validFrom },
    changes: {
      key: row.key,
      label: row.label,
      unit: row.unit,
      rate: { from: previous === null ? null : rateText(previous), to: rateText(row) },
      valid_from: validFrom,
      previous_valid_to: previousTo,
      legal_basis: row.legalBasis,
      tentative: row.tentative,
      note: row.decisionNote,
    },
  });
}
