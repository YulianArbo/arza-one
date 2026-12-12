import { CONTRACT_TYPES, contractTypeSchema, type CertificateOrigin } from '@arza/contracts';

import type { HrEmployee, Prisma } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, nextBusinessCode, positionsById, toCalendarDate } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { hrConflict } from './hr-support.js';

// Datos del certificado laboral FT-GTH-096. Para quien ya se retiró, el texto va en pasado
// («laboró», hasta la fecha de retiro); la tabla de cargos sale del historial de cargos principales
// (B51, E5.1, decisión 33).

export interface CertificateOptions {
  readonly includeSalary: boolean;
  readonly origin: CertificateOrigin;
  readonly addressee: string | null;
}

/** Ya se retiró: su ficha quedó «Retirado» con la fecha del último día. */
export function isPast(employee: Pick<HrEmployee, 'status' | 'terminationDate'>): boolean {
  return employee.status === 'terminated' && employee.terminationDate !== null;
}

async function primaryHistory(tx: TenantTransaction, employeeId: string) {
  const rows = await tx.hrPositionAssignment.findMany({
    where: { employeeId, kind: 'primary', deletedAt: null },
    orderBy: [{ startsOn: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  const names = await positionsById(tx, [...new Set(rows.map((row) => row.positionId))]);
  return rows.map((row) => ({
    cargo: names.get(row.positionId)?.name ?? '',
    desde: toCalendarDate(row.startsOn),
    hasta: row.endsOn === null ? '' : toCalendarDate(row.endsOn),
  }));
}

async function issuerName(tx: TenantTransaction, issuedBy: string): Promise<string> {
  const issuer = await tx.hrEmployee.findFirst({
    where: { userId: issuedBy, status: 'active', deletedAt: null },
    select: { partyId: true },
  });
  const person =
    issuer === null
      ? undefined
      : (await candidateParties(tx, [issuer.partyId])).get(issuer.partyId);
  return person === undefined
    ? 'Talento Humano'
    : [person.firstName, person.lastName].filter(Boolean).join(' ');
}

async function certificateSource(tx: TenantTransaction, employee: HrEmployee) {
  const [people, positions, contract] = await Promise.all([
    candidateParties(tx, [employee.partyId]),
    positionsById(tx, [employee.positionId]),
    tx.hrContract.findFirst({
      // El contrato registrado del personal que ya trabajaba también respalda el certificado (B51).
      where: { employeeId: employee.id, status: { in: ['signed', 'registered'] }, deletedAt: null },
      orderBy: [{ startsOn: 'desc' }, { id: 'desc' }],
    }),
  ]);
  const person = people.get(employee.partyId);
  const position = positions.get(employee.positionId);
  if (
    person === undefined ||
    person.idNumber === null ||
    person.idType === null ||
    position === undefined ||
    contract === null
  ) {
    throw hrConflict(
      'Complete la identificación, el cargo y el contrato firmado antes de expedir.',
    );
  }
  return { person, position, contract };
}

export async function certificateData(
  tx: TenantTransaction,
  employee: HrEmployee,
  issuedBy: string,
  options: CertificateOptions,
  at: Date,
): Promise<{ code: string; data: Prisma.InputJsonObject }> {
  const { person, position, contract } = await certificateSource(tx, employee);
  const code = await nextBusinessCode(tx, 'hr.employment_certificate', at, {
    name: 'Certificados laborales',
    prefix: 'CER',
    padding: 4,
  });
  const past = isPast(employee);
  return {
    code,
    data: {
      numero: code,
      fecha_expedicion: bogotaToday(at),
      tipo: options.includeSalary ? 'Con salario' : 'Sin salario',
      solicitado_por: options.origin === 'offboarding' ? 'Terminación del contrato' : 'Colaborador',
      nombre: [person.firstName, person.lastName].filter(Boolean).join(' '),
      documento: [person.idType, person.idNumber].join(' '),
      vinculacion: past ? 'laboró' : 'labora',
      cargo: position.name,
      tipo_contrato: CONTRACT_TYPES[contractTypeSchema.parse(contract.type)],
      fecha_inicio: toCalendarDate(contract.startsOn),
      ...(past && employee.terminationDate !== null
        ? { fecha_fin: toCalendarDate(employee.terminationDate) }
        : {}),
      ...(options.includeSalary && { salario: contract.salary.toFixed(2) }),
      cargos: await primaryHistory(tx, employee.id),
      destinatario: options.addressee ?? 'A quien interese',
      elaboro: await issuerName(tx, issuedBy),
      verificado: true,
    },
  };
}
