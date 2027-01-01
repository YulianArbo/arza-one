import { Inject, Injectable } from '@nestjs/common';
import {
  ownInternalTrainingDetailSchema,
  ownInternalTrainingSchema,
  type HrRef,
  type OpenedMaterial,
  type OwnInternalTraining,
  type OwnInternalTrainingDetail,
} from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, toCalendarDate } from '../../core/index.js';
import { AttachedFileLinks, attachedFiles } from '../../doc/index.js';
import { sourceFor } from '../domain/training-audience.js';
import { progressOf, quizReady } from '../domain/training-progress.js';
import {
  auditHr,
  employeeOfUser,
  requireOwnEmployee,
  userRefs,
  type HrActor,
} from './hr-support.js';
import { materialOf } from './internal-training-materials.js';
import { ensureParticipant } from './internal-training-participants.js';
import {
  isOpen,
  lockTraining,
  missingTraining,
  participantsOf,
  WITH_DETAIL,
  type InternalRow,
  type Participant,
} from './internal-training-support.js';
import { commonTrainingView } from './internal-training-views.js';
import { orgSnapshot, type OrgSnapshot } from './training-audience.js';

// Mis capacitaciones (B53): las que le llegan hoy a la persona y las que ya terminó. La persona
// sale siempre de la sesión.

export interface Received {
  readonly row: InternalRow;
  readonly progress: Participant;
}

/** Las publicadas que recibe, cada una solo con su propio avance. */
async function receivedBy(
  tx: TenantTransaction,
  org: OrgSnapshot,
  employee: HrEmployee,
  id?: string,
): Promise<Received[]> {
  const rows = await tx.hrTraining.findMany({
    where: {
      ...(id === undefined ? {} : { id }),
      origin: 'internal',
      deletedAt: null,
      publishedAt: { not: null },
    },
    include: {
      ...WITH_DETAIL,
      attendance: { where: { employeeId: employee.id, deletedAt: null } },
    },
    orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
  });
  return rows.flatMap((row) => {
    const progress = participantsOf(org, row).find(({ employeeId }) => employeeId === employee.id);
    return progress === undefined ? [] : [{ row, progress }];
  });
}

/** Una que le llega a la persona; si no, responde como si no existiera. */
export async function receivedTraining(
  tx: TenantTransaction,
  org: OrgSnapshot,
  own: HrEmployee,
  id: string,
): Promise<Received> {
  const [one] = await receivedBy(tx, org, own, id);
  if (one === undefined) throw missingTraining();
  return one;
}

@Injectable()
export class MyInternalTrainings {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(principal: Principal): Promise<OwnInternalTraining[]> {
    return this.database.withTenant(principal, async (tx) => {
      const own = await employeeOfUser(tx, principal.userId);
      if (own === null) return [];
      const org = await orgSnapshot(tx);
      const received = await receivedBy(tx, org, own);
      const owners = await userRefs(
        tx,
        received.map(({ row }) => row.ownerId),
      );
      return received.map((one) =>
        ownInternalTrainingSchema.parse(this.view(org, own, one, owners)),
      );
    });
  }

  async get(principal: Principal, id: string): Promise<OwnInternalTrainingDetail> {
    return this.database.withTenant(principal, async (tx) => {
      const own = await requireOwnEmployee(tx, principal.userId);
      const org = await orgSnapshot(tx);
      const one = await receivedTraining(tx, org, own, id);
      const { row, progress } = one;
      const owners = await userRefs(tx, [row.ownerId]);
      const files = await attachedFiles(
        tx,
        row.materials.flatMap(({ fileId }) => (fileId === null ? [] : [fileId])),
      );
      return ownInternalTrainingDetailSchema.parse({
        ...this.view(org, own, one, owners),
        materials: row.materials.map((material) => ({
          id: material.id,
          title: material.title,
          kind: material.fileId === null ? 'link' : 'file',
          mime_type: files.get(material.fileId ?? '')?.mime_type ?? null,
          opened: progress.openedMaterialIds.includes(material.id),
        })),
      });
    });
  }

  /** Abre un material y deja registrado que lo hizo mientras la capacitación esté abierta. */
  async open(
    principal: Principal,
    meta: RequestMeta,
    id: string,
    materialId: string,
  ): Promise<OpenedMaterial> {
    const actor: HrActor = { ...principal, at: this.clock.now(), meta };
    return this.database.withTenant(principal, async (tx) => {
      const own = await requireOwnEmployee(tx, principal.userId);
      await lockTraining(tx, id);
      const one = await receivedTraining(tx, await orgSnapshot(tx), own, id);
      if (one.row.status === 'cancelled') throw missingTraining();
      const material = materialOf(one.row, materialId);
      if (isOpen(one.row) && !one.progress.openedMaterialIds.includes(material.id)) {
        await this.recordOpened(tx, actor, one, material.id);
      }
      if (material.fileId === null) return { url: material.url ?? '', expires_at: null };
      return this.links.issue(tx, principal, material.fileId, meta);
    });
  }

  private async recordOpened(
    tx: TenantTransaction,
    actor: HrActor,
    { row, progress }: Received,
    materialId: string,
  ): Promise<void> {
    await ensureParticipant(tx, row, progress.employeeId);
    await tx.hrTrainingAttendance.updateMany({
      where: { trainingId: row.id, employeeId: progress.employeeId },
      data: { openedMaterialIds: { push: materialId } },
    });
    await auditHr(tx, actor, {
      action: 'hr.internal_training.material_open',
      entityType: 'hr_training',
      entityId: row.id,
      changes: { material_id: materialId },
    });
  }

  private view(
    org: OrgSnapshot,
    own: HrEmployee,
    { row, progress }: Received,
    owners: ReadonlyMap<string, HrRef>,
  ) {
    const open = isOpen(row);
    const late = row.dueOn !== null && toCalendarDate(row.dueOn) < bogotaToday(this.clock.now());
    return {
      ...commonTrainingView(org, row, owners),
      status: progressOf(progress, open),
      score: progress.bestScore,
      approved_at: progress.approvedAt?.toISOString() ?? null,
      source: sourceFor(org, row, own.positionId),
      overdue: open && late && progress.approvedAt === null,
      attended: progress.attended,
      quiz_ready:
        open &&
        quizReady(
          row.modality,
          row.materials.map(({ id }) => id),
          progress,
        ),
    };
  }
}
