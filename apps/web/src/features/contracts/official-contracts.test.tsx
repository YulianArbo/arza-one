import { contractFormFields } from '@arza/contracts';
import { fireEvent, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  CONTRACT_ID,
  CONTRACT_WRITER,
  OPTIONS,
  QUOTE_ID,
  QUOTE_OPTIONS,
  TEMPLATE_ID,
  serveContracts,
} from '../../test-support/contract-fixtures';
import { Screen } from '../../test-support/core-fixtures';
import { json, renderWithApi } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { searchList } from '../../test-support/search';
import { LaborContractList } from './labor-contract-list';
import { NewContract } from './contract-wizard';

// Contratos con el formato oficial y contratos laborales (B52, etapa 4). Datos ficticios.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/app/contratos',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const write = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const templates = OPTIONS.templates.map((template) => ({
  ...template,
  code: 'OS-COM-001',
  kind: 'service_order',
  official: true,
}));

it('el formato oficial pide su ficha, quién firma por la empresa y el valor antes de IVA', async () => {
  const sent = serveContracts(CONTRACT_WRITER, {
    'GET /v1/contracts/options': () => json({ ...QUOTE_OPTIONS, templates }),
    'POST /v1/contracts': () => json({ id: CONTRACT_ID }, 201),
  });
  renderWithApi(
    <Screen>
      <NewContract quoteId={QUOTE_ID} />
    </Screen>,
  );
  await userEvent.selectOptions(await screen.findByLabelText('Plantilla'), TEMPLATE_ID);
  expect(screen.getByLabelText('Valor en pesos, antes de IVA')).toBeVisible();
  write('Inicio', '2026-11-01');
  write('Terminación', '2027-10-31');
  await userEvent.click(await screen.findByRole('button', { name: 'Usar a Laura Gómez' }));
  await userEvent.click(screen.getByRole('button', { name: 'Generar el contrato' }));
  expect(
    await screen.findByRole('link', { name: /Quién firma por la empresa: Elija/u }),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: /^Contrato marco/u })).toBeVisible();

  const signer = OPTIONS.company_signers[0];
  write('Quién firma por la empresa', signer?.id ?? '');
  for (const { label, kind, options } of contractFormFields('OS-COM-001')) {
    const value = kind === 'date' ? '2026-10-01' : kind === 'integer' ? '30' : 'Texto ficticio';
    write(label, options?.[0] ?? value);
  }
  await userEvent.click(screen.getByRole('button', { name: 'Generar el contrato' }));
  await vi.waitFor(() => {
    const created = sent.find(({ method, path }) => method === 'POST' && path === '/v1/contracts');
    expect(created?.body).toMatchObject({
      company_signer_id: signer?.id,
      particulars: { contrato_marco: 'Texto ficticio', fecha_contrato_marco: '2026-10-01' },
    });
  });
});

const LABOR_ROW = {
  id: '01999a00-0000-7000-8000-0000000fe001',
  employee: { id: '01999a00-0000-7000-8000-0000000fe002', name: 'Ana Prueba' },
  position: 'Analista',
  type: 'indefinite',
  status: 'signed',
  record_code: 'CT-GTH-001-2026-0001',
  starts_on: '2026-12-01',
  ends_on: null,
  amendments: [
    {
      id: '01999a00-0000-7000-8000-0000000fe003',
      code: 'OTR-2026-0001',
      kind: 'work_mode',
      status: 'applied',
    },
  ],
};

it('lista los contratos laborales con sus otrosíes y busca por nombre y estado', async () => {
  const sent = serveContracts(CONTRACT_WRITER, {
    'GET /v1/hr/contracts': ({ search }) =>
      json({ data: search.includes('q=nadie') ? [] : [LABOR_ROW], next_cursor: null }),
  });
  renderWithApi(
    <Screen>
      <LaborContractList />
    </Screen>,
  );
  await searchList('Buscar por colaborador o código', 'Ana');
  await openRow('Ana Prueba');
  expect(screen.getByRole('link', { name: 'Abrir la ficha' })).toHaveAttribute(
    'href',
    `/app/talento-y-sst/colaboradores/${LABOR_ROW.employee.id}`,
  );
  expect(screen.getByText(/sin fecha de terminación/u)).toBeVisible();
  expect(screen.getByText(/OTR-2026-0001/u)).toBeVisible();
  write('Buscar por colaborador o código', 'nadie');
  write('Estado', 'preparing');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  expect(await screen.findByText('No hay contratos laborales para mostrar')).toBeVisible();
  expect(sent.at(-1)?.search).toContain('status=preparing');
});
