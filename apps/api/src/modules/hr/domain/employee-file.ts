import {
  FILE_ITEMS,
  FILE_ITEM_PLACES,
  SYSTEM_FILE_ITEMS,
  fileItemSchema,
  fileItemStatusSchema,
  type FileEntry,
  type FileItem,
  type FileItemStatus,
  type FileResult,
} from '@arza/contracts';

// Reglas de la historia laboral (B51, E3, formato RE-GTH-002). La lista se arma con los 19 ítems,
// los soportes adicionales de los cargos vigentes del colaborador y la autorización de datos. Un
// ítem que nadie ha tocado no aplica cuando el cargo principal lo marca así o cuando la persona
// ya trabajaba al llegar la plataforma y el ítem es de la selección (decisión 14).

/** Motivo aprobado para los ítems 5 y 6 del personal que ya trabajaba (decisión 14 de B51). */
const ORIGIN_REASON = 'Vinculado antes de la plataforma';

/** Fila guardada de un ítem. */
export interface FileRow {
  readonly item: string;
  readonly status: string;
  readonly documentId: string | null;
  readonly note: string | null;
  readonly rejectionReason: string | null;
  readonly reviewedBy: string | null;
  readonly reviewedAt: Date | null;
  readonly version: number;
}

/** Lo que piden los cargos vigentes del colaborador. */
interface FileRequirements {
  /** Ítems que el cargo principal marca como «No aplica», con su justificación. */
  readonly notApplicable: ReadonlyMap<FileItem, string>;
  /** Soportes adicionales de los cargos vigentes, con su nombre. */
  readonly extras: ReadonlyMap<string, string>;
}

export interface FileContext {
  readonly origin: string;
  readonly requirements: FileRequirements;
  readonly rows: readonly FileRow[];
  /** Vencimiento del soporte vigente de cada ítem, si tiene. */
  readonly expirations: ReadonlyMap<string, string>;
  /** Nombres de los soportes adicionales que ya no pide ningún cargo pero tienen fila. */
  readonly extraLabels: ReadonlyMap<string, string>;
}

/** Solo se pide si la persona entrega datos de salud (Ley 1581 de 2012, art. 6). */
const SENSITIVE_REASON = 'Se pide cuando la persona entrega datos de salud';

const SELECTION_ITEMS: readonly FileItem[] = ['personnel_requisition', 'selection_report'];

export function isOfficialItem(item: string): item is FileItem {
  return fileItemSchema.safeParse(item).success;
}

/** Nadie ha decidido sobre el ítem: no tiene soporte, revisión ni rechazo. */
function untouched(row: FileRow | undefined): boolean {
  return (
    row === undefined ||
    (row.status === 'pending' &&
      row.reviewedAt === null &&
      row.documentId === null &&
      row.rejectionReason === null)
  );
}

function defaultNotApplicable(
  item: FileItem,
  context: FileContext,
): { readonly source: 'position' | 'origin' | 'optional'; readonly note: string } | null {
  if (item === 'sensitive_data_authorization') {
    return { source: 'optional', note: SENSITIVE_REASON };
  }
  if (context.origin === 'existing' && SELECTION_ITEMS.includes(item)) {
    return { source: 'origin', note: ORIGIN_REASON };
  }
  const justification = context.requirements.notApplicable.get(item);
  return justification === undefined ? null : { source: 'position', note: justification };
}

function entryOf(
  base: Pick<FileEntry, 'item' | 'number' | 'section' | 'label' | 'editable'>,
  row: FileRow | undefined,
  fallback: ReturnType<typeof defaultNotApplicable>,
  expiresOn: string | null,
): FileEntry {
  const entry: FileEntry = {
    ...base,
    status: fileItemStatusSchema.parse(row?.status ?? 'pending'),
    has_support: row?.documentId !== null && row?.documentId !== undefined,
    note: row?.note ?? null,
    rejection_reason: row?.rejectionReason ?? null,
    default_source: null,
    expires_on: expiresOn,
    version: row?.version ?? 1,
  };
  if (fallback === null || !untouched(row)) return entry;
  return {
    ...entry,
    status: 'not_applicable',
    note: fallback.note,
    default_source: fallback.source,
  };
}

function officialEntry(item: FileItem, context: FileContext, row: FileRow | undefined): FileEntry {
  const place = FILE_ITEM_PLACES[item];
  const base = {
    item,
    number: place.number,
    section: place.section,
    label: FILE_ITEMS[item],
    editable: !SYSTEM_FILE_ITEMS.includes(item),
  };
  const expiresOn = context.expirations.get(item) ?? null;
  return entryOf(base, row, defaultNotApplicable(item, context), expiresOn);
}

/** Soportes adicionales: los que pide algún cargo vigente y los que ya tienen fila. */
function extraEntries(context: FileContext, rows: ReadonlyMap<string, FileRow>): FileEntry[] {
  const codes = new Set([
    ...context.requirements.extras.keys(),
    ...[...rows.keys()].filter((item) => !isOfficialItem(item)),
  ]);
  return [...codes].map((code) => {
    const label = context.requirements.extras.get(code) ?? context.extraLabels.get(code) ?? code;
    const base = { item: code, number: null, section: 'position' as const, label, editable: true };
    return entryOf(base, rows.get(code), null, context.expirations.get(code) ?? null);
  });
}

/** La lista completa en el orden del formato: 19 ítems, los del cargo y los complementarios. */
export function fileEntries(context: FileContext): FileEntry[] {
  const rows = new Map(context.rows.map((row) => [row.item, row]));
  const official = (Object.keys(FILE_ITEMS) as FileItem[]).map((item) =>
    officialEntry(item, context, rows.get(item)),
  );
  const complementary = official.filter((entry) => entry.section === 'complementary');
  const numbered = official.filter((entry) => entry.section !== 'complementary');
  return [...numbered, ...extraEntries(context, rows), ...complementary];
}

type FileTally = Pick<
  FileResult,
  'total' | 'received' | 'missing' | 'not_applicable' | 'conforming'
>;

/** Conteo de la sección 6 de RE-GTH-002 sobre los ítems numerados y los del cargo. */
export function fileTally(entries: readonly FileEntry[]): FileTally {
  const counted = entries.filter((entry) => entry.section !== 'complementary');
  const count = (status: FileItemStatus) =>
    counted.filter((entry) => entry.status === status).length;
  const missing = count('pending') + count('in_review');
  return {
    total: counted.length,
    received: count('received'),
    missing,
    not_applicable: count('not_applicable'),
    conforming: missing === 0,
  };
}

/** La última verificación de Talento Humano sobre algún ítem. */
export function lastReview(
  rows: readonly FileRow[],
): { readonly by: string; readonly at: Date } | null {
  let latest: { by: string; at: Date } | null = null;
  for (const row of rows) {
    if (row.reviewedBy === null || row.reviewedAt === null) continue;
    if (latest === null || row.reviewedAt > latest.at) {
      latest = { by: row.reviewedBy, at: row.reviewedAt };
    }
  }
  return latest;
}
