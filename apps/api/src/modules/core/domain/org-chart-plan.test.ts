import type { OrgChartNode } from '@arza/contracts';
import { describe, expect, it } from 'vitest';

import { comparableName, planStructure, type ChartView } from './org-chart-plan.js';

// Plan de la estructura que se deduce del organigrama (B49, E4): procesos y áreas, cargos con su
// jefe por las líneas jerárquicas, el líder de cada gerencia y el enlace de cada caja.

function node(
  key: string,
  kind: OrgChartNode['kind'],
  title: string,
  code: string | null = null,
): OrgChartNode {
  return {
    key,
    kind,
    title,
    code,
    subtitle: null,
    icon: null,
    fill_color: null,
    border_color: null,
    border_dashed: false,
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    manual: kind === 'position' ? 'ready' : null,
    position_id: null,
    org_unit_id: null,
  };
}

const GENERAL: ChartView = {
  key: 'general',
  processCode: null,
  nodes: [
    node('a', 'governance', 'Asamblea'),
    node('d', 'position', 'Director General (CEO) — Representante Legal', 'FT-GTH-002'),
    node('s', 'position', 'Consultor', 'FT-GTH-014'),
    node('p', 'process', 'Gerencia de Pruebas', 'TST'),
    node('u', 'unit', 'Unidad de Pruebas', 'TST-1'),
  ],
  edges: [
    { source: 'a', target: 'd', kind: 'hierarchical' },
    { source: 'd', target: 's', kind: 'functional' },
    { source: 'd', target: 'p', kind: 'hierarchical' },
    { source: 'p', target: 'u', kind: 'hierarchical' },
  ],
};

const PROCESS: ChartView = {
  key: 'tst',
  processCode: 'TST',
  nodes: [
    node('m', 'position', 'Gerente de Pruebas', 'FT-GTH-900'),
    node('u', 'unit', 'Unidad de Pruebas', 'TST-1'),
    node('x', 'position', 'Analista', 'FT-GTH-901'),
  ],
  edges: [
    { source: 'm', target: 'u', kind: 'hierarchical' },
    { source: 'u', target: 'x', kind: 'hierarchical' },
  ],
};

describe('plan de la estructura del organigrama (B49)', () => {
  it('compara nombres sin tildes, paréntesis ni lo que va después del guion largo', () => {
    expect(comparableName('Director General (CEO) — Representante Legal')).toBe('director general');
    expect(comparableName('Coordinador de Calidad e Innovación (ISO Lead)')).toBe(
      'coordinador de calidad e innovacion',
    );
  });

  it('sin vistas no hay nada que crear', () => {
    expect(planStructure([])).toEqual({ units: [], positions: [], links: [] });
  });

  it('deduce procesos, áreas, cargos con su jefe y el líder de cada gerencia', () => {
    const plan = planStructure([GENERAL, PROCESS]);
    expect(plan.units.map((unit) => `${unit.code}<${unit.parentCode ?? '-'}`)).toEqual([
      'DG<-',
      'TST<-',
      'TST-1<TST',
    ]);
    const byName = new Map(plan.positions.map((p) => [p.name, p]));
    const director = byName.get('Director General (CEO) — Representante Legal');
    expect(director).toMatchObject({ unitCode: 'DG', bossRef: null, leads: 'DG', leader: true });
    expect(byName.get('Consultor')).toMatchObject({ unitCode: 'DG', bossRef: director?.ref });
    const manager = byName.get('Gerente de Pruebas');
    expect(manager).toMatchObject({ unitCode: 'TST', bossRef: director?.ref, leads: 'TST' });
    expect(byName.get('Analista')).toMatchObject({ unitCode: 'TST-1', bossRef: manager?.ref });
    const processBox = plan.links.find((l) => l.view === 'general' && l.node === 'p');
    expect(processBox).toMatchObject({ unitCode: 'TST', positionRef: manager?.ref });
  });
});
