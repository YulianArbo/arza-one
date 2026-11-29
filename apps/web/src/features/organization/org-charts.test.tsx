import type { OrgChart, OrgChartNode } from '@arza/contracts';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CORE_READER, POS_MANAGER, Screen, serveCore } from '../../test-support/core-fixtures';
import { json, renderWithApi } from '../../test-support/fake-api';
import { boxStyle, isDark } from './org-chart-box';
import { EdgeEditor, NodeEditor } from './org-chart-editor';
import { fromFlow, newBox, toFlow } from './org-chart-flow';
import { StructurePanel } from './structure-panel';

// Organigrama como diagrama (B49, E4): la conversión entre la vista guardada y el diagrama, el
// aspecto de las cajas, el panel para editar y las pestañas por vista. El diagrama de React Flow se
// reemplaza aquí por su lista para lectores de pantalla: jsdom no dibuja lienzos.

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/administracion/procesos-y-cargos',
}));

vi.mock('./org-chart-diagram', () => ({
  OrgChartDiagram: ({ chart }: { readonly chart: OrgChart }) => (
    <ul aria-label={`Cajas de ${chart.title}`}>
      {chart.nodes.map((node) => (
        <li key={node.key}>
          {[node.title, ...(chart.occupants[node.position_id ?? ''] ?? [])].join(' · ')}
        </li>
      ))}
    </ul>
  ),
}));

const CHART_ID = '01999a00-0000-7000-8000-00000000c501';

function box(key: string, overrides: Partial<OrgChartNode> = {}): OrgChartNode {
  return {
    key,
    kind: 'position',
    title: `Caja ${key}`,
    subtitle: null,
    code: null,
    icon: 'crown',
    fill_color: null,
    border_color: null,
    border_dashed: false,
    x: 10,
    y: 20,
    width: 200,
    height: 50,
    manual: 'ready',
    position_id: null,
    org_unit_id: null,
    ...overrides,
  };
}

const CHART: OrgChart = {
  id: CHART_ID,
  key: 'general',
  title: 'Organigrama general',
  sort_order: 0,
  version: 3,
  nodes: [box('a', { position_id: POS_MANAGER }), box('b', { kind: 'label', icon: null })],
  edges: [{ source: 'a', target: 'b', kind: 'functional' }],
  occupants: { [POS_MANAGER]: ['Ana Pérez'] },
  can_edit: true,
};

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('vista guardada y diagrama', () => {
  it('ida y vuelta conserva cajas, posiciones arrastradas y líneas', () => {
    const flow = toFlow(CHART, true);
    expect(flow.nodes[0]).toMatchObject({
      id: 'a',
      draggable: true,
      data: { occupants: ['Ana Pérez'] },
    });
    expect(flow.edges[0]?.style).toMatchObject({ strokeDasharray: '6 4' });
    const moved = flow.nodes.map((node) => ({ ...node, position: { x: 101.6, y: 7.2 } }));
    const saved = fromFlow('Organigrama general', moved, flow.edges);
    expect(saved.nodes[0]).toMatchObject({ key: 'a', x: 102, y: 7, position_id: POS_MANAGER });
    expect(saved.edges).toEqual(CHART.edges);
  });

  it('una caja nueva no repite la clave de otra', () => {
    const flow = toFlow({ ...CHART, nodes: [box('nueva-2')] }, true);
    expect(newBox(flow.nodes).key).toBe('nueva-3');
  });

  it('los fondos oscuros llevan texto claro y el borde punteado se respeta', () => {
    expect(isDark('#0D1B2A')).toBe(true);
    expect(isDark('#FFFFFF')).toBe(false);
    expect(isDark(null)).toBe(false);
    expect(boxStyle(box('c', { border_dashed: true }))).toMatchObject({ borderStyle: 'dashed' });
  });
});

describe('panel de edición', () => {
  it('cambia el título y el icono de la caja y la quita', async () => {
    const onChange = vi.fn();
    const onDelete = vi.fn();
    render(<NodeEditor node={box('a')} onChange={onChange} onDelete={onDelete} />);
    await userEvent.type(screen.getByLabelText('Título'), 'X');
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Caja aX' });
    await userEvent.selectOptions(screen.getByLabelText('Icono'), 'rocket');
    expect(onChange).toHaveBeenLastCalledWith({ icon: 'rocket' });
    await userEvent.selectOptions(screen.getByLabelText('Manual de funciones'), 'pending');
    expect(onChange).toHaveBeenLastCalledWith({ manual: 'pending' });
    await userEvent.click(screen.getByRole('button', { name: 'Quitar la caja' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('cambia una línea a funcional', async () => {
    const onKind = vi.fn();
    render(<EdgeEditor kind="hierarchical" onKind={onKind} onDelete={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText('Tipo de línea'), 'functional');
    expect(onKind).toHaveBeenCalledWith('functional');
  });
});

describe('pestañas del organigrama', () => {
  it('muestra una pestaña por vista con las personas de cada cargo', async () => {
    serveCore(CORE_READER, {
      'GET /v1/org-charts': () =>
        json({
          data: [
            {
              id: CHART_ID,
              key: 'general',
              title: 'Organigrama general',
              sort_order: 0,
              version: 3,
            },
          ],
        }),
      [`GET /v1/org-charts/${CHART_ID}`]: () => json(CHART),
    });
    renderWithApi(
      <Screen>
        <StructurePanel />
      </Screen>,
    );
    expect(await screen.findByRole('tab', { name: 'Organigrama general' })).toBeVisible();
    expect(await screen.findByText('Caja a · Ana Pérez')).toBeInTheDocument();
  });

  it('sin vistas cargadas, muestra los cargos por jefe directo', async () => {
    serveCore(CORE_READER);
    renderWithApi(
      <Screen>
        <StructurePanel />
      </Screen>,
    );
    expect(await screen.findByText(/El diagrama oficial todavía no está cargado/u)).toBeVisible();
  });
});
