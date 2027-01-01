import { Inject, Injectable } from '@nestjs/common';
import {
  MAX_TRAINING_MATERIALS,
  type AddTrainingMaterial,
  type DownloadLinkResponse,
} from '@arza/contracts';

import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { auditHr, hrConflict, hrNotFound, type HrActor, type HrViewer } from './hr-support.js';
import {
  assertEditable,
  internalRow,
  isSeenBy,
  missingTraining,
  requireManaged,
  saveRow,
  type InternalRow,
} from './internal-training-support.js';
import { asLoader } from './training-audience.js';
import { assertOwnFile, type VersionedTarget } from './wellbeing-support.js';

// Material y soporte de una capacitación interna (B53), para quien la carga y Talento humano.

@Injectable()
export class InternalTrainingMaterials {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async add(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    input: AddTrainingMaterial,
  ): Promise<string> {
    const actor: HrActor = { ...viewer.principal, at: this.clock.now(), meta };
    return asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertEditable(row);
      if (row.materials.length >= MAX_TRAINING_MATERIALS) {
        throw hrConflict(`Son máximo ${String(MAX_TRAINING_MATERIALS)} materiales.`);
      }
      if (input.file_id !== null) {
        await assertOwnFile(tx, viewer.principal, input.file_id, 'material');
      }
      const material = await tx.hrTrainingMaterial.create({
        data: {
          tenantId: row.tenantId,
          trainingId: row.id,
          title: input.title,
          fileId: input.file_id,
          url: input.url,
          position: (row.materials.at(-1)?.position ?? 0) + 1,
        },
      });
      await saveRow(tx, row, {});
      await auditHr(tx, actor, {
        action: 'hr.internal_training.material_add',
        entityType: 'hr_training',
        entityId: row.id,
        changes: { material_id: material.id, title: input.title, file_id: input.file_id },
      });
      return material.id;
    });
  }

  async remove(
    viewer: HrViewer,
    meta: RequestMeta,
    target: VersionedTarget,
    materialId: string,
  ): Promise<void> {
    const actor: HrActor = { ...viewer.principal, at: this.clock.now(), meta };
    await asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await requireManaged(tx, loader, target);
      assertEditable(row);
      const material = materialOf(row, materialId);
      if (row.stage === 'published' && row.materials.length === 1) {
        throw hrConflict('Una capacitación publicada necesita al menos un material.');
      }
      await tx.hrTrainingMaterial.update({
        where: { id: material.id },
        data: { deletedAt: actor.at },
      });
      await saveRow(tx, row, {});
      await auditHr(tx, actor, {
        action: 'hr.internal_training.material_remove',
        entityType: 'hr_training',
        entityId: row.id,
        changes: { material_id: material.id, title: material.title },
      });
    });
  }

  async materialLink(
    viewer: HrViewer,
    meta: RequestMeta,
    id: string,
    materialId: string,
  ): Promise<DownloadLinkResponse> {
    return this.link(viewer, meta, id, (row) => materialOf(row, materialId).fileId);
  }

  async evidenceLink(
    viewer: HrViewer,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.link(viewer, meta, id, ({ evidenceFileId }) => evidenceFileId);
  }

  private async link(
    viewer: HrViewer,
    meta: RequestMeta,
    id: string,
    fileOf: (row: InternalRow) => string | null,
  ): Promise<DownloadLinkResponse> {
    return asLoader(this.database, viewer, async ({ tx, loader }) => {
      const row = await internalRow(tx, id);
      if (!isSeenBy(row, loader)) throw missingTraining();
      const fileId = fileOf(row);
      if (fileId === null) throw hrNotFound('El registro no tiene un archivo para abrir.');
      return this.links.issue(tx, viewer.principal, fileId, meta);
    });
  }
}

export function materialOf(row: InternalRow, id: string): InternalRow['materials'][number] {
  const material = row.materials.find((one) => one.id === id);
  if (material === undefined) throw hrNotFound('El material no existe.');
  return material;
}
