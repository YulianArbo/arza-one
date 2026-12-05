import { Inject, Injectable } from '@nestjs/common';
import type { DownloadLinkResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { recordNotFound } from './purchase-messages.js';

// Soportes de Compras: quien lee las compras abre la cotización y los soportes de los viajes.

@Injectable()
export class PurchaseSupportLinks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async quote(principal: Principal, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.purQuote.findFirst({
        where: { id, request: { deletedAt: null }, deletedAt: null },
        select: { fileId: true },
      });
      return row?.fileId;
    });
  }

  async travelExpense(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.purTravelExpense.findFirst({
        where: { id, travelRequest: { deletedAt: null }, deletedAt: null },
        select: { supportFileId: true },
      });
      return row?.supportFileId;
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
      if (fileId === null || fileId === undefined) throw recordNotFound('ese soporte');
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
