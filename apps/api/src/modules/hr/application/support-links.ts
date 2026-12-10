import { Inject, Injectable } from '@nestjs/common';
import type { DisciplinaryDocument, DownloadLinkResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { DOCUMENT_FILES } from './disciplinary-views.js';
import { auditHr, hrNotFound } from './hr-support.js';

// Soportes de Talento humano. Cada ruta exige el permiso de gestión de su registro: los descargos
// son información restringida y el soporte de una ausencia puede ser una incapacidad.

@Injectable()
export class HrSupportLinks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async candidateResume(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.hrCandidate.findFirst({
        where: { id, erasedAt: null, deletedAt: null },
        select: { resumeFileId: true },
      });
      return row?.resumeFileId;
    });
  }

  async leaveSupport(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.hrLeaveRequest.findFirst({
        where: { id, deletedAt: null },
        select: { supportFileId: true },
      });
      return row?.supportFileId;
    });
  }

  async trainingEvidence(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.hrTraining.findFirst({
        where: { id, deletedAt: null },
        select: { evidenceFileId: true },
      });
      return row?.evidenceFileId;
    });
  }

  /** Además del enlace, queda la consulta del caso, como al leerlo completo. */
  async disciplinaryDocument(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly document: DisciplinaryDocument },
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await this.disciplinaryCase(tx, principal, meta, target.id, target.document);
      return row?.[DOCUMENT_FILES[target.document]];
    });
  }

  /** Una prueba del proceso (B51, decisión 48), con la consulta registrada. */
  async disciplinaryEvidence(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly evidenceId: string },
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await this.disciplinaryCase(tx, principal, meta, target.id, 'evidence');
      if (row === null) return null;
      const evidence = await tx.hrDisciplinaryEvidence.findFirst({
        where: { id: target.evidenceId, caseId: row.id, deletedAt: null },
        select: { fileId: true },
      });
      return evidence?.fileId;
    });
  }

  private async disciplinaryCase(
    tx: TenantTransaction,
    principal: Principal,
    meta: RequestMeta,
    id: string,
    document: string,
  ) {
    const row = await tx.hrDisciplinaryCase.findFirst({ where: { id, deletedAt: null } });
    if (row === null) return null;
    await auditHr(
      tx,
      { ...principal, at: this.clock.now(), meta },
      {
        action: 'hr.disciplinary.read',
        entityType: 'hr_disciplinary_case',
        entityId: row.id,
        changes: { code: row.code, document },
      },
    );
    return row;
  }

  /** El archivo sale siempre del registro, nunca de lo que envía quien pide el enlace. */
  private async issue(
    principal: Principal,
    meta: RequestMeta,
    fileOf: (tx: TenantTransaction) => Promise<string | null | undefined>,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const fileId = await fileOf(tx);
      if (fileId === null || fileId === undefined)
        throw hrNotFound('El registro no tiene un soporte para abrir.');
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
