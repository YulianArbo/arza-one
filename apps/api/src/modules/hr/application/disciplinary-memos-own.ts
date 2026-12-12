import { Inject, Injectable } from '@nestjs/common';
import type {
  DisciplinaryMemo,
  DownloadLinkResponse,
  ReplyDisciplinaryMemo,
} from '@arza/contracts';

import type { HrDisciplinaryMemo, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate } from '../../core/index.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { memoContext } from './disciplinary-followup-documents.js';
import { auditMemo, memoView } from './disciplinary-memos.js';
import {
  employeeOfUser,
  employeeRefsById,
  hrConflict,
  hrNotFound,
  type HrActor,
} from './hr-support.js';

// Los memorandos de instrucción del colaborador en «Mi espacio» (B51, E6.2, decisión 54): los lee,
// descarga el PDF, confirma la lectura y, si quiere, responde una vez por escrito. Solo los
// propios y con el PDF listo; cada consulta y cada descarga quedan en la auditoría.

const NOT_FOUND = 'No tiene un memorando con ese identificador.';

@Injectable()
export class OwnDisciplinaryMemos {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  /** Sus memorandos con el PDF listo; la consulta queda registrada. */
  async mine(principal: Principal, meta: RequestMeta): Promise<DisciplinaryMemo[]> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      if (own === null) return [];
      const rows = await tx.hrDisciplinaryMemo.findMany({
        where: { employeeId: own.id, deletedAt: null, pdfStatus: 'ready' },
        orderBy: [{ issuedOn: 'desc' }, { id: 'asc' }],
      });
      const name = (await employeeRefsById(tx, [own.id])).get(own.id)?.name ?? 'Colaborador';
      for (const row of rows) await auditMemo(tx, actor, row, 'hr.disciplinary.memo_read_own');
      return rows.map((row) => memoView(this.cipher, row, name));
    });
  }

  /** Confirma que lo leyó. */
  async acknowledge(principal: Principal, meta: RequestMeta, id: string): Promise<void> {
    await this.step(principal, meta, id, (row, actor) => {
      if (row.readOn !== null) throw hrConflict('Ya confirmó la lectura de este memorando.');
      return {
        data: { readOn: fromCalendarDate(bogotaToday(actor.at)) },
        action: 'hr.disciplinary.memo_ack',
      };
    });
  }

  /** Responde una sola vez, después de confirmar la lectura. */
  async reply(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    input: ReplyDisciplinaryMemo,
  ): Promise<void> {
    await this.step(principal, meta, id, (row, actor) => {
      if (row.readOn === null) throw hrConflict('Primero confirme que leyó el memorando.');
      if (row.replyEncrypted !== null) throw hrConflict('Ya respondió este memorando.');
      return {
        data: {
          replyEncrypted: this.cipher.encrypt(
            input.reply,
            memoContext(row.tenantId, row.id, 'reply'),
          ),
          repliedOn: fromCalendarDate(bogotaToday(actor.at)),
        },
        action: 'hr.disciplinary.memo_reply',
      };
    });
  }

  async link(principal: Principal, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.ownRow(tx, principal, id);
      if (row.fileId === null) throw hrNotFound(NOT_FOUND);
      await auditMemo(tx, actor, row, 'hr.disciplinary.memo_read_own', { file: 'download' });
      return this.links.issue(tx, principal, row.fileId, meta);
    });
  }

  /** Su propio memorando con el PDF listo; el de otra persona no existe para él. */
  private async ownRow(
    tx: TenantTransaction,
    principal: Principal,
    id: string,
  ): Promise<HrDisciplinaryMemo> {
    const own = await employeeOfUser(tx, principal.userId);
    const row =
      own === null
        ? null
        : await tx.hrDisciplinaryMemo.findFirst({
            where: { id, employeeId: own.id, deletedAt: null, pdfStatus: 'ready' },
          });
    if (row === null) throw hrNotFound(NOT_FOUND);
    return row;
  }

  private async step(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    change: (
      row: HrDisciplinaryMemo,
      actor: HrActor,
    ) => { data: Prisma.HrDisciplinaryMemoUpdateManyMutationInput; action: string },
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.ownRow(tx, principal, id);
      const { data, action } = change(row, actor);
      const updated = await tx.hrDisciplinaryMemo.updateMany({
        where: { id: row.id, version: row.version },
        data,
      });
      if (updated.count !== 1) throw versionConflict();
      await auditMemo(tx, actor, row, action);
    });
  }
}
