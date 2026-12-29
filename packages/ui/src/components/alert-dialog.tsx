'use client';

import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import type { ComponentProps, JSX } from 'react';

import { cn } from '../lib/cn.js';
import { useModuleScope } from '../lib/module-scope.js';
import { Button } from './button.js';

export const AlertDialog = AlertDialogPrimitive.Root;
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

/**
 * Confirmación de una acción irreversible (16.5). El título nombra el registro y la
 * descripción explica la consecuencia. No se cierra al hacer clic fuera.
 */
export function AlertDialogContent({
  className,
  ...props
}: ComponentProps<typeof AlertDialogPrimitive.Content>): JSX.Element {
  // La ventana se dibuja fuera de la página: repite el módulo para conservar su color.
  const scope = useModuleScope();
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay className="fixed inset-0 z-50 bg-brand-navy/60" />
      <AlertDialogPrimitive.Content
        data-module={scope?.module}
        className={cn(
          'arza-dialog arza-dialog-scroll fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto overscroll-contain rounded-lg border bg-popover p-6 text-popover-foreground shadow-md sm:max-w-lg',
          className,
        )}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  );
}

export function AlertDialogTitle({
  className,
  ...props
}: ComponentProps<typeof AlertDialogPrimitive.Title>): JSX.Element {
  return (
    <AlertDialogPrimitive.Title
      className={cn('arza-dialog-title text-lg font-semibold', className)}
      {...props}
    />
  );
}

export function AlertDialogDescription({
  className,
  ...props
}: ComponentProps<typeof AlertDialogPrimitive.Description>): JSX.Element {
  return (
    <AlertDialogPrimitive.Description
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>): JSX.Element {
  return (
    <div
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

type AlertButtonProps = Omit<ComponentProps<typeof Button>, 'asChild'>;

export function AlertDialogCancel(props: AlertButtonProps): JSX.Element {
  return (
    <AlertDialogPrimitive.Cancel asChild>
      <Button type="button" variant="outline" {...props} />
    </AlertDialogPrimitive.Cancel>
  );
}

/** Confirma la acción. En la plataforma su color sale del verbo; sin módulo, rojo. */
export function AlertDialogAction(props: AlertButtonProps): JSX.Element {
  const variant = useModuleScope() === null ? 'destructive' : 'primary';
  return (
    <AlertDialogPrimitive.Action asChild>
      <Button type="button" variant={variant} {...props} />
    </AlertDialogPrimitive.Action>
  );
}
