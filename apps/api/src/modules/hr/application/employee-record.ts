import { Inject, Injectable } from '@nestjs/common';
import {
  RECORD_SECTION_PERMISSIONS,
  SOCIAL_SECURITY_KINDS,
  type DownloadLinkResponse,
  type RecordSection,
  type RecordSectionResponse,
  type SaveRecordSection,
} from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday, toCalendarDate } from '../../core/index.js';
import { AttachedFileLinks } from '../../doc/index.js';
import { riskProblem } from '../domain/employee-record.js';
import { auditView } from './employee-access-log.js';
import { saveSection } from './employee-record-save.js';
import { readSection, writeSection } from './employee-record-store.js';
import { hasMinors, sectionView } from './employee-record-views.js';
import {
  auditHr,
  hrConflict,
  hrInvalid,
  hrNotFound,
  type HrActor,
  type HrViewer,
} from './hr-support.js';

// Pestañas de la ficha del colaborador (B52). Cada una pide su permiso sobre toda la empresa, deja
// su consulta en la auditoría y se guarda por separado. La auditoría de un cambio lleva los nombres
// de los campos, nunca los valores.

export interface SectionTarget {
  readonly employeeId: string;
  readonly section: RecordSection;
}

type Verifiable = Extract<RecordSection, 'studies' | 'experience'>;

function assertSees(viewer: HrViewer, section: RecordSection): void {
  if (hasUnconditionalPermission(viewer.ability, RECORD_SECTION_PERMISSIONS[section])) return;
  throw permissionDenied();
}

async function requireEmployee(tx: TenantTransaction, id: string): Promise<HrEmployee> {
  const employee = await tx.hrEmployee.findFirst({ where: { id, deletedAt: null } });
  if (employee === null) throw hrNotFound('El colaborador no existe.');
  return employee;
}

/** La ARL debe cubrir a la persona desde su ingreso antes de vincularla. */
export async function assertRiskCovered(
  tx: TenantTransaction,
  cipher: FieldCipher,
  employee: Pick<HrEmployee, 'id' | 'tenantId' | 'hireDate'>,
): Promise<void> {
  const { data } = await readSection(tx, cipher, employee, 'social_security');
  const problem = riskProblem(data, toCalendarDate(employee.hireDate));
  if (problem !== null) throw hrConflict(problem);
}

@Injectable()
export class EmployeeRecordSections {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AttachedFileLinks) private readonly links: AttachedFileLinks,
  ) {}

  private actorOf({ principal }: HrViewer, meta: RequestMeta): HrActor {
    return { ...principal, at: this.clock.now(), meta };
  }

  async read(
    viewer: HrViewer,
    meta: RequestMeta,
    { employeeId, section }: SectionTarget,
  ): Promise<RecordSectionResponse> {
    assertSees(viewer, section);
    const actor = this.actorOf(viewer, meta);
    return this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await requireEmployee(tx, employeeId);
      const seesMinors = hasUnconditionalPermission(viewer.ability, 'hr.file.read');
      const query = { cipher: this.cipher, employee, at: actor.at, seesMinors };
      const view = await sectionView(tx, query, section);
      await auditView(tx, actor, employeeId, section);
      return view;
    });
  }

  async save(
    viewer: HrViewer,
    meta: RequestMeta,
    target: { readonly employeeId: string; readonly version: number },
    input: SaveRecordSection,
  ): Promise<void> {
    assertSees(viewer, input.section);
    const actor = this.actorOf(viewer, meta);
    await this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await requireEmployee(tx, target.employeeId);
      // Quien no ve a los menores los borraría al guardar la lista que sí ve.
      const seesMinors = hasUnconditionalPermission(viewer.ability, 'hr.file.read');
      const minors = { cipher: this.cipher, employee, at: actor.at };
      if (input.section === 'personal' && !seesMinors && hasMinors(minors)) {
        throw permissionDenied();
      }
      const context = {
        principal: viewer.principal,
        actor,
        cipher: this.cipher,
        employee,
        version: target.version,
      };
      const fields = await saveSection(tx, context, input);
      await auditHr(tx, actor, {
        action: 'hr.employee.record.update',
        entityType: 'hr_employee',
        entityId: employee.id,
        changes: { section: input.section, fields },
      });
    });
  }

  /** Marca un estudio o una experiencia como verificado contra su soporte, o lo devuelve. */
  async verify(
    viewer: HrViewer,
    meta: RequestMeta,
    target: {
      readonly employeeId: string;
      readonly section: Verifiable;
      readonly item: string;
      readonly version: number;
    },
    verified: boolean,
  ): Promise<void> {
    const { employeeId, section, item: id, version } = target;
    assertSees(viewer, section);
    const actor = this.actorOf(viewer, meta);
    await this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await requireEmployee(tx, employeeId);
      const stored = await readSection(tx, this.cipher, employee, section);
      if (stored.version !== version) throw versionConflict();
      const item = stored.data.find((row) => row.id === id);
      if (item === undefined) throw hrNotFound('El registro no existe.');
      if (item.support_file_id === null) throw hrInvalid('Adjunte el soporte antes de verificar.');
      const mark = verified
        ? { verified_by: actor.userId, verified_on: bogotaToday(actor.at) }
        : { verified_by: null, verified_on: null };
      const data = stored.data.map((row) => (row.id === id ? { ...row, ...mark } : row));
      await writeSection(tx, this.cipher, employee, {
        section,
        version,
        data: data as typeof stored.data,
      });
      await auditHr(tx, actor, {
        action: 'hr.employee.record.verify',
        entityType: 'hr_employee',
        entityId: employeeId,
        changes: { section, item: id, verified },
      });
    });
  }

  /** Enlace privado del soporte de una fila o de un subsistema. */
  async supportLink(
    viewer: HrViewer,
    meta: RequestMeta,
    target: SectionTarget & { readonly item: string },
  ): Promise<DownloadLinkResponse> {
    assertSees(viewer, target.section);
    return this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await requireEmployee(tx, target.employeeId);
      const fileId = await this.supportOf(tx, employee, target);
      if (fileId === null) throw hrNotFound('El soporte no existe.');
      return this.links.issue(tx, viewer.principal, fileId, meta);
    });
  }

  private async supportOf(
    tx: TenantTransaction,
    employee: HrEmployee,
    { section, item }: SectionTarget & { readonly item: string },
  ): Promise<string | null> {
    if (section === 'studies' || section === 'experience') {
      const { data } = await readSection(tx, this.cipher, employee, section);
      return data.find((row) => row.id === item)?.support_file_id ?? null;
    }
    if (section !== 'social_security') return null;
    const { data } = await readSection(tx, this.cipher, employee, section);
    const kind = SOCIAL_SECURITY_KINDS.find((candidate) => candidate === item);
    return kind === undefined ? null : (data?.[kind].support_file_id ?? null);
  }
}
