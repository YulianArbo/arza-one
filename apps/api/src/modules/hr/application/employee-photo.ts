import { Inject, Injectable } from '@nestjs/common';
import type { ImageUploadRequest, UploadLinkResponse } from '@arza/contracts';

import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  assertUsableImage,
  imageNotFound,
  PROFILE_IMAGES,
  type ProfileImages,
  type StoredImage,
} from '../../iam/index.js';
import { auditHr, hrNotFound, type HrActor, type HrViewer } from './hr-support.js';

// Foto del colaborador en la ficha (B51, E3): la pone Talento Humano, con una imagen PNG o JPG que
// subió y que pasó el antivirus. Es independiente de la foto de la cuenta (decisión 17). Quien solo
// ve lo propio ve solo la suya. Cada cambio queda en la auditoría.

async function requireEmployee(tx: TenantTransaction, id: string) {
  const row = await tx.hrEmployee.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, photoFileId: true },
  });
  if (row === null) throw hrNotFound('El colaborador no existe.');
  return row;
}

@Injectable()
export class EmployeePhoto {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PROFILE_IMAGES) private readonly images: ProfileImages,
  ) {}

  private actor(principal: Principal, meta: RequestMeta): HrActor {
    return { tenantId: principal.tenantId, userId: principal.userId, at: this.clock.now(), meta };
  }

  async requestUpload(
    principal: Principal,
    id: string,
    input: ImageUploadRequest,
    meta: RequestMeta,
  ): Promise<UploadLinkResponse> {
    await this.database.withTenant(principal, (tx) => requireEmployee(tx, id));
    return this.images.requestUpload(principal, input, meta);
  }

  async set(principal: Principal, id: string, fileId: string, meta: RequestMeta): Promise<void> {
    await this.database.withTenant(principal, async (tx) => {
      await requireEmployee(tx, id);
      assertUsableImage(await this.images.ownImageState(tx, principal, fileId));
      await this.change(tx, this.actor(principal, meta), id, fileId);
    });
  }

  async remove(principal: Principal, id: string, meta: RequestMeta): Promise<void> {
    await this.database.withTenant(principal, (tx) =>
      this.change(tx, this.actor(principal, meta), id, null),
    );
  }

  async open(viewer: HrViewer, id: string): Promise<StoredImage> {
    return this.database.withTenant(viewer.principal, async (tx) => {
      const own = hasUnconditionalPermission(viewer.ability, 'hr.employee.read')
        ? {}
        : { userId: viewer.principal.userId };
      const row = await tx.hrEmployee.findFirst({
        where: { id, deletedAt: null, ...own },
        select: { photoFileId: true },
      });
      const fileId = row?.photoFileId ?? null;
      const image = fileId === null ? null : await this.images.open(tx, fileId);
      if (image === null) throw imageNotFound();
      return image;
    });
  }

  private async change(
    tx: TenantTransaction,
    actor: HrActor,
    id: string,
    fileId: string | null,
  ): Promise<void> {
    const before = await requireEmployee(tx, id);
    if (before.photoFileId === fileId) return;
    await tx.hrEmployee.update({
      where: { id },
      data: { photoFileId: fileId, updatedAt: actor.at, updatedBy: actor.userId },
    });
    await auditHr(tx, actor, {
      action: fileId === null ? 'hr.employee.photo_remove' : 'hr.employee.photo_update',
      entityType: 'hr_employee',
      entityId: id,
      changes: { photo_file_id: { from: before.photoFileId, to: fileId } },
    });
  }
}
