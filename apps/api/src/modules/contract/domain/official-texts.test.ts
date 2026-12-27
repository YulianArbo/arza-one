import { DATA_ROLES } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { officialContext, type OfficialContract } from './official-texts.js';

const contract = (overrides: Partial<OfficialContract>): OfficialContract => ({
  templateCode: 'CT-COM-003',
  title: 'Acuerdo ficticio',
  renewal: 'none',
  signedOn: '2026-12-05',
  values: {},
  clauses: [],
  ...overrides,
});

describe('variables del Word oficial', () => {
  it('pone cada cláusula en su lugar y numera las agregadas después de la última', () => {
    const context = officialContext(
      contract({
        clauses: [
          { clauseKey: 'ct-com-003-01', title: 'Objeto', body: 'Texto uno' },
          { clauseKey: null, title: 'Sede', body: 'Texto propio' },
          { clauseKey: 'ct-com-003-02', title: 'Vigencia', body: 'Texto dos' },
        ],
      }),
    );
    expect(context).toMatchObject({
      t01: 'Objeto',
      c01: 'Texto uno',
      c02: 'Texto dos',
      adicionales: [{ ordinal: 'TERCERA', titulo: 'SEDE', texto: 'Texto propio' }],
      renovacion: 'Sin renovación',
      firma_dia: '5',
      firma_mes: 'diciembre',
      firma_anio: '2026',
    });
  });

  it('un dato opcional vacío sale como «No aplica» y las fechas, como se leen', () => {
    const context = officialContext(
      contract({
        templateCode: 'OS-COM-001',
        values: { fecha_contrato_marco: '2026-11-03', entregables: 'Un módulo' },
      }),
    );
    expect(context).toMatchObject({
      fecha_contrato_marco: '03/11/2026',
      entregables: 'Un módulo',
    });
    expect(officialContext(contract({ templateCode: 'CT-COM-001' }))['anexos']).toBe('No aplica');
  });
});

describe('papeles en la transmisión de datos', () => {
  it('en la transmisión de datos, la empresa ocupa el lugar que le corresponde', () => {
    const values = { empresa_razon_social: 'Empresa Ficticia', cliente_nombre: 'Tercero Ficticio' };
    const as = (papel_empresa: string) =>
      officialContext(
        contract({ templateCode: 'CT-DG-001', values: { ...values, papel_empresa } }),
      );
    expect(as(DATA_ROLES.controller)).toMatchObject({
      papel_empresa: 'RESPONSABLE',
      responsable_nombre: 'Empresa Ficticia',
      encargado_nombre: 'Tercero Ficticio',
    });
    expect(as(DATA_ROLES.processor)).toMatchObject({
      papel_empresa: 'ENCARGADO',
      responsable_nombre: 'Tercero Ficticio',
      encargado_nombre: 'Empresa Ficticia',
    });
  });
});
