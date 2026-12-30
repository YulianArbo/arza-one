import { fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, type SentRequest } from '../../test-support/fake-api';
import { openRecordTab } from '../../test-support/hr-fixtures';
import { EMPLOYEE_ID } from './hr-fixtures';
import { FILE, HR, ID, PATH, saved, serve } from './record-fixtures';

// Seguridad social de la ficha (B52): casos que no son una afiliación común y el plan voluntario.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const PENDING = {
  status: 'pending',
  entity: null,
  affiliated_on: null,
  coverage_starts_on: null,
  justification: null,
  support_file_id: null,
};
const DATA = {
  health: { ...PENDING, special_regime: null },
  pension: { ...PENDING, pensioner: false },
  risk: { ...PENDING, risk_class: null, late_justification: null },
  family: PENDING,
  severance: PENDING,
  voluntary_plan: null,
};

function item(code: string, label: string, overrides: object = {}) {
  return { id: ID, code, label, sort_order: 1, is_active: true, version: 1, ...overrides };
}

function catalogs(): Record<string, () => Response> {
  const lists: Record<string, object[]> = {
    hr_health_insurers: [item('E1', 'EPS ficticia', { details: { note: 'vigilancia especial' } })],
    hr_pension_funds: [],
    hr_occupational_risk_insurers: [],
    hr_family_compensation_funds: [item('C1', 'Caja cerrada', { is_active: false })],
    hr_severance_funds: [],
    hr_voluntary_health_plans: [item('V1', 'Plan ficticio')],
  };
  return Object.fromEntries(
    Object.entries(lists).map(([key, items]) => [
      `GET /v1/catalogs/${key}`,
      () => json({ key, name: key, description: null, item_count: items.length, items }),
    ]),
  );
}

async function open(data: object | null): Promise<SentRequest[]> {
  const record = { section: 'social_security', version: 3, data, risk_problem: null };
  const sent = serve(HR, { social_security: record }, catalogs());
  await openRecordTab('Seguridad social');
  await screen.findByRole('heading', { name: 'Salud (EPS)' });
  return sent;
}

async function openForm(button: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: button }));
  return screen.findByRole('dialog');
}

const region = (name: string) => within(screen.getByRole('region', { name }));

async function expectSaved(sent: readonly SentRequest[], data: object): Promise<void> {
  await vi.waitFor(() => {
    expect(saved(sent)?.body).toMatchObject({ change: { section: 'social_security', data } });
  });
}

it('explica el régimen especial, el pensionado, lo que no aplica y la clase de riesgo', async () => {
  await open({
    ...DATA,
    health: {
      ...DATA.health,
      status: 'affiliated',
      affiliated_on: '2026-02-01',
      special_regime: 'Magisterio',
    },
    pension: { ...DATA.pension, pensioner: true, support_file_id: FILE },
    risk: {
      ...DATA.risk,
      status: 'affiliated',
      entity: 'A9',
      affiliated_on: '2026-11-30',
      coverage_starts_on: '2026-12-01',
      risk_class: 'II',
    },
    family: { ...PENDING, status: 'not_applicable', justification: 'Vive en otro país' },
  });
  expect(screen.getByText('Régimen especial o de excepción: Magisterio')).toBeInTheDocument();
  expect(screen.getByText('Pensionado: no cotiza a pensión')).toBeInTheDocument();
  expect(screen.getByText('Vive en otro país')).toBeInTheDocument();
  expect(screen.getByText('Clase II')).toBeInTheDocument();
  // Una entidad que ya no está en la lista se muestra con su código.
  expect(screen.getByText('A9')).toBeInTheDocument();
  // Afiliación, cobertura y primer día de trabajo, en ese orden y con su fecha.
  const steps = region('Riesgos laborales (ARL)').getAllByRole('listitem');
  expect(steps.map((step) => step.textContent)).toEqual([
    '1. Afiliación30/11/2026',
    '2. Empieza la cobertura01/12/2026',
    expect.stringMatching(/^3\. Primer día de trabajo\d{2}\/\d{2}\/\d{4}$/u),
  ]);
});

it('avisa la medida de la EPS y conserva una caja que se desactivó después', async () => {
  const affiliated = { status: 'affiliated', affiliated_on: '2026-01-01' };
  await open({
    ...DATA,
    health: { ...DATA.health, ...affiliated, entity: 'E1' },
    family: { ...PENDING, ...affiliated, entity: 'C1' },
  });
  expect(await screen.findByText(/vigilancia especial/u)).toBeInTheDocument();
  const dialog = await openForm('Editar Caja de compensación');
  expect(await within(dialog).findByRole('option', { name: 'Caja cerrada' })).toBeInTheDocument();
});

it('el primer subsistema de una ficha vacía deja los demás pendientes', async () => {
  const sent = await open(null);
  const dialog = await openForm('Editar Fondo de cesantías');
  await userEvent.selectOptions(within(dialog).getByLabelText('Estado'), 'not_applicable');
  await userEvent.type(within(dialog).getByLabelText('Por qué no aplica'), 'Salario integral');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar afiliación' }));
  await expectSaved(sent, {
    severance: { status: 'not_applicable', justification: 'Salario integral', entity: null },
    health: { status: 'pending' },
    voluntary_plan: null,
  });
});

it('un pensionado debe adjuntar la resolución', async () => {
  const sent = await open(DATA);
  const dialog = await openForm('Editar Pensión');
  const pensioner = within(dialog).getByLabelText('Pensionado: no cotiza a pensión');
  await userEvent.selectOptions(pensioner, 'si');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar afiliación' }));
  expect(await within(dialog).findAllByText(/Adjunte la resolución/u)).not.toHaveLength(0);
  expect(saved(sent)).toBeUndefined();
});

it('abre el soporte de una afiliación', async () => {
  const path = `${PATH}/record/social_security/pension/download-link`;
  const openWindow = vi.fn();
  vi.stubGlobal('open', openWindow);
  const data = { ...DATA, pension: { ...DATA.pension, pensioner: true, support_file_id: FILE } };
  const record = { section: 'social_security', version: 3, data, risk_problem: null };
  serve(
    HR,
    { social_security: record },
    {
      ...catalogs(),
      [`POST ${path}`]: () =>
        json({ url: 'http://api.test/soporte', expires_at: '2026-12-27T15:00:00.000Z' }),
    },
  );
  await openRecordTab('Seguridad social');
  await userEvent.click(await screen.findByRole('button', { name: 'Abrir soporte de Pensión' }));
  await vi.waitFor(() => {
    expect(openWindow).toHaveBeenCalledWith('http://api.test/soporte', '_self');
  });
});

it('registra un plan voluntario que no está en la lista', async () => {
  const sent = await open(DATA);
  expect(screen.getByText('No informado.')).toBeInTheDocument();
  const dialog = await openForm('Registrar plan');
  const set = (label: string, value: string) =>
    fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  set('Tipo', 'policy');
  set('Entidad', 'otra');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar plan' }));
  expect(await within(dialog).findAllByText(/escriba cuál es/u)).not.toHaveLength(0);
  expect(saved(sent)).toBeUndefined();
  set('Otra, ¿cuál? (si no está en la lista)', 'Aseguradora ficticia');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar plan' }));
  await expectSaved(sent, {
    health: { status: 'pending' },
    voluntary_plan: {
      type: 'policy',
      entity: null,
      other_entity: 'Aseguradora ficticia',
      number: null,
    },
  });
});

it('muestra el plan de la lista y lo quita sin tocar la EPS', async () => {
  const plan = { type: 'prepaid', entity: 'V1', other_entity: null, number: 'P-001' };
  const sent = await open({ ...DATA, voluntary_plan: plan });
  const section = region('Plan voluntario de salud (voluntario)');
  expect(await section.findByText('Plan ficticio')).toBeInTheDocument();
  expect(section.getByText('P-001')).toBeInTheDocument();
  const dialog = await openForm('Editar plan');
  expect(within(dialog).getByLabelText('Entidad')).toHaveValue('V1');
  await userEvent.keyboard('{Escape}');
  await userEvent.click(await screen.findByRole('button', { name: 'Quitar plan' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sí, quitar' }));
  await expectSaved(sent, { health: { status: 'pending' }, voluntary_plan: null });
});
