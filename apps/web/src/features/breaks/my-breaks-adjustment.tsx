'use client';

import {
  BREAK_AVOID_CATALOG,
  catalogDetailResponseSchema,
  ownBreakAdjustmentResponseSchema,
  requestBreakAdjustmentSchema,
  type OwnBreakAdjustment,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrActionButton, HrDialogForm } from '../hr/hr-dialog';
import { useSstQuery } from '../sst/sst-queries';
import { MY_BREAKS } from './break-queries';

// «Pedir otra rutina» (B53): se marca de una lista lo que se prefiere evitar. Sin texto libre y sin
// preguntar el motivo; solo lo ven la persona y SST.

const PATH = `${MY_BREAKS}/adjustment`;

interface Option {
  readonly value: string;
  readonly label: string;
}

function useAvoidOptions(): Option[] {
  const query = useSstQuery(`/v1/catalogs/${BREAK_AVOID_CATALOG}`, catalogDetailResponseSchema);
  return (query.data?.items ?? [])
    .filter((item) => item.is_active)
    .map(({ code, label }) => ({ value: code, label }));
}

function RequestForm(props: {
  readonly options: readonly Option[];
  readonly current: readonly string[];
}): JSX.Element {
  const api = useApiClient();
  const asked = props.current.length > 0;
  return (
    <HrDialogForm
      allowed
      variant="outline"
      label={asked ? 'Cambiar lo que pedí' : 'Pedir otra rutina'}
      title="Pedir otra rutina"
      description="Marque lo que prefiere evitar. No tiene que contar el motivo."
      fields={[
        {
          key: 'avoid',
          label: '¿Qué prefiere evitar?',
          type: 'checkboxes',
          options: props.options,
          value: props.current.join('\n'),
        },
      ]}
      schema={requestBreakAdjustmentSchema}
      prepare={({ avoid = '' }) => ({ avoid: avoid.split('\n').filter(Boolean) })}
      run={(body, csrfToken) => api.put(PATH, { body, csrfToken })}
      submitLabel="Enviar a SST"
    />
  );
}

function Current(props: {
  readonly data: NonNullable<OwnBreakAdjustment>;
  readonly options: readonly Option[];
}): JSX.Element {
  const { avoid, attended } = props.data;
  const names = avoid.map((code) => props.options.find(({ value }) => value === code)?.label);
  return (
    <p className="flex flex-wrap items-center gap-2">
      <Badge tone={attended ? 'success' : 'warning'}>
        {attended ? 'Atendida' : 'La está revisando SST'}
      </Badge>
      <span>Prefiere evitar: {names.filter(Boolean).join(', ')}.</span>
    </p>
  );
}

function Withdraw(): JSX.Element {
  const api = useApiClient();
  return (
    <HrActionButton
      label="Retirar mi pedido"
      pendingLabel="Retirando…"
      run={(csrfToken) => api.delete(PATH, { csrfToken })}
      confirm={{
        title: 'Retirar mi pedido',
        description: 'Se borra lo que marcó y deja de ver la rutina que SST le haya asignado.',
        confirmLabel: 'Sí, retirar',
      }}
    />
  );
}

export function MyAdjustment(): JSX.Element {
  const options = useAvoidOptions();
  const query = useSstQuery(PATH, ownBreakAdjustmentResponseSchema);
  return (
    <section
      aria-labelledby="otra-rutina"
      className="arza-highlight flex flex-col gap-4 rounded-xl border bg-card p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="otra-rutina" className="font-heading text-card-title font-semibold">
          ¿Alguna pausa no va con usted?
        </h2>
        <p className="text-muted-foreground">
          Pida otra rutina. No tiene que contar el motivo y solo lo ve SST.
        </p>
      </div>
      <QueryState query={query} loadingLabel="Cargando su pedido">
        {({ data }) => (
          <>
            {data === null ? null : <Current data={data} options={options} />}
            <div className="flex flex-wrap items-start gap-2">
              <RequestForm options={options} current={data?.avoid ?? []} />
              {data === null ? null : <Withdraw />}
            </div>
          </>
        )}
      </QueryState>
    </section>
  );
}
