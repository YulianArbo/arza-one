'use client';

import type {
  PortalDeliverable,
  PortalMilestone,
  PortalProjectDetail,
  ProjectStatus,
} from '@arza/contracts';
import {
  Button,
  HighlightCard,
  ProgressPath,
  ProgressStrips,
  SectionTabs,
  type StripState,
} from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RecordPath } from '../../components/record-parts';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { HrRows, RowActions, type HrRow } from '../hr/hr-block';
import { usePermissions } from '../session/permissions';
import {
  ACCEPTANCE_STATUSES,
  DELIVERABLE_STATUSES,
  Fact,
  MILESTONE_STATUSES,
  PROJECT_STATUSES,
  Progress,
  StatusBadge,
} from './portal-bits';
import { usePortalProject } from './portal-queries';
import { PORTAL_PATHS } from './portal-sections';

// Ficha de un proyecto en el portal (B30; 31/12/2026): en qué va, sus hitos y sus entregables con el
// acta. Nunca horas, dinero ni notas del equipo.

const PATH: readonly ProjectStatus[] = ['planning', 'in_progress', 'closing', 'closed'];

/** «En riesgo» sigue siendo ejecución; «Pausado» no llena franjas y lo explica con calma. */
function ProjectPath({ status }: { readonly status: ProjectStatus }): JSX.Element | null {
  if (status === 'paused') {
    return (
      <ProgressPath
        steps={PATH.map((step) => PROJECT_STATUSES[step])}
        status={PROJECT_STATUSES.paused}
        current={null}
        note="Sin avance mientras esté pausado"
      />
    );
  }
  return (
    <RecordPath
      path={PATH}
      labels={PROJECT_STATUSES}
      status={status}
      countsAs={{ at_risk: 'in_progress' }}
    />
  );
}

function milestoneStrip(milestone: PortalMilestone): StripState {
  return milestone.status === 'pending' ? 'empty' : 'done';
}

function Milestones({ items }: { readonly items: readonly PortalMilestone[] }): JSX.Element {
  if (items.length === 0) {
    return <p className="text-muted-foreground">El proyecto no tiene hitos todavía.</p>;
  }
  const strips = items.map(milestoneStrip);
  const done = strips.filter((strip) => strip === 'done').length;
  const summary = `${String(done)} de ${String(items.length)} ${items.length === 1 ? 'hito cumplido' : 'hitos cumplidos'}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="font-semibold">{summary}</p>
        <ProgressStrips label={summary} strips={strips} />
      </div>
      <HrRows
        label="Hitos"
        items={items}
        empty=""
        keyOf={(milestone) => milestone.id}
        rowOf={(milestone) => ({
          title: milestone.name,
          detail: formatDate(milestone.due_on),
          status: <StatusBadge status={milestone.status} labels={MILESTONE_STATUSES} />,
        })}
      />
    </div>
  );
}

/** Lleva a «Por aprobar»: el entregable no trae cuál es su firma. */
function OpenApprovals(): JSX.Element | null {
  if (!usePermissions().can('portal.contract.read')) return null;
  return (
    <RowActions>
      <Button asChild size="sm" variant="outline">
        <Link href={PORTAL_PATHS.approvals}>Abrir aprobaciones</Link>
      </Button>
    </RowActions>
  );
}

function deliverableRow({ milestone, acceptance, ...deliverable }: PortalDeliverable): HrRow {
  return {
    title: deliverable.name,
    detail: deliverable.version_label,
    status: <StatusBadge status={deliverable.status} labels={DELIVERABLE_STATUSES} />,
    content:
      milestone === null && acceptance === null ? null : (
        <>
          {milestone === null ? null : <Fact label="Hito">{milestone}</Fact>}
          {acceptance === null ? null : (
            <Fact label="Acta">
              {ACCEPTANCE_STATUSES[acceptance.status]} · responder antes del{' '}
              {formatDate(acceptance.respond_by)}
            </Fact>
          )}
          {acceptance?.status === 'in_signature' ? <OpenApprovals /> : null}
        </>
      ),
  };
}

function ProjectAdvance({ project }: { readonly project: PortalProjectDetail }): JSX.Element {
  return (
    <HighlightCard title="Avance">
      <Progress percent={project.progress_pct} label="Avance de las tareas" />
      <div className="grid gap-x-10 gap-y-1 sm:grid-cols-2">
        <Fact label="Desde">{formatDate(project.starts_on)}</Fact>
        <Fact label="Hasta">{formatDate(project.ends_on)}</Fact>
      </div>
      <ProjectPath status={project.status} />
    </HighlightCard>
  );
}

function ProjectDetailView({ project }: { readonly project: PortalProjectDetail }): JSX.Element {
  return (
    <>
      <PageHeader
        title={project.name}
        description={project.description ?? project.code}
        status={<StatusBadge status={project.status} labels={PROJECT_STATUSES} />}
      />
      <ProjectAdvance project={project} />
      <SectionTabs
        label="Hitos y entregables del proyecto"
        tabs={[
          {
            id: 'hitos',
            label: 'Hitos',
            content: () => <Milestones items={project.milestones} />,
          },
          {
            id: 'entregables',
            label: 'Entregables',
            content: () => (
              <HrRows
                label="Entregables"
                items={project.deliverables}
                empty="Aún no hay entregables entregados."
                keyOf={(deliverable) => deliverable.id}
                rowOf={deliverableRow}
              />
            ),
          },
        ]}
      />
    </>
  );
}

export function PortalProjectPage({ id }: { readonly id: string }): JSX.Element {
  const project = usePortalProject(id);
  return (
    <QueryState query={project} loadingLabel="Cargando el proyecto">
      {(data) => <ProjectDetailView project={data} />}
    </QueryState>
  );
}
