import {
  clauseKeySchema,
  contractKindSchema,
  MAX_CLAUSES,
  unknownVariables,
  type ContractKind,
} from '@arza/contracts';
import { z } from 'zod';

import type { Clock } from '../../../platform/clock/clock.js';
import type { DatabaseService } from '../../../platform/database/database.service.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { findLoginUser } from '../../iam/index.js';
import { isOfficialTemplate } from './contract-official.js';
import { recordContractChange, systemActor, type ContractActor } from './contract-support.js';

// Carga de los formatos oficiales de contratos (B52, etapa 4): `pnpm contratos:cargar-oficiales`.
// Lee las cláusulas aprobadas de un archivo del kit de carga, que no está en el repositorio, y deja
// cada plantilla con el texto oficial. Lo que ya se cargó no se toca, así que se puede repetir. Las
// cláusulas quedan sin validación jurídica: la registra la Dirección desde la biblioteca.

const OFFICIAL_TEMPLATES: Readonly<
  Record<string, { readonly name: string; readonly kind: ContractKind }>
> = {
  'CT-COM-001': {
    name: 'Contrato marco de prestación de servicios de ingeniería de software',
    kind: 'contract',
  },
  'CT-COM-002': { name: 'Contrato de arrendamiento SaaS y soporte en la nube', kind: 'contract' },
  'CT-COM-003': { name: 'Acuerdo de confidencialidad', kind: 'nda' },
  'OS-COM-001': { name: 'Orden de servicio y anexo técnico', kind: 'service_order' },
  'CT-FIN-001': {
    name: 'Contrato de prestación de servicios de contaduría pública',
    kind: 'provider',
  },
  'CT-GTH-002': {
    name: 'Contrato de prestación de servicios de desarrolladores y consultores',
    kind: 'provider',
  },
  'CT-DG-001': { name: 'Contrato de transmisión de datos personales', kind: 'data_transfer' },
};

const clauseSchema = z.strictObject({
  key: clauseKeySchema,
  title: z.string().trim().min(3).max(120),
  numbered: z.literal(true),
  body: z
    .string()
    .trim()
    .min(10)
    .max(10000)
    .refine((body) => unknownVariables(body).length === 0, 'Usa una variable que no existe'),
});

export const officialLibrarySchema = z
  .record(z.string(), z.array(clauseSchema).min(1).max(MAX_CLAUSES))
  .refine(
    (library) =>
      Object.entries(library).every(
        ([code, clauses]) =>
          Object.hasOwn(OFFICIAL_TEMPLATES, code) &&
          clauses.every(({ key }) => isOfficialTemplate(code, [key])),
      ),
    'El archivo trae un formato que la plataforma no conoce',
  );

type OfficialLibrary = z.infer<typeof officialLibrarySchema>;
type OfficialClauses = OfficialLibrary[string];

export type LoadOutcome = 'loaded' | 'already' | 'open_drafts';

async function loadClauses(tx: TenantTransaction, actor: ContractActor, clauses: OfficialClauses) {
  const keys = clauses.map(({ key }) => key);
  const rows = await tx.ctrClause.findMany({ where: { key: { in: keys } }, select: { key: true } });
  const existing = new Set(rows.map(({ key }) => key));
  await tx.ctrClause.createMany({
    data: clauses
      .filter(({ key }) => !existing.has(key))
      .map((clause) => ({
        ...clause,
        tenantId: actor.tenantId,
        clauseVersion: 1,
        legalValidated: false,
        approvedAt: actor.at,
      })),
  });
}

async function replaceClauses(
  tx: TenantTransaction,
  { tenantId, at }: ContractActor,
  templateId: string,
  clauses: OfficialClauses,
): Promise<void> {
  await tx.ctrTemplateClause.updateMany({
    where: { templateId, deletedAt: null },
    data: { deletedAt: at },
  });
  await tx.ctrTemplateClause.createMany({
    data: clauses.map(({ key }, index) => ({
      tenantId,
      templateId,
      position: index + 1,
      clauseKey: key,
      required: true,
    })),
  });
}

/** La plantilla con su nombre oficial y sus cláusulas, todas obligatorias. */
async function loadTemplate(
  tx: TenantTransaction,
  actor: ContractActor,
  code: string,
  clauses: OfficialClauses,
): Promise<LoadOutcome> {
  const { tenantId } = actor;
  const official = OFFICIAL_TEMPLATES[code];
  if (official === undefined) throw new Error(`El formato ${code} no existe.`);
  const before = await tx.ctrTemplate.findFirst({
    where: { code },
    include: { clauses: { where: { deletedAt: null } } },
  });
  const current = before?.clauses.map(({ clauseKey }) => clauseKey) ?? [];
  if (isOfficialTemplate(code, current)) return 'already';
  const open = { templateId: before?.id ?? tenantId, status: { in: ['draft', 'in_review'] } };
  if ((await tx.ctrContract.count({ where: { ...open, deletedAt: null } })) > 0) {
    return 'open_drafts';
  }
  await loadClauses(tx, actor, clauses);
  const data = { ...official, isActive: true };
  const template =
    before === null
      ? await tx.ctrTemplate.create({ data: { ...data, tenantId, code, formatVersion: '01' } })
      : await tx.ctrTemplate.update({ where: { id: before.id }, data });
  await replaceClauses(tx, actor, template.id, clauses);
  await recordContractChange(tx, actor, {
    action: 'contract.template.load_official',
    event: 'contract.template.loaded',
    entityType: 'ctr_template',
    entityId: template.id,
    changes: { code, clauses: clauses.length, kind: contractKindSchema.parse(template.kind) },
  });
  return 'loaded';
}

/** Carga los formatos en la empresa de esa cuenta; null si la cuenta no existe. */
export async function loadOfficialLibrary(
  database: Pick<DatabaseService, 'withTenant' | 'withoutTenant'>,
  clock: Clock,
  input: { readonly email: string; readonly library: OfficialLibrary },
): Promise<ReadonlyMap<string, LoadOutcome> | null> {
  const account = await findLoginUser(database, input.email);
  if (account === null) return null;
  const { tenantId } = account;
  const outcomes = new Map<string, LoadOutcome>();
  for (const [code, clauses] of Object.entries(input.library)) {
    const actor = systemActor(tenantId, clock.now());
    const outcome = await database.withTenant({ tenantId, userId: null }, (tx) =>
      loadTemplate(tx, actor, code, clauses),
    );
    outcomes.set(code, outcome);
  }
  return outcomes;
}
