import PizZip from 'pizzip';
import type request from 'supertest';
import { expect } from 'vitest';

import { EXCEL_MIME } from '../../../src/platform/http/excel-file.js';

// Abre un reporte descargado y devuelve sus filas como texto; las fechas y los números salen con
// el valor que guarda la hoja.

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

function plain(xml: string): string {
  return xml.replace(/&(?:amp|lt|gt|quot|#39);/gu, (entity) => ENTITIES[entity] ?? entity);
}

function cellText(xml: string): string {
  return plain(/<(?:t|v)[^>]*>([\s\S]*?)<\/(?:t|v)>/u.exec(xml)?.[1] ?? '');
}

export interface ExcelContent {
  readonly fileName: string;
  /** Todas las filas de la hoja, con las del encabezado institucional. */
  readonly rows: readonly (readonly string[])[];
  /** Todo el texto, para buscar. */
  readonly text: string;
}

function sheetRows(content: Buffer): string[][] {
  const sheet = new PizZip(content).file('xl/worksheets/sheet1.xml')?.asText() ?? '';
  return [...sheet.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/gu)].map(([, row = '']) =>
    [...row.matchAll(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/gu)].map(([cell]) => cellText(cell)),
  );
}

/** Descarga el reporte, exige que sea un Excel que no se guarda en caché y lo abre. */
export async function excelOf(call: request.Test): Promise<ExcelContent> {
  const response = await call.buffer(true).parse((stream, done) => {
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => {
      done(null, Buffer.concat(chunks));
    });
  });
  const content = response.body as Buffer;
  expect(response.status, content.toString('utf8').slice(0, 300)).toBe(200);
  expect(response.headers['content-type']).toContain(EXCEL_MIME);
  expect(response.headers['cache-control']).toContain('no-store');
  const rows = sheetRows(content);
  const disposition = String(response.headers['content-disposition']);
  return {
    fileName: /filename="([^"]+)"/u.exec(disposition)?.[1] ?? '',
    rows,
    text: rows.map((row) => row.join('|')).join('\n'),
  };
}
