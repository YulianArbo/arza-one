import type request from 'supertest';

import {
  addLink,
  draftBy,
  openMaterial,
  publishedTraining,
  readyDraft,
  sessionBody,
  trainingBody,
  TRAININGS,
  type PublishedTraining,
} from '../../hr/support/internal-training-fixture.js';
import { availableFile, type Staff } from '../../hr/support/people-fixture.js';
import { act, keyedPost, sharedStaff } from '../../hr/support/wellbeing-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import { HR_TRAINING_QUIZ_ROUTE_CALLS, reportReady } from './hr-training-quiz-route-calls.js';
import type { SupportLink } from './support-link.js';

// Rutas de las capacitaciones internas que escriben (B53, paso 5), para el recorrido de auditoría.

type RouteCall = (scenario: AccessScenario) => Promise<{ readonly test: request.Test }>;

const REASON = { reason: 'Motivo de prueba' };

const pathOf = ({ id }: PublishedTraining, action: string): string =>
  `${TRAININGS}/${id}/actions/${action}`;

const fileOf = async (s: AccessScenario, { boss }: Staff): Promise<object> => ({
  file_id: await availableFile(s, boss),
});

const attendanceOf = async (s: AccessScenario, staff: Staff): Promise<object> => ({
  evidence_file_id: await availableFile(s, staff.boss),
  attendance: [{ employee_id: staff.workerEmployeeId, attended: true }],
});

export const HR_INTERNAL_TRAINING_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/internal-trainings': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: keyedPost(s, boss, TRAININGS, trainingBody(s)) };
  },
  'PATCH /v1/hr/internal-trainings/{id}': async (s) => {
    const { boss } = await sharedStaff(s);
    const body = trainingBody(s, { title: 'Capacitación corregida' });
    return { test: s.patch(`${TRAININGS}/${await draftBy(s, boss)}`, boss.session, body, 1) };
  },
  'POST /v1/hr/internal-trainings/{id}/materials': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: addLink(s, boss, await draftBy(s, boss), 1) };
  },
  'DELETE /v1/hr/internal-trainings/{id}/materials/{materialId}': async (s) => {
    const { boss } = await sharedStaff(s);
    const { id, materialId } = await readyDraft(s, boss);
    return { test: s.remove(`${TRAININGS}/${id}/materials/${materialId}`, boss.session, 2) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/publish': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: act(s, boss, pathOf(await readyDraft(s, boss), 'publish'), 2) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/remind': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: act(s, boss, pathOf(await publishedTraining(s, boss), 'remind'), 3) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/attendance': async (s) => {
    const staff = await sharedStaff(s);
    const training = await publishedTraining(s, staff.boss, sessionBody(s));
    const body = await attendanceOf(s, staff);
    return { test: act(s, staff.boss, pathOf(training, 'attendance'), 3, body) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/close': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: act(s, boss, pathOf(await publishedTraining(s, boss), 'close'), 3) };
  },
  'POST /v1/hr/internal-trainings/{id}/actions/cancel': async (s) => {
    const { boss } = await sharedStaff(s);
    return { test: act(s, boss, pathOf(await publishedTraining(s, boss), 'cancel'), 3, REASON) };
  },
  'POST /v1/hr/me/internal-trainings/{id}/materials/{materialId}/actions/open': async (s) => {
    const { boss, worker } = await sharedStaff(s);
    return { test: openMaterial(s, worker, await publishedTraining(s, boss)) };
  },
  ...HR_TRAINING_QUIZ_ROUTE_CALLS,
};

/** El material y el soporte los abren quien la cargó y Talento humano, nunca el portal. */
export const HR_INTERNAL_TRAINING_LINKS: Record<string, SupportLink> = {
  '/v1/hr/internal-trainings/{id}/report/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'CLIENTE_USUARIO',
    prepare: async (s) => `${TRAININGS}/${await reportReady(s)}/report/download-link`,
  },
  '/v1/hr/internal-trainings/{id}/materials/{materialId}/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'CLIENTE_USUARIO',
    prepare: async (s) => {
      const staff = await sharedStaff(s);
      const file = await fileOf(s, staff);
      const { id, materialId } = await publishedTraining(s, staff.boss, trainingBody(s), file);
      return `${TRAININGS}/${id}/materials/${materialId}/download-link`;
    },
  },
  '/v1/hr/internal-trainings/{id}/evidence/download-link': {
    reader: 'TALENTO_HUMANO',
    denied: 'CLIENTE_USUARIO',
    prepare: async (s) => {
      const staff = await sharedStaff(s);
      const training = await publishedTraining(s, staff.boss, sessionBody(s));
      const body = await attendanceOf(s, staff);
      await act(s, staff.boss, pathOf(training, 'attendance'), 3, body).expect(204);
      return `${TRAININGS}/${training.id}/evidence/download-link`;
    },
  },
};
