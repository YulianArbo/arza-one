import { Inject, Injectable } from '@nestjs/common';
import {
  laborContractListResponseSchema,
  laborContractSchema,
  type LaborContract,
  type LaborContractListQuery,
  type LaborContractListResponse,
} from '@arza/contracts';

import type { HrContract, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { employmentSignatureSnapshot } from '../../contract/index.js';
import { positionsById, toCalendarDate } from '../../core/index.js';
import { candidateParties, matchingPartyIds } from '../../party/index.js';

// Lista de contratos laborales con sus prórrogas y otrosíes (B52, etapa 4). La muestra Contratos a
// Talento Humano y a la Dirección. No lleva salarios: cada contrato se abre en la ficha, donde la
// consulta queda en la auditoría.

export const LABOR_CONTRACT_PARTS = {
  employee: true,
  amendments: { where: { deletedAt: null } },
} as const;

type Row = Prisma.HrContractGetPayload<{ include: typeof LABOR_CONTRACT_PARTS }>;

async function searchOf(
  tx: TenantTransaction,
  query: LaborContractListQuery,
): Promise<Prisma.HrContractWhereInput> {
  const filters: Prisma.HrContractWhereInput = {
    ...(query.type !== undefined && { type: query.type }),
    ...(query.status !== undefined && { status: query.status }),
  };
  if (query.q === undefined) return filters;
  const contains = { contains: query.q, mode: 'insensitive' } as const;
  const partyIds = await matchingPartyIds(tx, query.q);
  return {
    ...filters,
    OR: [
      { recordCode: contains },
      { amendments: { some: { code: contains, deletedAt: null } } },
      { employee: { partyId: { in: partyIds } } },
    ],
  };
}

/** Ya firmaron todos y el PDF quedó sellado, aunque falte vincular a la persona. */
async function statusOf(tx: TenantTransaction, contract: HrContract): Promise<string> {
  const { id, status, envelopeId } = contract;
  if (status !== 'in_signature' || envelopeId === null) return status;
  const signature = await employmentSignatureSnapshot(tx, { contractId: id, envelopeId });
  return signature?.sealStatus === 'ready' ? 'signed' : status;
}

export async function laborContractViews(
  tx: TenantTransaction,
  rows: readonly Row[],
): Promise<LaborContract[]> {
  const [people, positions] = await Promise.all([
    candidateParties(
      tx,
      rows.map(({ employee }) => employee.partyId),
    ),
    positionsById(
      tx,
      rows.map(({ employee }) => employee.positionId),
    ),
  ]);
  const statuses = new Map<string, string>();
  for (const row of rows) statuses.set(row.id, await statusOf(tx, row));
  const views = rows.map(({ employee, amendments, ...contract }) => {
    const person = people.get(employee.partyId);
    const name = [person?.firstName, person?.lastName].filter(Boolean).join(' ');
    return {
      id: contract.id,
      record_code: contract.recordCode,
      employee: { id: employee.id, name: name === '' ? 'Persona no disponible' : name },
      position: positions.get(employee.positionId)?.name ?? 'Cargo no disponible',
      type: contract.type,
      starts_on: toCalendarDate(contract.startsOn),
      ends_on: contract.endsOn === null ? null : toCalendarDate(contract.endsOn),
      status: statuses.get(contract.id) ?? contract.status,
      amendments: amendments
        .map(({ id, code, kind, status }) => ({ id, code, kind, status }))
        .sort((a, b) => a.code.localeCompare(b.code)),
    };
  });
  return laborContractSchema.array().parse(views);
}

@Injectable()
export class LaborContracts {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async list(
    principal: Principal,
    query: LaborContractListQuery,
  ): Promise<LaborContractListResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrContract.findMany({
        where: { deletedAt: null, AND: [await searchOf(tx, query)] },
        include: LABOR_CONTRACT_PARTS,
        orderBy: [{ startsOn: 'desc' }, { id: 'desc' }],
        take: query.limit + 1,
        ...(query.cursor !== undefined && { cursor: { id: query.cursor }, skip: 1 }),
      });
      const page = rows.slice(0, query.limit);
      return laborContractListResponseSchema.parse({
        data: await laborContractViews(tx, page),
        next_cursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
      });
    });
  }
}
