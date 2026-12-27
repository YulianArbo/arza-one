import { describe, expect, it } from 'vitest';

import { amendmentFormatOf } from './amendments.js';
import { contractLengthProblem } from './contract-dates.js';
import {
  amendmentTermsSchema,
  contractTermsSchema,
  maxApprenticeHours,
  maxTrialDays,
  termDays,
  termsProblem,
} from './contract-terms.js';

const LABOR = {
  workplace: 'Calle 1 # 2-3, Barranquilla',
  schedule: 'Lunes a viernes, 8:00 a. m. a 5:00 p. m.',
  pay_frequency: 'monthly',
};
const FIXED = {
  ...LABOR,
  type: 'fixed',
  cause: 'Reemplazo de una licencia de maternidad',
  trial_days: '30',
};
const YEAR = { startsOn: '2027-01-01', endsOn: '2027-12-31' };

describe('condiciones del contrato laboral (B52)', () => {
  it('cada tipo de contrato pide sus propias condiciones', () => {
    expect(contractTermsSchema.safeParse(FIXED).success).toBe(true);
    expect(contractTermsSchema.safeParse({ ...FIXED, cause: '' }).success).toBe(false);
    expect(contractTermsSchema.safeParse({ ...FIXED, type: 'work' }).success).toBe(false);
    expect(contractTermsSchema.safeParse({ ...FIXED, functions: 'De otro formato' }).success).toBe(
      false,
    );
  });

  it('el período de prueba no pasa de la quinta parte del plazo ni de dos meses', () => {
    expect(termDays('2027-01-01', '2027-12-31')).toBe(365);
    expect(maxTrialDays(365)).toBe(60);
    expect(maxTrialDays(90)).toBe(18);
    const terms = contractTermsSchema.parse(FIXED);
    expect(termsProblem(terms, YEAR)).toBeNull();
    const short = { startsOn: '2027-01-01', endsOn: '2027-03-31' };
    expect(termsProblem(terms, short)?.field).toBe('trial_days');
  });

  it('un contrato fijo nuevo dura hasta cuatro años y uno de aprendizaje, hasta tres', () => {
    const dates = { startsOn: '2027-01-01', endsOn: '2030-06-30' };
    expect(contractLengthProblem('fixed', dates)).toBeNull();
    expect(contractLengthProblem('apprenticeship', dates)).toContain('3 años');
    expect(contractLengthProblem('work', { ...dates, endsOn: '2040-01-01' })).toBeNull();
  });
});

describe('contrato de aprendizaje (B52)', () => {
  it('las etapas del aprendizaje caben en el contrato y los menores tienen menos horas', () => {
    const base = contractTermsSchema.parse({
      type: 'apprenticeship',
      workplace: LABOR.workplace,
      schedule: LABOR.schedule,
      institution: 'SENA',
      center: 'Centro de prueba',
      program: 'Análisis de software',
      level: 'technologist',
      training_mode: 'traditional',
      enrollment: '1234567',
      school_starts_on: '2027-01-01',
      school_ends_on: '2027-06-30',
      practice_starts_on: '2027-07-01',
      practice_ends_on: '2028-01-31',
      weekly_hours: '30',
      tutor_name: 'Tutor de Prueba',
      tutor_position: 'Líder técnico',
      practice_area: 'Desarrollo',
    });
    expect(termsProblem(base, YEAR)?.field).toBe('practice_ends_on');
    expect(termsProblem(base, { ...YEAR, endsOn: '2028-01-31' })).toBeNull();
    expect(maxApprenticeHours(16)).toBe(30);
    expect(maxApprenticeHours(17)).toBe(40);
  });
});

describe('formatos de los otrosíes (B52)', () => {
  it('solo el teletrabajo y el cargo o salario tienen formato oficial', () => {
    expect(amendmentFormatOf({ kind: 'position_salary' })).toBe('position');
    expect(amendmentFormatOf({ kind: 'work_mode', work_mode: 'telework' })).toBe('telework');
    expect(amendmentFormatOf({ kind: 'work_mode', work_mode: 'on_site' })).toBeNull();
    expect(amendmentFormatOf({ kind: 'extension' })).toBeNull();
  });

  it('un encargo dice hasta cuándo va', () => {
    const acting = { kind: 'position', change_kind: 'acting', manager: 'Director General' };
    expect(amendmentTermsSchema.safeParse(acting).success).toBe(false);
    const complete = { ...acting, acting_until: 'Hasta el 30/06/2027' };
    expect(amendmentTermsSchema.safeParse(complete).success).toBe(true);
  });
});
