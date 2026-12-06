import { FILE_ITEMS, type RegisterEmployee } from '@arza/contracts';

import { Prisma, type HrContract } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { fromCalendarDate } from '../../core/index.js';

// Registros que acompañan la ficha del personal que ya trabajaba (B51, E1): el contrato vigente
// «registrado», sin firma electrónica, y la lista del expediente con lo que ya se recibió.

/** El contrato vigente queda registrado, con su PDF si se adjuntó. */
export async function createRegisteredContract(
  tx: TenantTransaction,
  actor: { readonly tenantId: string; readonly userId: string },
  employeeId: string,
  input: RegisterEmployee,
  key: string,
): Promise<void> {
  await tx.hrContract.create({
    data: {
      tenantId: actor.tenantId,
      employeeId,
      type: input.contract_type,
      startsOn: fromCalendarDate(input.hire_date),
      endsOn: input.ends_on === null ? null : fromCalendarDate(input.ends_on),
      salaryBand: input.salary_band,
      salary: new Prisma.Decimal(input.salary),
      status: 'registered',
      documentId: input.contract_file_id,
      sentBy: actor.userId,
      requestKey: key,
    },
  });
}

/** La autorización de datos se recibe al registrar; el contrato, si se adjuntó su PDF. */
export async function createChecklist(
  tx: TenantTransaction,
  tenantId: string,
  employeeId: string,
  contractFileId: string | null,
): Promise<void> {
  await tx.hrFileChecklistItem.createMany({
    data: Object.keys(FILE_ITEMS).map((item) => {
      const contract = item === 'signed_contract' && contractFileId !== null;
      return {
        tenantId,
        employeeId,
        item,
        status: contract || item === 'data_authorization' ? 'received' : 'pending',
        documentId: contract ? contractFileId : null,
      };
    }),
  });
}

/** Contratos que el propio colaborador descarga: el firmado y el registrado con su PDF. */
export const OWN_CONTRACTS: ReadonlySet<string> = new Set(['signed', 'registered']);

/** PDF del contrato registrado, si se adjuntó; null para los demás contratos. */
export function registeredPdf(contract: Pick<HrContract, 'status' | 'documentId'>): string | null {
  return contract.status === 'registered' ? contract.documentId : null;
}
