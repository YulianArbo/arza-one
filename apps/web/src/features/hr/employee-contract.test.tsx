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
import { openRecordTab } from '../../test-support/hr-fixtures';
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeePanel } from './employee-panel';
import { EMPLOYEE_ID, employeeDetail } from './hr-fixtures';

// Contrato laboral en la ficha (B51, E4): el certificado de evidencias de la firma, lo que falta en
// la historia laboral antes de la firma de la Dirección y el PDF de un contrato registrado.

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = [
  'hr.employee.read',
  'hr.employee.manage',
  'hr.file.read',
  'doc.document.create',
];
const LINK = { url: 'https://archivos.test/certificado', expires_at: '2026-12-06T15:00:00.000Z' };
const FILE_ID = '01999a00-0000-7000-8000-0000000fd701';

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

const open = vi.fn();

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('open', open);
});

afterEach(() => {
  vi.unstubAllGlobals();
  open.mockReset();
});

it('abre el certificado de evidencias de la firma', async () => {
  const sent = serve(employeeDetail({ contract: { evidence_available: true } }), HR, {
    [`POST ${PATH}/contract/evidence-link`]: () => json(LINK),
  });
  await show();
  await userEvent.click(
    await screen.findByRole('button', { name: /^Ver certificado de evidencias/u }),
  );
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith(LINK.url, '_self');
  });
  expect(sentTo(sent, '/contract/evidence-link')).toBeDefined();
});

it('sin certificado no ofrece el botón', async () => {
  serve(employeeDetail(), HR);
  await show();
  expect(await screen.findByRole('button', { name: /^Abrir contrato/u })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Ver certificado de evidencias/u })).toBeNull();
});

it('la Dirección ve lo que falta en la historia laboral y todavía no puede firmar', async () => {
  const record = employeeDetail({
    contract: {
      status: 'in_signature',
      my_turn: true,
      pending_before_signing: ['1. Cédula de ciudadanía o documento de identidad vigente'],
    },
  });
  serve(record, ['hr.employee.read', 'hr.file.read']);
  await show();
  const intro = await screen.findByText(/Talento Humano debe completar/u);
  const notice = intro.closest('[role="status"]');
  if (!(notice instanceof HTMLElement)) throw new Error('Falta el aviso');
  expect(within(notice).getByText(/1\. Cédula de ciudadanía/u)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirmar y firmar por la empresa' })).toBeNull();
});

/** Subida del PDF y respuesta del antivirus: el archivo queda disponible. */
const UPLOAD_ROUTES = {
  'POST /v1/files': () =>
    json(
      {
        id: FILE_ID,
        upload_url: 'http://api.test/v1/files/uploads/contrato',
        expires_at: LINK.expires_at,
      },
      201,
    ),
  'PUT /v1/files/uploads/contrato': () => noContent(),
  'GET /v1/files': () =>
    json({
      data: [
        {
          id: FILE_ID,
          file_name: 'contrato.pdf',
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

it('Talento Humano adjunta el PDF de un contrato registrado con la versión que vio', async () => {
  const record = employeeDetail({
    status: 'active',
    contract: { status: 'registered', document_available: false, envelope_code: null },
  });
  const sent = serve(record, HR, {
    ...UPLOAD_ROUTES,
    [`PUT ${PATH}/contract/document`]: () => noContent(),
  });
  await show();
  await userEvent.click(await screen.findByRole('button', { name: 'Adjuntar contrato en PDF' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.upload(
    within(dialog).getByLabelText('Contrato firmado en PDF'),
    new File(['x'], 'contrato.pdf', { type: 'application/pdf' }),
  );
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Adjuntar' }));
  await vi.waitFor(() => {
    const request = sentTo(sent, '/contract/document');
    expect(request?.body).toEqual({ file_id: FILE_ID });
    expect(request?.headers['If-Match']).toBe('"2"');
  });
});
