'use client';

import { mySpaceResponseSchema, type MyBreaks } from '@arza/contracts';
import { HeartHandshake, PersonStanding, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { createElement, type JSX } from 'react';

import { useMyBreaks } from '../breaks/break-queries';
import { useHrQuery } from '../hr/hr-queries';
import { usePermissions } from '../session/permissions';

function progressText(day: MyBreaks | undefined): string {
  if (day === undefined) return 'Haga su pausa y quede registrada';
  if (day.state === 'no_program') return 'SST está preparando el programa';
  if (day.programmed === 0) return 'Hoy no tiene pausas programadas';
  return day.counted >= day.programmed
    ? `Completó las ${String(day.programmed)} de hoy`
    : `Lleva ${String(day.counted)} de ${String(day.programmed)} hoy`;
}

/** Botón grande; con `module`, toma ese color en vez del de Mi perfil. */
function BigLink(props: {
  readonly href: string;
  readonly title: string;
  readonly note: string;
  readonly icon: LucideIcon;
  readonly module?: string;
}): JSX.Element {
  return (
    <div data-module={props.module}>
      <Link
        href={props.href}
        className="arza-band min-h-40 grid-cols-[minmax(0,1fr)_auto] transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
      >
        <span className="flex flex-col gap-1">
          <span className="font-heading text-card-title font-semibold">{props.title}</span>
          <span className="text-sm font-medium">{props.note}</span>
        </span>
        {createElement(props.icon, {
          'aria-hidden': true,
          className: 'size-16',
          strokeWidth: 1.5,
        })}
      </Link>
    </div>
  );
}

/** «Para usted» (B53): accesos de bienestar, solo para quien tiene ficha de colaborador activa. */
export function ProfileForYou(): JSX.Element | null {
  const { can } = usePermissions();
  const allowed = can('hr.employee.read') && can('sst.incident.report');
  const space = useHrQuery('/v1/hr/me', mySpaceResponseSchema, allowed);
  const active = allowed && (space.data?.employment ?? null) !== null;
  const breaks = useMyBreaks(active);
  if (!active) return null;
  return (
    <section aria-labelledby="perfil-para-usted">
      <h2 id="perfil-para-usted" className="mb-4 font-heading text-card-title font-semibold">
        Para usted
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <BigLink
          href="/app/perfil/pausas-activas"
          title="Pausas activas"
          note={progressText(breaks.data)}
          icon={PersonStanding}
        />
        <BigLink
          href="/app/perfil/bienestar-y-formacion"
          title="Bienestar y formación"
          note="Cartelera, cursos y lo suyo"
          icon={HeartHandshake}
          module="bienestar"
        />
      </div>
    </section>
  );
}
