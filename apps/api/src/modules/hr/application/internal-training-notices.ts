import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { addOutboxEvent } from '../../../platform/outbox/outbox.js';
import type { HrActor } from './hr-support.js';
import type { OrgSnapshot } from './training-audience.js';

// Avisos de las capacitaciones internas (B53): cuando a alguien le llega una y cuando quien la cargó
// se la recuerda. El evento lleva identificadores y fechas, nunca el título ni el avance.

interface TrainingWhen {
  readonly id: string;
  readonly due_on: string | null;
  readonly scheduled_on: string;
  readonly start_time: string | null;
}

export async function notifyTraining(
  tx: TenantTransaction,
  actor: HrActor,
  org: OrgSnapshot,
  notice: {
    readonly event: 'assigned' | 'reminded';
    readonly when: TrainingWhen;
    readonly employeeIds: readonly string[];
  },
): Promise<void> {
  const chosen = new Set(notice.employeeIds);
  const recipients = org.staff.flatMap(({ id, userId }) =>
    userId !== null && chosen.has(id) ? [userId] : [],
  );
  if (recipients.length === 0) return;
  const { id, ...when } = notice.when;
  await addOutboxEvent(tx, {
    tenantId: actor.tenantId,
    actorId: actor.userId,
    occurredAt: actor.at,
    eventType: `hr.training.${notice.event}`,
    payload: { training_id: id, ...when, recipients },
  });
}
