'use client';

import { usePathname } from 'next/navigation';
import type { JSX } from 'react';

import { CrumbTrail } from './crumb-trail';
import { breadcrumbFor } from './navigation';

/** Ruta de navegación de la zona 2 (16.3): Inicio › módulo › submódulo. */
export function AppBreadcrumb(): JSX.Element {
  return <CrumbTrail items={breadcrumbFor(usePathname())} />;
}
