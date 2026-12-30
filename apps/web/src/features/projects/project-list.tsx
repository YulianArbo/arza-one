'use client';

import { projectStatusSchema, type ProjectOptions, type ProjectSummary } from '@arza/contracts';
import {
  Badge,
  Button,
  EmptyState,
  FactList,
  FormField,
  HighlightCard,
  Pager,
  SelectField,
  useCursorTrail,
} from '@arza/ui';
import { FolderKanban } from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX, type ReactNode, type SubmitEvent } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { ListToolbar, OpenRecord } from '../../components/record-parts';
import { RecordTable } from '../../components/record-table';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { formatPesos, optionsOf } from '../crm/labels';
import { HrBlock, RowActions, type HrRow } from '../hr/hr-block';
import { ReportExport } from '../reports/report-export';
import { usePermissions } from '../session/permissions';
import { PROJECT_PATHS, PROJECT_STATUS_TONES, PROJECT_STATUSES } from './labels';
import { ProjectPortfolio } from './project-portfolio';
import { useProjectOptions, useProjects } from './queries';

// Proyectos (B26, numeral 16.4, patrón de listado): los más recientes primero, con su estado, su
// avance y su líder. El Equipo de proyecto ve solo aquellos donde es miembro. Quien crea proyectos
// ve además los contratos vigentes que todavía no tienen proyecto.

const STATUS_OPTIONS = optionsOf(projectStatusSchema.options, PROJECT_STATUSES, 'Todos');

interface Filters {
  readonly q: string;
  readonly status: string;
}

const NO_FILTERS: Filters = { q: '', status: '' };

function ProjectBadge({ project }: { readonly project: ProjectSummary }): JSX.Element {
  return (
    <Badge tone={PROJECT_STATUS_TONES[project.status]}>{PROJECT_STATUSES[project.status]}</Badge>
  );
}

function datesOf(project: ProjectSummary): string {
  return `${formatDate(project.starts_on)} – ${formatDate(project.ends_on)}`;
}

function projectCells(project: ProjectSummary): readonly ReactNode[] {
  return [
    <div key="proyecto">
      <Link
        href={PROJECT_PATHS.project(project.id)}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        {project.code}
      </Link>
      <p className="text-xs text-muted-foreground">{project.name}</p>
    </div>,
    project.party.name,
    project.manager?.name ?? '—',
    datesOf(project),
    <span key="avance" className="tabular-nums">
      {String(project.progress.percent)} %
    </span>,
    <ProjectBadge key="estado" project={project} />,
  ];
}

/** El mismo proyecto en el celular. */
function projectRow(project: ProjectSummary): HrRow {
  return {
    code: project.code,
    title: project.name,
    detail: `${project.party.name} · ${String(project.progress.percent)} %`,
    status: <ProjectBadge project={project} />,
    content: (
      <>
        <FactList
          facts={[
            { label: 'Líder', value: project.manager?.name ?? '—' },
            { label: 'Fechas', value: datesOf(project) },
            { label: 'Avance', value: `${String(project.progress.percent)} %` },
          ]}
        />
        <RowActions>
          <OpenRecord href={PROJECT_PATHS.project(project.id)} label="Abrir el proyecto" />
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
        id="buscar-proyecto"
        label="Buscar por código, nombre o cliente"
        required={false}
        value={values.q}
        onChange={(event) => {
          setValues({ ...values, q: event.target.value });
        }}
      />
      <SelectField
        id="estado-proyecto"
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
  const page = useProjects({ ...props.filters, cursor: trail.cursor, limit: '25' });
  const filtered = props.filters.q !== '' || props.filters.status !== '';
  return (
    <QueryState query={page} loadingLabel="Cargando los proyectos">
      {(data) =>
        data.data.length === 0 ? (
          <EmptyState
            icon={<FolderKanban />}
            title={filtered ? 'No hay proyectos con esos filtros' : 'Todavía no hay proyectos'}
            description={
              filtered
                ? 'Cambie la búsqueda o el estado.'
                : 'Aquí aparecen los proyectos donde usted participa o que puede consultar.'
            }
          />
        ) : (
          <>
            <RecordTable
              label="Proyectos"
              headers={['Proyecto', 'Cliente', 'Líder', 'Fechas', 'Avance', 'Estado']}
              items={data.data}
              keyOf={(project) => project.id}
              cellsOf={projectCells}
              rowOf={projectRow}
            />
            <Pager page={data} {...trail.pager} />
          </>
        )
      }
    </QueryState>
  );
}

/** Contratos vigentes sin proyecto: cada uno se vuelve proyecto con un clic. */
function PendingContracts({ options }: { readonly options: ProjectOptions }): JSX.Element | null {
  if (options.contracts.length === 0) return null;
  return (
    <HighlightCard title="Contratos vigentes sin proyecto">
      <ul className="flex flex-col gap-2 text-sm">
        {options.contracts.map((contract) => (
          <li key={contract.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="font-medium">{contract.code}</span> · {contract.title} ·{' '}
              {contract.party.name} · {formatPesos(contract.value)}
            </span>
            <Button asChild variant="outline" size="sm">
              <Link
                href={PROJECT_PATHS.fromContract(contract.id)}
                aria-label={`Crear el proyecto del contrato ${contract.code}`}
              >
                Crear el proyecto
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </HighlightCard>
  );
}

export function ProjectList(): JSX.Element {
  const { can } = usePermissions();
  const canCreate = can('project.create');
  const options = useProjectOptions(canCreate);
  const [filters, setFilters] = useState(NO_FILTERS);
  const actions = (
    <div className="flex flex-wrap gap-2">
      <ReportExport report="projects" />
      {canCreate ? (
        <Button asChild>
          <Link href={PROJECT_PATHS.create}>Nuevo proyecto</Link>
        </Button>
      ) : null}
    </div>
  );
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Proyectos"
        description="Elija un proyecto para revisar su avance. Abajo están todos, con búsqueda y filtros."
      />
      <ProjectPortfolio />
      {options.data === undefined ? null : <PendingContracts options={options.data} />}
      <HrBlock id="proyectos" title="Todos los proyectos">
        <ListToolbar action={actions}>
          <SearchForm onApply={setFilters} />
        </ListToolbar>
        {/* Con otros filtros, la lista vuelve a la primera página. */}
        <Results key={`${filters.q}|${filters.status}`} filters={filters} />
      </HrBlock>
    </div>
  );
}
