import { hrCreatedResponseSchema } from '@arza/contracts';
import type request from 'supertest';
import { v7 as uuidv7 } from 'uuid';

import { addDays, bogotaToday, fromCalendarDate } from '../../../../src/modules/core/index.js';
import { renderDisciplinaryPdfs } from '../../../../src/modules/hr/index.js';
import { systemClock } from '../../../../src/platform/clock/clock.js';
import { samplePdf, storage } from '../../doc/support/file-scenario.js';
import type { AccessScenario, Person } from '../../iam/support/access-scenario.js';
import { tenantWorkerDatabase } from '../../support/integration-database.js';
import { availableFile, weekdayAfter, type Staff } from './people-fixture.js';

// Pasos comunes de las pruebas del proceso disciplinario (B51, E6.1): una falta del reglamento,
// un caso abierto y citado, la citación en PDF y un caso listo para la diligencia.

export const FACTS =
  'Llegó tarde cinco veces en el mes sin justificación, según el control de acceso.';
export const REASONING =
  'El control de acceso prueba los retrasos; los descargos no aportan una justificación válida.';

export async function versionOf(s: AccessScenario, id: string): Promise<number> {
  const row = await s.inTenant((tx) =>
    tx.hrDisciplinaryCase.findFirstOrThrow({ where: { id }, select: { version: true } }),
  );
  return row.version;
}

/** Un paso del caso con la versión vigente. */
export async function step(
  s: AccessScenario,
  person: Person,
  id: string,
  action: string,
  body: object = {},
): Promise<request.Test> {
  const version = await versionOf(s, id);
  return s
    .post(`/v1/hr/disciplinary-cases/${id}/actions/${action}`, person.session, body)
    .set('If-Match', `"${String(version)}"`);
}

/** Una falta del reglamento con las sanciones que prevé. */
export async function fault(
  s: AccessScenario,
  hr: Person,
  sanctions: readonly string[] = ['warning', 'suspension'],
): Promise<string> {
  const response = await s.post('/v1/hr/disciplinary-faults', hr.session, {
    article: `Artículo ${uuidv7().slice(-6)}`,
    description: 'Llegar tarde sin justificación al puesto de trabajo.',
    severity: 'minor',
    sanctions,
  });
  return hrCreatedResponseSchema.parse(response.body).id;
}

export async function openCase(s: AccessScenario, staff: Staff): Promise<string> {
  const opened = await s
    .post('/v1/hr/disciplinary-cases', staff.hr.session, {
      employee_id: staff.workerEmployeeId,
      facts: FACTS,
    })
    .set('Idempotency-Key', uuidv7());
  return hrCreatedResponseSchema.parse(opened.body).id;
}

export function citation(
  faultIds: readonly string[],
  hearingOn: string,
  evidence: readonly string[] = [],
): Record<string, unknown> {
  return {
    hearing_on: hearingOn,
    hearing_time: '09:30',
    hearing_place: 'Sala de juntas, piso 2',
    fault_ids: faultIds,
    evidence_file_ids: evidence,
  };
}

/** El worker convierte las citaciones y decisiones pendientes de esta empresa. */
export async function renderPdfs(s: AccessScenario): ReturnType<typeof renderDisciplinaryPdfs> {
  return renderDisciplinaryPdfs({
    database: tenantWorkerDatabase(s.tenant.id),
    clock: systemClock,
    storage: storage(),
    convertHtml: async () => Promise.resolve(samplePdf('Proceso disciplinario')),
  });
}

/** Caso citado con una falta, citación en PDF lista y aún sin notificar. */
export async function citedCase(
  s: AccessScenario,
  staff: Staff,
  sanctions?: readonly string[],
): Promise<{ id: string; faultId: string }> {
  const faultId = await fault(s, staff.hr, sanctions);
  const id = await openCase(s, staff);
  await step(s, staff.hr, id, 'cite', citation([faultId], weekdayAfter(s, 12)));
  await renderPdfs(s);
  return { id, faultId };
}

/** Lleva el caso a una citación notificada hace diez días, con la diligencia ayer. */
export async function readyForHearing(s: AccessScenario, id: string): Promise<void> {
  const yesterday = addDays(bogotaToday(s.clock.now()), -1);
  await s.inTenant((tx) =>
    tx.hrDisciplinaryCase.update({
      where: { id },
      data: {
        openedOn: fromCalendarDate(addDays(yesterday, -16)),
        citedOn: fromCalendarDate(addDays(yesterday, -15)),
        notifiedOn: fromCalendarDate(addDays(yesterday, -14)),
        notifiedVia: 'platform',
        hearingOn: fromCalendarDate(yesterday),
      },
    }),
  );
}

/** Caso con la diligencia verbal registrada, listo para decidir. */
export async function heardCase(
  s: AccessScenario,
  staff: Staff,
  record: string,
  sanctions?: readonly string[],
): Promise<{ id: string; faultId: string }> {
  const cited = await citedCase(s, staff, sanctions);
  await readyForHearing(s, cited.id);
  await step(s, staff.hr, cited.id, 'hearing', {
    mode: 'verbal',
    statement: 'Reconoce los retrasos por transporte.',
    hearing_record_file_id: record,
  });
  return cited;
}

/** Caso citado con una prueba de la empresa y la citación en PDF lista. */
export async function citedWithEvidence(
  s: AccessScenario,
  staff: Staff,
): Promise<{ id: string; evidenceId: string }> {
  const id = await openCase(s, staff);
  const proof = await availableFile(s, staff.hr);
  const input = citation([await fault(s, staff.hr)], weekdayAfter(s, 12), [proof]);
  await step(s, staff.hr, id, 'cite', input);
  await renderPdfs(s);
  const evidence = await s.inTenant((tx) =>
    tx.hrDisciplinaryEvidence.findFirstOrThrow({ where: { caseId: id }, select: { id: true } }),
  );
  return { id, evidenceId: evidence.id };
}

/** La decisión quedó en firme: todas las fechas del caso se corren al pasado. */
export async function settleDecision(s: AccessScenario, id: string): Promise<void> {
  const today = bogotaToday(s.clock.now());
  const daysAgo = (days: number) => fromCalendarDate(addDays(today, -days));
  const row = await s.inTenant((tx) =>
    tx.hrDisciplinaryCase.findFirstOrThrow({ where: { id }, select: { decision: true } }),
  );
  await s.inTenant((tx) =>
    tx.hrDisciplinaryCase.update({
      where: { id },
      data: {
        openedOn: daysAgo(40),
        citedOn: daysAgo(39),
        notifiedOn: daysAgo(38),
        hearingOn: daysAgo(20),
        decidedOn: daysAgo(15),
        suspensionStartsOn: row.decision === 'suspension' ? daysAgo(15) : null,
      },
    }),
  );
}

/** Un caso decidido por `judge` con la sanción dada, la falta probada y sin PDF todavía. */
export async function decidedCase(
  s: AccessScenario,
  staff: Staff,
  judge: Person,
  decision: Record<string, unknown>,
): Promise<{ id: string; faultId: string }> {
  const record = await availableFile(s, staff.hr);
  const heard = await heardCase(s, staff, record, ['warning', 'suspension', 'dismissal']);
  const proven = decision['decision'] === 'archive' ? [] : [heard.faultId];
  const result = await step(s, judge, heard.id, 'decide', {
    proven_fault_ids: proven,
    reasoning: REASONING,
    ...decision,
  });
  if (result.status !== 204) throw new Error(result.text);
  return heard;
}
