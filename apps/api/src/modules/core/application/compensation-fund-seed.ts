import type { SeedCatalog } from './seed-catalog.js';

// Cajas de compensación con su NIT, departamento y medida vigente, como las publica la UGPP.

export const COMPENSATION_FUNDS: SeedCatalog = {
  key: 'hr_family_compensation_funds',
  name: 'Cajas de compensación familiar',
  description: 'Caja a la que se afilia el colaborador, según el departamento donde trabaja.',
  source: { name: 'UGPP, listado de cajas de compensación 2026', date: '2026-01-31' },
  items: [
    [
      'CAFAMAZ',
      'Cafamaz · Caja de Compensación Familiar del Amazonas',
      { nit: '800003122', regime: 'Amazonas' },
    ],
    [
      'COMFAMA',
      'Comfama · Caja de Compensación Familiar de Antioquia',
      { nit: '890900841', regime: 'Antioquia' },
    ],
    [
      'COMFENALCO_ANT',
      'Comfenalco Antioquia · Caja de Compensación Familiar Comfenalco Antioquia',
      { nit: '890900842', regime: 'Antioquia', note: 'Intervención total' },
    ],
    [
      'COMFIAR',
      'Comfiar · Caja de Compensación Familiar de Arauca',
      { nit: '800219488', regime: 'Arauca', note: 'Intervención total' },
    ],
    [
      'CAJASAI',
      'Cajasai · Caja de Compensación Familiar de San Andrés y Providencia Islas',
      { nit: '892400320', regime: 'San Andrés' },
    ],
    [
      'COMBARRANQUILLA',
      'Combarranquilla · Caja de Compensación Familiar de Barranquilla',
      { nit: '890102002', regime: 'Atlántico' },
    ],
    [
      'CAJACOPI',
      'Cajacopi · Caja de Compensación Familiar Cajacopi Atlántico',
      { nit: '890102044', regime: 'Atlántico' },
    ],
    [
      'COMFAMILIAR_ATL',
      'Comfamiliar Atlántico · Caja de Compensación Familiar Comfamiliar Atlántico',
      { nit: '890101994', regime: 'Atlántico' },
    ],
    [
      'COMFENALCO_CTG',
      'Comfenalco Cartagena · Caja de Compensación Familiar de Fenalco-Andi Comfenalco Cartagena',
      { nit: '890480023', regime: 'Bolívar' },
    ],
    [
      'COMFAMILIAR_CTG',
      'Comfamiliar Cartagena · Caja de Compensación Familiar de Cartagena y Bolívar',
      { nit: '890480110', regime: 'Bolívar', note: 'Intervención total' },
    ],
    [
      'COMFABOY',
      'Comfaboy · Caja de Compensación Familiar de Boyacá',
      { nit: '891800213', regime: 'Boyacá' },
    ],
    [
      'CONFA',
      'Confa · Caja de Compensación Familiar de Caldas',
      { nit: '890806490', regime: 'Caldas' },
    ],
    [
      'COMFACA',
      'Comfaca · Caja de Compensación Familiar del Caquetá',
      { nit: '891190047', regime: 'Caquetá', note: 'Intervención parcial' },
    ],
    [
      'COMFACASANARE',
      'Comfacasanare · Caja de Compensación Familiar del Casanare',
      { nit: '844003392', regime: 'Casanare' },
    ],
    [
      'COMFACAUCA',
      'Comfacauca · Caja de Compensación Familiar del Cauca',
      { nit: '891500182', regime: 'Cauca' },
    ],
    [
      'COMFACESAR',
      'Comfacesar · Caja de Compensación Familiar del Cesar',
      { nit: '892399989', regime: 'Cesar', note: 'Medida cautelar de vigilancia especial' },
    ],
    [
      'COMFACHOCO',
      'Comfachocó · Caja de Compensación Familiar del Chocó',
      { nit: '891600091', regime: 'Chocó' },
    ],
    [
      'COMFACOR',
      'Comfacor · Caja de Compensación Familiar de Córdoba',
      { nit: '891080005', regime: 'Córdoba', note: 'Intervención total' },
    ],
    [
      'COLSUBSIDIO',
      'Colsubsidio · Caja Colombiana de Subsidio Familiar',
      { nit: '860007336', regime: 'Cundinamarca' },
    ],
    [
      'CAFAM',
      'Cafam · Caja de Compensación Familiar Cafam',
      { nit: '860013570', regime: 'Cundinamarca' },
    ],
    [
      'COMPENSAR',
      'Compensar · Caja de Compensación Familiar Compensar',
      { nit: '860066942', regime: 'Cundinamarca' },
    ],
    [
      'COMFACUNDI',
      'Comfacundi · Caja de Compensación Familiar de Cundinamarca',
      { nit: '860045904', regime: 'Cundinamarca' },
    ],
    [
      'COMCAJA',
      'Comcaja · Caja de Compensación Familiar Campesina',
      { nit: '800231969', regime: 'Cundinamarca', note: 'Intervención parcial' },
    ],
    [
      'COMFAGUAJIRA',
      'Comfaguajira · Caja de Compensación Familiar de La Guajira',
      { nit: '892115006', regime: 'La Guajira', note: 'Intervención total' },
    ],
    [
      'COMFAMILIAR_HUILA',
      'Comfamiliar Huila · Caja de Compensación Familiar del Huila',
      { nit: '891180008', regime: 'Huila', note: 'Intervención total' },
    ],
    [
      'CAJAMAG',
      'Cajamag · Caja de Compensación Familiar del Magdalena',
      { nit: '891780093', regime: 'Magdalena' },
    ],
    [
      'COFREM',
      'Cofrem · Caja de Compensación Familiar Regional del Meta',
      { nit: '892000146', regime: 'Meta' },
    ],
    [
      'COMFAMILIAR_NARINO',
      'Comfamiliar Nariño · Caja de Compensación Familiar de Nariño',
      { nit: '891200208', regime: 'Nariño', note: 'Intervención total' },
    ],
    [
      'COMFANORTE',
      'Comfanorte · Caja de Compensación Familiar del Norte de Santander',
      { nit: '890500516', regime: 'Norte de Santander', note: 'Intervención total' },
    ],
    [
      'COMFAORIENTE',
      'Comfaoriente · Caja de Compensación Familiar del Oriente Colombiano',
      { nit: '890500675', regime: 'Norte de Santander' },
    ],
    [
      'COMFAMILIAR_PUT',
      'Comfamiliar Putumayo · Caja de Compensación Familiar del Putumayo',
      { nit: '891200337', regime: 'Putumayo' },
    ],
    [
      'COMFENALCO_QUINDIO',
      'Comfenalco Quindío · Caja de Compensación Familiar de Fenalco Quindío',
      { nit: '890000381', regime: 'Quindío' },
    ],
    [
      'COMFAMILIAR_RIS',
      'Comfamiliar Risaralda · Caja de Compensación Familiar de Risaralda',
      { nit: '891480000', regime: 'Risaralda', note: 'Intervención parcial' },
    ],
    [
      'COMFENALCO_SANTANDER',
      'Comfenalco Santander · Caja de Compensación Familiar Comfenalco Santander',
      { nit: '890201578', regime: 'Santander' },
    ],
    [
      'CAJASAN',
      'Cajasan · Caja Santandereana de Subsidio Familiar',
      { nit: '890200106', regime: 'Santander' },
    ],
    [
      'CAFABA',
      'Cafaba · Caja de Compensación Familiar de Barrancabermeja',
      { nit: '890270275', regime: 'Santander', note: 'Intervención total' },
    ],
    [
      'COMFASUCRE',
      'Comfasucre · Caja de Compensación Familiar de Sucre',
      { nit: '892200015', regime: 'Sucre' },
    ],
    [
      'CAFASUR',
      'Cafasur · Caja de Compensación Familiar del Sur del Tolima',
      { nit: '890704737', regime: 'Tolima' },
    ],
    [
      'COMFENALCO_TOLIMA',
      'Comfenalco Tolima · Caja de Compensación Familiar de Fenalco del Tolima',
      { nit: '890700148', regime: 'Tolima' },
    ],
    [
      'COMFATOLIMA',
      'Comfatolima · Caja de Compensación Familiar del Tolima',
      { nit: '800211025', regime: 'Tolima' },
    ],
    [
      'COMFENALCO_VALLE',
      'Comfenalco Valle · Caja de Compensación Familiar del Valle del Cauca Comfenalco Valle de la Gente',
      { nit: '890303093', regime: 'Valle del Cauca' },
    ],
    [
      'COMFANDI',
      'Comfandi · Caja de Compensación Familiar del Valle del Cauca Comfamiliar Andi',
      { nit: '890303208', regime: 'Valle del Cauca' },
    ],
  ],
};
