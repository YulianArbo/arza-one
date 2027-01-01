import {
  internalTrainingDetailSchema,
  ownInternalTrainingListResponseSchema,
  type InternalTrainingDetail,
  type OwnInternalTraining,
} from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { addDays, bogotaToday } from '../../../../src/modules/core/index.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { activeEmployee } from './people-fixture.js';
import { act, day, idOf, keyedPost } from './wellbeing-fixture.js';

// Capacitaciones internas de prueba (B53, paso 5). Datos ficticios.

export const TRAININGS = '/v1/hr/internal-trainings';
export const MINE = '/v1/hr/me/internal-trainings';

export interface PublishedTraining {
  readonly id: string;
  readonly version: number;
  readonly materialId: string;
}

export function trainingBody(s: AccessScenario, extra: object = {}): object {
  return {
    title: 'Capacitación de prueba',
    objective: 'Contenido de prueba de la capacitación.',
    audience: 'team',
    hours: 1,
    mandatory: true,
    modality: 'self_paced',
    due_on: day(s, 10),
    ...extra,
  };
}

/** Con fecha y hora: una sesión hoy mismo. */
export function sessionBody(s: AccessScenario, extra: object = {}): object {
  return trainingBody(s, {
    modality: 'scheduled',
    due_on: null,
    scheduled_on: day(s),
    start_time: '08:00',
    place: 'Sala de prueba',
    ...extra,
  });
}

export async function draftBy(
  s: AccessScenario,
  person: Person,
  body: object = trainingBody(s),
): Promise<string> {
  return idOf(keyedPost(s, person, TRAININGS, body));
}

export function addLink(
  s: AccessScenario,
  person: Person,
  id: string,
  version: number,
  extra: object = { url: 'https://videos.example.com/induccion' },
): request.Test {
  const body = { title: 'Material de prueba', ...extra };
  return act(s, person, `${TRAININGS}/${id}/materials`, version, body);
}

/** Directo a la base, sin subir la versión; por la API van en las pruebas del cuestionario. */
export async function addQuestions(s: AccessScenario, id: string, total: number): Promise<void> {
  await s.inTenant((tx) =>
    tx.hrTrainingQuestion.createMany({
      data: Array.from({ length: total }, (_, index) => ({
        tenantId: s.tenant.id,
        trainingId: id,
        kind: 'true_false',
        prompt: `Afirmación de prueba ${String(index + 1)}`,
        options: {
          items: [],
          options: [
            { id: 'o1', text: 'Verdadero' },
            { id: 'o2', text: 'Falso' },
          ],
        },
        answer: ['o1'],
        points: 1,
        position: index + 1,
      })),
    }),
  );
}

/** Un borrador con su material y sus cinco preguntas (versión 2). */
export async function readyDraft(
  s: AccessScenario,
  person: Person,
  body: object = trainingBody(s),
  material?: object,
): Promise<PublishedTraining> {
  const id = await draftBy(s, person, body);
  const materialId = await idOf(addLink(s, person, id, 1, material));
  await addQuestions(s, id, 5);
  return { id, version: 2, materialId };
}

/** Publicada (versión 3). */
export async function publishedTraining(
  s: AccessScenario,
  person: Person,
  body: object = trainingBody(s),
  material?: object,
): Promise<PublishedTraining> {
  const draft = await readyDraft(s, person, body, material);
  const path = `${TRAININGS}/${draft.id}/actions/publish`;
  await act(s, person, path, draft.version).expect(204);
  return { ...draft, version: 3 };
}

export function openMaterial(
  s: AccessScenario,
  person: Person,
  training: PublishedTraining,
): request.Test {
  const path = `${MINE}/${training.id}/materials/${training.materialId}/actions/open`;
  return s.post(path, person.session);
}

export async function detailOf(
  s: AccessScenario,
  person: Person,
  id: string,
): Promise<InternalTrainingDetail> {
  const response = await s.get(`${TRAININGS}/${id}`, person.session).expect(200);
  return internalTrainingDetailSchema.parse(response.body);
}

/** La capacitación como la ve una persona en lo suyo, o undefined si no le llega. */
export async function receivedBy(
  s: AccessScenario,
  person: Person,
  id: string,
): Promise<OwnInternalTraining | undefined> {
  const response = await s.get(MINE, person.session).expect(200);
  return ownInternalTrainingListResponseSchema
    .parse(response.body)
    .data.find((training) => training.id === id);
}

/** La persona aprobó, sin pasar por el cuestionario. */
export async function approve(
  s: AccessScenario,
  trainingId: string,
  employeeId: string,
  score = 90,
): Promise<void> {
  const link = { tenantId: s.tenant.id, trainingId, employeeId };
  const data = { bestScore: score, approvedAt: s.clock.now() };
  await s.inTenant((tx) =>
    tx.hrTrainingAttendance.upsert({
      where: { tenantId_trainingId_employeeId: link },
      create: { ...link, ...data },
      update: data,
    }),
  );
}

type Role =
  | 'administrative'
  | 'finance'
  | 'analyst'
  | 'assistant'
  | 'purchases'
  | 'commercial'
  | 'seller'
  | 'quality';

export interface ThreeLevels {
  readonly people: Readonly<Record<Role, Person>>;
  readonly employees: Readonly<Record<Role, string>>;
  readonly positions: Readonly<Record<Role | 'vacant', string>>;
  readonly units: Readonly<Record<'admin' | 'finance' | 'purchases' | 'commercial', string>>;
}

type Tx = Parameters<Parameters<AccessScenario['inTenant']>[0]>[0];

async function chartUnits(tx: Tx, tenantId: string): Promise<ThreeLevels['units']> {
  const add = async (name: string, parentId: string | null = null): Promise<string> => {
    const code = `C${uuidv7().slice(-8).toUpperCase()}`;
    const row = await tx.orgUnit.create({ data: { tenantId, code, name, kind: 'area', parentId } });
    return row.id;
  };
  const admin = await add('Gestión Administrativa');
  return {
    admin,
    finance: await add('Finanzas y Contabilidad', admin),
    purchases: await add('Compras', admin),
    commercial: await add('Gestión Comercial'),
  };
}

/**
 * Gerente Administrativo → Coordinador Financiero → Analista; del mismo gerente, un cargo de
 * Contador vacante e inactivo con su Auxiliar, y Compras. Aparte, la Gerencia Comercial y Calidad.
 */
async function chartPositions(
  tx: Tx,
  tenantId: string,
  units: ThreeLevels['units'],
): Promise<ThreeLevels['positions']> {
  const add = async (
    name: string,
    orgUnitId: string,
    reportsToId: string | null = null,
    isActive = true,
  ): Promise<string> => {
    const data = { tenantId, name, orgUnitId, reportsToId, isActive };
    return (await tx.position.create({ data })).id;
  };
  const administrative = await add('Gerente Administrativo de prueba', units.admin);
  const finance = await add('Coordinador Financiero de prueba', units.finance, administrative);
  const vacant = await add('Contador de prueba', units.finance, administrative, false);
  const commercial = await add('Gerente Comercial de prueba', units.commercial);
  return {
    administrative,
    finance,
    vacant,
    commercial,
    analyst: await add('Analista Financiero de prueba', units.finance, finance),
    assistant: await add('Auxiliar Contable de prueba', units.finance, vacant),
    purchases: await add('Analista de Compras de prueba', units.purchases, administrative),
    seller: await add('Ejecutivo Comercial de prueba', units.commercial, commercial),
    quality: await add('Coordinador de Calidad de prueba', units.commercial),
  };
}

const ROLES: readonly Role[] = [
  'administrative',
  'finance',
  'analyst',
  'assistant',
  'purchases',
  'commercial',
  'seller',
  'quality',
];

/** Organigrama de tres niveles, con una persona activa en cada cargo ocupado. */
export async function threeLevels(s: AccessScenario): Promise<ThreeLevels> {
  const people = new Map<Role, Person>();
  for (const role of ROLES) {
    const extra = role === 'quality' ? (['CALIDAD'] as const) : [];
    people.set(role, await s.person(`linea-${role}`, ['COLABORADOR', ...extra]));
  }
  const tenantId = s.tenant.id;
  const hired = addDays(bogotaToday(s.clock.now()), -100);
  return s.inTenant(async (tx) => {
    const units = await chartUnits(tx, tenantId);
    const positions = await chartPositions(tx, tenantId, units);
    const employees = new Map<Role, string>();
    for (const [role, { id: userId }] of people) {
      const link = { tenantId, userId, positionId: positions[role] };
      employees.set(role, await activeEmployee(tx, link, hired));
    }
    return {
      units,
      positions,
      people: Object.fromEntries(people) as ThreeLevels['people'],
      employees: Object.fromEntries(employees) as ThreeLevels['employees'],
    };
  });
}
