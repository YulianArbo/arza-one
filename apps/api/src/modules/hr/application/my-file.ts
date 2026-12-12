import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateUploadRequest,
  DownloadLinkResponse,
  FileEntry,
  MyFileEntry,
  SubmitFileSupport,
  UploadLinkResponse,
} from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks, FilesUseCase, isAttachableFile } from '../../doc/index.js';
import {
  addSupport,
  closeCurrentSupport,
  currentSupport,
  ensureFileRow,
  fileOverview,
  requireEntry,
} from './employee-file-store.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, requireOwnEmployee } from './hr-support.js';

// El colaborador y su historia laboral (B51, E3, numeral 15.4 «Propiedad»): ve su lista, el estado
// de cada ítem y el motivo de un rechazo; sube sus soportes, que quedan por revisar; y abre solo
// los que él mismo subió. Nunca ve el expediente de otra persona.

/** Puede subir o cambiar su soporte: el ítem está pendiente o por revisar. */
function canSubmit(entry: FileEntry): boolean {
  return entry.editable && (entry.status === 'pending' || entry.status === 'in_review');
}

@Injectable()
export class MyFile {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(FilesUseCase) private readonly files: FilesUseCase,
  ) {}

  /**
   * Enlace para subir un soporte sin el permiso general de Archivos: solo para quien tiene ficha.
   * El archivo pasa por el antivirus como cualquier otro y queda a nombre de la persona.
   */
  async requestUpload(
    principal: Principal,
    input: CreateUploadRequest,
    meta: RequestMeta,
  ): Promise<UploadLinkResponse> {
    await this.database.withTenant(principal, (tx) => requireOwnEmployee(tx, principal.userId));
    return this.files.requestUpload(principal, input, meta);
  }

  async list(principal: Principal): Promise<MyFileEntry[]> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const { entries } = await fileOverview(tx, employee);
      const own = await ownSupports(tx, employee.id, principal.userId);
      return entries.map((entry) => ({
        item: entry.item,
        number: entry.number,
        section: entry.section,
        label: entry.label,
        status: entry.status,
        rejection_reason: entry.rejection_reason,
        version: entry.version,
        can_submit: canSubmit(entry),
        own_support: own.has(entry.item),
      }));
    });
  }

  async submit(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly item: string; readonly version: number },
    input: SubmitFileSupport,
  ): Promise<void> {
    const actor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const { entries } = await fileOverview(tx, employee);
      const entry = requireEntry(entries, target.item);
      if (entry.version !== target.version) throw versionConflict();
      if (!canSubmit(entry)) throw hrConflict('Este ítem no admite un soporte nuevo.');
      if (!(await isAttachableFile(tx, principal, input.file_id))) {
        throw hrInvalid(
          'El soporte no está disponible: súbalo y espere la revisión del antivirus.',
        );
      }
      const item = { employeeId: employee.id, item: target.item };
      await ensureFileRow(tx, actor.tenantId, employee, target.item);
      await closeCurrentSupport(tx, actor, item, { state: 'replaced', reason: null });
      await addSupport(tx, actor, {
        ...item,
        fileId: input.file_id,
        source: 'employee',
        state: 'in_review',
      });
      const updated = await tx.hrFileChecklistItem.updateMany({
        where: { ...item, version: target.version, deletedAt: null },
        data: { status: 'in_review', documentId: input.file_id, rejectionReason: null },
      });
      if (updated.count !== 1) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.file.submit',
        entityType: 'hr_employee',
        entityId: employee.id,
        changes: { item: target.item, status: 'in_review' },
      });
    });
  }

  /** Abre el soporte vigente del ítem solo si lo subió la propia persona. */
  async link(principal: Principal, meta: RequestMeta, item: string): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const support = await currentSupport(tx, employee.id, item);
      if (support?.uploadedBy !== principal.userId) {
        throw hrNotFound('No tiene un soporte propio para abrir en este ítem.');
      }
      return this.links.issue(tx, principal, support.fileId, meta);
    });
  }
}

/** Ítems cuyo soporte vigente subió la propia persona. */
async function ownSupports(
  tx: TenantTransaction,
  employeeId: string,
  userId: string,
): Promise<Set<string>> {
  const rows = await tx.hrFileSupport.findMany({
    where: {
      employeeId,
      uploadedBy: userId,
      state: { in: ['in_review', 'received'] },
      deletedAt: null,
    },
    select: { item: true },
  });
  return new Set(rows.map(({ item }) => item));
}
