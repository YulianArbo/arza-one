'use client';

import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@arza/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState, type JSX, type ReactNode } from 'react';

import { ThemeMenu } from '../../components/theme-menu';
import { cssVars } from './css-vars';
import { LOGIN_PATH } from './poster-content';
import { SITE_NAV, navHref, sectionHref } from './site-content';
import { GoIcon, SiteIcon } from './site-icons';
import { SiteAction } from './site-sections';
import { useActiveSection, useHeaderAtTop } from './use-site-scroll';

// Barra de cristal del encabezado (vitrina «Retícula viva», 12/2026): menú junto al logotipo con la
// sección que se está leyendo, apariencia, ingreso y cotización; en celular, menú de hoja completa.

const SECTIONS = SITE_NAV.map((item) => item.section);

interface NavProps {
  /** Sección de la portada que se está leyendo; null fuera de la portada o en su comienzo. */
  readonly active: string | null;
  readonly className: string;
  readonly onSelect?: () => void;
  readonly icon?: ReactNode;
}

function NavLinks({ active, className, onSelect, icon }: NavProps): JSX.Element {
  const pathname = usePathname();
  return (
    <>
      {SITE_NAV.map((item, index) => {
        const onPage = item.page === pathname;
        const current = onPage ? 'page' : item.section === active ? 'location' : undefined;
        return (
          <li key={item.section}>
            <Link
              href={navHref(item)}
              aria-current={current}
              onClick={() => {
                onSelect?.();
              }}
              className={className}
              style={cssVars({ '--i': index })}
            >
              {item.label}
              {icon}
            </Link>
          </li>
        );
      })}
    </>
  );
}

function MobileMenu({ active }: { readonly active: string | null }): JSX.Element {
  const [open, setOpen] = useState(false);
  // Al elegir un enlace el foco sigue al destino; con Escape o «Cerrar» vuelve al botón.
  const viaLink = useRef(false);
  const close = (): void => {
    viaLink.current = true;
    setOpen(false);
  };
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Menú" className="site-square">
        <SiteIcon name="menu" className="size-5" />
      </SheetTrigger>
      <SheetContent
        className="site-theme site-sheet overflow-y-auto"
        onCloseAutoFocus={(event) => {
          if (viaLink.current) event.preventDefault();
          viaLink.current = false;
        }}
      >
        <SheetTitle className="py-2 text-lg">Menú</SheetTitle>
        <SheetDescription className="sr-only">
          Secciones de la vitrina, ingreso, cotización y apariencia
        </SheetDescription>
        <nav aria-label="Secciones del sitio">
          <ul>
            <NavLinks
              active={active}
              className="site-sheet-link"
              onSelect={close}
              icon={<SiteIcon name="right" className="size-5" />}
            />
          </ul>
        </nav>
        <MenuActions onSelect={close} />
      </SheetContent>
    </Sheet>
  );
}

function MenuActions({ onSelect }: { readonly onSelect: () => void }): JSX.Element {
  return (
    <div className="mt-auto flex flex-col gap-2.5 pt-8">
      <Link href={sectionHref('cotizar')} onClick={onSelect} className="site-btn site-btn-main">
        Solicitar cotización
        <GoIcon />
      </Link>
      <Link href={LOGIN_PATH} onClick={onSelect} className="site-btn site-btn-soft">
        Ingresar a plataforma
      </Link>
      <div className="mt-3 flex items-center justify-between gap-4 border-t pt-4">
        <span aria-hidden="true" className="font-medium">
          Apariencia
        </span>
        <ThemeMenu />
      </div>
    </div>
  );
}

export function SiteHeaderBar({ logo }: { readonly logo: ReactNode }): JSX.Element {
  const home = usePathname() === '/';
  const bar = useRef<HTMLDivElement>(null);
  useHeaderAtTop(bar);
  const active = useActiveSection(SECTIONS, home);
  return (
    <div ref={bar} className="site-header-bar">
      {logo}
      <nav aria-label="Secciones del sitio" className="hidden lg:block">
        <ul className="flex gap-0.5">
          <NavLinks active={active} className="site-nav-link" />
        </ul>
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <ThemeMenu className="hidden xl:inline-flex" />
        <div className="hidden gap-2 lg:flex">
          <SiteAction href={LOGIN_PATH} kind="soft">
            Ingresar a plataforma
          </SiteAction>
          <SiteAction href={sectionHref('cotizar')} kind="main">
            Solicitar cotización
          </SiteAction>
        </div>
        <div className="lg:hidden">
          <MobileMenu active={active} />
        </div>
      </div>
    </div>
  );
}
