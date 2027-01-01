import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import { json, mockApi, renderWithApi, SESSION } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { HrHome } from './hr-home';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push, replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());

const OWN_RECORD = {
  ...permissionsOf([]),
  permissions: [{ code: 'hr.employee.read', scope: 'own' }],
};

it('muestra la ficha propia sin consultar vacantes ni candidaturas', async () => {
  const id = '01999a00-0000-7000-8000-0000000fd101';
  const requests = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(OWN_RECORD),
    'GET /v1/hr/employees': () =>
      json({
        data: [
          {
            id,
            name: 'Ana Prueba',
            position: { id, name: 'Analista' },
            hire_date: '2026-11-15',
            contract_type: 'indefinite',
            work_mode: 'on_site',
            status: 'active',
            origin: 'hiring',
            user_id: id,
            candidate_id: null,
            has_photo: false,
            site: null,
            version: 1,
          },
        ],
      }),
  });
  renderWithApi(
    <Screen>
      <HrHome />
    </Screen>,
  );
  expect(await screen.findByRole('link', { name: 'Ana Prueba' })).toHaveAttribute(
    'href',
    `/app/talento-y-sst/colaboradores/${id}`,
  );
  expect(screen.queryByRole('heading', { name: 'Vacantes' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Candidaturas' })).not.toBeInTheDocument();
  expect(requests.map(({ path }) => path)).not.toContain('/v1/hr/candidates');
});

it('no lista a los colaboradores ni con permiso para ver la planta: hay que buscarlos', async () => {
  const requests = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(['hr.employee.read', 'hr.employee.list'])),
  });
  renderWithApi(
    <Screen>
      <HrHome />
    </Screen>,
  );
  expect(await screen.findByRole('heading', { name: 'Colaboradores' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Buscar' })).toBeVisible();
  expect(screen.queryByRole('list', { name: 'Fichas' })).not.toBeInTheDocument();
  expect(requests.map(({ path }) => path)).not.toContain('/v1/hr/employees');
});

it('Talento humano busca y agrega colaboradores en la misma portada', async () => {
  const id = '01999a00-0000-7000-8000-0000000fd101';
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(['hr.employee.read', 'hr.employee.manage'])),
    'GET /v1/hr/position-reviews': () => json({ data: [] }),
    'POST /v1/hr/employees/actions/search': () =>
      json({
        data: [
          { id, name: 'Ana Prueba', position: 'Analista', site: null, document_last4: '4050' },
        ],
      }),
  });
  renderWithApi(
    <Screen>
      <HrHome />
    </Screen>,
  );
  expect(await screen.findByRole('button', { name: 'Agregar colaborador' })).toBeVisible();
  await userEvent.type(screen.getByLabelText(/^Documento, o nombre y apellido/), 'Ana Prueba');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledWith(`/app/talento-y-sst/colaboradores/${id}`);
  });
});
