import { Button, ChangeMark, ProgressPath } from '@arza/ui';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

// Piezas de las listas y las fichas con la estructura «Franja» (29/12/2026).

/** La búsqueda y, a su lado, la acción principal de la lista. */
export function ListToolbar(props: {
  readonly action?: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 basis-full xl:basis-0">{props.children}</div>
      {props.action}
    </div>
  );
}

/** Botón que lleva a la ficha desde una fila abierta. */
export function OpenRecord(props: {
  readonly href: string;
  readonly label: string;
  /** «outline» cuando la fila tiene otra acción principal. */
  readonly variant?: 'primary' | 'outline';
}): JSX.Element {
  return (
    <Button asChild size="sm" variant={props.variant ?? 'primary'}>
      <Link href={props.href}>{props.label}</Link>
    </Button>
  );
}

/** Regreso a la lista de la que sale la ficha, cuando no es la portada del módulo. */
export function BackToList(props: { readonly href: string; readonly label: string }): JSX.Element {
  return (
    <Link
      href={props.href}
      className="inline-flex min-h-6 items-center text-sm text-primary underline-offset-4 hover:underline"
    >
      {`← ${props.label}`}
    </Link>
  );
}

/** Bloque de una ficha: en qué va, qué pasa y lo que se puede hacer. Vacío, no ocupa lugar. */
export function RecordState({ children }: { readonly children: ReactNode }): JSX.Element {
  return (
    <section
      aria-label="Estado y acciones"
      className="arza-highlight flex flex-col gap-5 rounded-xl border bg-card p-6 [&:not(:has(>:not(:empty)))]:hidden"
    >
      {children}
    </section>
  );
}

/**
 * Camino del registro en franjas. Un estado que se sale del camino (rechazado, anulado) no llena
 * ninguna: lo dice el encabezado con su texto y su color.
 */
export function RecordPath<T extends string>(props: {
  readonly path: readonly T[];
  readonly labels: Readonly<Record<T, string>>;
  readonly status: T;
  /** Paso que cuenta por ese estado: «En riesgo» sigue siendo ejecución. */
  readonly countsAs?: Partial<Readonly<Record<T, T>>>;
}): JSX.Element | null {
  const { path, labels, status, countsAs } = props;
  const current = path.indexOf(countsAs?.[status] ?? status);
  if (current < 0) return null;
  return (
    <ChangeMark value={status}>
      <ProgressPath
        steps={path.map((step) => labels[step])}
        status={labels[status]}
        current={current}
      />
    </ChangeMark>
  );
}
