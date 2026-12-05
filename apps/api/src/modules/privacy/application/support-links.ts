import { Inject, Injectable } from '@nestjs/common';
import type { DownloadLinkResponse } from '@arza/contracts';

import type { AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { consentScope } from './consents.js';
import { consentNotFound, processorNotFound } from './privacy-messages.js';

// Soportes de Privacidad: la prueba de una autorización y el contrato de un encargado. El archivo
// sale siempre del registro, nunca de lo que envía quien pide el enlace.

@Injectable()
export class PrivacySupportLinks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  /** Quien solo ve lo propio abre solo el soporte de las autorizaciones que registró. */
  async consentEvidence(
    viewer: { readonly principal: Principal; readonly ability: AppAbility },
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    const { principal, ability } = viewer;
    return this.database.withTenant(principal, async (tx) => {
      const row = await tx.privacyConsent.findFirst({
        where: { AND: [consentScope(principal, ability), { id }] },
        select: { evidenceFileId: true },
      });
      const fileId = row?.evidenceFileId ?? null;
      if (fileId === null) throw consentNotFound();
      return this.links.issue(tx, principal, fileId, meta);
    });
  }

  async processorContract(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await tx.dataProcessor.findFirst({
        where: { id, deletedAt: null },
        select: { contractFileId: true },
      });
      const fileId = row?.contractFileId ?? null;
      if (fileId === null) throw processorNotFound();
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
