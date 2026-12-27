import { describe, expect, it } from 'vitest';

import { fileExpiry } from './employee-file.js';
import { personalRecordSchema, saveRecordSchema } from './employee-record.js';
import { searchEmployeesSchema } from './employee-search.js';
import { socialSecurityRecordSchema } from './employee-social-security.js';

const PERSONAL = {
  id_issued_on: '2010-05-01',
  id_issued_at: 'Bogotá D.C.',
  birth_date: '1992-04-30',
  sex: 'F',
  nationality: 'Colombiana',
  address: 'Calle 1 # 2-3',
  municipality_code: '11001',
  personal_phone: '3001234567',
};

const DONE = { status: 'affiliated', entity: 'X1', affiliated_on: '2026-12-01' };
const SOCIAL = {
  health: DONE,
  pension: DONE,
  risk: { ...DONE, risk_class: 'I' },
  family: DONE,
  severance: DONE,
};

describe('ficha del colaborador', () => {
  it.each(['1020304050', '1.020.304.050', 'Ana Pérez', 'AB12345'])(
    'acepta buscar «%s»',
    (query) => {
      expect(searchEmployeesSchema.safeParse({ query }).success).toBe(true);
    },
  );

  it.each(['Ana', '123', 'A B', ' '])('pide más datos para «%s»', (query) => {
    expect(searchEmployeesSchema.safeParse({ query }).success).toBe(false);
  });

  it('los campos voluntarios no se exigen y el municipio sí', () => {
    const parsed = personalRecordSchema.parse(PERSONAL);
    expect(parsed).toMatchObject({ marital_status: null, military_status: null });
    const missing = { ...PERSONAL, municipality_code: undefined };
    expect(personalRecordSchema.safeParse(missing).success).toBe(false);
  });

  it('el documento no se expide antes de nacer', () => {
    const wrong = { ...PERSONAL, id_issued_on: '1990-01-01' };
    expect(personalRecordSchema.safeParse(wrong).success).toBe(false);
  });
});

describe('seguridad social de la ficha', () => {
  it('«Afiliado» pide entidad y fecha; «No aplica», su justificación', () => {
    expect(socialSecurityRecordSchema.safeParse(SOCIAL).success).toBe(true);
    const cases = [
      { ...SOCIAL, health: { status: 'affiliated', affiliated_on: '2026-12-01' } },
      { ...SOCIAL, family: { status: 'affiliated', entity: 'X1' } },
      { ...SOCIAL, risk: DONE },
      { ...SOCIAL, severance: { status: 'not_applicable' } },
      { ...SOCIAL, pension: { status: 'not_applicable', pensioner: true } },
    ];
    for (const value of cases) {
      expect(socialSecurityRecordSchema.safeParse(value).success).toBe(false);
    }
  });

  it('un régimen especial de salud no necesita EPS de la lista', () => {
    const health = {
      status: 'affiliated',
      affiliated_on: '2026-12-01',
      special_regime: 'Ecopetrol',
    };
    expect(socialSecurityRecordSchema.safeParse({ ...SOCIAL, health }).success).toBe(true);
  });
});

describe('historia de la ficha', () => {
  it('un curso pide sus horas y una referencia verificada, su resultado', () => {
    const id = '0190b0a0-0000-7000-8000-000000000001';
    const study = {
      id,
      level: 'course',
      title: 'Alturas',
      institution: 'SENA',
      finished_on: '2026-01-01',
    };
    const studies = (data: object) => ({ change: { section: 'studies', data: [data] } });
    expect(saveRecordSchema.safeParse(studies(study)).success).toBe(false);
    expect(saveRecordSchema.safeParse(studies({ ...study, hours: 40 })).success).toBe(true);
    const reference = {
      id,
      name: 'Luz Mora',
      type: 'work',
      relationship: 'Jefa',
      phone: '3001234567',
    };
    const data = { references: [{ ...reference, checked_on: '2026-12-01' }], background: [] };
    expect(saveRecordSchema.safeParse({ change: { section: 'references', data } }).success).toBe(
      false,
    );
  });

  it('un soporte avisa 30 días antes de vencer', () => {
    expect(fileExpiry(null, '2026-12-22')).toBeNull();
    expect(fileExpiry('2027-01-22', '2026-12-22')).toBeNull();
    expect(fileExpiry('2027-01-21', '2026-12-22')).toBe('soon');
    expect(fileExpiry('2026-12-22', '2026-12-22')).toBe('soon');
    expect(fileExpiry('2026-12-21', '2026-12-22')).toBe('expired');
  });
});
