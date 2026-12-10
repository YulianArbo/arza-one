import { Inject, Injectable } from '@nestjs/common';
import {
  employeeChangeListSchema,
  type DecideEmployeeChange,
  type DownloadLinkResponse,
  type EmployeeChangeList,
  type RequestEmployeeChange,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { HrEmployeeChange } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks, attachablePdfForSignature } from '../../doc/index.js';
import { applyChange } from './employee-change-apply.js';
import { assertCatalogValue, parseStoredValue, visibleValue } from './employee-change-values.js';
import {
  auditHr,
  hrConflict,
  hrInvalid,
  hrNotFound,
  lockKey,
  requireActiveEmployee,
  requireOwnEmployee,
} from './hr-support.js';

// Cambios de datos protegidos (B36; B51, E5.2). El colaborador pide el cambio con el valor nuevo
// y su soporte; Talento Humano decide y, si aprueba, el cambio queda aplicado en Terceros en la
// misma transacción. El motivo, la respuesta y el valor se guardan cifrados, atados a su fila.

type Secret = 'reason' | 'response' | 'value';

function context(tenantId: string, id: string, key: Secret): string {
  return `hr.employee.change:${tenantId}:${id}:${key}`;
}

interface Target {
  readonly employeeId: string;
  readonly id: string;
}

@Injectable()
export class EmployeeChanges {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  private actor(principal: Principal, meta: RequestMeta) {
    return { tenantId: principal.tenantId, userId: principal.userId, meta, at: this.clock.now() };
  }

  private open(tenantId: string, row: HrEmployeeChange, key: Secret, stored: string): string {
    return this.cipher.decrypt(stored, context(tenantId, row.id, key));
  }

  private requested(tenantId: string, row: HrEmployeeChange) {
    if (row.newValue === null) return null;
    return parseStoredValue(this.open(tenantId, row, 'value', row.newValue));
  }

  private view(tenantId: string, row: HrEmployeeChange) {
    const value = this.requested(tenantId, row);
    return {
      id: row.id,
      field: row.field,
      status: row.status,
      reason: this.open(tenantId, row, 'reason', row.reason),
      response: row.response === null ? null : this.open(tenantId, row, 'response', row.response),
      requested_value: value === null ? null : visibleValue(value),
      has_support: row.supportFileId !== null,
      applied_at: row.appliedAt?.toISOString() ?? null,
      created_at: row.createdAt.toISOString(),
      version: row.version,
    };
  }

  async list(principal: Principal, target?: string): Promise<EmployeeChangeList> {
    return this.database.withTenant(principal, async (tx) => {
      const employee =
        target === undefined
          ? await requireOwnEmployee(tx, principal.userId)
          : await requireActiveEmployee(tx, target);
      const rows = await tx.hrEmployeeChange.findMany({
        where: { employeeId: employee.id, deletedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
      });
      return employeeChangeListSchema.parse({
        data: rows.map((row) => this.view(principal.tenantId, row)),
      });
    });
  }

  async request(
    principal: Principal,
    meta: RequestMeta,
    input: RequestEmployeeChange,
  ): Promise<string> {
    const actor = this.actor(principal, meta);
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const { field } = input.value;
      await lockKey(tx, `hr.change:${principal.tenantId}:${employee.id}:${field}`);
      await assertRequestable(tx, principal, employee.id, input);
      const id = uuidv7();
      const { tenantId } = principal;
      const value = JSON.stringify(input.value);
      await tx.hrEmployeeChange.create({
        data: {
          id,
          tenantId,
          employeeId: employee.id,
          field,
          reason: this.cipher.encrypt(input.reason, context(tenantId, id, 'reason')),
          newValue: this.cipher.encrypt(value, context(tenantId, id, 'value')),
          supportFileId: input.support_file_id,
        },
      });
      await auditHr(tx, actor, {
        action: 'hr.employee.change.request',
        entityType: 'hr_employee_change',
        entityId: id,
        changes: { field, status: 'requested' },
      });
      return id;
    });
  }

  async decide(
    principal: Principal,
    meta: RequestMeta,
    target: Target & { readonly version: number },
    input: DecideEmployeeChange,
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireActiveEmployee(tx, target.employeeId);
      const row = await openRequest(tx, { employeeId: employee.id, id: target.id });
      if (row.version !== target.version) throw versionConflict();
      const value = input.decision === 'resolved' ? this.requested(principal.tenantId, row) : null;
      if (value !== null) {
        await applyChange(tx, { principal, meta, at: actor.at }, this.cipher, {
          employee,
          value,
          supportFileId: row.supportFileId,
          requestedBy: row.createdBy ?? principal.userId,
        });
      }
      await this.close(tx, principal, { row, input, at: actor.at, applied: value !== null });
      await auditHr(tx, actor, {
        action: 'hr.employee.change.decide',
        entityType: 'hr_employee_change',
        entityId: target.id,
        changes: { status: input.decision, applied: value !== null },
      });
    });
  }

  /** Cierra la solicitud y borra el valor pedido (decisión 41). */
  private async close(
    tx: TenantTransaction,
    principal: Principal,
    closing: {
      readonly row: HrEmployeeChange;
      readonly input: DecideEmployeeChange;
      readonly at: Date;
      readonly applied: boolean;
    },
  ): Promise<void> {
    const { row, input, at, applied } = closing;
    const response = context(principal.tenantId, row.id, 'response');
    const { count } = await tx.hrEmployeeChange.updateMany({
      where: { id: row.id, version: row.version, status: 'requested', deletedAt: null },
      data: {
        status: input.decision,
        response: this.cipher.encrypt(input.response, response),
        newValue: null,
        appliedAt: applied ? at : null,
        decidedAt: at,
        decidedBy: principal.userId,
      },
    });
    if (count === 0) throw versionConflict();
  }

  /** Enlace para que Talento Humano abra el soporte de la solicitud. */
  async support(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireActiveEmployee(tx, target.employeeId);
      const row = await tx.hrEmployeeChange.findFirst({
        where: { id: target.id, employeeId: employee.id, deletedAt: null },
      });
      const fileId = row?.supportFileId ?? null;
      if (fileId === null) throw hrNotFound('La solicitud no tiene un soporte.');
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}

/** Sin otra solicitud abierta del mismo dato, con un valor de catálogo y el soporte en PDF. */
async function assertRequestable(
  tx: TenantTransaction,
  principal: Principal,
  employeeId: string,
  input: RequestEmployeeChange,
): Promise<void> {
  const where = { employeeId, field: input.value.field, status: 'requested', deletedAt: null };
  if ((await tx.hrEmployeeChange.count({ where })) > 0) {
    throw hrConflict('Ya tiene una solicitud abierta para este dato.');
  }
  await assertCatalogValue(tx, input.value);
  if ((await attachablePdfForSignature(tx, principal, input.support_file_id)) === null) {
    throw hrInvalid('Adjunte el soporte en PDF, cargado por usted y revisado por el antivirus.');
  }
}

async function openRequest(tx: TenantTransaction, target: Target): Promise<HrEmployeeChange> {
  const row = await tx.hrEmployeeChange.findFirst({
    where: { id: target.id, employeeId: target.employeeId, deletedAt: null },
  });
  if (row === null) throw hrNotFound('La solicitud de cambio no existe.');
  if (row.status !== 'requested') throw versionConflict();
  return row;
}
