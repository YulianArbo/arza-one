'use client';

import type { PortalHome } from '@arza/contracts';
import { Button, EmptyState } from '@arza/ui';
import { CalendarClock } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { formatDate } from '../../lib/format/date-time';
import { QueryState } from '../administration/query-state';
import { usePermissions } from '../session/permissions';
import { MainProjectCard, ReviewCard } from './portal-home-cards';
import { usePortalHome } from './portal-queries';
import { PORTAL_PATHS, PROJECTS_MODULE } from './portal-sections';

// Inicio del cliente (B30, ficha 17.10; B22B F5b, bocetos 24 y 29): el avance de su proyecto, lo
// que espera su respuesta, el acceso a soporte y los próximos hitos.

function Milestones({ home }: { readonly home: PortalHome }): JSX.Element {
  if (home.next_milestones.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock />}
        title="Sin hitos próximos"
        description="Cuando sus proyectos tengan hitos por cumplir, los verá aquí."
      />
    );
  }
  return (
    <ol
      data-module={PROJECTS_MODULE}
      aria-label="Próximos hitos"
      className="divide-y overflow-hidden rounded-xl border bg-card"
    >
      {home.next_milestones.map((milestone) => (
        <li key={`${milestone.project_id}-${milestone.name}`}>
          <Link
            href={PORTAL_PATHS.project(milestone.project_id)}
            className="arza-sweep flex min-h-15 flex-wrap items-center justify-between gap-x-3 px-4 py-3 -outline-offset-4"
          >
            <span className="font-semibold">
              {milestone.name}{' '}
              <span className="block text-sm font-normal text-muted-foreground">
                {milestone.project}
              </span>
            </span>{' '}
            <span className="tabular-nums">{formatDate(milestone.due_on)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

function SupportLink(): JSX.Element | null {
  if (!usePermissions().can('portal.ticket.read')) return null;
  return (
    <Button asChild variant="outline" className="self-start">
      <Link href={PORTAL_PATHS.support}>Consultar soporte</Link>
    </Button>
  );
}

export function PortalHomePage(): JSX.Element {
  const home = usePortalHome();
  return (
    <QueryState query={home} loadingLabel="Cargando su resumen">
      {(data) => (
        <>
          <PageHeader
            eyebrow={data.company}
            title="Su espacio de cliente"
            description="Consulte el avance de su proyecto y los documentos que requieren atención."
          />
          <div className="grid gap-4 lg:grid-cols-3">
            <MainProjectCard />
            <ReviewCard home={data} />
          </div>
          <SupportLink />
          <section className="flex flex-col gap-3" aria-labelledby="hitos-titulo">
            <h2 id="hitos-titulo" className="font-heading text-card-title font-semibold">
              Próximos hitos
            </h2>
            <Milestones home={data} />
          </section>
        </>
      )}
    </QueryState>
  );
}
