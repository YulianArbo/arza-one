import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaStartOf, bogotaToday } from '../../core/index.js';

// Límite diario del asistente por persona (decisión 8 de B47). La reserva se toma en una sola
// sentencia antes de llamar al modelo, como el cupo del chat público: dos peticiones simultáneas
// no pueden pasar el límite (hallazgo A2 de la revisión de seguridad del 13/12/2026). Una reserva
// se consume aunque la llamada no llegue a finalizar. Solo se guarda el día vigente.

interface UserUse {
  readonly tenantId: string;
  readonly userId: string;
  readonly now: Date;
  readonly limit: number;
}

/** Reserva un uso de la persona para hoy. false si ya llegó a su límite del día. */
export async function reserveUserUse(tx: TenantTransaction, use: UserUse): Promise<boolean> {
  const day = bogotaToday(use.now);
  const since = bogotaStartOf(day);
  // Al abrir el día, cuenta los usos ya registrados de la persona. El conflicto actualiza la fila
  // bloqueada por PostgreSQL, por lo que dos admisiones no pueden obtener el mismo cupo.
  const reservations = await tx.$queryRaw<{ reserved: number }[]>`
    WITH prior AS (
      SELECT COUNT(*)::integer AS used
      FROM "ai_requests"
      WHERE "tenant_id" = ${use.tenantId}::uuid AND "user_id" = ${use.userId}::uuid
        AND "created_at" >= ${since}::timestamptz
        AND "created_at" < ${since}::timestamptz + INTERVAL '24 hours'
    )
    INSERT INTO "ai_user_daily_quotas" ("tenant_id", "user_id", "day", "reserved")
    SELECT ${use.tenantId}::uuid, ${use.userId}::uuid, ${day}::date, used + 1
    FROM prior WHERE used < ${use.limit}
    ON CONFLICT ("tenant_id", "user_id") DO UPDATE
      SET "day" = EXCLUDED."day",
          "reserved" = CASE
            WHEN "ai_user_daily_quotas"."day" = EXCLUDED."day"
              THEN "ai_user_daily_quotas"."reserved" + 1
            ELSE EXCLUDED."reserved"
          END
      WHERE "ai_user_daily_quotas"."day" < EXCLUDED."day"
         OR ("ai_user_daily_quotas"."day" = EXCLUDED."day"
             AND "ai_user_daily_quotas"."reserved" < ${use.limit})
    RETURNING "reserved"
  `;
  return reservations.length === 1;
}
