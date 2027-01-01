import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateTrainingPartner,
  HrRef,
  TrainingPartner,
  TrainingPartnerStatus,
  UpdateTrainingPartner,
} from '@arza/contracts';

import type { HrTrainingPartner } from '../../../generated/prisma/client.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { contractParty, financeParties } from '../../party/index.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, lockKey, type HrActor } from './hr-support.js';
import { assertOwnFile, type VersionedTarget } from './wellbeing-support.js';

// Entidades aliadas (B53): un tercero ya registrado, sin repetir sus datos. El convenio vigente
// lleva su PDF y su fecha final; cuando la fecha pasa, queda vencido solo.

type Agreement = Pick<HrTrainingPartner, 'status' | 'agreementEndsOn'>;

export function partnerStatus(partner: Agreement, today: string): TrainingPartnerStatus {
  if (partner.status !== 'in_force' || partner.agreementEndsOn === null) return 'talking';
  return toCalendarDate(partner.agreementEndsOn) < today ? 'expired' : 'in_force';
}

/** Nombre de cada entidad, por el identificador de su registro aquí. */
export async function partnerRefs(
  tx: TenantTransaction,
  partners: readonly Pick<HrTrainingPartner, 'id' | 'partyId'>[],
): Promise<Map<string, HrRef>> {
  const parties = await financeParties(
    tx,
    partners.map(({ partyId }) => partyId),
  );
  return new Map(
    partners.map(({ id, partyId }) => [id, { id, name: parties.get(partyId)?.name ?? 'Entidad' }]),
  );
}

function dataOf(input: UpdateTrainingPartner) {
  const ends = input.agreement_ends_on;
  return {
    status: input.status,
    agreementFileId: input.agreement_file_id,
    agreementEndsOn: ends === null ? null : fromCalendarDate(ends),
  };
}

function auditOf(row: ReturnType<typeof dataOf> | HrTrainingPartner) {
  return {
    status: row.status,
    agreement_file_id: row.agreementFileId,
    agreement_ends_on: row.agreementEndsOn === null ? null : toCalendarDate(row.agreementEndsOn),
  };
}

@Injectable()
export class TrainingPartners {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<TrainingPartner[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrTrainingPartner.findMany({
        where: { deletedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 500,
      });
      const names = await partnerRefs(tx, rows);
      return rows.map((row) => ({
        id: row.id,
        party: { id: row.partyId, name: names.get(row.id)?.name ?? 'Entidad' },
        status: partnerStatus(row, today),
        agreement_file_id: row.agreementFileId,
        agreement_ends_on: auditOf(row).agreement_ends_on,
        version: row.version,
      }));
    });
  }

  async create(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: CreateTrainingPartner,
  ): Promise<string> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      // Hay una entidad por tercero: el tercero hace de llave y la petición no se repite.
      await lockKey(tx, `hr.training_partner:${actor.tenantId}:${input.party_id}`);
      const existing = await tx.hrTrainingPartner.findFirst({
        where: { partyId: input.party_id, deletedAt: null },
      });
      if (existing !== null) {
        if (existing.requestKey === key) return existing.id;
        throw hrConflict('Esa entidad ya está en la lista.');
      }
      if ((await contractParty(tx, input.party_id))?.isUsable !== true) {
        throw hrInvalid('El tercero no existe o no está disponible.');
      }
      await this.assertAgreement(tx, actor, principal, input, null);
      const row = await tx.hrTrainingPartner.create({
        data: {
          ...dataOf(input),
          tenantId: actor.tenantId,
          partyId: input.party_id,
          requestKey: key,
        },
      });
      await auditHr(tx, actor, {
        action: 'hr.training_partner.create',
        entityType: 'hr_training_partner',
        entityId: row.id,
        changes: { party_id: row.partyId, ...auditOf(row) },
      });
      return row.id;
    });
  }

  async update(
    principal: Principal,
    meta: RequestMeta,
    target: VersionedTarget,
    input: UpdateTrainingPartner,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.hrTrainingPartner.findFirst({
        where: { id: target.id, deletedAt: null },
      });
      if (row === null) throw hrNotFound('La entidad no existe.');
      await this.assertAgreement(tx, actor, principal, input, row);
      const data = dataOf(input);
      const updated = await tx.hrTrainingPartner.updateMany({
        where: { id: row.id, version: target.version },
        data,
      });
      if (updated.count !== 1) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.training_partner.update',
        entityType: 'hr_training_partner',
        entityId: row.id,
        changes: changesBetween(auditOf(row), auditOf(data)),
      });
    });
  }

  /** El PDF que no cambió no se vuelve a exigir: pudo subirlo otra persona. */
  private async assertAgreement(
    tx: TenantTransaction,
    actor: HrActor,
    principal: Principal,
    input: UpdateTrainingPartner,
    before: HrTrainingPartner | null,
  ): Promise<void> {
    const { agreement_file_id: file, agreement_ends_on: ends } = input;
    const same = before !== null && auditOf(before).agreement_ends_on === ends;
    if (input.status === 'in_force' && !same && ends !== null && ends < bogotaToday(actor.at)) {
      throw hrInvalid('Un convenio vigente no puede tener una fecha final que ya pasó.');
    }
    if (file !== null && file !== before?.agreementFileId) {
      await assertOwnFile(tx, principal, file, 'pdf');
    }
  }
}
