import { z } from 'zod';

// «Otro, ¿cuál?»: quien elige «Otro» en una lista escribe el detalle; con otra opción no se guarda.

export const otherDetailSchema = z
  .string()
  .trim()
  .min(3, 'Escriba cuál.')
  .max(120)
  .nullable()
  .default(null)
  .describe('Cuál; obligatorio si se elige «Otro» y vacío en los demás casos');

/** En las respuestas: null también en los registros anteriores a esta regla. */
export const otherDetailViewSchema = z.string().nullable().default(null);

/** Revisa el detalle contra la opción elegida; `other` es el código de «Otro» en esa lista. */
export function checkOther<K extends string>(choice: K, other: string) {
  return (
    value: Readonly<Record<K, string>> & { readonly other_detail: string | null },
    context: z.RefinementCtx,
  ): void => {
    if ((value[choice] === other) === (value.other_detail !== null)) return;
    const message =
      value[choice] === other ? 'Escriba cuál.' : 'El detalle solo va cuando se elige «Otro».';
    context.addIssue({ code: 'custom', path: ['other_detail'], message });
  };
}

/** Con un motivo «Otro», la nota deja de ser opcional. */
export function requireNoteForOther<K extends string>(choice: K, other: string) {
  return (
    value: Readonly<Record<K, string>> & { readonly note: string | null },
    context: z.RefinementCtx,
  ): void => {
    if (value[choice] !== other || value.note !== null) return;
    context.addIssue({ code: 'custom', path: ['note'], message: 'Explique cuál en la nota.' });
  };
}
