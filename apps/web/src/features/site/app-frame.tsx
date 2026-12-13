import { cn } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

// Marco de aplicación de la vitrina (vitrina inmersiva, E2, 12/2026): ARZA ONE dibujada con HTML y
// CSS, con su barra superior y su menú, para mostrar la plataforma trabajando. Todo lo que muestra
// son datos de ejemplo y nada es un control activo: el dibujo se oculta a los lectores de pantalla
// y la figura se nombra con su título.

function TitleBar({ screen }: { readonly screen: string }): JSX.Element {
  return (
    <div className="flex items-center gap-2 bg-sidebar px-4 py-2.5 text-xs font-medium text-sidebar-foreground">
      <span className="flex gap-1.5">
        <span className="size-2.5 rounded-full bg-sidebar-hover" />
        <span className="size-2.5 rounded-full bg-sidebar-hover" />
        <span className="size-2.5 rounded-full bg-sidebar-hover" />
      </span>
      <span className="ml-2 truncate">ARZA ONE · {screen}</span>
      <span className="ml-auto shrink-0 rounded-full bg-sidebar-hover px-2.5 py-0.5 text-sidebar-active">
        Datos de ejemplo
      </span>
    </div>
  );
}

function Menu(props: { readonly menu: readonly string[]; readonly active: number }): JSX.Element {
  return (
    <ul className="hidden w-44 shrink-0 flex-col gap-1 border-r bg-muted/50 p-3 text-xs font-medium text-muted-foreground sm:flex">
      {props.menu.map((item, index) => (
        <li
          key={item}
          className={cn(
            'rounded-md px-2.5 py-2 transition-colors duration-300',
            index === props.active && 'bg-card text-primary shadow-sm',
          )}
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

export function AppFrame(props: {
  /** Nombre accesible de la figura (lo que muestra la vista). */
  readonly label: string;
  /** Título de la barra superior: la pantalla que se ve. */
  readonly screen: string;
  readonly menu: readonly string[];
  /** Posición del elemento activo del menú. */
  readonly active: number;
  readonly className?: string;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <figure
      aria-label={props.label}
      className={cn(
        'site-app-frame overflow-hidden rounded-2xl border bg-card text-left text-card-foreground',
        props.className,
      )}
    >
      <div aria-hidden="true">
        <TitleBar screen={props.screen} />
        <div className="flex">
          <Menu menu={props.menu} active={props.active} />
          <div className="min-w-0 flex-1">{props.children}</div>
        </div>
      </div>
    </figure>
  );
}
