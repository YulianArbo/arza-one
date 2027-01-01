'use client';

import {
  attachBreakEvidenceSchema,
  workPlanResponseSchema,
  type WorkPlanItem,
} from '@arza/contracts';
import { FormField } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { bogotaToday } from '../crm/labels';
import { NewRecord } from '../finance/ledger-ui';
import { HrNote } from '../hr/hr-block';
import { HrForm, type HrField } from '../hr/hr-form';
import { usePermissions } from '../session/permissions';
import { useSstQuery } from '../sst/sst-queries';

// «Usar como evidencia» (B53): el Excel de un mes terminado queda guardado en una actividad
// pendiente del plan anual, con las mismas reglas del plan.

/** Mes anterior a una fecha AAAA-MM-DD, como AAAA-MM. */
export function previousMonth(date: string): string {
  const [year = 0, month = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 7);
}

function evidenceFields(pending: readonly WorkPlanItem[]): HrField[] {
  return [
    {
      key: 'work_plan_item_id',
      label: 'Actividad del plan',
      options: pending.map((item) => ({
        value: item.id,
        label: `${item.activity} (vence ${formatDate(item.due_on)})`,
      })),
    },
    {
      key: 'done_on',
      label: 'Fecha en que se hizo',
      type: 'date',
      value: bogotaToday(),
    },
  ];
}

function EvidenceForm(props: {
  readonly period: string;
  readonly items: readonly WorkPlanItem[];
  readonly onDone: () => void;
}): JSX.Element {
  const api = useApiClient();
  const { period, items } = props;
  const pending = items.filter((item) => item.done_on === null);
  if (pending.length === 0) {
    return (
      <HrNote>
        El plan de {period.slice(0, 4)} no tiene actividades pendientes. Agréguela primero en «Plan
        anual».
      </HrNote>
    );
  }
  return (
    <HrForm
      fields={evidenceFields(pending)}
      schema={attachBreakEvidenceSchema}
      prepare={(values) => ({ ...values, period })}
      run={(body, csrfToken) =>
        api.post('/v1/sst/breaks/actions/attach-evidence', {
          body,
          csrfToken,
          version: pending.find(({ id }) => id === body.work_plan_item_id)?.version ?? 0,
        })
      }
      label="Guardar evidencia"
      onDone={props.onDone}
    />
  );
}

function EvidenceSteps({ onDone }: { readonly onDone: () => void }): JSX.Element {
  const last = previousMonth(bogotaToday());
  const [period, setPeriod] = useState(last);
  const query = useSstQuery(`/v1/sst/work-plan?year=${period.slice(0, 4)}`, workPlanResponseSchema);
  return (
    <div className="flex flex-col gap-4">
      <FormField
        id="mes-evidencia"
        label="Mes del registro"
        type="month"
        max={last}
        hint="Solo meses que ya terminaron."
        value={period}
        onChange={(event) => {
          if (event.target.value !== '') setPeriod(event.target.value);
        }}
      />
      <QueryState query={query} loadingLabel="Cargando el plan anual">
        {({ data }) => <EvidenceForm key={period} period={period} items={data} onDone={onDone} />}
      </QueryState>
    </div>
  );
}

export function AttachEvidence(): JSX.Element {
  const { canAll } = usePermissions();
  return (
    <NewRecord
      allowed={canAll('sst.plan.manage')}
      label="Usar como evidencia"
      title="Usar el registro como evidencia"
      description="Se guarda el Excel del mes (RE-SST-002) y la actividad del plan queda hecha."
    >
      {(close) => <EvidenceSteps onDone={close} />}
    </NewRecord>
  );
}
