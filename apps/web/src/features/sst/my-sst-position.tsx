'use client';

import {
  HAZARD_CLASSES,
  HAZARD_RISK_ACCEPTABILITY,
  PPE_STATES,
  type Hazard,
  type MySst as MySstData,
  type PpeStatus,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { formatDate } from '../../lib/format/date-time';
import { HrList, HrSection } from '../hr/hr-dialog';

// Lo que le corresponde a la persona por sus cargos (B51, E7, decisión 60): los elementos de
// protección con su estado y los peligros de sus cargos en su sede, con su nivel de riesgo. Las
// listas se usan también en el resumen de SST de la ficha (decisión 62).

const STATE_TONE = { pending: 'warning', renew: 'destructive', delivered: 'success' } as const;
const LEVEL_TONE = { I: 'destructive', II: 'warning', III: 'info', IV: 'success' } as const;

function ppeDetail(item: PpeStatus): string {
  if (item.last_delivered_on === null) return 'Aún no se le ha entregado.';
  const last = `Última entrega: ${formatDate(item.last_delivered_on)}`;
  return item.renew_on === null ? last : `${last} · renovar el ${formatDate(item.renew_on)}`;
}

export function PpeStatusList(props: {
  readonly items: readonly PpeStatus[];
  readonly empty: string;
}): JSX.Element {
  return (
    <HrList
      items={props.items}
      empty={props.empty}
      keyOf={(item) => item.item}
      render={(item) => (
        <>
          <span className="flex flex-col">
            <strong>
              {item.item_label} × {String(item.quantity)}
            </strong>
            <span className="text-muted-foreground">{ppeDetail(item)}</span>
          </span>
          <Badge tone={STATE_TONE[item.state]}>{PPE_STATES[item.state]}</Badge>
        </>
      )}
    />
  );
}

export function RiskList(props: {
  readonly items: readonly Hazard[];
  readonly empty: string;
}): JSX.Element {
  return (
    <HrList
      items={props.items}
      empty={props.empty}
      keyOf={(item) => item.id}
      render={(item) => (
        <>
          <span className="flex flex-col">
            <strong>
              {item.activity} · {HAZARD_CLASSES[item.hazard_class]}
            </strong>
            <span className="text-muted-foreground">
              {item.hazard} · efectos: {item.effects}
            </span>
            {item.existing_controls === null ? null : (
              <span>Controles: {item.existing_controls}</span>
            )}
          </span>
          <Badge tone={LEVEL_TONE[item.risk_level]}>
            Nivel {item.risk_level} · {HAZARD_RISK_ACCEPTABILITY[item.risk_level]}
          </Badge>
        </>
      )}
    />
  );
}

export function PositionPpe({ data }: { readonly data: MySstData }): JSX.Element | null {
  if (!data.is_employee) return null;
  return (
    <HrSection id="mi-epp-cargo" title="Elementos de protección de mi cargo">
      <PpeStatusList
        items={data.position_ppe}
        empty="Su cargo no tiene elementos de protección definidos."
      />
    </HrSection>
  );
}

export function MyRisks({ data }: { readonly data: MySstData }): JSX.Element | null {
  if (!data.is_employee) return null;
  return (
    <HrSection id="mis-peligros" title="Peligros de mi cargo">
      <RiskList items={data.risks} empty="No hay peligros registrados para su cargo y sede." />
    </HrSection>
  );
}
