import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  json,
  mockApi,
  renderWithApi,
  SESSION,
  type SentRequest,
} from '../../test-support/fake-api';
import { EmployeePicker } from './employee-picker';

// Elegir a un colaborador en un formulario (B52): se busca a la persona; nunca se lista la planta.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());

const FIRST = '01999a00-0000-7000-8000-0000000fd701';
const SECOND = '01999a00-0000-7000-8000-0000000fd702';
const found = (id: string, name: string, last4: string | null) => ({
  id,
  name,
  position: 'Analista',
  site: null,
  document_last4: last4,
});

function show(search: () => Response, error: string | null = null): SentRequest[] {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'POST /v1/hr/employees/actions/search': search,
  });
  renderWithApi(
    <Screen>
      <EmployeePicker field={{ key: 'employee_id', label: 'Colaborador' }} error={error} />
    </Screen>,
  );
  return sent;
}

const type = async (text: string) =>
  userEvent.type(await screen.findByLabelText('Colaborador'), text);
const searches = (sent: readonly SentRequest[]) => sent.filter(({ method }) => method === 'POST');

it('con varias coincidencias se elige una y se puede cambiar', async () => {
  const data = [found(FIRST, 'Ana Prueba', '0001'), found(SECOND, 'Ana Prueba Dos', null)];
  const sent = show(() => json({ data }));
  await type('Ana Prueba{Enter}');
  expect(await screen.findByText('Analista · documento terminado en 0001')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: /Ana Prueba Dos/u }));
  expect(document.querySelector('input[name="employee_id"]')).toHaveValue(SECOND);
  expect(searches(sent)[0]?.body).toEqual({ query: 'Ana Prueba', active_only: true });
  await userEvent.click(screen.getByRole('button', { name: 'Cambiar colaborador' }));
  expect(screen.getByLabelText('Colaborador')).toBeVisible();
});

it('un dato muy corto no se busca y uno sin resultados lo dice', async () => {
  const sent = show(() => json({ data: [] }));
  await type('Ana');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  expect(screen.getByLabelText('Colaborador')).toBeInvalid();
  expect(searches(sent)).toHaveLength(0);
  await type(' Ficticia{Enter}');
  expect(await screen.findByRole('status')).toHaveTextContent(/No encontramos/u);
});

it('si el formulario lo exige, pide buscarlo; si la búsqueda falla, lo muestra', async () => {
  show(() => json({}, 500), 'Obligatorio');
  expect(await screen.findByText('Busque y elija al colaborador.')).toBeVisible();
  await type('Ana Prueba{Enter}');
  expect(await screen.findByRole('alert')).toBeVisible();
});
