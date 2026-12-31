import type { HrRef } from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  addDays,
  fromCalendarDate,
  orgUnitsById,
  positionsById,
  sitesById,
  toCalendarDate,
} from '../../core/index.js';
import { candidateParties } from '../../party/index.js';

// Lo que las pausas activas (B53) piden a Talento humano: quién trabajaba cada día, el cargo, el
// área y la sede de hoy, el documento para el registro y si alguien estaba ausente. De una ausencia
// solo se responde el día, nunca el tipo ni el motivo.

export interface SstPerson extends HrRef {
  /** Tipo y número de documento; null si la persona no lo tiene registrado. */
  readonly document: string | null;
}

export interface SstRosterEntry extends SstPerson {
  /** Su cuenta, para avisarle; null si no tiene. */
  readonly userId: string | null;
  readonly hiredOn: string;
  /** Último día laborado; null si sigue vinculado. */
  readonly leftOn: string | null;
}

async function peopleOf<T extends { readonly id: string; readonly partyId: string }>(
  tx: TenantTransaction,
  rows: readonly T[],
): Promise<{ readonly row: T; readonly person: SstPerson }[]> {
  const parties = await candidateParties(
    tx,
    rows.map(({ partyId }) => partyId),
  );
  return rows.map((row) => {
    const party = parties.get(row.partyId);
    const name = `${party?.firstName ?? ''} ${party?.lastName ?? ''}`.trim();
    const number = party?.idNumber ?? null;
    const document = number === null ? null : `${party?.idType ?? ''} ${number}`.trim();
    return { row, person: { id: row.id, name: name === '' ? 'Colaborador' : name, document } };
  });
}

/** Nombre y documento de los colaboradores, también los retirados, por su identificador. */
export async function sstPeopleById(
  tx: TenantTransaction,
  ids: readonly string[],
): Promise<Map<string, SstPerson>> {
  if (ids.length === 0) return new Map();
  const rows = await tx.hrEmployee.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, partyId: true },
  });
  return new Map((await peopleOf(tx, rows)).map(({ person }) => [person.id, person]));
}

/** Quienes trabajaron al menos un día entre las dos fechas, en orden alfabético. */
export async function sstRosterBetween(
  tx: TenantTransaction,
  from: string,
  to: string,
): Promise<SstRosterEntry[]> {
  const rows = await tx.hrEmployee.findMany({
    where: {
      status: { in: ['active', 'terminated'] },
      deletedAt: null,
      hireDate: { lte: fromCalendarDate(to) },
      OR: [{ terminationDate: null }, { terminationDate: { gte: fromCalendarDate(from) } }],
    },
    select: { id: true, partyId: true, userId: true, hireDate: true, terminationDate: true },
  });
  return (await peopleOf(tx, rows))
    .map(({ row, person }) => ({
      ...person,
      userId: row.userId,
      hiredOn: toCalendarDate(row.hireDate),
      leftOn: row.terminationDate === null ? null : toCalendarDate(row.terminationDate),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Días en que cada colaborador estuvo ausente con permiso aprobado, entre las dos fechas. */
export async function sstAbsencesBetween(
  tx: TenantTransaction,
  from: string,
  to: string,
): Promise<Map<string, ReadonlySet<string>>> {
  const leaves = await tx.hrLeaveRequest.findMany({
    where: {
      status: { in: ['approved', 'taken'] },
      deletedAt: null,
      startsOn: { lte: fromCalendarDate(to) },
      endsOn: { gte: fromCalendarDate(from) },
    },
    select: { employeeId: true, startsOn: true, endsOn: true },
  });
  const absences = new Map<string, Set<string>>();
  for (const leave of leaves) {
    const days = absences.get(leave.employeeId) ?? new Set<string>();
    const start = toCalendarDate(leave.startsOn);
    const end = toCalendarDate(leave.endsOn);
    for (let day = start < from ? from : start; day <= end && day <= to; day = addDays(day, 1)) {
      days.add(day);
    }
    absences.set(leave.employeeId, days);
  }
  return absences;
}

export interface SstWorkplace {
  readonly position: string;
  readonly area: string;
  /** null: Talento humano no ha indicado la sede. */
  readonly site: string | null;
}

/** Cargo principal, área y sede de hoy, con sus nombres, para dejarlos en el registro del día. */
export async function sstWorkplaceOf(
  tx: TenantTransaction,
  employeeId: string,
): Promise<SstWorkplace> {
  const employee = await tx.hrEmployee.findFirstOrThrow({
    where: { id: employeeId },
    select: { positionId: true, siteId: true },
  });
  const position = (await positionsById(tx, [employee.positionId])).get(employee.positionId);
  const unitId = position?.orgUnitId;
  const area = unitId === undefined ? undefined : (await orgUnitsById(tx, [unitId])).get(unitId);
  const { siteId } = employee;
  const site = siteId === null ? undefined : (await sitesById(tx, [siteId])).get(siteId);
  return {
    position: position?.name ?? 'Sin cargo',
    area: area?.name ?? 'Sin área',
    site: site?.name ?? null,
  };
}

/** Las vinculaciones de una persona en Terceros, para que SST responda por sus datos (B42). */
export async function sstEmployeeIdsOfParty(
  tx: TenantTransaction,
  partyId: string,
): Promise<string[]> {
  const rows = await tx.hrEmployee.findMany({ where: { partyId }, select: { id: true } });
  return rows.map(({ id }) => id);
}
