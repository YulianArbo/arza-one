import { Inject, Injectable } from '@nestjs/common';
import {
  BREAK_TYPES_CATALOG,
  type BreakMaterialStatus,
  type ManagedBreakMaterial,
  type SaveBreakMaterial,
} from '@arza/contracts';

import type { SstBreakMaterial } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { idempotencyKeyReused } from '../../../platform/http/idempotency-key.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { isActiveCatalogCode } from '../../core/index.js';
import { attachedFiles } from '../../doc/index.js';
import { managedMaterialViews } from './break-views.js';
import {
  assertFile,
  auditSst,
  lockKey,
  sstConflict,
  sstInvalid,
  sstNotFound,
  type SstActor,
  type Target,
} from './sst-support.js';

// Material de las pausas activas (B53): lo carga SST con su fuente. Nadie más lo ve hasta que se
// publica. Retirarlo no cambia los registros: cada pausa guarda el nombre que tenía ese día.

const FILE_TYPES = /^(application\/pdf|image\/)/u;

function dataOf(input: SaveBreakMaterial) {
  return {
    title: input.title,
    type: input.type,
    minutes: input.minutes,
    posture: input.posture,
    withMusic: input.with_music,
    steps: input.steps,
    fileId: input.file_id,
    videoUrl: input.video_url,
    source: input.source,
  };
}

function auditOf(row: Pick<SstBreakMaterial, Exclude<keyof ReturnType<typeof dataOf>, 'steps'>>) {
  return {
    title: row.title,
    type: row.type,
    minutes: row.minutes,
    posture: row.posture,
    with_music: row.withMusic,
    file_id: row.fileId,
    video_url: row.videoUrl,
    source: row.source,
  };
}

/** Sin pasos, archivo ni video no hay nada que seguir. */
function assertContent(material: {
  readonly steps: unknown;
  readonly fileId: string | null;
  readonly videoUrl: string | null;
}): void {
  const hasSteps = Array.isArray(material.steps) && material.steps.length > 0;
  if (hasSteps || material.fileId !== null || material.videoUrl !== null) return;
  throw sstInvalid('Agregue los pasos, un archivo o un video antes de publicar.');
}

@Injectable()
export class BreakMaterials {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Todo el material, también los borradores y lo retirado: solo para SST. */
  async list(principal: Principal): Promise<ManagedBreakMaterial[]> {
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.sstBreakMaterial.findMany({
        where: { deletedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 500,
      });
      return managedMaterialViews(tx, rows);
    });
  }

  async create(
    principal: Principal,
    meta: RequestMeta,
    key: string,
    input: SaveBreakMaterial,
  ): Promise<string> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      await lockKey(tx, `sst.break_material:${actor.tenantId}:${key}`);
      const existing = await tx.sstBreakMaterial.findUnique({
        where: { tenantId_requestKey: { tenantId: actor.tenantId, requestKey: key } },
      });
      if (existing !== null) {
        if (existing.title !== input.title) throw idempotencyKeyReused();
        return existing.id;
      }
      await this.assertInput(tx, principal, input, null);
      const row = await tx.sstBreakMaterial.create({
        data: { ...dataOf(input), tenantId: actor.tenantId, requestKey: key },
      });
      await auditSst(tx, actor, {
        action: 'sst.break_material.create',
        entityType: 'sst_break_material',
        entityId: row.id,
        changes: { ...auditOf(row), steps: input.steps.length },
      });
      return row.id;
    });
  }

  async update(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    input: SaveBreakMaterial,
  ): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target.id);
      if (row.status === 'retired') throw sstConflict('El material está retirado.');
      await this.assertInput(tx, principal, input, row);
      const data = dataOf(input);
      if (row.status === 'published') assertContent(data);
      await this.write(tx, target, data);
      await auditSst(tx, actor, {
        action: 'sst.break_material.update',
        entityType: 'sst_break_material',
        entityId: row.id,
        changes: { ...changesBetween(auditOf(row), auditOf(data)), steps: input.steps.length },
      });
    });
  }

  /** Publicar un borrador o algo retirado, o retirar lo publicado. */
  async setStatus(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    status: Exclude<BreakMaterialStatus, 'draft'>,
  ): Promise<void> {
    const actor: SstActor = { ...principal, at: this.clock.now(), meta };
    const publishing = status === 'published';
    await this.database.withTenant(principal, async (tx) => {
      const row = await this.current(tx, target.id);
      if (publishing && row.status === 'published') throw sstConflict('Ya está publicado.');
      if (!publishing && row.status !== 'published') throw sstConflict('No está publicado.');
      if (publishing) assertContent(row);
      await this.write(tx, target, { status });
      await auditSst(tx, actor, {
        action: publishing ? 'sst.break_material.publish' : 'sst.break_material.retire',
        entityType: 'sst_break_material',
        entityId: row.id,
        changes: changesBetween({ status: row.status }, { status }),
      });
    });
  }

  private async write(
    tx: TenantTransaction,
    target: Target,
    data: ReturnType<typeof dataOf> | { readonly status: string },
  ): Promise<void> {
    const updated = await tx.sstBreakMaterial.updateMany({
      where: { id: target.id, version: target.version, deletedAt: null },
      data,
    });
    if (updated.count !== 1) throw versionConflict();
  }

  /** Lo que no cambió no se vuelve a exigir: el archivo pudo subirlo otra persona de SST. */
  private async assertInput(
    tx: TenantTransaction,
    principal: Principal,
    input: SaveBreakMaterial,
    before: SstBreakMaterial | null,
  ): Promise<void> {
    if (
      input.type !== before?.type &&
      !(await isActiveCatalogCode(tx, BREAK_TYPES_CATALOG, input.type))
    ) {
      throw sstInvalid('El tipo de pausa no está en el catálogo.');
    }
    if (input.file_id === null || input.file_id === before?.fileId) return;
    await assertFile(tx, principal, input.file_id);
    const file = (await attachedFiles(tx, [input.file_id])).get(input.file_id);
    if (!FILE_TYPES.test(file?.mime_type ?? '')) {
      throw sstInvalid('El archivo debe ser un PDF o una imagen.');
    }
  }

  private async current(tx: TenantTransaction, id: string): Promise<SstBreakMaterial> {
    const row = await tx.sstBreakMaterial.findFirst({ where: { id, deletedAt: null } });
    if (row === null) throw sstNotFound('El material no existe.');
    return row;
  }
}
