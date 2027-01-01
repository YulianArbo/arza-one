import type {
  BreakFollowUp,
  BreakMaterial,
  BreakProgram,
  BreakRecord,
  BreakSummary,
  ManagedBreakMaterial,
  MyBreaks,
  OwnBreak,
} from '@arza/contracts';

// Datos ficticios de las pausas activas (B53) para las pruebas de pantallas.

export const BREAK_ID = (n: number): string =>
  `01999a00-0000-7000-8000-0000000b53${String(n).padStart(2, '0')}`;

const PERSON = { id: BREAK_ID(1), name: 'Ana Prueba' };

export const SHOULDERS: BreakMaterial = {
  id: BREAK_ID(10),
  title: 'Cuello y hombros',
  type: 'CUELLO',
  type_label: 'Cuello y hombros',
  minutes: 5,
  posture: 'sitting',
  with_music: false,
  steps: [
    { title: 'Incline la cabeza a un lado', detail: 'Despacio, sin forzar.', movement: 'neck' },
    { title: 'Suba y baje los hombros', detail: null, movement: 'shoulders' },
  ],
  has_file: false,
  video_url: 'https://videos.test/cuello',
  source: 'Equipo de SST de prueba',
};

export const STANDING: BreakMaterial = {
  ...SHOULDERS,
  id: BREAK_ID(11),
  title: 'Estirarse de pie',
  type: 'GENERAL',
  type_label: 'Cuerpo completo',
  posture: 'standing',
  steps: [{ title: 'Suba los brazos', detail: null, movement: 'up' }],
  video_url: null,
};

export const DRAFT: ManagedBreakMaterial = {
  ...SHOULDERS,
  status: 'draft',
  file_id: null,
  version: 3,
};

export const PROGRAM: BreakProgram = {
  id: BREAK_ID(20),
  pauses_per_day: 2,
  min_minutes: 5,
  suggested_times: ['10:00', '15:30'],
  days: [1, 2, 3, 4, 5],
  reminder: true,
  valid_from: '2026-12-01',
  valid_to: null,
  version: 1,
};

export const DONE: OwnBreak = {
  id: BREAK_ID(30),
  date: '2026-12-30',
  activity: SHOULDERS.title,
  material_id: SHOULDERS.id,
  form: 'guided',
  status: 'done',
  started_at: '2026-12-30T15:00:00.000Z',
  finished_at: '2026-12-30T15:05:00.000Z',
  paused_at: null,
  paused_seconds: 0,
  minutes: 5,
  counts: true,
  void_reason: null,
  version: 2,
};

/** Una pausa que empezó hace esos segundos. */
export function openBreak(secondsAgo: number, now = new Date()): OwnBreak {
  return {
    ...DONE,
    id: BREAK_ID(31),
    status: 'open',
    started_at: new Date(now.getTime() - secondsAgo * 1000).toISOString(),
    finished_at: null,
    minutes: null,
    counts: false,
    version: 1,
  };
}

export function myDay(overrides: Partial<MyBreaks> = {}): MyBreaks {
  return {
    now: new Date().toISOString(),
    date: '2026-12-30',
    state: 'programmed',
    program: PROGRAM,
    programmed: 2,
    counted: 1,
    next_time: '15:30',
    open: null,
    routine: null,
    history: [DONE],
    ...overrides,
  };
}

const FIGURES = { programmed: 4, done: 3, percent: 75, people: 2, participants: 2 };

export const SUMMARY: BreakSummary = {
  program: PROGRAM,
  day: { ...FIGURES, date: '2026-12-30' },
  month: { programmed: 40, done: 34, percent: 85, people: 2, participants: 2 },
  days: [
    { ...FIGURES, date: '2026-12-29', done: 4, percent: 100 },
    { ...FIGURES, date: '2026-12-30' },
  ],
};

export const RECORD: BreakRecord = {
  id: BREAK_ID(40),
  date: '2026-12-30',
  employee: PERSON,
  document: '1000000001',
  position: 'Analista de pruebas',
  area: 'Desarrollo de software',
  site: null,
  activity: SHOULDERS.title,
  form: 'guided',
  status: 'done',
  started_at: DONE.started_at,
  finished_at: '2026-12-30T15:05:00.000Z',
  minutes: 5,
  counts: true,
  void_reason: null,
  version: 2,
};

export const FOLLOW_UP: BreakFollowUp = {
  date: '2026-12-30',
  data: [
    { employee: PERSON, absent: false, programmed: 2, counted: 2 },
    {
      employee: { id: BREAK_ID(2), name: 'Luis Lider' },
      absent: false,
      programmed: 2,
      counted: 0,
    },
  ],
};

function catalogOf(key: string, items: Readonly<Record<string, string>>): object {
  return {
    key,
    name: key,
    description: null,
    item_count: Object.keys(items).length,
    items: Object.entries(items).map(([code, label], index) => ({
      id: BREAK_ID(60 + index),
      code,
      label,
      sort_order: index,
      is_active: true,
      version: 1,
    })),
  };
}

export const AVOID = catalogOf('sst_break_avoid', {
  DE_PIE: 'Las que son de pie',
  CUELLO: 'Mover el cuello',
});
export const TYPES = catalogOf('sst_break_types', {
  CUELLO: 'Cuello y hombros',
  GENERAL: 'Cuerpo completo',
});
