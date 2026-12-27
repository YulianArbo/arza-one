'use client';

import {
  NOVELTY_SOURCES,
  NOVELTY_UNITS,
  PAYROLL_PERIOD_STATUS,
  closePayrollPeriodSchema,
  hrCreatedResponseSchema,
  noveltyConceptListResponseSchema,
  payrollPeriodDetailResponseSchema,
  payrollPeriodListResponseSchema,
  registerNoveltySchema,
  type PayrollNovelty,
  type PayrollPeriod,
} from '@arza/contracts';
import { Button, PageHeader } from '@arza/ui';
import { useState, type JSX } from 'react';

import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { formatPesos } from '../crm/labels';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { HrActionButton, HrDialogForm, HrList, HrSection, optionsOf, orNull } from './hr-dialog';
import type { HrField } from './hr-form';
import { useHrQuery } from './hr-queries';

// Novedades de nómina por mes (B36, decisión 6). Talento humano registra las manuales; al cerrar el
// mes ya nada cambia y se descarga el archivo para el software de nómina.

function noveltyFields(
  concepts: readonly { readonly code: string; readonly label: string }[],
): HrField[] {
  return [
    { key: 'employee_id', label: 'Colaborador', type: 'employee' },
    {
      key: 'concept',
      label: 'Concepto',
      help: 'La novedad que afecta la nómina de esta persona.',
      options: concepts.map(({ code, label }) => ({ value: code, label })),
    },
    {
      key: 'quantity',
      label: 'Cantidad',
      help: 'El número de horas, días o unidades, según la unidad que elija.',
      value: '1',
    },
    { key: 'unit', label: 'Unidad', value: 'units', options: optionsOf(NOVELTY_UNITS) },
    { key: 'amount', label: 'Valor en pesos (opcional)' },
    { key: 'note', label: 'Observación (obligatoria si el concepto es otro)' },
  ];
}

function RegisterNovelty({ period }: { readonly period: string }): JSX.Element {
  const api = useApiClient();
  const concepts = useHrQuery(
    '/v1/hr/payroll-novelties/concepts',
    noveltyConceptListResponseSchema,
  );
  const manual = (concepts.data?.data ?? []).filter((concept) => !concept.automatic);
  return (
    <HrDialogForm
      allowed
      label="Registrar novedad"
      title={`Registrar una novedad del mes ${period}`}
      description="Bonificaciones, auxilios, descuentos, ingresos y otras. Las ausencias y horas extras llegan solas."
      fields={noveltyFields(manual)}
      schema={registerNoveltySchema}
      prepare={(values) => ({
        ...values,
        period,
        amount: orNull(values['amount']?.replace(',', '.')),
        note: orNull(values['note']),
      })}
      run={(body, csrfToken, key) =>
        api.post('/v1/hr/payroll-novelties', {
          body,
          csrfToken,
          schema: hrCreatedResponseSchema,
          idempotencyKey: key,
        })
      }
      submitLabel="Registrar"
    />
  );
}

function PeriodActions({ summary }: { readonly summary: PayrollPeriod }): JSX.Element {
  const api = useApiClient();
  const { can } = usePermissions();
  if (summary.status === 'closed') {
    return (
      <ReportExport
        report="payroll"
        label={`Exportar ${summary.period}`}
        start={{ period: summary.period }}
        csv={(period) => ({
          path: `/v1/hr/payroll-novelties/periods/${period}/export`,
          body: {},
        })}
      />
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {can('hr.payroll_novelty.manage') ? <RegisterNovelty period={summary.period} /> : null}
      <HrDialogForm
        allowed
        label="Cerrar el mes"
        title={`Cerrar el mes ${summary.period}`}
        description="Después de cerrarlo ninguna novedad cambia; lo que llegue tarde irá al mes siguiente."
        fields={[]}
        schema={closePayrollPeriodSchema}
        prepare={() => ({ period: summary.period, confirm: true })}
        run={(body, csrfToken) =>
          api.post('/v1/hr/payroll-novelties/close-period', { body, csrfToken })
        }
        submitLabel="Cerrar definitivamente"
      />
    </div>
  );
}

function NoveltyRow(props: { readonly item: PayrollNovelty; readonly open: boolean }): JSX.Element {
  const api = useApiClient();
  const { item } = props;
  return (
    <>
      <span>
        <strong>{item.employee.name}</strong> · {item.concept_label} ·{' '}
        {item.quantity.replace('.', ',')} {NOVELTY_UNITS[item.unit].toLowerCase()}
        {item.amount === null ? null : ` · ${formatPesos(item.amount)}`}
      </span>
      <span>{NOVELTY_SOURCES[item.source]}</span>
      {item.source === 'manual' && props.open ? (
        <HrActionButton
          label="Retirar"
          pendingLabel="Retirando…"
          ariaLabel={`Retirar ${item.concept_label} de ${item.employee.name}`}
          run={(csrfToken) =>
            api.post(`/v1/hr/payroll-novelties/${item.id}/actions/withdraw`, {
              body: {},
              csrfToken,
              version: item.version,
            })
          }
        />
      ) : null}
    </>
  );
}

function PeriodDetail({ period }: { readonly period: string }): JSX.Element {
  const query = useHrQuery(
    `/v1/hr/payroll-novelties/periods/${period}`,
    payrollPeriodDetailResponseSchema,
  );
  return (
    <QueryState query={query} loadingLabel="Cargando novedades">
      {({ period: summary, data }) => (
        <div className="space-y-3">
          <p>
            Mes {summary.period} · {PAYROLL_PERIOD_STATUS[summary.status]}
            {summary.closed_on === null ? null : ` el ${formatDate(summary.closed_on)}`}
          </p>
          <PeriodActions summary={summary} />
          <HrList
            items={data}
            empty="Este mes no tiene novedades."
            keyOf={(item) => item.id}
            render={(item) => <NoveltyRow item={item} open={summary.status === 'open'} />}
          />
        </div>
      )}
    </QueryState>
  );
}

export function PayrollAdmin(): JSX.Element {
  const query = useHrQuery('/v1/hr/payroll-novelties/periods', payrollPeriodListResponseSchema);
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Novedades de nómina"
        description="La liquidación se hace en el software de nómina."
      />
      <HrSection id="meses" title="Meses">
        <QueryState query={query} loadingLabel="Cargando meses">
          {({ data }) => (
            <div className="flex flex-wrap gap-2">
              {data.map((summary) => (
                <Button
                  key={summary.period}
                  type="button"
                  variant={summary.period === (selected ?? data[0]?.period) ? 'primary' : 'outline'}
                  onClick={() => {
                    setSelected(summary.period);
                  }}
                >
                  {summary.period} · {PAYROLL_PERIOD_STATUS[summary.status]} (
                  {String(summary.novelties)})
                </Button>
              ))}
            </div>
          )}
        </QueryState>
      </HrSection>
      {(selected ?? query.data?.data[0]?.period) === undefined ? null : (
        <PeriodDetail period={selected ?? query.data?.data[0]?.period ?? ''} />
      )}
    </div>
  );
}
