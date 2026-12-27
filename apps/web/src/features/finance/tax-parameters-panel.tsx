'use client';

import {
  TAX_GROUPS,
  TAX_PARAMETER_STATUSES,
  type TaxGroup,
  type TaxParameterSummary,
  type TaxParameterVersion,
} from '@arza/contracts';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SelectField,
  SimpleTable,
  TableCell,
  TableRow,
} from '@arza/ui';
import { useState, type JSX } from 'react';

import { formatDate, formatDateTime } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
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

function History({ tax }: { readonly tax: TaxParameterSummary }): JSX.Element {
  const history = useTaxHistory(tax.key);
  return (
    <QueryState query={history} loadingLabel="Cargando el historial">
      {(data) => (
        <SimpleTable
          caption={`Historial de ${tax.label}`}
          scrollLabel="Historial; desplácese a los lados para ver todas las columnas"
          headers={['Valor', 'Desde', 'Hasta', 'Estado', 'Fundamento', 'Cargó', 'Decidió']}
        >
          {data.data.map((version) => (
            <TableRow key={version.id}>
              <TableCell className="tabular-nums">
                {formatTaxValue(tax.unit, version.rate)}
              </TableCell>
              <TableCell>{formatDate(version.valid_from)}</TableCell>
              <TableCell>{periodOf(version)}</TableCell>
              <TableCell>{TAX_PARAMETER_STATUSES[version.status]}</TableCell>
              <TableCell>{version.legal_basis}</TableCell>
              <TableCell>
                {version.created_by?.name ?? 'El sistema'}
                <span className="block text-xs text-muted-foreground">
                  {formatDateTime(version.created_at)}
                </span>
              </TableCell>
              <TableCell>
                {version.decided_by?.name ?? '—'}
                <span className="block text-xs text-muted-foreground">
                  {version.decision_note ?? ''}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </SimpleTable>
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
    <div className="flex flex-wrap gap-2">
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
    </div>
  );
}

function Parameter({ tax, taxes }: ParameterProps): JSX.Element {
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{tax.label}</h3>
          <p className="text-sm tabular-nums">{todayText(tax)}</p>
          {tax.scheduled === null ? null : (
            <p className="text-sm tabular-nums">
              {`Cambio programado: ${formatTaxValue(tax.unit, tax.scheduled.rate)} desde el ${formatDate(tax.scheduled.valid_from)}`}
            </p>
          )}
          {tax.current === null ? null : (
            <p className="text-xs text-muted-foreground">{tax.current.legal_basis}</p>
          )}
        </div>
        <ParameterActions tax={tax} taxes={taxes} />
      </div>
      {tax.pending.length === 0 ? null : (
        <ul className="flex flex-col gap-2">
          {tax.pending.map((value) => (
            <PendingValue key={value.id} tax={tax} value={value} taxes={taxes} />
          ))}
        </ul>
      )}
    </li>
  );
}

function Group(props: {
  readonly title: string;
  readonly own: readonly TaxParameterSummary[];
  readonly taxes: readonly TaxParameterSummary[];
}): JSX.Element {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{props.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {props.own.map((tax) => (
            <Parameter key={tax.key} tax={tax} taxes={props.taxes} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

const PENDING_ONLY = 'pending';

function shownIn(filter: string, tax: TaxParameterSummary): boolean {
  if (filter === '') return true;
  return filter === PENDING_ONLY ? tax.pending.length > 0 : tax.group === filter;
}

function Groups({ taxes }: { readonly taxes: readonly TaxParameterSummary[] }): JSX.Element {
  const [filter, setFilter] = useState('');
  const pending = taxes.reduce((count, tax) => count + tax.pending.length, 0);
  const groups = Object.keys(TAX_GROUPS) as TaxGroup[];
  const shown = taxes.filter((tax) => shownIn(filter, tax));
  return (
    <>
      <div className="max-w-sm">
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
      </div>
      {shown.length === 0 ? <p className="text-sm">No hay parámetros para mostrar.</p> : null}
      {groups.map((group) => {
        const own = shown.filter((tax) => tax.group === group);
        return own.length === 0 ? null : (
          <Group key={group} title={TAX_GROUPS[group]} own={own} taxes={taxes} />
        );
      })}
    </>
  );
}

export function TaxParametersPanel(): JSX.Element {
  const taxes = useTaxParameters();
  const { can } = usePermissions();
  return (
    <QueryState query={taxes} loadingLabel="Cargando los parámetros">
      {({ data }) => (
        <div className="flex flex-col gap-4">
          {can('finance.tax_parameter.manage') ? (
            <div>
              <RecordDialog
                triggerLabel="Cargar un valor"
                title="Cargar un valor"
                description="Rige cuando otra persona de Finanzas lo autorice. El anterior queda en el historial."
              >
                {(close) => <TaxForm taxes={data} onDone={close} />}
              </RecordDialog>
            </div>
          ) : null}
          <Groups taxes={data} />
        </div>
      )}
    </QueryState>
  );
}
