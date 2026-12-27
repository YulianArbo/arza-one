import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { emailSchema } from '@arza/contracts';
import { z } from 'zod';

import { systemClock } from '../../../../platform/clock/clock.js';
import { DatabaseService } from '../../../../platform/database/database.service.js';
import {
  loadOfficialLibrary,
  officialLibrarySchema,
  type LoadOutcome,
} from '../../application/official-library.js';

// `pnpm contratos:cargar-oficiales`: el responsable técnico carga las cláusulas de los contratos
// comerciales y de terceros aprobados (B52, etapa 4). El archivo sale del kit de carga.

const USAGE = [
  'Uso: pnpm contratos:cargar-oficiales --archivo <clausulas-oficiales.json> --correo <correo>',
  '  --archivo: la ruta completa del archivo del kit de carga',
  '  --correo: el de una cuenta de la empresa donde se cargan',
].join('\n');

const envSchema = z.object({ DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }) });
const argsSchema = z.object({ archivo: z.string().min(1), correo: emailSchema });

const MESSAGES: Readonly<Record<LoadOutcome, string>> = {
  loaded: 'cargado',
  already: 'ya estaba cargado, no cambió',
  open_drafts: 'no se cargó: tiene borradores o contratos en revisión con el texto anterior',
};

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { archivo: { type: 'string' }, correo: { type: 'string' } },
  });
  const input = argsSchema.safeParse(values);
  if (!input.success) throw new Error(USAGE);
  const env = envSchema.parse(process.env);
  const content: unknown = JSON.parse(await readFile(input.data.archivo, 'utf8'));
  const library = officialLibrarySchema.parse(content);
  const database = new DatabaseService(env.DATABASE_URL);
  try {
    const email = input.data.correo;
    const outcomes = await loadOfficialLibrary(database, systemClock, { email, library });
    if (outcomes === null) throw new Error('No hay una cuenta con ese correo.');
    for (const [code, outcome] of outcomes) process.stdout.write(`${code}: ${MESSAGES[outcome]}\n`);
    if ([...outcomes.values()].includes('open_drafts')) process.exitCode = 1;
  } finally {
    await database.onModuleDestroy();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
