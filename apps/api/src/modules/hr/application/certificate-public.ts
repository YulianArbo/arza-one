import { Inject, Injectable } from '@nestjs/common';
import type { PublicCertificate } from '@arza/contracts';

import type { HrEmploymentCertificate } from '../../../generated/prisma/client.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { companyIdentity } from '../../core/index.js';
import { FileStorage, openAvailableFile, type OpenedFile } from '../../doc/index.js';
import { certificateLinkCandidates } from './certificate-mail.js';
import { certificatePdf } from './certificate-views.js';
import { hrConflict, hrNotFound } from './hr-support.js';

// La página del enlace del certificado laboral (B51, decisión 34): el retirado la abre desde su
// correo, sin sesión. La API solo conoce la huella de la llave: con ella encuentra la empresa y el
// certificado, y lo demás se lee dentro de esa empresa, con su seguridad por fila.

interface LinkTarget {
  readonly tenantId: string;
  readonly certificateId: string;
}

function linkInvalid(): Error {
  return hrNotFound(
    'Este enlace no es válido o ya venció. Use el del último correo que recibió o pida uno nuevo a Talento Humano.',
  );
}

async function linkAudit(
  tx: TenantTransaction,
  input: {
    readonly row: HrEmploymentCertificate;
    readonly at: Date;
    readonly meta: RequestMeta;
    readonly action: string;
  },
): Promise<void> {
  await recordAuditEvent(tx, {
    tenantId: input.row.tenantId,
    occurredAt: input.at,
    actor: { kind: 'anonymous' },
    action: input.action,
    entityType: 'hr_employment_certificate',
    entityId: input.row.id,
    result: 'success',
    changes: { code: input.row.code },
    meta: input.meta,
  });
}

@Injectable()
export class PublicCertificates {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FileStorage) private readonly storage: FileStorage,
  ) {}

  /** Busca el enlace por su huella con la llave actual y, si no, con las anteriores. */
  private async resolve(token: string): Promise<LinkTarget> {
    const row = await this.database.withoutTenant(async (tx) => {
      for (const hash of certificateLinkCandidates(token)) {
        const rows = await tx.$queryRaw<{ certificate_id: string; tenant_id: string }[]>`
          SELECT certificate_id, tenant_id FROM hr_find_certificate_link(${hash})`;
        if (rows[0] !== undefined) return rows[0];
      }
      return undefined;
    });
    if (row === undefined) throw linkInvalid();
    return { tenantId: row.tenant_id, certificateId: row.certificate_id };
  }

  private async inLink<T>(
    token: string,
    work: (tx: TenantTransaction, row: HrEmploymentCertificate, at: Date) => Promise<T>,
  ): Promise<T> {
    const target = await this.resolve(token);
    const at = this.clock.now();
    return this.database.withTenant({ tenantId: target.tenantId, userId: null }, async (tx) => {
      const row = await tx.hrEmploymentCertificate.findFirst({
        where: { id: target.certificateId, status: 'issued', deletedAt: null },
      });
      const expiresAt = row?.linkExpiresAt ?? null;
      if (row === null || expiresAt === null || expiresAt <= at) throw linkInvalid();
      return work(tx, row, at);
    });
  }

  /** Datos del enlace; abrirlo queda en la auditoría con la IP y el navegador. */
  async open(token: string, meta: RequestMeta): Promise<PublicCertificate> {
    return this.inLink(token, async (tx, row, at) => {
      await linkAudit(tx, { row, at, meta, action: 'hr.employment_certificate.link_open' });
      const company = await companyIdentity(tx);
      return {
        code: row.code ?? '',
        company: { name: company.legalName, tax_id: company.taxId },
        expires_at: (row.linkExpiresAt ?? new Date(0)).toISOString(),
      };
    });
  }

  /** El PDF; cada descarga queda en la auditoría con la IP y el navegador. */
  async document(token: string, meta: RequestMeta): Promise<OpenedFile> {
    return this.inLink(token, async (tx, row, at) => {
      const fileId = await certificatePdf(tx, row);
      const file = fileId === null ? null : await openAvailableFile(tx, this.storage, fileId);
      if (file === null) throw hrConflict('El certificado todavía no está disponible.');
      await linkAudit(tx, { row, at, meta, action: 'hr.employment_certificate.link_download' });
      return file;
    });
  }
}
