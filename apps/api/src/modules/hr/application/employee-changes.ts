import { Inject, Injectable } from '@nestjs/common';
import {
  employeeChangeListSchema,
  type DecideEmployeeChange,
  type EmployeeChangeList,
  type RequestEmployeeChange,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  auditHr,
  hrConflict,
  lockKey,
  requireActiveEmployee,
  requireOwnEmployee,
} from './hr-support.js';

function context(tenantId: string, id: string, key: 'reason' | 'response'): string {
  return `hr.employee.change:${tenantId}:${id}:${key}`;
}

@Injectable()
export class EmployeeChanges {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private actor(principal: Principal, meta: RequestMeta) {
    return { tenantId: principal.tenantId, userId: principal.userId, meta, at: this.clock.now() };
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
        data: rows.map((row) => ({
          id: row.id,
          field: row.field,
          status: row.status,
          reason: this.cipher.decrypt(row.reason, context(principal.tenantId, row.id, 'reason')),
          response:
            row.response === null
              ? null
              : this.cipher.decrypt(row.response, context(principal.tenantId, row.id, 'response')),
          created_at: row.createdAt.toISOString(),
          version: row.version,
        })),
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
      await lockKey(tx, `hr.change:${principal.tenantId}:${employee.id}:${input.field}`);
      const where = {
        employeeId: employee.id,
        field: input.field,
        status: 'requested',
        deletedAt: null,
      };
      if ((await tx.hrEmployeeChange.count({ where })) > 0) {
        throw hrConflict('Ya tiene una solicitud abierta para este dato.');
      }
      const id = uuidv7();
      await tx.hrEmployeeChange.create({
        data: {
          id,
          tenantId: principal.tenantId,
          employeeId: employee.id,
          field: input.field,
          reason: this.cipher.encrypt(input.reason, context(principal.tenantId, id, 'reason')),
        },
      });
      await auditHr(tx, actor, {
        action: 'hr.employee.change.request',
        entityType: 'hr_employee_change',
        entityId: id,
        changes: { field: input.field, status: 'requested' },
      });
      return id;
    });
  }

  async decide(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly id: string; readonly version: number },
    input: DecideEmployeeChange,
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireActiveEmployee(tx, target.employeeId);
      const { count } = await tx.hrEmployeeChange.updateMany({
        where: {
          id: target.id,
          employeeId: employee.id,
          version: target.version,
          status: 'requested',
          deletedAt: null,
        },
        data: {
          status: input.decision,
          response: this.cipher.encrypt(
            input.response,
            context(principal.tenantId, target.id, 'response'),
          ),
          decidedAt: actor.at,
          decidedBy: principal.userId,
        },
      });
      if (count === 0) throw versionConflict();
      await auditHr(tx, actor, {
        action: 'hr.employee.change.decide',
        entityType: 'hr_employee_change',
        entityId: target.id,
        changes: { status: input.decision },
      });
    });
  }
}
