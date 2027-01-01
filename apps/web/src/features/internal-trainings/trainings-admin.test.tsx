import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { json, noContent } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { sentTo, serveSst, show } from '../sst/sst-test-support';
import { DRAFT, PUBLISHED } from './training-fixtures';
import { TrainingsAdmin } from './trainings-admin';

// Talento y SST › Bienestar y formación › Capacitaciones internas (B53).

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst/bienestar-y-formacion',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const BASE = '/v1/hr/internal-trainings';

it('Talento Humano ve quién la cargó y la puede cerrar, no cambiar', async () => {
  const foreign = { ...PUBLISHED, is_owner: false };
  const sent = serveSst(
    {
      [`GET ${BASE}`]: () => json({ data: [DRAFT, foreign] }),
      [`POST ${BASE}/${PUBLISHED.id}/actions/close`]: noContent,
    },
    ['hr.training.manage'],
  );
  show(<TrainingsAdmin />);
  await openRow(PUBLISHED.title);
  expect(screen.queryByText(DRAFT.title)).not.toBeInTheDocument();
  expect(screen.getAllByText(/Marta Ficticia, Gerente de prueba/u).length).toBeGreaterThan(0);
  await userEvent.click(screen.getByRole('button', { name: /^Cerrar capacitación/u }));
  await userEvent.click(screen.getByRole('button', { name: 'Sí, cerrar' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/close')).toBeDefined();
  });
});
