import type { FileEntry } from '@arza/contracts';

// Antes de que la Dirección firme el contrato inicial, la historia laboral debe tener recibidos o
// en «No aplica» los ítems 1 a 8 de RE-GTH-002: identificación, formación y selección (B51,
// decisión 23). El contrato firmado, las afiliaciones y la inducción llegan después de la
// vinculación, así que no se exigen. Las prórrogas y los otrosíes no tienen este requisito.

const LAST_ITEM_BEFORE_SIGNING = 8;
const DONE = new Set<FileEntry['status']>(['received', 'not_applicable']);

/** Ítems 1 a 8 que faltan, como «3. Hoja de vida…»; vacío si la Dirección ya puede firmar. */
export function missingBeforeSigning(entries: readonly FileEntry[]): string[] {
  return entries
    .filter(
      (entry) =>
        entry.number !== null &&
        entry.number <= LAST_ITEM_BEFORE_SIGNING &&
        !DONE.has(entry.status),
    )
    .map((entry) => `${String(entry.number)}. ${entry.label}`);
}
