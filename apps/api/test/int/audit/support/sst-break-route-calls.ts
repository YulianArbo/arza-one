import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { addDays } from '../../../../src/modules/core/index.js';
import type { AccessScenario } from '../../iam/support/access-scenario.js';
import {
  act,
  breakOf,
  draftMaterial,
  ensureProgram,
  materialBody,
  planItem,
  programBody,
  publishedMaterial,
  record,
  start,
  toLastMonth,
} from '../../sst/support/break-fixture.js';
import {
  at,
  put,
  removeAt,
  sstFixture,
  today,
  type SstStaff,
} from '../../sst/support/sst-fixture.js';

// Rutas de las pausas activas que escriben (B53), para el recorrido de auditoría.

interface PendingRequest {
  readonly test: request.Test;
}

type RouteCall = (scenario: AccessScenario) => Promise<PendingRequest>;

const ADJUSTMENT = '/v1/sst/me/breaks/adjustment';
const MATERIALS = '/v1/sst/breaks/materials';
// Un minuto: así la pausa no empieza «ayer» si la prueba corre después de la medianoche.
const RECORD = { activity: 'own', minutes: 1 };

async function staffWithProgram(s: AccessScenario, label: string): Promise<SstStaff> {
  const f = await sstFixture(s, label);
  await ensureProgram(s, f);
  return f;
}

function finalStep(action: 'pause' | 'resume' | 'finish'): RouteCall {
  return async (s) => {
    const f = await staffWithProgram(s, `auditoria-pausa-${action}`);
    const open = breakOf(await start(s, f.worker, await publishedMaterial(s, f)));
    const target = action === 'resume' ? breakOf(await act(s, f.worker, open, 'pause')) : open;
    return { test: act(s, f.worker, target, action) };
  };
}

export const SST_BREAK_ROUTE_CALLS: Readonly<Record<string, RouteCall>> = {
  'POST /v1/sst/me/breaks/actions/start': async (s) => {
    const f = await staffWithProgram(s, 'auditoria-pausa');
    return { test: start(s, f.worker, await publishedMaterial(s, f)) };
  },
  'POST /v1/sst/me/breaks/actions/record': async (s) => {
    const f = await staffWithProgram(s, 'auditoria-pausa-hecha');
    return { test: record(s, f.worker, RECORD) };
  },
  'POST /v1/sst/me/breaks/{id}/actions/pause': finalStep('pause'),
  'POST /v1/sst/me/breaks/{id}/actions/resume': finalStep('resume'),
  'POST /v1/sst/me/breaks/{id}/actions/finish': finalStep('finish'),
  'PUT /v1/sst/me/breaks/adjustment': async (s) => {
    const f = await sstFixture(s, 'auditoria-ajuste');
    return { test: put(s, ADJUSTMENT, f.worker, { avoid: ['MUSICA'] }) };
  },
  'DELETE /v1/sst/me/breaks/adjustment': async (s) => {
    const f = await sstFixture(s, 'auditoria-ajuste-retiro');
    await put(s, ADJUSTMENT, f.worker, { avoid: ['MUSICA'] }).expect(204);
    return { test: removeAt(s, ADJUSTMENT, f.worker, 1) };
  },
  'POST /v1/sst/breaks/adjustments/read': async (s) => {
    const f = await sstFixture(s, 'auditoria-ajustes');
    return { test: s.post('/v1/sst/breaks/adjustments/read', f.sst.session) };
  },
  'POST /v1/sst/breaks/adjustments/{id}/actions/assign': async (s) => {
    const f = await sstFixture(s, 'auditoria-ajuste-rutina');
    await put(s, ADJUSTMENT, f.worker, { avoid: ['MUSICA'] }).expect(204);
    const { id } = await s.inTenant((tx) =>
      tx.sstBreakAdjustment.findFirstOrThrow({ where: { employeeId: f.workerEmployeeId } }),
    );
    const body = { material_id: await publishedMaterial(s, f) };
    return { test: at(s, `/v1/sst/breaks/adjustments/${id}/actions/assign`, f.sst, 1, body) };
  },
  'POST /v1/sst/breaks/{id}/actions/void': async (s) => {
    const f = await staffWithProgram(s, 'auditoria-pausa-anulada');
    const { id } = breakOf(await record(s, f.worker, RECORD));
    const body = { reason: 'Registro de prueba' };
    return { test: at(s, `/v1/sst/breaks/${id}/actions/void`, f.sst, 1, body) };
  },
  'POST /v1/sst/breaks/actions/attach-evidence': async (s) => {
    const f = await staffWithProgram(s, 'auditoria-evidencia');
    const { id } = breakOf(await record(s, f.worker, RECORD));
    const body = {
      period: await toLastMonth(s, id),
      done_on: today(s),
      work_plan_item_id: await planItem(s, f),
    };
    return { test: at(s, '/v1/sst/breaks/actions/attach-evidence', f.sst, 1, body) };
  },
  'POST /v1/sst/breaks/programs': async (s) => {
    const f = await sstFixture(s, 'auditoria-programa');
    const body = programBody(addDays(today(s), 30));
    return { test: s.post('/v1/sst/breaks/programs', f.sst.session, body) };
  },
  'POST /v1/sst/breaks/materials': async (s) => {
    const f = await sstFixture(s, 'auditoria-material');
    const test = s.post(MATERIALS, f.sst.session, materialBody());
    return { test: test.set('Idempotency-Key', uuidv7()) };
  },
  'PATCH /v1/sst/breaks/materials/{id}': async (s) => {
    const f = await sstFixture(s, 'auditoria-material-cambio');
    const path = `${MATERIALS}/${await draftMaterial(s, f)}`;
    return { test: s.patch(path, f.sst.session, materialBody(), 1) };
  },
  'POST /v1/sst/breaks/materials/{id}/actions/publish': async (s) => {
    const f = await sstFixture(s, 'auditoria-material-publicar');
    const path = `${MATERIALS}/${await draftMaterial(s, f)}/actions/publish`;
    return { test: at(s, path, f.sst, 1) };
  },
  'POST /v1/sst/breaks/materials/{id}/actions/retire': async (s) => {
    const f = await sstFixture(s, 'auditoria-material-retirar');
    const path = `${MATERIALS}/${await publishedMaterial(s, f)}/actions/retire`;
    return { test: at(s, path, f.sst, 2) };
  },
};
