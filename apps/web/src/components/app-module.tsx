'use client';

import { ModuleScope } from '@arza/ui';
import type { ComponentProps, JSX } from 'react';

import { lookForAction } from '../lib/ui/action-look';

/** Contenedor con el color de un módulo (su slug del menú) y el catálogo de íconos por verbo. */
export function AppModule(props: Omit<ComponentProps<typeof ModuleScope>, 'lookFor'>): JSX.Element {
  return <ModuleScope lookFor={lookForAction} {...props} />;
}
