'use client';

import {
  TAX_GROUPS,
  TAX_PARAMETER_STATUSES,
  type TaxGroup,
  type TaxParameterSummary,
  type TaxParameterVersion,
} from '@arza/contracts';
import { Badge, FactList, SelectField } from '@arza/ui';
import { useState, type JSX, type ReactNode } from 'react';

import { ListToolbar } from '../../components/record-parts';
import { RecordTable, plainRow } from '../../components/record-table';
import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { RecordDialog } from '../organization/record-dialog';
import { usePermissions } from '../session/permissions';
import { formatTaxValue, useTaxHistory, useTaxParameters } from './tax-parameter-data';
import { PendingValue } from './tax-parameter-decision';
import { TaxForm } from './tax-parameter-form';

// Parámetros tributarios y laborales (B23, numeral 12.4; B52, etapa 5), por grupos: impuestos,
// retenciones, salarios, recargos y aportes, con el valor de hoy, el programado, los que faltan por
// autorizar y su historial. Un cambio nunca borra el valor anterior.

function periodOf(version: TaxParameterVersion): string {
  if (version.status !== 'approved') return '—';
  return version.valid_to === null ? 'Sigue vigente' : formatDate(version.valid_to);
}

const HISTORY_HEADERS = ['Valor', 'Desde', 'Hasta', 'Estado', 'Fundamento', 'Cargó', 'Decidió'];

function historyCells(
  tax: TaxParameterSummary,
  version: TaxParameterVersion,
): readonly ReactNode[] {
  return [
    <span key="valor" className="tabular-nums">
      {formatTaxValue(tax.unit, version.rate)}
    </span>,
    formatDate(version.valid_from),
    periodOf(version),
    TAX_PARAMETER_STATUSES[version.status],
    version.legal_basis,
    <div key="cargo">
      {version.created_by?.name ?? 'El sistema'}
      <span className="block text-xs text-muted-foreground">
        {formatDateTime(version.created_at)}
      </span>
    </div>,
    <div key="decidio">
      {version.decided_by?.name ?? '—'}
      <span className="block text-xs text-muted-foreground">{version.decision_note ?? ''}</span>
    </div>,
  ];
}

function History({ tax }: { readonly tax: TaxParameterSummary }): JSX.Element {
  const history = useTaxHistory(tax.key);
  return (
    <QueryState query={history} loadingLabel="Cargando el historial">
      {(data) => (
        <RecordTable
          label={`Historial de ${tax.label}`}
          headers={HISTORY_HEADERS}
          items={data.data}
          keyOf={(version) => version.id}
          cellsOf={(version) => historyCells(tax, version)}
          rowOf={(version) => ({
            ...plainRow(HISTORY_HEADERS, historyCells(tax, version)),
            detail: `Desde el ${formatDate(version.valid_from)}`,
          })}
        />
      )}
    </QueryState>
  );
}

function todayText({ current, unit }: TaxParameterSummary): string {
  if (current === null) return 'Sin valor vigente hoy';
  return `Hoy: ${formatTaxValue(unit, current.rate)}, desde el ${formatDate(current.valid_from)}`;
}

interface ParameterProps {
  readonly tax: TaxParameterSummary;
  readonly taxes: readonly TaxParameterSummary[];
}

function ParameterActions({ tax, taxes }: ParameterProps): JSX.Element {
  const { can } = usePermissions();
  return (
    <RowActions>
      {can('finance.tax_parameter.manage') ? (
        <RecordDialog
          triggerLabel="Cargar valor"
          triggerAriaLabel={`Cargar valor de ${tax.label}`}
          title={`Cargar un valor de ${tax.label}`}
          description="Rige cuando otra persona de Finanzas lo autorice. El anterior queda en el historial."
          variant="outline"
        >
          {(close) => <TaxForm taxes={taxes} initialKey={tax.key} onDone={close} />}
        </RecordDialog>
      ) : null}
      <RecordDialog
        triggerLabel="Historial"
        triggerAriaLabel={`Historial de ${tax.label}`}
        title={`Historial de ${tax.label}`}
        description="Todos los valores, con quién los cargó y quién los autorizó o rechazó."
        variant="outline"
      >
        {() => <History tax={tax} />}
      </RecordDialog>
    </RowActions>
  );
}

function parameterRow({ tax, taxes }: ParameterProps): HrRow {
  const { current, pending, scheduled } = tax;
  return {
    title: tax.label,
    detail: todayText(tax),
    status:
      pending.length === 0 ? undefined : (
        <Badge tone="warning">{`Por autorizar: ${String(pending.length)}`}</Badge>
      ),
    mark: `${current?.id ?? ''}-${String(pending.length)}`,
    content: (
      <>
        <FactList
          facts={[
            ...(scheduled === null
              ? []
              : [
                  {
                    label: 'Cambio programado',
                    value: `${formatTaxValue(tax.unit, scheduled.rate)} desde el ${formatDate(scheduled.valid_from)}`,
                  },
                ]),
            { label: 'Fundamento', value: current?.legal_basis ?? '—' },
          ]}
        />
        {pending.length === 0 ? null : (
          <ul className="flex flex-col gap-2">
            {pending.map((value) => (
              <PendingValue key={value.id} tax={tax} value={value} taxes={taxes} />
            ))}
          </ul>
        )}
        <ParameterActions tax={tax} taxes={taxes} />
      </>
    ),
  };
}

function Group(props: {
  readonly group: TaxGroup;
  readonly own: readonly TaxParameterSummary[];
  readonly taxes: readonly TaxParameterSummary[];
}): JSX.Element {
  const title = TAX_GROUPS[props.group];
  return (
    <HrBlock id={`parametros-${props.group}`} title={title}>
      <HrRows
        label={title}
        items={props.own}
        empty=""
        keyOf={(tax) => tax.key}
        rowOf={(tax) => parameterRow({ tax, taxes: props.taxes })}
      />
    </HrBlock>
  );
}

function NewValue({ taxes }: { readonly taxes: readonly TaxParameterSummary[] }): JSX.Element {
  return (
    <RecordDialog
      triggerLabel="Cargar un valor"
      size="md"
      title="Cargar un valor"
      description="Rige cuando otra persona de Finanzas lo autorice. El anterior queda en el historial."
    >
      {(close) => <TaxForm taxes={taxes} onDone={close} />}
    </RecordDialog>
  );
}

const PENDING_ONLY = 'pending';

function shownIn(filter: string, tax: TaxParameterSummary): boolean {
  if (filter === '') return true;
  return filter === PENDING_ONLY ? tax.pending.length > 0 : tax.group === filter;
}

function Groups({ taxes }: { readonly taxes: readonly TaxParameterSummary[] }): JSX.Element {
  const { can } = usePermissions();
  const [filter, setFilter] = useState('');
  const pending = taxes.reduce((count, tax) => count + tax.pending.length, 0);
  const groups = Object.keys(TAX_GROUPS) as TaxGroup[];
  const shown = taxes.filter((tax) => shownIn(filter, tax));
  return (
    <>
      <ListToolbar
        action={can('finance.tax_parameter.manage') ? <NewValue taxes={taxes} /> : undefined}
      >
        <SelectField
          id="parametros-grupo"
          label="Mostrar"
          value={filter}
          options={[
            { value: '', label: 'Todos los parámetros' },
            { value: PENDING_ONLY, label: `Por autorizar (${String(pending)})` },
            ...groups.map((group) => ({ value: group, label: TAX_GROUPS[group] })),
          ]}
          onChange={(event) => {
            setFilter(event.target.value);
          }}
        />
      </ListToolbar>
      {shown.length === 0 ? <p className="text-sm">No hay parámetros para mostrar.</p> : null}
      {groups.map((group) => {
        const own = shown.filter((tax) => tax.group === group);
        return own.length === 0 ? null : (
          <Group key={group} group={group} own={own} taxes={taxes} />
        );
      })}
    </>
  );
}

export function TaxParametersPanel(): JSX.Element {
  const taxes = useTaxParameters();
  return (
    <QueryState query={taxes} loadingLabel="Cargando los parámetros">
      {({ data }) => (
        <div className="flex flex-col gap-5">
          <Groups taxes={data} />
        </div>
      )}
    </QueryState>
  );
}
