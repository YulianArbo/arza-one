'use client';

import { contractStatusSchema, type ContractSummary } from '@arza/contracts';
import {
  Badge,
  Button,
  EmptyState,
  FactList,
  FormField,
  Pager,
  SelectField,
  useCursorTrail,
} from '@arza/ui';
import { FileSignature } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type SubmitEvent } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { formatPesos, optionsOf } from '../crm/labels';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { CONTRACT_KINDS, CONTRACT_PATHS, CONTRACT_STATUS_TONES, CONTRACT_STATUSES } from './labels';
import { useContracts } from './queries';

// Contratos (B24, numeral 16.4, patrón de listado): los más recientes primero, con su estado, su
// vigencia y si tiene cláusulas modificadas. Quien solo ve lo propio ve los suyos.

const STATUS_OPTIONS = optionsOf(contractStatusSchema.options, CONTRACT_STATUSES, 'Todos');

interface Filters {
  readonly q: string;
  readonly status: string;
}

const NO_FILTERS: Filters = { q: '', status: '' };

function contractRow(contract: ContractSummary): HrRow {
  return {
    code: contract.code,
    title: contract.title,
    detail: contract.party.name,
    status: (
      <span className="flex flex-wrap gap-1.5">
        <Badge tone={CONTRACT_STATUS_TONES[contract.status]}>
          {CONTRACT_STATUSES[contract.status]}
        </Badge>
        {contract.has_modified_clauses ? <Badge tone="warning">Cláusulas modificadas</Badge> : null}
      </span>
    ),
    mark: contract.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Tipo', value: CONTRACT_KINDS[contract.kind] },
            { label: 'Cliente', value: contract.party.name },
            { label: 'Valor', value: formatPesos(contract.value) },
            {
              label: 'Vigencia',
              value: `${formatDate(contract.starts_on)} – ${formatDate(contract.ends_on)}`,
            },
          ]}
        />
        <RowActions>
          <OpenRecord href={CONTRACT_PATHS.contract(contract.id)} label="Abrir el contrato" />
        </RowActions>
      </>
    ),
  };
}

function SearchForm({ onApply }: { readonly onApply: (filters: Filters) => void }): JSX.Element {
  const [values, setValues] = useState(NO_FILTERS);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onApply(values);
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
    >
      <FormField
        id="buscar-contrato"
        label="Buscar por código, título o cliente"
        required={false}
        value={values.q}
        onChange={(event) => {
          setValues({ ...values, q: event.target.value });
        }}
      />
      <SelectField
        id="estado-contrato"
        label="Estado"
        required={false}
        options={STATUS_OPTIONS}
        value={values.status}
        onChange={(event) => {
          setValues({ ...values, status: event.target.value });
        }}
      />
      <Button type="submit" variant="outline">
        Buscar
      </Button>
    </form>
  );
}

function Results(props: { readonly filters: Filters }): JSX.Element {
  const trail = useCursorTrail();
  const page = useContracts({ ...props.filters, cursor: trail.cursor, limit: '25' });
  const filtered = props.filters.q !== '' || props.filters.status !== '';
  return (
    <QueryState query={page} loadingLabel="Cargando los contratos">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<FileSignature />}
            title={filtered ? 'No hay contratos con esos filtros' : 'Todavía no hay contratos'}
            description={
              filtered
                ? 'Cambie la búsqueda o el estado.'
                : 'Genere el primero desde una plantilla o desde una cotización aceptada.'
            }
          />
        ) : (
          <>
            <HrRows
              label="Contratos"
              items={data.data}
              empty=""
              keyOf={(contract) => contract.id}
              rowOf={contractRow}
            />
            <Pager page={data} {...trail.pager} />
          </>
        )
      }
    </QueryState>
  );
}

export function ContractList(): JSX.Element {
  const { can } = usePermissions();
  const [filters, setFilters] = useState(NO_FILTERS);
  const actions = (
    <div className="flex flex-wrap gap-2">
      <ReportExport report="contracts" />
      {can('contract.create') ? (
        <Button asChild>
          <Link href={CONTRACT_PATHS.create}>Nuevo contrato</Link>
        </Button>
      ) : null}
    </div>
  );
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Contratos"
        description="Contratos, acuerdos de confidencialidad y órdenes de servicio."
      />
      <HrBlock id="contratos" title="Todos los contratos">
        <ListToolbar action={actions}>
          <SearchForm onApply={setFilters} />
        </ListToolbar>
        {/* Con otros filtros, la lista vuelve a la primera página. */}
        <Results key={`${filters.q}|${filters.status}`} filters={filters} />
      </HrBlock>
    </div>
  );
}
