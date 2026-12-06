import { Inject, Injectable } from '@nestjs/common';
import {
  fileSupportSourceSchema,
  fileSupportStateSchema,
  type DownloadLinkResponse,
  type FileSupport,
} from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks, attachedFiles } from '../../doc/index.js';
import { hrNotFound, refOf, userRefs } from './hr-support.js';

// Historial de versiones del soporte de un ítem (B51, E3): quién lo subió, cuándo, quién decidió y
// con qué resultado. Talento Humano abre cualquier versión, también las reemplazadas o retiradas.

@Injectable()
export class EmployeeFileHistory {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async list(
    principal: Principal,
    target: { readonly employeeId: string; readonly item: string },
  ): Promise<FileSupport[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrFileSupport.findMany({
        where: { ...target, deletedAt: null, employee: { deletedAt: null } },
        orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
      });
      const files = await attachedFiles(
        tx,
        rows.map(({ fileId }) => fileId),
      );
      const people = await userRefs(
        tx,
        rows.flatMap(({ uploadedBy, decidedBy }) => [uploadedBy, decidedBy]),
      );
      return rows.map((row) => ({
        id: row.id,
        file_name: files.get(row.fileId)?.file_name ?? 'Archivo no disponible',
        source: fileSupportSourceSchema.parse(row.source),
        state: fileSupportStateSchema.parse(row.state),
        uploaded_by: refOf(people, row.uploadedBy),
        uploaded_at: row.uploadedAt.toISOString(),
        decided_by: refOf(people, row.decidedBy),
        decided_at: row.decidedAt?.toISOString() ?? null,
        reason: row.reason,
      }));
    });
  }

  async link(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly supportId: string },
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const support = await tx.hrFileSupport.findFirst({
        where: {
          id: target.supportId,
          employeeId: target.employeeId,
          deletedAt: null,
          employee: { deletedAt: null },
        },
        select: { fileId: true },
      });
      if (support === null) throw hrNotFound('La versión del soporte no existe.');
      return this.links.issue(tx, principal, support.fileId, meta);
    });
  }
}
