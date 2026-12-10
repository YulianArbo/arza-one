import { Inject, Injectable } from '@nestjs/common';
import type {
  DisciplinaryCase,
  DisciplinaryDocument,
  DisciplinarySummary,
  DownloadLinkResponse,
  ResolveAppeal,
} from '@arza/contracts';

import type { HrDisciplinaryCase } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks, FileStorage } from '../../doc/index.js';
import { resolveAppeal } from './disciplinary-appeals.js';
import { DOCUMENT_FILES, disciplinarySummaries, fullCase } from './disciplinary-views.js';
import { auditHr, employeeRefsById, hrNotFound, type HrActor } from './hr-support.js';

// Las impugnaciones para la Dirección (B51, E6.2, decisión 55; hr.disciplinary.review). Quien
// resuelve solo ve los casos impugnados: el caso completo, sus documentos y todas sus pruebas, para
// valorar la impugnación. Cada consulta y cada descarga quedan en la auditoría.

const NOT_FOUND = 'No hay una impugnación con ese identificador.';
const APPEALED = { deletedAt: null, appealStatus: { not: 'none' } } as const;

@Injectable()
export class DisciplinaryReviews {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(FileStorage) private readonly storage: FileStorage,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async list(principal: Principal): Promise<DisciplinarySummary[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.hrDisciplinaryCase.findMany({
        where: APPEALED,
        orderBy: [{ appealedOn: 'desc' }, { id: 'asc' }],
        take: 300,
      });
      return disciplinarySummaries(tx, rows);
    });
  }

  /** El caso impugnado completo; la consulta queda en la auditoría. */
  async detail(principal: Principal, meta: RequestMeta, id: string): Promise<DisciplinaryCase> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.appealed(tx, principal, meta, { id, file: null });
      const name = (await employeeRefsById(tx, [row.employeeId])).get(row.employeeId)?.name;
      return fullCase(tx, this.cipher, row, name ?? 'Colaborador');
    });
  }

  async resolve(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly version: number },
    input: ResolveAppeal,
  ): Promise<void> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await tx.hrDisciplinaryCase.findFirst({ where: { id: target.id, ...APPEALED } });
      if (row === null) throw hrNotFound(NOT_FOUND);
      if (row.version !== target.version) throw versionConflict();
      const ctx = { tx, principal, actor, cipher: this.cipher, storage: this.storage, row };
      await resolveAppeal(ctx, input);
    });
  }

  async documentLink(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly document: DisciplinaryDocument },
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.appealed(tx, principal, meta, {
        id: target.id,
        file: target.document,
      });
      return this.issue(tx, principal, meta, row[DOCUMENT_FILES[target.document]]);
    });
  }

  async evidenceLink(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly evidenceId: string },
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const row = await this.appealed(tx, principal, meta, { id: target.id, file: 'evidence' });
      const evidence = await tx.hrDisciplinaryEvidence.findFirst({
        where: { id: target.evidenceId, caseId: row.id, deletedAt: null },
        select: { fileId: true },
      });
      return this.issue(tx, principal, meta, evidence?.fileId ?? null);
    });
  }

  private async issue(
    tx: TenantTransaction,
    principal: Principal,
    meta: RequestMeta,
    fileId: string | null,
  ): Promise<DownloadLinkResponse> {
    if (fileId === null) throw hrNotFound('El documento todavía no está disponible.');
    return this.links.issue(tx, principal, fileId, meta);
  }

  /** Un caso impugnado; la consulta queda en la auditoría. */
  private async appealed(
    tx: TenantTransaction,
    principal: Principal,
    meta: RequestMeta,
    target: { readonly id: string; readonly file: string | null },
  ): Promise<HrDisciplinaryCase> {
    const row = await tx.hrDisciplinaryCase.findFirst({ where: { id: target.id, ...APPEALED } });
    if (row === null) throw hrNotFound(NOT_FOUND);
    const changes =
      target.file === null ? { code: row.code } : { code: row.code, file: target.file };
    await auditHr(
      tx,
      { ...principal, at: this.clock.now(), meta },
      {
        action: 'hr.disciplinary.read',
        entityType: 'hr_disciplinary_case',
        entityId: row.id,
        changes,
      },
    );
    return row;
  }
}
