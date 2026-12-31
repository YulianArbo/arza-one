'use client';

import { cn, type ActionMotion } from '@arza/ui';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import type { JSX } from 'react';

import { MenuTooltip } from './menu-tooltip';

interface MenuLinkProps {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly motion: ActionMotion;
  /** «page» si es la página abierta; «true» si la página está dentro de esta opción. */
  readonly current: 'page' | 'true' | undefined;
  /** En tableta y con el menú plegado se ve solo el ícono; el nombre aparece al enfocar. */
  readonly collapsible: boolean;
  readonly onNavigate?: () => void;
}

/** Opción del menú lateral, en la plataforma y en el portal: se llena con el color de su módulo. */
export function MenuLink(props: MenuLinkProps): JSX.Element {
  const { icon: Icon, label, collapsible, onNavigate } = props;
  const link = (
    <Link
      href={props.href}
      data-motion={props.motion}
      aria-current={props.current}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      className={cn(
        'arza-sweep flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-nav font-medium text-foreground pointer-coarse:min-h-11',
        collapsible && 'justify-center menu-wide:justify-start',
      )}
    >
      <Icon aria-hidden="true" className="size-[18px] shrink-0 text-muted-foreground" />
      <span className={cn(collapsible && 'sr-only menu-wide:not-sr-only')}>{label}</span>
    </Link>
  );
  return collapsible ? <MenuTooltip label={label}>{link}</MenuTooltip> : link;
}
