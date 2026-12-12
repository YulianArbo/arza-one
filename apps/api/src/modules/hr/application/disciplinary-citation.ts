import type { CiteDisciplinary, NotifyDisciplinary } from '@arza/contracts';

import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import { fromCalendarDate, toCalendarDate } from '../../core/index.js';
import { hrConflict, hrInvalid } from './hr-support.js';
import {
  addEvidence,
  assertOwnFile,
  earliestHearing,
  shown,
  store,
  today,
  type StepContext,
} from './disciplinary-step-support.js';
import { stageDocument } from './disciplinary-staging.js';

// Comunicación formal de apertura y citación a descargos (B51, E6.1, decisiones 45 a 48). Un solo
// documento con los hechos, las faltas del reglamento, todas las pruebas, las sanciones posibles,
// el término y los derechos del colaborador. El término corre desde la notificación: por la
// plataforma, cuando el colaborador confirma que la recibió, o impresa, con su recibido firmado.
// Citar de nuevo (otra fecha, otras faltas o pruebas nuevas) exige notificar de nuevo.

/** Las faltas imputadas: del catálogo, activas; citar de nuevo reemplaza la lista. */
async function imputeFaults(ctx: StepContext, faultIds: readonly string[]): Promise<void> {
  const found = await ctx.tx.hrDisciplinaryFault.count({
    where: { id: { in: [...faultIds] }, active: true, deletedAt: null },
  });
  if (found !== faultIds.length) {
    throw hrInvalid('Escoja faltas vigentes del reglamento interno.');
  }
  const caseId = ctx.row.id;
  await ctx.tx.hrDisciplinaryCaseFault.updateMany({
    where: { caseId, faultId: { notIn: [...faultIds] }, deletedAt: null },
    data: { deletedAt: ctx.actor.at },
  });
  for (const faultId of faultIds) {
    const restored = await ctx.tx.hrDisciplinaryCaseFault.updateMany({
      where: { caseId, faultId },
      data: { deletedAt: null, proven: false },
    });
    if (restored.count === 0) {
      await ctx.tx.hrDisciplinaryCaseFault.create({
        data: { tenantId: ctx.actor.tenantId, caseId, faultId },
      });
    }
  }
}

/** El aviso al colaborador, sin el contenido del caso. */
async function announceCitation(ctx: StepContext, hearingOn: string): Promise<void> {
  const employee = await ctx.tx.hrEmployee.findFirst({
    where: { id: ctx.row.employeeId },
    select: { userId: true },
  });
  const userId = employee?.userId ?? null;
  await addOutboxEvent(ctx.tx, {
    tenantId: ctx.actor.tenantId,
    actorId: ctx.actor.userId,
    occurredAt: ctx.actor.at,
    eventType: 'hr.disciplinary.cited',
    payload: {
      case_id: ctx.row.id,
      hearing_on: hearingOn,
      recipients: userId === null ? [] : [userId],
    },
  });
}

/** La citación nueva reemplaza la anterior: hay que notificarla de nuevo. */
function citationData(ctx: StepContext, input: CiteDisciplinary) {
  return {
    status: 'cited',
    citedOn: fromCalendarDate(today(ctx)),
    hearingOn: fromCalendarDate(input.hearing_on),
    hearingTime: input.hearing_time,
    hearingPlace: input.hearing_place,
    citationPdfStatus: 'pending',
    citationFileId: null,
    notifiedOn: null,
    notifiedVia: null,
    noticeReceiptFileId: null,
  } as const;
}

/** Cita (o cita de nuevo) a descargos; la citación en PDF la genera el worker. */
export async function citeCase(ctx: StepContext, input: CiteDisciplinary): Promise<void> {
  const from = ctx.row.status;
  if (from !== 'opened' && from !== 'cited') {
    throw hrConflict('El caso ya tuvo su diligencia de descargos.');
  }
  const earliest = await earliestHearing(ctx.tx, today(ctx));
  if (input.hearing_on < earliest.date) {
    throw hrInvalid(
      `El colaborador tiene al menos ${String(earliest.days)} días hábiles completos para preparar su defensa: la fecha más próxima para los descargos es el ${shown(earliest.date)}.`,
    );
  }
  await imputeFaults(ctx, input.fault_ids);
  await addEvidence(ctx, input.evidence_file_ids, 'company');
  await store(ctx, from, citationData(ctx, input), {
    action: 'hr.disciplinary.cite',
    changes: {
      status: { from, to: 'cited' },
      hearing_on: input.hearing_on,
      faults: input.fault_ids.length,
      evidence_added: input.evidence_file_ids.length,
      recited: from === 'cited',
    },
  });
  await stageDocument(ctx.tx, ctx, ctx.row.id, 'citation');
  await announceCitation(ctx, input.hearing_on);
}

function assertAwaitingNotice(ctx: StepContext): void {
  if (ctx.row.status !== 'cited') throw hrConflict('El caso no tiene una citación pendiente.');
  if (ctx.row.notifiedOn !== null) throw hrConflict('La citación ya quedó notificada.');
  if (ctx.row.citationPdfStatus !== 'ready') {
    throw hrConflict('La citación todavía se está generando: intente en unos segundos.');
  }
}

/** Notificación impresa: Talento humano adjunta el recibido firmado (decisión 47). */
export async function notifyOnPaper(ctx: StepContext, input: NotifyDisciplinary): Promise<void> {
  assertAwaitingNotice(ctx);
  const citedOn = ctx.row.citedOn === null ? null : toCalendarDate(ctx.row.citedOn);
  if (citedOn === null || input.notified_on < citedOn || input.notified_on > today(ctx)) {
    throw hrInvalid('La fecha de la notificación va desde la citación hasta hoy.');
  }
  await assertOwnFile(ctx, input.receipt_file_id);
  await store(
    ctx,
    'cited',
    {
      notifiedOn: fromCalendarDate(input.notified_on),
      notifiedVia: 'paper',
      noticeReceiptFileId: input.receipt_file_id,
    },
    { action: 'hr.disciplinary.notify', changes: { via: 'paper', on: input.notified_on } },
  );
}

/** El colaborador confirma en «Mi espacio» que recibió la citación (decisión 47). */
export async function acknowledgeCitation(ctx: StepContext): Promise<void> {
  assertAwaitingNotice(ctx);
  await store(
    ctx,
    'cited',
    { notifiedOn: fromCalendarDate(today(ctx)), notifiedVia: 'platform' },
    { action: 'hr.disciplinary.notify', changes: { via: 'platform', on: today(ctx) } },
  );
}
