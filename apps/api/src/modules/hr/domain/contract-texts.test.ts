import { contractTermsSchema } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { amendmentTexts, salaryText, termsTexts } from './contract-texts.js';
import { minorProblem } from './minor-apprentice.js';

const FACTS = {
  startsOn: '2026-01-01',
  endsOn: '2026-04-10',
  salary: '3500000',
  birthDate: '2009-06-15',
};
const LABOR = {
  workplace: 'Oficina ficticia',
  schedule: 'Lunes a viernes',
  pay_frequency: 'monthly',
};
const MINOR = {
  guardian_name: 'Madre Ficticia',
  guardian_document: 'CC 1000000',
  guardian_relationship: 'mother',
  guardian_email: 'madre@familia.test',
  number: '001',
  issued_on: '2025-12-20',
  file_id: '0190a000-0000-7000-8000-000000000001',
};
const apprentice = (overrides: object = {}) =>
  contractTermsSchema.parse({
    type: 'apprenticeship',
    workplace: 'Oficina ficticia',
    schedule: 'Lunes a viernes',
    institution: 'SENA',
    center: 'Centro ficticio',
    program: 'Programa ficticio',
    level: 'technician',
    training_mode: 'traditional',
    enrollment: '0000',
    school_starts_on: '2026-01-01',
    school_ends_on: '2026-02-01',
    practice_starts_on: '2026-02-02',
    practice_ends_on: '2026-04-10',
    weekly_hours: 30,
    tutor_name: 'Tutora Ficticia',
    tutor_position: 'Líder',
    practice_area: 'Desarrollo',
    ...overrides,
  });

describe('textos de los contratos laborales', () => {
  it('escribe el salario en números y en letras', () => {
    expect(salaryText('3500000')).toMatch(/^\$ 3\.500\.000.*\(.*tres millones quinientos mil/iu);
  });

  it('el término fijo cuenta sus días, y sin prueba lo dice', () => {
    const terms = contractTermsSchema.parse({
      ...LABOR,
      type: 'fixed',
      cause: 'Reemplazo temporal ficticio',
      trial_days: 0,
    });
    expect(termsTexts(terms, FACTS)).toMatchObject({
      termino_inicial: '100 días calendario',
      fecha_fin: '10/04/2026',
      periodo_prueba: 'No se pacta período de prueba',
      auxilio: 'NO',
    });
  });

  it('el contrato por obra lleva la duración estimada, no una fecha de terminación', () => {
    const terms = contractTermsSchema.parse({
      ...LABOR,
      type: 'work',
      work_description: 'Construir el módulo ficticio de inventarios',
      deliverables: 'Módulo entregado',
      completion_criterion: 'Acta de entrega firmada',
      estimated_months: 6,
      trial_days: 30,
    });
    const texts = termsTexts(terms, { ...FACTS, endsOn: null });
    expect(texts).toMatchObject({ duracion_meses: '6', periodo_prueba: '30 días calendario' });
    expect(texts).not.toHaveProperty('fecha_fin');
  });
});

describe('textos del aprendizaje y de los otrosíes', () => {
  it('el representante del aprendiz solo sale si es menor de edad', () => {
    expect(termsTexts(apprentice(), FACTS)['representante_nombre']).toBe('No aplica');
    expect(termsTexts(apprentice({ minor: MINOR }), FACTS)).toMatchObject({
      representante_parentesco: 'Madre',
      autorizacion_inspector: 'N.º 001 del 20/12/2025',
    });
  });

  it('el otrosí de cargo dice cuándo no hay encargo ni solicitud', () => {
    const terms = { kind: 'position', change_kind: 'raise', manager: 'Dirección' } as const;
    expect(amendmentTexts({ ...terms, acting_until: null, mobility_request: null })).toMatchObject({
      duracion_encargo: 'No aplica',
      solicitud_movilidad: 'Sin solicitud asociada',
    });
  });
});

describe('aprendiz menor de edad', () => {
  const problem = (terms: ReturnType<typeof apprentice> | null, birthDate = '2009-06-15') =>
    minorProblem(terms, birthDate, '2026-01-01');

  it('exige la autorización previa del Inspector de Trabajo y el tope de horas', () => {
    expect(problem(null, '2000-01-01')).toBeNull();
    expect(problem(apprentice())).toContain('Inspector de Trabajo');
    expect(problem(apprentice({ minor: MINOR }), '2011-06-15')).toContain('15 años');
    const late = { ...MINOR, issued_on: '2026-01-02' };
    expect(problem(apprentice({ minor: late }))).toContain('anterior al ingreso');
    expect(problem(apprentice({ minor: MINOR, weekly_hours: 36 }))).toContain('30 horas');
    expect(problem(apprentice({ minor: MINOR }))).toBeNull();
    // A los 17 años el tope es de 40 horas.
    expect(problem(apprentice({ minor: MINOR, weekly_hours: 40 }), '2008-06-15')).toBeNull();
  });
});
