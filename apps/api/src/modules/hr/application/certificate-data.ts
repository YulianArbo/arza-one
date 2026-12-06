import { CONTRACT_TYPES, contractTypeSchema } from '@arza/contracts';

import type { HrEmployee, Prisma } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday, nextBusinessCode, positionsById, toCalendarDate } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import { hrConflict } from './hr-support.js';

async function certificateSource(tx: TenantTransaction, employee: HrEmployee, issuedBy: string) {
  const [people, positions, contract, issuers] = await Promise.all([
    candidateParties(tx, [employee.partyId]),
    positionsById(tx, [employee.positionId]),
    tx.hrContract.findFirst({
      // El contrato registrado del personal que ya trabajaba también respalda el certificado (B51).
      where: { employeeId: employee.id, status: { in: ['signed', 'registered'] }, deletedAt: null },
      orderBy: [{ startsOn: 'desc' }, { id: 'desc' }],
    }),
    tx.hrEmployee.findFirst({
      where: { userId: issuedBy, status: 'active', deletedAt: null },
      select: { partyId: true },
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
  const issuer =
    issuers === null
      ? undefined
      : (await candidateParties(tx, [issuers.partyId])).get(issuers.partyId);
  return { person, position, contract, issuer };
}

export async function certificateData(
  tx: TenantTransaction,
  employee: HrEmployee,
  issuedBy: string,
  includeSalary: boolean,
  at: Date,
): Promise<{ code: string; data: Prisma.InputJsonObject }> {
  const { person, position, contract, issuer } = await certificateSource(tx, employee, issuedBy);
  const code = await nextBusinessCode(tx, 'hr.employment_certificate', at, {
    name: 'Certificados laborales',
    prefix: 'CER',
    padding: 4,
  });
  return {
    code,
    data: {
      numero: code,
      fecha_expedicion: bogotaToday(at),
      tipo: includeSalary ? 'Con salario' : 'Sin salario',
      solicitado_por: 'Colaborador',
      nombre: [person.firstName, person.lastName].filter(Boolean).join(' '),
      documento: [person.idType, person.idNumber].join(' '),
      vinculacion: 'labora',
      cargo: position.name,
      tipo_contrato: CONTRACT_TYPES[contractTypeSchema.parse(contract.type)],
      fecha_inicio: toCalendarDate(contract.startsOn),
      ...(includeSalary && { salario: contract.salary.toFixed(2) }),
      destinatario: 'A quien interese',
      elaboro:
        issuer === undefined
          ? 'Talento Humano'
          : [issuer.firstName, issuer.lastName].filter(Boolean).join(' '),
      verificado: true,
    },
  };
}
