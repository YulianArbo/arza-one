import type { FormDefinition, FormField, FormData } from '@arza/contracts';

import { printedValue, type ChecklistLine, type PrintedRow } from './form-values.js';
import { escapeHtml } from './notice-email.js';

// Maqueta institucional de un formato diligenciado (B20): cada sección con sus campos, las listas
// de verificación y las tablas, en el cuerpo de la página. El encabezado y el pie los pone
// Gotenberg (institutional.ts). Todo lo que escribió una persona va escapado.

/** Lo que se imprime debajo del encabezado: el registro, quién lo diligenció y quién lo aprobó. */
export interface RecordFacts {
  readonly code: string;
  readonly status: string;
  readonly createdBy: string;
  readonly createdOn: string;
  readonly approvedBy: string | null;
  readonly approvedOn: string | null;
}

// La letra, los colores y las tablas de los Word oficiales: Arial, texto de 10,5 puntos y tablas de
// 8,5 puntos con los rótulos en gris claro.
const STYLES = `
body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; line-height: 1.35; color: #1e293b; margin: 0; }
p { margin: 0 0 6pt; }
h1 { font-size: 12pt; color: #0d1b2a; text-align: center; margin: 0 0 8pt; }
h2 { font-size: 11pt; color: #0d1b2a; margin: 12pt 0 5pt; break-after: avoid; }
table { width: 100%; border-collapse: collapse; font-size: 8.5pt; line-height: 1.25; }
table + p { margin-top: 8pt; }
tr { break-inside: avoid; }
td, th { border: 1px solid #cbd5e1; padding: 3.5pt 5pt; vertical-align: top; text-align: left; }
th { background: #f1f5f9; color: #0d1b2a; font-weight: 700; }
.label { width: 35%; font-weight: 700; color: #0d1b2a; background: #f1f5f9; }
.facts td { border: none; padding: 2pt 0; }
.empty { color: #6b7280; }
`;

/** Página completa con los estilos de impresión; el tamaño y los márgenes los fija Gotenberg. */
export function printPage(title: string, body: string): string {
  return [
    '<!doctype html><html lang="es-CO"><head><meta charset="utf-8">',
    `<title>${escapeHtml(title)}</title>`,
    `<style>${STYLES}</style></head>`,
    `<body>${body}</body></html>`,
  ].join('');
}

function text(value: string): string {
  if (value === '') return '<span class="empty">—</span>';
  return escapeHtml(value).replace(/\n/g, '<br>');
}

function checklist(lines: readonly ChecklistLine[]): string {
  const rows = lines.map(
    (line) =>
      `<tr><td>${escapeHtml(line.punto)}</td><td>${text(line.resultado)}</td><td>${text(line.observacion)}</td></tr>`,
  );
  return `<table><tr><th>Punto</th><th style="width:16%">Resultado</th><th style="width:30%">Observación</th></tr>${rows.join('')}</table>`;
}

function table(field: FormField, rows: readonly PrintedRow[]): string {
  const head = field.columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join('');
  const body =
    rows.length === 0
      ? `<tr><td colspan="${String(field.columns.length)}" class="empty">Sin filas</td></tr>`
      : rows
          .map(
            (row) =>
              `<tr>${field.columns.map((c) => `<td>${text(row[c.key] ?? '')}</td>`).join('')}</tr>`,
          )
          .join('');
  return `<table><tr>${head}</tr>${body}</table>`;
}

function fieldHtml(field: FormField, data: FormData): string {
  const value = printedValue(field, data[field.key]);
  const label = escapeHtml(field.label);
  if (field.type === 'checklist' || field.type === 'table') {
    const inner =
      field.type === 'checklist'
        ? checklist(value as readonly ChecklistLine[])
        : table(field, value as readonly PrintedRow[]);
    return `<tr><td colspan="2"><div style="font-weight:700;margin-bottom:4px">${label}</div>${inner}</td></tr>`;
  }
  return `<tr><td class="label">${label}</td><td>${text(value as string)}</td></tr>`;
}

function factsHtml(facts: RecordFacts): string {
  const approved =
    facts.approvedBy === null
      ? ''
      : `<td>Aprobó: ${escapeHtml(facts.approvedBy)} · ${escapeHtml(facts.approvedOn ?? '')}</td>`;
  return [
    '<table class="facts"><tr>',
    `<td><strong>Registro ${escapeHtml(facts.code)}</strong> · ${escapeHtml(facts.status)}</td>`,
    `<td>Diligenció: ${escapeHtml(facts.createdBy)} · ${escapeHtml(facts.createdOn)}</td>`,
    approved,
    '</tr></table>',
  ].join('');
}

/** Cuerpo del formato diligenciado, con sus secciones en orden. */
export function formDocumentBody(
  definition: FormDefinition,
  data: FormData,
  facts: RecordFacts,
): string {
  const sections = definition.sections.map(
    (section) =>
      `<h2>${escapeHtml(section.title)}</h2><table>${section.fields.map((f) => fieldHtml(f, data)).join('')}</table>`,
  );
  return `${factsHtml(facts)}${sections.join('')}`;
}
