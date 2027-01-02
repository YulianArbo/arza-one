'use client';

import {
  CONTRACT_AMENDMENT_KINDS,
  CONTRACT_AMENDMENT_STATUS,
  CONTRACT_TYPES,
  contractTypeSchema,
  EMPLOYMENT_CONTRACT_STATUS,
  employmentContractStatusSchema,
  laborContractListResponseSchema,
  type EmploymentContractStatus,
  type LaborContract,
} from '@arza/contracts';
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
import { useQuery } from '@tanstack/react-query';
import { FileSignature } from 'lucide-react';
import { useState, type ChangeEvent, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { SearchResults, useSearchFirst } from '../../components/search-first';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { optionsOf } from '../crm/labels';
import { HrBlock, HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { queryString } from '../parties/queries';
import { ReportExport } from '../reports/report-export';

// Contratos laborales con sus prórrogas y otrosíes (B52, etapa 4). Solo los ven Talento Humano y la
// Dirección; no muestran salarios. Cada uno se abre en la ficha del colaborador, donde se firma.

const TYPE_OPTIONS = optionsOf(contractTypeSchema.options, CONTRACT_TYPES, 'Todos');
const STATUS_OPTIONS = optionsOf(
  employmentContractStatusSchema.options,
  EMPLOYMENT_CONTRACT_STATUS,
  'Todos',
);
const TONES: Readonly<
  Record<EmploymentContractStatus, 'neutral' | 'success' | 'warning' | 'info'>
> = {
  preparing: 'warning',
  in_signature: 'info',
  signed: 'success',
  cancelled: 'neutral',
  registered: 'success',
};

interface Filters {
  readonly q: string;
  readonly type: string;
  readonly status: string;
}
const NO_FILTERS: Filters = { q: '', type: '', status: '' };

type Changed = ChangeEvent<HTMLInputElement | HTMLSelectElement>;

/** Lo escrito en el buscador y lo que lleva cada campo. */
function useFilterFields() {
  const [values, setValues] = useState(NO_FILTERS);
  const field = (key: keyof Filters) => ({
    required: false,
    value: values[key],
    onChange: (event: Changed) => {
      setValues({ ...values, [key]: event.target.value });
    },
  });
  return { values, field };
}

function SearchForm({ onApply }: { readonly onApply: (filters: Filters) => void }): JSX.Element {
  const { values, field } = useFilterFields();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply(values);
      }}
      role="search"
      className="grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-end"
    >
      <FormField
        id="buscar-contrato-laboral"
        label="Buscar por colaborador o código"
        {...field('q')}
      />
      <SelectField
        id="tipo-contrato-laboral"
        label="Tipo de contrato"
        options={TYPE_OPTIONS}
        {...field('type')}
      />
      <SelectField
        id="estado-contrato-laboral"
        label="Estado"
        options={STATUS_OPTIONS}
        {...field('status')}
      />
      <Button type="submit" variant="outline">
        Buscar
      </Button>
    </form>
  );
}

function Amendments({ rows }: { readonly rows: LaborContract['amendments'] }): JSX.Element {
  if (rows.length === 0) return <span className="text-muted-foreground">Ninguno</span>;
  return (
    <ul className="space-y-1">
      {rows.map(({ id, code, kind, status }) => (
        <li key={id}>
          {code} · {CONTRACT_AMENDMENT_KINDS[kind]} · {CONTRACT_AMENDMENT_STATUS[status]}
        </li>
      ))}
    </ul>
  );
}

function validityOf({ starts_on, ends_on }: LaborContract): string {
  const end = ends_on === null ? ' · sin fecha de terminación' : ` – ${formatDate(ends_on)}`;
  return `${formatDate(starts_on)}${end}`;
}

function contractRow(contract: LaborContract): HrRow {
  return {
    title: contract.employee.name,
    detail: contract.position,
    status: (
      <Badge tone={TONES[contract.status]}>{EMPLOYMENT_CONTRACT_STATUS[contract.status]}</Badge>
    ),
    mark: contract.status,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Contrato', value: CONTRACT_TYPES[contract.type] },
            ...(contract.record_code === null
              ? []
              : [{ label: 'Código', value: contract.record_code }]),
            { label: 'Vigencia', value: validityOf(contract) },
            {
              label: 'Prórrogas y otrosíes',
              value: <Amendments rows={contract.amendments} />,
            },
          ]}
        />
        <RowActions>
          <OpenRecord
            href={`/app/talento-y-sst/colaboradores/${contract.employee.id}`}
            label="Abrir la ficha"
          />
        </RowActions>
      </>
    ),
  };
}

function Results({ filters }: { readonly filters: Filters }): JSX.Element {
  const api = useApiClient();
  const trail = useCursorTrail();
  const search = queryString({ ...filters, cursor: trail.cursor, limit: '25' });
  const page = useQuery({
    queryKey: ['contracts', 'labor', search],
    queryFn: ({ signal }) =>
      api.get(`/v1/hr/contracts?${search}`, { schema: laborContractListResponseSchema, signal }),
  });
  return (
    <QueryState query={page} loadingLabel="Cargando los contratos laborales">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<FileSignature />}
            title="No hay contratos laborales para mostrar"
            description="Cambie la búsqueda. Los contratos nuevos se preparan al vincular a un candidato en Talento Humano."
          />
        ) : (
          <>
            <HrRows
              label="Contratos laborales"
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

export function LaborContractList(): JSX.Element {
  const search = useSearchFirst<Filters>(2);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Contratos laborales"
        description="Contratos de los colaboradores con sus prórrogas y otrosíes. Se preparan y se firman en la ficha de cada persona."
      />
      <HrBlock id="contratos-laborales" title="Buscar contratos laborales">
        <ListToolbar action={<ReportExport report="labor_contracts" />}>
          <SearchForm onApply={search.search} />
        </ListToolbar>
        <SearchResults search={search}>{(filters) => <Results filters={filters} />}</SearchResults>
      </HrBlock>
    </div>
  );
}
