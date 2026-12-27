import { Inject, Injectable } from '@nestjs/common';
import { ACCESS_RULES, type AccessReviewResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { isUnusedAccount } from '../domain/access-policy.js';
import { usersWithConfirmedFactor } from '../infrastructure/second-factor-store.js';
import { allUsers } from '../infrastructure/user-directory-store.js';
import { userSummaryOf } from './user-directory.js';

/**
 * Informe de revisión de accesos para la Dirección (ficha 17.2, revisión trimestral; anexo E,
 * punto 17 «Informe de accesos»): usuarios, roles vigentes, segundo factor, último ingreso y
 * cuentas activas sin uso en 60 días. Cada consulta y cada descarga quedan en la auditoría, porque
 * el informe reúne datos de todas las cuentas.
 */
@Injectable()
export class AccessReviewQuery {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(principal: Principal, meta: RequestMeta): Promise<AccessReviewResponse> {
    const at = this.clock.now();
    return this.database.withTenant(principal, async (tx) => {
      const report = await reviewAt(tx, at);
      await auditReview(tx, { principal, meta, at }, 'iam.access_review.read', report.totals);
      return report;
    });
  }
}

async function reviewAt(tx: TenantTransaction, now: Date): Promise<AccessReviewResponse> {
  const accounts = await allUsers(tx, now);
  const confirmed = await usersWithConfirmedFactor(
    tx,
    accounts.map((user) => user.id),
  );
  const users = accounts.map((user) => ({
    ...userSummaryOf(user),
    unused: isUnusedAccount(user, now),
    second_factor: confirmed.has(user.id),
  }));
  const activeInternal = users.filter((u) => u.kind === 'internal' && u.status === 'active');
  const totals = {
    users: users.length,
    active: users.filter((user) => user.status === 'active').length,
    unused: users.filter((user) => user.unused).length,
    without_roles: users.filter((user) => user.roles.length === 0).length,
    without_second_factor: activeInternal.filter((user) => !user.second_factor).length,
  };
  return {
    generated_at: now.toISOString(),
    unused_days: ACCESS_RULES.unusedAccountDays,
    totals,
    users,
  };
}

interface ReviewReader {
  readonly principal: Principal;
  readonly meta: RequestMeta;
  readonly at: Date;
}

/** El informe para descargarlo; el núcleo arma el Excel (B52, etapa 6). */
export async function exportedAccessReview(
  tx: TenantTransaction,
  reader: ReviewReader,
): Promise<AccessReviewResponse> {
  const report = await reviewAt(tx, reader.at);
  await auditReview(tx, reader, 'iam.access_review.export', { rows: report.users.length });
  return report;
}

async function auditReview(
  tx: TenantTransaction,
  { principal, meta, at }: ReviewReader,
  action: string,
  changes: Readonly<Record<string, number>>,
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: principal.tenantId,
    occurredAt: at,
    actor: { kind: 'user', id: principal.userId },
    action,
    entityType: 'iam_access_review',
    entityId: null,
    result: 'success',
    changes,
    meta,
  });
}
