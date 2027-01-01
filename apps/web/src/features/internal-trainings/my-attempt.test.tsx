import type { TrainingAttempt } from '@arza/contracts';
import { act, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { apiError, json, type SentRequest } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { sentTo, serveSst, show } from '../sst/sst-test-support';
import { MyAttempt } from './my-attempt';
import { MyTrainingDetail } from './my-training-detail';
import { FAILED_ATTEMPT, OPEN_ATTEMPT, OWN_QUIZ, PASSED_ATTEMPT } from './quiz-fixtures';
import { TO_DO, TO_DO_DETAIL, TRAINING_ID } from './training-fixtures';

// Responder el cuestionario (B53): cada clase de pregunta, lo guardado, la falta de señal, el tiempo
// y el resultado.

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/perfil/mis-capacitaciones',
  useRouter: () => ({ push, replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  sessionStorage.clear();
  push.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const TRAINING = `/v1/hr/me/internal-trainings/${TO_DO.id}`;
const ATTEMPT = `${TRAINING}/attempts/${OPEN_ATTEMPT.id}`;

/** Lo que tiene guardado el servidor: al enviarse, las consultas siguientes traen el resultado. */
let stored: TrainingAttempt = OPEN_ATTEMPT;
function answerWith(attempt: TrainingAttempt): Response {
  stored = attempt;
  return json(attempt);
}

function serve(attempt: TrainingAttempt, routes: object = {}): SentRequest[] {
  stored = attempt;
  return serveSst(
    {
      [`GET ${TRAINING}`]: () => json({ ...TO_DO_DETAIL, quiz_ready: true }),
      [`GET ${ATTEMPT}`]: () => json(stored),
      [`PATCH ${ATTEMPT}`]: () => json(OPEN_ATTEMPT),
      [`POST ${ATTEMPT}/actions/submit`]: () => answerWith(PASSED_ATTEMPT),
      ...routes,
    },
    ['hr.employee.read'],
  );
}

const showAttempt = (): void => {
  show(<MyAttempt trainingId={TO_DO.id} attemptId={OPEN_ATTEMPT.id} />);
};

const next = () => userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

async function sendAll(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Enviar respuestas' }));
  await userEvent.click(screen.getByRole('button', { name: 'Sí, enviar' }));
}

/** Lo que se guardó de una pregunta, en orden. */
function savedOf(sent: readonly SentRequest[], question: number): unknown[] {
  return sent
    .filter(({ method }) => method === 'PATCH')
    .flatMap(
      ({ body }) => (body as { answers: { question_id: string; selected: unknown }[] }).answers,
    )
    .filter(({ question_id: id }) => id === TRAINING_ID(question))
    .map(({ selected }) => selected);
}

it('responde cada clase, guarda en cada cambio y envía todo', async () => {
  const sent = serve(OPEN_ATTEMPT);
  showAttempt();
  expect(await screen.findByText('Pregunta 1 de 4')).toBeInTheDocument();
  expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Cada mes'));
  await userEvent.click(screen.getByLabelText('Cada día'));
  await next();
  expect(screen.getByRole('heading', { name: '¿Qué lleva un recibo?' })).toHaveFocus();
  await userEvent.click(screen.getByLabelText('Fecha'));
  await userEvent.click(screen.getByLabelText('Clave'));
  await userEvent.click(screen.getByLabelText('Valor'));
  await userEvent.click(screen.getByLabelText('Clave'));
  await next();
  await userEvent.selectOptions(screen.getByLabelText('Palabra que completa la frase'), 'día');
  await next();
  await userEvent.selectOptions(screen.getByLabelText('Recibo'), 'Entrada');
  await vi.waitFor(() => {
    expect(savedOf(sent, 43)).toEqual([[null, TRAINING_ID(77)]]);
  });
  expect(savedOf(sent, 40).at(-1)).toEqual([TRAINING_ID(71)]);
  await userEvent.click(screen.getByRole('button', { name: 'Anterior' }));
  expect(screen.getByLabelText('Palabra que completa la frase')).toHaveValue(TRAINING_ID(75));
  await next();
  await sendAll();
  expect(await screen.findByText('Aprobó el cuestionario')).toBeInTheDocument();
  expect(sentTo(sent, '/submit')?.body).toEqual({
    answers: [
      { question_id: TRAINING_ID(40), selected: [TRAINING_ID(71)] },
      { question_id: TRAINING_ID(41), selected: [TRAINING_ID(72), TRAINING_ID(74)] },
      { question_id: TRAINING_ID(45), selected: [TRAINING_ID(75)] },
      { question_id: TRAINING_ID(43), selected: [null, TRAINING_ID(77)] },
    ],
  });
});

it('antes de enviar dice cuántas faltan', async () => {
  serve({ ...OPEN_ATTEMPT, questions: OPEN_ATTEMPT.questions.slice(0, 1) });
  showAttempt();
  await userEvent.click(await screen.findByRole('button', { name: 'Enviar respuestas' }));
  expect(screen.getByText(/Le falta responder 1 pregunta/u)).toBeInTheDocument();
});

it('sin señal lo conserva y lo guarda cuando vuelve, también tras recargar', async () => {
  let online = false;
  const sent = serve(OPEN_ATTEMPT, {
    [`PATCH ${ATTEMPT}`]: () =>
      online ? json(OPEN_ATTEMPT) : apiError(503, 'SERVICE_UNAVAILABLE', 'Sin servicio'),
  });
  showAttempt();
  await userEvent.click(await screen.findByLabelText('Cada día'));
  expect(await screen.findByText(/Sin conexión\. Siga respondiendo/u)).toBeInTheDocument();
  expect(JSON.stringify(sessionStorage)).toContain(TRAINING_ID(71));
  online = true;
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
  expect(await screen.findByText('Lo que responde queda guardado.')).toBeInTheDocument();
  expect(savedOf(sent, 40)).toEqual([[TRAINING_ID(71)], [TRAINING_ID(71)]]);
  expect(sessionStorage).toHaveLength(0);
});

it('al volver envía lo que quedó sin guardar', async () => {
  const waiting = { [TRAINING_ID(40)]: [TRAINING_ID(71)] };
  sessionStorage.setItem(`arza-intento-${OPEN_ATTEMPT.id}`, JSON.stringify(waiting));
  const sent = serve(OPEN_ATTEMPT);
  showAttempt();
  expect(await screen.findByLabelText('Cada día')).toBeChecked();
  await vi.waitFor(() => {
    expect(savedOf(sent, 40)).toEqual([[TRAINING_ID(71)]]);
  });
});

it('un rechazo del servidor no se reintenta: pide recargar', async () => {
  serve(OPEN_ATTEMPT, {
    [`PATCH ${ATTEMPT}`]: () => apiError(422, 'HR-INVALID', 'No es de este cuestionario.'),
  });
  showAttempt();
  await userEvent.click(await screen.findByLabelText('Cada día'));
  expect(await screen.findByText(/Recargue la página para seguir/u)).toBeInTheDocument();
});

it('si al guardar ya se había acabado el tiempo, pasa al resultado', async () => {
  serve(OPEN_ATTEMPT, { [`PATCH ${ATTEMPT}`]: () => answerWith(FAILED_ATTEMPT) });
  showAttempt();
  await userEvent.click(await screen.findByLabelText('Cada día'));
  expect(await screen.findByText('Aún no aprueba')).toBeInTheDocument();
  expect(screen.getByText(/Las respuestas correctas las ve quien aprueba/u)).toBeInTheDocument();
  expect(screen.queryByText('Incorrecta')).not.toBeInTheDocument();
});

it('muestra el tiempo que queda y al llegar a cero envía una sola vez', async () => {
  const sent = serve({ ...OPEN_ATTEMPT, seconds_left: 1 });
  showAttempt();
  expect(await screen.findByRole('timer')).toHaveTextContent('Le quedan 0:01');
  expect(
    await screen.findByText('Aprobó el cuestionario', undefined, { timeout: 4000 }),
  ).toBeInTheDocument();
  expect(sent.filter(({ path }) => path.endsWith('/submit'))).toHaveLength(1);
});

it('si se acaba el tiempo sin señal, deja pedir el resultado otra vez', async () => {
  let online = false;
  serve(
    { ...OPEN_ATTEMPT, seconds_left: 0 },
    {
      [`POST ${ATTEMPT}/actions/submit`]: () =>
        online ? answerWith(PASSED_ATTEMPT) : apiError(503, 'SERVICE_UNAVAILABLE', 'Sin servicio'),
    },
  );
  showAttempt();
  expect(await screen.findByText(/Se acabó el tiempo/u)).toBeInTheDocument();
  expect(await screen.findByText(/Sin servicio/u)).toBeInTheDocument();
  online = true;
  await userEvent.click(screen.getByRole('button', { name: 'Ver mi resultado' }));
  expect(await screen.findByText('Aprobó el cuestionario')).toBeInTheDocument();
});

it('el resultado de quien aprobó dice cuáles estaban bien y por qué', async () => {
  serve(PASSED_ATTEMPT);
  showAttempt();
  expect(await screen.findByText(/Su nota es 90 %/u)).toBeInTheDocument();
  expect(screen.getAllByText('Incorrecta')).toHaveLength(2);
  expect(screen.getByText('Correcta, 1 punto')).toBeInTheDocument();
  expect(screen.getByText('Cada día')).toBeInTheDocument();
  expect(screen.getByText('Así un faltante se encuentra el mismo día.')).toBeInTheDocument();
});

function showTraining(quiz: object, routes: object = {}): SentRequest[] {
  const sent = serve(OPEN_ATTEMPT, {
    [`GET ${TRAINING}/quiz`]: () => json({ ...OWN_QUIZ, ...quiz }),
    ...routes,
  });
  show(<MyTrainingDetail id={TO_DO.id} />);
  return sent;
}

it('empieza el intento y abre su pantalla; los anteriores se pueden consultar', async () => {
  showTraining({}, { [`POST ${TRAINING}/attempts`]: () => json(OPEN_ATTEMPT) });
  await openRow('Intento 1');
  const path = `/app/perfil/mis-capacitaciones/${TO_DO.id}/intentos`;
  expect(screen.getByRole('link', { name: 'Ver respuestas: Intento 1' })).toHaveAttribute(
    'href',
    `${path}/${TRAINING_ID(59)}`,
  );
  expect(screen.getByText('15 minutos')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Responder cuestionario' }));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledWith(`${path}/${OPEN_ATTEMPT.id}`);
  });
});

it('con uno abierto lo sigue; sin intentos dice a quién pedirle otro', async () => {
  showTraining({ can_start: false, open_attempt_id: OPEN_ATTEMPT.id, attempts_left: 0 });
  expect(await screen.findByRole('button', { name: 'Seguir respondiendo' })).toBeInTheDocument();
  expect(screen.queryByText(/Ya usó todos los intentos/u)).not.toBeInTheDocument();
});

it('sin intentos no ofrece responder', async () => {
  showTraining({ can_start: false, attempts_left: 0 });
  expect(await screen.findByText(/Ya usó todos los intentos/u)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /respond/iu })).not.toBeInTheDocument();
});
