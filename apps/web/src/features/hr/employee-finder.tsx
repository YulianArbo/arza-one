'use client';

import { ForbiddenState } from '@arza/ui';
import type { JSX } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { usePermissions } from '../session/permissions';
import { EmployeeSearchBox } from './employee-search-box';

// «Ficha del colaborador» (B52): empieza vacía. Se busca a la persona y se abre su ficha.

const NOTES = [
  {
    title: 'No hay lista abierta',
    text: 'Los datos de cada persona se abren uno a uno, cuando se necesitan para el trabajo.',
  },
  {
    title: 'Cada quien ve lo que le corresponde',
    text: 'Las pestañas dependen de sus permisos y cada consulta queda registrada.',
  },
  {
    title: 'Cómo buscar',
    text: 'Escriba el documento completo, o el nombre y al menos un apellido. Las tildes no importan.',
  },
] as const;

function Notes(): JSX.Element {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {NOTES.map(({ title, text }) => (
        <li key={title} className="flex flex-col gap-1 rounded-xl border bg-card p-4">
          <p className="font-semibold">{title}</p>
          <p className="text-[0.8125rem] text-muted-foreground">{text}</p>
        </li>
      ))}
    </ul>
  );
}

export function EmployeeFinder(): JSX.Element {
  const { canAll } = usePermissions();
  if (!canAll('hr.employee.read')) return <ForbiddenState />;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ficha del colaborador"
        description="Busque a la persona para abrir su ficha."
      />
      <EmployeeSearchBox>
        <Notes />
      </EmployeeSearchBox>
    </div>
  );
}
