-- Límite diario del asistente por persona con reserva atómica (hallazgo A2 de la revisión de
-- seguridad del 13/12/2026). Una fila por persona con el día de Bogotá y los usos reservados. Se
-- reserva antes de llamar al proveedor, como el cupo del chat público. No guarda contenido.
CREATE TABLE "ai_user_daily_quotas" (
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "user_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "reserved" INTEGER NOT NULL CHECK ("reserved" > 0),
    CONSTRAINT "ai_user_daily_quotas_pkey" PRIMARY KEY ("tenant_id", "user_id")
);

ALTER TABLE "ai_user_daily_quotas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_user_daily_quotas" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ai_user_daily_quotas_tenant_isolation" ON "ai_user_daily_quotas"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "ai_user_daily_quotas_purge" ON "ai_user_daily_quotas"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());

GRANT SELECT, INSERT, UPDATE ON "ai_user_daily_quotas" TO app_user;
