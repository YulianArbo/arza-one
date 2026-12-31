import type { CSSProperties, JSX, ReactNode } from 'react';

// Franjas de avance (28/12/2026). El color nunca va solo: siempre hay un texto que dice lo mismo.

/** `done` color del módulo, `review` azul, `skipped` gris y `empty` sin llenar. */
export type StripState = 'done' | 'review' | 'skipped' | 'empty';

export interface ProgressStripsProps {
  /** Qué muestran, para el lector de pantalla: «15 de 19 documentos recibidos». */
  readonly label: string;
  readonly strips: readonly StripState[];
}

/** Una franja inclinada por elemento, en su orden. */
export function ProgressStrips({ label, strips }: ProgressStripsProps): JSX.Element {
  return (
    <div
      role="img"
      aria-label={label}
      className="arza-strips"
      style={{ gridTemplateColumns: `repeat(${String(strips.length)}, minmax(0, 1fr))` }}
    >
      {strips.map((state, index) => (
        <span key={index} data-strip={state} style={{ '--strip': index } as CSSProperties} />
      ))}
    </div>
  );
}

export interface ProgressPathProps {
  /** Los pasos del camino, en su orden. */
  readonly steps: readonly string[];
  /** Estado actual tal como lo dice el registro. */
  readonly status: string;
  /** Paso en que va; null si el estado se salió del camino (rechazado, pausado, anulado). */
  readonly current: number | null;
  /** Aclaración al lado del estado, en vez de «Sigue: …». */
  readonly note?: ReactNode;
}

function nextText(steps: readonly string[], current: number | null): string {
  if (current === null) return 'Fuera del camino normal';
  const next = steps[current + 1];
  return next === undefined ? 'Es el último paso' : `Sigue: ${next}`;
}

/** Camino de un registro: su estado, el que sigue y una franja por paso cumplido. */
export function ProgressPath({ steps, status, current, note }: ProgressPathProps): JSX.Element {
  const done = current ?? -1;
  const label =
    current === null
      ? `${status}: ${typeof note === 'string' ? note : 'fuera del camino normal'}`
      : `Paso ${String(current + 1)} de ${String(steps.length)}: ${status}`;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap justify-between gap-x-3">
        <span className="font-semibold">{status}</span>{' '}
        <span className="text-muted-foreground">{note ?? nextText(steps, current)}</span>
      </p>
      <ProgressStrips
        label={label}
        strips={steps.map((_step, index) => (index <= done ? 'done' : 'empty'))}
      />
    </div>
  );
}
