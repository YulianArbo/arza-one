'use client';

import { ORG_CHART_MANUAL_STATES, type OrgChartNode } from '@arza/contracts';
import { cn } from '@arza/ui';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import type { CSSProperties, JSX } from 'react';

import { ORG_CHART_ICON_COMPONENTS } from './org-chart-icons';

// Una caja del organigrama (B49, E4) con el aspecto del DC-SGC-001: su color de fondo y de borde,
// borde punteado si es externo o tiene el manual pendiente, el icono en un círculo, el título, el
// código del manual o de la unidad y, en los cargos, las personas que lo ocupan hoy.

export interface BoxData extends Record<string, unknown> {
  readonly box: OrgChartNode;
  readonly occupants: readonly string[];
  readonly editing: boolean;
}

export type BoxNode = Node<BoxData, 'orgBox'>;

/** Un fondo oscuro lleva el texto en blanco, como en el original. */
export function isDark(hex: string | null): boolean {
  if (hex === null) return false;
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

export function boxStyle(box: OrgChartNode): CSSProperties {
  return {
    width: box.width,
    minHeight: box.height,
    backgroundColor: box.fill_color ?? '#FFFFFF',
    borderColor: box.border_color ?? '#CBD5E1',
    borderStyle: box.border_dashed ? 'dashed' : 'solid',
    // El texto sigue al fondo de la caja, no al tema de la pantalla: así se lee igual que el original.
    color: isDark(box.fill_color) ? '#FFFFFF' : '#0D1B2A',
  };
}

function Label({ box }: { readonly box: OrgChartNode }): JSX.Element {
  return (
    <div
      style={{ width: box.width, backgroundColor: box.fill_color ?? '#6B7280' }}
      className="px-3 py-0.5 text-xs font-semibold tracking-wide text-white uppercase"
    >
      {box.title}
    </div>
  );
}

function Icon({ box, dark }: { readonly box: OrgChartNode; readonly dark: boolean }) {
  if (box.icon === null) return null;
  const Glyph = ORG_CHART_ICON_COMPONENTS[box.icon];
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full',
        dark ? 'bg-white/15' : 'bg-primary/10 text-primary',
      )}
    >
      <Glyph className="size-5" />
    </span>
  );
}

/** En las unidades, código y detalle van en una sola línea, como en el original («CAL-1 · 4 cargos»). */
function unitLine(box: OrgChartNode): string | null {
  const parts = [box.code, box.subtitle].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : parts.join(' · ');
}

function Texts({ data, dark }: { readonly data: BoxData; readonly dark: boolean }) {
  const { box, occupants } = data;
  const muted = dark ? 'opacity-80' : 'opacity-70';
  const unit = box.kind === 'unit';
  const detail = unit ? unitLine(box) : box.subtitle;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[0.8125rem] leading-tight font-semibold">{box.title}</span>
      {detail === null ? null : <span className={cn('text-[0.6875rem]', muted)}>{detail}</span>}
      {occupants.length === 0 ? null : (
        <span className={cn('text-xs', muted)}>{occupants.join(', ')}</span>
      )}
      {unit || (box.code === null && box.manual !== 'pending') ? null : (
        <span className="flex flex-wrap items-center gap-1.5 text-xs">
          {box.code === null ? null : <span className="font-mono">{box.code}</span>}
          {box.manual === 'pending' ? (
            <span className={muted}>· {ORG_CHART_MANUAL_STATES.pending}</span>
          ) : null}
        </span>
      )}
    </div>
  );
}

export function OrgBox({ data, selected }: NodeProps<BoxNode>): JSX.Element {
  const { box, editing } = data;
  const handle = cn('!size-2 !border-0 !bg-primary', !editing && '!opacity-0');
  if (box.kind === 'label') return <Label box={box} />;
  const dark = isDark(box.fill_color);
  return (
    <div
      style={boxStyle(box)}
      className={cn(
        'flex items-center gap-2 rounded-xl border-2 px-2.5 py-1.5',
        selected && 'ring-2 ring-primary ring-offset-2',
      )}
    >
      <Handle type="target" position={Position.Top} className={handle} />
      <Icon box={box} dark={dark} />
      <Texts data={data} dark={dark} />
      <Handle type="source" position={Position.Bottom} className={handle} />
    </div>
  );
}
