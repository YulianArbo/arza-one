import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { json, noContent, type SentRequest } from '../../test-support/fake-api';
import { openRow } from '../../test-support/hr-fixtures';
import { openDialog, sentTo, serveSst, show } from '../sst/sst-test-support';
import { PERSON_ATTEMPTS, QUESTIONS } from './quiz-fixtures';
import { TrainingDetail } from './training-detail';
import { DRAFT_DETAIL, PUBLISHED_DETAIL, TRAINING_ID } from './training-fixtures';

// Cuestionario para quien carga la capacitación (B53): preguntas, orden, reglas, intentos y copia.

const push = vi.fn();
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/mi-espacio/capacitaciones-internas',
  useRouter: () => ({ push, replace: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

const BASE = '/v1/hr/internal-trainings';
const QUIZ = `${BASE}/${DRAFT_DETAIL.id}/questions`;

function open(training: typeof DRAFT_DETAIL, routes: object = {}): SentRequest[] {
  const path = `${BASE}/${training.id}`;
  const sent = serveSst(
    {
      [`GET ${path}`]: () => json(training),
      [`GET ${path}/questions`]: () => json({ data: QUESTIONS }),
      ...routes,
    },
    ['hr.employee.read'],
  );
  show(<TrainingDetail id={training.id} />);
  return sent;
}

/** Abre «Agregar pregunta» y deja escogida su clase. */
async function addQuestion(kind: string) {
  const dialog = within(await openDialog('Agregar pregunta'));
  await userEvent.selectOptions(dialog.getByLabelText(/^Clase de pregunta/u), kind);
  return dialog;
}
type DialogQueries = Awaited<ReturnType<typeof addQuestion>>;

async function write(dialog: DialogQueries, texts: Readonly<Record<string, string>>) {
  for (const [label, text] of Object.entries(texts)) {
    await userEvent.type(dialog.getByLabelText(label, { exact: true }), text);
  }
}

const saveIt = (dialog: DialogQueries) =>
  userEvent.click(dialog.getByRole('button', { name: 'Guardar pregunta' }));

const created = { [`POST ${QUIZ}`]: () => json({ id: TRAINING_ID(50) }, 201) };

async function expectSent(sent: readonly SentRequest[], content: object): Promise<void> {
  await vi.waitFor(() => {
    expect(sentTo(sent, '/questions')?.body).toEqual({ content });
  });
  expect(sentTo(sent, '/questions')?.headers['If-Match']).toContain('1');
}

it('agrega una de selección única: avisa lo que falta y no cuenta las filas vacías', async () => {
  const sent = open(DRAFT_DETAIL, created);
  const dialog = await addQuestion('single');
  await saveIt(dialog);
  expect(dialog.getAllByText(/Escriba la pregunta\./u).length).toBeGreaterThan(0);
  expect(dialog.getAllByText(/Son mínimo 2 opciones/u).length).toBeGreaterThan(0);
  expect(dialog.getAllByText(/Marque la respuesta correcta/u).length).toBeGreaterThan(0);
  await userEvent.type(dialog.getByLabelText(/^Pregunta/u), '¿Cuál es?');
  // La primera fila queda vacía: la correcta pasa a ser la número 1 de las escritas.
  await write(dialog, { 'Opción 2': 'Esta', 'Opción 3': 'La otra' });
  await userEvent.click(dialog.getByLabelText('Opción 3 es correcta'));
  await userEvent.click(dialog.getByLabelText('Opción 2 es correcta'));
  await userEvent.selectOptions(dialog.getByLabelText(/^Cuánto vale/u), '3');
  await userEvent.type(dialog.getByLabelText(/^Explicación/u), 'Porque sí.');
  await saveIt(dialog);
  await expectSent(sent, {
    kind: 'single',
    prompt: '¿Cuál es?',
    points: 3,
    explanation: 'Porque sí.',
    options: ['Esta', 'La otra'],
    correct: 0,
  });
});

it('en selección múltiple marca varias, y suma y quita opciones', async () => {
  const sent = open(DRAFT_DETAIL, created);
  const dialog = await addQuestion('multiple');
  await userEvent.click(dialog.getByRole('button', { name: 'Agregar opción' }));
  await userEvent.click(dialog.getByRole('button', { name: 'Quitar opción 1' }));
  await userEvent.type(dialog.getByLabelText(/^Pregunta/u), '¿Cuáles son?');
  await write(dialog, { 'Opción 1': 'Una', 'Opción 2': 'Dos', 'Opción 3': 'Tres' });
  await userEvent.click(dialog.getByLabelText('Opción 1 es correcta'));
  await userEvent.click(dialog.getByLabelText('Opción 3 es correcta'));
  await saveIt(dialog);
  await expectSent(sent, {
    kind: 'multiple',
    prompt: '¿Cuáles son?',
    points: 1,
    explanation: null,
    options: ['Una', 'Dos', 'Tres'],
    correct: [0, 2],
  });
});

it('verdadero o falso pide escoger cuál es', async () => {
  const sent = open(DRAFT_DETAIL, created);
  const dialog = await addQuestion('true_false');
  await userEvent.type(dialog.getByLabelText(/^Pregunta/u), 'El cielo es verde.');
  await saveIt(dialog);
  expect(dialog.getAllByText(/Marque la respuesta correcta/u).length).toBeGreaterThan(0);
  await userEvent.selectOptions(dialog.getByLabelText(/^Respuesta correcta/u), 'false');
  await saveIt(dialog);
  await expectSent(sent, {
    kind: 'true_false',
    prompt: 'El cielo es verde.',
    points: 1,
    explanation: null,
    correct: false,
  });
});

it('completar exige el espacio en la frase', async () => {
  const sent = open(DRAFT_DETAIL, created);
  const dialog = await addQuestion('complete');
  const phrase = dialog.getByLabelText(/^Frase/u);
  await userEvent.type(phrase, 'Se cuadra cada día.');
  await write(dialog, { 'Palabra 1': 'día', 'Palabra 2': 'año' });
  await userEvent.click(dialog.getByLabelText('Palabra 1 es correcta'));
  await saveIt(dialog);
  expect(dialog.getAllByText(/Marque con ___ el espacio/u).length).toBeGreaterThan(0);
  await userEvent.clear(phrase);
  await userEvent.type(phrase, 'Se cuadra cada ___.');
  await saveIt(dialog);
  await expectSent(sent, {
    kind: 'complete',
    prompt: 'Se cuadra cada ___.',
    points: 1,
    explanation: null,
    options: ['día', 'año'],
    correct: 0,
  });
});

it('relacionar lleva cada elemento con su pareja', async () => {
  const sent = open(DRAFT_DETAIL, created);
  const dialog = await addQuestion('match');
  await userEvent.type(dialog.getByLabelText(/^Pregunta/u), 'Relacione.');
  await write(dialog, {
    'Elemento 1': 'Recibo',
    'Pareja de elemento 1': 'Entrada',
    'Elemento 2': 'Vale',
    'Pareja de elemento 2': 'Salida',
  });
  await saveIt(dialog);
  await expectSent(sent, {
    kind: 'match',
    prompt: 'Relacione.',
    points: 1,
    explanation: null,
    pairs: [
      { item: 'Recibo', match: 'Entrada' },
      { item: 'Vale', match: 'Salida' },
    ],
  });
});

it.each(QUESTIONS.map((question) => [question.content.kind, question] as const))(
  'corrige una ya escrita (%s) sin perder nada',
  async (_kind, question) => {
    const sent = open(DRAFT_DETAIL, { [`PATCH ${QUIZ}/${question.id}`]: noContent });
    await openRow(question.content.prompt);
    const dialog = within(await openDialog(`Editar la pregunta ${String(question.position)}`));
    await saveIt(dialog);
    await vi.waitFor(() => {
      expect(sentTo(sent, question.id)?.body).toEqual({ content: question.content });
    });
  },
);

it('cambia el orden y quita con confirmación', async () => {
  const [first, second, ...rest] = QUESTIONS.map(({ id }) => id);
  const sent = open(DRAFT_DETAIL, {
    [`PUT ${QUIZ}/order`]: noContent,
    [`DELETE ${QUIZ}/${second ?? ''}`]: noContent,
  });
  await openRow('¿Cada cuánto se cuadra la caja de prueba?');
  expect(screen.getByText('Correcta')).toBeInTheDocument();
  expect(screen.getByText(/Explicación: Así un faltante/u)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Subir/u })).not.toBeInTheDocument();
  await openRow('¿Qué lleva un recibo?');
  await userEvent.click(screen.getByRole('button', { name: 'Subir la pregunta 2' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/order')?.body).toEqual({ question_ids: [second, first, ...rest] });
  });
  await userEvent.click(screen.getByRole('button', { name: 'Quitar la pregunta 2' }));
  await userEvent.click(screen.getByRole('button', { name: 'Sí, quitar' }));
  await vi.waitFor(() => {
    expect(sent.some(({ method }) => method === 'DELETE')).toBe(true);
  });
});

it('las reglas se cambian sin tocar los demás datos', async () => {
  const path = `${BASE}/${DRAFT_DETAIL.id}`;
  const sent = open(DRAFT_DETAIL, { [`PATCH ${path}`]: noContent });
  const dialog = within(await openDialog('Cambiar reglas'));
  const pass = dialog.getByLabelText(/^Nota para aprobar/u);
  await userEvent.clear(pass);
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar reglas' }));
  expect(dialog.getAllByText(/número entero de 1 a 100/u).length).toBeGreaterThan(0);
  await userEvent.type(pass, '90');
  await userEvent.clear(dialog.getByLabelText(/^Intentos/u));
  await userEvent.type(dialog.getByLabelText(/^Minutos/u), '20');
  await userEvent.selectOptions(dialog.getByLabelText(/Cambiar el orden/u), 'no');
  await userEvent.click(dialog.getByRole('button', { name: 'Guardar reglas' }));
  await vi.waitFor(() => {
    expect(sentTo(sent, path)?.body).toMatchObject({
      title: DRAFT_DETAIL.title,
      audience: 'team',
      area_id: null,
      due_on: DRAFT_DETAIL.due_on,
      quiz: {
        pass_score: 90,
        max_attempts: null,
        time_limit_minutes: 20,
        shuffle: false,
        show_answers: true,
        adherence_goal: 80,
      },
    });
  });
});

it('publicado, las preguntas se consultan y no se cambian', async () => {
  open(PUBLISHED_DETAIL);
  await openRow('Ordene el cierre.');
  expect(screen.getByText('1. Contar')).toBeInTheDocument();
  for (const name of [/la pregunta/u, /^Agregar pregunta/u, /^Cambiar reglas/u]) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  }
});

it('abre lo que respondió una persona y le habilita otro intento', async () => {
  const path = `${BASE}/${PUBLISHED_DETAIL.id}`;
  const people = PUBLISHED_DETAIL.people.map((person) => ({
    ...person,
    status: 'in_progress' as const,
    attempts: 1,
    can_grant_attempt: true,
  }));
  const sent = open(
    { ...PUBLISHED_DETAIL, people },
    {
      [`GET ${path}/people/${TRAINING_ID(1)}/attempts`]: () => json({ data: PERSON_ATTEMPTS }),
      [`POST ${path}/actions/grant-attempt`]: noContent,
    },
  );
  await openRow('Ana Prueba');
  const attempt = within(await screen.findByRole('region', { name: 'Intento 1' }));
  expect(attempt.getByText('3 de 5')).toBeInTheDocument();
  expect(attempt.getByText('Cada día')).toBeInTheDocument();
  expect(attempt.getByText('Sin responder')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /^Habilitar otro intento a Ana/u }));
  await vi.waitFor(() => {
    expect(sentTo(sent, '/grant-attempt')?.body).toEqual({ employee_id: TRAINING_ID(1) });
  });
});

it('carga otra a partir de una copia y abre el borrador', async () => {
  const sent = open(PUBLISHED_DETAIL, {
    [`POST ${BASE}/${PUBLISHED_DETAIL.id}/actions/copy`]: () => json({ id: TRAINING_ID(90) }, 201),
  });
  await userEvent.click(
    await screen.findByRole('button', { name: 'Cargar otra a partir de esta' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Sí, crear el borrador' }));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledWith(`/app/mi-espacio/capacitaciones-internas/${TRAINING_ID(90)}`);
  });
  expect(sentTo(sent, '/copy')?.headers['Idempotency-Key']).toBeDefined();
});
