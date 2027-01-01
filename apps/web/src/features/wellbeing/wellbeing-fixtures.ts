import type {
  BoardPost,
  CourseEnrollment,
  CourseOffer,
  ManagedBoardPost,
  OpenCourse,
  OwnActivity,
  OwnEnrollment,
  TrainingPartner,
} from '@arza/contracts';

// Datos ficticios de Bienestar y formación (B53) para las pruebas de pantallas.

export const WELL_ID = (n: number): string =>
  `01999a00-0000-7000-8000-0000000b54${String(n).padStart(2, '0')}`;

const PERSON = { id: WELL_ID(1), name: 'Ana Prueba' };

export const WALK: OwnActivity = {
  id: WELL_ID(10),
  title: 'Caminata de prueba',
  scheduled_on: '2027-01-15',
  hours: 1.5,
  place: 'Parque de prueba',
  seats: 10,
  status: 'scheduled',
  seats_left: 3,
  joined: false,
  can_change: true,
  attended: null,
};

export const POST: BoardPost = {
  id: WELL_ID(20),
  kind: 'activity',
  title: WALK.title,
  body: 'Salimos a las 7 a. m. Lleve agua.',
  starts_on: '2026-12-28',
  ends_on: '2027-01-15',
  pinned: true,
  link_url: null,
  has_image: false,
  activity: WALK,
};

/** Una publicación de cada una de las otras clases. */
export const OTHER_POSTS: readonly BoardPost[] = (
  [
    ['benefit', 'Descuento de prueba', 'https://beneficio.test/'],
    ['notice', 'Aviso de prueba', null],
    ['campaign', 'Campaña de prueba', null],
  ] as const
).map(([kind, title, link_url], index) => ({
  ...POST,
  id: WELL_ID(21 + index),
  kind,
  title,
  body: 'Texto de prueba de la publicación.',
  pinned: false,
  link_url,
  activity: null,
}));

export const MANAGED_POST: ManagedBoardPost = {
  id: POST.id,
  kind: POST.kind,
  title: POST.title,
  body: POST.body,
  starts_on: POST.starts_on,
  ends_on: POST.ends_on,
  pinned: false,
  link_url: null,
  image_file_id: null,
  status: 'active',
  activity: {
    id: WALK.id,
    code: 'FOR-2027-0001',
    scheduled_on: WALK.scheduled_on,
    hours: WALK.hours,
    place: WALK.place,
    seats: 10,
    status: 'scheduled',
    taken_seats: 1,
    attendees: [{ employee: PERSON, attended: null, evaluation: null, version: 1 }],
    version: 4,
  },
  version: 2,
};

export const PARTNER: TrainingPartner = {
  id: WELL_ID(30),
  party: { id: WELL_ID(31), name: 'Entidad de Prueba' },
  status: 'in_force',
  agreement_file_id: WELL_ID(32),
  agreement_ends_on: '2027-12-31',
  version: 5,
};

const COURSE_BASE = {
  id: WELL_ID(40),
  partner: { id: PARTNER.id, name: PARTNER.party.name },
  title: 'Hojas de cálculo',
  description: 'Fórmulas, tablas y gráficos desde cero.',
  modality: 'virtual' as const,
  hours: 20,
  starts_on: '2027-01-18',
  ends_on: '2027-02-12',
  enroll_until: '2027-01-15',
  schedule: 'Martes de 5 a 7 p. m.',
  within_working_hours: true,
  cost: '150000.00',
  gives_certificate: true,
  under_agreement: true,
  enrollment_mode: 'platform' as const,
  link_url: null,
  seats: 5,
};

export const COURSE: OpenCourse = { ...COURSE_BASE, seats_left: 2, enrollment_status: null };

export const OUTSIDE_COURSE: OpenCourse = {
  ...COURSE,
  id: WELL_ID(41),
  title: 'Primeros auxilios',
  enrollment_mode: 'partner',
  link_url: 'https://entidad.test/cursos',
  under_agreement: false,
  within_working_hours: false,
  cost: '0.00',
  seats: null,
  seats_left: null,
};

export const OFFER: CourseOffer = { ...COURSE_BASE, status: 'open', taken_seats: 3, version: 6 };

export const ENROLLED: OwnEnrollment = {
  id: WELL_ID(50),
  course: { id: COURSE.id, name: COURSE.title },
  partner: PARTNER.party.name,
  status: 'enrolled',
  reason: 'No se lee el nombre.',
  gives_certificate: true,
  has_certificate: false,
  requested_at: '2026-12-29T15:00:00.000Z',
  version: 4,
};

export const REQUESTED: CourseEnrollment = {
  ...ENROLLED,
  status: 'requested',
  reason: null,
  employee: PERSON,
  within_working_hours: true,
  version: 1,
};

export const TO_REVIEW: CourseEnrollment = {
  ...REQUESTED,
  id: WELL_ID(51),
  employee: { id: WELL_ID(2), name: 'Luis Prueba' },
  status: 'certificate_review',
  has_certificate: true,
  version: 3,
};
