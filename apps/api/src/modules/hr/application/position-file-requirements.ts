import { Inject, Injectable } from '@nestjs/common';
import {
  FILE_ITEMS,
  type PositionFileRequirements,
  type UpdatePositionFileRequirements,
} from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { catalogLabels, isActiveCatalogCode, positionsById } from '../../core/index.js';
import { isOfficialItem } from '../domain/employee-file.js';
import { EXTRA_FILE_ITEMS } from './employee-file-store.js';
import { auditHr, hrInvalid, hrNotFound, type HrActor } from './hr-support.js';

// Soportes del expediente según el cargo (B51, E3): los ítems de RE-GTH-002 que no aplican, con su
// justificación, y los soportes adicionales de la lista de la empresa. Guardar reemplaza la lista
// completa del cargo; repetir la misma lista no cambia nada.

async function requirePosition(tx: TenantTransaction, positionId: string): Promise<void> {
  if ((await positionsById(tx, [positionId])).has(positionId)) return;
  throw hrNotFound('El cargo no existe.');
}

async function assertExtrasActive(tx: TenantTransaction, codes: readonly string[]): Promise<void> {
  for (const code of codes) {
    if (!(await isActiveCatalogCode(tx, EXTRA_FILE_ITEMS, code))) {
      throw hrInvalid(`El soporte adicional ${code} no está activo en la lista de la empresa.`);
    }
  }
}

async function readRequirements(
  tx: TenantTransaction,
  positionId: string,
): Promise<PositionFileRequirements> {
  const rows = await tx.hrPositionFileRequirement.findMany({
    where: { positionId, deletedAt: null },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  const labels = await catalogLabels(tx, EXTRA_FILE_ITEMS);
  return {
    not_applicable: rows.flatMap((row) =>
      row.kind === 'not_applicable' && isOfficialItem(row.item)
        ? [{ item: row.item, justification: row.justification ?? '', label: FILE_ITEMS[row.item] }]
        : [],
    ),
    additional: rows.flatMap((row) =>
      row.kind === 'additional'
        ? [{ code: row.item, label: labels.get(row.item) ?? row.item }]
        : [],
    ),
  };
}

async function replaceRequirements(
  tx: TenantTransaction,
  actor: HrActor,
  positionId: string,
  input: UpdatePositionFileRequirements,
): Promise<void> {
  await tx.hrPositionFileRequirement.updateMany({
    where: { positionId, deletedAt: null },
    data: { deletedAt: actor.at },
  });
  await tx.hrPositionFileRequirement.createMany({
    data: [
      ...input.not_applicable.map(({ item, justification }) => ({
        tenantId: actor.tenantId,
        positionId,
        item,
        kind: 'not_applicable',
        justification,
      })),
      ...input.additional.map((item) => ({
        tenantId: actor.tenantId,
        positionId,
        item,
        kind: 'additional',
        justification: null,
      })),
    ],
  });
}

@Injectable()
export class PositionFileRequirementsUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get(principal: Principal, positionId: string): Promise<PositionFileRequirements> {
    return this.database.withTenant(principal, async (tx) => {
      await requirePosition(tx, positionId);
      return readRequirements(tx, positionId);
    });
  }

  async replace(
    principal: Principal,
    meta: RequestMeta,
    positionId: string,
    input: UpdatePositionFileRequirements,
  ): Promise<PositionFileRequirements> {
    const actor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await requirePosition(tx, positionId);
      await assertExtrasActive(tx, input.additional);
      const before = await readRequirements(tx, positionId);
      await replaceRequirements(tx, actor, positionId, input);
      await auditHr(tx, actor, {
        action: 'hr.position.file_requirements',
        entityType: 'core_position',
        entityId: positionId,
        changes: {
          not_applicable: {
            from: before.not_applicable.map(({ item }) => item),
            to: input.not_applicable.map(({ item }) => item),
          },
          additional: {
            from: before.additional.map(({ code }) => code),
            to: [...input.additional],
          },
        },
      });
      return readRequirements(tx, positionId);
    });
  }
}
