import { Inject, Injectable } from '@nestjs/common';
import type { DownloadLinkResponse } from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { recordNotFound } from './ledger-messages.js';

// Soportes de Finanzas: quien lee el registro abre su archivo, lo haya subido quien lo haya subido.

@Injectable()
export class FinanceSupportLinks {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async invoice(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.finInvoice.findFirst({
        where: { id, deletedAt: null },
        select: { fiscalFileId: true },
      });
      return row?.fiscalFileId;
    });
  }

  async creditNote(
    principal: Principal,
    meta: RequestMeta,
    invoiceId: string,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.finCreditNote.findFirst({
        where: { id, invoiceId, invoice: { deletedAt: null }, deletedAt: null },
        select: { fiscalFileId: true },
      });
      return row?.fiscalFileId;
    });
  }

  async payment(
    principal: Principal,
    meta: RequestMeta,
    invoiceId: string,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.finPayment.findFirst({
        where: { id, invoiceId, invoice: { deletedAt: null }, deletedAt: null },
        select: { supportFileId: true },
      });
      return row?.supportFileId;
    });
  }

  async expense(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.issue(principal, meta, async (tx) => {
      const row = await tx.finExpense.findFirst({
        where: { id, deletedAt: null },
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
