'use client';

import { Tooltip as TooltipPrimitive } from 'radix-ui';
import type { ComponentProps, JSX } from 'react';

import { cn } from '../lib/cn.js';
import { useModuleScope } from '../lib/module-scope.js';

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

/** Texto breve que aparece al pasar el puntero o al enfocar con el teclado. */
export function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>): JSX.Element {
  const scope = useModuleScope();
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-module={scope?.module}
        sideOffset={sideOffset}
        className={cn(
          'z-50 rounded-md bg-brand-navy px-2 py-1 text-xs text-white shadow-md',
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}
