import { Inject, Injectable } from '@nestjs/common';
import {
  ACCEPTS_ACTIONS,
  ACTION_LOG_COLUMNS,
  nonconformityStatusSchema,
  type ActionOrigin,
  type ActionStatus,
  type CreateQmsAction,
  type QmsAction,
  type QmsCodeResponse,
  type QmsRef,
  type UpdateQmsAction,
} from '@arza/contracts';

import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import type { Principal } from '../../../platform/access/principal.js';
import { changesBetween } from '../../../platform/audit/audit-recorder.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { ExcelFile } from '../../../platform/http/excel-file.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, fromCalendarDate, reportColumns, reportFile } from '../../core/index.js';
import { reportFormat } from '../../doc/index.js';
import { activeCollaborators } from '../../iam/index.js';
import { assertPlan, insertAction, NO_LINK, notifyAssigned } from './action-records.js';
import { actionLogRow, actionViews } from './action-views.js';
import type { QmsViewer } from './nonconformities.js';
import {
  assertProcess,
  auditQms,
  qmsActorOf,
  qmsConflict,
  qmsInvalid,
  qmsNotFound,
  type Target,
} from './qms-support.js';

// Acciones correctivas y de mejora y su bitácora (B38, decisión 10; FT-SGC-005 y RE-SGC-002).
// Calidad las registra y edita mientras están abiertas; cada responsable ve las suyas.

export interface ActionFilter {
  readonly status?: ActionStatus | undefined;
  readonly origin_type?: ActionOrigin | undefined;
}

function assertManager(viewer: QmsViewer): void {
  if (!hasUnconditionalPermission(viewer.ability, 'qms.action.manage')) throw permissionDenied();
}

async function originLink(tx: TenantTransaction, input: CreateQmsAction) {
  if (input.origin_type === 'nonconformity') {
    const nc = await tx.qmsNonconformity.findFirst({
      where: { id: input.origin_id ?? '', deletedAt: null },
    });
    if (nc === null) throw qmsInvalid('La no conformidad no existe.');
    if (!ACCEPTS_ACTIONS.includes(nonconformityStatusSchema.parse(nc.status))) {
      throw qmsConflict('Registre las acciones después del análisis de causa.');
    }
    return { ...NO_LINK, nonconformityId: nc.id };
  }
  if (input.origin_type === 'risk') {
    const risk = await tx.qmsRisk.findFirst({
      where: { id: input.origin_id ?? '', status: 'active', deletedAt: null },
    });
    if (risk === null) throw qmsInvalid('El riesgo no existe o está retirado.');
    return { ...NO_LINK, riskId: risk.id };
  }
  await assertProcess(tx, input.process_id);
  return { ...NO_LINK, processId: input.process_id };
}

@Injectable()
export class Actions {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** La bitácora completa (RE-SGC-002), de la más reciente a la más antigua. */
  async list(principal: Principal, filter: ActionFilter): Promise<QmsAction[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.qmsAction.findMany({
        where: {
          deletedAt: null,
          ...(filter.status === undefined ? {} : { status: filter.status }),
          ...(filter.origin_type === undefined ? {} : { originType: filter.origin_type }),
        },
        orderBy: { code: 'desc' },
        take: 1000,
      });
      return actionViews(tx, rows, today);
    });
  }

  /** Cuentas internas activas, para elegir responsables. */
  async people(principal: Principal): Promise<QmsRef[]> {
    return this.database.withTenant(principal, async (tx) =>
      (await activeCollaborators(tx)).map((person) => ({
        id: person.id,
        name: person.displayName ?? person.email,
      })),
    );
  }

  /** Las acciones a cargo de la persona (Mi espacio). */
  async mine(principal: Principal): Promise<QmsAction[]> {
    const today = bogotaToday(this.clock.now());
    return this.database.withTenant(principal, async (tx) => {
      const rows = await tx.qmsAction.findMany({
        where: { deletedAt: null, responsibleId: principal.userId },
        orderBy: [{ dueOn: 'asc' }, { code: 'asc' }],
        take: 200,
      });
      return actionViews(tx, rows, today);
    });
  }

  /** La bitácora en Excel, con la huella de la descarga en la auditoría. */
  async export(principal: Principal, meta: RequestMeta): Promise<ExcelFile> {
    const actor = qmsActorOf(principal, this.clock.now(), meta);
    const actions = await this.list(principal, {});
    return this.database.withTenant(principal, async (tx) => {
      await auditQms(tx, actor, {
        action: 'qms.action.export',
        entityType: 'qms_action',
        entityId: actor.tenantId,
        changes: { rows: actions.length },
      });
      return reportFile(
        tx,
        { principal, meta, at: actor.at },
        {
          key: 'quality_actions',
          filters: 'todas las acciones',
          table: {
            columns: reportColumns(ACTION_LOG_COLUMNS, {
              'Fecha de apertura': 'date',
              'Fecha compromiso': 'date',
              'Fecha de ejecución': 'date',
              'Fecha de verificación': 'date',
            }),
            rows: actions.map(actionLogRow),
          },
          format: await reportFormat(tx, 'quality_actions'),
        },
      );
    });
  }

  async create(
    viewer: QmsViewer,
    meta: RequestMeta,
    input: CreateQmsAction,
  ): Promise<QmsCodeResponse> {
    assertManager(viewer);
    const actor = qmsActorOf(viewer.principal, this.clock.now(), meta);
    return this.database.withTenant(viewer.principal, async (tx) => {
      const link = await originLink(tx, input);
      await assertPlan(tx, actor, input);
      return insertAction(tx, actor, {
        originType: input.origin_type,
        link,
        description: input.description,
        responsibleId: input.responsible_id,
        dueOn: input.due_on,
        notes: input.notes,
      });
    });
  }

  /** Mientras está abierta, Calidad ajusta el plan; un nuevo responsable recibe el aviso. */
  async update(
    viewer: QmsViewer,
    meta: RequestMeta,
    target: Target,
    input: UpdateQmsAction,
  ): Promise<void> {
    assertManager(viewer);
    const actor = qmsActorOf(viewer.principal, this.clock.now(), meta);
    await this.database.withTenant(viewer.principal, async (tx) => {
      const row = await tx.qmsAction.findFirst({ where: { id: target.id, deletedAt: null } });
      if (row === null) throw qmsNotFound('La acción no existe.');
      if (row.status !== 'open') throw qmsConflict('Solo se edita una acción abierta.');
      await assertPlan(tx, actor, input);
      const data = {
        description: input.description,
        responsibleId: input.responsible_id,
        dueOn: fromCalendarDate(input.due_on),
        notes: input.notes,
      };
      const updated = await tx.qmsAction.updateMany({
        where: { id: row.id, version: target.version, status: 'open' },
        data: { ...data, escalatedOn: null },
      });
      if (updated.count !== 1) throw versionConflict();
      const audit = (value: { responsibleId: string; dueOn: Date }) => ({
        responsible_id: value.responsibleId,
        due_on: value.dueOn.toISOString().slice(0, 10),
      });
      await auditQms(tx, actor, {
        action: 'qms.action.update',
        entityType: 'qms_action',
        entityId: row.id,
        changes: changesBetween(audit(row), audit(data)),
      });
      if (row.responsibleId !== input.responsible_id) {
        await notifyAssigned(tx, actor, { ...row, ...data, dueOn: input.due_on });
      }
    });
  }
}
