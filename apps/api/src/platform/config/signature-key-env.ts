import { z } from 'zod';

// Validación de la llave de la firma al arrancar (B50, decisión 7). La API y el worker no arrancan
// si falta, si es corta o si conserva el valor de ejemplo. Los mensajes nombran la variable, nunca
// su valor.

const MIN_LENGTH = 32;
/** Texto del valor de ejemplo de .env.example. */
const EXAMPLE_MARK = 'reemplazar';

function isExample(value: string): boolean {
  return value.toLowerCase().includes(EXAMPLE_MARK);
}

const signatureKey = z
  .string()
  .trim()
  .min(MIN_LENGTH)
  .refine((value) => !isExample(value), {
    message: 'conserva el valor de ejemplo; genere una llave al azar',
  });

/** Lista separada por comas de las llaves anteriores; vacía o sin definir, ninguna. */
const previousKeys = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item !== ''),
  )
  .pipe(z.array(signatureKey));

export const signatureKeyFields = {
  /** Llave de los enlaces de firma y de la cadena de evidencia (anexo F). Secreto. */
  SIGNATURE_HMAC_KEY: signatureKey,
  /** Llaves anteriores, solo para comprobar lo hecho antes de una rotación. Secreto. */
  SIGNATURE_HMAC_KEY_PREVIOUS: previousKeys,
};

interface SignatureKeyEnv {
  readonly SIGNATURE_HMAC_KEY: string;
  readonly SIGNATURE_HMAC_KEY_PREVIOUS: readonly string[];
}

/** La llave actual no puede repetirse entre las anteriores ni ser igual a otro secreto. */
export function checkSignatureKey(
  env: SignatureKeyEnv,
  context: z.RefinementCtx,
  others: Readonly<Record<string, string | undefined>> = {},
): void {
  if (env.SIGNATURE_HMAC_KEY_PREVIOUS.includes(env.SIGNATURE_HMAC_KEY)) {
    context.addIssue({
      code: 'custom',
      path: ['SIGNATURE_HMAC_KEY_PREVIOUS'],
      message: 'repite la llave actual; ahí solo van las llaves anteriores',
    });
  }
  for (const [name, value] of Object.entries(others)) {
    if (value !== undefined && value === env.SIGNATURE_HMAC_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['SIGNATURE_HMAC_KEY'],
        message: `es igual a ${name}; cada secreto debe ser distinto`,
      });
    }
  }
}
