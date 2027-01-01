import { Inject, Injectable } from '@nestjs/common';
import type { DownloadLinkResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday } from '../../core/index.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { hrNotFound, requireOwnEmployee } from './hr-support.js';
import { currentPosts } from './my-wellbeing.js';

// Archivos de bienestar y formación (B53): enlaces de cinco minutos, con su registro. El
// certificado solo lo abren la persona y Talento humano.

@Injectable()
export class WellbeingLinks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** La imagen de una publicación: el colaborador solo abre la de una vigente. */
  async image(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    onlyCurrent: boolean,
  ): Promise<DownloadLinkResponse> {
    const visible = onlyCurrent ? currentPosts(bogotaToday(this.clock.now())) : { deletedAt: null };
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.hrBoardPost.findFirst({ where: { id, ...visible } });
      return row?.imageFileId;
    });
  }

  async agreement(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.hrTrainingPartner.findFirst({ where: { id, deletedAt: null } });
      return row?.agreementFileId;
    });
  }

  async certificate(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.hrCourseEnrollment.findFirst({ where: { id, deletedAt: null } });
      return row?.certificateFileId;
    });
  }

  async ownCertificate(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const own = await requireOwnEmployee(tx, principal.userId);
      const row = await tx.hrCourseEnrollment.findFirst({
        where: { id, employeeId: own.id, deletedAt: null },
      });
      return row?.certificateFileId;
    });
  }

  private async issue(
    principal: Principal,
    meta: RequestMeta,
    fileOf: (tx: TenantTransaction) => Promise<string | null | undefined>,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const fileId = await fileOf(tx);
      if (fileId === null || fileId === undefined) {
        throw hrNotFound('El registro no tiene un archivo para abrir.');
      }
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
