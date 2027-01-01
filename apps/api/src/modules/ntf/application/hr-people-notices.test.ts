import { describe, expect, it } from 'vitest';

import type { OutboxEvent } from '../../../generated/prisma/client.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { HR_PEOPLE_HANDLERS } from './hr-people-notices.js';

const ACTOR = '01900000-0000-7000-8000-000000000001';
const BOSS = '01900000-0000-7000-8000-000000000002';
const WORKER = '01900000-0000-7000-8000-000000000003';
const tx = {} as TenantTransaction;

function event(eventType: string, payload: object): OutboxEvent {
  return { eventType, actorId: ACTOR, payload } as unknown as OutboxEvent;
}

async function run(eventType: string, payload: object) {
  const handler = HR_PEOPLE_HANDLERS[eventType];
  if (handler === undefined) throw new Error(`Falta el manejador de ${eventType}`);
  return handler(tx, event(eventType, payload), new Date());
}

it('la novedad de un curso le llega a la persona, sin el motivo (B53)', async () => {
  const payload = { enrollment_id: BOSS, decision: 'reject', recipients: [WORKER, ACTOR] };
  expect(await run('hr.course.decided', payload)).toEqual([
    {
      userId: WORKER,
      kind: 'hr_course_update',
      values: { novedad: 'Su inscripción a un curso no fue aceptada' },
      link: '/app/perfil/bienestar-y-formacion?ver=mio',
    },
  ]);
  expect(await run('hr.course.decided', { ...payload, decision: 'otra' })).toEqual([]);
});

it('una capacitación nueva o sin terminar dice el plazo o la sesión, sin decir cuál es (B53)', async () => {
  const due = { due_on: '2027-01-20', scheduled_on: '2027-01-05', start_time: null };
  const session = { due_on: null, scheduled_on: '2027-01-15', start_time: '14:30' };
  const recipients = [WORKER, ACTOR];
  const link = '/app/perfil/mis-capacitaciones';
  expect(await run('hr.training.assigned', { ...due, recipients })).toEqual([
    {
      userId: WORKER,
      kind: 'hr_training_assigned',
      values: { cuando: 'con plazo hasta el 20/01/2027' },
      link,
    },
  ]);
  expect(await run('hr.training.reminded', { ...session, recipients })).toEqual([
    {
      userId: WORKER,
      kind: 'hr_training_reminder',
      values: { cuando: 'con sesión el 15/01/2027 a las 14:30' },
      link,
    },
  ]);
});

describe('avisos de ausencias y horas extras (B36)', () => {
  it('al jefe le llega la solicitud con enlace a «Mi equipo»', async () => {
    const notices = await run('hr.leave.requested', {
      leave_id: WORKER,
      decision: 'requested',
      recipients: [BOSS],
    });
    expect(notices).toEqual([
      {
        userId: BOSS,
        kind: 'hr_leave_update',
        values: { novedad: 'Un colaborador de su equipo solicitó una ausencia que debe decidir' },
        link: '/app/mi-espacio/equipo',
      },
    ]);
  });

  it('al colaborador le llega la decisión; quien decide no se avisa a sí mismo', async () => {
    const notices = await run('hr.overtime.decided', {
      overtime_id: WORKER,
      decision: 'authorized',
      recipients: [WORKER, ACTOR],
    });
    expect(notices).toHaveLength(1);
    expect(notices[0]?.values).toEqual({ novedad: 'Sus horas extras fueron autorizadas' });
    expect(await run('hr.leave.decided', { decision: 'otra', recipients: [WORKER] })).toEqual([]);
  });
});

describe('avisos de desempeño, citación y retiro', () => {
  it('la evaluación lista y la citación, sin contenido del caso', async () => {
    expect((await run('hr.review.scored', { recipients: [WORKER] }))[0]?.kind).toBe(
      'hr_review_update',
    );
    const cited = await run('hr.disciplinary.cited', {
      case_id: WORKER,
      hearing_on: '2026-12-10',
      recipients: [WORKER],
    });
    expect(cited).toEqual([
      {
        userId: WORKER,
        kind: 'hr_disciplinary_notice',
        values: { fecha: '10/12/2026' },
        link: '/app/mi-espacio',
      },
    ]);
  });

  it('cada responsable del retiro recibe su tarea, salvo quien lo registró', async () => {
    const notices = await run('hr.offboarding.started', {
      offboarding_id: WORKER,
      last_day: '2026-12-15',
      tasks: [
        { item: 'assets_return', responsible_id: BOSS },
        { item: 'settlement', responsible_id: ACTOR },
        { item: 'exit_exam', responsible_id: null },
      ],
    });
    expect(notices).toEqual([
      {
        userId: BOSS,
        kind: 'hr_offboarding_task',
        values: { tarea: 'Devolución de equipos y activos', fecha: '15/12/2026' },
        link: '/app/mi-espacio',
      },
    ]);
  });
});

describe('avisos del memorando y la impugnación (B51, E6.2)', () => {
  it('el memorando, la impugnación y su respuesta avisan sin el contenido', async () => {
    const appealed = await run('hr.disciplinary.updated', {
      news: 'appealed',
      recipients: [BOSS, ACTOR],
    });
    expect(appealed).toEqual([
      {
        userId: BOSS,
        kind: 'hr_disciplinary_update',
        values: {
          novedad: 'Un colaborador impugnó una decisión disciplinaria que usted debe resolver',
        },
        link: '/app/talento-y-sst/impugnaciones',
      },
    ]);
    const memo = await run('hr.disciplinary.updated', {
      news: 'memo_issued',
      recipients: [WORKER],
    });
    expect(memo[0]?.link).toBe('/app/mi-espacio');
    expect(await run('hr.disciplinary.updated', { news: 'otra', recipients: [WORKER] })).toEqual(
      [],
    );
  });
});
