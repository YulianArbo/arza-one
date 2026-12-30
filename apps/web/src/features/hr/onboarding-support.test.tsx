import type { EmployeeDetail, OnboardingTask, PermissionCode } from '@arza/contracts';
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
import { MyTasks } from './my-space-records';

// Soporte de las tareas de inducción (B51, E7.2, decisión 61): obligatorio en la inducción
// institucional y en la de SST, revisado por el antivirus antes de viajar con la tarea.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const ID = (n: number) => `01999a00-0000-7000-8000-0000000e72${String(n).padStart(2, '0')}`;
const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'doc.document.create',
];
const FILE_ID = ID(1);
const UPLOAD = 'http://api.test/v1/files/uploads/induccion';
const PDF = new File(['x'], 'asistencia.pdf', { type: 'application/pdf' });
const REQUIRED = 'Soporte de la inducción (obligatorio): PDF o imagen';

const STORED = {
  id: FILE_ID,
  file_name: 'asistencia.pdf',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  sha256: null,
  status: 'available',
  rejection: null,
  created_at: '2026-12-10T14:00:00.000Z',
};

function task(overrides: Partial<OnboardingTask> = {}): OnboardingTask {
  return {
    id: ID(2),
    employee: { id: EMPLOYEE_ID, name: 'Ana Prueba' },
    kind: 'sst_induction',
    title: 'Inducción en seguridad y salud en el trabajo',
    responsible: null,
    due_on: '2026-12-15',
    done_on: null,
    note: null,
    support_required: true,
    has_support: false,
    version: 1,
    ...overrides,
  };
}

function detail(tasks: readonly OnboardingTask[]): EmployeeDetail {
  return { ...employeeDetail({ status: 'active' }), onboarding: [...tasks] };
}

const LINK = { id: FILE_ID, upload_url: UPLOAD, expires_at: '2026-12-10T15:00:00.000Z' };

function serve(routes: object, permissions: readonly PermissionCode[] = HR): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    'POST /v1/files': () => json(LINK, 201),
    'POST /v1/hr/me/file/uploads': () => json(LINK, 201),
    'PUT /v1/files/uploads/induccion': () => noContent(),
    'GET /v1/files': () => json({ data: [STORED] }),
    ...routes,
  });
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

it('Talento Humano completa la inducción de SST con el soporte revisado', async () => {
  const sent = serve({
    [`GET ${PATH}`]: () => json(detail([task()])),
    [`POST ${PATH}/onboarding/${ID(2)}/actions/complete`]: () => noContent(),
  });
  renderWithApi(
    <Screen>
      <EmployeePanel id={EMPLOYEE_ID} />
    </Screen>,
  );
  await openRecordTab('Documentos');
  expect(await screen.findByText(/Se completa con soporte/)).toBeInTheDocument();
  await openRow('Inducción en seguridad y salud en el trabajo');
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Completar Inducción en seguridad y salud en el trabajo',
    }),
  );
  const dialog = await screen.findByRole('dialog');
  await userEvent.upload(within(dialog).getByLabelText(REQUIRED), PDF);
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Completar tarea' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/complete')?.body).toMatchObject({ support_file_id: FILE_ID });
  });
});

it('abre el soporte de una inducción ya hecha', async () => {
  const done = task({ done_on: '2026-12-09', has_support: true, version: 2 });
  const sent = serve({
    [`GET ${PATH}`]: () => json(detail([done])),
    [`POST ${PATH}/onboarding/${ID(2)}/support/download-link`]: () =>
      json({ url: 'http://files.test/asistencia.pdf', expires_at: '2026-12-10T15:00:00.000Z' }),
  });
  vi.stubGlobal('open', vi.fn());
  renderWithApi(
    <Screen>
      <EmployeePanel id={EMPLOYEE_ID} />
    </Screen>,
  );
  await openRecordTab('Documentos');
  await openRow('Inducción en seguridad y salud en el trabajo');
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Abrir soporte de Inducción en seguridad y salud en el trabajo',
    }),
  );
  await vi.waitFor(() => {
    expect(sentTo(sent, '/support/download-link')).toBeDefined();
  });
  expect(screen.getByText(/Realizada el 09\/12\/2026/)).toBeInTheDocument();
});

it('en Mis tareas la inducción de SST se marca hecha con su soporte', async () => {
  const sent = serve(
    {
      'GET /v1/hr/me/tasks': () =>
        json({
          data: [
            {
              id: ID(3),
              kind: 'onboarding',
              item: null,
              title: 'Inducción en seguridad y salud en el trabajo',
              employee: { id: ID(4), name: 'Luis Nuevo' },
              due_on: '2026-12-15',
              support_required: true,
              version: 1,
            },
          ],
        }),
      [`POST /v1/hr/me/tasks/onboarding/${ID(3)}/actions/complete`]: () => noContent(),
    },
    ['hr.employee.read'],
  );
  renderWithApi(
    <Screen>
      <MyTasks />
    </Screen>,
  );
  await openRow('Luis Nuevo');
  await userEvent.click(await screen.findByRole('button', { name: 'Marcar hecha' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.upload(within(dialog).getByLabelText(REQUIRED), PDF);
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/complete')?.body).toMatchObject({ support_file_id: FILE_ID });
  });
  expect(sentTo(sent, '/v1/hr/me/file/uploads')).toBeDefined();
});
