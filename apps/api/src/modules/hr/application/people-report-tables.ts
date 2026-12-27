import {
  CONTRACT_AMENDMENT_KINDS,
  CONTRACT_AMENDMENT_STATUS,
  CONTRACT_TYPES,
  EMPLOYMENT_CONTRACT_STATUS,
  NOVELTY_SOURCES,
  NOVELTY_UNITS,
  REPORT_MAX_ROWS,
  WORK_MODES,
  type ReportRange,
} from '@arza/contracts';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  dateFilter,
  positionsById,
  sitesById,
  toCalendarDate,
  type ReportTable,
} from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { laborContractViews, LABOR_CONTRACT_PARTS } from './labor-contracts.js';
import { closedNoveltyRows } from './payroll-periods.js';

// Filas de los reportes de Talento Humano. El de personal lleva lo mínimo para identificar a cada
// persona en la empresa: sin salario, datos personales de contacto ni información de salud.

const TAKE = REPORT_MAX_ROWS + 1;

function labelOf(labels: Readonly<Record<string, string>>, value: string): string {
  return labels[value] ?? value;
}

const STAFF_COLUMNS: ReportTable['columns'] = [
  { header: 'Nombre' },
  { header: 'Tipo de documento' },
  { header: 'Documento' },
  { header: 'Cargo' },
  { header: 'Fecha de ingreso', kind: 'date' },
  { header: 'Tipo de contrato' },
  { header: 'Modalidad' },
  { header: 'Sede' },
  { header: 'Correo corporativo' },
];

export async function staffTable(tx: TenantTransaction): Promise<ReportTable> {
  const employees = await tx.hrEmployee.findMany({
    where: { status: 'active', deletedAt: null },
    orderBy: [{ hireDate: 'asc' }, { id: 'asc' }],
    take: TAKE,
  });
  const [people, positions, sites] = await Promise.all([
    candidateParties(
      tx,
      employees.map(({ partyId }) => partyId),
    ),
    positionsById(
      tx,
      employees.map(({ positionId }) => positionId),
    ),
    sitesById(
      tx,
      employees.flatMap(({ siteId }) => siteId ?? []),
    ),
  ]);
  return {
    columns: STAFF_COLUMNS,
    rows: employees.map((employee) => {
      const person = people.get(employee.partyId);
      return [
        [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Colaborador',
        person?.idType ?? null,
        person?.idNumber ?? null,
        positions.get(employee.positionId)?.name ?? null,
        toCalendarDate(employee.hireDate),
        labelOf(CONTRACT_TYPES, employee.contractType),
        labelOf(WORK_MODES, employee.workMode),
        sites.get(employee.siteId ?? '')?.name ?? 'Todas las sedes',
        employee.workEmail,
      ];
    }),
  };
}

const LABOR_CONTRACT_COLUMNS: ReportTable['columns'] = [
  { header: 'Colaborador' },
  { header: 'Cargo' },
  { header: 'Código' },
  { header: 'Documento' },
  { header: 'Tipo de contrato' },
  { header: 'Inicio', kind: 'date' },
  { header: 'Terminación', kind: 'date' },
  { header: 'Estado' },
];

/** Un renglón por contrato y uno por cada prórroga u otrosí. */
export async function laborContractsTable(
  tx: TenantTransaction,
  range: ReportRange,
): Promise<ReportTable> {
  const contracts = await tx.hrContract.findMany({
    where: { deletedAt: null, startsOn: dateFilter(range) },
    include: LABOR_CONTRACT_PARTS,
    orderBy: [{ startsOn: 'asc' }, { id: 'asc' }],
    take: TAKE,
  });
  const views = await laborContractViews(tx, contracts);
  return {
    columns: LABOR_CONTRACT_COLUMNS,
    rows: views.flatMap((view) => {
      const who = [view.employee.name, view.position];
      const type = labelOf(CONTRACT_TYPES, view.type);
      return [
        [
          ...who,
          view.record_code,
          'Contrato',
          type,
          view.starts_on,
          view.ends_on,
          labelOf(EMPLOYMENT_CONTRACT_STATUS, view.status),
        ],
        ...view.amendments.map((amendment) => [
          ...who,
          amendment.code,
          labelOf(CONTRACT_AMENDMENT_KINDS, amendment.kind),
          type,
          null,
          null,
          labelOf(CONTRACT_AMENDMENT_STATUS, amendment.status),
        ]),
      ];
    }),
  };
}

/** Novedades del mes cerrado (RE-GTH-003), las mismas del archivo para el software de nómina. */
export async function payrollTable(tx: TenantTransaction, period: string): Promise<ReportTable> {
  const rows = await closedNoveltyRows(tx, period);
  return {
    columns: [
      { header: 'Documento' },
      { header: 'Colaborador' },
      { header: 'Código' },
      { header: 'Concepto' },
      { header: 'Cantidad', kind: 'number' },
      { header: 'Unidad' },
      { header: 'Valor', kind: 'money' },
      { header: 'Desde', kind: 'date' },
      { header: 'Hasta', kind: 'date' },
      { header: 'Origen' },
      { header: 'Observación' },
    ],
    rows: rows.map((row) => [
      row.idNumber,
      row.employee,
      row.concept,
      row.conceptLabel,
      row.quantity,
      NOVELTY_UNITS[row.unit],
      row.amount,
      row.startsOn,
      row.endsOn,
      NOVELTY_SOURCES[row.source],
      row.note,
    ]),
  };
}
