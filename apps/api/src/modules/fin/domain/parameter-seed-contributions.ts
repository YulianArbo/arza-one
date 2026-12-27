import type { SeedParameter } from './parameter-seed-types.js';

/** Seguridad social, aportes y prestaciones. */
export const CONTRIBUTION_VALUES: readonly SeedParameter[] = [
  {
    key: 'SALUD_EMPLEADOR',
    label: 'Salud: aporte del empleador',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '8.5',
        from: '2026-01-01',
        basis:
          'Ley 1122 de 2007, art. 10. Exonerado por quien gana menos de diez salarios mínimos (Estatuto Tributario, art. 114-1).',
      },
    ],
  },
  {
    key: 'SALUD_TRABAJADOR',
    label: 'Salud: aporte del trabajador',
    group: 'social_security',
    unit: 'percent',
    values: [{ rate: '4', from: '2026-01-01', basis: 'Ley 1122 de 2007, art. 10.' }],
  },
  {
    key: 'PENSION_EMPLEADOR',
    label: 'Pensión: aporte del empleador',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '12',
        from: '2026-01-01',
        basis:
          'Ley 797 de 2003, art. 7. Revise la Ley 2381 de 2024, que empieza a regir el 01/04/2027.',
      },
    ],
  },
  {
    key: 'PENSION_TRABAJADOR',
    label: 'Pensión: aporte del trabajador',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '4',
        from: '2026-01-01',
        basis:
          'Ley 797 de 2003, art. 7. Revise la Ley 2381 de 2024, que empieza a regir el 01/04/2027.',
      },
    ],
  },
  {
    key: 'SOLIDARIDAD_PENSIONAL',
    label: 'Fondo de solidaridad pensional',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '1',
        from: '2026-01-01',
        basis:
          'Ley 797 de 2003, art. 7. Desde cuatro salarios mínimos; aumenta hasta el 2 % en salarios altos.',
      },
    ],
  },
  {
    key: 'ARL_CLASE_I',
    label: 'Riesgos laborales: clase I',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '0.522',
        from: '2026-01-01',
        basis:
          'Decreto 1772 de 1994, art. 13, compilado en el Decreto 1072 de 2015. Tarifa inicial de la clase.',
      },
    ],
  },
  {
    key: 'ARL_CLASE_II',
    label: 'Riesgos laborales: clase II',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '1.044',
        from: '2026-01-01',
        basis:
          'Decreto 1772 de 1994, art. 13, compilado en el Decreto 1072 de 2015. Tarifa inicial de la clase.',
      },
    ],
  },
  {
    key: 'ARL_CLASE_III',
    label: 'Riesgos laborales: clase III',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '2.436',
        from: '2026-01-01',
        basis:
          'Decreto 1772 de 1994, art. 13, compilado en el Decreto 1072 de 2015. Tarifa inicial de la clase.',
      },
    ],
  },
  {
    key: 'ARL_CLASE_IV',
    label: 'Riesgos laborales: clase IV',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '4.35',
        from: '2026-01-01',
        basis:
          'Decreto 1772 de 1994, art. 13, compilado en el Decreto 1072 de 2015. Tarifa inicial de la clase.',
      },
    ],
  },
  {
    key: 'ARL_CLASE_V',
    label: 'Riesgos laborales: clase V',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '6.96',
        from: '2026-01-01',
        basis:
          'Decreto 1772 de 1994, art. 13, compilado en el Decreto 1072 de 2015. Tarifa inicial de la clase.',
      },
    ],
  },
  {
    key: 'CAJA_COMPENSACION',
    label: 'Caja de compensación familiar',
    group: 'social_security',
    unit: 'percent',
    values: [{ rate: '4', from: '2026-01-01', basis: 'Ley 21 de 1982.' }],
  },
  {
    key: 'ICBF',
    label: 'ICBF',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '3',
        from: '2026-01-01',
        basis:
          'Ley 89 de 1988. Exonerado por quien gana menos de diez salarios mínimos (Estatuto Tributario, art. 114-1).',
      },
    ],
  },
  {
    key: 'SENA',
    label: 'SENA',
    group: 'social_security',
    unit: 'percent',
    values: [
      {
        rate: '2',
        from: '2026-01-01',
        basis:
          'Ley 21 de 1982. Exonerado por quien gana menos de diez salarios mínimos (Estatuto Tributario, art. 114-1).',
      },
    ],
  },
  {
    key: 'CESANTIAS',
    label: 'Cesantías por año trabajado',
    group: 'benefit',
    unit: 'days',
    values: [{ rate: '30', from: '2026-01-01', basis: 'Código Sustantivo del Trabajo, art. 249.' }],
  },
  {
    key: 'INTERESES_CESANTIAS',
    label: 'Intereses anuales sobre las cesantías',
    group: 'benefit',
    unit: 'percent',
    values: [{ rate: '12', from: '2026-01-01', basis: 'Ley 52 de 1975.' }],
  },
  {
    key: 'PRIMA_SERVICIOS',
    label: 'Prima de servicios por año trabajado',
    group: 'benefit',
    unit: 'days',
    values: [
      {
        rate: '30',
        from: '2026-01-01',
        basis:
          'Código Sustantivo del Trabajo, art. 306. La mitad en junio y la otra mitad en diciembre.',
      },
    ],
  },
  {
    key: 'VACACIONES',
    label: 'Vacaciones por año trabajado (días hábiles)',
    group: 'benefit',
    unit: 'days',
    values: [{ rate: '15', from: '2026-01-01', basis: 'Código Sustantivo del Trabajo, art. 186.' }],
  },
];
