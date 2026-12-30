import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  DECIDED,
  MEMO,
  sentTo,
  serve,
  show,
} from '../../test-support/discipline-followup-fixtures';
import { SESSION, json } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { AppealsAdmin } from './discipline-appeals';
import { MemoAdmin } from './hr-admin-memos';
import { B36_ID, disciplinaryCaseOf } from './hr-b36-fixtures';
import { MyCitations } from './my-discipline';
import { MyMemos } from './my-memos';

// Memorando de instrucción e impugnación en pantalla (B51, E6.2): el colaborador impugna dentro
// del término y responde sus memorandos; la Dirección resuelve; Talento humano emite memorandos.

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

it('muestra el estado de los memorandos y solo abre el contenido al pedir el detalle', async () => {
  const pending = { ...MEMO, pdf_ready: false };
  const read = { ...MEMO, id: B36_ID(72), code: 'MEM-2026-0002', read_on: '2026-12-11' };
  const answered = {
    ...read,
    id: B36_ID(73),
    code: 'MEM-2026-0003',
    replied_on: '2026-12-12',
    reply: 'Entendido, ya ajusté el registro.',
  };
  const root = '/v1/hr/disciplinary-memos';
  const sent = serve(['hr.disciplinary.manage', 'hr.employee.read'], {
    [`GET ${root}`]: () => json({ data: [pending, read, answered] }),
    [`POST ${root}/${pending.id}/read`]: () => json(pending),
    [`POST ${root}/${answered.id}/read`]: () => json(answered),
  });
  show(<MemoAdmin />);
  expect(await screen.findByText(/Generando el PDF/u)).toBeVisible();
  expect(screen.getByText(/Leído el 11\/12\/2026/u)).toBeVisible();
  expect(screen.getByText(/Respondido el 12\/12\/2026/u)).toBeVisible();
  await openRow('MEM-2026-0001');
  expect(screen.queryByText(MEMO.subject)).toBeNull();
  expect(screen.queryByRole('button', { name: /Abrir el PDF.*MEM-2026-0001/u })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Ver el memorando MEM-2026-0001' }));
  expect(await screen.findByText(MEMO.body)).toBeVisible();
  expect(screen.queryByText(/^Respuesta:/u)).toBeNull();
  expect(sentTo(sent, `/${pending.id}/read`)?.headers['X-CSRF-Token']).toBe(SESSION.csrf_token);
  await openRow('MEM-2026-0003');
  await userEvent.click(screen.getByRole('button', { name: 'Ver el memorando MEM-2026-0003' }));
  expect(await screen.findByText('Respuesta: Entendido, ya ajusté el registro.')).toBeVisible();
});

it('el colaborador ve su respuesta enviada y no puede responder otra vez', async () => {
  const answered = {
    ...MEMO,
    read_on: '2026-12-11',
    replied_on: '2026-12-12',
    reply: 'La instrucción quedó aplicada.',
  };
  serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-memos/read': () => json({ data: [answered] }),
  });
  show(<MyMemos />);
  expect(await screen.findByText('Su respuesta: La instrucción quedó aplicada.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Responder' })).toBeNull();
});

it('no permite impugnar después de la fecha límite', async () => {
  serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-cases/read': () =>
      json({ data: [{ ...DECIDED, appeal_until: '2020-01-01' }] }),
  });
  show(<MyCitations />);
  expect(await screen.findByText(/desde el 21\/12\/2026/u)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Impugnar la decisión' })).toBeNull();
});

it('muestra a Dirección una impugnación resuelta sin permitir resolverla otra vez', async () => {
  const resolved = disciplinaryCaseOf({
    ...DECIDED,
    decision: 'archive',
    suspension_days: null,
    suspension_starts_on: null,
    appeal_status: 'resolved',
    appeal: 'No se valoró la prueba.',
    appealed_on: '2026-12-11',
    appealed_decision: 'warning',
    appealed_suspension_days: null,
    review_outcome: 'revoked',
    reviewed_on: '2026-12-12',
    review_reasoning: 'La prueba desvirtúa los hechos.',
    documents: ['citation', 'decision', 'review'],
  });
  const path = '/v1/hr/disciplinary-appeals';
  serve(['hr.disciplinary.review'], {
    [`GET ${path}`]: () => json({ data: [resolved] }),
    [`POST ${path}/${resolved.id}/read`]: () => json(resolved),
  });
  show(<AppealsAdmin />);
  await openRow('DIS-2026-0001');
  await userEvent.click(await screen.findByRole('button', { name: 'Ver el caso DIS-2026-0001' }));
  expect(
    await screen.findByText(/Respuesta del 12\/12\/2026.*desvirtúa los hechos/u),
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Resolver la impugnación' })).toBeNull();
});
