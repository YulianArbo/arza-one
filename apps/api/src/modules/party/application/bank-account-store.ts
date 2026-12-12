import { v7 as uuidv7 } from 'uuid';

import type { BankAccount } from '../../../generated/prisma/client.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { isActiveCatalogCode } from '../../core/index.js';
import { catalogValueInvalid, partyNotFound } from './party-messages.js';
import { auditParty, type PartyActor } from './party-support.js';

// Registro de cuentas bancarias: lo comparten la ficha del tercero y el cambio de cuenta que
// aprueba Talento Humano (B51, E5.2). La cuenta nace pendiente y solo sirve para pagos cuando
// otra persona la aprueba.

export function cipherContext(tenantId: string, accountId: string): string {
  return `pty_bank_accounts:${tenantId}:${accountId}`;
}

/** Lo que la auditoría guarda de una cuenta: nunca el número. */
export function accountAudit(account: BankAccount): Record<string, string | null> {
  return {
    party_id: account.partyId,
    bank: account.bank,
    account_type: account.accountType,
    last4: account.accountLast4,
    status: account.status,
    replaces_id: account.replacesId,
  };
}

export async function findAccount(
  tx: TenantTransaction,
  partyId: string,
  id: string,
): Promise<BankAccount> {
  const account = await tx.bankAccount.findFirst({ where: { id, partyId, deletedAt: null } });
  if (account === null) throw partyNotFound('La cuenta bancaria');
  return account;
}

/** La cuenta que se reemplaza es una aprobada del mismo tercero. */
export async function assertReplaceable(
  tx: TenantTransaction,
  partyId: string,
  id: string | null,
): Promise<void> {
  if (id === null) return;
  const account = await findAccount(tx, partyId, id);
  if (account.status !== 'approved') throw partyNotFound('La cuenta aprobada que se reemplaza');
}

export interface NewBankAccount {
  readonly partyId: string;
  readonly bank: string;
  readonly accountType: string;
  readonly accountNumber: string;
  readonly replacesId: string | null;
}

/** Guarda la cuenta pendiente con el número cifrado y deja el evento de auditoría. */
export async function addBankAccount(
  tx: TenantTransaction,
  actor: PartyActor,
  cipher: FieldCipher,
  input: NewBankAccount,
): Promise<string> {
  if (!(await isActiveCatalogCode(tx, 'banks', input.bank))) {
    throw catalogValueInvalid('El banco');
  }
  const { tenantId } = actor.principal;
  const id = uuidv7();
  const account = await tx.bankAccount.create({
    data: {
      id,
      tenantId,
      partyId: input.partyId,
      bank: input.bank,
      accountType: input.accountType,
      accountNumberEncrypted: cipher.encrypt(input.accountNumber, cipherContext(tenantId, id)),
      accountLast4: input.accountNumber.slice(-4),
      replacesId: input.replacesId,
    },
  });
  await auditParty(tx, actor, {
    action: 'party.bank_account.create',
    entityType: 'party_bank_account',
    entityId: account.id,
    changes: accountAudit(account),
  });
  return account.id;
}
