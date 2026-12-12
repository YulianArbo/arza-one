import type { HrContractAmendment, Prisma } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { applyPrimaryChange } from './position-changes.js';

// Lo que cambia una prórroga u otrosí firmado al aplicarse (B51, E4.2, decisión 22): la fecha de
// terminación del contrato, el cargo principal con su salario y banda, o la modalidad de trabajo.
// Devuelve lo que había, para el historial de la modificación.

type Previous = Pick<
  Prisma.HrContractAmendmentUpdateManyMutationInput,
  | 'previousEndsOn'
  | 'previousPositionId'
  | 'previousSalaryBand'
  | 'previousSalary'
  | 'previousWorkMode'
>;

const SYSTEM = { userId: null, meta: null } as const;

async function extend(tx: TenantTransaction, row: HrContractAmendment): Promise<Previous> {
  const contract = await tx.hrContract.findFirstOrThrow({ where: { id: row.contractId } });
  await tx.hrContract.update({ where: { id: contract.id }, data: { endsOn: row.newEndsOn } });
  return { previousEndsOn: contract.endsOn };
}

async function changeWorkMode(
  tx: TenantTransaction,
  row: HrContractAmendment,
  workMode: string,
): Promise<Previous> {
  if (row.newWorkMode === null) throw new Error('Otrosí de modalidad sin la modalidad nueva.');
  await tx.hrEmployee.update({
    where: { id: row.employeeId },
    data: { workMode: row.newWorkMode },
  });
  return { previousWorkMode: workMode };
}

async function changePositionSalary(
  tx: TenantTransaction,
  at: Date,
  row: HrContractAmendment,
  context: { readonly positionId: string; readonly on: string },
): Promise<Previous> {
  const contract = await tx.hrContract.findFirstOrThrow({ where: { id: row.contractId } });
  if (row.newPositionId === null || row.newSalary === null || row.newSalaryBand === null) {
    throw new Error('Otrosí de cargo y salario sin sus valores nuevos.');
  }
  await tx.hrContract.update({
    where: { id: contract.id },
    data: { salary: row.newSalary, salaryBand: row.newSalaryBand },
  });
  await applyPrimaryChange(
    tx,
    { tenantId: row.tenantId, at, ...SYSTEM },
    {
      employeeId: row.employeeId,
      positionId: row.newPositionId,
      startsOn: context.on,
      reason: `Otrosí ${row.code}`,
    },
  );
  return {
    previousPositionId: context.positionId,
    previousSalaryBand: contract.salaryBand,
    previousSalary: contract.salary,
  };
}

/** Aplica el cambio; null si el colaborador ya no está vinculado y no se aplica. */
export async function applyAmendment(
  tx: TenantTransaction,
  at: Date,
  row: HrContractAmendment,
  on: string,
): Promise<Previous | null> {
  const employee = await tx.hrEmployee.findFirst({
    where: { id: row.employeeId, deletedAt: null },
    select: { status: true, positionId: true, workMode: true },
  });
  if (employee?.status !== 'active') return null;
  if (row.kind === 'extension') return extend(tx, row);
  if (row.kind === 'work_mode') return changeWorkMode(tx, row, employee.workMode);
  return changePositionSalary(tx, at, row, { positionId: employee.positionId, on });
}
