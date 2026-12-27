import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import { recordAuditEvent } from '../../../platform/audit/audit-recorder.js';
import { fromCalendarDate } from '../../core/index.js';
import { PARAMETER_SEED } from '../domain/parameter-seed.js';

// Semilla de los parámetros tributarios (B23). Crea solo los impuestos que la empresa no tiene, así
// que se puede repetir sin deshacer lo que el Contador cambió. Las tarifas son las del Estatuto
// Tributario a la fecha y quedan marcadas para que el Contador las valide (ficha 17.6). Los demás
// valores (B52, etapa 5) entran por autorizar y no rigen hasta que Finanzas los aprueba.

const VALID_FROM = '2026-01-01';

const TAX_PARAMETER_SEED = [
  {
    key: 'IVA_GENERAL',
    label: 'IVA general',
    rate: '19.00',
    legalBasis: 'Estatuto Tributario, art. 468. Por validar por el Contador.',
  },
  {
    key: 'IVA_EXENTO',
    label: 'Sin IVA (exento o excluido)',
    rate: '0.00',
    legalBasis: 'Estatuto Tributario, arts. 476 y 477. Por validar por el Contador.',
  },
] as const;

/** Las filas que le faltan a la empresa: el IVA autorizado y lo demás por autorizar. */
function missingRows(tenantId: string, known: ReadonlySet<string>) {
  const vat = TAX_PARAMETER_SEED.map((seed) => ({
    tenantId,
    key: seed.key,
    label: seed.label,
    rate: seed.rate,
    legalBasis: seed.legalBasis,
    validFrom: fromCalendarDate(VALID_FROM),
  }));
  const proposed = PARAMETER_SEED.flatMap((seed) =>
    seed.values.map((value) => ({
      tenantId,
      key: seed.key,
      label: seed.label,
      groupKey: seed.group,
      unit: seed.unit,
      annual: seed.annual ?? false,
      rate: value.rate,
      legalBasis: value.basis,
      validFrom: fromCalendarDate(value.from),
      tentative: value.tentative ?? false,
      status: 'proposed',
    })),
  );
  return [...vat, ...proposed].filter((row) => !known.has(row.key));
}

export async function seedTaxParameters(
  database: Pick<DatabaseService, 'withTenant'>,
  tenantIds: readonly string[],
  clock: Clock,
): Promise<void> {
  for (const tenantId of tenantIds) {
    await database.withTenant({ tenantId, userId: null }, async (tx) => {
      const known = new Set(
        (await tx.finTaxParameter.findMany({ select: { key: true } })).map((row) => row.key),
      );
      const missing = missingRows(tenantId, known);
      if (missing.length === 0) return;
      await tx.finTaxParameter.createMany({ data: missing });
      await recordAuditEvent(tx, {
        tenantId,
        occurredAt: clock.now(),
        actor: { kind: 'system' },
        action: 'finance.tax_parameter.seed',
        entityType: 'fin_seed',
        entityId: null,
        result: 'success',
        changes: { keys: [...new Set(missing.map((row) => row.key))] },
        meta: null,
      });
    });
  }
}
