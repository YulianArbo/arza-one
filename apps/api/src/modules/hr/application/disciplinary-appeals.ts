import type { AppealDisciplinary, ResolveAppeal } from '@arza/contracts';

import type { Prisma } from '../../../generated/prisma/client.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import { businessDeadline, fromCalendarDate } from '../../core/index.js';
import { activeUsersWithRoles } from '../../iam/index.js';
import { hrConflict, hrInvalid } from './hr-support.js';
import {
  addEvidence,
  assertStatus,
  sealed,
  shown,
  store,
  today,
  type StepContext,
} from './disciplinary-step-support.js';
import {
  SANCTION_WEIGHT,
  appealDeadline,
  assertSuspensionLength,
} from './disciplinary-sanctions.js';
import { stageDocument } from './disciplinary-staging.js';

// Impugnación de la decisión disciplinaria (B51, E6.2, decisión 55). El colaborador impugna desde
// «Mi espacio» dentro de los cinco días hábiles siguientes a la decisión, con sus razones y sus
// pruebas; mientras se resuelve, la sanción no se aplica, salvo el despido, que produce efectos
// desde su notificación (decisión del representante legal del 13/12/2026). La Dirección la resuelve con una
// respuesta motivada, y nunca la persona que decidió el caso. La respuesta confirma la decisión, la
// cambia por una sanción más leve o la revoca: nunca agrava la sanción impugnada, porque nadie
// puede salir peor por defenderse. Si la sanción que queda es una suspensión, empieza otra vez
// después de la respuesta.

/** El rol que resuelve las impugnaciones (decisión del propietario, 10/12/2026). */
const REVIEWER_ROLES = ['DIRECCION'];

/** El aviso a quien resuelve o al colaborador, sin el contenido del caso. */
async function announce(ctx: StepContext, news: string, recipients: string[]): Promise<void> {
  await addOutboxEvent(ctx.tx, {
    tenantId: ctx.actor.tenantId,
    actorId: ctx.actor.userId,
    occurredAt: ctx.actor.at,
    eventType: 'hr.disciplinary.updated',
    payload: { case_id: ctx.row.id, news, recipients },
  });
}

/** El colaborador impugna su decisión dentro del término, con sus razones y pruebas. */
export async function fileAppeal(ctx: StepContext, input: AppealDisciplinary): Promise<void> {
  assertStatus(ctx.row, 'decided', 'El caso todavía no tiene decisión.');
  if (ctx.row.appealStatus !== 'none') throw hrConflict('Ya impugnó esta decisión.');
  const deadline = await appealDeadline(ctx.tx, ctx.row);
  if (deadline === null) throw hrConflict('Esta decisión no impuso una sanción que impugnar.');
  if (today(ctx) > deadline) {
    throw hrConflict(`El término para impugnar terminó el ${shown(deadline)}.`);
  }
  await addEvidence(ctx, input.evidence_file_ids, 'employee');
  await store(
    ctx,
    'decided',
    {
      appealStatus: 'pending',
      appealEncrypted: sealed(ctx, 'appeal', input.reasons),
      appealedOn: fromCalendarDate(today(ctx)),
      appealedDecision: ctx.row.decision,
      appealedSuspensionDays: ctx.row.suspensionDays,
    },
    {
      action: 'hr.disciplinary.appeal',
      changes: {
        appeal: { from: 'none', to: 'pending' },
        evidence: input.evidence_file_ids.length,
      },
    },
  );
  const reviewers = await activeUsersWithRoles(ctx.tx, REVIEWER_ROLES, ctx.actor.at);
  await announce(
    ctx,
    'appealed',
    reviewers.filter((id) => id !== ctx.row.decidedBy),
  );
}

/** La sanción que queda: la misma, una más leve o ninguna (archivo). */
function resultingSanction(ctx: StepContext, input: ResolveAppeal): string {
  const appealed = ctx.row.appealedDecision ?? '';
  if (input.outcome === 'confirmed') return appealed;
  if (input.outcome === 'revoked') return 'archive';
  const lighter = input.decision ?? '';
  const sameSuspension = lighter === 'suspension' && appealed === 'suspension';
  const shorter =
    sameSuspension && (input.suspension_days ?? 0) < (ctx.row.appealedSuspensionDays ?? 0);
  if ((SANCTION_WEIGHT[lighter] ?? 9) < (SANCTION_WEIGHT[appealed] ?? 0) || shorter) return lighter;
  throw hrInvalid(
    'La respuesta a la impugnación solo puede imponer una sanción más leve que la impugnada.',
  );
}

/** Si queda una suspensión, empieza otra vez y después de la respuesta. */
async function suspensionOf(
  ctx: StepContext,
  input: ResolveAppeal,
  sanction: string,
): Promise<{ readonly days: number | null; readonly startsOn: Date | null }> {
  if (sanction !== 'suspension') return { days: null, startsOn: null };
  const days =
    input.outcome === 'confirmed' ? ctx.row.appealedSuspensionDays : input.suspension_days;
  if (days === null || input.suspension_starts_on === null) {
    throw hrInvalid('Indique desde cuándo se aplica la suspensión.');
  }
  const earliest = await businessDeadline(ctx.tx, today(ctx), 1);
  if (input.suspension_starts_on < earliest) {
    throw hrInvalid(
      `La suspensión empieza después de esta respuesta: desde el ${shown(earliest)}.`,
    );
  }
  await assertSuspensionLength(ctx, days);
  return { days, startsOn: fromCalendarDate(input.suspension_starts_on) };
}

/** Nunca la resuelve quien decidió el caso, aunque tenga el permiso. */
function assertImpartial(ctx: StepContext): void {
  if (ctx.row.decidedBy !== ctx.actor.userId) return;
  throw hrConflict('Usted tomó la decisión: la impugnación la debe resolver otra persona.');
}

function resolution(
  ctx: StepContext,
  input: ResolveAppeal,
  sanction: string,
  suspension: { readonly days: number | null; readonly startsOn: Date | null },
): Prisma.HrDisciplinaryCaseUpdateManyMutationInput {
  return {
    appealStatus: 'resolved',
    reviewOutcome: input.outcome,
    reviewReasoningEncrypted: sealed(ctx, 'review_reasoning', input.reasoning),
    reviewedOn: fromCalendarDate(today(ctx)),
    reviewedBy: ctx.actor.userId,
    decision: sanction,
    suspensionDays: suspension.days,
    suspensionStartsOn: suspension.startsOn,
    reviewPdfStatus: 'pending',
    reviewFileId: null,
  };
}

/** La respuesta motivada de la Dirección; el worker genera su PDF. */
export async function resolveAppeal(ctx: StepContext, input: ResolveAppeal): Promise<void> {
  if (ctx.row.appealStatus !== 'pending')
    throw hrConflict('El caso no tiene una impugnación pendiente.');
  assertImpartial(ctx);
  const sanction = resultingSanction(ctx, input);
  const suspension = await suspensionOf(ctx, input, sanction);
  if (sanction === 'archive') {
    await ctx.tx.hrDisciplinaryCaseFault.updateMany({
      where: { caseId: ctx.row.id, deletedAt: null },
      data: { proven: false },
    });
  }
  await store(ctx, 'decided', resolution(ctx, input, sanction, suspension), {
    action: 'hr.disciplinary.review',
    changes: {
      appeal: { from: 'pending', to: 'resolved' },
      outcome: input.outcome,
      decision: { from: ctx.row.appealedDecision, to: sanction },
    },
  });
  await stageDocument(ctx.tx, ctx, ctx.row.id, 'review');
  const employee = await ctx.tx.hrEmployee.findFirst({
    where: { id: ctx.row.employeeId },
    select: { userId: true },
  });
  const userId = employee?.userId ?? null;
  await announce(ctx, 'appeal_resolved', userId === null ? [] : [userId]);
}
