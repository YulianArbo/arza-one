import { FILE_ITEMS, type EmployeeDetail, type FileEntry } from '@arza/contracts';
import type { Page } from '@playwright/test';

import { fulfillJson, mockApi } from './support/api-mock';
import { E2E_API_URL } from './support/environment';
import { accessibilityViolations, expect, test } from './support/fixtures';

const id = '01999a00-0000-7000-8000-0000000fd101';
const employee: EmployeeDetail['employee'] = {
  id,
  name: 'Ana Prueba',
  position: { id, name: 'Analista' },
  hire_date: '2026-11-15',
  contract_type: 'indefinite',
  work_mode: 'on_site',
  status: 'active',
  origin: 'hiring',
  user_id: id,
  candidate_id: null,
  has_photo: false,
  site: null,
  version: 2,
};
const path = `/v1/hr/employees/${id}`;

interface SupportState {
  status: FileEntry['status'];
  version: number;
}

const resume: FileEntry = {
  item: 'resume',
  number: 3,
  section: 'identification',
  label: FILE_ITEMS.resume,
  status: 'pending',
  has_support: false,
  note: null,
  rejection_reason: null,
  default_source: null,
  expires_on: null,
  editable: true,
  version: 1,
};
const signedContract: FileEntry = {
  item: 'signed_contract',
  number: 13,
  section: 'contractual',
  label: FILE_ITEMS.signed_contract,
  status: 'received',
  has_support: true,
  note: null,
  rejection_reason: null,
  default_source: null,
  expires_on: null,
  editable: false,
  version: 1,
};

function recordOf(state: SupportState): EmployeeDetail {
  return {
    employee,
    document: 'CC 1000000001',
    area: 'Operación',
    pending_sections: [],
    email: 'ana@ejemplo.test',
    contract: null,
    file: [{ ...resume, status: state.status, version: state.version }, signedContract],
    file_result: {
      total: 2,
      received: state.status === 'received' ? 2 : 1,
      missing: state.status === 'received' ? 0 : 1,
      not_applicable: 0,
      conforming: state.status === 'received',
      verified_by: null,
      verified_on: null,
    },
    onboarding: [],
  };
}

const personal = {
  section: 'personal',
  version: 2,
  identity: {
    id_type: 'CC',
    id_type_label: 'Cédula de ciudadanía',
    id_number: '1000000001',
    first_name: 'Ana',
    last_name: 'Prueba',
  },
  place: 'Barranquilla, Atlántico',
  data: { personal_phone: '+57 300 000 0000' },
  minors_hidden: false,
};

/** Ficha del colaborador y la ruta que registra el estado del soporte. */
async function mockEmployeeFile(page: Page, state: SupportState): Promise<void> {
  await mockApi(page, {
    '/v1/hr/vacancies': { body: { data: [] } },
    '/v1/hr/candidates': { body: { data: [] } },
    '/v1/hr/position-reviews': { body: { data: [] } },
    '/v1/sites': { body: { data: [] } },
    '/v1/catalogs/identification_types': {
      body: {
        key: 'identification_types',
        name: 'Tipos de documento',
        description: '',
        item_count: 0,
        source: null,
        source_date: null,
        items: [],
      },
    },
    '/v1/hr/employees': { body: { data: [employee] } },
    [path + '/change-requests']: { body: { data: [] } },
    [path + '/certificates']: { body: { data: [] } },
    [path + '/positions']: { body: { data: [], review: null } },
    [path + '/contract/amendments']: { body: { data: [] } },
    [path]: () => ({ body: recordOf(state) }),
    [path + '/record/personal']: { body: { record: personal } },
  });
  await page.route(`${E2E_API_URL}${path}/file/resume`, async (route) => {
    expect(route.request().method()).toBe('PUT');
    expect(route.request().headers()['if-match']).toBe('"1"');
    expect(route.request().postDataJSON()).toMatchObject({ status: 'received' });
    state.status = 'received';
    state.version += 1;
    await fulfillJson(route, 204, undefined);
  });
}

/** Abre la fila del contrato y luego la de la hoja de vida: la segunda cierra la primera. */
async function openRowsInTurn(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: new RegExp(FILE_ITEMS.signed_contract.slice(0, 20), 'u') })
    .click();
  await expect(
    page.getByRole('button', { name: `Abrir soporte de ${FILE_ITEMS.signed_contract}` }),
  ).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  // Al abrir otra fila se cierra la anterior.
  await page.getByRole('button', { name: new RegExp(FILE_ITEMS.resume, 'u') }).click();
  await expect(
    page.getByRole('button', { name: `Abrir soporte de ${FILE_ITEMS.signed_contract}` }),
  ).toBeHidden();
}

test('abre la ficha laboral y registra el estado de un soporte', async ({
  page,
  consoleErrors,
}) => {
  const state: SupportState = { status: 'pending', version: 1 };
  await mockEmployeeFile(page, state);
  await page.route(`${E2E_API_URL}/v1/hr/employees/actions/search`, async (route) => {
    expect(route.request().postDataJSON()).toEqual({ query: 'ana prueba', active_only: false });
    const found = { id, name: 'Ana Prueba', position: 'Analista', site: null };
    await fulfillJson(route, 200, { data: [{ ...found, document_last4: '0001' }] });
  });
  await page.goto('/app/talento-y-sst/colaboradores');
  const search = page.getByLabel('Documento, o nombre y apellido');
  await expect(search).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await search.fill('ana prueba');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Ana Prueba', level: 1 })).toBeVisible();
  await expect(page.getByText('Barranquilla, Atlántico')).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await page.getByRole('tab', { name: 'Salud' }).click();
  await expect(page.getByRole('button', { name: 'Ver resumen de SST', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Documentos' }).click();
  await expect(page.getByRole('heading', { name: 'Historia laboral (RE-GTH-002)' })).toBeVisible();
  await openRowsInTurn(page);
  await page.getByRole('button', { name: `Marcar estado de ${FILE_ITEMS.resume}` }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await dialog.getByLabel('Estado').selectOption('received');
  await dialog.getByRole('button', { name: 'Guardar estado' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Conforme: 2 recibidos y 0 no aplican, de 2.')).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('la institución se busca en la lista oficial o se escribe', async ({ page }) => {
  const school = 'COLEGIO FICTICIO (Soacha, Cundinamarca)';
  await mockEmployeeFile(page, { status: 'pending', version: 1 });
  await mockApi(page, {
    [path + '/record/studies']: { body: { record: { section: 'studies', version: 0, data: [] } } },
  });
  await page.route(`${E2E_API_URL}/v1/reference-lists/institutions?**`, (route) =>
    fulfillJson(route, 200, { sources: [], data: [school] }),
  );
  await page.goto(`/app/talento-y-sst/colaboradores/${id}`);
  await page.getByRole('tab', { name: 'Estudios y cursos' }).click();
  await page.getByRole('button', { name: 'Agregar estudio' }).click();
  const institution = page.getByRole('combobox', { name: 'Institución' });
  await institution.fill('ficticio');
  await expect(page.getByRole('option', { name: school })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
  await institution.press('Enter');
  await expect(institution).toHaveValue(school);
});

for (const width of [390, 1440]) {
  test(`la portada busca y agrega colaboradores a ${String(width)} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockEmployeeFile(page, { status: 'pending', version: 1 });
    await page.goto('/app/talento-y-sst');
    await expect(page.getByLabel('Documento, o nombre y apellido')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Agregar colaborador' })).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('en celular las pestañas de la ficha se deslizan sin ensanchar la pantalla', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockEmployeeFile(page, { status: 'pending', version: 1 });
  await page.goto(`/app/talento-y-sst/colaboradores/${id}`);
  const last = page.getByRole('tab', { name: 'Registro de consultas' });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
