import { Inject, Injectable } from '@nestjs/common';
import type {
  DownloadLinkResponse,
  EmploymentCertificateList,
  IssueEmploymentCertificate,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';

import type { Principal } from '../../../platform/access/principal.js';
import type { HrEmployee, HrEmploymentCertificate } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { AttachedFileLinks } from '../../doc/index.js';
import {
  completeCertificateItem,
  issueCertificate,
  openOffboarding,
  requireEmployeeOnRecord,
  type IssuedCertificate,
} from './certificate-issue.js';
import { certificateList, certificatePdf } from './certificate-views.js';
import {
  auditHr,
  hrConflict,
  hrNotFound,
  lockKey,
  requireOwnEmployee,
  type HrActor,
} from './hr-support.js';

// Certificados laborales (B36; B51, E5.1, decisiones 33 a 35). El colaborador activo los pide y ve
// los suyos; Talento Humano los revisa, los expide sin solicitud al personal activo o retirado y
// los descarga desde la ficha.

interface Target {
  readonly employeeId: string;
  readonly id: string;
}

interface DirectIssue {
  readonly employee: HrEmployee;
  readonly id: string;
  readonly origin: 'direct' | 'offboarding';
  readonly input: IssueEmploymentCertificate;
}

async function storeIssued(
  tx: TenantTransaction,
  actor: HrActor,
  direct: DirectIssue,
  issued: IssuedCertificate,
): Promise<void> {
  await tx.hrEmploymentCertificate.create({
    data: {
      id: direct.id,
      tenantId: actor.tenantId,
      employeeId: direct.employee.id,
      includeSalary: direct.input.include_salary,
      status: 'issued',
      origin: direct.origin,
      addressee: direct.input.addressee,
      decidedBy: actor.userId,
      decidedAt: actor.at,
      ...issued,
    },
  });
  await auditHr(tx, actor, {
    action: 'hr.employment_certificate.issue',
    entityType: 'hr_employment_certificate',
    entityId: direct.id,
    changes: {
      origin: direct.origin,
      include_salary: direct.input.include_salary,
      past: issued.past,
      delivery: issued.delivery,
    },
  });
}

/** Expide lo que pidió el colaborador, con o sin salario, dirigido «A quien interese». */
function issueRequested(
  tx: TenantTransaction,
  actor: HrActor,
  input: {
    readonly employee: HrEmployee;
    readonly row: HrEmploymentCertificate;
    readonly mayReadSalary: boolean;
  },
): Promise<IssuedCertificate> {
  const { employee, row, mayReadSalary } = input;
  const options = { includeSalary: row.includeSalary, origin: 'request', addressee: null } as const;
  return issueCertificate(tx, actor, { employee, id: row.id, mayReadSalary }, options);
}

@Injectable()
export class EmploymentCertificates {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  private actor(principal: Principal, meta: RequestMeta): HrActor {
    return { tenantId: principal.tenantId, userId: principal.userId, meta, at: this.clock.now() };
  }

  /** Los propios, o los de una ficha (activa o retirada) para Talento Humano. */
  async list(principal: Principal, employeeId?: string): Promise<EmploymentCertificateList> {
    return this.database.withTenant(principal, async (tx) => {
      const employee =
        employeeId === undefined
          ? await requireOwnEmployee(tx, principal.userId)
          : await requireEmployeeOnRecord(tx, employeeId);
      return certificateList(tx, employee.id);
    });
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
    target: Target & { readonly version: number },
    decision: { readonly issue: boolean; readonly mayReadSalary: boolean },
  ): Promise<void> {
    const actor = this.actor(principal, meta);
    await this.database.withTenant(principal, async (tx) => {
      const employee = await requireEmployeeOnRecord(tx, target.employeeId);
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
      const issued = decision.issue
        ? await issueRequested(tx, actor, { employee, row, mayReadSalary: decision.mayReadSalary })
        : null;
      const status = issued === null ? 'rejected' : 'issued';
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
      if (issued !== null) await completeCertificateItem(tx, actor, employee.id, issued.code);
    });
  }

  /** Expedición directa, sin solicitud (decisión 33); durante un retiro, «Terminación del contrato». */
  async issue(
    principal: Principal,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly mayReadSalary: boolean },
    input: IssueEmploymentCertificate,
  ): Promise<string> {
    const actor = this.actor(principal, meta);
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireEmployeeOnRecord(tx, target.employeeId);
      await lockKey(tx, 'hr.certificate:' + employee.id);
      const origin = (await openOffboarding(tx, employee.id)) === null ? 'direct' : 'offboarding';
      const id = uuidv7();
      const issued = await issueCertificate(
        tx,
        actor,
        { employee, id, mayReadSalary: target.mayReadSalary },
        { includeSalary: input.include_salary, origin, addressee: input.addressee },
      );
      await storeIssued(tx, actor, { employee, id, origin, input }, issued);
      await completeCertificateItem(tx, actor, employee.id, issued.code);
      return id;
    });
  }

  /** El PDF de un certificado propio. */
  async download(
    principal: Principal,
    meta: RequestMeta,
    id: string,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireOwnEmployee(tx, principal.userId);
      return this.link(tx, { principal, meta }, { employeeId: employee.id, id }, true);
    });
  }

  /** El PDF desde la ficha: el certificado con salario exige ver el salario. */
  async staffDownload(
    principal: Principal,
    meta: RequestMeta,
    target: Target,
    mayReadSalary: boolean,
  ): Promise<DownloadLinkResponse> {
    return this.database.withTenant(principal, async (tx) => {
      const employee = await requireEmployeeOnRecord(tx, target.employeeId);
      const own = { employeeId: employee.id, id: target.id };
      return this.link(tx, { principal, meta }, own, mayReadSalary);
    });
  }

  private async link(
    tx: TenantTransaction,
    viewer: { readonly principal: Principal; readonly meta: RequestMeta },
    target: Target,
    mayReadSalary: boolean,
  ): Promise<DownloadLinkResponse> {
    const row = await tx.hrEmploymentCertificate.findFirst({
      where: { id: target.id, employeeId: target.employeeId, status: 'issued', deletedAt: null },
    });
    if (row === null) throw hrNotFound('No se encontró el certificado.');
    if (row.includeSalary && !mayReadSalary) throw permissionDenied();
    const fileId = await certificatePdf(tx, row);
    if (fileId === null) throw hrConflict('El certificado todavía no está disponible.');
    return this.links.issue(tx, viewer.principal, fileId, viewer.meta);
  }
}
