import type { OrgChart, OrgChartNode } from '@arza/contracts';
import type * as ReactFlowModule from '@xyflow/react';
import type { ReactFlowProps } from '@xyflow/react';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { CORE_READER, Screen, serveCore } from '../../test-support/core-fixtures';
import { json, renderWithApi } from '../../test-support/fake-api';
import { OrgBox, type BoxNode } from './org-chart-box';
import { OrgChartDiagram } from './org-chart-diagram';
import type { Line } from './org-chart-flow';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/app/administracion/procesos-y-cargos',
}));

function TestFlow(props: ReactFlowProps<BoxNode, Line>) {
  return (
    <>
      {props.nodes?.map((node) => (
        <button
          key={node.id}
          type="button"
          onClick={(event) => {
            props.onNodeClick?.(event, node);
          }}
        >
          {node.data.box.title}
        </button>
      ))}
      {props.edges?.map((edge) => (
        <button
          key={edge.id}
          type="button"
          onClick={(event) => {
            props.onEdgeClick?.(event, edge);
          }}
        >
          Seleccionar línea
        </button>
      ))}
      <button
        type="button"
        onClick={() => {
          props.onConnect?.({ source: 'a', target: 'b', sourceHandle: null, targetHandle: null });
        }}
      >
        Unir cajas
      </button>
    </>
  );
}

vi.mock('@xyflow/react', async (importOriginal) => {
  const actual = await importOriginal<typeof ReactFlowModule>();
  return {
    ...actual,
    ReactFlow: TestFlow,
    Controls: () => null,
    Background: () => null,
    Handle: () => null,
  };
});

const chart: OrgChart = {
  id: '01999a00-0000-7000-8000-00000000c501',
  key: 'general',
  title: 'Organigrama general',
  version: 1,
  sort_order: 0,
  can_edit: true,
  occupants: {},
  nodes: [],
  edges: [],
};

const box: OrgChartNode = {
  key: 'a',
  title: 'Dirección',
  kind: 'label',
  code: null,
  subtitle: null,
  icon: null,
  fill_color: null,
  border_color: null,
  border_dashed: false,
  manual: null,
  position_id: null,
  org_unit_id: null,
  x: 0,
  y: 0,
  width: 180,
  height: 50,
};

function visual(node: OrgChartNode, occupants: string[] = [], editing = false) {
  return (
    <OrgBox
      id={node.key}
      type="orgBox"
      data={{ box: node, occupants, editing }}
      dragging={false}
      zIndex={0}
      selectable={editing}
      deletable={false}
      draggable={editing}
      selected={editing}
      isConnectable={editing}
      positionAbsoluteX={0}
      positionAbsoluteY={0}
    />
  );
}

it('muestra rótulos, cargos con ocupantes y unidades sin personas', () => {
  const { rerender } = render(visual(box));
  expect(screen.getByText('Dirección')).toBeVisible();
  rerender(
    visual(
      {
        ...box,
        kind: 'position',
        subtitle: 'Encargado',
        code: 'FT-GTH-096',
        manual: 'pending',
        icon: 'crown',
        fill_color: '#0D1B2A',
        border_color: '#000000',
      },
      ['Persona de prueba'],
      true,
    ),
  );
  expect(screen.getByText('Persona de prueba')).toBeVisible();
  expect(screen.getByText('FT-GTH-096')).toBeVisible();
  rerender(visual({ ...box, kind: 'unit', icon: 'crown' }));
  expect(screen.queryByText('Persona de prueba')).not.toBeInTheDocument();
  rerender(visual({ ...box, kind: 'position', manual: 'pending' }));
  expect(screen.getByText(/pendiente/iu)).toBeVisible();
});

function show(data = chart) {
  const calls = serveCore(CORE_READER, {
    [`PUT /v1/org-charts/${chart.id}`]: () => json({}),
  });
  renderWithApi(
    <Screen>
      <OrgChartDiagram chart={data} />
    </Screen>,
  );
  return calls;
}

it('permite agregar, editar y quitar una caja, y cancela los cambios locales', async () => {
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Editar diagrama' }));
  expect(screen.getByText('Elija una caja o una línea para editarla.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Agregar caja' }));
  await user.clear(screen.getByLabelText('Título'));
  await user.type(screen.getByLabelText('Título'), 'Responsable de revisión');
  await user.type(screen.getByLabelText('Detalle (opcional)'), 'Revisa los soportes');
  await user.clear(screen.getByLabelText('Detalle (opcional)'));
  await user.type(screen.getByLabelText('Código (opcional)'), 'REV-1');
  await user.clear(screen.getByLabelText('Código (opcional)'));
  await user.selectOptions(screen.getByLabelText('Tipo'), 'unit');
  await user.selectOptions(screen.getByLabelText('Icono'), '');
  await user.selectOptions(screen.getByLabelText('Manual de funciones'), '');
  expect(screen.getByLabelText('Título')).toHaveValue('Responsable de revisión');
  await user.click(screen.getByRole('button', { name: 'Quitar la caja' }));
  expect(screen.getByText('Elija una caja o una línea para editarla.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
});

it('muestra la vista para lectores y oculta los controles a quien solo consulta', () => {
  renderWithApi(<OrgChartDiagram chart={{ ...chart, can_edit: false }} />);
  expect(screen.getByRole('list', { name: 'Cajas de Organigrama general' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Editar diagrama' })).not.toBeInTheDocument();
});

it('permite clasificar y quitar una conexión del diagrama', async () => {
  const user = userEvent.setup();
  show({
    ...chart,
    nodes: [box, { ...box, key: 'b', title: 'Calidad' }],
  });
  await user.click(await screen.findByRole('button', { name: 'Dirección' }));
  expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Editar diagrama' }));
  await user.click(screen.getByRole('button', { name: 'Dirección' }));
  expect(screen.getByLabelText('Título')).toHaveValue('Dirección');
  await user.click(screen.getByRole('button', { name: 'Unir cajas' }));
  await user.click(screen.getByRole('button', { name: 'Seleccionar línea' }));
  await user.selectOptions(screen.getByLabelText('Tipo de línea'), 'functional');
  await user.click(screen.getByRole('button', { name: 'Seleccionar línea' }));
  expect(screen.getByLabelText('Tipo de línea')).toHaveValue('functional');
  await user.click(screen.getByRole('button', { name: 'Quitar la línea' }));
  expect(screen.queryByRole('button', { name: 'Seleccionar línea' })).not.toBeInTheDocument();
});

it('guarda el diagrama y vuelve a la vista de consulta', async () => {
  const user = userEvent.setup();
  const calls = show();
  await user.click(await screen.findByRole('button', { name: 'Editar diagrama' }));
  await user.click(screen.getByRole('button', { name: 'Agregar caja' }));
  await user.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByRole('button', { name: 'Editar diagrama' })).toBeVisible();
  expect(calls).toContainEqual(expect.objectContaining({ method: 'PUT' }));
});
