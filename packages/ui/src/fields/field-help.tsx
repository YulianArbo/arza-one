'use client';

import { CircleHelp } from 'lucide-react';
import { Popover } from 'radix-ui';
import type { JSX } from 'react';

/**
 * Globo de ayuda de un campo: se abre con clic, con el dedo o con el teclado. La etiqueta lo
 * describe, sin ser su nombre: así el nombre del campo solo lleva al campo.
 */
export function FieldHelp(props: { readonly labelId: string; readonly text: string }): JSX.Element {
  return (
    <Popover.Root>
      <Popover.Trigger
        type="button"
        aria-label="Ayuda"
        aria-describedby={props.labelId}
        className="grid size-6 place-items-center rounded-full text-muted-foreground hover:text-primary"
      >
        <CircleHelp aria-hidden="true" className="size-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Ayuda"
          sideOffset={4}
          collisionPadding={12}
          className="z-50 max-w-72 rounded-md bg-brand-navy px-3 py-2 text-xs leading-relaxed text-white shadow-md"
        >
          {props.text}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
