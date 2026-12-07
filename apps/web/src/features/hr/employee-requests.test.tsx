import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { json, mockApi, noContent, renderWithApi, SESSION } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { RequireSession } from '../session/session-provider';
import { EmployeeCertificates } from './employee-certificates';
import { EmployeeChanges } from './employee-changes';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/app/perfil',
}));

const EMPLOYEE = '01999a00-0000-7000-8000-0000000aa001';
const ITEM = '01999a00-0000-7000-8000-0000000aa010';
const CREATED = '2026-11-28T23:00:00.000Z';
const CERT = {
  id: ITEM,
  created_at: CREATED,
  version: 1,
  include_salary: true,
  origin: 'request',
  addressee: null,
  past: false,
  delivery: 'account',
  mailed_at: null,
};
const CERTIFICATE_STATES = [
  { ...CERT, code: 'CER-2026-0001', status: 'issued', pdf_status: 'ready' },
  { ...CERT, id: EMPLOYEE, code: 'CER-2026-0002', status: 'issued', pdf_status: 'failed' },
  {
    ...CERT,
    id: '01999a00-0000-7000-8000-0000000aa011',
    code: 'CER-2026-0003',
    status: 'issued',
    pdf_status: 'pending',
  },
  {
    ...CERT,
    id: '01999a00-0000-7000-8000-0000000aa012',
    code: null,
    status: 'rejected',
    pdf_status: null,
  },
];
const SESSION_ROUTE = { 'GET /v1/auth/session': () => json(SESSION) };

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('permite radicar certificado solo después de escoger si incluye salario', async () => {
  const user = userEvent.setup();
  const path = '/v1/hr/me/certificates';
  const sent = mockApi({
    ...SESSION_ROUTE,
    ['GET ' + path]: () => json({ data: [] }),
    ['POST ' + path]: () => json({ id: ITEM }, 201),
  });
  renderWithApi(
    <RequireSession kind="internal">
      <EmployeeCertificates />
    </RequireSession>,
  );
  await user.click(await screen.findByRole('button', { name: 'Solicitar certificado' }));
  const submit = screen.getByRole('button', { name: 'Radicar solicitud' });
  await user.click(submit);
  expect(sent.some((call) => call.method === 'POST')).toBe(false);
  await user.selectOptions(screen.getByLabelText('Tipo de certificado'), 'without');
  await user.click(submit);
  await vi.waitFor(() => {
    expect(sent.find((call) => call.method === 'POST')?.body).toEqual({ include_salary: false });
  });
});

it('distingue estado y entrega el PDF al colaborador desde su perfil', async () => {
  const user = userEvent.setup();
  const path = '/v1/hr/me/certificates';
  const url = 'https://docs.ejemplo.test/download';
  const open = vi.spyOn(window, 'open').mockImplementation(() => null);
  mockApi({
    ...SESSION_ROUTE,
    ['GET ' + path]: () => json({ data: CERTIFICATE_STATES }),
    ['POST ' + path + '/' + ITEM + '/download-link']: () => json({ url, expires_at: CREATED }),
  });
  renderWithApi(
    <RequireSession kind="internal">
      <EmployeeCertificates />
    </RequireSession>,
  );
  expect(await screen.findByText(/Error al generar el PDF/u)).toBeVisible();
  expect(screen.getByText(/Generando PDF/u)).toBeVisible();
  expect(screen.getByText(/Rechazado/u)).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: 'Descargar certificado laboral CER-2026-0001 en PDF' }),
  );
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledWith(url, '_self');
  });
});

it('ofrece rechazar pero restringe el certificado con salario si falta el permiso', async () => {
  const user = userEvent.setup();
  const path = '/v1/hr/employees/' + EMPLOYEE + '/certificates';
  const sent = mockApi({
    ...SESSION_ROUTE,
    'GET /v1/me/permissions': () => json({ roles: [], permissions: [] }),
    ['GET ' + path]: () =>
      json({ data: [{ ...CERT, status: 'requested', pdf_status: null, code: null }] }),
    ['POST ' + path + '/' + ITEM + '/actions/decide']: noContent,
  });
  renderWithApi(
    <RequireSession kind="internal">
      <EmployeeCertificates employeeId={EMPLOYEE} />
    </RequireSession>,
  );
  await user.click(await screen.findByRole('button', { name: 'Revisar certificado' }));
  expect(screen.queryByRole('option', { name: 'Expedir certificado' })).toBeNull();
  await user.selectOptions(screen.getByLabelText('Decisión'), 'reject');
  await user.click(screen.getByRole('button', { name: 'Guardar decisión' }));
  await vi.waitFor(() => {
    expect(sent.find((call) => call.method === 'POST')?.headers['If-Match']).toBe('"1"');
  });
});

const STAFF_CERTIFICATES = '/v1/hr/employees/' + EMPLOYEE + '/certificates';

function renderStaffCertificates(retired: boolean): void {
  renderWithApi(
    <RequireSession kind="internal">
      <EmployeeCertificates employeeId={EMPLOYEE} retired={retired} />
    </RequireSession>,
  );
}

it('expide para una persona retirada con salario y destinatario solo con permiso', async () => {
  const user = userEvent.setup();
  const sent = mockApi({
    ...SESSION_ROUTE,
    'GET /v1/me/permissions': () => json(permissionsOf(['hr.salary.read'])),
    ['GET ' + STAFF_CERTIFICATES]: () => json({ data: [] }),
    ['POST ' + STAFF_CERTIFICATES]: () => json({ id: ITEM }, 201),
  });
  renderStaffCertificates(true);
  await user.click(await screen.findByRole('button', { name: 'Expedir certificado' }));
  expect(screen.getByText(/enlace que vale 30 días/u)).toBeVisible();
  await screen.findByRole('option', { name: 'Con salario' });
  await user.selectOptions(screen.getByLabelText('Tipo de certificado'), 'with');
  await user.type(screen.getByLabelText(/Dirigido a/u), 'Entidad de prueba');
  await user.click(screen.getByRole('button', { name: 'Expedir' }));
  await vi.waitFor(() => {
    expect(sent.find((call) => call.method === 'POST')?.body).toEqual({
      include_salary: true,
      addressee: 'Entidad de prueba',
    });
  });
});

it('oculta descarga y expedición con salario si falta el permiso', async () => {
  const user = userEvent.setup();
  const restricted = { ...CERTIFICATE_STATES[0], code: 'CER-2026-0100' };
  const permitted = {
    ...CERTIFICATE_STATES[0],
    id: EMPLOYEE,
    code: 'CER-2026-0101',
    include_salary: false,
  };
  mockApi({
    ...SESSION_ROUTE,
    'GET /v1/me/permissions': () => json(permissionsOf([])),
    ['GET ' + STAFF_CERTIFICATES]: () => json({ data: [restricted, permitted] }),
  });
  renderStaffCertificates(false);
  const download = (code: string) => ({
    name: 'Descargar certificado laboral ' + code + ' en PDF',
  });
  expect(await screen.findByRole('button', download(permitted.code))).toBeVisible();
  expect(screen.queryByRole('button', download(restricted.code))).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Expedir certificado' }));
  expect(screen.queryByRole('option', { name: 'Con salario' })).toBeNull();
  expect(screen.getByRole('option', { name: 'Sin salario' })).toBeVisible();
});

it('exige el tipo al expedir y admite un destinatario vacío', async () => {
  const user = userEvent.setup();
  const sent = mockApi({
    ...SESSION_ROUTE,
    'GET /v1/me/permissions': () => json(permissionsOf([])),
    ['GET ' + STAFF_CERTIFICATES]: () => json({ data: [] }),
    ['POST ' + STAFF_CERTIFICATES]: () => json({ id: ITEM }, 201),
  });
  renderStaffCertificates(false);
  await user.click(await screen.findByRole('button', { name: 'Expedir certificado' }));
  const submit = screen.getByRole('button', { name: 'Expedir' });
  await user.click(submit);
  expect(await screen.findByText('Escoja el tipo de certificado.')).toBeVisible();
  expect(sent.some((call) => call.method === 'POST')).toBe(false);
  await user.selectOptions(screen.getByLabelText('Tipo de certificado'), 'without');
  await user.click(submit);
  await vi.waitFor(() => {
    expect(sent.find((call) => call.method === 'POST')?.body).toEqual({
      include_salary: false,
      addressee: null,
    });
  });
});

it.each([
  ['account', null, /no tiene correo personal/u],
  ['email', null, /Se enviará al correo personal/u],
  ['email', CREATED, /Enviado al correo personal el/u],
] as const)(
  'muestra cómo entregar un certificado retirado (%s, %s)',
  async (delivery, mailed, text) => {
    const item = {
      ...CERTIFICATE_STATES[0],
      origin: 'offboarding',
      past: true,
      addressee: 'Entidad de prueba',
      delivery,
      mailed_at: mailed,
    };
    mockApi({
      ...SESSION_ROUTE,
      'GET /v1/me/permissions': () => json(permissionsOf(['hr.salary.read'])),
      ['GET ' + STAFF_CERTIFICATES]: () => json({ data: [item] }),
    });
    renderStaffCertificates(true);
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByText(/Texto en pasado/u)).toBeVisible();
    expect(screen.getByText(/Retiro.*Dirigido a Entidad de prueba/u)).toBeVisible();
    expect(
      await screen.findByRole('button', {
        name: 'Descargar certificado laboral CER-2026-0001 en PDF',
      }),
    ).toBeVisible();
  },
);

it('mantiene la respuesta y radica un cambio sin modificar el expediente', async () => {
  const user = userEvent.setup();
  const path = '/v1/hr/me/change-requests';
  const sent = mockApi({
    ...SESSION_ROUTE,
    ['GET ' + path]: () =>
      json({
        data: [
          {
            id: ITEM,
            field: 'position',
            status: 'resolved',
            reason: 'Texto ficticio',
            response: 'Cargo confirmado',
            created_at: CREATED,
            version: 2,
          },
        ],
      }),
    ['POST ' + path]: () => json({ id: EMPLOYEE }, 201),
  });
  renderWithApi(
    <RequireSession kind="internal">
      <EmployeeChanges />
    </RequireSession>,
  );
  expect(await screen.findByText(/Cargo confirmado/u)).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Solicitar un cambio protegido' }));
  await user.selectOptions(screen.getByLabelText('Dato que desea actualizar'), 'salary');
  await user.type(
    screen.getByLabelText('Motivo de la solicitud'),
    'Verificar el salario registrado.',
  );
  await user.click(screen.getByRole('button', { name: 'Radicar solicitud' }));
  await vi.waitFor(() => {
    expect(sent.find((call) => call.method === 'POST')?.body).toMatchObject({ field: 'salary' });
  });
});
