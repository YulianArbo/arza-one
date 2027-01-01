'use client';

import { Button } from '@arza/ui';
import Link from 'next/link';
import type { JSX } from 'react';

import { ActionIcon } from '../../lib/ui/action-icon';
import { usePermissions } from '../session/permissions';
import { LOAD_PATH, OWN_PATH, trainingsOpen } from './training-access';

// Accesos a las capacitaciones internas desde Mi espacio y Mi equipo (B53), ocultos hasta el paso 8.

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
export function LoadTrainingsLink(): JSX.Element | null {
  return trainingsOpen() ? <GoTo href={LOAD_PATH} label="Ir a Capacitaciones internas" /> : null;
}

/** En la formación de Mi espacio: las propias y, con permiso de compañía, las que se cargan. */
export function OwnTrainingLinks(): JSX.Element | null {
  const { can } = usePermissions();
  if (!trainingsOpen()) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <GoTo href={OWN_PATH} label="Ir a Mis capacitaciones" />
      {can('hr.training.company') ? <LoadTrainingsLink /> : null}
    </div>
  );
}
