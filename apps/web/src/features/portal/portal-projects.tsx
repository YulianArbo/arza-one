'use client';

import type { PortalProjectSummary } from '@arza/contracts';
import { EmptyState } from '@arza/ui';
import { FolderKanban } from 'lucide-react';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { Fact, OpenCard, PROJECT_STATUSES, Progress, StatusBadge } from './portal-bits';
import { usePortalProjects } from './portal-queries';
import { PORTAL_PATHS } from './portal-sections';

// Proyectos del cliente (B30, ficha 17.10): avance y próximo hito. Nunca horas, dinero ni notas del
// equipo; el usuario del cliente ve solo los que su administrador le asignó.

function ProjectCard({ project }: { readonly project: PortalProjectSummary }): JSX.Element {
  return (
    <OpenCard href={PORTAL_PATHS.project(project.id)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-heading font-semibold">
          {project.name}
          <span className="block text-sm font-normal text-muted-foreground">{project.code}</span>
        </h2>
        <StatusBadge status={project.status} labels={PROJECT_STATUSES} />
      </div>
      <Progress percent={project.progress_pct} label="Avance" />
      <Fact label="Próximo hito">
        {project.next_milestone === null
          ? 'Sin hitos pendientes'
          : `${project.next_milestone.name} · ${formatDate(project.next_milestone.due_on)}`}
      </Fact>
      {project.awaiting_client > 0 ? (
        <Fact label="Actas que esperan su respuesta">{project.awaiting_client}</Fact>
      ) : null}
    </OpenCard>
  );
}

/** Resumen bajo el título (boceto 25): con un proyecto, su avance y su próximo hito. */
function projectsSummary(projects: readonly PortalProjectSummary[]): string {
  const [only] = projects;
  if (projects.length !== 1 || only === undefined) return 'Avance, hitos y entregables.';
  const next = only.next_milestone;
  const pct = `${String(only.progress_pct)} % de avance`;
  return next === null ? pct : `${pct} · próximo hito el ${formatDate(next.due_on)}`;
}

export function PortalProjectsPage(): JSX.Element {
  const projects = usePortalProjects();
  return (
    <>
      <PageHeader title="Proyectos" description={projectsSummary(projects.data?.data ?? [])} />
      <QueryState query={projects} loadingLabel="Cargando sus proyectos">
        {(data) =>
          data.data.length === 0 ? (
            <EmptyState
              icon={<FolderKanban />}
              title="Aún no hay proyectos para mostrar"
              description="Aquí verá sus proyectos desde que inicien. Si espera ver uno, pida a su administrador que se lo asigne."
            />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2" aria-label="Proyectos">
              {data.data.map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </>
  );
}
