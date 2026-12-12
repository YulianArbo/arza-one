import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { apiError, json, mockApi, renderWithApi, SESSION } from '../../test-support/fake-api';
import { RequireSession } from '../session/session-provider';
import { ProfileContact } from './profile-contact';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/app/perfil',
}));

const PATH = '/v1/hr/me/contact';
const CONTACT = {
  personal_email: 'persona@ejemplo.test',
  personal_phone: '3000000000',
  address: 'Dirección ficticia',
  emergency_contact: null,
  relatives: [{ name: 'Familiar ficticio', relationship: 'Hermana' }],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

async function fillEmergency(): Promise<void> {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Contacto de emergencia'), 'Contacto ficticio');
  await user.type(screen.getByLabelText('Teléfono de emergencia'), '3000000001');
}

async function completeContact(group: HTMLElement): Promise<void> {
  const user = userEvent.setup();
  await user.type(within(group).getByLabelText('Nombre del familiar 2'), 'Otro familiar de prueba');
  await user.type(
    within(group).getAllByLabelText('Parentesco').at(-1) ??
      within(group).getByLabelText('Parentesco'),
    'Padre',
  );
  await user.click(
    within(group).getAllByRole('button', { name: 'Quitar familiar' })[0] ??
      within(group).getByRole('button', { name: 'Quitar familiar' }),
  );
  await fillEmergency();
}

it('valida familiares antes de enviar y vuelve a consultar tras un conflicto', async () => {
  let current = { version: 1, contact: CONTACT };
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    ['GET ' + PATH]: () => json(current),
    ['PUT ' + PATH]: () => apiError(412, 'VERSION_CONFLICT', 'El expediente cambió.'),
  });
  const user = userEvent.setup();
  renderWithApi(
    <RequireSession kind="internal">
      <ProfileContact />
    </RequireSession>,
  );
  const group = await screen.findByRole('group', { name: 'Familiares' });
  await user.click(within(group).getByRole('button', { name: 'Agregar familiar' }));
  await user.click(screen.getByRole('button', { name: 'Guardar datos de contacto' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Revise que el correo');
  expect(sent.some((call) => call.method === 'PUT')).toBe(false);
  await completeContact(group);
  await user.clear(screen.getByLabelText('Teléfono personal'));
  await user.click(screen.getByRole('button', { name: 'Guardar datos de contacto' }));
  const reload = await screen.findByRole('button', {
    name: 'Volver a consultar los datos guardados',
  });
  expect(sent.find((call) => call.method === 'PUT')?.body).toMatchObject({
    personal_phone: null,
    emergency_contact: { name: 'Contacto ficticio', phone: '3000000001' },
    relatives: [{ name: 'Otro familiar de prueba', relationship: 'Padre' }],
  });
  current = { version: 2, contact: { ...CONTACT, personal_email: 'actualizado@ejemplo.test' } };
  await user.click(reload);
  await vi.waitFor(() => {
    expect(screen.getByLabelText('Correo personal')).toHaveValue('actualizado@ejemplo.test');
  });
});
