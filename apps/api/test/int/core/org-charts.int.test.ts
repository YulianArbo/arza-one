import { orgChartListResponseSchema, orgChartSchema, type OrgChart } from '@arza/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { importOrgChart } from '../../../src/modules/core/application/org-chart-import.js';
import { readPptxOrgChart } from '../../../src/modules/core/infrastructure/pptx-org-chart.js';
import { systemClock } from '../../../src/platform/clock/clock.js';
import type { Person } from '../iam/support/access-scenario.js';
import { WEB_ORIGIN, errorCode, freshIp, tenantScope } from '../iam/support/iam-fixtures.js';
import { apiDatabase } from '../support/integration-database.js';
import { CoreScenario } from './support/core-scenario.js';
import { orgChartPptx } from './support/org-chart-pptx.js';

// Organigrama DC-SGC-001 como diagrama (B49, E4): la carga desde el PowerPoint (revisión,
// aplicación y repetición sin duplicar), y la API para ver y guardar una vista con su versión, su
// auditoría, los enlaces de la empresa, el permiso y el aislamiento entre empresas. Datos ficticios.

const scenario = new CoreScenario('organigrama');

async function load(person: Person, apply: boolean) {
  return importOrgChart(
    { database: apiDatabase(), clock: systemClock },
    {
      tenantId: scenario.tenant.id,
      userId: person.id,
      views: readPptxOrgChart(orgChartPptx()),
      apply,
    },
  );
}

async function views(person: Person) {
  const response = await scenario.get('/v1/org-charts', person.session);
  expect(response.status, response.text).toBe(200);
  return orgChartListResponseSchema.parse(response.body).data;
}

async function view(person: Person, id: string): Promise<OrgChart> {
  const response = await scenario.get(`/v1/org-charts/${id}`, person.session);
  expect(response.status, response.text).toBe(200);
  return orgChartSchema.parse(response.body);
}

function save(person: Person, chart: OrgChart, body: object, version = chart.version) {
  return request(scenario.app.getHttpServer())
    .put(`/v1/org-charts/${chart.id}`)
    .set('Origin', WEB_ORIGIN)
    .set('X-Forwarded-For', freshIp())
    .set('Cookie', person.session.cookie)
    .set('X-CSRF-Token', person.session.session.csrf_token)
    .set('If-Match', `"${String(version)}"`)
    .send(body);
}

const contentOf = (chart: OrgChart) => ({
  title: chart.title,
  nodes: chart.nodes,
  edges: chart.edges,
});

describe('carga del organigrama desde el PowerPoint', () => {
  it('revisa sin cambiar nada, carga con su estructura y repetirla no duplica', async () => {
    const admin = await scenario.admin();
    const review = await load(admin, false);
    expect(review.applied).toBe(false);
    expect(review.unitsToCreate).toEqual(expect.arrayContaining(['TST', 'TST-1']));
    expect(review.positionsToCreate).toHaveLength(2);
    expect(review.viewsToCreate).toEqual(['general', 'tst']);
    expect(await views(admin)).toHaveLength(0);

    const applied = await load(admin, true);
    expect(applied.applied).toBe(true);
    const again = await load(admin, true);
    expect(again).toMatchObject({ unitsToCreate: [], positionsToCreate: [], viewsToCreate: [] });
    expect(again.viewsKept).toEqual(['general', 'tst']);

    const [general, tst] = await views(admin);
    const shown = await view(admin, tst?.id ?? '');
    const analyst = shown.nodes.find((node) => node.title === 'Analista de Pruebas');
    expect(analyst).toMatchObject({ kind: 'position', code: 'FT-GTH-901', manual: 'pending' });
    const positions = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) =>
      tx.position.findMany({
        where: { name: { in: ['Gerente de Pruebas', 'Analista de Pruebas'] } },
      }),
    );
    expect(positions).toHaveLength(2);
    const manager = positions.find((p) => p.name === 'Gerente de Pruebas');
    expect(positions.find((p) => p.name === 'Analista de Pruebas')?.reportsToId).toBe(manager?.id);
    expect(analyst?.position_id).toBe(positions.find((p) => p.name === 'Analista de Pruebas')?.id);
    const director = (await view(admin, general?.id ?? '')).nodes.find(
      (n) => n.code === 'FT-GTH-002',
    );
    expect(director).toMatchObject({ icon: 'crown', subtitle: null });
    expect(JSON.stringify(shown)).not.toContain('Persona Ficticia');
  });
});

const BOX = { x: 0, y: 0, width: 200, height: 40 };

it('reconoce órganos y rótulos sin encabezado y conserva solo las líneas válidas', () => {
  const support = readPptxOrgChart(orgChartPptx(true))[2];
  expect(support).toMatchObject({
    key: 'vista-3',
    title: 'Vista 3',
    nodes: [
      { key: 'n1', kind: 'label', title: 'Accesos & soporte', icon: null },
      { key: 'n2', kind: 'external', title: 'Asesor externo', subtitle: 'Apoyo' },
      { key: 'n3', kind: 'participation', title: 'Comité de participación', subtitle: null },
    ],
    edges: [{ source: 'n2', target: 'n3', kind: 'functional' }],
  });
});

/** Dos cajas unidas por una línea funcional. */
const TWO_BOXES = {
  title: 'Vista de prueba',
  nodes: [
    { ...BOX, key: 'a', kind: 'label', title: 'Arriba', icon: 'users' },
    { ...BOX, key: 'b', kind: 'position', title: 'Abajo', y: 100 },
  ],
  edges: [{ source: 'a', target: 'b', kind: 'functional' }],
};

describe('guardar una vista', () => {
  it('guarda con la versión vista, queda en la auditoría y rechaza la versión vieja', async () => {
    const admin = await scenario.admin();
    const id = await scenario.create('/v1/org-charts', admin, {
      key: 'pruebas',
      title: 'Vista de prueba',
    });
    const empty = await view(admin, id);
    expect(empty.can_edit).toBe(true);
    expect((await save(admin, empty, TWO_BOXES)).status).toBe(204);
    const saved = await view(admin, id);
    expect(saved).toMatchObject({
      version: 2,
      edges: [{ source: 'a', target: 'b', kind: 'functional' }],
    });
    expect(errorCode(await save(admin, saved, contentOf(saved), 1))).toBe('VERSION_CONFLICT');
  });
});

it('permite enlaces a áreas propias, protege la clave y registra las cajas retiradas', async () => {
  const admin = await scenario.admin();
  const input = { key: 'correccion-e4', title: 'Edición de áreas' };
  const id = await scenario.create('/v1/org-charts', admin, input);
  expect(errorCode(await scenario.post('/v1/org-charts', admin.session, input))).toBe(
    'CORE_CODE_TAKEN',
  );
  const own = await scenario.inTenant((tx) => tx.orgUnit.findFirstOrThrow());
  const foreign = await tenantScope(
    scenario.db,
    scenario.otherTenant.id,
  )((tx) => tx.orgUnit.findFirstOrThrow());
  const node = { ...BOX, key: 'area', kind: 'unit', title: 'Área de prueba' };
  const chart = await view(admin, id);
  const update = { title: input.title, nodes: [{ ...node, org_unit_id: own.id }], edges: [] };
  expect(
    errorCode(
      await save(admin, chart, { ...update, nodes: [{ ...node, org_unit_id: foreign.id }] }),
    ),
  ).toBe('CORE_ORG_CHART_LINK_INVALID');
  expect((await save(admin, chart, update)).status).toBe(204);
  const updated = await view(admin, id);
  expect(updated.nodes[0]?.org_unit_id).toBe(own.id);
  expect((await save(admin, updated, { ...update, nodes: [] })).status).toBe(204);
  const event = await scenario.inTenant((tx) =>
    tx.auditEvent.findFirstOrThrow({
      where: { entityId: id, action: 'core.org_chart.update' },
      orderBy: { seq: 'desc' },
    }),
  );
  expect(event.changes).toMatchObject({ title: input.title, added: [], removed: ['area'] });
});

describe('auditoría y enlaces de una vista', () => {
  it('crear y guardar quedan en la auditoría', async () => {
    const admin = await scenario.admin();
    const id = await scenario.create('/v1/org-charts', admin, {
      key: 'auditada',
      title: 'Auditada',
    });
    expect((await save(admin, await view(admin, id), TWO_BOXES)).status).toBe(204);
    const events = await tenantScope(
      scenario.db,
      scenario.tenant.id,
    )((tx) => tx.auditEvent.findMany({ where: { entityId: id }, orderBy: { seq: 'asc' } }));
    expect(events.map((event) => event.action)).toEqual([
      'core.org_chart.create',
      'core.org_chart.update',
    ]);
  });

  it('una línea a una caja que no existe o un cargo de otra empresa no se guardan', async () => {
    const admin = await scenario.admin();
    const id = await scenario.create('/v1/org-charts', admin, { key: 'enlaces', title: 'Enlaces' });
    const chart = await view(admin, id);
    const broken = {
      title: 'Enlaces',
      nodes: [],
      edges: [{ source: 'x', target: 'y', kind: 'hierarchical' }],
    };
    expect(errorCode(await save(admin, chart, broken))).toBe('VALIDATION_FAILED');
    const outside = await tenantScope(
      scenario.db,
      scenario.otherTenant.id,
    )((tx) => tx.position.findFirstOrThrow({ where: { deletedAt: null } }));
    const node = { ...BOX, key: 'c', kind: 'position', title: 'Ajeno', position_id: outside.id };
    expect(
      errorCode(await save(admin, chart, { title: 'Enlaces', nodes: [node], edges: [] })),
    ).toBe('CORE_ORG_CHART_LINK_INVALID');
  });
});

describe('permiso y empresa', () => {
  it('quien solo ve no guarda, y otra empresa no ve la vista', async () => {
    const admin = await scenario.admin();
    const id = await scenario.create('/v1/org-charts', admin, {
      key: 'permisos',
      title: 'Permisos',
    });
    const viewer = await scenario.person('comercial-organigrama', ['COMERCIAL']);
    const seen = await view(viewer, id);
    expect(seen.can_edit).toBe(false);
    expect(errorCode(await save(viewer, seen, contentOf(seen)))).toBe('PERMISSION_DENIED');
    const outsider = await scenario.admin(scenario.otherTenant.id);
    expect(errorCode(await scenario.get(`/v1/org-charts/${id}`, outsider.session))).toBe(
      'CORE_RECORD_NOT_FOUND',
    );
    expect((await views(outsider)).map((chart) => chart.id)).not.toContain(id);
  });
});
