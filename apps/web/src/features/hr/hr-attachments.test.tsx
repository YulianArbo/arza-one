import type { PermissionCode } from '@arza/contracts';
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
import { permissionsOf } from '../../test-support/party-fixtures';
import { AbsencesAdmin } from './hr-admin-absences';
import { DevelopmentAdmin } from './hr-admin-development';
import { B36_ID, LEAVE, OVERTIME, REVIEW, TRAINING } from './hr-b36-fixtures';
import { ATTACHMENT_BUSY } from './hr-attachment';

// Soportes adjuntos en la misma pantalla (B51, E3): el archivo se sube, pasa por el antivirus y
// solo cuando queda disponible viaja con la ausencia o con la asistencia a una formación.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'hr.leave.approve',
  'hr.performance.manage',
  'hr.training.manage',
  'doc.document.create',
];

const FILE_ID = '01999a00-0000-7000-8000-0000000fd601';
const UPLOAD = 'http://api.test/v1/files/uploads/soporte';
const LINK = { id: FILE_ID, upload_url: UPLOAD, expires_at: '2026-12-06T15:00:00.000Z' };

function stored(status: string) {
  return {
    id: FILE_ID,
    file_name: 'soporte.pdf',
    mime_type: 'application/pdf',
    size_bytes: 2048,
    sha256: null,
    status,
    rejection: null,
    created_at: '2026-12-06T14:00:00.000Z',
  };
}

const EMPLOYEE = {
  id: B36_ID(1),
  name: 'Ana Prueba',
  position: { id: B36_ID(3), name: 'Analista' },
  hire_date: '2025-11-19',
  contract_type: 'indefinite',
  work_mode: 'on_site',
  status: 'active',
  origin: 'hiring',
  user_id: B36_ID(1),
  candidate_id: null,
  has_photo: false,
  site: null,
  version: 2,
};

function serve(fileStatus: string, routes: object): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(HR)),
    'GET /v1/hr/employees': () => json({ data: [EMPLOYEE] }),
    'POST /v1/files': () => json(LINK, 201),
    'PUT /v1/files/uploads/soporte': () => noContent(),
    'GET /v1/files': () => json({ data: [stored(fileStatus)] }),
    ...routes,
  });
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

async function openDialog(name: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
}

const PDF = new File(['x'], 'soporte.pdf', { type: 'application/pdf' });

const ABSENCE_ROUTES = {
  'GET /v1/hr/leave-types': () =>
    json({ data: [{ code: 'INCAPACIDAD', label: 'Incapacidad', hr_only: true }] }),
  'GET /v1/hr/leave-requests': () => json({ data: [LEAVE] }),
  'GET /v1/hr/overtime': () => json({ data: [OVERTIME] }),
  'POST /v1/hr/leave-requests': () => json({ id: B36_ID(60) }, 201),
};

async function fillAbsence(): Promise<HTMLElement> {
  renderWithApi(
    <Screen>
      <AbsencesAdmin />
    </Screen>,
  );
  const dialog = await openDialog('Registrar ausencia');
  await userEvent.selectOptions(await within(dialog).findByLabelText('Colaborador'), B36_ID(1));
  await userEvent.selectOptions(await within(dialog).findByLabelText('Tipo'), 'INCAPACIDAD');
  await userEvent.upload(within(dialog).getByLabelText('Soporte (opcional): PDF o imagen'), PDF);
  return dialog;
}

it('registra la ausencia con el soporte que se subió en la misma pantalla', async () => {
  const sent = serve('available', ABSENCE_ROUTES);
  const dialog = await fillAbsence();
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/v1/hr/leave-requests')?.body).toMatchObject({
      employee_id: B36_ID(1),
      support_file_id: FILE_ID,
    });
  });
});

it('pide esperar mientras el antivirus revisa el soporte', async () => {
  const sent = serve('scanning', ABSENCE_ROUTES);
  const dialog = await fillAbsence();
  expect(await within(dialog).findByText('En análisis', {}, { timeout: 4000 })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar' }));
  expect(await within(dialog).findByText((text) => text.endsWith(ATTACHMENT_BUSY))).toBeVisible();
  expect(sentTo(sent, '/v1/hr/leave-requests')).toBeUndefined();
});

it('guarda la asistencia con la lista firmada adjunta', async () => {
  const sent = serve('available', {
    'GET /v1/hr/trainings': () => json({ data: [TRAINING] }),
    'GET /v1/hr/performance-reviews': () => json({ data: [REVIEW] }),
    [`POST /v1/hr/trainings/${TRAINING.id}/actions/attendance`]: () => noContent(),
  });
  renderWithApi(
    <Screen>
      <DevelopmentAdmin />
    </Screen>,
  );
  const dialog = await openDialog('Registrar asistencia');
  await userEvent.selectOptions(within(dialog).getByLabelText('Ana Prueba: ¿asistió?'), 'no');
  await userEvent.upload(
    within(dialog).getByLabelText('Lista de asistencia firmada (opcional): PDF o imagen'),
    PDF,
  );
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar asistencia' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/attendance')?.body).toEqual({
      evidence_file_id: FILE_ID,
      attendance: [{ employee_id: B36_ID(1), attended: false, evaluation: null }],
    });
  });
});
