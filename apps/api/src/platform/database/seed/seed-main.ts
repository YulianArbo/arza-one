import { z } from 'zod';

// Las semillas de cada empresa están en tenant-seed.ts (también las usa el alta de una empresa,
// B48); este punto de entrada las reúne con la de la plataforma y los datos ficticios.
import { seedRetentionDemo } from '../../../modules/doc/index.js';
import { seedInnovationDemo } from '../../../modules/inn/index.js';
import { seedSiteDemo } from '../../../modules/web/index.js';
import { seedPartyDemo } from '../../../modules/party/index.js';
import { seedPrivacyDemo } from '../../../modules/privacy/index.js';
import { seedLegalDemo } from '../../../modules/qms/index.js';
import { seedWorkflowDemo } from '../../../modules/wf/index.js';
import { systemClock } from '../../clock/clock.js';
import { DatabaseService } from '../database.service.js';
import { DEMO_TENANTS } from './seed-data.js';
import { seedDemo, seedPlatform } from './seed.js';
import { seedTenantBasics, tenantsToSeed } from './tenant-seed.js';

// Punto de entrada de `pnpm db:seed` y `pnpm db:seed:demo`. Solo necesita DATABASE_URL.
const seedEnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  APP_ENV: z.enum(['local', 'staging', 'production']),
});

/** Datos ficticios de las empresas de demostración. */
async function seedDemoData(database: DatabaseService): Promise<void> {
  const demoIds = DEMO_TENANTS.map((tenant) => tenant.id);
  // Los terceros ficticios llegan con su autorización: primero se publican los textos.
  await seedPrivacyDemo(database, demoIds, systemClock);
  await seedPartyDemo(database, demoIds, systemClock);
  await seedWorkflowDemo(database, demoIds, systemClock);
  await seedRetentionDemo(database, demoIds, systemClock);
  await seedInnovationDemo(database, demoIds, systemClock);
  await seedSiteDemo(database, demoIds, systemClock);
  await seedLegalDemo(database, demoIds, systemClock);
}

/** Cuántas empresas se cargan a la vez, sin ocupar todas las conexiones. */
const AT_ONCE = 3;

/** La operadora va sola y primero: deja al día el catálogo común. Devuelve cuántas cargó. */
async function seedEveryTenant(database: DatabaseService): Promise<number> {
  const tenantIds = await tenantsToSeed(database);
  await seedTenantBasics(database, tenantIds.slice(0, 1), systemClock);
  const others = tenantIds.slice(1);
  for (let start = 0; start < others.length; start += AT_ONCE) {
    const group = others.slice(start, start + AT_ONCE);
    await Promise.all(group.map((id) => seedTenantBasics(database, [id], systemClock)));
  }
  return tenantIds.length;
}

async function main(): Promise<void> {
  const env = seedEnvSchema.parse(process.env);
  const withDemo = process.argv.includes('--demo');
  if (withDemo && env.APP_ENV === 'production') {
    throw new Error('Los datos ficticios no se cargan en producción.');
  }
  const database = new DatabaseService(env.DATABASE_URL);
  try {
    await seedPlatform(database);
    if (withDemo) {
      await seedDemo(database);
    }
    const seeded = await seedEveryTenant(database);
    if (withDemo) await seedDemoData(database);
    const done = withDemo ? 'Semilla y datos ficticios listos' : 'Semilla lista';
    process.stdout.write(`${done}. Empresas: ${String(seeded)}.\n`);
  } finally {
    await database.onModuleDestroy();
  }
}

await main();
