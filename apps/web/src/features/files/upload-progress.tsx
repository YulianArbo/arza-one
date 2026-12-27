import type { JSX } from 'react';

/** Barra con el porcentaje enviado del archivo; no se muestra si no hay una subida en curso. */
export function UploadProgress({
  percent,
}: {
  readonly percent: number | null;
}): JSX.Element | null {
  if (percent === null) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <div
        role="progressbar"
        aria-label="Avance de la subida"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-action transition-[width] duration-200"
          style={{ width: `${String(percent)}%` }}
        />
      </div>
      <span className="w-12 text-right tabular-nums">{percent} %</span>
    </div>
  );
}
