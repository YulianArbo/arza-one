import type { CSSProperties } from 'react';

/** Variables de CSS para `style`: el orden de una entrada o el color de un afiche. */
export function cssVars(values: Readonly<Record<`--${string}`, string | number>>): CSSProperties {
  return values;
}
