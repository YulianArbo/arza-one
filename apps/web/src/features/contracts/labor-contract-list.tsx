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
  FormField,
  HighlightCard,
  Pager,
  SelectField,
  SimpleTable,
  TableCell,
  TableRow,
  useCursorTrail,
} from '@arza/ui';
import { useQuery } from '@tanstack/react-query';
import { FileSignature } from 'lucide-react';
import Link from 'next/link';
import { useState, type ChangeEvent, type JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { useApiClient } from '../../lib/api/api-provider';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { optionsOf } from '../crm/labels';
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

function ContractRow({ contract }: { readonly contract: LaborContract }): JSX.Element {
  return (
    <TableRow>
      <TableCell>
        <Link
          href={`/app/talento-y-sst/colaboradores/${contract.employee.id}`}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {contract.employee.name}
        </Link>
        <p className="text-xs text-muted-foreground">{contract.position}</p>
      </TableCell>
      <TableCell>
        {CONTRACT_TYPES[contract.type]}
        {contract.record_code === null ? null : (
          <p className="text-xs text-muted-foreground">{contract.record_code}</p>
        )}
      </TableCell>
      <TableCell>
        {formatDate(contract.starts_on)}
        {contract.ends_on === null
          ? ' · sin fecha de terminación'
          : ` – ${formatDate(contract.ends_on)}`}
      </TableCell>
      <TableCell>
        <Amendments rows={contract.amendments} />
      </TableCell>
      <TableCell>
        <Badge tone={TONES[contract.status]}>{EMPLOYMENT_CONTRACT_STATUS[contract.status]}</Badge>
      </TableCell>
    </TableRow>
  );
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
            <SimpleTable
              caption="Contratos laborales"
              scrollLabel="Contratos laborales; desplácese a los lados para ver todas las columnas"
              headers={['Colaborador', 'Contrato', 'Vigencia', 'Prórrogas y otrosíes', 'Estado']}
            >
              {data.data.map((contract) => (
                <ContractRow key={contract.id} contract={contract} />
              ))}
            </SimpleTable>
            <Pager page={data} {...trail.pager} />
          </>
        )
      }
    </QueryState>
  );
}

export function LaborContractList(): JSX.Element {
  const [filters, setFilters] = useState(NO_FILTERS);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Contratos laborales"
        description="Contratos de los colaboradores con sus prórrogas y otrosíes. Se preparan y se firman en la ficha de cada persona."
        action={<ReportExport report="labor_contracts" />}
      />
      <HighlightCard title="Todos los contratos laborales">
        <SearchForm onApply={setFilters} />
        <Results key={Object.values(filters).join('|')} filters={filters} />
      </HighlightCard>
    </div>
  );
}
