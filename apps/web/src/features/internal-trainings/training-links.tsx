'use client';

import type { InternalTraining } from '@arza/contracts';
import { Button } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { ActionIcon } from '../../lib/ui/action-icon';
import { usePermissions } from '../session/permissions';
import { LOAD_PATH, OWN_PATH } from './training-access';

// Accesos a las capacitaciones internas desde Mi espacio y Mi equipo, y a su informe (B53).

function GoTo(props: { readonly href: string; readonly label: string }): JSX.Element {
  return (
    <Button asChild variant="outline">
      <Link href={props.href}>
        <ActionIcon label={props.label} />
        {props.label}
      </Link>
    </Button>
  );
}

/** Para un jefe, en «Mi equipo». */
export function LoadTrainingsLink(): JSX.Element {
  return <GoTo href={LOAD_PATH} label="Ir a Capacitaciones internas" />;
}

/** En la formación de Mi espacio: las propias y, con permiso de compañía, las que se cargan. */
export function OwnTrainingLinks(): JSX.Element {
  const { can } = usePermissions();
  return (
    <div className="flex flex-wrap gap-2">
      <GoTo href={OWN_PATH} label="Ir a Mis capacitaciones" />
      {can('hr.training.company') ? <LoadTrainingsLink /> : null}
    </div>
  );
}

/** El informe existe desde que se publica; una cancelada no lo tiene. */
export function ReportLink({
  training,
}: {
  readonly training: InternalTraining;
}): JSX.Element | null {
  const { id, title, stage } = training;
  if (stage !== 'published' && stage !== 'closed') return null;
  return (
    <Button asChild size="sm" variant="outline">
      <Link href={`${LOAD_PATH}/${id}/informe`} aria-label={`Ver informe: ${title}`}>
        <ActionIcon label="Ver informe" />
        Ver informe
      </Link>
    </Button>
  );
}
