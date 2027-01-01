import { SUBMODULES } from './submodule-catalog';
import type { Submodule } from './submodule-entry';

// Qué submódulos del menú lateral ve cada persona y cuál es el actual (B22B).

/**
 * Submódulos de un módulo que la persona puede abrir. `grantedAll` son los permisos sobre toda la
 * empresa; sin él, se toman los mismos de `granted`.
 */
export function visibleSubmodules(
  slug: string,
  granted: ReadonlySet<string>,
  grantedAll: ReadonlySet<string> = granted,
): Submodule[] {
  return (SUBMODULES[slug] ?? []).filter((entry) => {
    const pool = entry.wholeCompany === true ? grantedAll : granted;
    return entry.anyOf.some((code) => pool.has(code));
  });
}

/** Los que el menú muestra en la página actual: las partes de un submódulo, solo dentro de él. */
export function submodulesInMenu(
  slug: string,
  pathname: string,
  granted: ReadonlySet<string>,
  grantedAll: ReadonlySet<string> = granted,
): Submodule[] {
  return visibleSubmodules(slug, granted, grantedAll).filter(
    (entry) => entry.within === undefined || matches(entry.within, pathname),
  );
}

function matches(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Submódulo de la dirección actual: el de dirección más larga que la contiene. */
export function currentSubmodule(slug: string, pathname: string): Submodule | undefined {
  return (SUBMODULES[slug] ?? [])
    .filter((entry) => matches(entry.href, pathname))
    .sort((left, right) => right.href.length - left.href.length)[0];
}

/** La página actual es un submódulo que la persona ve en el menú. */
export function inVisibleSubmodule(
  slug: string,
  pathname: string,
  granted: ReadonlySet<string>,
  grantedAll: ReadonlySet<string> = granted,
): boolean {
  const current = currentSubmodule(slug, pathname);
  return current !== undefined && visibleSubmodules(slug, granted, grantedAll).includes(current);
}
