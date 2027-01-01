import { describe, expect, it } from 'vitest';

import { SYSTEM_ROLES } from '../iam/roles.js';
import { systemRoleGrants } from '../iam/role-matrix.js';
import {
  addTrainingMaterialSchema,
  recordSessionAttendanceSchema,
  saveInternalTrainingSchema,
} from './internal-trainings.js';
import { DEFAULT_QUIZ_RULES } from './training-rules.js';

const ID = '01912345-6789-7abc-8def-0123456789ab';
const base = {
  title: 'Uso del extintor',
  objective: 'Cómo usar un extintor',
  audience: 'team',
  hours: 1,
  mandatory: true,
  modality: 'self_paced',
  due_on: '2027-02-01',
};
const session = {
  modality: 'scheduled',
  due_on: null,
  scheduled_on: '2027-02-01',
  start_time: '14:30',
  place: 'Sala',
};
const problemOf = (extra: object) =>
  saveInternalTrainingSchema.safeParse({ ...base, ...extra }).error?.issues[0]?.path[0];

describe('cargar una capacitación interna', () => {
  it('trae las reglas iniciales del cuestionario (D10)', () => {
    expect(saveInternalTrainingSchema.parse(base).quiz).toEqual(DEFAULT_QUIZ_RULES);
    expect(DEFAULT_QUIZ_RULES).toMatchObject({ pass_score: 80, max_attempts: 2, shuffle: true });
  });

  it('a su ritmo exige plazo y no lleva datos de sesión', () => {
    expect(problemOf({ due_on: null })).toBe('due_on');
    expect(problemOf({ place: 'Sala' })).toBe('modality');
  });

  it('con fecha exige día, hora y lugar o enlace, sin plazo', () => {
    expect(problemOf(session)).toBeUndefined();
    expect(problemOf({ ...session, due_on: '2027-02-01' })).toBe('due_on');
    expect(problemOf({ ...session, scheduled_on: null })).toBe('scheduled_on');
    expect(problemOf({ ...session, start_time: null })).toBe('start_time');
    expect(problemOf({ ...session, start_time: '25:00' })).toBe('start_time');
    expect(problemOf({ ...session, place: null })).toBe('place');
    const online = { place: null, meeting_url: 'https://reunion.example.com' };
    expect(problemOf({ ...session, ...online })).toBeUndefined();
  });

  it('el área y las personas van solo con su alcance', () => {
    expect(problemOf({ audience: 'area' })).toBe('area_id');
    expect(problemOf({ area_id: ID })).toBe('area_id');
    expect(problemOf({ audience: 'people' })).toBe('employee_ids');
    expect(problemOf({ audience: 'people', employee_ids: [ID, ID] })).toBe('employee_ids');
    expect(problemOf({ audience: 'people', employee_ids: [ID] })).toBeUndefined();
    expect(problemOf({ audience: 'team', area_id: ID })).toBe('area_id');
    expect(problemOf({ audience: 'team', employee_ids: [ID] })).toBe('employee_ids');
  });
});

describe('material y asistencia', () => {
  it('el material es un archivo o un enlace, no los dos', () => {
    const accepts = (input: object) =>
      addTrainingMaterialSchema.safeParse({ title: 'Guía', ...input }).success;
    expect(accepts({ file_id: ID })).toBe(true);
    expect(accepts({ url: 'https://videos.example.com' })).toBe(true);
    expect(accepts({ url: 'http://videos.example.com' })).toBe(false);
    expect(accepts({})).toBe(false);
    expect(accepts({ file_id: ID, url: 'https://videos.example.com' })).toBe(false);
  });

  it('la asistencia exige el soporte y no repite personas', () => {
    const one = { employee_id: ID, attended: true };
    const accepts = (input: object) => recordSessionAttendanceSchema.safeParse(input).success;
    expect(accepts({ evidence_file_id: ID, attendance: [one] })).toBe(true);
    expect(accepts({ attendance: [one] })).toBe(false);
    expect(accepts({ evidence_file_id: ID, attendance: [one, one] })).toBe(false);
  });
});

it('cargan para toda la empresa Calidad, SST, Talento humano y Dirección (D8)', () => {
  const holders = SYSTEM_ROLES.map(({ code }) => code).filter((code) =>
    systemRoleGrants(code).some((grant) => grant.code === 'hr.training.company'),
  );
  expect([...holders].sort()).toEqual(['CALIDAD', 'DIRECCION', 'SST', 'TALENTO_HUMANO']);
});
