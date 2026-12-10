import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { bogotaToday } from '../../../../src/modules/core/index.js';
import {
  citation,
  citedCase,
  citedWithEvidence,
  FACTS,
  fault,
  heardCase,
  openCase,
  readyForHearing,
  REASONING,
  versionOf,
} from '../../hr/support/discipline-fixture.js';
import {
  availableFile,
  staffFixture,
  weekdayAfter,
  type Staff,
} from '../../hr/support/people-fixture.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';

// Rutas del proceso disciplinario (B36; B51, E6.1) para el recorrido de auditoría.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

function final(test: request.Test): PendingRequest {
  return { test };
}

/** El paso con la versión vigente, sin enviarlo: el recorrido lo envía y revisa su auditoría. */
async function pendingStep(
  s: AccessScenario,
  staff: Staff,
  id: string,
  action: string,
  body: object,
): Promise<PendingRequest> {
  const version = await versionOf(s, id);
  const path = `/v1/hr/disciplinary-cases/${id}/actions/${action}`;
  return final(s.post(path, staff.hr.session, body).set('If-Match', `"${String(version)}"`));
}

async function staffOf(s: AccessScenario, label: string): Promise<Staff> {
  return staffFixture(s, `auditoria-${label}-${uuidv7().slice(-6)}`);
}

const FAULT = {
  article: 'Artículo 61, numeral 4',
  description: 'Usar los equipos de la empresa para fines personales.',
  severity: 'minor',
  sanctions: ['warning'],
};

/** Caso citado y notificado por la plataforma. */
async function notifiedCase(s: AccessScenario, staff: Staff): Promise<string> {
  const { id } = await citedCase(s, staff);
  const path = `/v1/hr/me/disciplinary-cases/${id}/actions/acknowledge`;
  await s.post(path, staff.worker.session).expect(204);
  return id;
}

const FAULTS: Record<string, RouteCall> = {
  'POST /v1/hr/disciplinary-faults': async (s) => {
    const staff = await staffOf(s, 'falta');
    const body = { ...FAULT, article: `Artículo ${uuidv7().slice(-6)}` };
    return final(s.post('/v1/hr/disciplinary-faults', staff.hr.session, body));
  },
  'PATCH /v1/hr/disciplinary-faults/{id}': async (s) => {
    const staff = await staffOf(s, 'editar-falta');
    const id = await fault(s, staff.hr);
    const body = { ...FAULT, article: `Artículo ${uuidv7().slice(-6)}`, active: false };
    return final(
      s.patch(`/v1/hr/disciplinary-faults/${id}`, staff.hr.session, body).set('If-Match', '"1"'),
    );
  },
};

const CASES: Record<string, RouteCall> = {
  'POST /v1/hr/disciplinary-cases': async (s) => {
    const staff = await staffOf(s, 'disciplinario');
    const body = { employee_id: staff.workerEmployeeId, facts: FACTS };
    return final(
      s.post('/v1/hr/disciplinary-cases', staff.hr.session, body).set('Idempotency-Key', uuidv7()),
    );
  },
  'POST /v1/hr/disciplinary-cases/{id}/read': async (s) => {
    const staff = await staffOf(s, 'leer-caso');
    const id = await openCase(s, staff);
    return final(s.post(`/v1/hr/disciplinary-cases/${id}/read`, staff.hr.session));
  },
  'POST /v1/hr/disciplinary-cases/{id}/actions/cite': async (s) => {
    const staff = await staffOf(s, 'citar');
    const faultId = await fault(s, staff.hr);
    const id = await openCase(s, staff);
    const body = citation([faultId], weekdayAfter(s, 12));
    return pendingStep(s, staff, id, 'cite', body);
  },
  'POST /v1/hr/disciplinary-cases/{id}/actions/notify': async (s) => {
    const staff = await staffOf(s, 'notificar');
    const { id } = await citedCase(s, staff);
    const body = {
      notified_on: bogotaToday(s.clock.now()),
      receipt_file_id: await availableFile(s, staff.hr),
    };
    return pendingStep(s, staff, id, 'notify', body);
  },
  'POST /v1/hr/disciplinary-cases/{id}/actions/hearing': async (s) => {
    const staff = await staffOf(s, 'descargos');
    const id = await notifiedCase(s, staff);
    await readyForHearing(s, id);
    const body = {
      mode: 'verbal',
      statement: 'Explica los retrasos.',
      hearing_record_file_id: await availableFile(s, staff.hr),
    };
    return pendingStep(s, staff, id, 'hearing', body);
  },
  'POST /v1/hr/disciplinary-cases/{id}/actions/decide': async (s) => {
    const staff = await staffOf(s, 'decidir');
    const { id, faultId } = await heardCase(s, staff, await availableFile(s, staff.hr));
    const body = { decision: 'warning', proven_fault_ids: [faultId], reasoning: REASONING };
    return pendingStep(s, staff, id, 'decide', body);
  },
};

const OWN: Record<string, RouteCall> = {
  'POST /v1/hr/me/disciplinary-cases/read': async (s) => {
    const staff = await staffOf(s, 'mi-citacion');
    await citedCase(s, staff);
    return final(s.post('/v1/hr/me/disciplinary-cases/read', staff.worker.session));
  },
  'POST /v1/hr/me/disciplinary-cases/{id}/actions/acknowledge': async (s) => {
    const staff = await staffOf(s, 'recibi-citacion');
    const { id } = await citedCase(s, staff);
    const path = `/v1/hr/me/disciplinary-cases/${id}/actions/acknowledge`;
    return final(s.post(path, staff.worker.session));
  },
  'POST /v1/hr/me/disciplinary-cases/{id}/actions/defense': async (s) => {
    const staff = await staffOf(s, 'mis-descargos');
    const id = await notifiedCase(s, staff);
    const body = { defense: 'Los retrasos se debieron al cierre de la vía principal.' };
    return final(
      s.post(`/v1/hr/me/disciplinary-cases/${id}/actions/defense`, staff.worker.session, body),
    );
  },
  'POST /v1/hr/me/disciplinary-cases/{id}/documents/{document}/download-link': async (s) => {
    const staff = await staffOf(s, 'mi-citacion-pdf');
    const { id } = await citedWithEvidence(s, staff);
    const path = `/v1/hr/me/disciplinary-cases/${id}/documents/citation/download-link`;
    return final(s.post(path, staff.worker.session));
  },
  'POST /v1/hr/me/disciplinary-cases/{id}/evidence/{evidenceId}/download-link': async (s) => {
    const staff = await staffOf(s, 'mi-prueba');
    const { id, evidenceId } = await citedWithEvidence(s, staff);
    const path = `/v1/hr/me/disciplinary-cases/${id}/evidence/${evidenceId}/download-link`;
    return final(s.post(path, staff.worker.session));
  },
};

export const HR_DISCIPLINE_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  ...FAULTS,
  ...CASES,
  ...OWN,
};
