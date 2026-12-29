'use client';

import { useSyncExternalStore, type JSX } from 'react';

// Hora de Bogotá en el pie de la vitrina. En el servidor solo dice la ciudad: así la primera
// pintura es igual en el servidor y en el navegador.

const CITY = 'Bogotá, Colombia';
const TICK_MS = 30_000;

const HOUR = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  hour: 'numeric',
  minute: '2-digit',
});

function subscribe(onTick: () => void): () => void {
  const timer = setInterval(onTick, TICK_MS);
  return () => {
    clearInterval(timer);
  };
}

export function BogotaClock(): JSX.Element {
  const label = useSyncExternalStore(
    subscribe,
    () => `${CITY} · ${HOUR.format(new Date())}`,
    () => CITY,
  );
  return <span className="site-num">{label}</span>;
}
