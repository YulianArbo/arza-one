import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { availableFile, staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import {
  act,
  activityBody,
  courseBody,
  courseFor,
  enroll,
  idOf,
  keyedPost,
  ME,
  partnerFor,
  partyFor,
  postBody,
  publishedActivity,
  withCertificate,
} from '../../hr/support/wellbeing-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Rutas de la cartelera, los cursos y las entidades que escriben (B53, paso 3), para el recorrido
// de auditoría.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

const POSTS = '/v1/hr/board-posts';
const COURSES = '/v1/hr/course-offers';
const PARTNERS = '/v1/hr/training-partners';
const REASON = { reason: 'Motivo de prueba' };

const staffOf = async (s: AccessScenario): Promise<Staff> =>
  staffFixture(s, `auditoria-bienestar-${uuidv7().slice(-6)}`);

const newPost = async (s: AccessScenario, staff: Staff): Promise<string> =>
  idOf(keyedPost(s, staff.hr, POSTS, postBody(s)));

/** Una inscripción recién pedida (versión 1) y la acción final sobre ella. */
function onRequest(action: 'confirm' | 'reject' | 'cancel'): RouteCall {
  return async (s) => {
    const staff = await staffOf(s);
    const id = await idOf(enroll(s, staff.worker, await courseFor(s, staff)));
    if (action === 'cancel') {
      return { test: act(s, staff.worker, `${ME}/enrollments/${id}/actions/cancel`, 1) };
    }
    const body = action === 'reject' ? REASON : {};
    return { test: act(s, staff.hr, `/v1/hr/course-enrollments/${id}/actions/${action}`, 1, body) };
  };
}

/** Un certificado por revisar (versión 3) y lo que decide Talento humano. */
function onCertificate(action: 'approve' | 'return'): RouteCall {
  return async (s) => {
    const staff = await staffOf(s);
    const path = `/v1/hr/course-enrollments/${await withCertificate(s, staff)}/actions/${action}`;
    return { test: act(s, staff.hr, path, 3, action === 'return' ? REASON : {}) };
  };
}

export const HR_WELLBEING_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/hr/board-posts': async (s) => {
    const { hr } = await staffOf(s);
    return { test: keyedPost(s, hr, POSTS, activityBody(s, 10)) };
  },
  'PATCH /v1/hr/board-posts/{id}': async (s) => {
    const staff = await staffOf(s);
    const body = postBody(s, { title: 'Aviso corregido' });
    return { test: s.patch(`${POSTS}/${await newPost(s, staff)}`, staff.hr.session, body, 1) };
  },
  'POST /v1/hr/board-posts/{id}/actions/pin': async (s) => {
    const staff = await staffOf(s);
    const path = `${POSTS}/${await newPost(s, staff)}/actions/pin`;
    return { test: act(s, staff.hr, path, 1, { pinned: true }) };
  },
  'POST /v1/hr/board-posts/{id}/actions/end': async (s) => {
    const staff = await staffOf(s);
    return { test: act(s, staff.hr, `${POSTS}/${await newPost(s, staff)}/actions/end`, 1) };
  },
  'POST /v1/hr/course-offers': async (s) => {
    const staff = await staffOf(s);
    const body = courseBody(await partnerFor(s, staff));
    return { test: keyedPost(s, staff.hr, COURSES, body) };
  },
  'POST /v1/hr/course-offers/{id}/actions/close': async (s) => {
    const staff = await staffOf(s);
    return { test: act(s, staff.hr, `${COURSES}/${await courseFor(s, staff)}/actions/close`, 1) };
  },
  'POST /v1/hr/course-enrollments/{id}/actions/confirm': onRequest('confirm'),
  'POST /v1/hr/course-enrollments/{id}/actions/reject': onRequest('reject'),
  'POST /v1/hr/course-enrollments/{id}/actions/approve': onCertificate('approve'),
  'POST /v1/hr/course-enrollments/{id}/actions/return': onCertificate('return'),
  'POST /v1/hr/training-partners': async (s) => {
    const { hr } = await staffOf(s);
    const body = { party_id: await partyFor(s), status: 'talking' };
    return { test: keyedPost(s, hr, PARTNERS, body) };
  },
  'PATCH /v1/hr/training-partners/{id}': async (s) => {
    const staff = await staffOf(s);
    const path = `${PARTNERS}/${await partnerFor(s, staff)}`;
    const body = { status: 'talking', agreement_ends_on: '2030-01-01' };
    return { test: s.patch(path, staff.hr.session, body, 1) };
  },
  'POST /v1/hr/me/wellbeing/activities/{id}/actions/join': async (s) => {
    const staff = await staffOf(s);
    const { activityId } = await publishedActivity(s, staff, 5);
    return { test: s.post(`${ME}/activities/${activityId}/actions/join`, staff.worker.session) };
  },
  'POST /v1/hr/me/wellbeing/activities/{id}/actions/leave': async (s) => {
    const staff = await staffOf(s);
    const { activityId } = await publishedActivity(s, staff, 5);
    const path = `${ME}/activities/${activityId}/actions`;
    await s.post(`${path}/join`, staff.worker.session).expect(204);
    return { test: s.post(`${path}/leave`, staff.worker.session) };
  },
  'POST /v1/hr/me/wellbeing/courses/{id}/actions/enroll': async (s) => {
    const staff = await staffOf(s);
    return { test: enroll(s, staff.worker, await courseFor(s, staff)) };
  },
  'POST /v1/hr/me/wellbeing/enrollments/{id}/actions/cancel': onRequest('cancel'),
  'POST /v1/hr/me/wellbeing/enrollments/{id}/actions/certificate': async (s) => {
    const staff = await staffOf(s);
    const id = await idOf(enroll(s, staff.worker, await courseFor(s, staff)));
    await act(s, staff.hr, `/v1/hr/course-enrollments/${id}/actions/confirm`, 1).expect(204);
    const file = { file_id: await availableFile(s, staff.worker) };
    return {
      test: act(s, staff.worker, `${ME}/enrollments/${id}/actions/certificate`, 2, file),
    };
  },
  'POST /v1/hr/me/wellbeing/enrollments/{id}/certificate/download-link': async (s) => {
    const staff = await staffOf(s);
    const path = `${ME}/enrollments/${await withCertificate(s, staff)}/certificate/download-link`;
    return { test: s.post(path, staff.worker.session) };
  },
};
