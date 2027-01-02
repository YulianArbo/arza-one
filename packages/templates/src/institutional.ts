import { ARZA_LOGO_DATA_URI } from './logo.js';
import { escapeHtml } from './notice-email.js';

// Marco institucional de los documentos generados: el mismo encabezado y pie de los Word oficiales
// del SGC (B54, etapa 3). Arriba, logo, tipo, nombre, proceso, código, fechas, versión y página;
// abajo, quién elabora, revisa y aprueba, y la leyenda de copia no controlada. Gotenberg repite los
// dos en cada página; los números los pone Chromium en las clases pageNumber y totalPages.

/** Una persona y su cargo, como se imprimen en el pie. */
export interface Responsible {
  readonly name: string;
  readonly position: string;
}

/** Lo que identifica el documento en el encabezado y en el pie, según el Listado Maestro. */
export interface DocumentIdentity {
  readonly code: string;
  readonly name: string;
  /** Versión como se imprime: 00, 01… */
  readonly version: string;
  /** Fecha de la primera versión, dd/mm/aaaa. */
  readonly date: string;
  /** Tipo de documento: Formato, Contrato… */
  readonly type: string;
  /** «Gestión Comercial (COM)». */
  readonly process: string;
  /** Fecha de la versión vigente cuando no es la primera. */
  readonly updated: string;
  readonly prepared: Responsible;
  readonly reviewed: Responsible;
  readonly approved: Responsible;
}

/** La empresa que emite el documento. */
export interface CompanyIdentity {
  readonly legalName: string;
  readonly taxId: string;
}

/** Lo que se imprime cuando el Listado Maestro no tiene el dato. */
export const NOT_RECORDED = '—';

const UNKNOWN: Responsible = { name: NOT_RECORDED, position: '' };

/** Identidad de un documento que no está en el Listado Maestro: los datos que faltan van con «—». */
export function plainIdentity(
  printed: Pick<DocumentIdentity, 'code' | 'name' | 'version'> & Partial<DocumentIdentity>,
): DocumentIdentity {
  return {
    date: NOT_RECORDED,
    type: 'Documento',
    process: NOT_RECORDED,
    updated: NOT_RECORDED,
    prepared: UNKNOWN,
    reviewed: UNKNOWN,
    approved: UNKNOWN,
    ...printed,
  };
}

export const UNCONTROLLED_COPY = 'Copia no controlada cuando se imprime';

const QUALITY_NOTE =
  'Documento controlado del Sistema de Gestión de la Calidad. Una copia impresa o descargada se considera copia no controlada.';

const NAVY = '#0d1b2a';
const GRAY = '#6b7280';
const SHADE = '#f1f5f9';
const BORDER = '1px solid #94a3b8';
/** La franja azul de los Word oficiales. */
const BLUE_BAND = 'border-top:2px solid #0066ff';
/** Márgenes laterales de la hoja: 3 cm, como los Word oficiales. */
const SIDES = 'width:calc(100% - 6cm);margin:0 3cm';

/**
 * Chromium dibuja el encabezado y el pie sin los estilos de la página ni los de su «body», y pone
 * lo que haya suelto en un mismo renglón: todo va en línea y dentro de un solo bloque.
 */
function frame(content: string): string {
  return [
    '<!doctype html><html lang="es-CO"><head><meta charset="utf-8">',
    '<style>html,body{margin:0;padding:0;-webkit-print-color-adjust:exact}</style></head>',
    `<body><div style="width:100%;font-family:Arial,Helvetica,sans-serif;color:${NAVY}">`,
    content,
    '</div></body></html>',
  ].join('');
}

function cell(content: string, style: string, span = ''): string {
  return `<td${span} style="border:${BORDER};padding:2px 5px;${style}">${content}</td>`;
}

function dataCell(label: string, value: string): string {
  return cell(`${label}: <strong>${value}</strong>`, 'font-size:8px');
}

/** Encabezado del SGC, con la misma tabla de los Word oficiales. */
export function institutionalHeader(document: DocumentIdentity, company: CompanyIdentity): string {
  const logo = `<img src="${ARZA_LOGO_DATA_URI}" alt="${escapeHtml(company.legalName)}" style="max-width:100%;max-height:50px">`;
  const title = [
    `<div style="font-size:7px;letter-spacing:2px;color:${GRAY}">${escapeHtml(document.type.toUpperCase())}</div>`,
    `<div style="font-size:12px;font-weight:700">${escapeHtml(document.name.toUpperCase())}</div>`,
  ].join('');
  const shaded = `background:${SHADE};text-align:center;font-size:8px`;
  const page = '<span class="pageNumber"></span> de <span class="totalPages"></span>';
  const rows = [
    cell(logo, `width:23.8%;text-align:center;${BLUE_BAND}`, ' rowspan="4"') +
      cell(title, `text-align:center;${BLUE_BAND}`, ' colspan="3"'),
    cell('Proceso', `${shaded};color:${GRAY}`) +
      cell(`<strong>${escapeHtml(document.process)}</strong>`, 'font-size:8px', ' colspan="2"'),
    cell(`<strong>${escapeHtml(document.code)}</strong>`, `width:17%;${shaded}`, ' rowspan="2"') +
      dataCell('Original', escapeHtml(document.date)) +
      dataCell('Versión', escapeHtml(document.version)),
    dataCell('Actualización', escapeHtml(document.updated)) + dataCell('Página', page),
  ];
  const table = rows.map((row) => `<tr>${row}</tr>`).join('');
  return frame(`<table style="${SIDES};border-collapse:collapse">${table}</table>`);
}

function responsibleCell({ name, position }: Responsible): string {
  return cell(
    `<div style="font-size:8px">${escapeHtml(name)}</div><div style="font-size:7px;color:${GRAY}">${escapeHtml(position)}</div>`,
    'width:33.3%;text-align:center',
  );
}

/** Pie del SGC: quién elabora, revisa y aprueba, la leyenda y el registro que se imprimió. */
export function institutionalFooter(
  document: DocumentIdentity,
  company: CompanyIdentity,
  reference: string | null,
): string {
  const head = ['Elabora y Cargo', 'Revisa y Cargo', 'Aprueba y Cargo']
    .map((text) =>
      cell(
        text,
        `background:${NAVY};color:#ffffff;text-align:center;font-size:8px;font-weight:700`,
      ),
    )
    .join('');
  const people = [document.prepared, document.reviewed, document.approved]
    .map(responsibleCell)
    .join('');
  const origin = [`${escapeHtml(company.legalName)} · NIT ${escapeHtml(company.taxId)}`];
  if (reference !== null) origin.push(escapeHtml(reference));
  return frame(
    [
      `<table style="${SIDES};border-collapse:collapse"><tr>${head}</tr><tr>${people}</tr></table>`,
      `<div style="${SIDES};padding-top:3px;font-size:6.5px;text-align:center;line-height:1.4;color:${GRAY}">`,
      `<div>${QUALITY_NOTE}</div><div>${origin.join(' · ')}</div></div>`,
    ].join(''),
  );
}

/** Lo que va en el pie de la copia de consulta de un documento vigente. */
export function controlledCopyStamp(
  document: Pick<DocumentIdentity, 'code' | 'version' | 'date'>,
): string {
  return `${document.code} · Versión ${document.version} · Vigente desde ${document.date} · ${UNCONTROLLED_COPY}`;
}

function bodyOf(html: string): string {
  return /<body[^>]*>([\s\S]*)<\/body>/iu.exec(html)?.[1] ?? html;
}

/**
 * Vista previa en pantalla: el encabezado, la página y el pie uno debajo del otro, como se verá la
 * primera hoja del PDF. Los números de página quedan en 1.
 */
export function framedPreview(parts: {
  readonly header: string;
  readonly page: string;
  readonly footer: string;
}): string {
  const header = bodyOf(parts.header)
    .replace('<span class="pageNumber"></span>', '1')
    .replace('<span class="totalPages"></span>', '1');
  const frameStyle = 'margin:0 auto 12px;max-width:21.6cm';
  const footer = bodyOf(parts.footer);
  // Con funciones de reemplazo: un «$» en lo que escribió una persona no es un patrón.
  return parts.page
    .replace(/<body([^>]*)>/iu, (_tag, attributes: string) => {
      return `<body${attributes}><div style="${frameStyle}">${header}</div><div style="padding:0 3cm">`;
    })
    .replace(/<\/body>/iu, () => `</div><div style="margin-top:16px">${footer}</div></body>`);
}
