import type { SeedParameter } from './parameter-seed-types.js';

/** Salarios, jornada, horas extras y recargos. */
export const LABOR_VALUES: readonly SeedParameter[] = [
  {
    key: 'SALARIO_MINIMO',
    label: 'Salario mínimo mensual (SMMLV)',
    group: 'salary',
    unit: 'cop',
    annual: true,
    values: [
      { rate: '1750905', from: '2026-01-01', basis: 'Decreto 1469 de 2025.' },
      { rate: '1927746', from: '2027-01-01', basis: 'Decreto 1985 de 2026.' },
    ],
  },
  {
    key: 'AUXILIO_TRANSPORTE',
    label: 'Auxilio de transporte mensual',
    group: 'salary',
    unit: 'cop',
    annual: true,
    values: [
      {
        rate: '249095',
        from: '2026-01-01',
        basis: 'Decreto 1470 de 2025. Para quien gana hasta dos salarios mínimos.',
      },
      {
        rate: '294254',
        from: '2027-01-01',
        basis: 'Decreto 1986 de 2026. Para quien gana hasta dos salarios mínimos.',
      },
    ],
  },
  {
    key: 'SALARIO_INTEGRAL_BASE',
    label: 'Salario integral: base mínima',
    group: 'salary',
    unit: 'smmlv',
    values: [
      {
        rate: '10',
        from: '2026-01-01',
        basis: 'Código Sustantivo del Trabajo, art. 132. Se le suma el factor prestacional.',
      },
    ],
  },
  {
    key: 'SALARIO_INTEGRAL_FACTOR',
    label: 'Salario integral: factor prestacional mínimo',
    group: 'salary',
    unit: 'percent',
    values: [{ rate: '30', from: '2026-01-01', basis: 'Código Sustantivo del Trabajo, art. 132.' }],
  },
  {
    key: 'JORNADA_SEMANAL',
    label: 'Jornada máxima semanal',
    group: 'workday',
    unit: 'hours',
    values: [
      {
        rate: '42',
        from: '2026-07-15',
        basis: 'Código Sustantivo del Trabajo, art. 161; Ley 2101 de 2021.',
      },
    ],
  },
  {
    key: 'HORAS_EXTRA_DIA',
    label: 'Máximo de horas extras al día',
    group: 'workday',
    unit: 'hours',
    values: [
      {
        rate: '2',
        from: '2026-01-01',
        basis:
          'Ley 2466 de 2025, art. 13, según la Circular 101 de 2025 del Ministerio del Trabajo.',
      },
    ],
  },
  {
    key: 'HORAS_EXTRA_SEMANA',
    label: 'Máximo de horas extras a la semana',
    group: 'workday',
    unit: 'hours',
    values: [
      {
        rate: '12',
        from: '2026-01-01',
        basis:
          'Ley 2466 de 2025, art. 13, según la Circular 101 de 2025 del Ministerio del Trabajo.',
      },
    ],
  },
  {
    key: 'HORA_EXTRA_DIURNA',
    label: 'Recargo por hora extra diurna',
    group: 'surcharge',
    unit: 'percent',
    values: [{ rate: '25', from: '2026-01-01', basis: 'Código Sustantivo del Trabajo, art. 168.' }],
  },
  {
    key: 'HORA_EXTRA_NOCTURNA',
    label: 'Recargo por hora extra nocturna',
    group: 'surcharge',
    unit: 'percent',
    values: [{ rate: '75', from: '2026-01-01', basis: 'Código Sustantivo del Trabajo, art. 168.' }],
  },
  {
    key: 'RECARGO_NOCTURNO',
    label: 'Recargo nocturno (7 p. m. a 6 a. m.)',
    group: 'surcharge',
    unit: 'percent',
    values: [
      {
        rate: '35',
        from: '2026-01-01',
        basis: 'Código Sustantivo del Trabajo, arts. 160 y 168; Ley 2466 de 2025, art. 10.',
      },
    ],
  },
  {
    key: 'RECARGO_DOMINICAL_FESTIVO',
    label: 'Recargo por domingo o festivo',
    group: 'surcharge',
    unit: 'percent',
    values: [
      {
        rate: '90',
        from: '2026-07-01',
        basis:
          'Código Sustantivo del Trabajo, art. 179; Ley 2466 de 2025, art. 14 (aumento gradual).',
      },
      {
        rate: '100',
        from: '2027-07-01',
        basis:
          'Código Sustantivo del Trabajo, art. 179; Ley 2466 de 2025, art. 14 (aumento gradual).',
      },
    ],
  },
];
