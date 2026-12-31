'use client';

import { usePathname } from 'next/navigation';
import type { JSX, ReactNode } from 'react';

import { usePermissions } from '../../features/session/permissions';
import { useSession } from '../../features/session/session-provider';
import { moduleFor } from './module-look';
import { useRememberModule } from './recent-modules';
import { ShellFrame } from './shell-frame';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/**
 * Estructura de la aplicación interna (16.3, B22B): el menú a todo el alto con el logo a la
 * izquierda y, a su lado, la barra superior y el contenido. Texto base de 14 px. La dirección decide
 * el color del módulo para todo lo que va dentro.
 */
export function AppShell({ children }: { children: ReactNode }): JSX.Element {
  // Mientras llegan los permisos, el menú muestra solo lo que no los necesita.
  const view = usePermissions();
  const permissions = [...view.granted];
  const permissionsAll = [...view.grantedAll];
  useRememberModule(useSession().session.user.id);
  return (
    <ShellFrame
      module={moduleFor(usePathname())}
      menu={<Sidebar permissions={permissions} permissionsAll={permissionsAll} />}
      bar={<TopBar permissions={permissions} permissionsAll={permissionsAll} />}
    >
      {children}
    </ShellFrame>
  );
}
