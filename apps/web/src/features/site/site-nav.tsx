'use client';

import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
  cn,
} from '@arza/ui';
import { LogIn, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState, type JSX, type ReactNode } from 'react';

import { ThemeMenu } from '../../components/theme-menu';
import { navHref, type SiteNavItem } from './site-content';
import {
  useActiveSection,
  useHeaderHeight,
  useHeaderOverPhoto,
  useScrollProgress,
} from './use-site-scroll';

// Barra del encabezado de la vitrina (ajuste de la vitrina, 12/2026): menú principal con la
// sección que se está leyendo, apariencia, acceso, menú compacto en celular y línea de avance.

interface NavProps {
  readonly items: readonly SiteNavItem[];
  /** Sección de la portada que se está leyendo; null fuera de la portada o en su comienzo. */
  readonly active: string | null;
  readonly onSelect?: () => void;
}

function NavLinks({
  items,
  active,
  onSelect,
  vertical = false,
}: NavProps & { readonly vertical?: boolean }): JSX.Element {
  const pathname = usePathname();
  return (
    <ul className={cn('flex', vertical ? 'flex-col gap-1' : 'items-center xl:gap-1')}>
      {items.map((item) => {
        const onPage = item.page === pathname;
        const current = onPage || item.section === active;
        return (
          <li key={item.section}>
            <Link
              href={navHref(item)}
              aria-current={onPage ? 'page' : current ? 'location' : undefined}
              onClick={() => {
                onSelect?.();
              }}
              className={cn(
                'flex min-h-11 items-center border-b-2 px-2.5 font-medium lg:max-xl:px-1.5 transition-colors duration-200',
                vertical ? 'text-base' : 'text-nav',
                current
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function LoginButton(): JSX.Element {
  return (
    <Button className="site-press" asChild>
      <Link href="/iniciar-sesion">
        <LogIn aria-hidden="true" />
        <span className="max-[379px]:sr-only">Iniciar sesión</span>
      </Link>
    </Button>
  );
}

function MobileMenu({ items, active }: NavProps): JSX.Element {
  const [open, setOpen] = useState(false);
  // Al elegir un enlace el foco sigue al destino; con Escape o «Cerrar» vuelve al botón.
  const viaLink = useRef(false);
  const close = (): void => {
    viaLink.current = true;
    setOpen(false);
  };
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="site-press size-11 px-0 sm:w-auto sm:px-4 lg:hidden">
          <Menu aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Menú</span>
        </Button>
      </SheetTrigger>
      <SheetContent
        className="gap-6 overflow-y-auto bg-background p-6"
        onCloseAutoFocus={(event) => {
          if (viaLink.current) event.preventDefault();
          viaLink.current = false;
        }}
      >
        <SheetTitle className="text-lg">Menú</SheetTitle>
        <SheetDescription className="sr-only">
          Secciones de la vitrina y apariencia
        </SheetDescription>
        <nav aria-label="Secciones del sitio">
          <NavLinks items={items} active={active} onSelect={close} vertical />
        </nav>
        <div className="flex items-center justify-between gap-4 border-t pt-6">
          <span aria-hidden="true" className="font-medium">
            Apariencia
          </span>
          <ThemeMenu />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Línea fina que avanza con la lectura de la portada; decorativa para lectores de pantalla. */
function ProgressLine({ enabled }: { readonly enabled: boolean }): JSX.Element | null {
  const bar = useRef<HTMLSpanElement>(null);
  useScrollProgress(bar, enabled);
  if (!enabled) return null;
  return (
    <span
      ref={bar}
      aria-hidden="true"
      data-testid="avance-de-lectura"
      className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 origin-left scale-x-0 bg-primary"
    />
  );
}

export function SiteHeaderBar(props: {
  readonly items: readonly SiteNavItem[];
  readonly logo: ReactNode;
}): JSX.Element {
  const home = usePathname() === '/';
  const row = useRef<HTMLDivElement>(null);
  useHeaderHeight(row);
  useHeaderOverPhoto(row);
  const active = useActiveSection(
    props.items.map((item) => item.section),
    home,
  );
  return (
    <>
      <div ref={row} className="site-frame flex min-h-16 items-center gap-3 py-2 lg:gap-4 xl:gap-6">
        {props.logo}
        <nav aria-label="Secciones del sitio" className="mx-auto hidden lg:block">
          <NavLinks items={props.items} active={active} />
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <ThemeMenu className="hidden sm:inline-flex" />
          <LoginButton />
          <MobileMenu items={props.items} active={active} />
        </div>
      </div>
      <ProgressLine enabled={home} />
    </>
  );
}
