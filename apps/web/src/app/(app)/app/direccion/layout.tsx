import type { JSX, ReactNode } from 'react';

import { DirectionNav } from '../../../../features/direction/direction-nav';

/** Los botones de Dirección quedan fijos arriba mientras cambia el tablero. */
export default function DirectionLayout({
  children,
}: {
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <>
      <DirectionNav />
      {children}
    </>
  );
}
