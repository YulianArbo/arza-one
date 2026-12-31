'use client';

import type { JSX, ReactNode } from 'react';

import { AppModule } from '../app-module';
import { useModuleEntrance } from './use-module-entrance';

/**
 * Marco común de la plataforma y del portal de clientes: el menú a todo el alto y, a su lado, la
 * barra superior y el contenido. `module` decide el color de todo lo que va dentro.
 */
export function ShellFrame(props: {
  readonly module: string;
  readonly menu: ReactNode;
  readonly bar: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const entrance = useModuleEntrance(props.module);
  return (
    <AppModule module={props.module} className="flex min-h-dvh text-sm">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-action px-3 py-2 text-action-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      {props.menu}
      {/* El recorte deja que el encabezado de color llegue a los bordes sin crear desborde. */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        {props.bar}
        <main
          id="contenido"
          tabIndex={-1}
          {...entrance}
          className="arza-main mx-auto flex w-full max-w-screen-2xl min-w-0 flex-1 flex-col gap-8 px-(--page-x) pt-(--page-top) pb-20"
        >
          {props.children}
        </main>
      </div>
    </AppModule>
  );
}
