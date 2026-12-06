import type { TenantTransaction } from '../../../platform/database/tenant-context.js';
import { bogotaStartOf, bogotaToday } from '../../core/index.js';

/** Una reserva se consume aunque la llamada no llegue a finalizar. Solo se guarda el día vigente. */
export async function reserveSiteUse(
  tx: TenantTransaction,
  tenantId: string,
  now: Date,
  limit: number,
): Promise<boolean> {
  const day = bogotaToday(now);
  const since = bogotaStartOf(day);
  // Al abrir el día, conserva el consumo previo al despliegue. El conflicto actualiza la fila
  // bloqueada por PostgreSQL, por lo que dos admisiones no pueden obtener el mismo cupo.
  const reservations = await tx.$queryRaw<{ reserved: number }[]>`
    WITH prior AS (
      SELECT COUNT(*)::integer AS used
      FROM "ai_requests"
      WHERE "tenant_id" = ${tenantId}::uuid AND "user_id" IS NULL
        AND "created_at" >= ${since}::timestamptz
        AND "created_at" < ${since}::timestamptz + INTERVAL '24 hours'
    )
    INSERT INTO "ai_site_daily_quotas" ("tenant_id", "day", "reserved")
    SELECT ${tenantId}::uuid, ${day}::date, used + 1 FROM prior WHERE used < ${limit}
    ON CONFLICT ("tenant_id") DO UPDATE
      SET "day" = EXCLUDED."day",
          "reserved" = CASE
            WHEN "ai_site_daily_quotas"."day" = EXCLUDED."day"
              THEN "ai_site_daily_quotas"."reserved" + 1
            ELSE EXCLUDED."reserved"
          END
      WHERE "ai_site_daily_quotas"."day" < EXCLUDED."day"
         OR ("ai_site_daily_quotas"."day" = EXCLUDED."day"
             AND "ai_site_daily_quotas"."reserved" < ${limit})
    RETURNING "reserved"
  `;
  return reservations.length === 1;
}
