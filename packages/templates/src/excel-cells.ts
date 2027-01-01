import { escapeHtml } from './notice-email.js';

// Celdas y filas de un reporte de Excel, escritas como XML (B52, etapa 6).

const MAX_CELL_LENGTH = 32_767;

export function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : `${columnName(Math.floor(index / 26) - 1)}${letter}`;
}

/** Texto seguro para XML: sin los caracteres de control que Excel rechaza. */
export function xmlText(value: string): string {
  const clean = value.replace(/[^\P{Cc}\t\n\r]|[\uFFFE\uFFFF]/gu, '');
  return escapeHtml(clean.slice(0, MAX_CELL_LENGTH));
}

export function textCell(ref: string, style: number, value: string | null): string {
  if (value === null || value === '') return `<c r="${ref}" s="${String(style)}"/>`;
  return `<c r="${ref}" s="${String(style)}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
}

export function row(number: number, height: number, cells: readonly string[]): string {
  return `<row r="${String(number)}" ht="${String(height)}" customHeight="1">${cells.join('')}</row>`;
}

/** Un bloque combinado de una fila: el texto en la primera celda y el borde en todas. */
export function band(
  at: number,
  from: number,
  to: number,
  style: number,
  value: string | null,
): string {
  return Array.from({ length: to - from + 1 }, (_, step) =>
    textCell(`${columnName(from + step)}${String(at)}`, style, step === 0 ? value : null),
  ).join('');
}

export function rowHeight(cells: readonly (string | null)[], widths: readonly number[]): number {
  const lines = cells.map((value, index) =>
    (value ?? '')
      .split('\n')
      .reduce(
        (sum, line) => sum + Math.max(1, Math.ceil(line.length / (widths[index + 1] ?? 14))),
        0,
      ),
  );
  return Math.min(409, Math.max(22, Math.max(1, ...lines) * 12 + 10));
}

export function range(at: number, from: number, to: number): string {
  return `${columnName(from)}${String(at)}:${columnName(to)}${String(at)}`;
}
