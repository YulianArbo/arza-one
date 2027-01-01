import { Inject, Injectable } from '@nestjs/common';
import type { TrainingAreas, TrainingPeople } from '@arza/contracts';

import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { sameLine } from '../domain/training-audience.js';
import { progressOf } from '../domain/training-progress.js';
import { employeeRefs, refOf, userRefs, type HrViewer } from './hr-support.js';
import {
  isManagedBy,
  isOpen,
  participantsOf,
  WITH_DETAIL,
  type InternalRow,
  type Participant,
} from './internal-training-support.js';
import {
  areaOf,
  asLoader,
  assertLoads,
  positionNameOf,
  type Loader,
  type OrgSnapshot,
} from './training-audience.js';

// Seguimiento de las capacitaciones internas (B53): un jefe, persona por persona de su línea; quien
// publica para la compañía, solo cifras por área.

interface Followed {
  readonly row: InternalRow;
  readonly participants: ReadonlyMap<string, Participant>;
}

async function publishedRows(
  tx: TenantTransaction,
  org: OrgSnapshot,
  isFollowed: (row: InternalRow) => boolean,
): Promise<Followed[]> {
  const rows = await tx.hrTraining.findMany({
    where: {
      origin: 'internal',
      deletedAt: null,
      publishedAt: { not: null },
      status: { not: 'cancelled' },
    },
    include: WITH_DETAIL,
    orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
    take: 300,
  });
  return rows.filter(isFollowed).map((row) => ({
    row,
    participants: new Map(participantsOf(org, row).map((one) => [one.employeeId, one])),
  }));
}

/** Lo suyo, lo que cargaron los jefes de su línea y lo general; nunca lo de otra gerencia. */
function followedBy(org: OrgSnapshot, loader: Loader): (row: InternalRow) => boolean {
  return (row) =>
    row.audience === 'company' ||
    isManagedBy(row, loader) ||
    (!row.companyWide &&
      loader.positionId !== null &&
      sameLine(org, loader.positionId, row.ownerPositionId));
}

@Injectable()
export class InternalTrainingFollowUp {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async people(viewer: HrViewer): Promise<TrainingPeople> {
    return asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      assertLoads(loader);
      const team = org.staff.filter(
        ({ positionId, userId }) => loader.line.has(positionId) && userId !== loader.userId,
      );
      const followed = await publishedRows(tx, org, followedBy(org, loader));
      const names = await employeeRefs(tx, team);
      const owners = await userRefs(
        tx,
        followed.map(({ row }) => row.ownerId),
      );
      return team.map((member) => ({
        employee: names.get(member.id) ?? { id: member.id, name: 'Colaborador' },
        position: positionNameOf(org, member.positionId) ?? 'Sin cargo',
        area: areaOf(org, member.positionId).name,
        trainings: followed.flatMap(({ row, participants }) => {
          const progress = participants.get(member.id);
          if (progress === undefined) return [];
          return [
            {
              id: row.id,
              title: row.title,
              owner: refOf(owners, row.ownerId) ?? { id: row.id, name: 'Persona' },
              status: progressOf(progress, isOpen(row)),
              // La nota es de quien cargó la capacitación, no de los demás jefes.
              score: isManagedBy(row, loader) ? progress.bestScore : null,
            },
          ];
        }),
      }));
    });
  }

  async areas(viewer: HrViewer): Promise<TrainingAreas> {
    return asLoader(this.database, viewer, async ({ tx, org, loader }) => {
      if (!loader.company) throw permissionDenied();
      const followed = await publishedRows(tx, org, ({ audience }) => audience === 'company');
      const areas = new Map<string, TrainingAreas[number]>();
      for (const member of org.staff) {
        const area = areaOf(org, member.positionId);
        const progress = followed.flatMap(({ participants }) => participants.get(member.id) ?? []);
        const approved = progress.filter(({ approvedAt }) => approvedAt !== null);
        const total = areas.get(area.id) ?? { area, people: 0, assigned: 0, approved: 0 };
        areas.set(area.id, {
          area,
          people: total.people + 1,
          assigned: total.assigned + progress.length,
          approved: total.approved + approved.length,
        });
      }
      return [...areas.values()].sort((a, b) => a.area.name.localeCompare(b.area.name, 'es'));
    });
  }
}
