import { Inject, Injectable } from '@nestjs/common';
import type { SstEmployeeSummary, SstInduction, SstMedicalStatus } from '@arza/contracts';

import { hasUnconditionalPermission, type AppAbility } from '../../../platform/access/ability.js';
import type { Principal } from '../../../platform/access/principal.js';
import { CLOCK, type Clock } from '../../../platform/clock/clock.js';
import { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import type { RequestMeta } from '../../../platform/http/request-meta.js';
import { bogotaToday } from '../../core/index.js';
import { activeEmployeeForSst, sstInductionOfEmployee } from '../../hr/index.js';
import { risksOfEmployee } from './hazards.js';
import { auditExamRead, examSummary, fullExam } from './medical-exams.js';
import { ppeStatusFor } from './ppe-status.js';
import { auditSst, sstNotFound, type SstActor } from './sst-support.js';

// Resumen de SST en la ficha (B51, E7.2, decisión 62): riesgos, EPP, inducción de SST y próxima
// evaluación médica para quien tiene `sst.read`. El concepto y las restricciones solo con
// `sst.medical.read`, y esa consulta queda en la auditoría. Sin incidentes ni quejas.

export interface SummaryViewer {
  readonly principal: Principal;
  readonly ability: AppAbility;
}

async function inductionOf(
  tx: TenantTransaction,
  employeeId: string,
): Promise<SstInduction | null> {
  const task = await sstInductionOfEmployee(tx, employeeId);
  if (task === null) return null;
  return { due_on: task.dueOn, done_on: task.doneOn, has_support: task.hasSupport };
}

@Injectable()
export class SstEmployeeSummaries {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(FieldCipher) private readonly cipher: FieldCipher,
  ) {}

  async summary(
    viewer: SummaryViewer,
    meta: RequestMeta,
    employeeId: string,
  ): Promise<SstEmployeeSummary> {
    const actor: SstActor = { ...viewer.principal, at: this.clock.now(), meta };
    const today = bogotaToday(actor.at);
    const medicalRead = hasUnconditionalPermission(viewer.ability, 'sst.medical.read');
    return this.database.withTenant(viewer.principal, async (tx) => {
      const employee = await activeEmployeeForSst(tx, employeeId);
      if (employee === null) throw sstNotFound('El colaborador no existe o no está activo.');
      return {
        risks: await risksOfEmployee(tx, employeeId),
        ppe: await ppeStatusFor(tx, employeeId, today),
        induction: await inductionOf(tx, employeeId),
        medical: await this.medicalOf(tx, { actor, employeeId, name: employee.name, medicalRead }),
      };
    });
  }

  /** La última evaluación; con `sst.medical.read`, su concepto y restricciones, auditados. */
  private async medicalOf(
    tx: TenantTransaction,
    target: {
      readonly actor: SstActor;
      readonly employeeId: string;
      readonly name: string;
      readonly medicalRead: boolean;
    },
  ): Promise<SstMedicalStatus | null> {
    const row = await tx.sstMedicalExam.findFirst({
      where: { employeeId: target.employeeId, deletedAt: null },
      orderBy: [{ examDate: 'desc' }, { id: 'desc' }],
    });
    if (row === null) return null;
    const today = bogotaToday(target.actor.at);
    const status = examSummary(row, target.name, today);
    const dates = {
      kind: status.kind,
      provider: status.provider,
      last_exam_on: status.exam_date,
      next_due_on: status.next_due_on,
      due_soon: status.due_soon,
    };
    if (!target.medicalRead) return { ...dates, concept: null, restrictions: null };
    await auditExamRead(tx, target.actor, row, 'sst.medical.read');
    // También en el registro de consultas de la ficha (B52).
    await auditSst(tx, target.actor, {
      action: 'hr.employee.view',
      entityType: 'hr_employee',
      entityId: target.employeeId,
      changes: { section: 'health' },
    });
    const exam = fullExam(this.cipher, row, target.name, today);
    return { ...dates, concept: exam.concept, restrictions: exam.restrictions };
  }
}
