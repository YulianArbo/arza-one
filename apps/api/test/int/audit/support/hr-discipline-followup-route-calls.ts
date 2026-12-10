import { hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { decidedCase, renderPdfs, versionOf } from '../../hr/support/discipline-fixture.js';
import { availableFile, staffFixture, type Staff } from '../../hr/support/people-fixture.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';

// Rutas del memorando de instrucción y de la impugnación (B51, E6.2) para el recorrido de
// auditoría.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

const APPEALS = '/v1/hr/disciplinary-appeals';
const OWN_CASES = '/v1/hr/me/disciplinary-cases';
const MEMOS = '/v1/hr/disciplinary-memos';
const OWN_MEMOS = '/v1/hr/me/disciplinary-memos';
const REASONS = 'No se valoró el permiso que me dio el jefe para salir antes.';
const MEMO = {
  subject: 'Uso del uniforme',
  body: 'Use el uniforme completo en las visitas a clientes, como indica el manual.',
};

function final(test: request.Test): PendingRequest {
  return { test };
}

interface Appealed {
  readonly staff: Staff;
  readonly director: Person;
  readonly id: string;
}

/** Una amonestación impugnada con una prueba, y quien la resuelve. */
async function appealedCase(s: AccessScenario, label: string): Promise<Appealed> {
  const staff = await staffFixture(s, `auditoria-${label}-${uuidv7().slice(-6)}`);
  const director = await s.person(`auditoria-${label}-dir-${uuidv7().slice(-6)}`, ['DIRECCION']);
  const { id } = await decidedCase(s, staff, staff.hr, { decision: 'warning' });
  const proof = await availableFile(s, staff.worker);
  const body = { reasons: REASONS, evidence_file_ids: [proof] };
  await s.post(`${OWN_CASES}/${id}/actions/appeal`, staff.worker.session, body).expect(204);
  return { staff, director, id };
}

/** Un memorando con el PDF listo. */
async function issuedMemo(s: AccessScenario, label: string): Promise<{ staff: Staff; id: string }> {
  const staff = await staffFixture(s, `auditoria-${label}-${uuidv7().slice(-6)}`);
  const body = { employee_id: staff.workerEmployeeId, ...MEMO };
  const created = await s.post(MEMOS, staff.hr.session, body).set('Idempotency-Key', uuidv7());
  await renderPdfs(s);
  return { staff, id: hrCreatedResponseSchema.parse(created.body).id };
}

const APPEAL_ROUTES: Record<string, RouteCall> = {
  'POST /v1/hr/me/disciplinary-cases/{id}/actions/appeal': async (s) => {
    const staff = await staffFixture(s, `auditoria-impugnar-${uuidv7().slice(-6)}`);
    const { id } = await decidedCase(s, staff, staff.hr, { decision: 'warning' });
    const path = `${OWN_CASES}/${id}/actions/appeal`;
    return final(s.post(path, staff.worker.session, { reasons: REASONS }));
  },
  'POST /v1/hr/disciplinary-appeals/{id}/read': async (s) => {
    const { director, id } = await appealedCase(s, 'leer-impugnacion');
    return final(s.post(`${APPEALS}/${id}/read`, director.session));
  },
  'POST /v1/hr/disciplinary-appeals/{id}/actions/resolve': async (s) => {
    const { director, id } = await appealedCase(s, 'resolver');
    const version = await versionOf(s, id);
    const body = {
      outcome: 'revoked',
      reasoning: 'El permiso del jefe justifica la salida; no hubo falta que sancionar.',
    };
    return final(
      s
        .post(`${APPEALS}/${id}/actions/resolve`, director.session, body)
        .set('If-Match', `"${String(version)}"`),
    );
  },
  'POST /v1/hr/disciplinary-appeals/{id}/documents/{document}/download-link': async (s) => {
    const { director, id } = await appealedCase(s, 'decision-impugnada');
    await renderPdfs(s);
    return final(s.post(`${APPEALS}/${id}/documents/decision/download-link`, director.session));
  },
  'POST /v1/hr/disciplinary-appeals/{id}/evidence/{evidenceId}/download-link': async (s) => {
    const { director, id } = await appealedCase(s, 'prueba-impugnacion');
    const evidence = await s.inTenant((tx) =>
      tx.hrDisciplinaryEvidence.findFirstOrThrow({
        where: { caseId: id, party: 'employee' },
        orderBy: { id: 'desc' },
        select: { id: true },
      }),
    );
    const path = `${APPEALS}/${id}/evidence/${evidence.id}/download-link`;
    return final(s.post(path, director.session));
  },
};

const MEMO_ROUTES: Record<string, RouteCall> = {
  'POST /v1/hr/disciplinary-memos': async (s) => {
    const staff = await staffFixture(s, `auditoria-memo-${uuidv7().slice(-6)}`);
    const body = { employee_id: staff.workerEmployeeId, ...MEMO };
    return final(s.post(MEMOS, staff.hr.session, body).set('Idempotency-Key', uuidv7()));
  },
  'POST /v1/hr/disciplinary-memos/{id}/read': async (s) => {
    const { staff, id } = await issuedMemo(s, 'leer-memo');
    return final(s.post(`${MEMOS}/${id}/read`, staff.hr.session));
  },
  'POST /v1/hr/disciplinary-memos/{id}/download-link': async (s) => {
    const { staff, id } = await issuedMemo(s, 'memo-pdf');
    return final(s.post(`${MEMOS}/${id}/download-link`, staff.hr.session));
  },
  'POST /v1/hr/me/disciplinary-memos/read': async (s) => {
    const { staff } = await issuedMemo(s, 'mis-memos');
    return final(s.post(`${OWN_MEMOS}/read`, staff.worker.session));
  },
  'POST /v1/hr/me/disciplinary-memos/{id}/actions/acknowledge': async (s) => {
    const { staff, id } = await issuedMemo(s, 'lei-memo');
    return final(s.post(`${OWN_MEMOS}/${id}/actions/acknowledge`, staff.worker.session));
  },
  'POST /v1/hr/me/disciplinary-memos/{id}/actions/reply': async (s) => {
    const { staff, id } = await issuedMemo(s, 'respondo-memo');
    await s.post(`${OWN_MEMOS}/${id}/actions/acknowledge`, staff.worker.session).expect(204);
    const body = { reply: 'Entendido; usaré el uniforme completo en las visitas.' };
    return final(s.post(`${OWN_MEMOS}/${id}/actions/reply`, staff.worker.session, body));
  },
  'POST /v1/hr/me/disciplinary-memos/{id}/download-link': async (s) => {
    const { staff, id } = await issuedMemo(s, 'mi-memo-pdf');
    return final(s.post(`${OWN_MEMOS}/${id}/download-link`, staff.worker.session));
  },
};

export const HR_DISCIPLINE_FOLLOWUP_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  ...APPEAL_ROUTES,
  ...MEMO_ROUTES,
};
