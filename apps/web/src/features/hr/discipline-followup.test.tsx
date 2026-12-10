import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { DisciplinaryMemo, PermissionCode } from '@arza/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Screen } from '../../test-support/core-fixtures';
import {
  SESSION,
  json,
  mockApi,
  noContent,
  renderWithApi,
  type SentRequest,
} from '../../test-support/fake-api';
import { permissionsOf } from '../../test-support/party-fixtures';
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

const DECIDED = disciplinaryCaseOf({
  status: 'decided',
  decision: 'suspension',
  decided_on: '2026-12-10',
  suspension_days: 3,
  suspension_starts_on: '2026-12-21',
  reasoning: 'Los retrasos quedaron probados.',
  documents: ['citation', 'decision'],
  appeal_until: '2099-12-31',
  version: 6,
});

const MEMO: DisciplinaryMemo = {
  id: B36_ID(70),
  code: 'MEM-2026-0001',
  employee: { id: B36_ID(1), name: 'Ana Prueba' },
  issued_on: '2026-12-10',
  read_on: null,
  replied_on: null,
  pdf_ready: true,
  version: 2,
  subject: 'Registro semanal de horas',
  body: 'Registre sus horas cada viernes.',
  reply: null,
};

function serve(codes: readonly PermissionCode[], routes: object): SentRequest[] {
  return mockApi({
    'GET /v1/auth/session': () => json(SESSION),
    'GET /v1/me/permissions': () => json(permissionsOf([...codes])),
    ...routes,
  });
}

function sentTo(sent: readonly SentRequest[], ending: string): SentRequest | undefined {
  return sent.find((request) => request.method !== 'GET' && request.path.endsWith(ending));
}

async function openDialog(name: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
}

function show(element: React.ReactNode): void {
  renderWithApi(<Screen>{element}</Screen>);
}

it('el colaborador impugna la decisión dentro del término', async () => {
  const sent = serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-cases/read': () => json({ data: [DECIDED] }),
    [`POST /v1/hr/me/disciplinary-cases/${DECIDED.id}/actions/appeal`]: () => noContent(),
  });
  show(<MyCitations />);
  expect(await screen.findByText(/desde el 21\/12\/2026/u)).toBeVisible();
  const dialog = await openDialog('Impugnar la decisión');
  expect(within(dialog).getByText(/hasta el 31\/12\/2099/u)).toBeVisible();
  await userEvent.type(
    within(dialog).getByLabelText('Por qué no está de acuerdo'),
    'El jefe autorizó la salida y no se valoró.',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar impugnación' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/appeal')?.body).toEqual({
      reasons: 'El jefe autorizó la salida y no se valoró.',
      evidence_file_ids: [],
    });
  });
});

it('con la impugnación en curso la suspensión queda en espera; luego ve la respuesta', async () => {
  const pending = { ...DECIDED, appeal_status: 'pending' as const, appeal_until: null };
  const resolved = disciplinaryCaseOf({
    ...DECIDED,
    id: B36_ID(51),
    code: 'DIS-2026-0002',
    decision: 'warning',
    suspension_days: null,
    suspension_starts_on: null,
    appeal_status: 'resolved',
    review_outcome: 'modified',
    review_reasoning: 'Se reduce por proporcionalidad.',
    documents: ['citation', 'decision', 'review'],
  });
  serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-cases/read': () => json({ data: [pending, resolved] }),
  });
  show(<MyCitations />);
  expect(await screen.findByText(/la sanción está en espera/u)).toBeVisible();
  expect(screen.queryByText(/desde el 21\/12\/2026/u)).toBeNull();
  expect(screen.getByText(/Cambia la sanción por una más leve/u)).toBeVisible();
  expect(
    screen.getByRole('button', { name: /Abrir la respuesta a la impugnación/u }),
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Impugnar la decisión' })).toBeNull();
});

it('la Dirección abre el caso impugnado y lo resuelve con una sanción más leve', async () => {
  const appealed = {
    ...DECIDED,
    appeal_status: 'pending' as const,
    appeal: 'No se valoró.',
    appealed_on: '2026-12-11',
    appealed_decision: 'suspension' as const,
    appealed_suspension_days: 3,
  };
  const path = `/v1/hr/disciplinary-appeals/${DECIDED.id}`;
  const sent = serve(['hr.disciplinary.review'], {
    'GET /v1/hr/disciplinary-appeals': () => json({ data: [appealed] }),
    [`POST ${path}/read`]: () => json(appealed),
    [`POST ${path}/actions/resolve`]: () => noContent(),
  });
  show(<AppealsAdmin />);
  expect(await screen.findByText(/Impugnada: la sanción está en espera/u)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Ver el caso DIS-2026-0001' }));
  expect(await screen.findByText('Argumentos: No se valoró.')).toBeVisible();
  expect(screen.getByText(/impugnada el 11\/12\/2026: Suspensión \(3 días\)/u)).toBeVisible();
  const dialog = await openDialog('Resolver la impugnación');
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.selectOptions(field('Resultado'), 'modified');
  await userEvent.selectOptions(field('Sanción más leve (solo si la cambia)'), 'warning');
  await userEvent.type(
    field('Análisis de la impugnación'),
    'El correo prueba la autorización; se reduce la sanción por proporcionalidad.',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar respuesta' }));
  await vi.waitFor(() => {
    const resolve = sentTo(sent, '/actions/resolve');
    expect(resolve?.body).toMatchObject({
      outcome: 'modified',
      decision: 'warning',
      suspension_days: null,
      suspension_starts_on: null,
    });
    expect(resolve?.headers['If-Match']).toBe('"6"');
  });
});

it('Talento humano emite un memorando de instrucción', async () => {
  const sent = serve(['hr.disciplinary.manage', 'hr.employee.read'], {
    'GET /v1/hr/disciplinary-memos': () => json({ data: [MEMO] }),
    'GET /v1/hr/employees': () => json({ data: [{ ...ANA_EMPLOYEE }] }),
    'POST /v1/hr/disciplinary-memos': () => json({ id: B36_ID(71) }, 201),
  });
  show(<MemoAdmin />);
  expect(await screen.findByText(/MEM-2026-0001/u)).toBeVisible();
  expect(screen.getByText(/Sin leer/u)).toBeVisible();
  const dialog = await openDialog('Emitir memorando');
  expect(within(dialog).getByText(/no para reprochar una falta/u)).toBeVisible();
  const field = (label: string) => within(dialog).getByLabelText(label);
  await userEvent.selectOptions(field('Colaborador'), B36_ID(1));
  await userEvent.type(field('Asunto'), 'Uso del uniforme');
  await userEvent.type(
    field('Instrucción u orientación'),
    'Use el uniforme completo en las visitas a clientes.',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Emitir' }));
  await vi.waitFor(() => {
    const issued = sentTo(sent, '/v1/hr/disciplinary-memos');
    expect(issued?.body).toEqual({
      employee_id: B36_ID(1),
      subject: 'Uso del uniforme',
      body: 'Use el uniforme completo en las visitas a clientes.',
    });
    expect(issued?.headers['Idempotency-Key']).toBeDefined();
  });
});

it('el colaborador confirma la lectura del memorando y lo responde', async () => {
  const read = { ...MEMO, read_on: '2026-12-10' };
  const sent = serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-memos/read': () => json({ data: [read] }),
    [`POST /v1/hr/me/disciplinary-memos/${MEMO.id}/actions/reply`]: () => noContent(),
  });
  show(<MyMemos />);
  expect(await screen.findByText(/No es una sanción/u)).toBeVisible();
  expect(screen.getByText('Lectura confirmada el 10/12/2026.')).toBeVisible();
  expect(sentTo(sent, '/me/disciplinary-memos/read')?.headers['X-CSRF-Token']).toBe(
    SESSION.csrf_token,
  );
  const dialog = await openDialog('Responder');
  await userEvent.type(
    within(dialog).getByLabelText('Su respuesta u observaciones'),
    'Entendido; registraré las horas cada viernes.',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar respuesta' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/reply')?.body).toEqual({
      reply: 'Entendido; registraré las horas cada viernes.',
    });
  });
});

it('sin leer, el memorando pide confirmar la lectura antes de responder', async () => {
  const sent = serve(['hr.employee.read'], {
    'POST /v1/hr/me/disciplinary-memos/read': () => json({ data: [MEMO] }),
    [`POST /v1/hr/me/disciplinary-memos/${MEMO.id}/actions/acknowledge`]: () => noContent(),
  });
  show(<MyMemos />);
  expect(screen.queryByRole('button', { name: 'Responder' })).toBeNull();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Confirmo que leí el memorando MEM-2026-0001' }),
  );
  await vi.waitFor(() => {
    expect(sentTo(sent, '/actions/acknowledge')).toBeDefined();
  });
});

const ANA_EMPLOYEE = {
  id: B36_ID(1),
  name: 'Ana Prueba',
  position: { id: B36_ID(3), name: 'Analista' },
  hire_date: '2025-11-19',
  contract_type: 'indefinite',
  work_mode: 'on_site',
  status: 'active',
  origin: 'hiring',
  user_id: B36_ID(1),
  candidate_id: null,
  has_photo: false,
  version: 2,
};
