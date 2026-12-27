'use client';

import { cn, Tooltip, TooltipContent, TooltipTrigger } from '@arza/ui';
import type { JSX } from 'react';

import { useIsCompactMenu } from './use-compact-menu';

/** Nombre de un enlace del menú cuando solo se ve su ícono: en tableta o con el menú plegado. */
export function MenuTooltip({
  label,
  children,
}: {
  readonly label: string;
  readonly children: JSX.Element;
}): JSX.Element {
  const compact = useIsCompactMenu();
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" className={cn(!compact && 'lg:hidden')}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
