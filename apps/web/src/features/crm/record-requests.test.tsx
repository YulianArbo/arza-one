import { screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import { LEAD_ID, OPPORTUNITY_ID, serveCrm } from '../../test-support/crm-fixtures';
import { renderWithApi } from '../../test-support/fake-api';
import { QUOTER, QUOTE_ID, serveQuotes } from '../../test-support/quote-fixtures';
import { openRecordTab } from '../../test-support/hr-fixtures';
import { LeadDetailPanel } from './lead-detail';
import { OpportunityDetailPanel } from './opportunity-detail';
import { QuoteDetailPanel } from './quote-detail';

// Las pestañas de las fichas (29/12/2026) piden lo mismo que la ficha de una sola página: se
// comprobó con esta misma prueba antes del cambio.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => '/app/comercial',
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Abre la ficha, recorre sus pestañas y devuelve lo que consultó, sin repetir. */
async function requestsOf(
  panel: JSX.Element,
  title: RegExp,
  tabs: readonly string[],
  serve = serveQuotes,
): Promise<readonly string[]> {
  const sent = serve(QUOTER);
  renderWithApi(<Screen>{panel}</Screen>);
  await screen.findByRole('heading', { level: 1, name: title });
  for (const tab of tabs) await openRecordTab(tab);
  await vi.waitFor(() => {
    expect(screen.queryByText(/^Cargando/)).toBeNull();
  });
  const crm = sent.filter(({ method, path }) => method === 'GET' && path.startsWith('/v1/crm'));
  return [...new Set(crm.map(({ path, search }) => `${path}${search}`))].sort();
}

describe('consultas de las fichas de Comercial', () => {
  it('prospecto: su registro y sus actividades', async () => {
    expect(
      await requestsOf(
        <LeadDetailPanel id={LEAD_ID} />,
        /Laura/,
        ['Datos', 'Actividades'],
        serveCrm,
      ),
    ).toEqual([`/v1/crm/activities?lead_id=${LEAD_ID}&view=all`, `/v1/crm/leads/${LEAD_ID}`]);
  });

  it('oportunidad: su registro, sus cotizaciones y sus actividades', async () => {
    const found = await requestsOf(<OpportunityDetailPanel id={OPPORTUNITY_ID} />, /Portal/, [
      'Datos',
      'Cotizaciones',
      'Actividades',
    ]);
    expect(found).toEqual([
      `/v1/crm/activities?opportunity_id=${OPPORTUNITY_ID}&view=all`,
      `/v1/crm/opportunities/${OPPORTUNITY_ID}`,
      `/v1/crm/quotes?opportunity_id=${OPPORTUNITY_ID}&limit=50`,
    ]);
  });

  it('cotización: solo su registro', async () => {
    expect(
      await requestsOf(<QuoteDetailPanel id={QUOTE_ID} />, /versión/, [
        'Datos',
        'Ítems',
        'Condiciones',
        'Versiones',
      ]),
    ).toEqual([`/v1/crm/quotes/${QUOTE_ID}`]);
  });
});
