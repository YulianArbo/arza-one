'use client';

import {
  indicatorListResponseSchema,
  qmsCodeResponseSchema,
  SCORECARD_PERSPECTIVES,
  saveStrategicObjectiveSchema,
  strategicObjectiveListResponseSchema,
  type Indicator,
  type StrategicObjective,
} from '@arza/contracts';
import { FactList } from '@arza/ui';
import type { JSX } from 'react';

import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { QueryState } from '../administration/query-state';
import { HrBlock, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, optionsOf } from '../hr/hr-dialog';
import type { HrField } from '../hr/hr-form';
import { usePermissions } from '../session/permissions';
import { LinkIndicatorsCell } from './direction-objective-links';
import { DIRECTION_REFRESH, useDirectionQuery } from './direction-queries';

function objectiveFields(item?: StrategicObjective): HrField[] {
  const year = new Date().getFullYear();
  return [
    {
      key: 'perspective',
      label: 'Perspectiva',
      options: optionsOf(SCORECARD_PERSPECTIVES),
      value: item?.perspective ?? 'financial',
    },
    { key: 'name', label: 'Objetivo', value: item?.name ?? '' },
    { key: 'description', label: 'Descripción (opcional)', value: item?.description ?? '' },
    {
      key: 'year_from',
      label: 'Año en que empieza',
      type: 'number',
      value: String(item?.year_from ?? year),
    },
    {
      key: 'year_to',
      label: 'Año en que termina',
      type: 'number',
      value: String(item?.year_to ?? year + 2),
    },
    {
      key: 'active',
      label: 'Activo',
      options: [
        { value: 'true', label: 'Sí' },
        { value: 'false', label: 'No' },
      ],
      value: String(item?.active ?? true),
    },
  ];
}

function prepareObjective(values: Record<string, string>): unknown {
  return {
    ...values,
    description: values['description'] === '' ? null : values['description'],
    year_from: Number(values['year_from']),
    year_to: Number(values['year_to']),
    active: values['active'] !== 'false',
  };
}

function ObjectiveForm({ item }: { readonly item?: StrategicObjective }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  const editing = item !== undefined;
  return (
    <HrDialogForm
      allowed={canAll('qms.indicator.manage')}
      variant={editing ? 'outline' : 'primary'}
      label={editing ? 'Editar' : 'Registrar objetivo'}
      title={editing ? `Editar ${item.code}` : 'Registrar un objetivo estratégico'}
      description="Los objetivos vienen del plan estratégico (PL-DG-001)."
      fields={objectiveFields(item)}
      schema={saveStrategicObjectiveSchema}
      prepare={prepareObjective}
      run={(body, csrfToken) =>
        editing
          ? api.patch(`/v1/qms/strategic-objectives/${item.id}`, {
              body,
              csrfToken,
              version: item.version,
            })
          : api.post('/v1/qms/strategic-objectives', {
              body,
              csrfToken,
              schema: qmsCodeResponseSchema,
            })
      }
      submitLabel="Guardar"
      refresh={DIRECTION_REFRESH}
    />
  );
}

function objectiveName(item: StrategicObjective): string {
  return `${item.name}${item.active ? '' : ' (inactivo)'}`;
}

const validity = (item: StrategicObjective): string =>
  `${String(item.year_from)} – ${String(item.year_to)}`;

function ObjectiveActions(props: {
  readonly item: StrategicObjective;
  readonly indicators: readonly Indicator[];
}): JSX.Element {
  return (
    <RowActions>
      <LinkIndicatorsCell objective={props.item} indicators={props.indicators} />
      <ObjectiveForm item={props.item} />
    </RowActions>
  );
}

function objectiveRow(item: StrategicObjective, indicators: readonly Indicator[]): HrRow {
  return {
    code: item.code,
    title: objectiveName(item),
    detail: `${SCORECARD_PERSPECTIVES[item.perspective]} · ${validity(item)}`,
    mark: String(item.version),
    content: (
      <>
        <FactList facts={[{ label: 'Indicadores', value: String(item.indicator_ids.length) }]} />
        <ObjectiveActions item={item} indicators={indicators} />
      </>
    ),
  };
}

function ObjectiveList(props: {
  readonly data: readonly StrategicObjective[];
  readonly indicators: readonly Indicator[];
}): JSX.Element {
  return (
    <RecordTable
      label="Objetivos estratégicos"
      headers={['Objetivo', 'Perspectiva', 'Vigencia', 'Indicadores', '']}
      items={props.data}
      keyOf={(item) => item.id}
      cellsOf={(item) => [
        <span key="name">
          <strong>{item.code}</strong> · {objectiveName(item)}
        </span>,
        SCORECARD_PERSPECTIVES[item.perspective],
        validity(item),
        item.indicator_ids.length,
        <ObjectiveActions key="actions" item={item} indicators={props.indicators} />,
      ]}
      rowOf={(item) => objectiveRow(item, props.indicators)}
    />
  );
}

/** Lista de objetivos para Calidad: registrar, editar y asignar indicadores. */
export function ObjectiveAdmin(): JSX.Element | null {
  const { canAll } = usePermissions();
  const manages = canAll('qms.indicator.manage');
  const query = useDirectionQuery(
    '/v1/qms/strategic-objectives',
    strategicObjectiveListResponseSchema,
    manages,
  );
  const indicators = useDirectionQuery('/v1/qms/indicators', indicatorListResponseSchema, manages);
  if (!manages) return null;
  return (
    <HrBlock id="objetivos" title="Objetivos estratégicos" action={<ObjectiveForm />}>
      <QueryState query={query} loadingLabel="Cargando los objetivos">
        {({ data }) => <ObjectiveList data={data} indicators={indicators.data?.data ?? []} />}
      </QueryState>
    </HrBlock>
  );
}
