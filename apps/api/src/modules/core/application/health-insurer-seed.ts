import type { SeedCatalog } from './seed-catalog.js';

// EPS con su código, NIT y régimen, como las publica el Ministerio de Salud.

export const HEALTH_INSURERS: SeedCatalog = {
  key: 'hr_health_insurers',
  name: 'EPS',
  description: 'Entidades promotoras de salud a las que se afilia el colaborador.',
  source: { name: 'Ministerio de Salud, listado de EPS por régimen', date: '2025-06-05' },
  items: [
    [
      'EPS042',
      'Coosalud EPS-S',
      { nit: '900226715', official_code: 'EPS042/ESS024', regime: 'Contributivo y subsidiado' },
    ],
    [
      'EPS037',
      'Nueva EPS',
      { nit: '900156264', official_code: 'EPS037/EPSS41', regime: 'Contributivo y subsidiado' },
    ],
    [
      'EPS048',
      'Mutual SER',
      { nit: '806008394', official_code: 'EPS048/ESS207', regime: 'Contributivo y subsidiado' },
    ],
    [
      'EPS046',
      'Salud MIA',
      { nit: '900914254', official_code: 'EPS046', regime: 'Contributivo y subsidiado' },
    ],
    [
      'EPS001',
      'Aliansalud EPS',
      {
        nit: '830113831',
        official_code: 'EPS001',
        regime: 'Contributivo',
        note: 'Retiró el régimen subsidiado: Resolución Supersalud 2026310010001155-6 del 20/02/2026',
      },
    ],
    [
      'EPS002',
      'Salud Total EPS S.A.',
      { nit: '800130907', official_code: 'EPS002', regime: 'Contributivo' },
    ],
    [
      'EPS005',
      'EPS Sanitas',
      { nit: '800251440', official_code: 'EPS005', regime: 'Contributivo' },
    ],
    ['EPS010', 'EPS Sura', { nit: '800088702', official_code: 'EPS010', regime: 'Contributivo' }],
    ['EPS017', 'Famisanar', { nit: '830003564', official_code: 'EPS017', regime: 'Contributivo' }],
    [
      'EPS018',
      'Servicio Occidental de Salud EPS SOS',
      { nit: '805001157', official_code: 'EPS018', regime: 'Contributivo' },
    ],
    [
      'EPS012',
      'Comfenalco Valle',
      { nit: '890303093', official_code: 'EPS012', regime: 'Contributivo' },
    ],
    [
      'EPS008',
      'Compensar EPS',
      { nit: '860066942', official_code: 'EPS008', regime: 'Contributivo' },
    ],
    [
      'EAS016',
      'EPM - Empresas Públicas de Medellín',
      { nit: '890904996', official_code: 'EAS016', regime: 'Contributivo' },
    ],
    [
      'EAS027',
      'Fondo de Pasivo Social de Ferrocarriles Nacionales de Colombia',
      { nit: '800112806', official_code: 'EAS027', regime: 'Contributivo' },
    ],
    [
      'CCF055',
      'Cajacopi Atlántico',
      { nit: '890102044', official_code: 'CCF055', regime: 'Subsidiado' },
    ],
    ['EPS025', 'Capresoca', { nit: '891856000', official_code: 'EPS025', regime: 'Subsidiado' }],
    ['CCF102', 'Comfachocó', { nit: '891600091', official_code: 'CCF102', regime: 'Subsidiado' }],
    ['CCF050', 'Comfaoriente', { nit: '890500675', official_code: 'CCF050', regime: 'Subsidiado' }],
    [
      'CCF033',
      'EPS Familiar de Colombia',
      { nit: '901543761', official_code: 'CCF033', regime: 'Subsidiado' },
    ],
    ['ESS062', 'Asmet Salud', { nit: '900935126', official_code: 'ESS062', regime: 'Subsidiado' }],
    [
      'ESS118',
      'Emssanar E.S.S.',
      { nit: '901021565', official_code: 'ESS118', regime: 'Subsidiado' },
    ],
    [
      'EPSS34',
      'Capital Salud EPS-S',
      { nit: '900298372', official_code: 'EPSS34', regime: 'Subsidiado' },
    ],
    [
      'EPSS40',
      'Savia Salud EPS',
      { nit: '900604350', official_code: 'EPSS40', regime: 'Subsidiado' },
    ],
    [
      'EPSI01',
      'Dusakawi EPSI',
      { nit: '824001398', official_code: 'EPSI01', regime: 'Subsidiado' },
    ],
    [
      'EPSI03',
      'Asociación Indígena del Cauca EPSI',
      { nit: '817001773', official_code: 'EPSI03', regime: 'Subsidiado' },
    ],
    [
      'EPSI04',
      'Anas Wayuu EPSI',
      { nit: '839000495', official_code: 'EPSI04', regime: 'Subsidiado' },
    ],
    [
      'EPSI05',
      'Mallamas EPSI',
      { nit: '837000084', official_code: 'EPSI05', regime: 'Subsidiado' },
    ],
    [
      'EPSI06',
      'Pijaos Salud EPSI',
      { nit: '809008362', official_code: 'EPSI06', regime: 'Subsidiado' },
    ],
    [
      'REGESP',
      'Régimen especial o de excepción',
      { note: 'Fuerzas Militares y Policía, Magisterio, Ecopetrol y universidades públicas' },
    ],
  ],
};
