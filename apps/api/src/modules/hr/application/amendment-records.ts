import type {
  ContractAmendment,
  ContractAmendmentTerms,
  DocumentDraftStatus,
} from '@arza/contracts';
import {
  AMENDMENT_FORMATS,
  contractAmendmentKindSchema,
  contractSignerSchema,
  contractAmendmentStatusSchema,
  workModeSchema,
} from '@arza/contracts';

import type { HrContractAmendment } from '../../../generated/prisma/client.js';
import { hasUnconditionalPermission } from '../../../platform/access/ability.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import {
  employmentSignatureSnapshot,
  type EmploymentSignatureSnapshot,
} from '../../contract/index.js';
import { catalogLabels, positionsById, toCalendarDate } from '../../core/index.js';
import { notFound, scope, type Viewer } from './contract-access.js';
import { SALARY_BANDS } from './employee-records.js';

// Prórrogas y otrosíes del contrato laboral (B51, E4.2): quién los ve y cómo se muestran. Talento
// Humano y quien firma por la empresa ven todo; el colaborador, solo los suyos ya firmados, con su
// PDF y sin el certificado de evidencias (decisión 30).

/** Lo que el colaborador ve de sus propias modificaciones: ya firmadas. */
export const OWN_AMENDMENTS: readonly string[] = ['signed', 'applied'];

export const AMENDMENT_SEQUENCE = 'hr.contract_amendment';
export const AMENDMENTS = { name: 'Otrosíes laborales', prefix: 'OTR', padding: 4 } as const;

/** Talento Humano o la persona de la Dirección que firma esta modificación por la empresa. */
export function managesAmendment(
  viewer: Viewer,
  row: Pick<HrContractAmendment, 'companySignerId'>,
): boolean {
  return (
    hasUnconditionalPermission(viewer.ability, 'hr.file.read') ||
    (hasUnconditionalPermission(viewer.ability, 'hr.salary.read') &&
      row.companySignerId === viewer.principal.userId)
  );
}

/** El colaborador que puede consultar quien pregunta, o 404. */
export async function visibleEmployee(
  tx: TenantTransaction,
  viewer: Viewer,
  employeeId: string,
): Promise<{ readonly id: string; readonly userId: string | null }> {
  const employee = await tx.hrEmployee.findFirst({
    where: { ...scope(viewer), id: employeeId },
    select: { id: true, userId: true },
  });
  if (employee === null) throw notFound();
  return employee;
}

/** La modificación, si quien consulta puede verla: la gestiona o es suya y ya está firmada. */
export async function visibleAmendment(
  tx: TenantTransaction,
  viewer: Viewer,
  target: { readonly employeeId: string; readonly id: string },
): Promise<HrContractAmendment> {
  const employee = await visibleEmployee(tx, viewer, target.employeeId);
  const row = await tx.hrContractAmendment.findFirst({
    where: { id: target.id, employeeId: employee.id, deletedAt: null },
  });
  if (row === null) throw notFound();
  const own = employee.userId === viewer.principal.userId && OWN_AMENDMENTS.includes(row.status);
  if (!own && !managesAmendment(viewer, row)) throw notFound();
  return row;
}

export async function amendmentSignature(
  tx: TenantTransaction,
  row: Pick<HrContractAmendment, 'id' | 'envelopeId'>,
): Promise<EmploymentSignatureSnapshot | null> {
  if (row.envelopeId === null) return null;
  return employmentSignatureSnapshot(tx, { amendmentId: row.id, envelopeId: row.envelopeId });
}

interface ViewContext {
  readonly viewer: Viewer;
  readonly positions: ReadonlyMap<string, { readonly id: string; readonly name: string }>;
  readonly bands: ReadonlyMap<string, string>;
  readonly seesSalary: boolean;
}

function dateOrNull(value: Date | null): string | null {
  return value === null ? null : toCalendarDate(value);
}

function terms(
  context: ViewContext,
  values: {
    readonly endsOn: Date | null;
    readonly positionId: string | null;
    readonly band: string | null;
    readonly salary: { toFixed(digits: number): string } | null;
    readonly workMode: string | null;
  },
): ContractAmendmentTerms {
  const position = values.positionId === null ? null : context.positions.get(values.positionId);
  return {
    ends_on: dateOrNull(values.endsOn),
    position: position === undefined || position === null ? null : { ...position },
    salary_band_label:
      values.band === null ? null : (context.bands.get(values.band) ?? values.band),
    salary: context.seesSalary && values.salary !== null ? values.salary.toFixed(2) : null,
    work_mode: values.workMode === null ? null : workModeSchema.parse(values.workMode),
  };
}

function newTerms(context: ViewContext, row: HrContractAmendment): ContractAmendmentTerms {
  return terms(context, {
    endsOn: row.newEndsOn,
    positionId: row.newPositionId,
    band: row.newSalaryBand,
    salary: row.newSalary,
    workMode: row.newWorkMode,
  });
}

function previousTerms(context: ViewContext, row: HrContractAmendment): ContractAmendmentTerms {
  return terms(context, {
    endsOn: row.previousEndsOn,
    positionId: row.previousPositionId,
    band: row.previousSalaryBand,
    salary: row.previousSalary,
    workMode: row.previousWorkMode,
  });
}

function myTurn(viewer: Viewer, signature: EmploymentSignatureSnapshot | null): boolean {
  return (
    signature?.status === 'sent' &&
    signature.signers.some(
      (signer) => signer.userId === viewer.principal.userId && signer.status === 'pending',
    )
  );
}

/** Con qué formato se genera el PDF que se está revisando; solo mientras se prepara. */
function preparationOf(
  row: HrContractAmendment,
  draft: DocumentDraftStatus | null,
): ContractAmendment['preparation'] {
  if (draft === null) return null;
  const format = row.kind === 'work_mode' ? 'telework' : 'position';
  return { format_code: AMENDMENT_FORMATS[format], document: draft };
}

export function amendmentView(
  context: ViewContext,
  row: HrContractAmendment,
  signature: EmploymentSignatureSnapshot | null,
  draft: DocumentDraftStatus | null,
): ContractAmendment {
  const manages = managesAmendment(context.viewer, row);
  return {
    id: row.id,
    code: row.code,
    envelope_code: row.envelopeCode,
    kind: contractAmendmentKindSchema.parse(row.kind),
    effective_on: dateOrNull(row.effectiveOn),
    new_terms: newTerms(context, row),
    previous_terms: row.appliedAt === null ? null : previousTerms(context, row),
    status: contractAmendmentStatusSchema.parse(row.status),
    signers:
      signature?.signers.map(({ name, role, status }) =>
        contractSignerSchema.parse({ name, role, status }),
      ) ?? [],
    sign_by: toCalendarDate(row.signBy),
    signed_on: dateOrNull(row.signedOn),
    applied_at: row.appliedAt?.toISOString() ?? null,
    closed_reason: row.closedReason ?? signature?.closedReason ?? null,
    my_turn: myTurn(context.viewer, signature),
    preparation: preparationOf(row, draft),
    document_available:
      draft === null
        ? manages || OWN_AMENDMENTS.includes(row.status)
        : manages && draft === 'ready',
    evidence_available: manages && (signature?.evidenceFileId ?? null) !== null,
    version: row.version,
  };
}

/** Nombres de cargos y bandas para mostrar una lista de modificaciones. */
export async function viewContext(
  tx: TenantTransaction,
  viewer: Viewer,
  rows: readonly HrContractAmendment[],
): Promise<ViewContext> {
  const ids = rows.flatMap((row) =>
    [row.newPositionId, row.previousPositionId].filter((id): id is string => id !== null),
  );
  const [positions, bands] = await Promise.all([
    positionsById(tx, [...new Set(ids)]),
    catalogLabels(tx, SALARY_BANDS),
  ]);
  return {
    viewer,
    positions: new Map([...positions].map(([id, { name }]) => [id, { id, name }])),
    bands,
    seesSalary: hasUnconditionalPermission(viewer.ability, 'hr.salary.read'),
  };
}
