import type { ChangeValue } from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  changeEmployeeDocument,
  renameEmployeeParty,
  replaceEmployeeBankAccount,
} from '../../party/index.js';
import { receiveSupport } from './employee-file-store.js';

// Aprobar un cambio de dato protegido lo aplica en la misma transacción (B51, E5.2): el nombre y
// el documento quedan en Terceros (decisión 36); la cuenta nueva queda pendiente de revisión en
// Terceros (decisión 37). El soporte del documento y el de la cuenta pasan a la historia laboral
// como versión nueva de su ítem (decisión 43).

export interface ApplyActor {
  readonly principal: Principal;
  readonly meta: RequestMeta;
  readonly at: Date;
}

export interface ApprovedChange {
  readonly employee: HrEmployee;
  readonly value: ChangeValue;
  readonly supportFileId: string | null;
  /** Quien pidió el cambio: el colaborador que subió el soporte. */
  readonly requestedBy: string;
}

async function fileSupport(
  tx: TenantTransaction,
  actor: ApplyActor,
  change: ApprovedChange,
  item: 'id_document' | 'bank_certificate',
): Promise<void> {
  if (change.supportFileId === null) return;
  const { tenantId, userId } = actor.principal;
  await receiveSupport(tx, { tenantId, userId, at: actor.at }, change.employee, {
    item,
    fileId: change.supportFileId,
    uploadedBy: change.requestedBy,
  });
}

export async function applyChange(
  tx: TenantTransaction,
  actor: ApplyActor,
  cipher: FieldCipher,
  change: ApprovedChange,
): Promise<void> {
  const { value } = change;
  const partyId = change.employee.partyId;
  switch (value.field) {
    case 'name':
      await renameEmployeeParty(tx, actor, partyId, {
        firstName: value.first_name,
        lastName: value.last_name,
      });
      return;
    case 'identification':
      await changeEmployeeDocument(tx, actor, partyId, {
        idType: value.id_type,
        idNumber: value.id_number,
      });
      await fileSupport(tx, actor, change, 'id_document');
      return;
    case 'bank_account':
      await replaceEmployeeBankAccount(tx, actor, cipher, partyId, {
        bank: value.bank,
        accountType: value.account_type,
        accountNumber: value.account_number,
      });
      await fileSupport(tx, actor, change, 'bank_certificate');
      return;
  }
}
