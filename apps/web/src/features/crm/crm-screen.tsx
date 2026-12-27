'use client';

import type { JSX, ReactNode } from 'react';

import { PageHeader } from '../../components/app-shell/page-header';
import { RequirePermission } from '../session/permissions';

// Marco de las pantallas de Comercial (B22): permiso, título y contenido.

export function CrmScreen(props: {
  readonly anyOf: readonly string[];
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <RequirePermission anyOf={props.anyOf}>
      <div className="flex flex-col gap-5">
        <PageHeader title={props.title} description={props.description} />
        {props.children}
      </div>
    </RequirePermission>
  );
}
