import type { EmployeeDetail, PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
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

// Ficha del colaborador (B35): contrato laboral, firma de la Dirección, vinculación, anulación e
// inducción con su responsable. El salario exacto solo llega a quien puede verlo.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = ['hr.employee.read', 'hr.employee.manage', 'hr.file.read'];

function serve(
  record: EmployeeDetail,
  permissions: readonly PermissionCode[],
  extra: object = {},
): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    ['GET ' + PATH + '/change-requests']: () => json({ data: [] }),
    ['GET ' + PATH + '/certificates']: () => json({ data: [] }),
    ['GET ' + PATH]: () => json(record),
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

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('con el contrato firmado, Talento humano vincula con la versión que vio', async () => {
  const sent = serve(employeeDetail(), HR, {
    [`POST ${PATH}/actions/activate`]: () => noContent(),
  });
  await show();
  expect(await screen.findByText(/3\.500\.000/)).toBeInTheDocument();
  await userEvent.click(await screen.findByRole('button', { name: 'Vincular colaborador' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/activate')?.headers['If-Match']).toBe('"4"');
  });
});

it('sin permiso de salarios no muestra el valor exacto ni las acciones', async () => {
  const record = employeeDetail({ contract: { salary: null, document_available: false } });
  serve(record, ['hr.employee.read']);
  await show();
  expect((await screen.findByText('Banda salarial')).nextSibling).toHaveTextContent('Banda 2');
  expect(screen.queryByText('Salario')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Vincular colaborador' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Abrir contrato' })).not.toBeInTheDocument();
});

it('la Dirección firma por la empresa cuando le toca', async () => {
  const record = employeeDetail({ contract: { status: 'in_signature', my_turn: true } });
  const sent = serve(record, ['hr.employee.read'], {
    [`POST ${PATH}/contract/actions/sign`]: () => noContent(),
  });
  await show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Confirmar y firmar por la empresa' }),
  );
  await vi.waitFor(() => {
    expect(sentTo(sent, '/contract/actions/sign')?.body).toEqual({ accept: true });
  });
});

it('anula una vinculación en firma con su motivo', async () => {
  const record = employeeDetail({ contract: { status: 'in_signature' } });
  const sent = serve(record, HR, { [`POST ${PATH}/actions/cancel-hiring`]: () => noContent() });
  await show();
  await userEvent.click(await screen.findByRole('button', { name: 'Anular vinculación' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Motivo'), 'Desistió del cargo');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Anular vinculación' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/cancel-hiring')?.body).toEqual({
      reason: 'Desistió del cargo',
    });
  });
});

it('muestra cada tarea de inducción con su responsable', async () => {
  const record: EmployeeDetail = {
    ...employeeDetail({ status: 'active' }),
    onboarding: [
      {
        id: '01999a00-0000-7000-8000-0000000fd301',
        employee: { id: EMPLOYEE_ID, name: 'Ana Prueba' },
        kind: 'medical_exam',
        title: 'Evaluación médica ocupacional de ingreso',
        responsible: { id: '01999a00-0000-7000-8000-0000000fd302', name: 'Líder SST' },
        due_on: '2026-12-01',
        done_on: null,
        note: null,
        support_required: false,
        has_support: false,
        version: 1,
      },
    ],
  };
  serve(record, HR);
  await show('Documentos');
  expect(await screen.findByText(/Responsable: Líder SST/)).toBeInTheDocument();
  expect(screen.getByText('Pendiente · vence 01/12/2026')).toBeInTheDocument();
});

it('abre el soporte de la historia laboral y no ofrece abrir lo que no tiene archivo', async () => {
  const entry = {
    section: 'identification',
    status: 'received',
    note: null,
    rejection_reason: null,
    default_source: null,
    expires_on: null,
    editable: true,
    version: 1,
  } as const;
  const record: EmployeeDetail = {
    ...employeeDetail({ status: 'active' }),
    file: [
      { ...entry, item: 'resume', number: 3, label: 'Hoja de vida', has_support: true },
      { ...entry, item: 'id_document', number: 1, label: 'Documento', has_support: false },
    ],
  };
  const open = vi.fn();
  vi.stubGlobal('open', open);
  serve(record, HR, {
    [`POST ${PATH}/file/resume/download-link`]: () =>
      json({ url: 'http://api.test/enlace', expires_at: '2026-12-04T20:00:00.000Z' }),
  });
  await show('Documentos');
  await openRow('Hoja de vida');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Abrir soporte de Hoja de vida' }),
  );
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith('http://api.test/enlace', '_self');
  });
  await openRow('Documento');
  expect(screen.queryByRole('button', { name: 'Abrir soporte de Documento' })).toBeNull();
});
