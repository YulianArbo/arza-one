import type { EntryEditorStep, EntryReviewStep, EntryStatus } from '@arza/contracts';

// Ciclo de un proyecto o una noticia (B49, E6): borrador → en revisión → aprobado → publicado →
// retirado. Devolver o reabrir lo deja en borrador, sin la aprobación anterior.

export type EntryStep = EntryEditorStep | EntryReviewStep | 'publish';

interface Transition {
  readonly from: readonly EntryStatus[];
  readonly to: EntryStatus;
}

export const ENTRY_TRANSITIONS: Readonly<Record<EntryStep, Transition>> = {
  submit: { from: ['draft'], to: 'in_review' },
  reopen: { from: ['in_review', 'withdrawn'], to: 'draft' },
  approve: { from: ['in_review'], to: 'approved' },
  reject: { from: ['in_review', 'approved'], to: 'draft' },
  publish: { from: ['approved'], to: 'published' },
  withdraw: { from: ['published'], to: 'withdrawn' },
};

/** Desde cuándo se ve: en la fecha programada si es futura; si no, desde ya. */
export function visibleFrom(publishAt: string | null, now: Date): Date {
  if (publishAt === null) return now;
  const planned = new Date(publishAt);
  return planned > now ? planned : now;
}

interface ClientAuthorization {
  readonly clientPartyId: string | null;
  readonly clientAuthorizedOn: Date | null;
  readonly clientAuthorizationFileId: string | null;
}

/** Un proyecto de un cliente necesita la fecha y el documento de su autorización (decisión 3). */
export function lacksClientAuthorization(entry: ClientAuthorization): boolean {
  if (entry.clientPartyId === null) return false;
  return entry.clientAuthorizedOn === null || entry.clientAuthorizationFileId === null;
}
