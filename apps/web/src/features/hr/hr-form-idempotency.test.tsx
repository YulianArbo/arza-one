import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { useApiClient } from '../../lib/api/api-provider';
import { Screen } from '../../test-support/core-fixtures';
import { SESSION, json, mockApi, renderWithApi } from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
import { HrForm } from './hr-form';

// El formulario de Talento humano entrega a cada envío su llave de idempotencia: la renueva tras
// un envío exitoso aunque el formulario siga en pantalla.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const noteSchema = z.object({ note: z.string().min(1) });

function NoteForm(): React.JSX.Element {
  const api = useApiClient();
  return (
    <HrForm
      fields={[{ key: 'note', label: 'Nota' }]}
      schema={noteSchema}
      run={(body, csrfToken, key) =>
        api.post('/v1/hr/notes', { body, csrfToken, idempotencyKey: key })
      }
      label="Guardar"
      onDone={() => undefined}
    />
  );
}

it('dos envíos seguidos del mismo formulario llevan llaves distintas', async () => {
  const sent = mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf([])),
    'POST /v1/hr/notes': () => json({ id: 'nota' }, 201),
  });
  renderWithApi(
    <Screen>
      <NoteForm />
    </Screen>,
  );
  const posts = () => sent.filter((request) => request.method === 'POST');
  for (const [index, text] of ['Primera', 'Segunda'].entries()) {
    const field = await screen.findByLabelText('Nota');
    await userEvent.clear(field);
    await userEvent.type(field, text);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => {
      expect(posts()).toHaveLength(index + 1);
    });
  }
  const keys = posts().map((request) => request.headers['Idempotency-Key']);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toEqual(expect.any(String));
  expect(keys[1]).not.toBe(keys[0]);
});
