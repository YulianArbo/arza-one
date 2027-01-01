import { trainingAudienceOptionsSchema, type TrainingAudienceOptions } from '@arza/contracts';
import { beforeAll, expect, it } from 'vitest';

import { AccessScenario, type Person } from '../iam/support/access-scenario.js';
import {
  approve,
  detailOf,
  draftBy,
  publishedTraining,
  readyDraft,
  receivedBy,
  threeLevels,
  trainingBody,
  TRAININGS,
  type ThreeLevels,
} from './support/internal-training-fixture.js';
import { act, keyedPost } from './support/wellbeing-fixture.js';

// A quién le llega una capacitación interna (B53): organigrama de tres niveles, otra gerencia, cargo
// vacante, cambio de jefe, retiro y un ciclo en los datos.

const s = new AccessScenario('alcance de capacitaciones');
let chart: ThreeLevels;

beforeAll(async () => {
  chart = await threeLevels(s);
});

async function options(person: Person): Promise<TrainingAudienceOptions> {
  const response = await s.get(`${TRAININGS}/audience`, person.session).expect(200);
  return trainingAudienceOptionsSchema.parse(response.body);
}

/** Quiénes la reciben, por su papel en el organigrama. */
async function receivers(id: string): Promise<string[]> {
  const roles: string[] = [];
  for (const [role, person] of Object.entries(chart.people)) {
    if ((await receivedBy(s, person, id)) !== undefined) roles.push(role);
  }
  return roles.sort();
}

const load = (person: Person, scope: object) =>
  keyedPost(s, person, TRAININGS, trainingBody(s, scope));

const move = (employee: keyof ThreeLevels['people'], positionId: string) =>
  s.inTenant(async (tx) => {
    await tx.user.update({ where: { id: chart.people[employee].id }, data: { positionId } });
    await tx.hrEmployee.update({ where: { id: chart.employees[employee] }, data: { positionId } });
  });

it('el gerente llega a todos sus niveles, también bajo un cargo vacante', async () => {
  const { administrative } = chart.people;
  const reach = await options(administrative);
  expect(reach).toMatchObject({ direct: 2, team: 4, company: null });
  expect(reach.areas.map(({ name, people }) => [name, people])).toEqual([
    ['Compras', 1],
    ['Finanzas y Contabilidad', 3],
  ]);
  const { id } = await publishedTraining(s, administrative);
  expect(await receivers(id)).toEqual(['analyst', 'assistant', 'finance', 'purchases']);
  expect((await receivedBy(s, chart.people.finance, id))?.source).toBe('manager');
  expect((await receivedBy(s, chart.people.analyst, id))?.source).toBe('line');
});

it('«solo Finanzas» no llega a Compras; «equipo directo» no baja de nivel', async () => {
  const { administrative } = chart.people;
  const finance = { audience: 'area', area_id: chart.units.finance };
  const area = await publishedTraining(s, administrative, trainingBody(s, finance));
  expect(await receivers(area.id)).toEqual(['analyst', 'assistant', 'finance']);
  const direct = await publishedTraining(
    s,
    administrative,
    trainingBody(s, { audience: 'direct' }),
  );
  expect(await receivers(direct.id)).toEqual(['finance', 'purchases']);
});

it('el jefe del medio llega solo a los suyos y quien no tiene equipo recibe un rechazo', async () => {
  const { id } = await publishedTraining(s, chart.people.finance);
  expect(await receivers(id)).toEqual(['analyst']);
  await load(chart.people.analyst, { audience: 'team' }).expect(403);
  await load(chart.people.analyst, {
    audience: 'people',
    employee_ids: [chart.employees.seller],
  }).expect(403);
  await s.get(`${TRAININGS}/audience`, chart.people.analyst.session).expect(403);
  await s.get(`${TRAININGS}/people`, chart.people.analyst.session).expect(403);
});

it('Calidad llega a toda la compañía y a personas de cualquier área', async () => {
  const { quality } = chart.people;
  expect(await options(quality)).toMatchObject({ direct: null, team: null, company: 7 });
  const all = await publishedTraining(s, quality, trainingBody(s, { audience: 'company' }));
  expect(await receivers(all.id)).toHaveLength(7);
  expect((await receivedBy(s, chart.people.seller, all.id))?.source).toBe('company');
  const chosen = { audience: 'people', employee_ids: [chart.employees.seller] };
  const one = await publishedTraining(s, quality, trainingBody(s, chosen));
  expect(await receivers(one.id)).toEqual(['seller']);
  await load(quality, { audience: 'team' }).expect(403);
});

it('no entra: el área y las personas responden como si no existieran', async () => {
  const { administrative } = chart.people;
  const other = { audience: 'area', area_id: chart.units.commercial };
  await load(administrative, other).expect(404);
  const mixed = {
    audience: 'people',
    employee_ids: [chart.employees.analyst, chart.employees.seller],
  };
  await load(administrative, mixed).expect(404);
  await load(administrative, { audience: 'company' }).expect(403);
  const own = { audience: 'people', employee_ids: [chart.employees.administrative] };
  await load(administrative, own).expect(422);

  const id = await draftBy(s, administrative);
  const change = trainingBody(s, mixed);
  await s.patch(`${TRAININGS}/${id}`, administrative.session, change, 1).expect(404);
  await s.get(`${TRAININGS}/${id}`, chart.people.commercial.session).expect(404);
  await act(s, chart.people.commercial, `${TRAININGS}/${id}/actions/cancel`, 1, {
    reason: 'Intento de otra gerencia',
  }).expect(404);
});

it('quien cambia de jefe deja de recibirla; lo que aprobó se conserva', async () => {
  const { administrative, seller } = chart.people;
  const pending = await publishedTraining(s, administrative);
  const approved = await publishedTraining(s, administrative);
  await approve(s, approved.id, chart.employees.purchases);
  await move('purchases', chart.positions.seller);
  expect(await receivedBy(s, chart.people.purchases, pending.id)).toBeUndefined();
  expect(await receivedBy(s, chart.people.purchases, approved.id)).toMatchObject({
    status: 'approved',
    score: 90,
  });

  // Quien entra al equipo recibe la que sigue abierta (D9).
  await move('seller', chart.positions.purchases);
  expect((await receivedBy(s, seller, pending.id))?.status).toBe('pending');
  await move('purchases', chart.positions.purchases);
  await move('seller', chart.positions.seller);
});

it('el jefe que cambió de cargo no publica ni ve a la gente de su equipo anterior', async () => {
  const { finance } = chart.people;
  const open = await publishedTraining(s, finance);
  const draft = await readyDraft(s, finance);
  await move('finance', chart.positions.seller);
  await s.get(`${TRAININGS}/${open.id}`, finance.session).expect(404);
  await act(s, finance, `${TRAININGS}/${draft.id}/actions/publish`, 2).expect(403);
  await move('finance', chart.positions.finance);
  expect((await detailOf(s, finance, open.id)).figures.people).toBe(1);
});

it('una persona retirada no cuenta', async () => {
  const { finance } = chart.people;
  const { id } = await publishedTraining(s, chart.people.administrative);
  const save = (data: { status: string; terminationDate: Date | null }) =>
    s.inTenant((tx) => tx.hrEmployee.update({ where: { id: chart.employees.analyst }, data }));
  expect((await options(finance)).team).toBe(1);
  await save({ status: 'terminated', terminationDate: s.clock.now() });
  expect((await options(finance)).team).toBe(0);
  expect((await detailOf(s, chart.people.administrative, id)).figures.people).toBe(3);
  await save({ status: 'active', terminationDate: null });
});

it('un ciclo en los cargos no detiene el cálculo ni suma a quien la carga', async () => {
  const { administrative } = chart.people;
  const report = (reportsToId: string | null) =>
    s.inTenant((tx) =>
      tx.position.update({
        where: { id: chart.positions.administrative },
        data: { reportsToId },
      }),
    );
  await report(chart.positions.analyst);
  expect((await options(administrative)).team).toBe(4);
  await report(null);
});
