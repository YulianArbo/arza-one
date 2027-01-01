import type {
  AttemptResult,
  OwnTrainingQuiz,
  PersonAttempts,
  TrainingAttempt,
  TrainingQuestion,
  TrainingReportResponse,
} from '@arza/contracts';

import { PUBLISHED_DETAIL, TRAINING_ID } from './training-fixtures';

// Datos ficticios del cuestionario y del informe (B53) para las pruebas.

const base = { points: 1, explanation: null } as const;

/** Una pregunta de cada clase, con su respuesta. */
export const QUESTIONS: TrainingQuestion[] = [
  {
    id: TRAINING_ID(40),
    position: 1,
    content: {
      ...base,
      kind: 'single',
      prompt: '¿Cada cuánto se cuadra la caja de prueba?',
      points: 2,
      options: ['Cada día', 'Cada mes'],
      correct: 0,
      explanation: 'Así un faltante se encuentra el mismo día.',
    },
  },
  {
    id: TRAINING_ID(41),
    position: 2,
    content: {
      ...base,
      kind: 'multiple',
      prompt: '¿Qué lleva un recibo?',
      options: ['Fecha', 'Valor', 'Clave'],
      correct: [0, 1],
    },
  },
  {
    id: TRAINING_ID(42),
    position: 3,
    content: {
      ...base,
      kind: 'true_false',
      prompt: 'El cuadre lo revisa otra persona.',
      correct: true,
    },
  },
  {
    id: TRAINING_ID(43),
    position: 4,
    content: {
      ...base,
      kind: 'match',
      prompt: 'Relacione cada documento con su uso.',
      pairs: [
        { item: 'Recibo', match: 'Entrada' },
        { item: 'Vale', match: 'Salida' },
      ],
    },
  },
  {
    id: TRAINING_ID(44),
    position: 5,
    content: {
      ...base,
      kind: 'order',
      prompt: 'Ordene el cierre.',
      steps: ['Contar', 'Registrar'],
    },
  },
];

const option = (id: number, text: string) => ({ id: TRAINING_ID(id), text });

const shown = { points: 1, items: [], selected: [] };

/** Un intento abierto, tal como llega al navegador: sin nada de las correctas. */
export const OPEN_ATTEMPT: TrainingAttempt = {
  id: TRAINING_ID(60),
  number: 2,
  started_at: '2027-01-05T15:00:00.000Z',
  expires_at: null,
  seconds_left: null,
  answered: 0,
  result: null,
  questions: [
    {
      ...shown,
      id: TRAINING_ID(40),
      kind: 'single',
      prompt: '¿Cada cuánto se cuadra la caja de prueba?',
      options: [option(70, 'Cada mes'), option(71, 'Cada día')],
    },
    {
      ...shown,
      id: TRAINING_ID(41),
      kind: 'multiple',
      prompt: '¿Qué lleva un recibo?',
      options: [option(72, 'Fecha'), option(73, 'Clave'), option(74, 'Valor')],
    },
    {
      ...shown,
      id: TRAINING_ID(45),
      kind: 'complete',
      prompt: 'La caja se cuadra cada ___ de trabajo.',
      options: [option(75, 'día'), option(76, 'año')],
    },
    {
      ...shown,
      id: TRAINING_ID(43),
      kind: 'match',
      prompt: 'Relacione cada documento con su uso.',
      items: ['Vale', 'Recibo'],
      options: [option(77, 'Entrada'), option(78, 'Salida')],
      selected: [null, null],
    },
  ],
};

const RESULT: AttemptResult = {
  score: 60,
  earned_points: 3,
  total_points: 5,
  passed: false,
  submitted_at: '2027-01-05T15:20:00.000Z',
  review: [
    {
      question_id: TRAINING_ID(40),
      prompt: '¿Cada cuánto se cuadra la caja de prueba?',
      points: 2,
      answer: ['Cada mes'],
      is_correct: false,
      correct: ['Cada día'],
      explanation: 'Así un faltante se encuentra el mismo día.',
    },
    {
      question_id: TRAINING_ID(43),
      prompt: 'Relacione cada documento con su uso.',
      points: 1,
      answer: ['Recibo → Entrada', 'Vale → Salida'],
      is_correct: true,
      correct: ['Recibo → Entrada', 'Vale → Salida'],
      explanation: null,
    },
    {
      question_id: TRAINING_ID(44),
      prompt: 'Ordene el cierre.',
      points: 1,
      answer: [],
      is_correct: false,
      correct: ['Contar → 1.º', 'Registrar → 2.º'],
      explanation: null,
    },
  ],
};

/** Sin aprobar y con la capacitación abierta: todavía no se dice cuáles estaban bien. */
export const FAILED_ATTEMPT: TrainingAttempt = {
  ...OPEN_ATTEMPT,
  questions: [],
  result: {
    ...RESULT,
    review: RESULT.review.map((one) => ({
      ...one,
      is_correct: null,
      correct: null,
      explanation: null,
    })),
  },
};

export const PASSED_ATTEMPT: TrainingAttempt = {
  ...OPEN_ATTEMPT,
  questions: [],
  result: { ...RESULT, score: 90, passed: true },
};

export const OWN_QUIZ: OwnTrainingQuiz = {
  questions: 5,
  rules: { pass_score: 80, max_attempts: 2, time_limit_minutes: 15 },
  attempts_left: 1,
  can_start: true,
  open_attempt_id: null,
  attempts: [
    {
      id: TRAINING_ID(59),
      number: 1,
      score: 60,
      passed: false,
      submitted_at: '2027-01-05T15:20:00.000Z',
    },
  ],
};

export const PERSON_ATTEMPTS: PersonAttempts = [
  { id: TRAINING_ID(59), number: 1, started_at: '2027-01-05T15:00:00.000Z', ...RESULT },
];

const { id, code, title, objective, hours, mandatory, owner, owner_position } = PUBLISHED_DETAIL;
const { modality, due_on, scheduled_on, start_time, place, meeting_url } = PUBLISHED_DETAIL;

export const REPORT: TrainingReportResponse = {
  status: 'provisional',
  generated_at: '2027-01-06T15:00:00.000Z',
  format: {
    title: 'Informe de capacitación',
    process: 'Gestión del talento humano',
    code: null,
    version: null,
  },
  pdf: 'none',
  training: {
    ...{ id, code, title, objective, hours, mandatory, owner, owner_position },
    ...{ modality, due_on, scheduled_on, start_time, place, meeting_url },
    stage: 'published',
    audience_text: 'Todo el equipo de Marta Ficticia',
    counts_for_sst: false,
  },
  results: {
    invited: 2,
    covered: 1,
    coverage: 50,
    answered: 1,
    not_answered: 1,
    approved: 1,
    adherence: 90,
    goal: 80,
    meets_goal: true,
    conclusion: 'Respondieron 1 de 2 personas, una cobertura del 50 %.',
  },
  people: [
    {
      employee_id: TRAINING_ID(1),
      name: 'Ana Prueba',
      position: 'Analista',
      area: 'Finanzas de prueba',
      attended: null,
      last_answer_at: '2027-01-05T15:20:00.000Z',
      attempts: 1,
      score: 90,
      status: 'approved',
    },
    {
      employee_id: TRAINING_ID(2),
      name: 'Luis Ejemplo',
      position: 'Auxiliar',
      area: 'Finanzas de prueba',
      attended: null,
      last_answer_at: null,
      attempts: 0,
      score: null,
      status: 'pending',
    },
  ],
  questions: [
    {
      prompt: '¿Cada cuánto se cuadra la caja de prueba?',
      answered: 1,
      correct: 1,
      percentage: 100,
    },
    { prompt: 'Ordene el cierre.', answered: 0, correct: 0, percentage: null },
  ],
  supports: { materials: ['Guía de prueba'], has_evidence: false, submitted_attempts: 1 },
  observations: null,
  prepared_by: 'Marta Ficticia',
  closed_by: null,
};
