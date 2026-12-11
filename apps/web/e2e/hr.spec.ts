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
  editable: false,
  version: 1,
};

function recordOf(state: SupportState): EmployeeDetail {
  return {
    employee,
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

/** Ficha del colaborador y la ruta que registra el estado del soporte. */
async function mockEmployeeFile(page: Page, state: SupportState): Promise<void> {
  await mockApi(page, {
    '/v1/hr/vacancies': { body: { data: [] } },
    '/v1/hr/candidates': { body: { data: [] } },
    '/v1/hr/position-reviews': { body: { data: [] } },
    '/v1/sites': { body: { data: [] } },
    '/v1/hr/employees': { body: { data: [employee] } },
    [path + '/change-requests']: { body: { data: [] } },
    [path + '/certificates']: { body: { data: [] } },
    [path + '/positions']: { body: { data: [], review: null } },
    [path + '/contract/amendments']: { body: { data: [] } },
    [path]: () => ({ body: recordOf(state) }),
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

test('abre la ficha laboral y registra el estado de un soporte', async ({
  page,
  consoleErrors,
}) => {
  const state: SupportState = { status: 'pending', version: 1 };
  await mockEmployeeFile(page, state);
  await page.goto('/app/talento-y-sst');
  await expect(page.getByRole('heading', { name: 'Talento y SST', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Ana Prueba' }).click();
  await expect(page.getByRole('heading', { name: 'Historia laboral (RE-GTH-002)' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: `Abrir soporte de ${FILE_ITEMS.signed_contract}` }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver resumen de SST', exact: true })).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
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
