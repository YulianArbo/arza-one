import { Inject, Injectable } from '@nestjs/common';
import {
  IN_APP_OPTIONAL_KINDS,
  NOTIFICATION_KIND_KEYS,
  NOTIFICATION_KINDS,
  notificationKindSchema,
  PLATFORM_ONLY_KINDS,
  type Notification as NotificationView,
  type NotificationKind,
  type NotificationListResponse,
  type NotificationPreferences,
  type UpdateNotificationPreferencesRequest,
} from '@arza/contracts';

import type { Notification, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { auditNtf } from './ntf-audit.js';
import { notificationNotFound } from './ntf-messages.js';
import { currentTemplates } from './templates.js';

// Centro de avisos y preferencias de cada persona (B16). Cada quien ve solo sus avisos, y solo
// desde el momento de su entrega: un aviso diferido no aparece antes del inicio de la jornada.

function delivered(userId: string, now: Date): Prisma.NotificationWhereInput {
  return { userId, deletedAt: null, deliverAt: { lte: now } };
}

function notificationView(row: Notification): NotificationView {
  return {
    id: row.id,
    kind: notificationKindSchema.parse(row.kind),
    title: row.title,
    body: row.body,
    link: row.link,
    delivered_at: row.deliverAt.toISOString(),
    read_at: row.readAt?.toISOString() ?? null,
  };
}

type Channel = 'email' | 'in_app';

/** Los avisos «persona:tipo» que cada quien apagó en ese canal. */
export async function disabledKinds(
  tx: TenantTransaction,
  userIds: readonly string[],
  channel: Channel,
): Promise<Set<string>> {
  const rows = await tx.notificationPreference.findMany({
    where: { userId: { in: [...userIds] }, channel, enabled: false, deletedAt: null },
    select: { userId: true, eventKey: true },
  });
  return new Set(rows.map((row) => `${row.userId}:${row.eventKey}`));
}

interface PreferenceChange {
  readonly kind: NotificationKind;
  readonly channel: Channel;
  readonly enabled: boolean;
}

/** Lo que cambia frente a lo guardado. Se ignora lo que ese aviso no permite elegir. */
function changesOf(
  before: NotificationPreferences,
  input: UpdateNotificationPreferencesRequest,
): PreferenceChange[] {
  const current = new Map(before.items.map((item) => [item.kind, item]));
  return input.items.flatMap(({ kind, email, in_app: inApp }): PreferenceChange[] => {
    const saved = current.get(kind);
    if (saved === undefined) return [];
    const byEmail = email !== saved.email && !PLATFORM_ONLY_KINDS.includes(kind);
    const inPlatform = inApp !== undefined && saved.in_app !== undefined && inApp !== saved.in_app;
    return [
      ...(byEmail ? [{ kind, channel: 'email' as const, enabled: email }] : []),
      ...(inPlatform ? [{ kind, channel: 'in_app' as const, enabled: inApp }] : []),
    ];
  });
}

async function savePreference(
  tx: TenantTransaction,
  { tenantId, userId }: Principal,
  { kind, channel, enabled }: PreferenceChange,
): Promise<void> {
  await tx.notificationPreference.upsert({
    where: { tenantId_userId_eventKey_channel: { tenantId, userId, eventKey: kind, channel } },
    create: { tenantId, userId, eventKey: kind, channel, enabled },
    update: { enabled },
  });
}

@Injectable()
export class NotificationsUseCase {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(
    principal: Principal,
    query: { readonly unread?: boolean | undefined; readonly limit: number },
  ): Promise<NotificationListResponse> {
    const visible = delivered(principal.userId, this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const [rows, unread] = await Promise.all([
        tx.notification.findMany({
          where: query.unread === true ? { ...visible, readAt: null } : visible,
          orderBy: [{ deliverAt: 'desc' }, { id: 'desc' }],
          take: query.limit,
        }),
        tx.notification.count({ where: { ...visible, readAt: null } }),
      ]);
      return { items: rows.map(notificationView), unread_count: unread };
    });
  }

  /** Marca el aviso como leído. Si ya lo estaba, no cambia nada. */
  async markRead(principal: Principal, id: string, meta: RequestMeta): Promise<void> {
    const now = this.clock.now();
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.notification.findFirst({
        where: { id, ...delivered(principal.userId, now) },
      });
      if (row === null) throw notificationNotFound();
      if (row.readAt !== null) return;
      await tx.notification.update({ where: { id }, data: { readAt: now } });
      await auditNtf(
        tx,
        { ...principal, meta, at: now },
        {
          action: 'ntf.notification.read',
          entityType: 'ntf_notification',
          entityId: id,
          changes: { read_at: now.toISOString() },
        },
      );
    });
  }

  async markAllRead(principal: Principal, meta: RequestMeta): Promise<void> {
    const now = this.clock.now();
    await this.database.withTenant(principal, async (tx) => {
      const { count } = await tx.notification.updateMany({
        where: { ...delivered(principal.userId, now), readAt: null },
        data: { readAt: now },
      });
      if (count === 0) return;
      await auditNtf(
        tx,
        { ...principal, meta, at: now },
        {
          action: 'ntf.notification.read_all',
          entityType: 'ntf_notification',
          entityId: null,
          changes: { count },
        },
      );
    });
  }

  async preferences(principal: Principal): Promise<NotificationPreferences> {
    return this.database.withTenant(principal, (tx) => this.preferencesIn(tx, principal.userId));
  }

  async updatePreferences(
    principal: Principal,
    input: UpdateNotificationPreferencesRequest,
    meta: RequestMeta,
  ): Promise<NotificationPreferences> {
    const now = this.clock.now();
    return this.database.withTenant(principal, async (tx) => {
      const before = await this.preferencesIn(tx, principal.userId);
      const changed = changesOf(before, input);
      if (changed.length === 0) return before;
      for (const change of changed) await savePreference(tx, principal, change);
      const audited: Partial<Record<NotificationKind, Partial<Record<Channel, boolean>>>> = {};
      for (const { kind, channel, enabled } of changed) {
        audited[kind] = { ...audited[kind], [channel]: enabled };
      }
      await auditNtf(
        tx,
        { ...principal, meta, at: now },
        {
          action: 'ntf.preference.update',
          entityType: 'ntf_preference',
          entityId: principal.userId,
          changes: audited,
        },
      );
      return this.preferencesIn(tx, principal.userId);
    });
  }

  /** Un aviso urgente llega siempre por correo, aunque la persona lo haya apagado. */
  private async preferencesIn(
    tx: TenantTransaction,
    userId: string,
  ): Promise<NotificationPreferences> {
    const [templates, emailOff, inAppOff] = await Promise.all([
      currentTemplates(tx),
      disabledKinds(tx, [userId], 'email'),
      disabledKinds(tx, [userId], 'in_app'),
    ]);
    return {
      items: NOTIFICATION_KIND_KEYS.map((kind) => {
        const urgent = templates.get(kind)?.urgent ?? false;
        const key = `${userId}:${kind}`;
        const byEmail = !PLATFORM_ONLY_KINDS.includes(kind) && (urgent || !emailOff.has(key));
        return {
          kind,
          label: NOTIFICATION_KINDS[kind].label,
          email: byEmail,
          urgent,
          ...(IN_APP_OPTIONAL_KINDS.includes(kind) && { in_app: !inAppOff.has(key) }),
        };
      }),
    };
  }
}
