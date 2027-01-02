import { framedPreview, printedDate } from '@arza/templates';

import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaToday } from '../../core/index.js';
import { institutionalFrame, type PrintedFormat } from './document-identity.js';

// Vista previa en pantalla de un formato o de una plantilla de salida (B20): la página con el
// encabezado y el pie institucionales, como se verá la primera hoja del PDF.

/** Lo que se muestra del documento antes de publicarlo; la fecha es la de hoy. */
export type PreviewIdentity = PrintedFormat;

export async function previewPage(
  tx: TenantTransaction,
  identity: PreviewIdentity,
  page: { readonly html: string; readonly at: Date },
): Promise<string> {
  const date = printedDate(bogotaToday(page.at));
  const frame = await institutionalFrame(tx, { ...identity, date }, null);
  return framedPreview({ ...frame, page: page.html });
}

/** Valores de ejemplo: cada variable muestra su propio nombre entre corchetes. */
export function sampleContext(
  variables: readonly string[],
  identity: PreviewIdentity,
): Record<string, unknown> {
  return {
    ...Object.fromEntries(variables.map((name) => [name, `[${name}]`])),
    formato: {
      codigo: identity.code,
      nombre: identity.name,
      version: identity.version,
      fecha: '[fecha]',
    },
    registro: {
      codigo: `${identity.code}-AAAA-0001`,
      estado: '[estado]',
      elaboro: '[quien diligenció]',
      fecha: '[fecha]',
      aprobo: '[quien aprobó]',
      fecha_aprobacion: '[fecha de aprobación]',
    },
    empresa: { razon_social: '[razón social]', nit: '[NIT]' },
  };
}
