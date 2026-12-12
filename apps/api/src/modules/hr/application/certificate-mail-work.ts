import { randomBytes } from 'node:crypto';

import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { companyIdentity } from '../../core/index.js';
import { candidateParties } from '../../party/index.js';
import {
  certificateExpiry,
  certificateLinkHash,
  certificateMail,
  certificateUrl,
  type CertificateMail,
} from './certificate-mail.js';
import { certificatePdf } from './certificate-views.js';

// Trabajo del worker (B51, decisión 34): cuando el PDF del certificado de un retirado queda listo,
// le envía el enlace a su correo personal. Repetirlo no cambia nada, porque solo toma lo pendiente;
// si el correo falla después de enviar, la pasada siguiente manda otro enlace y el anterior deja de
// servir.

export interface CertificateMailDependencies {
  readonly database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>;
  readonly clock: Clock;
  readonly mailer: { send(message: CertificateMail): Promise<void> };
  /** Dirección de la aplicación (APP_URL): los enlaces van a su mismo dominio. */
  readonly appUrl: string;
}

function scopeOf(tenantId: string): { tenantId: string; userId: null } {
  return { tenantId, userId: null };
}

async function audit(
  tx: TenantTransaction,
  input: {
    readonly tenantId: string;
    readonly at: Date;
    readonly id: string;
    readonly action: string;
  },
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: input.tenantId,
    occurredAt: input.at,
    actor: { kind: 'system' },
    action: input.action,
    entityType: 'hr_employment_certificate',
    entityId: input.id,
    result: 'success',
    changes: {},
    meta: null,
  });
}

/** Prepara el enlace nuevo y su correo; null si todavía no hay PDF o ya no está pendiente. */
async function prepare(
  deps: CertificateMailDependencies,
  tenantId: string,
  id: string,
): Promise<CertificateMail | null> {
  return deps.database.withTenant(scopeOf(tenantId), async (tx) => {
    const row = await tx.hrEmploymentCertificate.findFirst({
      where: { id, mailPending: true, deletedAt: null },
      include: { employee: { select: { partyId: true } } },
    });
    if (row === null) return null;
    const code = row.code;
    if (code === null || (await certificatePdf(tx, row)) === null) return null;
    const person = (await candidateParties(tx, [row.employee.partyId])).get(row.employee.partyId);
    if (person === undefined || person.email === null) return null;
    const email = person.email;
    const at = deps.clock.now();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = certificateExpiry(at);
    await tx.hrEmploymentCertificate.update({
      where: { id },
      data: { linkTokenHash: certificateLinkHash(token), linkExpiresAt: expiresAt },
    });
    await audit(tx, { tenantId, at, id, action: 'hr.employment_certificate.link_issue' });
    return certificateMail({
      to: email,
      name: [person.firstName, person.lastName].filter(Boolean).join(' '),
      code,
      company: await companyIdentity(tx),
      url: certificateUrl(deps.appUrl, token),
      expiresAt,
    });
  });
}

async function sendOne(
  deps: CertificateMailDependencies,
  tenantId: string,
  id: string,
): Promise<boolean> {
  const mail = await prepare(deps, tenantId, id);
  if (mail === null) return false;
  await deps.mailer.send(mail);
  return deps.database.withTenant(scopeOf(tenantId), async (tx) => {
    const at = deps.clock.now();
    const { count } = await tx.hrEmploymentCertificate.updateMany({
      where: { id, mailPending: true },
      data: { mailPending: false, mailedAt: at },
    });
    if (count === 1)
      await audit(tx, { tenantId, at, id, action: 'hr.employment_certificate.mail' });
    return count === 1;
  });
}

async function tenantsWithMail(deps: CertificateMailDependencies): Promise<string[]> {
  const rows = await deps.database.withoutTenant(
    (tx) => tx.$queryRaw<{ id: string }[]>`SELECT hr_tenants_with_certificate_mail() AS id`,
  );
  return rows.map(({ id }) => id);
}

/** Envía los certificados pendientes de los retirados cuyo PDF ya está listo. */
export async function mailRetireeCertificates(
  deps: CertificateMailDependencies,
): Promise<{ readonly mailed: number }> {
  let mailed = 0;
  for (const tenantId of await tenantsWithMail(deps)) {
    const pending = await deps.database.withTenant(scopeOf(tenantId), (tx) =>
      tx.hrEmploymentCertificate.findMany({
        where: { mailPending: true, deletedAt: null },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: 25,
      }),
    );
    for (const { id } of pending) {
      if (await sendOne(deps, tenantId, id)) mailed += 1;
    }
  }
  return { mailed };
}
