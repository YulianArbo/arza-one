import { Inject, Injectable } from '@nestjs/common';
import type {
  AttachFileSupport,
  ReviewFileSupport,
  UpdateFileEntry,
  WithdrawFileSupport,
} from '@arza/contracts';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { isAttachableFile } from '../../doc/index.js';
import {
  addSupport,
  assertEditable,
  closeCurrentSupport,
  ensureFileRow,
  fileOverview,
  requireEntry,
  type FileOwner,
} from './employee-file-store.js';
import { auditHr, hrConflict, hrInvalid, hrNotFound, type HrActor } from './hr-support.js';

// Talento Humano en la historia laboral (B51, E3): adjunta el soporte en la ficha (queda
// recibido), revisa el que subió el colaborador (recibido, o rechazado con motivo y vuelve a
// pendiente), retira un soporte con motivo y autorización, y marca el estado a mano: «No aplica»
// con justificación, o recibido sin soporte para los datos que ya están en la ficha. Reemplazar
// conserva la versión anterior en el historial.

export interface FileTarget {
  readonly employeeId: string;
  readonly item: string;
  readonly version: number;
}

interface ItemChange {
  readonly status: string;
  readonly documentId?: string | null;
  readonly note?: string | null;
  readonly rejectionReason: string | null;
}

async function requireOwner(tx: TenantTransaction, employeeId: string): Promise<FileOwner> {
  const owner = await tx.hrEmployee.findFirst({
    where: { id: employeeId, deletedAt: null },
    select: { id: true, origin: true, positionId: true },
  });
  if (owner === null) throw hrNotFound('El colaborador no existe.');
  return owner;
}

/** El ítem del expediente en la versión que vio quien actúa. */
async function openItem(tx: TenantTransaction, target: FileTarget) {
  const owner = await requireOwner(tx, target.employeeId);
  const { entries } = await fileOverview(tx, owner);
  const entry = requireEntry(entries, target.item);
  if (entry.version !== target.version) throw versionConflict();
  return { owner, entry };
}

/** Guarda el nuevo estado del ítem con la versión que vio quien actúa. */
async function storeItem(
  tx: TenantTransaction,
  actor: HrActor,
  target: FileTarget,
  change: ItemChange,
): Promise<void> {
  const updated = await tx.hrFileChecklistItem.updateMany({
    where: {
      employeeId: target.employeeId,
      item: target.item,
      version: target.version,
      deletedAt: null,
    },
    data: { ...change, reviewedBy: actor.userId, reviewedAt: actor.at },
  });
  if (updated.count !== 1) throw versionConflict();
}

async function auditItem(
  tx: TenantTransaction,
  actor: HrActor,
  target: FileTarget,
  event: { readonly action: string; readonly changes: Record<string, string | boolean | null> },
): Promise<void> {
  await auditHr(tx, actor, {
    action: event.action,
    entityType: 'hr_employee',
    entityId: target.employeeId,
    changes: { item: target.item, ...event.changes },
  });
}

async function assertOwnFile(tx: TenantTransaction, principal: Principal, fileId: string) {
  if (await isAttachableFile(tx, principal, fileId)) return;
  throw hrInvalid('El soporte no está disponible: súbalo y espere la revisión del antivirus.');
}

@Injectable()
export class EmployeeFile {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private async write(
    principal: Principal,
    meta: RequestMeta,
    work: (tx: TenantTransaction, actor: HrActor) => Promise<void>,
  ): Promise<void> {
    const actor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, (tx) => work(tx, actor));
  }

  /** Adjunta el soporte en la ficha: queda recibido y el anterior pasa al historial. */
  async attach(
    principal: Principal,
    meta: RequestMeta,
    target: FileTarget,
    input: AttachFileSupport,
  ): Promise<void> {
    await this.write(principal, meta, async (tx, actor) => {
      const { owner, entry } = await openItem(tx, target);
      assertEditable(entry);
      await assertOwnFile(tx, principal, input.file_id);
      await ensureFileRow(tx, actor.tenantId, owner, target.item);
      const previous = await closeCurrentSupport(tx, actor, target, {
        state: 'replaced',
        reason: null,
      });
      await addSupport(tx, actor, {
        ...target,
        fileId: input.file_id,
        source: 'hr',
        state: 'received',
        expiresOn: input.expires_on,
      });
      await storeItem(tx, actor, target, {
        status: 'received',
        documentId: input.file_id,
        note: input.note ?? (entry.default_source === null ? entry.note : null),
        rejectionReason: null,
      });
      await auditItem(tx, actor, target, {
        action: 'hr.file.attach',
        changes: { status: 'received', replaced: previous !== null },
      });
    });
  }

  /** Revisa el soporte que subió el colaborador. */
  async review(
    principal: Principal,
    meta: RequestMeta,
    target: FileTarget,
    input: ReviewFileSupport,
  ): Promise<void> {
    await this.write(principal, meta, async (tx, actor) => {
      const { entry } = await openItem(tx, target);
      if (entry.status !== 'in_review')
        throw hrConflict('El ítem no tiene un soporte por revisar.');
      const accepted = input.decision === 'received';
      const reason = accepted ? null : input.reason;
      const support = await closeCurrentSupport(tx, actor, target, {
        state: input.decision,
        reason,
      });
      if (support === null) throw hrConflict('El ítem no tiene un soporte por revisar.');
      await storeItem(tx, actor, target, {
        status: accepted ? 'received' : 'pending',
        documentId: accepted ? support.fileId : null,
        rejectionReason: reason,
      });
      await auditItem(tx, actor, target, {
        action: 'hr.file.review',
        changes: { decision: input.decision, reason },
      });
    });
  }

  /** Retira el soporte vigente con su motivo; el archivo sigue las reglas de retención. */
  async withdraw(
    principal: Principal,
    meta: RequestMeta,
    target: FileTarget,
    input: WithdrawFileSupport,
  ): Promise<void> {
    await this.write(principal, meta, async (tx, actor) => {
      const { entry } = await openItem(tx, target);
      assertEditable(entry);
      const closing = { state: 'withdrawn', reason: input.reason };
      const support = await closeCurrentSupport(tx, actor, target, closing);
      if (support === null) throw hrConflict('El ítem no tiene un soporte para retirar.');
      await storeItem(tx, actor, target, {
        status: 'pending',
        documentId: null,
        rejectionReason: null,
      });
      await auditItem(tx, actor, target, {
        action: 'hr.file.withdraw',
        changes: { reason: input.reason, previous_status: entry.status },
      });
    });
  }

  /** Estado puesto a mano, sin tocar el soporte. */
  async update(
    principal: Principal,
    meta: RequestMeta,
    target: FileTarget,
    input: UpdateFileEntry,
  ): Promise<void> {
    await this.write(principal, meta, async (tx, actor) => {
      const { owner, entry } = await openItem(tx, target);
      assertEditable(entry);
      if (entry.status === 'in_review') {
        throw hrConflict('Revise primero el soporte que subió el colaborador.');
      }
      if (entry.has_support && input.status !== 'received') {
        throw hrConflict('Retire el soporte antes de cambiar el estado.');
      }
      await ensureFileRow(tx, actor.tenantId, owner, target.item);
      const change: ItemChange = {
        status: input.status,
        note: input.note,
        rejectionReason: null,
        ...(entry.has_support ? {} : { documentId: null }),
      };
      await storeItem(tx, actor, target, change);
      await auditItem(tx, actor, target, {
        action: 'hr.file.update',
        changes: { from: entry.status, to: input.status, note: input.note },
      });
    });
  }
}
