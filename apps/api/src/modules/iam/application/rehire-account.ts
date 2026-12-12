import type { User } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { userStateInvalid } from './access-messages.js';
import { restoreAsInvited, type StatusActor } from './account-status-records.js';
import { emailTaken } from './invitation-messages.js';

// Reingreso de un colaborador (B51, E2, decisión 4): Talento Humano contrata o registra a una
// persona que ya tuvo cuenta. Se recupera la misma cuenta inactiva, sin roles; Administración se
// los asigna de nuevo.

const REHIRE_REASON = 'Reingreso del colaborador';

/** La persona que vuelve y el correo de trabajo con que se la contrata. */
export interface RehireTarget {
  readonly email: string;
  readonly partyId: string;
}

/**
 * Cuenta interna inactiva de la misma persona, si la hay. El correo de otra persona sigue ocupado;
 * si la persona tiene una cuenta inactiva con otro correo, se pide usar ese.
 */
export async function inactiveAccountFor(
  tx: TenantTransaction,
  target: RehireTarget,
): Promise<User | null> {
  const byEmail = await tx.user.findFirst({ where: { email: target.email, deletedAt: null } });
  if (byEmail?.status === 'inactive' && byEmail.kind === 'internal') {
    if (byEmail.partyId !== null && byEmail.partyId !== target.partyId) throw emailTaken();
    return byEmail;
  }
  const byPerson = await tx.user.findFirst({
    where: { partyId: target.partyId, kind: 'internal', status: 'inactive', deletedAt: null },
  });
  if (byPerson !== null && byEmail === null) {
    throw userStateInvalid(
      `La persona ya tiene una cuenta inactiva con el correo ${byPerson.email}. Use ese correo de trabajo para recuperar la misma cuenta.`,
    );
  }
  return null;
}

/** Devuelve la cuenta inactiva como invitada, sin roles, a nombre de quien registra el ingreso. */
export async function reactivateForRehire(
  tx: TenantTransaction,
  user: User,
  by: StatusActor,
): Promise<string> {
  await restoreAsInvited(tx, user, { ...by, reason: REHIRE_REASON, cause: 'rehire' });
  return user.id;
}
