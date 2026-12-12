import type { Prisma } from '../../../generated/prisma/client.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { isActiveCatalogCode } from '../../core/index.js';
import { addBankAccount } from './bank-account-store.js';
import { auditOf, duplicateOnConflict } from './party-fields.js';
import { catalogValueInvalid, partyDuplicate, partyNotFound } from './party-messages.js';
import { auditParty, lockParty, type PartyActor } from './party-support.js';

// Cambios de datos protegidos que aprueba Talento Humano (B51, E5.2, decisiones 36 y 37). El
// nombre y el documento quedan en la ficha del tercero; la cuenta nueva queda pendiente y reemplaza
// la aprobada solo cuando otra persona la revisa, igual que una cuenta registrada en Terceros.

export interface PersonName {
  readonly firstName: string;
  readonly lastName: string;
}

export interface PersonDocument {
  readonly idType: string;
  readonly idNumber: string;
}

export interface EmployeeBankAccount {
  readonly bank: string;
  readonly accountType: string;
  readonly accountNumber: string;
}

async function updatePerson(
  tx: TenantTransaction,
  actor: PartyActor,
  partyId: string,
  data: Prisma.PartyUpdateInput,
): Promise<void> {
  await lockParty(tx, partyId);
  const before = await tx.party.findFirst({
    where: { id: partyId, kind: 'person', deletedAt: null, dataErasedAt: null },
  });
  if (before === null) throw partyNotFound('La persona en Terceros');
  const after = await tx.party.update({ where: { id: partyId }, data }).catch(duplicateOnConflict);
  await auditParty(tx, actor, {
    action: 'party.update',
    entityType: 'party',
    entityId: partyId,
    changes: changesBetween(auditOf(before), auditOf(after)),
  });
}

export async function renameEmployeeParty(
  tx: TenantTransaction,
  actor: PartyActor,
  partyId: string,
  name: PersonName,
): Promise<void> {
  await updatePerson(tx, actor, partyId, { firstName: name.firstName, lastName: name.lastName });
}

/** El tipo sigue activo en su catálogo y ningún otro tercero tiene ese documento. */
async function assertEmployeeDocument(
  tx: TenantTransaction,
  partyId: string,
  document: PersonDocument,
): Promise<void> {
  if (!(await isActiveCatalogCode(tx, 'identification_types', document.idType))) {
    throw catalogValueInvalid('El tipo de documento');
  }
  const taken = await tx.party.count({
    where: { idType: document.idType, idNumber: document.idNumber, NOT: { id: partyId } },
  });
  if (taken > 0) throw partyDuplicate();
}

export async function changeEmployeeDocument(
  tx: TenantTransaction,
  actor: PartyActor,
  partyId: string,
  document: PersonDocument,
): Promise<void> {
  await assertEmployeeDocument(tx, partyId, document);
  await updatePerson(tx, actor, partyId, {
    idType: document.idType,
    idNumber: document.idNumber,
  });
}

/** Registra la cuenta nueva pendiente de revisión; reemplaza la aprobada más reciente. */
export async function replaceEmployeeBankAccount(
  tx: TenantTransaction,
  actor: PartyActor,
  cipher: FieldCipher,
  partyId: string,
  account: EmployeeBankAccount,
): Promise<void> {
  await lockParty(tx, partyId);
  const approved = await tx.bankAccount.findFirst({
    where: { partyId, status: 'approved', deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  await addBankAccount(tx, actor, cipher, {
    partyId,
    ...account,
    replacesId: approved?.id ?? null,
  });
}
