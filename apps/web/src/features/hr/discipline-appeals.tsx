'use client';

import {
  APPEAL_STATUS,
  DISCIPLINARY_DECISIONS,
  LIGHTER_SANCTIONS,
  REVIEW_OUTCOMES,
  disciplinaryCaseSchema,
  disciplinaryListResponseSchema,
  resolveAppealSchema,
  type DisciplinaryCase,
  type DisciplinarySummary,
} from '@arza/contracts';
import { Badge, PageHeader } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { CaseView } from './hr-admin-discipline';
import { HrBlock, HrRows, RowActions, type HrRow } from './hr-block';
import { HrActionButton, HrDialogForm, optionsOf, orNull } from './hr-dialog';
import type { HrField } from './hr-form';
import { useHrQuery } from './hr-queries';

// Impugnaciones de las decisiones disciplinarias para la Dirección (B51, E6.2, decisión 55). Abre
// el caso con sus pruebas y la impugnación, y la resuelve con una respuesta motivada: confirma,
// cambia por una sanción más leve o revoca. Nunca la resuelve quien decidió el caso; la API lo
// impide aunque tenga el permiso.

const APPEALS = '/v1/hr/disciplinary-appeals';

const RESOLVE_FIELDS = [
  { key: 'outcome', label: 'Resultado', options: optionsOf(REVIEW_OUTCOMES) },
  {
    key: 'decision',
    label: 'Sanción más leve (solo si la cambia)',
    options: optionsOf(LIGHTER_SANCTIONS),
  },
  { key: 'suspension_days', label: 'Días de suspensión (si la reduce)', type: 'number' },
  { key: 'suspension_starts_on', label: 'Inicio de la suspensión', required: false, type: 'date' },
  { key: 'reasoning', label: 'Análisis de la impugnación', type: 'textarea' },
] as const satisfies readonly HrField[];

/** Solo envía la sanción, los días y el inicio que el resultado admite. */
function resolution(values: Record<string, string>): Record<string, unknown> {
  const modified = values['outcome'] === 'modified';
  const decision = modified ? orNull(values['decision']) : null;
  return {
    ...values,
    decision,
    suspension_days: decision === 'suspension' ? Number(values['suspension_days']) : null,
    suspension_starts_on:
      values['outcome'] === 'revoked' ? null : orNull(values['suspension_starts_on']),
  };
}

function Resolve(props: {
  readonly summary: DisciplinarySummary;
  readonly detail: DisciplinaryCase | null;
}): JSX.Element | null {
  const api = useApiClient();
  const { summary } = props;
  return (
    <HrDialogForm
      allowed={summary.appeal_status === 'pending' && props.detail !== null}
      label="Resolver la impugnación"
      title={`Respuesta a la impugnación · ${summary.code}`}
      description="Analice los argumentos y las pruebas. Puede confirmar la decisión, cambiarla por una sanción más leve o revocarla; nunca agravarla. Si queda una suspensión, indique su nuevo inicio, después de hoy."
      fields={RESOLVE_FIELDS}
      schema={resolveAppealSchema}
      prepare={resolution}
      run={(body, csrfToken) =>
        api.post(`${APPEALS}/${summary.id}/actions/resolve`, {
          body,
          csrfToken,
          version: summary.version,
        })
      }
      submitLabel="Registrar respuesta"
    />
  );
}

function AppealContent({ summary }: { readonly summary: DisciplinarySummary }): JSX.Element {
  const api = useApiClient();
  const [detail, setDetail] = useState<DisciplinaryCase | null>(null);
  return (
    <>
      <RowActions>
        <HrActionButton
          label="Ver el caso"
          pendingLabel="Abriendo…"
          variant={detail === null ? 'primary' : 'outline'}
          ariaLabel={`Ver el caso ${summary.code}`}
          run={async (csrfToken) => {
            setDetail(
              await api.post(`${APPEALS}/${summary.id}/read`, {
                body: {},
                csrfToken,
                schema: disciplinaryCaseSchema,
              }),
            );
          }}
        />
        <Resolve summary={summary} detail={detail} />
      </RowActions>
      {detail === null ? null : <CaseView detail={detail} root={APPEALS} />}
    </>
  );
}

function appealRow(summary: DisciplinarySummary): HrRow {
  const decision = summary.decision === null ? '' : DISCIPLINARY_DECISIONS[summary.decision];
  const decidedOn = summary.decided_on === null ? '' : ` del ${formatDate(summary.decided_on)}`;
  return {
    code: summary.code,
    title: summary.employee.name,
    detail: `${decision}${decidedOn}`,
    status: (
      <Badge tone={summary.appeal_status === 'pending' ? 'warning' : 'success'}>
        {APPEAL_STATUS[summary.appeal_status]}
      </Badge>
    ),
    mark: String(summary.version),
    content: <AppealContent key={summary.version} summary={summary} />,
  };
}

export function AppealsAdmin(): JSX.Element {
  const query = useHrQuery(APPEALS, disciplinaryListResponseSchema);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Impugnaciones disciplinarias"
        description="Información restringida: cada consulta del caso queda registrada. Usted no puede resolver la impugnación de una decisión que tomó."
      />
      <HrBlock id="impugnaciones" title="Decisiones impugnadas">
        <QueryState query={query} loadingLabel="Cargando impugnaciones">
          {({ data }) => (
            <HrRows
              label="Decisiones impugnadas"
              items={data}
              empty="No hay decisiones impugnadas."
              keyOf={(summary) => summary.id}
              rowOf={appealRow}
            />
          )}
        </QueryState>
      </HrBlock>
    </div>
  );
}
