import {
  COURSE_ENROLLMENT_STATUS,
  DOCUMENT_SEX,
  MARITAL_STATUS,
  SOCIAL_SECURITY,
  SOCIAL_SECURITY_KINDS,
} from '@arza/contracts';

import type { HrEmployee } from '../../../generated/prisma/client.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import { bogotaToday, catalogLabels, fromCalendarDate, placeName } from '../../core/index.js';
import { disposeAttachedFile } from '../../doc/index.js';
import {
  outcomeFor,
  shownDate,
  type ErasureOutcome,
  type PersonalDataSource,
} from '../../privacy/index.js';
import { readEmployeeContact } from './employee-contact.js';
import { readPersonal, readSection } from './employee-record-store.js';

// Lo que Talento humano guarda de un titular, para Privacidad (B42, decisión 8). La historia
// laboral de un colaborador se conserva por deber legal y queda bloqueada; las candidaturas que no
// terminaron en contratación se suprimen: hoja de vida retirada y notas de evaluación borradas.
// Los conceptos médicos y el proceso disciplinario no salen en la entrega: el titular los pide por
// el canal reservado de cada uno.

const LABOR_RETENTION =
  'Historia laboral: se conserva por las obligaciones laborales y de seguridad social del empleador (Código Sustantivo del Trabajo).';

/**
 * La base de datos solo admite suprimir una candidatura descartada: si sigue en curso, queda
 * descartada hoy con el motivo de la supresión (su retención ya no aplica: los datos se borran).
 */
function discardedFor(candidate: { readonly stage: string }, at: Date) {
  const reason = { talentBank: false, discardReason: 'Datos suprimidos a pedido del titular' };
  if (candidate.stage === 'discarded') return reason;
  const discardedOn = fromCalendarDate(bogotaToday(at));
  const retentionUntil = new Date(discardedOn.getTime() + 86_400_000);
  return { ...reason, stage: 'discarded', discardedOn, retentionUntil };
}

/** Datos personales de la ficha (B52). */
function recordData(cipher: FieldCipher, row: HrEmployee) {
  const personal = readPersonal(cipher, row);
  const sex = personal.sex === undefined ? null : DOCUMENT_SEX[personal.sex];
  const marital = personal.marital_status ?? null;
  const emergency = personal.emergency_contact ?? null;
  return [
    { label: 'Nacimiento', value: personal.birth_date ?? null },
    { label: 'Sexo según el documento', value: sex },
    { label: 'Nacionalidad', value: personal.nationality ?? null },
    {
      label: 'Municipio de residencia',
      value: placeName(personal.municipality_code ?? '') ?? null,
    },
    { label: 'Barrio o vereda', value: personal.neighborhood ?? personal.rural_area ?? null },
    { label: 'Contacto de emergencia', value: emergency === null ? null : emergency.name },
    { label: 'Estado civil', value: marital === null ? null : MARITAL_STATUS[marital] },
    {
      label: 'Beneficiarios',
      value: personal.beneficiaries?.map(({ name }) => name).join(', ') ?? null,
    },
  ];
}

/** Estudios, experiencia y seguridad social de la ficha (B52), en una línea cada uno. */
async function sectionsData(
  cipher: FieldCipher,
  tx: Parameters<PersonalDataSource['collect']>[0],
  row: HrEmployee,
) {
  const studies = (await readSection(tx, cipher, row, 'studies')).data;
  const jobs = (await readSection(tx, cipher, row, 'experience')).data;
  const references = (await readSection(tx, cipher, row, 'references')).data.references;
  const social = (await readSection(tx, cipher, row, 'social_security')).data;
  const entities = [];
  for (const kind of SOCIAL_SECURITY_KINDS) {
    const { label, catalog } = SOCIAL_SECURITY[kind];
    const code = social?.[kind].entity ?? null;
    const names = code === null ? null : await catalogLabels(tx, catalog);
    entities.push({ label, value: code === null ? null : (names?.get(code) ?? code) });
  }
  const joined = (values: readonly string[]) => (values.length === 0 ? null : values.join('; '));
  return {
    title: 'Ficha del colaborador',
    fields: [
      { label: 'Estudios', value: joined(studies.map((s) => `${s.title}, ${s.institution}`)) },
      { label: 'Experiencia', value: joined(jobs.map((j) => `${j.position}, ${j.company}`)) },
      { label: 'Referencias', value: joined(references.map(({ name }) => name)) },
      ...entities,
    ],
  };
}

function employeeData(cipher: FieldCipher, row: HrEmployee) {
  const contact = readEmployeeContact(cipher, row);
  return {
    title: 'Vinculación laboral',
    fields: [
      { label: 'Ingreso', value: shownDate(row.hireDate) },
      { label: 'Retiro', value: shownDate(row.terminationDate) },
      { label: 'Correo de trabajo', value: row.workEmail },
      { label: 'Modalidad', value: row.workMode },
      { label: 'Correo personal', value: contact.personal_email },
      { label: 'Teléfono personal', value: contact.personal_phone },
      { label: 'Dirección', value: contact.address },
      ...recordData(cipher, row),
    ],
  };
}

/** Cursos con su estado, capacitaciones con su nota y actividades de bienestar en las que se inscribió (B53). */
async function wellbeingData(tx: Parameters<PersonalDataSource['collect']>[0], employeeId: string) {
  const courses = await tx.hrCourseEnrollment.findMany({
    where: { employeeId, deletedAt: null },
    include: { course: { select: { title: true } } },
    orderBy: { requestedAt: 'asc' },
  });
  const activities = await tx.hrTraining.findMany({
    where: { origin: 'board', attendance: { some: { employeeId, deletedAt: null } } },
    orderBy: { scheduledOn: 'asc' },
  });
  const trainings = await tx.hrTrainingAttendance.findMany({
    where: { employeeId, deletedAt: null, training: { origin: 'internal', deletedAt: null } },
    include: { training: { select: { title: true } } },
    orderBy: { createdAt: 'asc' },
  });
  const joined = (values: readonly string[]) => (values.length === 0 ? null : values.join('; '));
  const labels: Readonly<Record<string, string>> = COURSE_ENROLLMENT_STATUS;
  return {
    title: 'Bienestar y formación',
    fields: [
      {
        label: 'Cursos',
        value: joined(courses.map((row) => `${row.course.title}: ${labels[row.status] ?? ''}`)),
      },
      { label: 'Actividades', value: joined(activities.map(({ title }) => title)) },
      {
        label: 'Capacitaciones internas',
        value: joined(
          trainings.map(({ training, bestScore }) =>
            bestScore === null ? training.title : `${training.title}: ${String(bestScore)} %`,
          ),
        ),
      },
    ],
  };
}

async function collect(
  cipher: FieldCipher,
  tx: Parameters<PersonalDataSource['collect']>[0],
  holder: Parameters<PersonalDataSource['collect']>[1],
): ReturnType<PersonalDataSource['collect']> {
  const employees = await tx.hrEmployee.findMany({
    where: { partyId: holder.partyId, deletedAt: null },
    orderBy: { hireDate: 'asc' },
  });
  const candidates = await tx.hrCandidate.findMany({
    where: { partyId: holder.partyId, erasedAt: null, deletedAt: null },
    include: { vacancy: { select: { code: true } } },
    orderBy: { appliedOn: 'asc' },
  });
  const records = [];
  for (const row of employees) {
    records.push(await sectionsData(cipher, tx, row), await wellbeingData(tx, row.id));
  }
  return [
    ...employees.map((row) => employeeData(cipher, row)),
    ...records,
    ...candidates.map((row) => ({
      title: `Candidatura a la vacante ${row.vacancy.code}`,
      fields: [
        { label: 'Se postuló', value: shownDate(row.appliedOn) },
        { label: 'Etapa', value: row.stage },
        { label: 'Hoja de vida', value: row.resumeFileId === null ? 'No' : 'Sí' },
        { label: 'Banco de hojas de vida', value: row.talentBank ? 'Sí' : 'No' },
      ],
    })),
  ];
}

const erase: PersonalDataSource['erase'] = async (tx, holder, actor): Promise<ErasureOutcome> => {
  const employees = await tx.hrEmployee.count({ where: { partyId: holder.partyId } });
  const candidates = await tx.hrCandidate.findMany({
    where: { partyId: holder.partyId, erasedAt: null, deletedAt: null },
  });
  if (employees > 0) return outcomeFor(employees + candidates.length, 'blocked', LABOR_RETENTION);
  const storageKeys: string[] = [];
  for (const candidate of candidates) {
    const key =
      candidate.resumeFileId === null
        ? null
        : await disposeAttachedFile(tx, candidate.resumeFileId, actor.at);
    if (key !== null) storageKeys.push(key);
    await tx.hrCandidate.update({
      where: { id: candidate.id },
      data: { ...discardedFor(candidate, actor.at), erasedAt: actor.at, resumeFileId: null },
    });
    await tx.hrSelectionEvaluation.updateMany({
      where: { candidateId: candidate.id, deletedAt: null },
      data: { note: null, evaluatorId: null, deletedAt: actor.at },
    });
    await recordAuditEvent(tx, {
      tenantId: actor.tenantId,
      occurredAt: actor.at,
      actor: actor.userId === null ? { kind: 'system' } : { kind: 'user', id: actor.userId },
      action: 'hr.candidate.erase',
      entityType: 'hr_candidate',
      entityId: candidate.id,
      result: 'success',
      changes: { request_code: actor.requestCode, resume: candidate.resumeFileId !== null },
      meta: actor.meta,
    });
  }
  return { ...outcomeFor(candidates.length, 'erased'), storageKeys };
};

export function hrPersonalData(cipher: FieldCipher): PersonalDataSource {
  return {
    key: 'hr',
    title: 'Talento humano',
    collect: (tx, holder) => collect(cipher, tx, holder),
    erase,
  };
}
