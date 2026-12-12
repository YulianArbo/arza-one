import type { PermissionCode } from '@arza/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, type SentRequest } from '../../test-support/fake-api';
import { ANA, EXAM_SUMMARY, PPE, SST_ID } from './sst-fixtures';
import { SstHealth } from './sst-health';
import { openDialog, serveSst, show } from './sst-test-support';

// Al guardar en SST la lista se actualiza sin recargar la página, y cada registro nuevo lleva su
// propia llave de idempotencia; el reintento tras una falla de red conserva la del envío fallido.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/talento-y-sst/sst/salud',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const SST: readonly PermissionCode[] = ['sst.read', 'sst.medical.read', 'sst.ppe.manage'];

const CATALOG = {
  key: 'sst_ppe_items',
  name: 'Elementos',
  description: null,
  item_count: 1,
  items: [
    {
      id: SST_ID(52),
      code: 'GUANTES',
      label: 'Guantes',
      sort_order: 1,
      is_active: true,
      version: 1,
    },
  ],
};

const SAVED = { ...PPE, id: SST_ID(60), item: 'GUANTES', item_label: 'Guantes de prueba' };

/** API ficticia de salud: la lista de entregas incluye la nueva desde que se guarda. */
function serveHealth(post: () => Response): SentRequest[] {
  let saved = false;
  return serveSst(
    {
      'GET /v1/sst/medical-exams': () => json({ data: [EXAM_SUMMARY] }),
      'GET /v1/catalogs/sst_ppe_items': () => json(CATALOG),
      'GET /v1/sst/ppe-deliveries': () => json({ data: saved ? [PPE, SAVED] : [PPE] }),
      'POST /v1/sst/ppe-deliveries': () => {
        const response = post();
        saved = true;
        return response;
      },
    },
    SST,
  );
}

async function fillDelivery(): Promise<HTMLElement> {
  const dialog = await openDialog('Registrar entrega');
  await userEvent.selectOptions(within(dialog).getByLabelText('Colaborador'), ANA.id);
  await userEvent.selectOptions(within(dialog).getByLabelText('Elemento'), 'GUANTES');
  await userEvent.type(within(dialog).getByLabelText('Fecha de entrega'), '2026-11-19');
  return dialog;
}

async function registerDelivery(): Promise<void> {
  const dialog = await fillDelivery();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
}

function deliveryKeys(sent: readonly SentRequest[]): (string | undefined)[] {
  return sent
    .filter((request) => request.method === 'POST' && request.path === '/v1/sst/ppe-deliveries')
    .map((request) => request.headers['Idempotency-Key']);
}

it('muestra la entrega registrada en la lista sin recargar la página', async () => {
  serveHealth(() => json({ id: SAVED.id }, 201));
  show(<SstHealth />);
  expect(await screen.findByText(/Reposapiés/u)).toBeInTheDocument();
  expect(screen.queryByText(/Guantes de prueba/u)).not.toBeInTheDocument();
  await registerDelivery();
  expect(await screen.findByText(/Guantes de prueba/u)).toBeInTheDocument();
});

it('dos entregas seguidas envían llaves de idempotencia distintas', async () => {
  const sent = serveHealth(() => json({ id: SAVED.id }, 201));
  show(<SstHealth />);
  await registerDelivery();
  await registerDelivery();
  const keys = deliveryKeys(sent);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toEqual(expect.any(String));
  expect(keys[1]).toEqual(expect.any(String));
  expect(keys[0]).not.toBe(keys[1]);
});

it('el reintento tras una falla de red conserva la llave', async () => {
  let calls = 0;
  const sent = serveHealth(() => {
    calls += 1;
    if (calls === 1) throw new TypeError('sin conexión');
    return json({ id: SAVED.id }, 201);
  });
  show(<SstHealth />);
  const dialog = await fillDelivery();
  const submit = within(dialog).getByRole('button', { name: 'Registrar' });
  await userEvent.click(submit);
  expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  await userEvent.click(submit);
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  const keys = deliveryKeys(sent);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toEqual(expect.any(String));
  expect(keys[1]).toBe(keys[0]);
});
