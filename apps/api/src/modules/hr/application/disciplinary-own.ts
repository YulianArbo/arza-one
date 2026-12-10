import { Inject, Injectable } from '@nestjs/common';
import type {
  AppealDisciplinary,
  DisciplinaryDocument,
  DownloadLinkResponse,
  OwnDisciplinaryCase,
  SubmitDisciplinaryDefense,
} from '@arza/contracts';

import type { HrDisciplinaryCase } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks, FileStorage } from '../../doc/index.js';
import { fileAppeal } from './disciplinary-appeals.js';
import { acknowledgeCitation } from './disciplinary-citation.js';
import type { StepContext } from './disciplinary-step-support.js';
import { submitDefense } from './disciplinary-steps.js';
import { DOCUMENT_FILES, ownCase } from './disciplinary-views.js';
import {
  auditHr,
  employeeOfUser,
  employeeRefsById,
  hrNotFound,
  type HrActor,
} from './hr-support.js';

// El proceso disciplinario visto por el colaborador (B36; B51, E6.1, decisiones 47 a 49): desde la
// citación ve su caso, confirma que la recibió (desde ahí corre el término), descarga la citación,
// todas las pruebas y la decisión, y envía sus descargos por escrito con sus pruebas. Desde la
// decisión puede impugnarla dentro del término (E6.2, decisión 55). Cada consulta y cada descarga
// quedan en la auditoría.

const NOT_FOUND = 'No tiene un proceso disciplinario con ese identificador.';

@Injectable()
export class OwnDisciplinaryCases {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(FileStorage) private readonly storage: FileStorage,
  ) {}

  /** Los casos propios desde la citación; la consulta también queda registrada. */
  async mine(principal: Principal, meta: RequestMeta): Promise<OwnDisciplinaryCase[]> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      if (own === null) return [];
      const rows = await tx.hrDisciplinaryCase.findMany({
        where: { employeeId: own.id, deletedAt: null, status: { not: 'opened' } },
        orderBy: [{ openedOn: 'desc' }, { id: 'asc' }],
      });
      const name = (await employeeRefsById(tx, [own.id])).get(own.id)?.name ?? 'Colaborador';
      const cases: OwnDisciplinaryCase[] = [];
      for (const row of rows) {
        await auditHr(tx, actor, {
          action: 'hr.disciplinary.read_own',
          entityType: 'hr_disciplinary_case',
          entityId: row.id,
          changes: { code: row.code },
        });
        cases.push(await ownCase(tx, this.cipher, row, name));
      }
      return cases;
    });
  }

  async acknowledge(principal: Principal, meta: RequestMeta, id: string): Promise<void> {
    await this.step(principal, meta, id, acknowledgeCitation);
  }

  async defend(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    input: SubmitDisciplinaryDefense,
  ): Promise<void> {
    await this.step(principal, meta, id, (ctx) => submitDefense(ctx, input));
  }

  async appeal(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    input: AppealDisciplinary,
  ): Promise<void> {
    await this.step(principal, meta, id, (ctx) => fileAppeal(ctx, input));
  }

  async documentLink(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly document: DisciplinaryDocument },
  ): Promise<DownloadLinkResponse> {
    return this.link(principal, meta, target.id, (row) => row[DOCUMENT_FILES[target.document]]);
  }

  async evidenceLink(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly evidenceId: string },
  ): Promise<DownloadLinkResponse> {
    return this.link(principal, meta, target.id, async (row, tx) => {
      const evidence = await tx.hrDisciplinaryEvidence.findFirst({
        where: { id: target.evidenceId, caseId: row.id, deletedAt: null },
        select: { fileId: true },
      });
      return evidence?.fileId ?? null;
    });
  }

  /** Su propio caso ya citado; el de otra persona no existe para él. */
  private async ownRow(tx: TenantTransaction, principal: Principal, id: string) {
    const own = await employeeOfUser(tx, principal.userId);
    const row =
      own === null
        ? null
        : await tx.hrDisciplinaryCase.findFirst({
            where: { id, employeeId: own.id, deletedAt: null, status: { not: 'opened' } },
          });
    if (row === null) throw hrNotFound(NOT_FOUND);
    return row;
  }

  private async step(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    run: (ctx: StepContext) => Promise<void>,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.ownRow(tx, principal, id);
      await run({ tx, principal, actor, cipher: this.cipher, storage: this.storage, row });
    });
  }

  private async link(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    fileOf: (
      row: HrDisciplinaryCase,
      tx: TenantTransaction,
    ) => Promise<string | null> | string | null,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.ownRow(tx, principal, id);
      const fileId = await fileOf(row, tx);
      if (fileId === null) throw hrNotFound('El documento todavía no está disponible.');
      await auditHr(
        tx,
        { ...principal, at: this.clock.now(), meta },
        {
          action: 'hr.disciplinary.read_own',
          entityType: 'hr_disciplinary_case',
          entityId: row.id,
          changes: { code: row.code, file: 'download' },
        },
      );
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
