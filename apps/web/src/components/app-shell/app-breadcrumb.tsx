'use client';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@arza/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, type JSX } from 'react';

import { breadcrumbFor } from './navigation';

/**
 * Ruta de navegación de la zona 2 (16.3): Inicio › módulo › submódulo. Siempre ocupa una línea: si
 * no cabe, queda solo la página actual («Volver a» ya lleva al módulo).
 */
export function AppBreadcrumb(): JSX.Element {
  const items = breadcrumbFor(usePathname());
  return (
    <Breadcrumb className="@container min-w-0 flex-1">
      <BreadcrumbList className="flex-nowrap whitespace-nowrap *:not-last:hidden @md:*:not-last:inline-flex">
        {items.map((item, index) => (
          <Fragment key={item.href}>
            {index > 0 ? <BreadcrumbSeparator /> : null}
            <BreadcrumbItem className="last:min-w-0">
              {index === items.length - 1 ? (
                <BreadcrumbPage className="truncate" title={item.label}>
                  {item.label}
                </BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href={item.href}>{item.label}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
