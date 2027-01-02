import type { EmployeeDetail, FileEntry, FileSupport, PermissionCode } from '@arza/contracts';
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

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/talento-y-sst/colaboradores/${EMPLOYEE_ID}`,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const PATH = `/v1/hr/employees/${EMPLOYEE_ID}`;
const HR: readonly PermissionCode[] = ['hr.employee.read', 'hr.employee.manage', 'hr.file.read'];
const ID = (n: number) => `01999a00-0000-7000-8000-0000000fd4${String(n).padStart(2, '0')}`;
const RUT = 'RUT actualizado, cuando el cargo o la vinculación lo requiera';
const RESUME = 'Hoja de vida y soportes de formación académica';
const PDF = {
  id: ID(1),
  file_name: 'rut.pdf',
  mime_type: 'application/pdf',
  size_bytes: 1000,
  sha256: null,
  status: 'available',
  rejection: null,
  created_at: '2026-12-05T15:00:00.000Z',
};

function fileEntry(item: 'rut' | 'resume', overrides: Partial<FileEntry>): FileEntry {
  return {
    item,
    number: item === 'rut' ? 2 : 3,
    section: 'identification',
    label: item === 'rut' ? RUT : RESUME,
    status: 'pending',
    has_support: false,
    note: null,
    rejection_reason: null,
    default_source: null,
    expires_on: null,
    editable: true,
    version: 1,
    ...overrides,
  };
}

function withFile(): EmployeeDetail {
  return {
    ...employeeDetail({ status: 'active' }),
    file: [fileEntry('rut', { version: 2 })],
  };
}

function serve(routes: object): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(HR)),
    'GET /v1/files': () => json({ data: [PDF] }),
    ...routes,
  });
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

async function show(tab = 'Documentos'): Promise<void> {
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

const VERIFIER = { id: ID(4), name: 'Líder de Talento' };

function verifiedRecord(): EmployeeDetail {
  return {
    ...withFile(),
    file: [
      fileEntry('rut', {
        status: 'not_applicable',
        default_source: 'position',
        note: 'No factura',
      }),
      fileEntry('resume', {
        status: 'received',
        has_support: true,
        note: 'Documento validado',
        version: 3,
      }),
      {
        ...fileEntry('rut', {}),
        item: 'MATRICULA',
        number: null,
        section: 'position',
        label: 'Matrícula profesional',
        rejection_reason: 'Soporte ilegible',
      },
    ],
    file_result: {
      total: 3,
      received: 1,
      missing: 1,
      not_applicable: 1,
      conforming: false,
      verified_by: VERIFIER,
      verified_on: '2026-12-05',
    },
  };
}

const UPLOADED_AT = '2026-12-05T15:00:00.000Z';
const VERSIONS: FileSupport[] = [
  {
    id: ID(5),
    file_name: 'hoja-vigente.pdf',
    source: 'hr',
    state: 'received',
    uploaded_by: VERIFIER,
    uploaded_at: UPLOADED_AT,
    decided_by: null,
    decided_at: null,
    reason: null,
  },
  {
    id: ID(6),
    file_name: 'hoja-anterior.pdf',
    source: 'migration',
    state: 'withdrawn',
    uploaded_by: null,
    uploaded_at: UPLOADED_AT,
    decided_by: VERIFIER,
    decided_at: UPLOADED_AT,
    reason: 'Se corrigió la versión',
  },
];

it('muestra quién verificó el expediente y conserva las versiones retiradas', async () => {
  const open = vi.fn();
  vi.stubGlobal('open', open);
  serve({
    ['GET ' + PATH]: () => json(verifiedRecord()),
    [`GET ${PATH}/file/resume/supports`]: () => json({ data: VERSIONS }),
    [`GET ${PATH}/file/rut/supports`]: () => json({ data: [] }),
    [`POST ${PATH}/file/supports/${ID(6)}/download-link`]: () =>
      json({ url: 'http://api.test/historico', expires_at: '2026-12-05T16:00:00.000Z' }),
  });
  await show();

  expect(await screen.findByText(/Última verificación: Líder de Talento/)).toBeInTheDocument();
  await openRow(RUT);
  expect(screen.getByText('Definido en el cargo: No factura')).toBeInTheDocument();
  await openRow('Matrícula profesional');
  expect(screen.getByText('Rechazado: Soporte ilegible')).toBeInTheDocument();
  // Una sola fila abierta a la vez en toda la historia laboral, aunque sean varias listas.
  expect(screen.queryByText('Definido en el cargo: No factura')).toBeNull();
  await openRow(RESUME);
  expect(screen.getByText('Observación: Documento validado')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: `Retirar el soporte de ${RESUME}` })).toBeNull();
  await userEvent.click(
    screen.getByRole('button', { name: `Historial de versiones de ${RESUME}` }),
  );
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByText('Motivo: Se corrigió la versión')).toBeInTheDocument();
  expect(within(dialog).getByText(/Decidió Líder de Talento/)).toBeInTheDocument();
  expect(within(dialog).getByText(/Subido por Registrado antes del historial/)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Abrir: hoja-anterior.pdf' }));
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith('http://api.test/historico', '_self');
  });
  await userEvent.keyboard('{Escape}');
  await openRow(RUT);
  await userEvent.click(screen.getByRole('button', { name: `Historial de versiones de ${RUT}` }));
  expect(await screen.findByText('Este ítem todavía no tiene soportes.')).toBeInTheDocument();
});

it('exige un archivo disponible y adjunta el soporte con su observación', async () => {
  const uploaded = 'http://api.test/v1/files/uploads/expediente';
  const sent = serve({
    ['GET ' + PATH]: () => json(withFile()),
    'POST /v1/files': () =>
      json({ id: PDF.id, upload_url: uploaded, expires_at: '2026-12-05T16:00:00.000Z' }, 201),
    'PUT /v1/files/uploads/expediente': () => noContent(),
    [`POST ${PATH}/file/rut/supports`]: () => noContent(),
  });
  await show();
  await openRow(RUT);
  await userEvent.click(
    await screen.findByRole('button', { name: `Adjuntar el soporte de ${RUT}` }),
  );
  const dialog = await screen.findByRole('dialog');
  const form = within(dialog);
  await userEvent.click(form.getByRole('button', { name: 'Adjuntar soporte' }));
  expect(await form.findByText(/Adjunte el soporte y espere/)).toBeInTheDocument();
  expect(sentTo(sent, '/rut/supports')).toBeUndefined();
  await userEvent.upload(
    form.getByLabelText('Soporte (PDF o imagen)'),
    new File(['demo'], 'rut.pdf', { type: 'application/pdf' }),
  );
  expect(await form.findByText('Disponible')).toBeInTheDocument();
  await userEvent.type(form.getByLabelText('Observación (opcional)'), '  Soporte actualizado  ');
  await userEvent.type(form.getByLabelText('Fecha de vencimiento (opcional)'), '2027-06-30');
  await userEvent.click(form.getByRole('button', { name: 'Adjuntar soporte' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/rut/supports')?.body).toEqual({
      file_id: PDF.id,
      note: 'Soporte actualizado',
      expires_on: '2027-06-30',
    });
  });
  expect(sentTo(sent, '/rut/supports')?.headers['If-Match']).toBe('"2"');
});

it('permite retirar un soporte vigente solo mediante su acción versionada', async () => {
  const record = {
    ...withFile(),
    file: [fileEntry('resume', { status: 'received', has_support: true, version: 4 })],
  };
  const sent = serve({
    'GET /v1/me/permissions': () => json(permissionsOf([...HR, 'hr.file.withdraw'])),
    ['GET ' + PATH]: () => json(record),
    [`POST ${PATH}/file/resume/actions/withdraw`]: () => noContent(),
  });
  await show();
  await openRow(RESUME);
  expect(
    await screen.findByRole('button', { name: `Reemplazar el soporte de ${RESUME}` }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: `Retirar el soporte de ${RESUME}` }));
  const form = within(await screen.findByRole('dialog'));
  await userEvent.type(form.getByLabelText('Motivo del retiro'), 'Documento del período anterior');
  await userEvent.click(form.getByRole('button', { name: 'Retirar soporte' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/withdraw')?.body).toEqual({
      reason: 'Documento del período anterior',
    });
  });
  expect(sentTo(sent, '/actions/withdraw')?.headers['If-Match']).toBe('"4"');
});
