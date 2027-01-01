import { Inject, Injectable } from '@nestjs/common';
import type { DownloadLinkResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { sstNotFound } from './sst-support.js';

// Evidencias y fotos de SST. La foto de un incidente puede mostrar lesiones (dato de salud): su ruta
// exige el permiso de investigar, más estricto que el de leer el módulo.

@Injectable()
export class SstSupportLinks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async workPlanEvidence(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.sstWorkPlanItem.findFirst({
        where: { id, deletedAt: null },
        select: { evidenceFileId: true },
      });
      return row?.evidenceFileId;
    });
  }

  async standardEvidence(
    principal: Principal,
    meta: RequestMeta,
    year: number,
    standard: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.sstStandardsAssessment.findFirst({
        where: { year, standard, deletedAt: null },
        select: { evidenceFileId: true },
      });
      return row?.evidenceFileId;
    });
  }

  async unsafeReportPhoto(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.sstUnsafeReport.findFirst({
        where: { id, deletedAt: null },
        select: { photoFileId: true },
      });
      return row?.photoFileId;
    });
  }

  async incidentPhoto(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.sstIncident.findFirst({
        where: { id, deletedAt: null },
        select: { photoFileId: true },
      });
      return row?.photoFileId;
    });
  }

  /** El archivo de una rutina; quien hace la pausa solo abre las publicadas. */
  async breakMaterialFile(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    onlyPublished: boolean,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.sstBreakMaterial.findFirst({
        where: { id, deletedAt: null, ...(onlyPublished ? { status: 'published' } : {}) },
        select: { fileId: true },
      });
      return row?.fileId;
    });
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
        throw sstNotFound('El registro no tiene un soporte para abrir.');
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
