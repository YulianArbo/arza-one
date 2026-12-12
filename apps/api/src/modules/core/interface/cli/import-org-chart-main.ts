import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { emailSchema } from '@arza/contracts';
import { z } from 'zod';

import { systemClock } from '../../../../platform/clock/clock.js';
import { DatabaseService } from '../../../../platform/database/database.service.js';
import { activeRoleCodes, findLoginUser } from '../../../iam/index.js';
import { importOrgChart, type OrgChartImportReport } from '../../application/org-chart-import.js';
import { readPptxOrgChart } from '../../infrastructure/pptx-org-chart.js';

// `pnpm core:importar-organigrama`: carga del organigrama DC-SGC-001 desde su PowerPoint (B49, E4).
// Sin --aplicar solo revisa. Con --aplicar crea los procesos, áreas y cargos que falten y las vistas
// del diagrama; nunca borra ni cambia lo que existe, y se puede repetir sin duplicar.

const USAGE = [
  'Uso: pnpm core:importar-organigrama --correo <correo> --archivo <organigrama.pptx> [--aplicar]',
  '  --correo: la persona que hace la carga (debe tener el rol ADMIN_PLATAFORMA o DIRECCION)',
  '  --archivo: el DC-SGC-001 en PowerPoint (.pptx)',
  '  --aplicar: carga de verdad; sin esta opción solo revisa',
].join('\n');

const ROLES = ['ADMIN_PLATAFORMA', 'DIRECCION'];

const envSchema = z.object({ DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }) });

const argsSchema = z.object({
  correo: emailSchema,
  archivo: z.string().min(1),
  aplicar: z.boolean().default(false),
});

type Args = z.output<typeof argsSchema>;

function parseInput(): Args {
  const { values } = parseArgs({
    options: {
      correo: { type: 'string' },
      archivo: { type: 'string' },
      aplicar: { type: 'boolean' },
    },
  });
  const parsed = argsSchema.safeParse(values);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Revise: ${fields}.\n${USAGE}`);
  }
  return parsed.data;
}

function lines(report: OrgChartImportReport): string[] {
  const list = (items: readonly string[]) => items.map((item) => `  ${item}`);
  return [
    report.applied ? 'Organigrama cargado.' : 'Revisión del organigrama (no se cambió nada):',
    `Procesos y áreas por crear: ${String(report.unitsToCreate.length)}`,
    ...list(report.unitsToCreate),
    `Cargos que ya existen: ${String(report.positionsFound)}`,
    `Cargos por crear: ${String(report.positionsToCreate.length)}`,
    ...list(report.positionsToCreate),
    `Vistas por crear: ${report.viewsToCreate.join(', ') || 'ninguna'}`,
    `Vistas que ya existen y no se tocan: ${report.viewsKept.join(', ') || 'ninguna'}`,
  ];
}

async function main(): Promise<void> {
  const args = parseInput();
  const env = envSchema.parse(process.env);
  const database = new DatabaseService(env.DATABASE_URL);
  try {
    const person = await findLoginUser(database, args.correo);
    if (person === null) throw new Error('No hay una cuenta con ese correo.');
    const roles = await database.withTenant(person, (tx) =>
      activeRoleCodes(tx, person.userId, systemClock.now()),
    );
    if (!roles.some((role) => ROLES.includes(role))) {
      throw new Error('La persona debe tener el rol ADMIN_PLATAFORMA o DIRECCION.');
    }
    const path = resolve(process.env['INIT_CWD'] ?? process.cwd(), args.archivo);
    const views = readPptxOrgChart(await readFile(path));
    if (views.length === 0) throw new Error('El archivo no tiene diapositivas.');
    const report = await importOrgChart(
      { database, clock: systemClock },
      { ...person, views, apply: args.aplicar },
    );
    process.stdout.write(`${lines(report).join('\n')}\n`);
  } finally {
    await database.onModuleDestroy();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
