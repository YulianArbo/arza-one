import type { HrDisciplinaryCase, Prisma } from '../../../generated/prisma/client.js';
import type { Principal } from '../../../platform/access/principal.js';
import type { FieldCipher } from '../../../platform/crypto/field-cipher.js';
import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { versionConflict } from '../../../platform/http/if-match.js';
import { bogotaToday, businessDeadline, fromCalendarDate, laborRulesOn } from '../../core/index.js';
import { isAttachableFile, type FileStorage } from '../../doc/index.js';
import { auditHr, hrConflict, hrInvalid, type HrActor } from './hr-support.js';
import { disciplinaryContext } from './disciplinary-views.js';

// Piezas comunes de los pasos del proceso disciplinario (B51, E6.1): el término de defensa, las
// pruebas y el guardado de cada paso con su versión y su auditoría.

export interface StepContext {
  readonly tx: TenantTransaction;
  readonly principal: Principal;
  readonly actor: HrActor;
  readonly cipher: FieldCipher;
  /** Donde queda la citación o la decisión para que el worker la convierta a PDF. */
  readonly storage: Pick<FileStorage, 'put'>;
  readonly row: HrDisciplinaryCase;
}

export function assertStatus(row: HrDisciplinaryCase, status: string, message: string): void {
  if (row.status !== status) throw hrConflict(message);
}

/** dd/mm/aaaa, como se muestran las fechas en Colombia. */
export function shown(date: string): string {
  const [year = '', month = '', day = ''] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function today(ctx: StepContext): string {
  return bogotaToday(ctx.actor.at);
}

/** Cifra un texto atado a su caso y su campo; null se guarda como null. */
export function sealed(ctx: StepContext, field: string, value: string | null): string | null {
  return value === null
    ? null
    : ctx.cipher.encrypt(value, disciplinaryContext(ctx.actor.tenantId, ctx.row.id, field));
}

/**
 * Primer día posible de la diligencia: el término de defensa son N días hábiles completos después
 * de la notificación, nunca menos de cinco (art. 115 del CST; decisión 45), y la diligencia va el
 * día hábil siguiente.
 */
export async function earliestHearing(
  tx: TenantTransaction,
  notifiedOn: string,
): Promise<{ readonly days: number; readonly date: string }> {
  const rules = await laborRulesOn(tx, notifiedOn);
  const days = rules.disciplinary_notice_days;
  return { days, date: await businessDeadline(tx, notifiedOn, days + 1) };
}

/** Guarda el paso si el caso sigue en el estado y la versión que se leyeron. */
export async function store(
  ctx: StepContext,
  from: string,
  data: Prisma.HrDisciplinaryCaseUpdateManyMutationInput,
  audit: { readonly action: string; readonly changes: Prisma.InputJsonObject },
): Promise<void> {
  const updated = await ctx.tx.hrDisciplinaryCase.updateMany({
    where: { id: ctx.row.id, version: ctx.row.version, status: from },
    data,
  });
  if (updated.count !== 1) throw versionConflict();
  await auditHr(ctx.tx, ctx.actor, {
    action: audit.action,
    entityType: 'hr_disciplinary_case',
    entityId: ctx.row.id,
    changes: audit.changes,
  });
}

/** Un archivo que la persona subió y pasó el antivirus. */
export async function assertOwnFile(ctx: StepContext, fileId: string | null): Promise<void> {
  if (fileId === null || (await isAttachableFile(ctx.tx, ctx.principal, fileId))) return;
  throw hrInvalid('El documento adjunto no está disponible.');
}

/** Agrega pruebas al caso; cada una es un archivo que la persona subió y pasó el antivirus. */
export async function addEvidence(
  ctx: StepContext,
  fileIds: readonly string[],
  party: 'company' | 'employee',
): Promise<void> {
  for (const fileId of fileIds) {
    if (!(await isAttachableFile(ctx.tx, ctx.principal, fileId))) {
      throw hrInvalid('Una de las pruebas no está disponible: súbala de nuevo.');
    }
    const repeated = await ctx.tx.hrDisciplinaryEvidence.count({
      where: { caseId: ctx.row.id, fileId },
    });
    if (repeated > 0) throw hrConflict('Esa prueba ya está en el proceso.');
    await ctx.tx.hrDisciplinaryEvidence.create({
      data: {
        tenantId: ctx.actor.tenantId,
        caseId: ctx.row.id,
        fileId,
        party,
        addedOn: fromCalendarDate(today(ctx)),
      },
    });
  }
}
