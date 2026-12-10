import type { DecideDisciplinary, RecordHearing, SubmitDisciplinaryDefense } from '@arza/contracts';

import { businessDeadline, fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { hrConflict, hrInvalid } from './hr-support.js';
import {
  addEvidence,
  assertOwnFile,
  assertStatus,
  earliestHearing,
  sealed,
  shown,
  store,
  today,
  type StepContext,
} from './disciplinary-step-support.js';
import { stageDocument } from './disciplinary-staging.js';

// Defensa y decisión del proceso disciplinario (B51, E6.1, decisiones 49 a 52). El colaborador
// puede enviar sus descargos por escrito hasta el día de la diligencia. La diligencia se registra
// desde su fecha y solo si el término de defensa se cumplió desde la notificación. La decisión
// motivada solo da por probadas faltas imputadas y solo impone una sanción que el reglamento prevé
// para ellas; la suspensión no pasa de 8 días la primera vez ni de dos meses si reincide (art. 112).

const SANCTIONS = new Set(['warning', 'suspension', 'dismissal']);
const FIRST_SUSPENSION_MAX = 8;
/** Días hábiles para impugnar la decisión (decisión 55). */
const APPEAL_DAYS = 5;

function hearingOf(ctx: StepContext): string {
  if (ctx.row.hearingOn === null) throw hrConflict('El caso no tiene diligencia citada.');
  return toCalendarDate(ctx.row.hearingOn);
}

/** Descargos escritos del colaborador desde «Mi espacio», con sus pruebas (decisión 49). */
export async function submitDefense(
  ctx: StepContext,
  input: SubmitDisciplinaryDefense,
): Promise<void> {
  assertStatus(ctx.row, 'cited', 'El caso no está esperando descargos.');
  if (ctx.row.notifiedOn === null) throw hrConflict('Primero confirme que recibió la citación.');
  if (today(ctx) > hearingOf(ctx)) {
    throw hrConflict('El término para enviar descargos escritos ya terminó.');
  }
  if (ctx.row.writtenDefenseEncrypted !== null) throw hrConflict('Ya envió sus descargos.');
  await addEvidence(ctx, input.evidence_file_ids, 'employee');
  await store(
    ctx,
    'cited',
    {
      writtenDefenseEncrypted: sealed(ctx, 'written_defense', input.defense),
      defenseSubmittedOn: fromCalendarDate(today(ctx)),
    },
    { action: 'hr.disciplinary.defense', changes: { evidence: input.evidence_file_ids.length } },
  );
}

/** La diligencia solo se registra si el término de defensa se cumplió desde la notificación. */
async function assertDefenseTerm(ctx: StepContext): Promise<void> {
  const hearingOn = hearingOf(ctx);
  if (ctx.row.notifiedOn === null) {
    throw hrConflict('El colaborador aún no ha recibido la citación.');
  }
  if (hearingOn > today(ctx)) throw hrInvalid('Los descargos se registran desde el día citado.');
  const notifiedOn = toCalendarDate(ctx.row.notifiedOn);
  const earliest = await earliestHearing(ctx.tx, notifiedOn);
  if (hearingOn >= earliest.date) return;
  throw hrConflict(
    `La citación se notificó el ${shown(notifiedOn)}: el colaborador no tuvo ${String(earliest.days)} días hábiles completos para su defensa. Cite de nuevo con una fecha desde el ${shown(earliest.date)}.`,
  );
}

/** La diligencia: descargos verbales con acta, escritos o inasistencia (decisiones 49 y 50). */
export async function recordHearing(ctx: StepContext, input: RecordHearing): Promise<void> {
  assertStatus(ctx.row, 'cited', 'Primero se cita a descargos.');
  await assertDefenseTerm(ctx);
  if (input.mode === 'written' && ctx.row.writtenDefenseEncrypted === null) {
    throw hrInvalid('El colaborador no envió descargos escritos.');
  }
  await assertOwnFile(ctx, input.hearing_record_file_id);
  await addEvidence(ctx, input.evidence_file_ids, 'employee');
  await store(
    ctx,
    'cited',
    {
      status: 'heard',
      hearingMode: input.mode,
      statementEncrypted: sealed(ctx, 'statement', input.statement),
      hearingRecordFileId: input.hearing_record_file_id,
      unionRepresentativesEncrypted: sealed(ctx, 'union', input.union_representatives),
      adjustmentsEncrypted: sealed(ctx, 'adjustments', input.adjustments),
    },
    {
      action: 'hr.disciplinary.hearing',
      changes: {
        status: { from: 'cited', to: 'heard' },
        mode: input.mode,
        union_present: input.union_representatives !== null,
        adjustments: input.adjustments !== null,
      },
    },
  );
}

/** Las faltas probadas son imputadas en el caso; la sanción, una que el reglamento prevé. */
async function assertSanction(ctx: StepContext, input: DecideDisciplinary): Promise<void> {
  const imputed = await ctx.tx.hrDisciplinaryCaseFault.findMany({
    where: { caseId: ctx.row.id, faultId: { in: input.proven_fault_ids }, deletedAt: null },
    include: { fault: { select: { sanctions: true } } },
  });
  if (imputed.length !== input.proven_fault_ids.length) {
    throw hrInvalid('Solo se pueden dar por probadas las faltas imputadas en la citación.');
  }
  if (!SANCTIONS.has(input.decision)) return;
  const allowed = new Set(imputed.flatMap((row) => row.fault.sanctions));
  if (!allowed.has(input.decision)) {
    throw hrInvalid('El reglamento no prevé esa sanción para las faltas probadas (art. 114).');
  }
}

/** Art. 112 del CST: 8 días la primera vez; hasta dos meses con una sanción anterior. */
async function assertSuspension(ctx: StepContext, input: DecideDisciplinary): Promise<void> {
  if (input.suspension_days === null || input.suspension_starts_on === null) return;
  // La sanción no se aplica mientras corre el término para impugnar (decisión 55).
  const firm = await businessDeadline(ctx.tx, today(ctx), APPEAL_DAYS + 1);
  if (input.suspension_starts_on < firm) {
    throw hrInvalid(
      `La suspensión empieza después del término para impugnar: desde el ${shown(firm)}.`,
    );
  }
  if (input.suspension_days <= FIRST_SUSPENSION_MAX) return;
  const previous = await ctx.tx.hrDisciplinaryCase.count({
    where: {
      employeeId: ctx.row.employeeId,
      id: { not: ctx.row.id },
      status: 'decided',
      decision: { in: [...SANCTIONS] },
      deletedAt: null,
    },
  });
  if (previous > 0) return;
  throw hrInvalid(
    'Es la primera sanción del colaborador: la suspensión no puede pasar de 8 días (art. 112 del CST).',
  );
}

/** Decisión motivada; cierra el caso y el worker genera su PDF. */
export async function decideCase(ctx: StepContext, input: DecideDisciplinary): Promise<void> {
  assertStatus(ctx.row, 'heard', 'La decisión exige la diligencia de descargos registrada.');
  await assertSanction(ctx, input);
  await assertSuspension(ctx, input);
  await ctx.tx.hrDisciplinaryCaseFault.updateMany({
    where: { caseId: ctx.row.id, faultId: { in: input.proven_fault_ids }, deletedAt: null },
    data: { proven: true },
  });
  await store(
    ctx,
    'heard',
    {
      status: 'decided',
      decision: input.decision,
      suspensionDays: input.suspension_days,
      suspensionStartsOn:
        input.suspension_starts_on === null ? null : fromCalendarDate(input.suspension_starts_on),
      reasoningEncrypted: sealed(ctx, 'reasoning', input.reasoning),
      decidedOn: fromCalendarDate(today(ctx)),
      decisionPdfStatus: 'pending',
      decisionFileId: null,
    },
    {
      action: 'hr.disciplinary.decide',
      changes: {
        status: { from: 'heard', to: 'decided' },
        decision: input.decision,
        proven: input.proven_fault_ids.length,
      },
    },
  );
  await stageDocument(ctx.tx, ctx, ctx.row.id, 'decision');
}
