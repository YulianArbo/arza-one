'use client';

import {
  assignBreakRoutineSchema,
  breakAdjustmentListResponseSchema,
  managedBreakMaterialListResponseSchema,
  type BreakAdjustment,
} from '@arza/contracts';
import { Badge } from '@arza/ui';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrNote, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm } from '../hr/hr-dialog';
import { useSession } from '../session/session-provider';
import { SST_KEY, useSstQuery } from '../sst/sst-queries';

// Ajustes pedidos (B53): lo que cada persona prefiere evitar y la rutina que SST le asigna. No se
// pregunta el motivo. Leer la lista queda auditado, por eso es una petición POST.

const ADJUSTMENTS = '/v1/sst/breaks/adjustments';

function useAdjustments(): UseQueryResult<{ data: BreakAdjustment[] }> {
  const api = useApiClient();
  const { session } = useSession();
  return useQuery({
    queryKey: [...SST_KEY, ADJUSTMENTS],
    queryFn: () =>
      api.post(`${ADJUSTMENTS}/read`, {
        body: {},
        csrfToken: session.csrf_token,
        schema: breakAdjustmentListResponseSchema,
      }),
    refetchOnWindowFocus: false,
  });
}

interface Option {
  readonly value: string;
  readonly label: string;
}

function Assign(props: {
  readonly item: BreakAdjustment;
  readonly routines: readonly Option[];
}): JSX.Element {
  const api = useApiClient();
  const { item, routines } = props;
  return (
    <HrDialogForm
      allowed
      label={item.routine === null ? 'Asignar rutina' : 'Cambiar rutina'}
      ariaLabel={`Asignar rutina a ${item.employee.name}`}
      title={`Asignar rutina a ${item.employee.name}`}
      description="Recibirá un aviso y será la rutina que se abra con «Hacer la pausa ahora»."
      fields={[
        {
          key: 'material_id',
          label: 'Rutina publicada',
          options: routines,
          value: item.routine?.id ?? '',
        },
      ]}
      schema={assignBreakRoutineSchema}
      run={(body, csrfToken) =>
        api.post(`${ADJUSTMENTS}/${item.id}/actions/assign`, {
          body,
          csrfToken,
          version: item.version,
        })
      }
      submitLabel="Asignar rutina"
    />
  );
}

function adjustmentRow(item: BreakAdjustment, routines: readonly Option[]): HrRow {
  return {
    title: item.employee.name,
    detail: `Pedido el ${formatDateTime(item.requested_at)}`,
    status: (
      <Badge tone={item.attended ? 'success' : 'warning'}>
        {item.attended ? 'Atendido' : 'Por atender'}
      </Badge>
    ),
    mark: String(item.version),
    content: (
      <div className="flex flex-col gap-3">
        <p>Prefiere evitar: {item.avoid.map(({ label }) => label).join(', ')}.</p>
        <p>Rutina asignada: {item.routine === null ? 'ninguna todavía' : item.routine.name}.</p>
        <RowActions>
          <Assign item={item} routines={routines} />
        </RowActions>
      </div>
    ),
  };
}

export function BreaksAdjustments(): JSX.Element {
  const query = useAdjustments();
  const materials = useSstQuery('/v1/sst/breaks/materials', managedBreakMaterialListResponseSchema);
  const routines = (materials.data?.data ?? [])
    .filter(({ status }) => status === 'published')
    .map(({ id, title }) => ({ value: id, label: title }));
  return (
    <HrBlock id="ajustes-pedidos" title="Ajustes pedidos">
      <HrNote>
        Solo los ven cada persona y SST. Asigne otra rutina sin preguntar el motivo; cada consulta
        queda en la auditoría.
      </HrNote>
      <QueryState query={query} loadingLabel="Cargando los ajustes">
        {({ data }) => (
          <HrRows
            label="Ajustes pedidos"
            items={data}
            empty="Nadie ha pedido otra rutina."
            keyOf={(item) => item.id}
            rowOf={(item) => adjustmentRow(item, routines)}
          />
        )}
      </QueryState>
    </HrBlock>
  );
}
