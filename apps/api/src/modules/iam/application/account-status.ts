import { Inject, Injectable } from '@nestjs/common';

import type { Prisma, User } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import { expireAllPendingLinks, revokeAllSessions } from '../infrastructure/accounts-store.js';
import { lockUser } from '../infrastructure/assignment-store.js';
import { selfAction, userNotFound, userStateInvalid } from './access-messages.js';
import {
  keepOnePlatformAdmin,
  recordStatusAlert,
  restoreAsInvited,
  type StatusActor,
} from './account-status-records.js';
import { InvitationUseCase } from './invitation.js';

interface StatusChange {
  readonly principal: Principal;
  readonly userId: string;
  readonly reason: string;
  readonly meta: RequestMeta;
}

/**
 * Inactivar y reactivar cuentas internas desde Administración → Usuarios (B51, E2). Inactivar
 * cierra sus sesiones; quien tiene ficha activa se retira desde Talento Humano. Reactivar devuelve
 * la misma cuenta como invitada y sin roles, y le envía una invitación nueva (decisiones 2 y 6).
 */
@Injectable()
export class AccountStatusUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(InvitationUseCase) private readonly invitations: InvitationUseCase,
  ) {}

  /** Inactiva la cuenta (iam.user.lock), cierra todas sus sesiones y vence sus enlaces. */
  async deactivate(change: StatusChange): Promise<void> {
    await this.onInternalUser(change, async (tx, user, by) => {
      if (user.status === 'inactive') throw userStateInvalid('La cuenta ya está inactiva.');
      if (user.positionManaged) {
        throw userStateInvalid(
          'La persona tiene ficha de colaborador activa. Registre el retiro en Talento Humano.',
        );
      }
      await keepOnePlatformAdmin(tx, user, by.at);
      await tx.user.update({ where: { id: user.id }, data: { status: 'inactive' } });
      const closed = await revokeAllSessions(tx, user.id, 'account_deactivated', by.at);
      const expired = await expireAllPendingLinks(tx, user.id, by.at);
      const changes = {
        status: { from: user.status, to: 'inactive' },
        reason: change.reason,
        sessions_closed: closed,
        links_expired: expired,
      };
      await this.record(tx, by, { userId: user.id, changes });
    });
  }

  /** Reactiva la cuenta (iam.user.reactivate) y le envía la invitación para entrar de nuevo. */
  async reactivate(change: StatusChange): Promise<void> {
    await this.onInternalUser(change, (tx, user, by) =>
      restoreAsInvited(tx, user, { ...by, reason: change.reason, cause: 'admin' }),
    );
    await this.invitations.notifyEmployeeInvitation(change.principal, change.meta, change.userId);
  }

  private async onInternalUser(
    change: StatusChange,
    work: (tx: TenantTransaction, user: User, by: StatusActor) => Promise<void>,
  ): Promise<void> {
    if (change.userId === change.principal.userId) throw selfAction();
    const by = {
      tenantId: change.principal.tenantId,
      actorId: change.principal.userId,
      meta: change.meta,
      at: this.clock.now(),
    };
    await this.database.withTenant(change.principal, async (tx) => {
      const user = await lockUser(tx, change.userId);
      if (user === null || user.kind === 'service') throw userNotFound();
      if (user.kind !== 'internal') {
        throw userStateInvalid('Las cuentas del portal las activa y desactiva su administrador.');
      }
      await work(tx, user, by);
    });
  }

  private async record(
    tx: TenantTransaction,
    by: StatusActor,
    event: { readonly userId: string; readonly changes: Prisma.InputJsonObject },
  ): Promise<void> {
    const { changes } = event;
    await recordAuditEvent(tx, {
      tenantId: by.tenantId,
      occurredAt: by.at,
      actor: { kind: 'user', id: by.actorId },
      action: 'iam.user.deactivate',
      entityType: 'iam_user',
      entityId: event.userId,
      result: 'success',
      changes,
      meta: by.meta,
    });
    await recordStatusAlert(tx, by, {
      type: 'iam.account.deactivated_by_admin',
      userId: event.userId,
    });
    await addOutboxEvent(tx, {
      tenantId: by.tenantId,
      actorId: by.actorId,
      occurredAt: by.at,
      eventType: 'iam.user.deactivated',
      payload: { id: event.userId, reason: 'admin' },
    });
  }
}
