import { RECORD_SECTIONS, type EmployeeDetail, type RecordSection } from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { orgUnitsById, positionsById } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';

// Encabezado de la ficha (B52): el documento, el área y las pestañas que nadie ha diligenciado.

export type RecordHeader = Pick<EmployeeDetail, 'document' | 'area' | 'pending_sections'>;

async function areaOf(tx: TenantTransaction, positionId: string): Promise<string | null> {
  const position = (await positionsById(tx, [positionId])).get(positionId);
  if (position === undefined) return null;
  return (await orgUnitsById(tx, [position.orgUnitId])).get(position.orgUnitId)?.name ?? null;
}

export async function recordHeader(tx: TenantTransaction, row: HrEmployee): Promise<RecordHeader> {
  const person = (await candidateParties(tx, [row.partyId])).get(row.partyId);
  const saved = await tx.hrEmployeeRecordSection.findMany({
    where: { employeeId: row.id, deletedAt: null },
    select: { section: true },
  });
  const done = new Set(saved.map(({ section }) => section));
  if (row.personalDetails !== null) done.add('personal');
  const sections = Object.keys(RECORD_SECTIONS) as RecordSection[];
  const number = person?.idNumber ?? null;
  return {
    document: number === null ? null : `${person?.idType ?? ''} ${number}`.trim(),
    area: await areaOf(tx, row.positionId),
    pending_sections: sections.filter((section) => !done.has(section)),
  };
}
