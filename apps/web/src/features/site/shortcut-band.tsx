'use client';

import { cn } from '@arza/ui';
import {
  CirclePlay,
  FileSearch,
  FolderKanban,
  LayoutGrid,
  MessagesSquare,
  Newspaper,
  Pause,
  Play,
  Rocket,
  SquareUser,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type JSX } from 'react';

import { ABOUT_PATH } from './about-content';
import { SITE_ENTRY_PATHS, sectionHref } from './site-content';

// Banda de accesos de la portada (12/2026): corre sola como una banda publicitaria, se detiene al
// señalarla, al enfocarla o con su botón, y con movimiento reducido queda quieta y se desliza.

interface Shortcut {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
}

const SHORTCUTS: readonly Shortcut[] = [
  { href: sectionHref('cotizar'), label: 'Solicitar cotización', icon: Rocket },
  { href: sectionHref('plataforma'), label: 'Explorar ARZA ONE', icon: LayoutGrid },
  { href: '/verificar', label: 'Verificar documento', icon: FileSearch },
  { href: SITE_ENTRY_PATHS.news, label: 'Noticias', icon: Newspaper },
  { href: '/pqrsf', label: 'Radicar o consultar PQRSF', icon: MessagesSquare },
  { href: sectionHref('video'), label: 'Ver el video', icon: CirclePlay },
  { href: '/iniciar-sesion', label: 'Portal de clientes', icon: SquareUser },
  { href: SITE_ENTRY_PATHS.project, label: 'Proyectos', icon: FolderKanban },
  { href: ABOUT_PATH, label: 'Conocer a ARZA TECH', icon: Users },
];

function ShortcutLink(props: { readonly item: Shortcut; readonly repeated: boolean }): JSX.Element {
  const Icon = props.item.icon;
  return (
    <Link
      href={props.item.href}
      {...(props.repeated ? { tabIndex: -1 } : {})}
      className="site-chip flex min-h-14 items-center gap-3 rounded-2xl border border-white/15 py-2 pr-5 pl-2 text-sm font-medium whitespace-nowrap text-white"
    >
      <span className="site-chip-icon grid size-10 place-items-center rounded-xl bg-action">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      {props.item.label}
    </Link>
  );
}

/** La segunda vuelta empalma el recorrido: se puede usar con el cursor, pero no se anuncia dos veces. */
function Track({ repeated = false }: { readonly repeated?: boolean }): JSX.Element {
  return (
    <ul
      aria-hidden={repeated ? true : undefined}
      className={cn('flex shrink-0 gap-3 pr-3', repeated && 'site-marquee-repeat')}
    >
      {SHORTCUTS.map((item) => (
        <li key={item.label}>
          <ShortcutLink item={item} repeated={repeated} />
        </li>
      ))}
    </ul>
  );
}

export function ShortcutBand(): JSX.Element {
  const [paused, setPaused] = useState(false);
  const Icon = paused ? Play : Pause;
  return (
    <div className="relative flex items-center gap-2 border-t border-white/15 bg-brand-navy/70 py-3 pr-3 pl-3 lg:pr-24">
      <button
        type="button"
        aria-label={paused ? 'Mover la banda de accesos' : 'Detener la banda de accesos'}
        onClick={() => {
          setPaused((value) => !value);
        }}
        className="site-marquee-toggle grid size-9 shrink-0 place-items-center rounded-full border border-white/30 text-white hover:bg-white/10"
      >
        <Icon aria-hidden="true" className="size-4" />
      </button>
      <nav
        aria-label="Atajos"
        className="site-marquee min-w-0 flex-1 overflow-hidden"
        data-paused={paused}
      >
        <div className="site-marquee-track flex w-max py-1">
          <Track />
          <Track repeated />
        </div>
      </nav>
    </div>
  );
}
