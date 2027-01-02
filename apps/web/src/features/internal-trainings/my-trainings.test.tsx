import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, type SentRequest } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { sentTo, serveSst, show } from '../sst/sst-test-support';
import { MyTrainingDetail } from './my-training-detail';
import { MyTrainings } from './my-trainings';
import {
  COMPANY_TO_DO,
  DONE,
  HR_TRAINING,
  TO_DO,
  TO_DO_DETAIL,
  TRAINING_ID,
} from './training-fixtures';

// Mis capacitaciones (B53): lo pendiente, el historial, el material y qué sigue en cada caso.

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/perfil/mis-capacitaciones',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const MINE = '/v1/hr/me/internal-trainings';
const DETAIL = `${MINE}/${TO_DO.id}`;

function serve(routes: object = {}): SentRequest[] {
  return serveSst(
    {
      [`GET ${MINE}`]: () => json({ data: [TO_DO, COMPANY_TO_DO, DONE] }),
      'GET /v1/hr/me/trainings': () => json({ data: [HR_TRAINING] }),
      ...routes,
    },
    ['hr.employee.read'],
  );
}

it('muestra lo pendiente con su origen y lo filtra', async () => {
  serve();
  show(<MyTrainings />);
  expect(await screen.findByRole('heading', { name: TO_DO.title })).toBeInTheDocument();
  expect(screen.getByText('Vencida')).toBeInTheDocument();
  expect(screen.getByText('Plazo: 10/02/2099')).toBeInTheDocument();
  expect(screen.getByText('Sesión: 01/12/2026, 14:30')).toBeInTheDocument();
  expect(screen.queryByText(DONE.title)).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /faltan 2/u })).toBeInTheDocument();
  const filter = screen.getByLabelText('De quién viene');
  await userEvent.selectOptions(filter, 'company');
  expect(screen.queryByRole('heading', { name: TO_DO.title })).not.toBeInTheDocument();
  await userEvent.selectOptions(filter, 'line');
  expect(screen.getByText('No tiene capacitaciones por hacer de ese origen.')).toBeInTheDocument();
});

it('el historial reúne lo terminado, lo cancelado y lo de Talento Humano', async () => {
  const missed = { ...HR_TRAINING, id: TRAINING_ID(31), title: 'Faltó', attendees: [] };
  const absent = {
    ...HR_TRAINING,
    id: TRAINING_ID(32),
    title: 'No fue',
    attendees: [{ ...HR_TRAINING.attendees[0], attended: false }],
  };
  const cancelled = { ...TO_DO, id: TRAINING_ID(15), title: 'Cancelada', stage: 'cancelled' };
  serve({
    [`GET ${MINE}`]: () => json({ data: [DONE, cancelled] }),
    'GET /v1/hr/me/trainings': () => json({ data: [HR_TRAINING, missed, absent] }),
  });
  show(<MyTrainings />);
  expect(await screen.findByText('No tiene capacitaciones por hacer.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('tab', { name: 'Mi historial' }));
  await openRow(DONE.title);
  expect(screen.getByText(/Nota: 90 % · 05\/01\/2027/u)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: `Abrir capacitación: ${DONE.title}` })).toBeVisible();
  for (const badge of ['Asistió', 'No asistió', 'Realizada']) {
    expect(screen.getByText(badge)).toBeInTheDocument();
  }
});

it('un enlace se abre en otra pestaña, sin darle control de esta', async () => {
  const replace = vi.fn();
  const tab = { opener: window, location: { replace }, close: vi.fn() };
  const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  const url = 'https://videos.test/caja';
  const sent = serve({
    [`GET ${DETAIL}`]: () => json(TO_DO_DETAIL),
    [`POST ${DETAIL}/materials/${TRAINING_ID(20)}/actions/open`]: () =>
      json({ url, expires_at: null }),
  });
  show(<MyTrainingDetail id={TO_DO.id} />);
  expect(await screen.findByText(/Abra todo el material para activar/u)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Abrir Video de prueba/u }));
  await vi.waitFor(() => {
    expect(replace).toHaveBeenCalledWith(url);
  });
  expect(open).toHaveBeenCalledWith('', '_blank');
  expect(tab.opener).toBeNull();
  expect(sentTo(sent, '/actions/open')).toBeDefined();
});

it('un archivo también se abre en otra pestaña; si falla, lo dice y cierra la pestaña vacía', async () => {
  const close = vi.fn();
  const replace = vi.fn();
  const tab = { opener: window, location: { replace }, close };
  vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  const error = {
    code: 'HR-NOT-FOUND',
    message: 'La capacitación no existe.',
    details: [],
    correlation_id: 'corr-1234',
  };
  serve({
    [`GET ${DETAIL}`]: () => json(TO_DO_DETAIL),
    [`POST ${DETAIL}/materials/${TRAINING_ID(21)}/actions/open`]: () =>
      json({
        url: 'https://archivos.test/v1/files/downloads/guia',
        expires_at: '2027-01-05T15:05:00.000Z',
      }),
    [`POST ${DETAIL}/materials/${TRAINING_ID(20)}/actions/open`]: () => json({ error }, 404),
  });
  show(<MyTrainingDetail id={TO_DO.id} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Abrir Guía de prueba' }));
  await vi.waitFor(() => {
    expect(replace).toHaveBeenCalledWith('https://archivos.test/v1/files/views/guia');
  });
  await userEvent.click(screen.getByRole('button', { name: /^Abrir Video de prueba/u }));
  expect(await screen.findByText(/La capacitación no existe/u)).toBeInTheDocument();
  expect(close).toHaveBeenCalled();
});

it.each([
  [{ stage: 'cancelled' }, /no tiene que hacer nada/u],
  [{ status: 'approved', score: 90, approved_at: DONE.approved_at }, /Ya terminó/u],
  [{ stage: 'closed', status: 'not_completed' }, /Se cerró sin que la terminara/u],
  [{ quiz_ready: true }, /Ya puede responder el cuestionario/u],
  [{ modality: 'scheduled', attended: false }, /no asistió/u],
  [{ modality: 'scheduled' }, /Asista a la sesión/u],
])('dice qué sigue: %o', async (change, text) => {
  serve({ [`GET ${DETAIL}`]: () => json({ ...TO_DO_DETAIL, ...change }) });
  show(<MyTrainingDetail id={TO_DO.id} />);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.queryAllByRole('button', { name: /^Abrir/u })).toHaveLength(
    'stage' in change && change.stage === 'cancelled' ? 0 : 2,
  );
});
