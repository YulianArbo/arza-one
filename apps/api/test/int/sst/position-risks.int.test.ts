import {
  employeeDetailResponseSchema,
  hazardListResponseSchema,
  mySstSchema,
} from '@arza/contracts';
import { v7 as uuidv7 } from 'uuid';
import { expect, it } from 'vitest';

import { AccessScenario } from '../iam/support/access-scenario.js';
import {
  created,
  hazardBody,
  positionOf,
  processId,
  put,
  sstFixture,
  today,
  type SstStaff,
} from './support/sst-fixture.js';

// Riesgos y EPP por cargo (B51, E7.1, decisiones 57 a 60): cada peligro dice a qué cargos y sedes
// aplica, Talento Humano indica la sede de trabajo y SST define el EPP de cada cargo. La persona ve
// en «Mi espacio» los peligros de sus cargos en su sede y el estado de su EPP.

const scenario = new AccessScenario('sst riesgos por cargo');

async function site(name: string, tenantId = scenario.tenant.id, isActive = true): Promise<string> {
  const row = await scenario.db.withTenant({ tenantId, userId: null }, (tx) =>
    tx.site.create({
      data: { tenantId, name, city: 'Bogotá', address: 'Calle 1 # 2-3', isActive },
    }),
  );
  return row.id;
}

async function setSite(f: SstStaff, siteId: string | null): Promise<number> {
  const path = `/v1/hr/employees/${f.workerEmployeeId}`;
  const detail = employeeDetailResponseSchema.parse((await scenario.get(path, f.hr.session)).body);
  const response = await put(
    scenario,
    `${path}/site`,
    f.hr,
    { site_id: siteId },
    detail.employee.version,
  );
  return response.status;
}

async function hazard(f: SstStaff, positions: string[], sites: string[]): Promise<string> {
  const body = hazardBody(await processId(scenario), today(scenario), positions[0] ?? '');
  const response = await scenario.post('/v1/sst/hazards', f.sst.session, {
    ...body,
    position_ids: positions,
    site_ids: sites,
  });
  expect(response.status).toBe(201);
  return created(response);
}

async function myRisks(f: SstStaff): Promise<string[]> {
  const mine = mySstSchema.parse((await scenario.get('/v1/sst/me', f.worker.session)).body);
  return mine.risks.map(({ id }) => id);
}

it('el peligro guarda sus cargos y sedes, y rechaza cargos o sedes que no sirven', async () => {
  const f = await sstFixture(scenario, 'alcance');
  const worker = await positionOf(scenario, f.workerEmployeeId);
  const boss = await positionOf(scenario, f.bossEmployeeId);
  const north = await site(`Sede norte ${uuidv7().slice(-4)}`);
  const id = await hazard(f, [worker, boss], [north]);
  const list = hazardListResponseSchema.parse(
    (await scenario.get('/v1/sst/hazards', f.sst.session)).body,
  );
  const row = list.data.find((item) => item.id === id);
  expect(row?.positions.map(({ id: p }) => p).sort()).toEqual([worker, boss].sort());
  expect(row?.sites.map(({ id: s }) => s)).toEqual([north]);
  const body = { ...hazardBody(await processId(scenario), today(scenario), worker), site_ids: [] };
  expect((await scenario.patch(`/v1/sst/hazards/${id}`, f.sst.session, body, 1)).status).toBe(204);
  const scope = await scenario.inTenant((tx) =>
    tx.sstHazardPosition.findMany({ where: { hazardId: id }, select: { deletedAt: true } }),
  );
  expect(scope.filter(({ deletedAt }) => deletedAt !== null)).toHaveLength(1);
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({ where: { entityId: id, action: 'sst.hazard.update' } }),
  );
  expect(audit.changes).toMatchObject({ position_ids: { to: worker }, site_ids: { to: '' } });
  const closed = await site(`Sede cerrada ${uuidv7().slice(-4)}`, scenario.tenant.id, false);
  const foreign = await site(`Sede ajena ${uuidv7().slice(-4)}`, scenario.otherTenant.id);
  for (const site_ids of [[closed], [foreign]]) {
    const wrong = { ...body, site_ids };
    expect((await scenario.post('/v1/sst/hazards', f.sst.session, wrong)).status).toBe(422);
  }
  const repeated = { ...body, position_ids: [worker, worker] };
  expect((await scenario.post('/v1/sst/hazards', f.sst.session, repeated)).status).toBe(422);
  const none = { ...body, position_ids: [] };
  expect((await scenario.post('/v1/sst/hazards', f.sst.session, none)).status).toBe(422);
});

it('Talento Humano indica la sede de trabajo; nadie más la cambia ni usa una sede ajena', async () => {
  const f = await sstFixture(scenario, 'sede');
  const north = await site(`Sede norte ${uuidv7().slice(-4)}`);
  expect(await setSite(f, north)).toBe(204);
  const path = `/v1/hr/employees/${f.workerEmployeeId}`;
  const detail = employeeDetailResponseSchema.parse((await scenario.get(path, f.hr.session)).body);
  expect(detail.employee.site?.id).toBe(north);
  const stale = await put(scenario, `${path}/site`, f.hr, { site_id: null }, 1);
  expect(stale.status).toBe(409);
  const own = await put(scenario, `${path}/site`, f.worker, { site_id: null }, 2);
  expect(own.status).toBe(403);
  const foreign = await site(`Sede ajena ${uuidv7().slice(-4)}`, scenario.otherTenant.id);
  expect(await setSite(f, foreign)).toBe(422);
  expect(await setSite(f, null)).toBe(204);
  const audit = await scenario.inTenant((tx) =>
    tx.auditEvent.findMany({
      where: { entityId: f.workerEmployeeId, action: 'hr.employee.site_update' },
      select: { changes: true },
      orderBy: { occurredAt: 'asc' },
    }),
  );
  expect(audit.map(({ changes }) => changes)).toEqual([
    { site_id: { from: null, to: north } },
    { site_id: { from: north, to: null } },
  ]);
});

it('la persona ve los peligros de sus cargos en su sede; sin sede, los de todas', async () => {
  const f = await sstFixture(scenario, 'mis-riesgos');
  const worker = await positionOf(scenario, f.workerEmployeeId);
  const boss = await positionOf(scenario, f.bossEmployeeId);
  const north = await site(`Sede norte ${uuidv7().slice(-4)}`);
  const south = await site(`Sede sur ${uuidv7().slice(-4)}`);
  const everywhere = await hazard(f, [worker], []);
  const atNorth = await hazard(f, [worker], [north]);
  const atSouth = await hazard(f, [worker], [south]);
  const bossOnly = await hazard(f, [boss], []);
  expect((await myRisks(f)).sort()).toEqual([everywhere, atNorth, atSouth].sort());
  expect(await setSite(f, north)).toBe(204);
  const mine = await myRisks(f);
  expect(mine.sort()).toEqual([everywhere, atNorth].sort());
  expect(mine).not.toContain(bossOnly);
});
