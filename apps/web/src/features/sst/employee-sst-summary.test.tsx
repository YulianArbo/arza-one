import type { PermissionCode, SstEmployeeSummary } from '@arza/contracts';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import { SESSION, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { EmployeeSstSummary } from './employee-sst-summary';
import { ANA, HAZARD, MY_SST } from './sst-fixtures';

// Resumen de SST en la ficha (B51, E7.2, decisión 62): se abre a pedido; el concepto de aptitud
// y las restricciones solo llegan a quien tiene `sst.medical.read`.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const PATH = `/v1/sst/employees/${ANA.id}/summary`;

function summary(medical: boolean): SstEmployeeSummary {
  return {
    risks: [HAZARD],
    ppe: MY_SST.position_ppe,
    induction: { due_on: '2026-12-15', done_on: '2026-12-09', has_support: true },
    medical: {
      last_exam_on: '2026-11-01',
      next_due_on: '2026-12-01',
      due_soon: true,
      concept: medical ? 'fit_with_restrictions' : null,
      restrictions: medical ? 'Evitar levantar más de 10 kilos.' : null,
    },
  };
}

function render(permissions: readonly PermissionCode[], medical: boolean): void {
  mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf(permissions)),
    [`POST ${PATH}`]: () => json(summary(medical)),
  });
  renderWithApi(
    <Screen>
      <EmployeeSstSummary employeeId={ANA.id} />
    </Screen>,
  );
}

it('muestra riesgos, EPP, inducción y próxima evaluación sin el concepto', async () => {
  render(['sst.read'], false);
  expect(await screen.findByText(/Sin el concepto de aptitud/)).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Ver el resumen de seguridad y salud en el trabajo' }),
  );
  expect(await screen.findByText(/Realizada el 09\/12\/2026 · con soporte/)).toBeInTheDocument();
  expect(screen.getByText(/próxima: 01\/12\/2026 \(vence pronto\)/)).toBeInTheDocument();
  expect(screen.getByText(/Guantes de protección/)).toBeInTheDocument();
  expect(screen.getByText(new RegExp(HAZARD.hazard))).toBeInTheDocument();
  expect(screen.queryByText(/Concepto:/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Restricciones:/)).not.toBeInTheDocument();
});

it('con permiso médico avisa que la consulta queda registrada y muestra el concepto', async () => {
  render(['sst.read', 'sst.medical.read'], true);
  expect(await screen.findByText(/la consulta queda registrada/)).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Ver el resumen de seguridad y salud en el trabajo' }),
  );
  expect(await screen.findByText('Apto con restricciones')).toBeInTheDocument();
  expect(screen.getByText('Restricciones: Evitar levantar más de 10 kilos.')).toBeInTheDocument();
});

it('no se muestra a quien no tiene permiso de SST', async () => {
  render(['hr.employee.read'], false);
  await screen.findByText((_, element) => element?.tagName === 'BODY');
  await vi.waitFor(() => {
    expect(
      screen.queryByRole('heading', { name: 'Seguridad y salud en el trabajo' }),
    ).not.toBeInTheDocument();
  });
});
