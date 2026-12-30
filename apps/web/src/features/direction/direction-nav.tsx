'use client';

import { buttonVariants } from '@arza/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { JSX } from 'react';

import { ActionIcon } from '../../lib/ui/action-icon';
import { usePermissions } from '../session/permissions';

// Partes de Dirección (M16, B46). Es el único módulo con sus botones en la misma ventana (decisión
// del dueño, 22/12/2026): se pasa de un tablero a otro sin salir de Dirección.

const HOME = '/app/direccion';

const SECTIONS = [
  {
    key: 'executive',
    href: `${HOME}/tablero-gerencial`,
    label: 'Tablero gerencial',
    permission: 'dashboard.executive.read',
  },
  {
    key: 'scorecard',
    href: `${HOME}/cuadro-de-mando`,
    label: 'Cuadro de mando',
    permission: 'dashboard.process.read',
  },
  {
    key: 'compliance',
    href: `${HOME}/cumplimiento`,
    label: 'Tablero de cumplimiento',
    permission: 'dashboard.compliance.read',
  },
  { key: 'legal', href: `${HOME}/normograma`, label: 'Normograma', permission: 'qms.read' },
] as const;
type Section = (typeof SECTIONS)[number];

/** Partes que la persona puede abrir. El cuadro de mando también sirve a quien ve solo lo de su cargo. */
export function useDirectionSections(): readonly Section[] {
  const { can, canAll } = usePermissions();
  return SECTIONS.filter((section) =>
    section.key === 'scorecard' ? can(section.permission) : canAll(section.permission),
  );
}

export function DirectionNav(): JSX.Element | null {
  const pathname = usePathname();
  const sections = useDirectionSections();
  if (sections.length === 0) return null;
  // La portada abre la primera parte permitida.
  const current = pathname === HOME ? sections[0]?.href : pathname;
  return (
    <nav aria-label="Partes de Dirección" className="mb-6">
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {sections.map((section) => {
          const active = section.href === current;
          return (
            <li key={section.key} className="shrink-0">
              <Link
                href={section.href}
                aria-current={active ? 'page' : undefined}
                className={buttonVariants({
                  variant: 'outline',
                  size: 'lg',
                  ...(active
                    ? {
                        className:
                          'border-primary bg-card text-primary inset-ring-1 inset-ring-primary',
                      }
                    : {}),
                })}
              >
                <ActionIcon label={section.label} />
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
