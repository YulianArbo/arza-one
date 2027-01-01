'use client';

import { mySpaceResponseSchema, type MyBreaks } from '@arza/contracts';
import { PersonStanding } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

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
        <Link
          href="/app/perfil/pausas-activas"
          className="arza-band min-h-40 grid-cols-[minmax(0,1fr)_auto] transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
        >
          <span className="flex flex-col gap-1">
            <span className="font-heading text-card-title font-semibold">Pausas activas</span>
            <span className="text-sm font-medium">{progressText(breaks.data)}</span>
          </span>
          <PersonStanding aria-hidden="true" className="size-16" strokeWidth={1.5} />
        </Link>
      </div>
    </section>
  );
}
