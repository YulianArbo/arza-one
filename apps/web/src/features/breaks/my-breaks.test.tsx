import type { MyBreaks, PermissionCode } from '@arza/contracts';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { MY_SPACE } from '../hr/hr-b36-fixtures';
import { ProfileForYou } from '../profile/profile-for-you';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import { AVOID, DONE, SHOULDERS, STANDING, myDay, openBreak } from './break-fixtures';
import { MyBreaksPanel } from './my-breaks';

// Mi perfil › Pausas activas (B53): la guiada, «Ya la hice», pedir otra rutina y el registro.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/perfil/pausas-activas',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

const BASE = '/v1/sst/me/breaks';
const OWN: readonly PermissionCode[] = ['sst.incident.report', 'hr.employee.read'];

function serve(day: () => MyBreaks, routes: object = {}): SentRequest[] {
  return serveSst(
    {
      [`GET ${BASE}`]: () => json(day()),
      [`GET ${BASE}/materials`]: () => json({ data: [SHOULDERS, STANDING] }),
      [`GET ${BASE}/adjustment`]: () => json({ data: null }),
      'GET /v1/catalogs/sst_break_avoid': () => json(AVOID),
      ...routes,
    },
    OWN,
  );
}

it('muestra cuántas lleva, la hora sugerida y su registro', async () => {
  serve(() => myDay());
  show(<MyBreaksPanel />);
  const today = await screen.findByRole('region', { name: 'Hoy' });
  expect(within(today).getByText('Lleva 1 de 2 pausas')).toBeInTheDocument();
  expect(within(today).getByText(/siguiente: 3:30/u)).toBeInTheDocument();
  expect(within(today).getByRole('link', { name: 'Reportar a SST' })).toHaveAttribute(
    'href',
    '/app/mi-espacio/reportar',
  );
  await openRow('30/12/2026');
  expect(screen.getByText('Cómo se registró').nextSibling).toHaveTextContent('Guiada');
});

it('sin programa explica que SST lo prepara y no deja registrar', async () => {
  serve(() => myDay({ state: 'no_program', program: null, programmed: 0, history: [] }));
  show(<MyBreaksPanel />);
  expect(await screen.findByText('SST está preparando el programa')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ya la hice' })).not.toBeInTheDocument();
  expect(screen.getByText('Su primera pausa aparecerá aquí.')).toBeInTheDocument();
});

it('empieza la pausa, la detiene y la termina con la hora del servidor', async () => {
  let day = myDay();
  const open = openBreak(10);
  const change =
    (next: Partial<MyBreaks>, answer: unknown, status = 200) =>
    () => {
      day = myDay(next);
      return json(answer, status);
    };
  const paused = { ...open, paused_at: new Date().toISOString(), version: 2 };
  const done = { ...DONE, id: open.id };
  const sent = serve(() => day, {
    [`POST ${BASE}/actions/start`]: change({ open }, open, 201),
    [`POST ${BASE}/${open.id}/actions/pause`]: change({ open: paused }, paused),
    [`POST ${BASE}/${open.id}/actions/finish`]: change({ counted: 2 }, done),
  });
  show(<MyBreaksPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Hacer la pausa ahora' }));
  // Con una ya hecha hoy, la que sigue es la segunda del material.
  expect(sentTo(sent, '/actions/start')?.body).toEqual({ material_id: STANDING.id });
  expect(sentTo(sent, '/actions/start')?.headers['Idempotency-Key']).toBeTruthy();
  expect(await screen.findByRole('heading', { name: 'Incline la cabeza a un lado' })).toBeVisible();
  expect(screen.getByRole('timer')).toHaveTextContent(/^4:\d\d$/u);
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getByRole('heading', { name: 'Suba y baje los hombros' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Pausar' }));
  expect(await screen.findByRole('button', { name: 'Reanudar' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Terminar pausa' }));
  expect(sentTo(sent, '/actions/finish')?.headers['If-Match']).toContain('2');
  expect(await screen.findByText('Su pausa quedó registrada')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Volver a mis pausas' }));
  expect(await screen.findByText('Listo por hoy')).toBeVisible();
});

it('al llegar a cero termina sola, y avisa si no alcanzó la duración mínima', async () => {
  const open = openBreak(301);
  const short = { ...DONE, id: open.id, minutes: 2, counts: false };
  const sent = serve(() => myDay({ open }), {
    [`POST ${BASE}/${open.id}/actions/finish`]: () => json(short),
  });
  show(<MyBreaksPanel />);
  expect(await screen.findByText(/Duró menos de 5 minutos/u)).toBeVisible();
  expect(sent.filter(({ path }) => path.endsWith('/finish'))).toHaveLength(1);
});

it('registra una pausa que ya hizo con su duración', async () => {
  const sent = serve(() => myDay(), {
    [`POST ${BASE}/actions/record`]: () => json(DONE, 201),
  });
  show(<MyBreaksPanel />);
  const dialog = await openDialog('Ya la hice');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar pausa' }));
  expect(sentTo(sent, '/actions/record')).toBeUndefined();
  await userEvent.selectOptions(within(dialog).getByLabelText('Qué hizo'), 'group');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Registrar pausa' }));
  expect(sentTo(sent, '/actions/record')?.body).toEqual({
    activity: 'group',
    material_id: null,
    minutes: 5,
  });
});

it('filtra el material y empieza la que escoja', async () => {
  const sent = serve(() => myDay(), {
    [`POST ${BASE}/actions/start`]: () => json(openBreak(0), 201),
  });
  show(<MyBreaksPanel />);
  await userEvent.selectOptions(await screen.findByLabelText('Para qué es'), 'CUELLO');
  expect(screen.queryByRole('button', { name: /Estirarse de pie/u })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Cuello y hombros.*minutos/u }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('link', { name: /Ver video/u })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Hacer esta pausa' }));
  expect(sentTo(sent, '/actions/start')?.body).toEqual({ material_id: SHOULDERS.id });
});

it('pide otra rutina solo con marcas de la lista y puede retirarla', async () => {
  let asked: object | null = null;
  const sent = serve(() => myDay(), {
    [`GET ${BASE}/adjustment`]: () => json({ data: asked }),
    [`PUT ${BASE}/adjustment`]: () => {
      asked = { avoid: ['DE_PIE'], routine: null, attended: false };
      return noContent();
    },
    [`DELETE ${BASE}/adjustment`]: () => {
      asked = null;
      return noContent();
    },
  });
  show(<MyBreaksPanel />);
  const dialog = await openDialog('Pedir otra rutina');
  expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
  await userEvent.click(await within(dialog).findByLabelText('Las que son de pie'));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enviar a SST' }));
  expect(sentTo(sent, '/adjustment')?.body).toEqual({ avoid: ['DE_PIE'] });
  expect(await screen.findByText('Prefiere evitar: Las que son de pie.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retirar mi pedido' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Sí, retirar' }));
  expect(await screen.findByRole('button', { name: 'Pedir otra rutina' })).toBeVisible();
});

it('«Para usted» solo aparece con ficha de colaborador activa', async () => {
  serve(() => myDay(), { 'GET /v1/hr/me': () => json(MY_SPACE) });
  show(<ProfileForYou />);
  const link = await screen.findByRole('link', { name: /Pausas activas/u });
  expect(link).toHaveAttribute('href', '/app/perfil/pausas-activas');
  expect(await within(link).findByText('Lleva 1 de 2 hoy')).toBeInTheDocument();
});

it('sin ficha activa no se ve ni se consultan las pausas', async () => {
  const sent = serve(() => myDay(), { 'GET /v1/hr/me': () => json({ employment: null }) });
  show(<ProfileForYou />);
  await vi.waitFor(() => {
    expect(sent.some(({ path }) => path === '/v1/hr/me')).toBe(true);
  });
  expect(screen.queryByText('Para usted')).not.toBeInTheDocument();
  expect(sent.some(({ path }) => path === BASE)).toBe(false);
});
