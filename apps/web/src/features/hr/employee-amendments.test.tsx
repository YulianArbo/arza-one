import type { ContractAmendment, PermissionCode } from '@arza/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  noContent,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { openRecordTab, openRow } from '../../test-support/hr-fixtures';
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeePanel } from './employee-panel';
import { EMPLOYEE_ID, employeeDetail } from './hr-fixtures';

// Prórrogas y otrosíes en la ficha (B51, E4.2): la lista con lo que había y lo que queda, la
// preparación de un otrosí con su PDF y la firma de la Dirección. Datos ficticios.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const LIST = `${PATH}/contract/amendments`;
const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'hr.file.read',
  'hr.salary.read',
  'doc.document.create',
];
const FILE_ID = '01999a00-0000-7000-8000-0000000fd801';
const SIGNER_ID = '01999a00-0000-7000-8000-0000000fd802';
const AMENDMENT_ID = '01999a00-0000-7000-8000-0000000fd803';

function amendment(overrides: Partial<ContractAmendment> = {}): ContractAmendment {
  const terms = { ends_on: null, position: null, salary_band_label: null, salary: null };
  return {
    id: AMENDMENT_ID,
    code: 'OTR-2026-0001',
    envelope_code: 'FE-2026-0010',
    kind: 'work_mode',
    effective_on: '2026-12-07',
    new_terms: { ...terms, work_mode: 'telework' },
    previous_terms: { ...terms, work_mode: 'on_site' },
    status: 'applied',
    signers: [],
    sign_by: '2026-12-16',
    signed_on: '2026-12-06',
    applied_at: '2026-12-07T05:01:00.000Z',
    closed_reason: null,
    my_turn: false,
    document_available: true,
    evidence_available: true,
    preparation: null,
    version: 3,
    ...overrides,
  };
}

const UPLOAD_ROUTES = {
  'POST /v1/files': () =>
    json(
      {
        id: FILE_ID,
        upload_url: 'http://api.test/v1/files/uploads/otrosi',
        expires_at: '2026-12-06T15:00:00.000Z',
      },
      201,
    ),
  'PUT /v1/files/uploads/otrosi': () => noContent(),
  'GET /v1/files': () =>
    json({
      data: [
        {
          id: FILE_ID,
          file_name: 'otrosi.pdf',
          mime_type: 'application/pdf',
          size_bytes: 2048,
          sha256: null,
          status: 'available',
          rejection: null,
          created_at: '2026-12-06T14:00:00.000Z',
        },
      ],
    }),
};

function serve(
  rows: readonly ContractAmendment[],
  permissions: readonly PermissionCode[],
  extra: object = {},
): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    ['GET ' + PATH + '/change-requests']: () => json({ data: [] }),
    ['GET ' + PATH + '/certificates']: () => json({ data: [] }),
    ['GET ' + PATH + '/positions']: () => json({ data: [], review: null }),
    ['GET ' + PATH]: () => json(employeeDetail({ status: 'active' })),
    ['GET ' + LIST]: () => json({ data: rows }),
    ...extra,
  });
}

async function show(tab = 'Contrato y otrosíes'): Promise<void> {
  renderWithApi(
    <Screen>
      <EmployeePanel id={EMPLOYEE_ID} />
    </Screen>,
  );
  await openRecordTab(tab);
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('muestra el otrosí aplicado con lo que había y solo ofrece los tipos que caben', async () => {
  serve([amendment()], HR);
  await show();
  expect(await screen.findByText('OTR-2026-0001')).toBeInTheDocument();
  await openRow('OTR-2026-0001');
  expect(screen.getByText('Antes: Modalidad Presencial')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Ver certificado de evidencias: OTR-2026-0001' }),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Preparar otrosí de modalidad de trabajo' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Preparar prórroga' })).toBeNull();
});

/** Modalidad, quién firma y el PDF ya revisado por el antivirus. */
async function fillWorkMode(dialog: HTMLElement): Promise<void> {
  await userEvent.selectOptions(
    await within(dialog).findByLabelText('Nueva modalidad'),
    'telework',
  );
  await userEvent.selectOptions(within(dialog).getByLabelText('Documento del otrosí'), 'own');
  await userEvent.selectOptions(within(dialog).getByLabelText('Firma por la empresa'), SIGNER_ID);
  await userEvent.upload(
    within(dialog).getByLabelText('Otrosí en PDF (si no usa el formato oficial)'),
    new File(['x'], 'otrosi.pdf', { type: 'application/pdf' }),
  );
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeInTheDocument();
}

const PREPARE_ROUTES = {
  ...UPLOAD_ROUTES,
  'GET /v1/hr/employees/company-signers': () =>
    json({ data: [{ id: SIGNER_ID, name: 'Directora', ready: true }] }),
  'GET /v1/hr/vacancies/positions': () => json({ data: [] }),
  'GET /v1/catalogs/hr_salary_bands': () =>
    json({
      key: 'hr_salary_bands',
      name: 'Bandas salariales',
      description: null,
      item_count: 0,
      items: [],
    }),
  [`POST ${LIST}`]: () => json({ id: AMENDMENT_ID, code: 'OTR-2026-0002' }, 201),
};

it('prepara un otrosí de modalidad con su PDF y la persona que firma', async () => {
  const sent = serve([], HR, PREPARE_ROUTES);
  await show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Preparar otrosí de modalidad de trabajo' }),
  );
  const dialog = await screen.findByRole('dialog');
  await fillWorkMode(dialog);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Preparar otrosí' }));
  await vi.waitFor(() => {
    const request = sent.find(({ method, path }) => method === 'POST' && path === LIST);
    expect(request?.body).toMatchObject({
      change: { kind: 'work_mode', work_mode: 'telework' },
      terms: null,
      file_id: FILE_ID,
      company_signer_id: SIGNER_ID,
      message: null,
    });
    expect(request?.headers['Idempotency-Key']).toBeDefined();
  });
});

it('la Dirección firma el otrosí que le toca y no se prepara otro mientras sigue abierto', async () => {
  const pending = amendment({
    status: 'in_signature',
    previous_terms: null,
    applied_at: null,
    signed_on: null,
    my_turn: true,
    evidence_available: false,
  });
  const sent = serve([pending], ['hr.employee.read', 'hr.file.read', 'hr.salary.read'], {
    [`POST ${LIST}/${AMENDMENT_ID}/actions/sign`]: () => noContent(),
  });
  await show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Confirmar y firmar por la empresa: OTR-2026-0001' }),
  );
  await vi.waitFor(() => {
    expect(sent.some(({ path }) => path.endsWith('/actions/sign'))).toBe(true);
  });
  expect(screen.queryByRole('button', { name: /^Preparar/u })).toBeNull();
});

const TELEWORK = {
  '¿Es la primera vez en esta modalidad?': 'yes',
  'Tipo de teletrabajador': 'autonomous',
  'Dirección del sitio de teletrabajo': 'Residencia ficticia',
  'Días de teletrabajo': 'Lunes a viernes',
  Horario: '8:00 a. m. a 5:00 p. m.',
  'Equipos que entrega la empresa': 'Computador portátil',
  'Programas y licencias asignados': 'Suite de oficina',
  'Requisitos mínimos de internet': '50 Mbps',
  'Auxilio mensual de conectividad en pesos': '0',
  'Firma por la empresa': SIGNER_ID,
};

it('el teletrabajo se genera con el formato oficial; otra modalidad esconde sus campos', async () => {
  const sent = serve([], HR, PREPARE_ROUTES);
  await show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Preparar otrosí de modalidad de trabajo' }),
  );
  const dialog = await screen.findByRole('dialog');
  const mode = await within(dialog).findByLabelText('Nueva modalidad');
  await userEvent.selectOptions(mode, 'telework');
  await userEvent.selectOptions(within(dialog).getByLabelText('Documento del otrosí'), 'official');
  expect(within(dialog).getByLabelText('Días de teletrabajo')).toBeVisible();
  await userEvent.selectOptions(mode, 'home');
  expect(within(dialog).queryByLabelText('Días de teletrabajo')).toBeNull();
  await userEvent.selectOptions(mode, 'telework');
  await userEvent.selectOptions(within(dialog).getByLabelText('Documento del otrosí'), 'official');
  for (const [label, value] of Object.entries(TELEWORK)) {
    fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  }
  await userEvent.click(within(dialog).getByRole('button', { name: 'Preparar otrosí' }));
  await vi.waitFor(() => {
    const request = sent.find(({ method, path }) => method === 'POST' && path === LIST);
    expect(request?.body).toMatchObject({
      terms: { kind: 'telework', first_time: true, workplace: 'Residencia ficticia' },
      file_id: null,
    });
  });
});

it('el otrosí en preparación se revisa y se envía a firma', async () => {
  const draft = amendment({
    status: 'preparing',
    previous_terms: null,
    envelope_code: null,
    signed_on: null,
    applied_at: null,
    evidence_available: false,
    preparation: { format_code: 'AN-GTH-001', document: 'ready' },
  });
  const sent = serve([draft], HR, {
    [`POST ${LIST}/${AMENDMENT_ID}/actions/send`]: () => noContent(),
  });
  await show();
  await openRow('OTR-2026-0001');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Revisar y enviar a firma: OTR-2026-0001' }),
  );
  const dialog = await screen.findByRole('dialog');
  await userEvent.selectOptions(
    within(dialog).getByLabelText('¿Abrió el PDF y revisó sus datos?'),
    'yes',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar a firma' }));
  await vi.waitFor(() => {
    expect(sent.some(({ path }) => path.endsWith('/actions/send'))).toBe(true);
  });
});
