import type { CertificateDelivery } from '@arza/contracts';

import type { HrEmployee, HrOffboarding } from '../../../generated/prisma/client.js';
import { permissionDenied } from '../../../platform/access/permission-denied.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday } from '../../core/index.js';
import { EMPLOYMENT_CERTIFICATE_CODE, recordSystemForm } from '../../doc/index.js';
import { candidateParties } from '../../party/index.js';
import { certificateData, isPast, type CertificateOptions } from './certificate-data.js';
import { auditHr, hrConflict, hrNotFound, type HrActor } from './hr-support.js';
import { checklistOf } from './offboarding-views.js';

// Expedir un certificado laboral (B51, E5.1): el Word oficial FT-GTH-096 se llena con los datos de
// la ficha. Al retirado le llega por correo personal (decisión 34); si hay un retiro en curso, el
// ítem «Certificado laboral entregado» queda hecho (decisión 35).

export interface IssuedCertificate {
  readonly recordId: string;
  readonly code: string;
  readonly past: boolean;
  readonly delivery: CertificateDelivery;
  readonly mailPending: boolean;
}

/** Ficha activa o retirada: Talento Humano también expide al personal que ya se fue. */
export async function requireEmployeeOnRecord(
  tx: TenantTransaction,
  employeeId: string,
): Promise<HrEmployee> {
  const employee = await tx.hrEmployee.findFirst({
    where: { id: employeeId, status: { in: ['active', 'terminated'] }, deletedAt: null },
  });
  if (employee === null) throw hrNotFound('El colaborador no existe o no tiene ficha vigente.');
  return employee;
}

export async function openOffboarding(
  tx: TenantTransaction,
  employeeId: string,
): Promise<HrOffboarding | null> {
  return tx.hrOffboarding.findFirst({
    where: { employeeId, status: 'in_progress', deletedAt: null },
  });
}

export async function issueCertificate(
  tx: TenantTransaction,
  actor: HrActor,
  target: { readonly employee: HrEmployee; readonly id: string; readonly mayReadSalary: boolean },
  options: CertificateOptions,
): Promise<IssuedCertificate> {
  if (options.includeSalary && !target.mayReadSalary) throw permissionDenied();
  const { code, data } = await certificateData(
    tx,
    target.employee,
    actor.userId,
    options,
    actor.at,
  );
  const record = await recordSystemForm(tx, actor, {
    templateCode: EMPLOYMENT_CERTIFICATE_CODE,
    entityType: 'hr_employee_certificate',
    entityId: target.id,
    data,
  });
  if (record === null) {
    throw hrConflict('Publique FT-GTH-096 con el Word oficial antes de expedir.');
  }
  const past = isPast(target.employee);
  // Sin correo personal en la ficha, Talento Humano lo descarga y lo entrega (decisión 34).
  const mailed = past && (await hasPersonalEmail(tx, target.employee));
  return {
    recordId: record.id,
    code,
    past,
    delivery: mailed ? 'email' : 'account',
    mailPending: mailed,
  };
}

async function hasPersonalEmail(tx: TenantTransaction, employee: HrEmployee): Promise<boolean> {
  const person = (await candidateParties(tx, [employee.partyId])).get(employee.partyId);
  return (person?.email ?? null) !== null;
}

/** Da por hecho el ítem del certificado del retiro en curso, si sigue pendiente. */
export async function completeCertificateItem(
  tx: TenantTransaction,
  actor: HrActor,
  employeeId: string,
  code: string,
): Promise<boolean> {
  const row = await openOffboarding(tx, employeeId);
  const entry = row === null ? undefined : checklistOf(row).find((e) => e.item === 'certificate');
  if (row === null || entry?.done_on !== null) return false;
  const doneOn = bogotaToday(actor.at);
  const note = `Certificado ${code} expedido`;
  const checklist = checklistOf(row).map((e) =>
    e.item === 'certificate' ? { ...e, done_on: doneOn, done_by: actor.userId, note } : e,
  );
  await tx.hrOffboarding.update({ where: { id: row.id }, data: { checklist } });
  await auditHr(tx, actor, {
    action: 'hr.offboarding.item',
    entityType: 'hr_offboarding',
    entityId: row.id,
    changes: { item: 'certificate', done_on: doneOn, by: 'certificate', code },
  });
  return true;
}
