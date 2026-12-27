import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import { SESSION, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { FinanceHome } from './finance-home';

// La portada de Finanzas: «Disponible pronto» y sin repetir el menú.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/finanzas',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const ACCOUNTANT = permissionsOf([
  'finance.tax_parameter.manage',
  'finance.invoice.read',
  'finance.ledger.read',
]);

describe('finanzas', () => {
  it('la portada deja clara la cartera pendiente y no repite el menú', async () => {
    mockApi({
      'GET /v1/auth/session': () => json(SESSION),
      'GET /v1/me/permissions': () => json(ACCOUNTANT),
    });
    renderWithApi(
      <Screen>
        <FinanceHome />
      </Screen>,
    );
    expect(await screen.findByText('Cartera por edades: disponible pronto')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
