import { Inject, Injectable } from '@nestjs/common';
import {
  employmentCertificateListSchema,
  type DownloadLinkResponse,
  type EmploymentCertificateList,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { Principal } from '../../../platform/access/principal.js';
import type { HrEmployee } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import {
  AttachedFileLinks,
  EMPLOYMENT_CERTIFICATE_CODE,
  recordSystemForm,
  systemFormPdf,
} from '../../doc/index.js';
import { certificateData } from './certificate-data.js';
import {
  auditHr,
  hrConflict,
  hrNotFound,
  lockKey,
  requireActiveEmployee,
  requireOwnEmployee,
} from './hr-support.js';

async function issueWord(
  tx: TenantTransaction,
  employee: HrEmployee,
  actor: Parameters<typeof recordSystemForm>[1] & { userId: string },
  row: { id: string; includeSalary: boolean },
  mayReadSalary: boolean,
): Promise<{ recordId: string; code: string }> {
  if (row.includeSalary && !mayReadSalary) throw permissionDenied();
  const { code, data } = await certificateData(
    tx,
    employee,
    actor.userId,
    row.includeSalary,
    actor.at,
  );
  const record = await recordSystemForm(tx, actor, {
    templateCode: EMPLOYMENT_CERTIFICATE_CODE,
    entityType: 'hr_employee_certificate',
    entityId: row.id,
    data,
  });
  if (record === null)
    throw hrConflict('Publique FT-GTH-096 con el Word oficial antes de expedir.');
  return { recordId: record.id, code };
}

@Injectable()
export class EmploymentCertificates {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  async list(principal: Principal, employeeId?: string): Promise<EmploymentCertificateList> {
    return this.database.withTenant(principal, async (tx) => {
      const employee =
        employeeId === undefined
          ? await requireOwnEmployee(tx, principal.userId)
          : await requireActiveEmployee(tx, employeeId);
      const rows = await tx.hrEmploymentCertificate.findMany({
        where: {
          employeeId: employee.id,
          deletedAt: null,
          ...(employeeId === undefined && { createdBy: principal.userId }),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
      });
      return employmentCertificateListSchema.parse({
        data: await Promise.all(
          rows.map(async (row) => ({
            id: row.id,
            status: row.status,
            include_salary: row.includeSalary,
            pdf_status:
              row.recordId === null
                ? null
                : ((await systemFormPdf(tx, row.recordId))?.status ?? null),
            code: row.code,
            created_at: row.createdAt.toISOString(),
            version: row.version,
          })),
        ),
      });
    });
  }

  private actor(principal: Principal, meta: RequestMeta) {
    return { tenantId: principal.tenantId, userId: principal.userId, meta, at: this.clock.now() };
  }

  async request(principal: Principal, meta: RequestMeta, includeSalary: boolean): Promise<string> {
    const actor = this.actor(principal, meta);
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      await lockKey(tx, 'hr.certificate:' + employee.id);
      const where = {
        employeeId: employee.id,
        includeSalary,
        status: 'requested',
        deletedAt: null,
      };
      if ((await tx.hrEmploymentCertificate.count({ where })) > 0) {
        throw hrConflict('Ya tiene un certificado de este tipo en trámite.');
      }
      const id = uuidv7();
      await tx.hrEmploymentCertificate.create({
        data: { id, tenantId: principal.tenantId, employeeId: employee.id, includeSalary },
      });
      await auditHr(tx, actor, {
        action: 'hr.employment_certificate.request',
        entityType: 'hr_employment_certificate',
        entityId: id,
        changes: { status: 'requested' },
      });
      return id;
    });
  }

  async decide(
    principal: Principal,
    meta: RequestMeta,
    target: { employeeId: string; id: string; version: number },
    decision: { issue: boolean; mayReadSalary: boolean },
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireActiveEmployee(tx, target.employeeId);
      await lockKey(tx, 'hr.certificate:' + employee.id);
      const where = {
        id: target.id,
        employeeId: employee.id,
        version: target.version,
        status: 'requested',
        deletedAt: null,
      };
      const row = await tx.hrEmploymentCertificate.findFirst({ where });
      if (row === null) throw versionConflict();
      const status = decision.issue ? 'issued' : 'rejected';
      const issued = decision.issue
        ? await issueWord(tx, employee, actor, row, decision.mayReadSalary)
        : null;
      await tx.hrEmploymentCertificate.updateMany({
        where,
        data: { status, decidedBy: principal.userId, decidedAt: actor.at, ...issued },
      });
      await auditHr(tx, actor, {
        action: 'hr.employment_certificate.decide',
        entityType: 'hr_employment_certificate',
        entityId: row.id,
        changes: { status },
      });
    });
  }

  async download(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      const row = await tx.hrEmploymentCertificate.findFirst({
        where: {
          id,
          employeeId: employee.id,
          createdBy: principal.userId,
          status: 'issued',
          deletedAt: null,
        },
      });
      const recordId = row?.recordId ?? null;
      if (recordId === null) throw hrNotFound('No se encontró el certificado.');
      const pdf = await systemFormPdf(tx, recordId);
      const fileId = pdf?.fileId ?? null;
      if (fileId === null) throw hrConflict('El certificado todavía no está disponible.');
      return this.links.issue(tx, principal, fileId, meta);
    });
  }
}
