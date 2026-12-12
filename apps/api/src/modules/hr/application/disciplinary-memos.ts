import { Inject, Injectable } from '@nestjs/common';
import type {
  DisciplinaryMemo,
  DisciplinaryMemoSummary,
  DownloadLinkResponse,
  IssueDisciplinaryMemo,
} from '@arza/contracts';

import { v7 as uuidv7 } from 'uuid';

import type { HrDisciplinaryMemo } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import {
  bogotaToday,
  fromCalendarDate,
  nextBusinessCode,
  toCalendarDate,
} from '../../core/index.js';
import { AttachedFileLinks, FileStorage } from '../../doc/index.js';
import { memoContext } from './disciplinary-followup-documents.js';
import { stageMemo } from './disciplinary-staging.js';
import {
  auditHr,
  employeeRefsById,
  hrNotFound,
  lockKey,
  requireActiveEmployee,
  type HrActor,
} from './hr-support.js';

// Memorando de instrucción para Talento humano (B51, E6.2, decisión 54): una instrucción u
// orientación por escrito, que no es una sanción. Se emite, el worker genera su PDF y el
// colaborador lo lee y responde desde «Mi espacio» (disciplinary-memos-own). El texto va cifrado;
// la lista no lo muestra y cada consulta del memorando completo queda en la auditoría.

const MEMOS = { name: 'Memorandos de instrucción', prefix: 'MEM', padding: 4 } as const;

function dateOrNull(value: Date | null): string | null {
  return value === null ? null : toCalendarDate(value);
}

function memoSummary(row: HrDisciplinaryMemo, name: string): DisciplinaryMemoSummary {
  return {
    id: row.id,
    code: row.code,
    employee: { id: row.employeeId, name },
    issued_on: toCalendarDate(row.issuedOn),
    read_on: dateOrNull(row.readOn),
    replied_on: dateOrNull(row.repliedOn),
    pdf_ready: row.pdfStatus === 'ready',
    version: row.version,
  };
}

/** El memorando descifrado. */
export function memoView(
  cipher: FieldCipher,
  row: HrDisciplinaryMemo,
  name: string,
): DisciplinaryMemo {
  const open = (field: string, value: string) =>
    cipher.decrypt(value, memoContext(row.tenantId, row.id, field));
  return {
    ...memoSummary(row, name),
    subject: open('subject', row.subjectEncrypted),
    body: open('body', row.bodyEncrypted),
    reply: row.replyEncrypted === null ? null : open('reply', row.replyEncrypted),
  } satisfies DisciplinaryMemo;
}

export async function auditMemo(
  tx: TenantTransaction,
  actor: HrActor,
  row: HrDisciplinaryMemo,
  action: string,
  changes: Record<string, string | number | boolean> = {},
): Promise<void> {
  await auditHr(tx, actor, {
    action,
    entityType: 'hr_disciplinary_memo',
    entityId: row.id,
    changes: { code: row.code, ...changes },
  });
}

@Injectable()
export class DisciplinaryMemos {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(FileStorage) private readonly storage: FileStorage,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async issue(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: IssueDisciplinaryMemo,
  ): Promise<string> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `hr.disciplinary_memo:${actor.tenantId}:${key}`);
      const existing = await tx.hrDisciplinaryMemo.findUnique({
        where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: key } },
      });
      if (existing !== null) {
        if (existing.employeeId !== input.employee_id) throw idempotencyKeyReused();
        return existing.id;
      }
      const employee = await requireActiveEmployee(tx, input.employee_id);
      const row = await this.store(tx, actor, employee.id, { ...input, key });
      await stageMemo(tx, { cipher: this.cipher, storage: this.storage }, row.id);
      await addOutboxEvent(tx, {
        tenantId: actor.tenantId,
        actorId: actor.userId,
        occurredAt: actor.at,
        eventType: 'hr.disciplinary.updated',
        payload: {
          memo_id: row.id,
          news: 'memo_issued',
          recipients: employee.userId === null ? [] : [employee.userId],
        },
      });
      return row.id;
    });
  }

  private async store(
    tx: TenantTransaction,
    actor: HrActor,
    employeeId: string,
    input: IssueDisciplinaryMemo & { readonly key: string },
  ): Promise<HrDisciplinaryMemo> {
    const id = uuidv7();
    const seal = (field: string, value: string) =>
      this.cipher.encrypt(value, memoContext(actor.tenantId, id, field));
    const row = await tx.hrDisciplinaryMemo.create({
      data: {
        id,
        tenantId: actor.tenantId,
        code: await nextBusinessCode(tx, 'hr.disciplinary_memo', actor.at, MEMOS),
        employeeId,
        subjectEncrypted: seal('subject', input.subject),
        bodyEncrypted: seal('body', input.body),
        issuedOn: fromCalendarDate(bogotaToday(actor.at)),
        requestKey: input.key,
      },
    });
    await auditMemo(tx, actor, row, 'hr.disciplinary.memo_issue');
    return row;
  }

  async list(principal: Principal): Promise<DisciplinaryMemoSummary[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrDisciplinaryMemo.findMany({
        where: { deletedAt: null },
        orderBy: [{ issuedOn: 'desc' }, { id: 'asc' }],
        take: 300,
      });
      const names = await employeeRefsById(
        tx,
        rows.map((row) => row.employeeId),
      );
      return rows.map((row) => memoSummary(row, names.get(row.employeeId)?.name ?? 'Colaborador'));
    });
  }

  /** El memorando completo; la lectura queda en la auditoría. */
  async detail(principal: Principal, meta: RequestMeta, id: string): Promise<DisciplinaryMemo> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.requireMemo(tx, id);
      const name = (await employeeRefsById(tx, [row.employeeId])).get(row.employeeId)?.name;
      await auditMemo(tx, actor, row, 'hr.disciplinary.memo_read');
      return memoView(this.cipher, row, name ?? 'Colaborador');
    });
  }

  async link(principal: Principal, meta: RequestMeta, id: string): Promise<DownloadLinkResponse> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.requireMemo(tx, id);
      if (row.fileId === null) throw hrNotFound('El memorando todavía se está generando.');
      await auditMemo(tx, actor, row, 'hr.disciplinary.memo_read', { file: 'download' });
      return this.links.issue(tx, principal, row.fileId, meta);
    });
  }

  private async requireMemo(tx: TenantTransaction, id: string): Promise<HrDisciplinaryMemo> {
    const row = await tx.hrDisciplinaryMemo.findFirst({ where: { id, deletedAt: null } });
    if (row === null) throw hrNotFound('El memorando no existe.');
    return row;
  }
}
