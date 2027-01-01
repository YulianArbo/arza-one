import type { LucideIcon } from 'lucide-react';

/** Submódulo del menú lateral (B22B): una pantalla del módulo y quién puede abrirla. */
export interface Submodule {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  /** Basta con uno. Los mismos permisos que exige la pantalla; la API sigue siendo la barrera. */
  readonly anyOf: readonly string[];
  /** Pide el permiso sobre toda la empresa: quien solo ve lo propio no lo ve. */
  readonly wholeCompany?: boolean;
  /** Parte de otro submódulo: el menú la muestra solo dentro de esa dirección (SST, B37). */
  readonly within?: string;
}

export function sub(href: string, label: string, icon: LucideIcon, ...anyOf: string[]): Submodule {
  return { href, label, icon, anyOf };
}

/** Submódulo que pide el permiso sobre toda la empresa, no solo sobre lo propio. */
export function companySub(href: string, label: string, icon: LucideIcon, code: string): Submodule {
  return { href, label, icon, anyOf: [code], wholeCompany: true };
}
