import type { EmployeeDetail } from '@arza/contracts';
import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { json, mockApi, renderWithApi, SESSION } from '../../test-support/fake-api';
import { RequireSession } from '../session/session-provider';
import { EmployeePhoto } from './employee-photo';
import { employeeDetail } from './hr-fixtures';

// Foto de la ficha (B51, E3): Talento Humano la elige o la quita; quien solo consulta ve la foto o
// las iniciales, sin botones.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/app/talento-y-sst',
}));

function show(employee: EmployeeDetail['employee'], editable: boolean): void {
  mockApi({ 'GET /v1/auth/session': () => json(SESSION) });
  renderWithApi(
    <RequireSession kind="internal">
      <EmployeePhoto employee={employee} editable={editable} />
    </RequireSession>,
  );
}

it('Talento Humano puede elegir la foto cuando no hay una', async () => {
  show(employeeDetail({ status: 'active' }).employee, true);
  expect(await screen.findByRole('button', { name: 'Elegir foto' })).toBeInTheDocument();
  expect(screen.getByText(/se muestran las iniciales/u)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Quitar' })).toBeNull();
});

it('quien solo consulta no ve los botones', async () => {
  show(employeeDetail({ status: 'active' }).employee, false);
  expect(await screen.findByRole('heading', { name: 'Foto de la ficha' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Elegir foto' })).toBeNull();
});
