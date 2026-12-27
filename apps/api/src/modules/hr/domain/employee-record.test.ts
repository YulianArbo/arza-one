import { describe, expect, it } from 'vitest';

import {
  ageOn,
  experienceMonths,
  isMinorOn,
  riskCoverageStart,
  riskProblem,
} from './employee-record.js';

const PLAIN = {
  entity: 'X',
  affiliated_on: '2026-12-01',
  coverage_starts_on: null,
  justification: null,
  support_file_id: null,
} as const;

function record(risk: object) {
  const affiliated = { ...PLAIN, status: 'affiliated' as const };
  return {
    health: { ...affiliated, special_regime: null },
    pension: { ...affiliated, pensioner: false },
    risk: { ...affiliated, risk_class: 'I' as const, late_justification: null, ...risk },
    family: affiliated,
    severance: affiliated,
    voluntary_plan: null,
  };
}

describe('edad', () => {
  it('cumple años el mismo día, no antes', () => {
    expect(ageOn('2008-12-23', '2026-12-22')).toBe(17);
    expect(ageOn('2008-12-22', '2026-12-22')).toBe(18);
    expect(isMinorOn('2008-12-23', '2026-12-22')).toBe(true);
  });
});

describe('ARL', () => {
  it('cubre desde el día siguiente, también al cambiar de mes', () => {
    expect(riskCoverageStart('2026-12-31')).toBe('2027-01-01');
  });

  it('impide vincular sin afiliación o si la cobertura empieza después del ingreso', () => {
    expect(riskProblem(null, '2026-12-02')).toMatch(/Registre la afiliación/u);
    expect(riskProblem(record({ status: 'pending' }), '2026-12-02')).toMatch(/Registre/u);
    expect(riskProblem(record({}), '2026-12-02')).toBeNull();
    expect(riskProblem(record({}), '2026-12-01')).toMatch(/al menos un día antes/u);
  });

  it('una justificación o «No aplica» deja continuar', () => {
    expect(riskProblem(record({ late_justification: 'Ingreso urgente' }), '2026-12-01')).toBeNull();
    expect(riskProblem(record({ status: 'not_applicable' }), '2026-12-01')).toBeNull();
  });
});

describe('experiencia', () => {
  it('no cuenta dos veces los periodos que se cruzan y llega hasta hoy en el actual', () => {
    const jobs = [
      { starts_on: '2024-01-01', ends_on: '2024-12-31' },
      { starts_on: '2024-07-01', ends_on: '2025-06-30' },
      { starts_on: '2024-08-01', ends_on: '2024-09-30' },
      { starts_on: '2026-01-01', ends_on: null },
    ];
    expect(experienceMonths(jobs, '2026-06-30')).toBe(24);
    expect(experienceMonths([], '2026-06-30')).toBe(0);
  });
});
