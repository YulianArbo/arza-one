'use client';

import {
  INDICATOR_FREQUENCIES,
  INDICATOR_SOURCES,
  INDICATOR_TRENDS,
  analyzeMeasurementSchema,
  calculateIndicatorSchema,
  indicatorSeriesResponseSchema,
  qmsCreatedResponseSchema,
  recordMeasurementSchema,
  type Indicator,
  type IndicatorMeasurement,
} from '@arza/contracts';
import { Badge, FactList, LineChart, PageHeader } from '@arza/ui';
import type { JSX } from 'react';

import { BackToList, RecordState } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { FactsCard, type Fact } from '../crm/crm-facts';
import { HrBlock, RowActions, type HrRow } from '../hr/hr-block';
import { HrDialogForm, orNull } from '../hr/hr-dialog';
import { usePermissions } from '../session/permissions';
import { IndicatorForm, shownValue } from './quality-indicators';
import { QMS_REFRESH, useQmsQuery } from './quality-queries';

// Ficha, serie y tendencia de un indicador (B39). El responsable registra las mediciones manuales
// con su evidencia y escribe el análisis; Calidad puede calcular ahora uno automático.

function RecordMeasurement({ item }: { readonly item: Indicator }): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  return (
    <HrDialogForm
      allowed={can('qms.indicator.measure') && item.source === 'manual' && item.active}
      label="Registrar medición"
      title={`Registrar la medición de ${item.code}`}
      description="Indique el primer día del periodo, el resultado, su análisis y de dónde sale el dato."
      fields={[
        {
          key: 'period_start',
          label: 'Primer día del periodo',
          type: 'date',
          value: item.pending_period ?? '',
        },
        { key: 'value', label: 'Resultado' },
        { key: 'analysis', label: 'Análisis' },
        { key: 'evidence_note', label: 'Evidencia' },
      ]}
      schema={recordMeasurementSchema}
      prepare={(values) => ({ ...values, evidence_file_id: null })}
      run={(body, csrfToken) =>
        api.post(`/v1/qms/indicators/${item.id}/measurements`, {
          body,
          csrfToken,
          schema: qmsCreatedResponseSchema,
        })
      }
      submitLabel="Registrar"
      refresh={QMS_REFRESH}
    />
  );
}

function CalculateNow({ item }: { readonly item: Indicator }): JSX.Element | null {
  const api = useApiClient();
  const { canAll } = usePermissions();
  return (
    <HrDialogForm
      allowed={canAll('qms.indicator.manage') && item.source !== 'manual'}
      label="Calcular ahora"
      title={`Calcular ${item.code}`}
      description="Deje la fecha vacía para calcular el último periodo cerrado."
      fields={[{ key: 'period_start', label: 'Primer día del periodo (opcional)', type: 'date' }]}
      schema={calculateIndicatorSchema}
      prepare={(values) => {
        const period = orNull(values['period_start']);
        return period === null ? {} : { period_start: period };
      }}
      run={(body, csrfToken) =>
        api.post(`/v1/qms/indicators/${item.id}/actions/calculate`, {
          body,
          csrfToken,
          schema: qmsCreatedResponseSchema,
        })
      }
      submitLabel="Calcular"
      refresh={QMS_REFRESH}
    />
  );
}

function Analyze(props: { readonly measurement: IndicatorMeasurement }): JSX.Element | null {
  const api = useApiClient();
  const { can } = usePermissions();
  const { measurement } = props;
  return (
    <HrDialogForm
      allowed={can('qms.indicator.measure')}
      variant="outline"
      label={`Analizar ${measurement.period}`}
      title={`Análisis de ${measurement.period}`}
      description="Explique el resultado y lo que se hará si no cumple."
      fields={[{ key: 'analysis', label: 'Análisis', value: measurement.analysis ?? '' }]}
      schema={analyzeMeasurementSchema}
      run={(body, csrfToken) =>
        api.patch(`/v1/qms/measurements/${measurement.id}`, {
          body,
          csrfToken,
          version: measurement.version,
        })
      }
      submitLabel="Guardar"
      refresh={QMS_REFRESH}
    />
  );
}

function Trend(props: {
  readonly item: Indicator;
  readonly data: readonly IndicatorMeasurement[];
}): JSX.Element {
  if (props.data.length === 0) {
    return <p className="text-muted-foreground">El indicador aún no tiene mediciones.</p>;
  }
  return (
    <LineChart
      title={`Tendencia de ${props.item.code}`}
      labels={props.data.map((item) => item.period)}
      series={[
        {
          key: 'resultado',
          label: 'Resultado',
          tone: 'action',
          values: props.data.map((item) => Number(item.value)),
        },
        {
          key: 'meta',
          label: 'Meta',
          tone: 'muted',
          values: props.data.map(() => Number(props.item.target)),
        },
      ]}
    />
  );
}

function Meets({ measurement }: { readonly measurement: IndicatorMeasurement }): JSX.Element {
  return (
    <Badge tone={measurement.meets ? 'success' : 'destructive'}>
      {measurement.meets ? 'Cumple' : 'No cumple'}
    </Badge>
  );
}

function trendOf(measurement: IndicatorMeasurement): string {
  return measurement.trend === null ? '—' : INDICATOR_TRENDS[measurement.trend];
}

function authorOf(measurement: IndicatorMeasurement): string {
  return measurement.measured_by?.name ?? 'La plataforma';
}

function measurementRow(measurement: IndicatorMeasurement, value: string): HrRow {
  return {
    code: measurement.period,
    title: value,
    status: <Meets measurement={measurement} />,
    mark: String(measurement.version),
    content: (
      <>
        <FactList
          facts={[
            { label: 'Tendencia', value: trendOf(measurement) },
            { label: 'Análisis', value: measurement.analysis ?? 'Sin análisis' },
            { label: 'Registró', value: authorOf(measurement) },
          ]}
        />
        <RowActions>
          <Analyze measurement={measurement} />
        </RowActions>
      </>
    ),
  };
}

function Measurements(props: {
  readonly item: Indicator;
  readonly data: readonly IndicatorMeasurement[];
}): JSX.Element {
  const value = (measurement: IndicatorMeasurement) =>
    shownValue(measurement.value, props.item.unit);
  return (
    <RecordTable
      label="Mediciones"
      headers={['Periodo', 'Resultado', 'Cumple', 'Tendencia', 'Análisis', 'Registró', '']}
      items={[...props.data].reverse()}
      keyOf={(measurement) => measurement.id}
      cellsOf={(measurement) => [
        measurement.period,
        value(measurement),
        <Meets key="meets" measurement={measurement} />,
        trendOf(measurement),
        measurement.analysis ?? 'Sin análisis',
        authorOf(measurement),
        <Analyze key="analyze" measurement={measurement} />,
      ]}
      rowOf={(measurement) => measurementRow(measurement, value(measurement))}
    />
  );
}

function facts(item: Indicator): Fact[] {
  return [
    ['Proceso', item.process.name],
    ['Objetivo', item.objective],
    ['Fórmula', item.formula],
    ['Meta', shownValue(item.target, item.unit)],
    ['Frecuencia', INDICATOR_FREQUENCIES[item.frequency]],
    ['Fuente', INDICATOR_SOURCES[item.source]],
    ['Responsable', item.responsible.name],
  ];
}

function IndicatorState({ indicator }: { readonly indicator: Indicator }): JSX.Element {
  return (
    <RecordState>
      {indicator.pending_period === null ? null : (
        <p role="status">
          Falta la medición del periodo que empezó el {formatDate(indicator.pending_period)}.
        </p>
      )}
      <RowActions>
        <RecordMeasurement item={indicator} />
        <CalculateNow item={indicator} />
        <IndicatorForm item={indicator} />
      </RowActions>
    </RecordState>
  );
}

export function QualityIndicatorDetail({ id }: { readonly id: string }): JSX.Element {
  const { canAll } = usePermissions();
  const path = canAll('qms.read')
    ? `/v1/qms/indicators/${id}/series`
    : `/v1/qms/my/indicators/${id}/series`;
  const query = useQmsQuery(path, indicatorSeriesResponseSchema);
  return (
    <QueryState query={query} loadingLabel="Cargando el indicador">
      {({ indicator, data }) => (
        <div className="flex flex-col gap-5">
          <PageHeader
            title={`${indicator.code} · ${indicator.name}`}
            description={indicator.objective}
            eyebrow={
              canAll('qms.read') ? (
                <BackToList href="/app/calidad/indicadores" label="Volver a los indicadores" />
              ) : null
            }
          />
          <IndicatorState indicator={indicator} />
          <FactsCard title="Ficha del indicador" facts={facts(indicator)} />
          <HrBlock id="tendencia" title="Tendencia" card>
            <Trend item={indicator} data={data} />
          </HrBlock>
          <HrBlock id="mediciones" title="Mediciones">
            <Measurements item={indicator} data={data} />
          </HrBlock>
        </div>
      )}
    </QueryState>
  );
}
