import type { SeedParameter } from './parameter-seed-types.js';

/** Impuestos, retenciones y UVT. */
export const TAX_VALUES: readonly SeedParameter[] = [
  {
    key: 'IVA_5',
    label: 'IVA del 5 %',
    group: 'vat',
    unit: 'percent',
    values: [{ rate: '5', from: '2026-01-01', basis: 'Estatuto Tributario, arts. 468-1 y 468-3.' }],
  },
  {
    key: 'RETEFUENTE_SOFTWARE',
    label: 'Retención: software, licencias y páginas web',
    group: 'withholding',
    unit: 'percent',
    values: [
      {
        rate: '3.5',
        from: '2026-01-01',
        basis:
          'Decreto 1625 de 2016, art. 1.2.4.3.1 (parágrafo de programas de informática). Beneficiarios que declaran renta.',
      },
    ],
  },
  {
    key: 'RETEFUENTE_HONORARIOS_PJ',
    label: 'Retención: honorarios a personas jurídicas',
    group: 'withholding',
    unit: 'percent',
    values: [{ rate: '11', from: '2026-01-01', basis: 'Decreto 1625 de 2016, art. 1.2.4.3.1.' }],
  },
  {
    key: 'RETEFUENTE_HONORARIOS_PN',
    label: 'Retención: honorarios a personas naturales',
    group: 'withholding',
    unit: 'percent',
    values: [
      {
        rate: '10',
        from: '2026-01-01',
        basis:
          'Decreto 1625 de 2016, art. 1.2.4.3.1. Sube al 11 % si el contrato o los pagos del año superan 3.300 UVT.',
      },
    ],
  },
  {
    key: 'RETEFUENTE_SERVICIOS',
    label: 'Retención: servicios en general',
    group: 'withholding',
    unit: 'percent',
    values: [
      {
        rate: '4',
        from: '2026-01-01',
        basis: 'Decreto 1625 de 2016, art. 1.2.4.4.14. Beneficiarios que declaran renta.',
      },
    ],
  },
  {
    key: 'RETEFUENTE_COMPRAS',
    label: 'Retención: compras y otros ingresos',
    group: 'withholding',
    unit: 'percent',
    values: [
      {
        rate: '2.5',
        from: '2026-01-01',
        basis: 'Decreto 1625 de 2016, art. 1.2.4.9.1. Beneficiarios que declaran renta.',
      },
    ],
  },
  {
    key: 'RETEFUENTE_ARRIENDO_INMUEBLE',
    label: 'Retención: arrendamiento de inmuebles',
    group: 'withholding',
    unit: 'percent',
    values: [{ rate: '3.5', from: '2026-01-01', basis: 'Decreto 1625 de 2016, art. 1.2.4.10.6.' }],
  },
  {
    key: 'BASE_RETENCION_SERVICIOS',
    label: 'Base mínima de retención en servicios',
    group: 'withholding',
    unit: 'uvt',
    values: [
      {
        rate: '2',
        from: '2026-07-01',
        basis:
          'Decreto 1625 de 2016, art. 1.2.4.4.1, modificado por el Decreto 572 de 2025. Estuvo suspendido entre mayo y junio de 2026.',
      },
    ],
  },
  {
    key: 'BASE_RETENCION_COMPRAS',
    label: 'Base mínima de retención en compras',
    group: 'withholding',
    unit: 'uvt',
    values: [
      {
        rate: '10',
        from: '2026-07-01',
        basis:
          'Decreto 1625 de 2016, art. 1.2.4.9.1, literal i), modificado por el Decreto 572 de 2025. Estuvo suspendido entre mayo y junio de 2026.',
      },
    ],
  },
  {
    key: 'RETEIVA',
    label: 'Retención de IVA',
    group: 'withholding',
    unit: 'percent',
    values: [
      {
        rate: '15',
        from: '2026-01-01',
        basis: 'Estatuto Tributario, art. 437-1. Porcentaje sobre el valor del IVA.',
      },
    ],
  },
  {
    key: 'RENTA_GENERAL',
    label: 'Renta de personas jurídicas',
    group: 'income',
    unit: 'percent',
    values: [{ rate: '35', from: '2026-01-01', basis: 'Estatuto Tributario, art. 240.' }],
  },
  {
    key: 'RENTA_SOBRETASA',
    label: 'Sobretasa de renta 2027 y 2028',
    group: 'income',
    unit: 'percent',
    values: [
      {
        rate: '5',
        from: '2027-01-01',
        basis:
          'Solo si la renta líquida gravable llega a 38.000 UVT. Texto de la ley por verificar: Ley 2646 de 2026, sancionada el 24/12/2026.',
        tentative: true,
      },
    ],
  },
  {
    key: 'AUTORRETENCION_RENTA',
    label: 'Autorretención de renta (CIIU 6201 y 6202)',
    group: 'income',
    unit: 'percent',
    values: [
      {
        rate: '1.1',
        from: '2026-07-01',
        basis:
          'Decreto 1625 de 2016, art. 1.2.6.8, modificado por el Decreto 572 de 2025. La demanda de nulidad sigue abierta.',
      },
    ],
  },
  {
    key: 'ICA_BOGOTA',
    label: 'ICA de Bogotá (CIIU 6201)',
    group: 'municipal',
    unit: 'per_thousand',
    values: [
      {
        rate: '9.66',
        from: '2026-01-01',
        basis:
          'Tarifa anterior al Acuerdo Distrital 1084 de 2026. Tomada de una fuente secundaria: verifíquela en la Secretaría Distrital de Hacienda.',
        tentative: true,
      },
      {
        rate: '10',
        from: '2027-01-01',
        basis:
          'Acuerdo Distrital 1084 de 2026, art. 21. Rige en 2027 para quien declara cada año y desde noviembre de 2026 para quien declara cada bimestre. Fuente secundaria: verifíquela en la Secretaría Distrital de Hacienda.',
        tentative: true,
      },
    ],
  },
  {
    key: 'AVISOS_TABLEROS',
    label: 'Avisos y tableros',
    group: 'municipal',
    unit: 'percent',
    values: [
      {
        rate: '15',
        from: '2026-01-01',
        basis:
          'Ley 14 de 1983, art. 37. Porcentaje sobre el ICA; solo si hay avisos en espacio público. Confirme la tarifa de Bogotá.',
        tentative: true,
      },
    ],
  },
  {
    key: 'GMF',
    label: 'Gravamen a los movimientos financieros',
    group: 'other_tax',
    unit: 'per_thousand',
    values: [{ rate: '4', from: '2026-01-01', basis: 'Estatuto Tributario, art. 872.' }],
  },
  {
    key: 'UVT',
    label: 'Unidad de valor tributario (UVT)',
    group: 'reference',
    unit: 'cop',
    annual: true,
    values: [
      {
        rate: '52374',
        from: '2026-01-01',
        basis: 'Estatuto Tributario, art. 868. Resolución de la DIAN para 2026.',
      },
      {
        rate: '55673',
        from: '2027-01-01',
        basis: 'Proyecto de resolución de la DIAN del 25/11/2026. Falta la resolución definitiva.',
        tentative: true,
      },
    ],
  },
];
