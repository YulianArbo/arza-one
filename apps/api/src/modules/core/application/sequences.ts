import { Inject, Injectable } from '@nestjs/common';
import {
  ACCOUNT_NUMBER_SERIES,
  formatBusinessCode,
  type CreateSequenceRequest,
  type Sequence as SequenceView,
  type UpdateSequenceRequest,
} from '@arza/contracts';

import type { Sequence } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaYear } from '../domain/calendar-date.js';
import {
  NO_YEAR,
  openFirstYear,
  openPlain,
  openYear,
  raiseNextValue,
  takeNextValue,
  type PlainSequence,
} from '../infrastructure/sequence-store.js';
import { auditCore } from './core-audit.js';
import { codeTaken, recordNotFound, sequenceUnknown } from './core-messages.js';
import type { Versioned } from './records.js';

/**
 * Siguiente código de negocio de un tipo, como COT-2026-0001 (ADR-021). Se llama dentro de la
 * transacción del caso de uso que crea el registro: si esa transacción se revierte, el número no
 * se gasta. El año es el de Colombia; el primer código del año empieza en 1. Con la definición, el
 * tipo se crea la primera vez que se usa (B18), como los consecutivos sin año.
 */
export async function nextBusinessCode(
  tx: TenantTransaction,
  key: string,
  now: Date,
  definition?: Omit<PlainSequence, 'key'>,
): Promise<string> {
  const year = bogotaYear(now);
  let taken = await takeNextValue(tx, key, year);
  if (taken === null) {
    await openYear(tx, key, year);
    if (definition !== undefined) await openFirstYear(tx, { key, ...definition }, year);
    taken = await takeNextValue(tx, key, year);
  }
  if (taken === null) throw sequenceUnknown();
  return formatBusinessCode(taken.prefix, year, taken.value, taken.padding);
}

/**
 * Siguiente código de un consecutivo sin año, como PR-SGC-001 (B18, PR-SGC-001). El módulo que lo
 * usa lo define; se crea la primera vez. Igual que nextBusinessCode, va dentro de la transacción
 * que crea el registro: si se revierte, el número no se gasta.
 */
export async function nextPlainCode(
  tx: TenantTransaction,
  sequence: PlainSequence,
): Promise<string> {
  let taken = await takeNextValue(tx, sequence.key, NO_YEAR);
  if (taken === null) {
    await openPlain(tx, sequence);
    taken = await takeNextValue(tx, sequence.key, NO_YEAR);
  }
  if (taken === null) throw sequenceUnknown();
  return `${taken.prefix}-${String(taken.value).padStart(taken.padding, '0')}`;
}

/**
 * Deja el consecutivo sin año listo para seguir después de un número ya usado fuera de él, como
 * los códigos de la carga inicial del Listado Maestro (B19): si PR-SGC-007 ya existe, el siguiente
 * es PR-SGC-008. Nunca lo hace retroceder.
 */
export async function raisePlainSequence(
  tx: TenantTransaction,
  sequence: PlainSequence,
  used: number,
): Promise<void> {
  await openPlain(tx, sequence);
  await raiseNextValue(tx, sequence.key, used + 1);
}

const ACCOUNT_SERIES: readonly string[] = ACCOUNT_NUMBER_SERIES;

/** Serie de números de cuenta (U-0001, C-0001): se ve en la lista, pero no se edita (B49). */
function accountSeriesView(sequence: Sequence): SequenceView {
  const width = Math.max(sequence.padding, String(sequence.nextValue).length);
  return {
    id: sequence.id,
    key: sequence.key,
    name: sequence.name,
    prefix: sequence.prefix,
    year: sequence.year,
    padding: sequence.padding,
    next_value: sequence.nextValue,
    next_code: `${sequence.prefix}-${String(sequence.nextValue).padStart(width, '0')}`,
    editable: false,
    version: sequence.version,
  };
}

function sequenceView(sequence: Sequence): SequenceView {
  return {
    id: sequence.id,
    key: sequence.key,
    name: sequence.name,
    prefix: sequence.prefix,
    year: sequence.year,
    padding: sequence.padding,
    next_value: sequence.nextValue,
    next_code: formatBusinessCode(
      sequence.prefix,
      sequence.year,
      sequence.nextValue,
      sequence.padding,
    ),
    editable: true,
    version: sequence.version,
  };
}

function sequenceAudit(sequence: Sequence) {
  return { name: sequence.name, prefix: sequence.prefix, padding: sequence.padding };
}

async function findSequence(tx: TenantTransaction, id: string): Promise<Sequence> {
  const sequence = await tx.sequence.findFirst({ where: { id, yearly: true, deletedAt: null } });
  if (sequence === null) throw recordNotFound('El consecutivo');
  return sequence;
}

/** Tipos de consecutivo de la empresa. El siguiente número solo lo sube nextBusinessCode. */
@Injectable()
export class SequencesUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Cada tipo con su año más reciente y, al final, las series de cuentas, solo para consulta. Los
   * demás consecutivos sin año los administra su módulo.
   */
  async list(principal: Principal): Promise<SequenceView[]> {
    const [rows, accounts] = await this.database.withTenant(principal, async (tx) => [
      await tx.sequence.findMany({
        where: { yearly: true, deletedAt: null },
        orderBy: [{ key: 'asc' }, { year: 'desc' }],
      }),
      await tx.sequence.findMany({
        where: { key: { in: [...ACCOUNT_SERIES] }, deletedAt: null },
        orderBy: { key: 'asc' },
      }),
    ]);
    const latest = rows.filter((row, index) => rows[index - 1]?.key !== row.key);
    return [...latest.map(sequenceView), ...accounts.map(accountSeriesView)];
  }

  async create(
    principal: Principal,
    input: CreateSequenceRequest,
    meta: RequestMeta,
  ): Promise<string> {
    const at = this.clock.now();
    return this.database.withTenant(principal, async (tx) => {
      const reserved = ACCOUNT_SERIES.includes(input.key);
      if (reserved || (await tx.sequence.count({ where: { key: input.key } })) > 0) {
        throw codeTaken();
      }
      const sequence = await tx.sequence.create({
        data: {
          tenantId: principal.tenantId,
          key: input.key,
          name: input.name,
          prefix: input.prefix,
          padding: input.padding,
          year: bogotaYear(at),
        },
      });
      await auditCore(
        tx,
        { context: principal, meta, at },
        {
          action: 'core.sequence.create',
          entityType: 'sequence',
          entityId: sequence.id,
          changes: { key: sequence.key, year: sequence.year, ...sequenceAudit(sequence) },
        },
      );
      return sequence.id;
    });
  }

  /** Cambia el nombre, el prefijo o los dígitos del año más reciente; el número sigue igual. */
  async update(
    principal: Principal,
    target: Versioned,
    input: UpdateSequenceRequest,
    meta: RequestMeta,
  ): Promise<SequenceView> {
    const at = this.clock.now();
    return this.database.withTenant(principal, async (tx) => {
      const before = await findSequence(tx, target.id);
      const { count } = await tx.sequence.updateMany({
        where: { id: before.id, version: target.version },
        data: { name: input.name, prefix: input.prefix, padding: input.padding },
      });
      if (count === 0) throw versionConflict();
      const sequence = await findSequence(tx, before.id);
      await auditCore(
        tx,
        { context: principal, meta, at },
        {
          action: 'core.sequence.update',
          entityType: 'sequence',
          entityId: sequence.id,
          changes: changesBetween(sequenceAudit(before), sequenceAudit(sequence)),
        },
      );
      return sequenceView(sequence);
    });
  }
}
