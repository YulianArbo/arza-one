import { describe, expect, it } from 'vitest';

import { systemRoleGrants } from '../iam/role-matrix.js';
import { SYSTEM_ROLES } from '../iam/roles.js';
import { createCourseOfferSchema, createTrainingPartnerSchema } from './courses.js';
import { saveBoardPostSchema } from './wellbeing.js';

const ID = '019a0000-0000-7000-8000-000000000001';

const post = {
  kind: 'activity',
  title: 'Caminata de prueba',
  body: 'Salida en grupo.',
  starts_on: '2027-01-04',
  ends_on: '2027-01-08',
  activity: { scheduled_on: '2027-01-08', hours: 2, place: 'Parque', seats: 10 },
};

const course = {
  partner_id: ID,
  title: 'Curso de prueba',
  description: 'Contenido de prueba.',
  modality: 'virtual',
  hours: 20,
  schedule: 'A su ritmo',
  cost: '0',
  gives_certificate: true,
  enrollment_mode: 'platform',
};

describe('cartelera', () => {
  it('solo una actividad lleva inscripción, y no termina antes de empezar', () => {
    expect(saveBoardPostSchema.safeParse(post).success).toBe(true);
    expect(saveBoardPostSchema.safeParse({ ...post, kind: 'benefit' }).success).toBe(false);
    expect(saveBoardPostSchema.safeParse({ ...post, ends_on: '2027-01-03' }).success).toBe(false);
  });

  it('solo acepta enlaces https', () => {
    const link = (link_url: string) => saveBoardPostSchema.safeParse({ ...post, link_url }).success;
    expect(link('https://ejemplo.test')).toBe(true);
    expect(link('http://ejemplo.test')).toBe(false);
    expect(link('javascript:alert(1)')).toBe(false);
  });

  it('la publica solo Talento humano', () => {
    const holders = SYSTEM_ROLES.filter(({ code }) =>
      systemRoleGrants(code).some((grant) => grant.code === 'hr.wellbeing.manage'),
    ).map(({ code }) => code);
    expect(holders).toEqual(['TALENTO_HUMANO']);
  });
});

describe('cursos y entidades', () => {
  it('un convenio vigente exige su PDF y su fecha final', () => {
    const valid = (input: object) =>
      createTrainingPartnerSchema.safeParse({ party_id: ID, ...input }).success;
    expect(valid({ status: 'talking' })).toBe(true);
    expect(valid({ status: 'in_force', agreement_file_id: ID })).toBe(false);
    expect(valid({ status: 'in_force', agreement_ends_on: '2027-12-31' })).toBe(false);
    const agreement = { agreement_file_id: ID, agreement_ends_on: '2027-12-31' };
    expect(valid({ status: 'in_force', ...agreement })).toBe(true);
    expect(valid({ status: 'expired', ...agreement })).toBe(false);
  });

  it('la inscripción en la entidad exige el enlace, y las fechas van en orden', () => {
    const valid = (input: object) =>
      createCourseOfferSchema.safeParse({ ...course, ...input }).success;
    expect(valid({})).toBe(true);
    expect(valid({ enrollment_mode: 'partner' })).toBe(false);
    expect(valid({ enrollment_mode: 'partner', link_url: 'https://ejemplo.test' })).toBe(true);
    expect(valid({ starts_on: '2027-02-02', ends_on: '2027-02-01' })).toBe(false);
  });
});
