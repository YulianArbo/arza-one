import {
  DEFAULT_QUIZ_RULES,
  type InternalTraining,
  type InternalTrainingDetail,
  type OwnInternalTraining,
  type OwnInternalTrainingDetail,
  type Training,
  type TrainingAreas,
  type TrainingAudienceOptions,
  type TrainingPeople,
} from '@arza/contracts';

// Datos ficticios de las capacitaciones internas (B53) para las pruebas de pantallas.

export const TRAINING_ID = (n: number): string =>
  `01999a00-0000-7000-8000-0000000b56${String(n).padStart(2, '0')}`;

const ANA = { id: TRAINING_ID(1), name: 'Ana Prueba' };
const LUIS = { id: TRAINING_ID(2), name: 'Luis Ejemplo' };
const BOSS = { id: TRAINING_ID(3), name: 'Marta Ficticia' };
const FINANCE = { id: TRAINING_ID(4), name: 'Finanzas de prueba' };

export const OPTIONS: TrainingAudienceOptions = {
  direct: 1,
  team: 2,
  company: 40,
  areas: [{ ...FINANCE, people: 2 }],
  people: [
    { ...ANA, position: 'Analista', area: FINANCE.name },
    { ...LUIS, position: 'Auxiliar', area: FINANCE.name },
  ],
  empty_areas: ['Compras de prueba'],
};

const COMMON = {
  id: TRAINING_ID(10),
  code: 'FOR-2027-0010',
  title: 'Manejo de caja de prueba',
  objective: 'Cómo se registra y se cuadra la caja.',
  hours: 1.5,
  modality: 'self_paced',
  due_on: '2099-02-10',
  scheduled_on: null,
  start_time: null,
  place: null,
  meeting_url: null,
  mandatory: true,
  owner: BOSS,
  owner_position: 'Gerente de prueba',
} as const;

const SESSION = {
  modality: 'scheduled',
  due_on: null,
  scheduled_on: '2026-12-01',
  start_time: '14:30',
  place: 'Sala de prueba',
  meeting_url: 'https://reunion.test/sala',
} as const;

export const DRAFT: InternalTraining = {
  ...COMMON,
  stage: 'draft',
  audience: 'team',
  area: null,
  counts_for_sst: false,
  is_owner: true,
  questions: 0,
  has_evidence: false,
  cancel_reason: null,
  last_reminded_on: null,
  figures: { people: 2, approved: 0, in_progress: 0, pending: 2 },
  version: 1,
};

export const PUBLISHED: InternalTraining = {
  ...DRAFT,
  id: TRAINING_ID(11),
  title: 'Atención al cliente de prueba',
  stage: 'published',
  questions: 5,
  figures: { people: 2, approved: 1, in_progress: 0, pending: 1 },
  version: 3,
};

const LINK_MATERIAL = {
  id: TRAINING_ID(20),
  title: 'Video de prueba',
  kind: 'link',
  mime_type: null,
  url: 'https://videos.test/caja',
  version: 1,
} as const;
const FILE_MATERIAL = {
  id: TRAINING_ID(21),
  title: 'Guía de prueba',
  kind: 'file',
  mime_type: 'application/pdf',
  url: null,
  version: 1,
} as const;

const PERSON = { position: 'Analista', area: FINANCE.name, attended: null } as const;

export const DRAFT_DETAIL: InternalTrainingDetail = {
  ...DRAFT,
  employee_ids: [],
  quiz: { ...DEFAULT_QUIZ_RULES, pass_score: 75 },
  materials: [],
  people: [],
};

export const PUBLISHED_DETAIL: InternalTrainingDetail = {
  ...DRAFT_DETAIL,
  ...PUBLISHED,
  materials: [LINK_MATERIAL, FILE_MATERIAL],
  people: [
    {
      ...PERSON,
      employee: ANA,
      opened_materials: 2,
      attempts: 1,
      can_grant_attempt: false,
      status: 'approved',
      score: 90,
      approved_at: '2027-01-05T15:00:00.000Z',
    },
    {
      ...PERSON,
      employee: LUIS,
      opened_materials: 0,
      attempts: 0,
      can_grant_attempt: false,
      status: 'pending',
      score: null,
      approved_at: null,
    },
  ],
};

/** Con fecha y hora, el día ya llegó. */
export const SESSION_DETAIL: InternalTrainingDetail = { ...PUBLISHED_DETAIL, ...SESSION };

export const PEOPLE: TrainingPeople = [
  {
    employee: ANA,
    position: 'Analista',
    area: FINANCE.name,
    trainings: [
      { id: PUBLISHED.id, title: PUBLISHED.title, owner: BOSS, status: 'approved', score: 90 },
      {
        id: TRAINING_ID(12),
        title: 'Calidad de prueba',
        owner: LUIS,
        status: 'pending',
        score: null,
      },
    ],
  },
  { employee: LUIS, position: 'Auxiliar', area: FINANCE.name, trainings: [] },
];

export const AREAS: TrainingAreas = [
  { area: FINANCE, people: 2, assigned: 4, approved: 1 },
  {
    area: { id: TRAINING_ID(5), name: 'Comercial de prueba' },
    people: 1,
    assigned: 0,
    approved: 0,
  },
];

// Lo que ve quien la recibe ------------------------------------------------------------------------

export const TO_DO: OwnInternalTraining = {
  ...COMMON,
  stage: 'published',
  status: 'in_progress',
  score: null,
  approved_at: null,
  source: 'manager',
  overdue: true,
  attended: null,
  quiz_ready: false,
};

export const COMPANY_TO_DO: OwnInternalTraining = {
  ...TO_DO,
  ...SESSION,
  id: TRAINING_ID(13),
  title: 'Política de calidad de prueba',
  status: 'pending',
  source: 'company',
  overdue: false,
  mandatory: false,
  owner_position: null,
};

export const DONE: OwnInternalTraining = {
  ...TO_DO,
  id: TRAINING_ID(14),
  title: 'Inducción de prueba',
  status: 'approved',
  score: 90,
  approved_at: '2027-01-05T15:00:00.000Z',
  overdue: false,
};

export const TO_DO_DETAIL: OwnInternalTrainingDetail = {
  ...TO_DO,
  materials: [
    { ...LINK_MATERIAL, opened: false },
    { ...FILE_MATERIAL, opened: true },
  ],
};

/** La que convoca Talento Humano, como hoy. */
export const HR_TRAINING: Training = {
  id: TRAINING_ID(30),
  code: 'FOR-2026-0030',
  title: 'Reinducción de prueba',
  kind: 'induction',
  scheduled_on: '2026-11-20',
  hours: 2,
  facilitator: null,
  description: null,
  status: 'held',
  evidence_file_id: null,
  attendees: [{ employee: ANA, attended: true, evaluation: null, version: 1 }],
  version: 1,
};
