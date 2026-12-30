'use client';

import { Button } from '@arza/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { JSX } from 'react';

import { parentModuleFor } from './navigation';

/**
 * «Volver a [módulo]», siempre a la vista en las páginas internas (B22B): junto a la ruta y, en
 * celular, en su propia fila de la barra superior.
 */
export function BackToModule(): JSX.Element | null {
  const parent = parentModuleFor(usePathname());
  if (!parent) return null;
  return (
    <div className="arza-back order-last w-full pt-2.5 md:order-none md:w-auto md:shrink-0 md:pt-0">
      <Button asChild variant="outline" size="sm">
        <Link href={parent.href}>{`Volver a ${parent.label}`}</Link>
      </Button>
    </div>
  );
}
