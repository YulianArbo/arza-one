'use client';

import { X } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ComponentProps, JSX } from 'react';

import { cn } from '../lib/cn.js';
import { useModuleScope } from '../lib/module-scope.js';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;

export function DialogOverlay({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>): JSX.Element {
  return (
    <DialogPrimitive.Overlay
      className={cn('fixed inset-0 z-50 bg-brand-navy/60', className)}
      {...props}
    />
  );
}

/** Con una lista de búsqueda abierta, Escape cierra la lista y no la ventana. */
function keepOpenForList(event: KeyboardEvent): void {
  if (document.activeElement?.getAttribute('aria-expanded') === 'true') {
    event.preventDefault();
  }
}

/**
 * Ventana modal centrada. Atrapa el foco y se cierra con Escape. Nunca supera el alto de la
 * pantalla: el contenido se desplaza por dentro y el botón de cerrar queda siempre visible.
 * `className` ajusta la ventana (ancho y posición); `bodyClassName`, la zona del contenido.
 */
export function DialogContent({
  className,
  bodyClassName,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  readonly bodyClassName?: string;
}): JSX.Element {
  // La ventana se dibuja fuera de la página: repite el módulo para conservar su color.
  const scope = useModuleScope();
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-module={scope?.module}
        className={cn(
          'arza-dialog fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border bg-popover text-popover-foreground shadow-md sm:max-w-lg',
          className,
        )}
        onEscapeKeyDown={keepOpenForList}
        {...props}
      >
        <div
          className={cn(
            'arza-dialog-body grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain rounded-lg p-6',
            bodyClassName,
          )}
        >
          {children}
        </div>
        <DialogPrimitive.Close className="arza-dialog-close absolute top-4 right-4 rounded-sm bg-popover text-muted-foreground hover:text-foreground [&_svg]:size-4">
          <X aria-hidden="true" />
          <span className="sr-only">Cerrar</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: ComponentProps<'div'>): JSX.Element {
  return <div className={cn('arza-dialog-header flex flex-col gap-2', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>): JSX.Element {
  return (
    <div
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>): JSX.Element {
  return (
    <DialogPrimitive.Title
      className={cn('arza-dialog-title text-lg font-semibold', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>): JSX.Element {
  return (
    <DialogPrimitive.Description
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}
