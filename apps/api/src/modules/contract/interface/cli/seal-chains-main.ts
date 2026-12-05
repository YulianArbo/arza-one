import { z } from 'zod';

import { systemClock } from '../../../../platform/clock/clock.js';
import { signatureKeyFields } from '../../../../platform/config/signature-key-env.js';
import {
  configureSignatureKeys,
  SignatureKeys,
} from '../../../../platform/crypto/signature-keys.js';
import { DatabaseService } from '../../../../platform/database/database.service.js';
import { sealSignatureChains } from '../../application/signature-chain-seals.js';

// `pnpm firmas:sellar-cadenas` (B50, decisión 5): sella con la llave actual las cadenas de firma
// anteriores al bloque. Se corre después del despliegue y después de cada rotación de la llave.
// Solo muestra el identificador de la llave, nunca la llave.

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  ...signatureKeyFields,
});

function loadKeys(): { readonly databaseUrl: string; readonly keys: SignatureKeys } {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Revise las variables de entorno: ${fields}.`);
  }
  const env = parsed.data;
  const keys = new SignatureKeys(env.SIGNATURE_HMAC_KEY, env.SIGNATURE_HMAC_KEY_PREVIOUS);
  return { databaseUrl: env.DATABASE_URL, keys };
}

async function main(): Promise<void> {
  const { databaseUrl, keys } = loadKeys();
  configureSignatureKeys(keys);
  const database = new DatabaseService(databaseUrl);
  try {
    const result = await sealSignatureChains(database, systemClock);
    process.stdout.write(
      [
        `Llave ${keys.keyId}.`,
        `Cadenas selladas: ${String(result.sealed)}.`,
        `Ya tenían el sello de esta llave: ${String(result.alreadySealed)}.`,
        `No se sellaron porque no están íntegras: ${String(result.notIntact)}.`,
        '',
      ].join('\n'),
    );
    if (result.notIntact > 0) process.exitCode = 1;
  } finally {
    await database.onModuleDestroy();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
