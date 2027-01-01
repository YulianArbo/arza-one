import type { TrainingProgress } from '@arza/contracts';

// Cómo va una persona en una capacitación interna (B53). Termina cuando aprueba el cuestionario.

export interface ProgressRow {
  readonly attended: boolean | null;
  readonly openedMaterialIds: readonly string[];
  readonly bestScore: number | null;
  readonly approvedAt: Date | null;
}

export function progressOf(row: ProgressRow | undefined, open: boolean): TrainingProgress {
  if (row !== undefined && row.approvedAt !== null) return 'approved';
  if (!open) return 'not_completed';
  if (row === undefined) return 'pending';
  const started =
    row.attended === true || row.openedMaterialIds.length > 0 || row.bestScore !== null;
  return started ? 'in_progress' : 'pending';
}

/** Intentos que le quedan; null si no tienen límite. */
export function attemptsLeft(max: number | null, extra: number, used: number): number | null {
  return max === null ? null : Math.max(0, max + extra - used);
}

/** Ya puede responder: abrió todo el material o asistió a la sesión. */
export function quizReady(
  modality: string | null,
  materialIds: readonly string[],
  row: ProgressRow | undefined,
): boolean {
  if (row === undefined) return false;
  if (modality === 'scheduled') return row.attended === true;
  return materialIds.length > 0 && materialIds.every((id) => row.openedMaterialIds.includes(id));
}
