'use client';

import { usePathname } from 'next/navigation';
import type { JSX, ReactNode } from 'react';

import { usePermissions } from '../../features/session/permissions';
import { useSession } from '../../features/session/session-provider';
import { AppModule } from '../app-module';
import { moduleFor } from './module-look';
import { useRememberModule } from './recent-modules';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';
import { useModuleEntrance } from './use-module-entrance';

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
  const moduleName = moduleFor(usePathname());
  const entrance = useModuleEntrance(moduleName);
  return (
    <AppModule module={moduleName} className="flex min-h-dvh text-sm">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-action px-3 py-2 text-action-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <Sidebar permissions={permissions} permissionsAll={permissionsAll} />
      {/* El recorte deja que el encabezado de color llegue a los bordes sin crear desborde. */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <TopBar permissions={permissions} permissionsAll={permissionsAll} />
        <main
          id="contenido"
          tabIndex={-1}
          {...entrance}
          className="arza-main mx-auto flex w-full max-w-screen-2xl min-w-0 flex-1 flex-col gap-8 px-(--page-x) pt-(--page-top) pb-20"
        >
          {children}
        </main>
      </div>
    </AppModule>
  );
}
