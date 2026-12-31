import type { JSX } from 'react';

import { APP_HOME } from './navigation';
import { NavigationList } from './navigation-list';
import { SidebarFrame } from './sidebar-frame';

/** Menú lateral de la plataforma: los módulos que la persona puede abrir. */
export function Sidebar(props: {
  readonly permissions: readonly string[];
  readonly permissionsAll: readonly string[];
}): JSX.Element {
  return (
    <SidebarFrame home={APP_HOME} label="Menú principal">
      <NavigationList {...props} collapsible />
    </SidebarFrame>
  );
}
