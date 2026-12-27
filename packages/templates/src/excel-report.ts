import PizZip from 'pizzip';

import {
  BOOK_RELATIONS_XML,
  CONTENT_TYPES_XML,
  DRAWING_RELATIONS_XML,
  DRAWING_XML,
  ROOT_RELATIONS_XML,
  SHEET_OPEN,
  SHEET_RELATIONS_XML,
  STYLE,
  STYLES_XML,
  workbookXml,
} from './excel-parts.js';
import { ARZA_LOGO_DATA_URI } from './logo.js';
import { escapeHtml } from './notice-email.js';

// Reporte en Excel con el formato institucional (B52, etapa 6): logo, código, proceso y versión en
// el encabezado, la tabla, sus totales y las firmas. El archivo es OOXML escrito a mano y comprimido
// con pizzip, que ya se usa para los Word. El texto va como texto: Excel nunca lo ejecuta como fórmula.

export type ReportColumnKind = 'text' | 'date' | 'datetime' | 'money' | 'number' | 'percent';

export interface ReportColumn {
  readonly header: string;
  /** «text» si se omite. Fechas AAAA-MM-DD, fecha y hora en ISO, y números con punto decimal. */
  readonly kind?: ReportColumnKind;
}

export type ReportCell = string | null;

export interface ExcelReport {
  readonly title: string;
  readonly process: string;
  /** Código del formato; nulo mientras Calidad lo asigna. */
  readonly code: string | null;
  /** Versión y fecha del formato publicado, o nulo si no está en el Listado Maestro. */
  readonly version: { readonly label: string; readonly date: string } | null;
  readonly companyName: string;
  /** Filtros aplicados, en palabras. */
  readonly filters: string;
  /** Quién y cuándo, dd/mm/aaaa hh:mm. */
  readonly generatedBy: string;
  readonly generatedAt: string;
  readonly columns: readonly ReportColumn[];
  readonly rows: readonly (readonly ReportCell[])[];
  /** Una celda por columna; nulo donde no se suma. */
  readonly totals?: readonly ReportCell[];
}

const HEADER_ROW = 6;
/** La plantilla reparte el encabezado en siete columnas; un reporte más angosto deja blancos. */
const MIN_COLUMNS = 7;
const MAX_CELL_LENGTH = 32_767;
const DAY = 86_400_000;
/** Excel cuenta los días desde el 30/12/1899. */
const EPOCH = Date.UTC(1899, 11, 30);
/** Colombia no tiene horario de verano. */
const BOGOTA_OFFSET = 5 * 3_600_000;
const NUMERIC = /^-?\d+(\.\d+)?$/u;

export function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : `${columnName(Math.floor(index / 26) - 1)}${letter}`;
}

/** Texto seguro para XML: sin los caracteres de control que Excel rechaza. */
function xmlText(value: string): string {
  const clean = value.replace(/[^\P{Cc}\t\n\r]|[\uFFFE\uFFFF]/gu, '');
  return escapeHtml(clean.slice(0, MAX_CELL_LENGTH));
}

function textCell(ref: string, style: number, value: string | null): string {
  if (value === null || value === '') return `<c r="${ref}" s="${String(style)}"/>`;
  return `<c r="${ref}" s="${String(style)}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
}

function serialOf(value: string, kind: ReportColumnKind): string | null {
  const time =
    kind === 'date' ? Date.parse(`${value}T00:00:00Z`) : Date.parse(value) - BOGOTA_OFFSET;
  return Number.isNaN(time) ? null : String((time - EPOCH) / DAY);
}

function numericValue(value: string, kind: ReportColumnKind): string | null {
  if (kind === 'text') return null;
  if (kind === 'date' || kind === 'datetime') return serialOf(value, kind);
  return NUMERIC.test(value) ? value : null;
}

function dataCell(ref: string, style: number, kind: ReportColumnKind, value: ReportCell): string {
  const number = value === null ? null : numericValue(value, kind);
  if (number === null) return textCell(ref, value === null ? style : STYLE.text, value);
  return `<c r="${ref}" s="${String(style)}"><v>${number}</v></c>`;
}

function row(number: number, height: number, cells: readonly string[]): string {
  return `<row r="${String(number)}" ht="${String(height)}" customHeight="1">${cells.join('')}</row>`;
}

interface Layout {
  readonly count: number;
  readonly widths: readonly number[];
}

const FIXED_WIDTH: Partial<Record<ReportColumnKind, number>> = {
  date: 13,
  datetime: 18,
  money: 19,
};

function layoutOf(report: ExcelReport): Layout {
  const count = Math.max(report.columns.length + 1, MIN_COLUMNS);
  const widths = Array.from({ length: count }, (_, index) => {
    if (index === 0) return 14;
    const column = report.columns[index - 1];
    if (column === undefined) return 14;
    const longest = report.rows.reduce(
      (size, cells) => Math.max(size, cells[index - 1]?.length ?? 0),
      column.header.length,
    );
    const fixed = FIXED_WIDTH[column.kind ?? 'text'] ?? 0;
    return Math.max(14, fixed, Math.min(fixed === 0 ? longest + 3 : fixed, 44));
  });
  return { count, widths };
}

/** Un bloque combinado de una fila: el texto en la primera celda y el borde en todas. */
function band(at: number, from: number, to: number, style: number, value: string | null): string {
  return Array.from({ length: to - from + 1 }, (_, step) =>
    textCell(`${columnName(from + step)}${String(at)}`, style, step === 0 ? value : null),
  ).join('');
}

function headingRows(report: ExcelReport, count: number): string[] {
  const last = count - 1;
  const logo = (at: number) => band(at, 0, 1, STYLE.frame, null);
  const date = report.version === null ? 'por asignar' : report.version.date;
  const version = report.version === null ? 'por asignar' : report.version.label;
  return [
    row(1, 22, [logo(1), band(1, 2, last, STYLE.title, 'REGISTRO')]),
    row(2, 24, [logo(2), band(2, 2, last, STYLE.title, report.title.toUpperCase())]),
    row(3, 30, [
      logo(3),
      band(3, 2, 2, STYLE.label, 'Proceso'),
      band(3, 3, last, STYLE.identity, report.process),
    ]),
    row(4, 30, [
      logo(4),
      band(4, 2, 2, STYLE.code, report.code ?? 'Código por asignar'),
      band(4, 3, 3, STYLE.identity, `Vigente desde: ${date}`),
      band(4, 4, last - 1, STYLE.identity, `Generado: ${report.generatedAt}`),
      band(4, last, last, STYLE.identity, `Versión: ${version}`),
    ]),
    row(5, 30, [band(5, 0, last, STYLE.note, `Filtros: ${report.filters}`)]),
    row(HEADER_ROW, 30, [
      band(HEADER_ROW, 0, 0, STYLE.header, 'N.º'),
      ...report.columns.map((column, index) =>
        band(HEADER_ROW, index + 1, index + 1, STYLE.header, column.header),
      ),
    ]),
  ];
}

function rowHeight(cells: readonly ReportCell[], widths: readonly number[]): number {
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

function tableRows(report: ExcelReport, layout: Layout): string[] {
  const { columns } = report;
  return report.rows.map((cells, position) => {
    const at = HEADER_ROW + 1 + position;
    return row(at, rowHeight(cells, layout.widths), [
      `<c r="A${String(at)}" s="${String(STYLE.position)}"><v>${String(position + 1)}</v></c>`,
      ...columns.map((column, index) => {
        const kind = column.kind ?? 'text';
        return dataCell(
          `${columnName(index + 1)}${String(at)}`,
          STYLE[kind],
          kind,
          cells[index] ?? null,
        );
      }),
    ]);
  });
}

function totalRow(report: ExcelReport, at: number): string[] {
  if (report.totals === undefined) return [];
  const cells = report.columns.map((column, index) => {
    const style = column.kind === 'money' ? STYLE.totalMoney : STYLE.totalNumber;
    const ref = `${columnName(index + 1)}${String(at)}`;
    return dataCell(ref, style, column.kind ?? 'text', report.totals?.[index] ?? null);
  });
  return [row(at, 24, [textCell(`A${String(at)}`, STYLE.totalLabel, 'Total'), ...cells])];
}

const SIGNERS = ['Elabora y Cargo', 'Revisa y Cargo', 'Aprueba y Cargo'] as const;

interface Closing {
  readonly rows: readonly string[];
  readonly merges: readonly string[];
  readonly lastRow: number;
}

function range(at: number, from: number, to: number): string {
  return `${columnName(from)}${String(at)}:${columnName(to)}${String(at)}`;
}

/** Las firmas y la leyenda de copia no controlada, como cierra la plantilla. */
function closing(report: ExcelReport, start: number, count: number): Closing {
  const last = count - 1;
  const blocks = [
    [0, 2],
    [3, last - 2],
    [last - 1, last],
  ] as const;
  const line = (at: number, height: number, style: number, values: readonly (string | null)[]) =>
    row(
      at,
      height,
      blocks.map(([from, to], index) => band(at, from, to, style, values[index] ?? null)),
    );
  const note = start + 3;
  return {
    rows: [
      line(start, 20, STYLE.signHeader, SIGNERS),
      line(start + 1, 24, STYLE.signCell, [report.generatedBy, null, null]),
      row(note, 16, [band(note, 0, last, STYLE.legal, LEGEND)]),
    ],
    merges: [
      ...[start, start + 1].flatMap((at) =>
        blocks.filter(([from, to]) => to > from).map(([from, to]) => range(at, from, to)),
      ),
      range(note, 0, last),
    ],
    lastRow: note,
  };
}

const LEGEND =
  'Documento controlado del Sistema de Gestión de la Calidad. Una copia impresa o descargada se considera copia no controlada.';

function headingMerges(count: number): string[] {
  const last = count - 1;
  const merges = [
    'A1:B4',
    range(1, 2, last),
    range(2, 2, last),
    range(3, 3, last),
    range(5, 0, last),
  ];
  return last - 1 > 4 ? [...merges, range(4, 4, last - 1)] : merges;
}

function sheetXml(report: ExcelReport, layout: Layout, end: Closing, totals: readonly string[]) {
  const lastTable = HEADER_ROW + report.rows.length;
  const merges = [...headingMerges(layout.count), ...end.merges];
  const footer = `&L&8 ${report.companyName.replaceAll('&', '&&')}&C&8 Página &P de &N`;
  return [
    SHEET_OPEN,
    '<sheetPr><tabColor rgb="FF0066FF"/><pageSetUpPr fitToPage="1"/></sheetPr>',
    '<sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0">',
    `<pane ySplit="${String(HEADER_ROW)}" topLeftCell="A${String(HEADER_ROW + 1)}" activePane="bottomLeft" state="frozen"/>`,
    '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="14.4"/><cols>',
    ...layout.widths.map((width, index) => {
      const at = String(index + 1);
      return `<col min="${at}" max="${at}" width="${String(width)}" customWidth="1"/>`;
    }),
    '</cols><sheetData>',
    ...headingRows(report, layout.count),
    ...tableRows(report, layout),
    ...totals,
    ...end.rows,
    '</sheetData>',
    `<autoFilter ref="A${String(HEADER_ROW)}:${columnName(report.columns.length)}${String(lastTable)}"/>`,
    `<mergeCells count="${String(merges.length)}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`,
    '<printOptions horizontalCentered="1"/>',
    '<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.7" header="0.5" footer="0.5"/>',
    '<pageSetup fitToHeight="0" orientation="landscape"/>',
    `<headerFooter><oddFooter>${xmlText(footer)}</oddFooter></headerFooter>`,
    '<drawing r:id="rId1"/></worksheet>',
  ].join('');
}

/** El reporte como archivo .xlsx. */
export function excelReport(report: ExcelReport): Buffer {
  const layout = layoutOf(report);
  const afterTable = HEADER_ROW + report.rows.length + 1;
  const totals = totalRow(report, afterTable);
  const end = closing(report, afterTable + totals.length + 1, layout.count);
  const zip = new PizZip();
  zip.file('[Content_Types].xml', CONTENT_TYPES_XML);
  zip.file('_rels/.rels', ROOT_RELATIONS_XML);
  zip.file('xl/workbook.xml', workbookXml(columnName(layout.count - 1), end.lastRow, HEADER_ROW));
  zip.file('xl/_rels/workbook.xml.rels', BOOK_RELATIONS_XML);
  zip.file('xl/styles.xml', STYLES_XML);
  zip.file('xl/worksheets/sheet1.xml', sheetXml(report, layout, end, totals));
  zip.file('xl/worksheets/_rels/sheet1.xml.rels', SHEET_RELATIONS_XML);
  zip.file('xl/drawings/drawing1.xml', DRAWING_XML);
  zip.file('xl/drawings/_rels/drawing1.xml.rels', DRAWING_RELATIONS_XML);
  zip.file('xl/media/logo.png', ARZA_LOGO_DATA_URI.split(',')[1] ?? '', { base64: true });
  return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}
