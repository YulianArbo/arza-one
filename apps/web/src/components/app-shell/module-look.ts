import type { ActionMotion } from '@arza/ui';

import { findNavigationItem } from './navigation';

// Color y movimiento de cada módulo (28/12/2026). El color sale de `data-module` en
// packages/ui/src/styles/modules.css; aquí solo se dice a qué módulo pertenece una dirección.

/** Movimiento del ícono de los módulos que no dibujan sus trazos. */
const MOTIONS: Readonly<Record<string, ActionMotion>> = {
  comercial: 'drop',
  servicio: 'look',
  compras: 'go',
  archivos: 'drop',
  administracion: 'spin',
};

export function motionOf(slug: string): ActionMotion {
  return MOTIONS[slug] ?? 'draw';
}

/** Nombre del módulo en los estilos: Inicio no tiene segmento propio en la dirección. */
export function moduleKey(slug: string): string {
  return slug === '' ? 'inicio' : slug;
}

/** Módulo de una dirección. Lo que no está en el menú usa los colores de toda la plataforma. */
export function moduleFor(pathname: string): string {
  const slug = pathname.split('/')[2] ?? '';
  if (slug === 'perfil') return slug;
  return findNavigationItem(slug) === undefined ? 'toda-la-plataforma' : moduleKey(slug);
}
