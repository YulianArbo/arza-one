import { OFFBOARDING_ITEMS, offboardingItemSchema } from '@arza/contracts';
import { z } from 'zod';

import type { Handler, Notice } from './notice-types.js';

// Avisos de Talento humano del B36: al jefe (o a Talento humano si no hay jefe) cuando le piden una
// ausencia u horas extras, al colaborador cuando le responden, cuando su evaluación está lista y
// cuando lo citan a descargos, y a cada responsable de una tarea de un retiro. Los eventos solo
// traen identificadores y los destinatarios: el aviso no lleva datos del caso.

const recipientsSchema = z.object({ recipients: z.array(z.uuid()).default([]) });

/** AAAA-MM-DD como se muestra en Colombia: dd/mm/aaaa. */
function shownDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day ?? ''}/${month ?? ''}/${year ?? ''}`;
}

/** Un aviso igual para cada destinatario, salvo para quien causó el evento. */
function toEach(
  recipients: readonly string[],
  actorId: string | null,
  notice: Omit<Notice, 'userId'>,
): Notice[] {
  return recipients.filter((id) => id !== actorId).map((userId) => ({ userId, ...notice }));
}

const LEAVE_NEWS: Readonly<Record<string, string>> = {
  requested: 'Un colaborador de su equipo solicitó una ausencia que debe decidir',
  approved: 'Su solicitud de ausencia fue aprobada',
  rejected: 'Su solicitud de ausencia fue rechazada',
};

const OVERTIME_NEWS: Readonly<Record<string, string>> = {
  requested: 'Hay horas extras por autorizar de su equipo',
  authorized: 'Sus horas extras fueron autorizadas',
  rejected: 'Sus horas extras no fueron autorizadas',
};

const decisionSchema = recipientsSchema.extend({ decision: z.string() });

function newsHandler(
  kind: 'hr_leave_update' | 'hr_overtime_update',
  news: Readonly<Record<string, string>>,
): Handler {
  return (_tx, event) => {
    const payload = decisionSchema.parse(event.payload);
    const novedad = news[payload.decision];
    if (novedad === undefined) return Promise.resolve([]);
    const link = payload.decision === 'requested' ? '/app/mi-espacio/equipo' : '/app/mi-espacio';
    return Promise.resolve(
      toEach(payload.recipients, event.actorId, { kind, values: { novedad }, link }),
    );
  };
}

const onReviewScored: Handler = (_tx, event) => {
  const payload = recipientsSchema.parse(event.payload);
  return Promise.resolve(
    toEach(payload.recipients, event.actorId, {
      kind: 'hr_review_update',
      values: {},
      link: '/app/mi-espacio',
    }),
  );
};

const onCited: Handler = (_tx, event) => {
  const payload = recipientsSchema.extend({ hearing_on: z.iso.date() }).parse(event.payload);
  return Promise.resolve(
    toEach(payload.recipients, event.actorId, {
      kind: 'hr_disciplinary_notice',
      values: { fecha: shownDate(payload.hearing_on) },
      link: '/app/mi-espacio',
    }),
  );
};

/** Memorando, impugnación y su respuesta (B51, E6.2): el aviso dice qué pasó, no el contenido. */
const DISCIPLINARY_NEWS: Readonly<Record<string, { novedad: string; link: string }>> = {
  memo_issued: {
    novedad: 'Tiene un memorando de instrucción por leer',
    link: '/app/mi-espacio',
  },
  appealed: {
    novedad: 'Un colaborador impugnó una decisión disciplinaria que usted debe resolver',
    link: '/app/talento-y-sst/impugnaciones',
  },
  appeal_resolved: {
    novedad: 'Se resolvió la impugnación de su proceso disciplinario',
    link: '/app/mi-espacio',
  },
};

const onDisciplinaryUpdate: Handler = (_tx, event) => {
  const payload = recipientsSchema.extend({ news: z.string() }).parse(event.payload);
  const news = DISCIPLINARY_NEWS[payload.news];
  if (news === undefined) return Promise.resolve([]);
  return Promise.resolve(
    toEach(payload.recipients, event.actorId, {
      kind: 'hr_disciplinary_update',
      values: { novedad: news.novedad },
      link: news.link,
    }),
  );
};

const offboardingSchema = z.object({
  last_day: z.iso.date(),
  tasks: z.array(z.object({ item: offboardingItemSchema, responsible_id: z.uuid().nullable() })),
});

const onOffboardingStarted: Handler = (_tx, event) => {
  const payload = offboardingSchema.parse(event.payload);
  const notices: Notice[] = [];
  for (const task of payload.tasks) {
    if (task.responsible_id === null || task.responsible_id === event.actorId) continue;
    notices.push({
      userId: task.responsible_id,
      kind: 'hr_offboarding_task',
      values: { tarea: OFFBOARDING_ITEMS[task.item].label, fecha: shownDate(payload.last_day) },
      link: '/app/mi-espacio',
    });
  }
  return Promise.resolve(notices);
};

/** Lo que Talento humano decidió sobre una inscripción a un curso (B53). */
const COURSE_NEWS: Readonly<Record<string, string>> = {
  confirm: 'Su inscripción a un curso fue confirmada',
  reject: 'Su inscripción a un curso no fue aceptada',
  approve: 'Su curso quedó como terminado',
  return: 'Debe adjuntar otra vez el certificado de un curso',
};

const onCourseDecided: Handler = (_tx, event) => {
  const payload = decisionSchema.parse(event.payload);
  const novedad = COURSE_NEWS[payload.decision];
  if (novedad === undefined) return Promise.resolve([]);
  return Promise.resolve(
    toEach(payload.recipients, event.actorId, {
      kind: 'hr_course_update',
      values: { novedad },
      link: '/app/perfil/bienestar-y-formacion?ver=mio',
    }),
  );
};

const trainingSchema = recipientsSchema.extend({
  due_on: z.iso.date().nullable(),
  scheduled_on: z.iso.date(),
  start_time: z.string().nullable(),
});

/** Una capacitación que le llega o que le falta terminar (B53), sin decir cuál. */
function trainingHandler(kind: 'hr_training_assigned' | 'hr_training_reminder'): Handler {
  return (_tx, event) => {
    const { recipients, ...when } = trainingSchema.parse(event.payload);
    const cuando =
      when.due_on === null
        ? `con sesión el ${shownDate(when.scheduled_on)} a las ${when.start_time ?? ''}`
        : `con plazo hasta el ${shownDate(when.due_on)}`;
    const link = '/app/perfil/mis-capacitaciones';
    return Promise.resolve(toEach(recipients, event.actorId, { kind, values: { cuando }, link }));
  };
}

export const HR_PEOPLE_HANDLERS: Readonly<Record<string, Handler>> = {
  'hr.leave.requested': newsHandler('hr_leave_update', LEAVE_NEWS),
  'hr.leave.decided': newsHandler('hr_leave_update', LEAVE_NEWS),
  'hr.overtime.requested': newsHandler('hr_overtime_update', OVERTIME_NEWS),
  'hr.overtime.decided': newsHandler('hr_overtime_update', OVERTIME_NEWS),
  'hr.review.scored': onReviewScored,
  'hr.disciplinary.cited': onCited,
  'hr.disciplinary.updated': onDisciplinaryUpdate,
  'hr.offboarding.started': onOffboardingStarted,
  'hr.course.decided': onCourseDecided,
  'hr.training.assigned': trainingHandler('hr_training_assigned'),
  'hr.training.reminded': trainingHandler('hr_training_reminder'),
};
