'use client';

import type { EmployeeStatus } from '@arza/contracts';
import { cn, ExpandableList, ExpandableRow } from '@arza/ui';
import type { JSX, ReactNode } from 'react';

// Piezas de Talento y SST con la estructura de la ficha (28/12/2026): el bloque con su estado y su
// acción a la derecha, la lista de filas que se abren y los botones de una fila.

/** Tono del estado de un colaborador, igual en la portada y en su ficha. */
export const EMPLOYEE_TONE: Readonly<
  Record<EmployeeStatus, 'success' | 'warning' | 'destructive' | 'neutral'>
> = {
  active: 'success',
  pending: 'warning',
  cancelled: 'destructive',
  terminated: 'neutral',
};

/** Tonos de los estados que se ven en Talento, en «Mi espacio» y en «Mi equipo». */
export const LEAVE_TONE = {
  requested: 'warning',
  approved: 'success',
  rejected: 'destructive',
  cancelled: 'neutral',
  taken: 'success',
} as const;

export const FILE_ITEM_TONE = {
  received: 'success',
  in_review: 'info',
  pending: 'warning',
  not_applicable: 'neutral',
} as const;

export const OVERTIME_TONE = {
  requested: 'warning',
  authorized: 'info',
  rejected: 'destructive',
  reported: 'success',
  cancelled: 'neutral',
} as const;

export const REVIEW_TONE = { draft: 'info', scored: 'warning', agreed: 'success' } as const;

/** Sección con título. Con `card`, sus datos van en una tarjeta; una lista ya trae la suya. */
export function HrBlock(props: {
  readonly id: string;
  readonly title: string;
  /** Estado (`Badge`), a la derecha del título. */
  readonly status?: ReactNode;
  /** Acción de la sección, a la derecha. */
  readonly action?: ReactNode;
  readonly card?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <section
      aria-labelledby={`${props.id}-title`}
      className={cn(
        'flex min-w-0 flex-col gap-4',
        props.card && 'arza-highlight rounded-xl border bg-card p-6 text-card-foreground',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${props.id}-title`} className="font-heading text-card-title font-semibold">
          {props.title}
        </h2>
        {props.status}
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

/** Texto de apoyo de una sección. */
export function HrNote({ children }: { readonly children: ReactNode }): JSX.Element {
  return <p className="max-w-[90ch] text-[0.8125rem] text-muted-foreground">{children}</p>;
}

/** Lo que muestra una fila cerrada y lo que descubre al abrirla. */
export interface HrRow {
  readonly code?: ReactNode;
  readonly title: ReactNode;
  readonly detail?: ReactNode;
  readonly status?: ReactNode;
  /** Datos y acciones; sin ellos la fila solo informa. */
  readonly content?: ReactNode;
  /** Lo que se vigila: al cambiar, la franja pasa una vez sobre la fila. */
  readonly mark?: string;
}

/** Lista de filas que se abren, con su texto cuando está vacía. */
export function HrRows<T>(props: {
  readonly label: string;
  readonly items: readonly T[];
  readonly empty: string;
  /** Fila abierta al llegar. */
  readonly initialOpen?: string | undefined;
  readonly keyOf: (item: T) => string;
  readonly rowOf: (item: T) => HrRow;
}): JSX.Element {
  if (props.items.length === 0) return <p className="text-muted-foreground">{props.empty}</p>;
  return (
    <ExpandableList label={props.label} initialOpen={props.initialOpen}>
      {props.items.map((item) => {
        const { content, ...row } = props.rowOf(item);
        const id = props.keyOf(item);
        return (
          <ExpandableRow key={id} id={id} {...row}>
            {content}
          </ExpandableRow>
        );
      })}
    </ExpandableList>
  );
}

/** Botones de una fila abierta; si ninguno está permitido, no ocupa espacio. */
export function RowActions({ children }: { readonly children: ReactNode }): JSX.Element {
  return <div className="flex flex-wrap items-start gap-2 empty:hidden">{children}</div>;
}
