'use client';

import { usePathname } from 'next/navigation';
import type { JSX, ReactNode } from 'react';

import { ShellFrame } from '../../components/app-shell/shell-frame';
import { PortalSidebar } from './portal-menu';
import { usePortalTerms } from './portal-queries';
import { portalModule, portalSectionAt } from './portal-sections';
import { PortalTopBar } from './portal-top-bar';

/**
 * Estructura del portal de clientes (31/12/2026): la misma de la plataforma, con un color por
 * sección. El primer ingreso usa el de Inicio aunque la dirección sea la de otra sección.
 */
export function PortalShell({ children }: { readonly children: ReactNode }): JSX.Element {
  const section = portalSectionAt(usePathname());
  const terms = usePortalTerms().data;
  const waiting = terms !== undefined && terms.status !== 'accepted';
  return (
    <ShellFrame
      module={portalModule(waiting ? undefined : section)}
      menu={<PortalSidebar />}
      bar={<PortalTopBar />}
    >
      {children}
    </ShellFrame>
  );
}
