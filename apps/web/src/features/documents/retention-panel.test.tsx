import { documentSchema } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { DOCUMENT_ID, documentOf, READER, serveDocuments } from '../../test-support/doc-fixtures';
import { json, noContent, renderWithApi, type SentRequest } from '../../test-support/fake-api';
import { Screen } from '../../test-support/privacy-fixtures';
import { RETENTION_QUALITY, RULE_ID, ruleOf } from '../../test-support/retention-fixtures';
import { RetentionPanel } from './retention-panel';

// Retención de un documento (B21): su regla o la falta de ella, el plazo y la excepción de Calidad.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/app/documentos',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const RULE = {
  id: RULE_ID,
  code: 'CON-01',
  name: 'Contratos con clientes',
  active_years: 2,
  archive_years: 8,
  disposition: 'destroy',
};
const NONE = {
  rule: null,
  explicit: false,
  base_on: null,
  due_on: null,
  expired: false,
  version: 2,
};

function show(permissions: object, retention: object, extra = {}): SentRequest[] {
  const sent = serveDocuments(permissions, {
    [`GET /v1/documents/${DOCUMENT_ID}/retention-rule`]: () => json({ ...NONE, ...retention }),
    'GET /v1/retention-rules': () =>
      json({
        data: [ruleOf(), ruleOf({ id: DOCUMENT_ID, code: 'OLD-01', is_active: false })],
        unassigned_documents: 0,
      }),
    ...extra,
  });
  renderWithApi(
    <Screen>
      <RetentionPanel document={documentSchema.parse(documentOf())} />
    </Screen>,
  );
  return sent;
}

it('sin regla lo dice y no inventa fechas; quien solo lee no la cambia', async () => {
  show(READER, {});
  expect(await screen.findByText(/Sin regla: asígnele una/u)).toBeVisible();
  expect(screen.getByText(/Todavía no corre/u)).toBeVisible();
  expect(screen.getByText('Vence').nextSibling).toHaveTextContent('—');
  expect(screen.queryByRole('button', { name: 'Cambiar la regla' })).toBeNull();
});

it('muestra la excepción vencida y Calidad la devuelve a la regla de su tipo', async () => {
  const retention = {
    rule: RULE,
    explicit: true,
    base_on: '2015-03-15',
    due_on: '2025-03-15',
    expired: true,
  };
  const path = `/v1/documents/${DOCUMENT_ID}/retention-rule`;
  const sent = show(RETENTION_QUALITY, retention, { [`PUT ${path}`]: () => noContent() });
  expect(await screen.findByText(/excepción de este documento/u)).toBeVisible();
  expect(screen.getByText('15/03/2025')).toBeVisible();
  expect(screen.getByText(/La retención venció/u)).toBeVisible();
  await userEvent.click(await screen.findByRole('button', { name: 'Cambiar la regla' }));
  const dialog = await screen.findByRole('dialog');
  const rule = within(dialog).getByLabelText('Regla de retención');
  expect(rule).toHaveValue(RULE_ID);
  expect(within(dialog).queryByRole('option', { name: /OLD-01/u })).toBeNull();
  await userEvent.selectOptions(rule, '');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
  await vi.waitFor(() => {
    const request = sent.find(({ method }) => method === 'PUT');
    expect(request?.body).toEqual({ retention_rule_id: null });
    expect(request?.headers['If-Match']).toBe('"2"');
  });
});
