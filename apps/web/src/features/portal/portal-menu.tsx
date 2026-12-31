'use client';

import { usePathname } from 'next/navigation';
import type { JSX } from 'react';

import { MenuLink } from '../../components/app-shell/menu-link';
import { MobileMenu } from '../../components/app-shell/mobile-menu';
import { SidebarFrame } from '../../components/app-shell/sidebar-frame';
import { usePermissions } from '../session/permissions';
import {
  PORTAL_PATHS,
  PORTAL_SECTIONS,
  portalModule,
  portalPath,
  portalSectionAt,
} from './portal-sections';

const MENU_LABEL = 'Secciones del portal';

/**
 * Las secciones que el rol de la persona permite (B30), cada una con su color (31/12/2026). La API
 * decide igual en cada petición.
 */
function SectionList(props: {
  readonly collapsible: boolean;
  readonly onNavigate?: () => void;
}): JSX.Element {
  const current = portalSectionAt(usePathname());
  const permissions = usePermissions();
  return (
    <ul className="flex flex-col gap-0.5">
      {PORTAL_SECTIONS.filter((section) => permissions.can(section.permission)).map((section) => (
        <li key={section.slug} data-module={portalModule(section)}>
          <MenuLink
            href={portalPath(section)}
            label={section.label}
            icon={section.icon}
            motion="draw"
            current={section === current ? 'page' : undefined}
            {...props}
          />
        </li>
      ))}
    </ul>
  );
}

/** Menú lateral del portal: el mismo de la plataforma, con las secciones del cliente. */
export function PortalSidebar(): JSX.Element {
  return (
    <SidebarFrame
      home={PORTAL_PATHS.home}
      homeLabel="ARZA ONE, inicio del portal"
      label={MENU_LABEL}
    >
      <SectionList collapsible />
    </SidebarFrame>
  );
}

/** «Abrir menú» en celular. */
export function PortalMobileMenu(): JSX.Element {
  return (
    <MobileMenu label={MENU_LABEL} description="Secciones del portal de clientes">
      {(close) => <SectionList collapsible={false} onNavigate={close} />}
    </MobileMenu>
  );
}
