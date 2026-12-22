import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Página no encontrada' };

/** Dirección desconocida dentro de /app: responde «no encontrada» sin salir de la aplicación. */
export default function UnknownModulePage(): never {
  notFound();
}
