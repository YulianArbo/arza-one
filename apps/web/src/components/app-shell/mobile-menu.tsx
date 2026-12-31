'use client';

import { Button, Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@arza/ui';
import { Menu } from 'lucide-react';
import { useState, type JSX, type ReactNode } from 'react';

import { BrandLogo } from '../brand-logo';

/** Menú en celular: un botón en la barra superior abre el panel con las opciones (16.3). */
export function MobileMenu(props: {
  /** Nombre del menú para el lector de pantalla. */
  readonly label: string;
  readonly description: string;
  /** Las opciones; reciben cómo cerrar el panel al elegir una. */
  readonly children: (close: () => void) => ReactNode;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir menú">
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-6 overflow-y-auto bg-card px-3 py-5 text-foreground">
        <SheetTitle className="px-3 text-foreground">
          <BrandLogo className="h-7 w-auto" />
        </SheetTitle>
        <SheetDescription className="sr-only">{props.description}</SheetDescription>
        <nav aria-label={props.label}>
          {props.children(() => {
            setOpen(false);
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
