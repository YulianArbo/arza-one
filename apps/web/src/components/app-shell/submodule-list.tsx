'use client';

import { cn } from '@arza/ui';
import Link from 'next/link';
import { useEffect, useRef, type JSX, type RefObject } from 'react';

import { MenuTooltip } from './menu-tooltip';
import type { Submodule } from './submodule-catalog';
import { currentSubmodule, submodulesInMenu } from './submodules';

export interface SubmoduleListProps {
  readonly slug: string;
  readonly granted: ReadonlySet<string>;
  readonly grantedAll: ReadonlySet<string>;
  readonly pathname: string;
  /** En tableta y con el menú plegado se ven solo sus iconos; el nombre aparece al enfocar. */
  readonly collapsible: boolean;
  readonly onNavigate?: () => void;
}

/** Desplaza el menú para que el módulo abierto y sus submódulos queden a la vista. */
function useVisibleInMenu(pathname: string): RefObject<HTMLUListElement | null> {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const menu = list.current?.closest('nav');
    if (!list.current || !menu) return;
    const current = list.current.querySelector('[aria-current]') ?? list.current.parentElement;
    const view = menu.getBoundingClientRect();
    const above = (current ?? list.current).getBoundingClientRect().top - view.top;
    const below = list.current.getBoundingClientRect().bottom - view.bottom;
    // Baja hasta mostrar toda la lista, sin esconder arriba la opción actual.
    if (above < 0 || below > 0) menu.scrollTop += Math.min(above, Math.max(below, 0));
  }, [pathname]);
  return list;
}

/**
 * Submódulos del módulo actual (B22B), con sangría y una línea guía. Solo los que la persona
 * puede abrir; el actual se marca con color y con aria-current.
 */
export function SubmoduleList({
  slug,
  granted,
  grantedAll,
  pathname,
  collapsible,
  onNavigate,
}: SubmoduleListProps): JSX.Element | null {
  const list = useVisibleInMenu(pathname);
  const entries = submodulesInMenu(slug, pathname, granted, grantedAll);
  if (entries.length === 0) {
    return null;
  }
  const current = currentSubmodule(slug, pathname);
  return (
    <ul
      ref={list}
      className={cn(
        'mt-0.5 mb-1 flex flex-col gap-0.5',
        collapsible
          ? 'border-y py-0.5 menu-wide:ml-[1.375rem] menu-wide:border-y-0 menu-wide:border-l menu-wide:py-0 menu-wide:pl-2.5'
          : 'ml-[1.375rem] border-l pl-2.5',
      )}
    >
      {entries.map((entry) => (
        <li key={entry.href}>
          <SubmoduleLink
            entry={entry}
            active={entry.href === current?.href}
            collapsible={collapsible}
            {...(onNavigate ? { onNavigate } : {})}
          />
        </li>
      ))}
    </ul>
  );
}

interface SubmoduleLinkProps {
  readonly entry: Submodule;
  readonly active: boolean;
  readonly collapsible: boolean;
  readonly onNavigate?: () => void;
}

function SubmoduleLink({
  entry,
  active,
  collapsible,
  onNavigate,
}: SubmoduleLinkProps): JSX.Element {
  const Icon = entry.icon;
  const link = (
    <Link
      href={entry.href}
      data-motion="draw"
      aria-current={active ? 'page' : undefined}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      className={cn(
        'flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-nav text-foreground pointer-coarse:min-h-11',
        active ? 'arza-submodule bg-muted font-semibold' : 'arza-sweep',
        collapsible && 'justify-center menu-wide:justify-start',
        entry.within !== undefined && (collapsible ? 'menu-wide:ml-3' : 'ml-3'),
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn('size-4 shrink-0', active ? 'text-foreground' : 'text-muted-foreground')}
      />
      <span className={cn(collapsible && 'sr-only menu-wide:not-sr-only')}>{entry.label}</span>
    </Link>
  );
  return collapsible ? <MenuTooltip label={entry.label}>{link}</MenuTooltip> : link;
}
