import type { MyFileEntry } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { json, mockApi, noContent, renderWithApi, SESSION } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { RequireSession } from '../session/session-provider';
import { ProfileFile } from './profile-file';

// Mi historia laboral (B51, E3): el colaborador ve el motivo de un rechazo, sube su soporte con
// la versión que vio y abre solo el soporte que él mismo subió.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/app/perfil',
}));

const PATH = '/v1/hr/me/file';
const FILE_ID = '01999a00-0000-7000-8000-0000000fd501';
const UPLOAD = 'http://api.test/v1/files/uploads/rut';

function entry(overrides: Partial<MyFileEntry>): MyFileEntry {
  return {
    item: 'rut',
    number: 2,
    section: 'identification',
    label: 'RUT',
    status: 'pending',
    rejection_reason: null,
    version: 3,
    can_submit: true,
    own_support: false,
    ...overrides,
  };
}

const ENTRIES = [
  entry({ rejection_reason: 'El documento está vencido' }),
  entry({
    item: 'resume',
    number: 3,
    label: 'Hoja de vida',
    status: 'in_review',
    own_support: true,
  }),
  entry({
    item: 'signed_contract',
    number: 13,
    label: 'Contrato firmado',
    status: 'received',
    can_submit: false,
  }),
];

const AVAILABLE = {
  id: FILE_ID,
  file_name: 'rut.pdf',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  sha256: null,
  status: 'available',
  rejection: null,
  created_at: '2026-12-05T14:00:00.000Z',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(): void {
  renderWithApi(
    <RequireSession kind="internal">
      <ProfileFile />
    </RequireSession>,
  );
}

it('muestra el rechazo y sube el soporte con la versión que vio', async () => {
  const link = { id: FILE_ID, upload_url: UPLOAD, expires_at: '2026-12-05T15:00:00.000Z' };
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    ['GET ' + PATH]: () => json({ data: ENTRIES }),
    [`POST ${PATH}/uploads`]: () => json(link, 201),
    'PUT /v1/files/uploads/rut': () => noContent(),
    'GET /v1/files': () => json({ data: [AVAILABLE] }),
    [`POST ${PATH}/rut/supports`]: () => noContent(),
  });
  show();
  expect(await screen.findByText('Rechazado: El documento está vencido')).toBeInTheDocument();
  // Lo ya recibido solo informa: su fila no se abre.
  expect(screen.getByText('Contrato firmado')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Contrato firmado/u })).not.toBeInTheDocument();
  await openRow('RUT');
  await userEvent.click(screen.getByRole('button', { name: 'Subir soporte de RUT' }));
  const dialog = await screen.findByRole('dialog');
  const pdf = new File(['x'], 'rut.pdf', { type: 'application/pdf' });
  await userEvent.upload(within(dialog).getByLabelText('Soporte (PDF o imagen)'), pdf);
  expect(await within(dialog).findByText('Disponible', {}, { timeout: 4000 })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar soporte' }));
  await vi.waitFor(() => {
    const request = sent.find(
      ({ method, path }) => method === 'POST' && path.endsWith('/supports'),
    );
    expect(request?.body).toEqual({ file_id: FILE_ID });
    expect(request?.headers['If-Match']).toBe('"3"');
  });
});

it('abre solo el soporte que la persona subió', async () => {
  const open = vi.fn();
  vi.stubGlobal('open', open);
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    ['GET ' + PATH]: () => json({ data: ENTRIES }),
    [`POST ${PATH}/resume/download-link`]: () =>
      json({ url: 'http://api.test/enlace', expires_at: '2026-12-05T20:00:00.000Z' }),
  });
  show();
  await openRow('RUT');
  expect(screen.queryByRole('button', { name: 'Abrir mi soporte de RUT' })).toBeNull();
  await openRow('Hoja de vida');
  await userEvent.click(screen.getByRole('button', { name: 'Abrir mi soporte de Hoja de vida' }));
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith('http://api.test/enlace', '_self');
  });
  expect(screen.queryByRole('button', { name: /Contrato firmado/u })).toBeNull();
});
