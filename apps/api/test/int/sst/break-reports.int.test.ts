import { breakRecordListResponseSchema, workPlanResponseSchema } from '@arza/contracts';
import { expect, it } from 'vitest';

import { AccessScenario } from '../iam/support/access-scenario.js';
import { excelOf } from '../support/excel-steps.js';
import {
  act,
  breakOf,
  ensureProgram,
  planItem,
  publishedMaterial,
  record,
  start,
  toBusinessDay,
  toLastMonth,
} from './support/break-fixture.js';
import { at, put, sstFixture, today, type SstStaff } from './support/sst-fixture.js';

// Registro de asistencia a pausas activas, RE-SST-002, y su uso como evidencia (B53, paso 2): el
// Excel dice lo mismo que la pantalla, no lleva lo que alguien prefiere evitar y solo un mes
// terminado cierra una actividad del plan, con las reglas de siempre.

const scenario = new AccessScenario('reporte de pausas activas', 2_000);
const REPORT = '/v1/reports/active-breaks/export';
const EVIDENCE = '/v1/sst/breaks/actions/attach-evidence';

async function ready(label: string): Promise<SstStaff> {
  await toBusinessDay(scenario, 9);
  const f = await sstFixture(scenario, label);
  await ensureProgram(scenario, f);
  return f;
}

/** Una marcada, una corta, una guiada y una anulada; quien las hizo pidió además otra rutina. */
async function everyKindOfBreak(f: SstStaff): Promise<void> {
  await put(scenario, '/v1/sst/me/breaks/adjustment', f.worker, { avoid: ['MUSICA'] }).expect(204);
  breakOf(await record(scenario, f.worker));
  scenario.clock.advance(10 * 60 * 1000);
  breakOf(await record(scenario, f.worker, { activity: 'group', minutes: 1 }));
  const open = breakOf(await start(scenario, f.peer, await publishedMaterial(scenario, f)));
  scenario.clock.advance(6 * 60 * 1000);
  breakOf(await act(scenario, f.peer, open, 'finish'));
  scenario.clock.advance(10 * 60 * 1000);
  const wrong = breakOf(await record(scenario, f.peer));
  const voided = `/v1/sst/breaks/${wrong.id}/actions/void`;
  await at(scenario, voided, f.sst, wrong.version, { reason: 'Registro repetido' }).expect(204);
}

it('el Excel dice lo mismo que la pantalla y no lleva los ajustes pedidos', async () => {
  const f = await ready('reporte-pantalla');
  await everyKindOfBreak(f);
  const screen = breakRecordListResponseSchema.parse(
    (await scenario.get('/v1/sst/breaks', f.sst.session)).body,
  ).data;
  const period = today(scenario).slice(0, 7);
  const excel = await excelOf(scenario.post(REPORT, f.sst.session, { period }));
  expect(excel.fileName).toMatch(/^RE-SST-002-registro-de-asistencia-a-pausas-activas-/u);
  const headers = excel.rows.findIndex((row) => row[0] === 'N.º');
  expect(excel.rows[headers]).toContain('Vínculo');
  expect(excel.rows[headers]?.join('|')).not.toMatch(/firma/iu);
  for (const item of screen) {
    const same = excel.rows.filter(
      (row) =>
        row.includes(item.employee.name) &&
        row.includes(item.activity) &&
        row.includes(String(item.minutes)),
    );
    expect(same.length, item.activity).toBeGreaterThan(0);
  }
  for (const text of ['Guiada', 'Marcada por el colaborador', 'Corta: no cuenta', 'Anulada']) {
    expect(excel.text).toContain(text);
  }
  expect(excel.text).not.toMatch(/música|prefiere|evitar/iu);

  expect((await scenario.post(REPORT, f.worker.session, { period })).status).toBe(403);
  const other = await scenario.person('reporte-otra', ['SST', 'COLABORADOR'], {
    tenantId: scenario.otherTenant.id,
  });
  const foreign = await excelOf(scenario.post(REPORT, other.session, { period }));
  expect(foreign.text).not.toContain('Marcada por el colaborador');
});

it('un mes terminado cierra la actividad del plan con el Excel como evidencia', async () => {
  const f = await ready('reporte-evidencia');
  const pause = breakOf(await record(scenario, f.worker));
  const item = await planItem(scenario, f);
  const day = today(scenario);
  const body = { period: day.slice(0, 7), done_on: day, work_plan_item_id: item };
  expect((await at(scenario, EVIDENCE, f.sst, 1, body)).status).toBe(422);
  const empty = { ...body, period: '2020-01' };
  expect((await at(scenario, EVIDENCE, f.sst, 1, empty)).status).toBe(422);

  const finished = { ...body, period: await toLastMonth(scenario, pause.id) };
  expect((await at(scenario, EVIDENCE, f.worker, 1, finished)).status).toBe(403);
  const future = { ...finished, done_on: '2099-01-01' };
  expect((await at(scenario, EVIDENCE, f.sst, 1, future)).status).toBe(422);
  expect((await at(scenario, EVIDENCE, f.sst, 7, finished)).status).toBe(409);
  const other = await scenario.person('evidencia-otra', ['SST', 'COLABORADOR'], {
    tenantId: scenario.otherTenant.id,
  });
  expect((await at(scenario, EVIDENCE, other, 1, finished)).status).toBe(404);

  const done = await at(scenario, EVIDENCE, f.sst, 1, finished);
  expect(done.status, done.text).toBe(204);
  expect((await at(scenario, EVIDENCE, f.sst, 2, finished)).status).toBe(409);

  const path = `/v1/sst/work-plan?year=${day.slice(0, 4)}`;
  const plan = workPlanResponseSchema.parse((await scenario.get(path, f.sst.session)).body);
  const saved = plan.data.find(({ id }) => id === item);
  expect(saved?.done_on).toBe(day);
  const file = await scenario.inTenant((tx) =>
    tx.file.findFirstOrThrow({ where: { id: saved?.evidence_file_id ?? '' } }),
  );
  expect(file).toMatchObject({ createdBy: f.sst.id, scanStatus: 'available' });
  expect(file.fileName).toMatch(/^RE-SST-002-.*\.xlsx$/u);
});
