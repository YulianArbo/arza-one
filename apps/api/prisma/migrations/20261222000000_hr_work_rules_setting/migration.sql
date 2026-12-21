-- Reglamento Interno de Trabajo en «Mi perfil» (ajuste del 20/12/2026). Uno por empresa: cuál
-- documento de la gestión documental es el reglamento. Guarda solo su identificador; la versión
-- vigente, el PDF y las confirmaciones de lectura siguen en el módulo documental.
CREATE TABLE "hr_work_rules_settings" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_work_rules_settings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "hr_work_rules_settings_tenant_id_key" ON "hr_work_rules_settings"("tenant_id");
CREATE UNIQUE INDEX "hr_work_rules_settings_tenant_id_id_key" ON "hr_work_rules_settings"("tenant_id", "id");

ALTER TABLE "hr_work_rules_settings" ADD CONSTRAINT "hr_work_rules_settings_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "hr_work_rules_settings_control_columns" BEFORE INSERT OR UPDATE ON "hr_work_rules_settings"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_work_rules_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_work_rules_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_work_rules_settings_tenant_isolation" ON "hr_work_rules_settings"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON "hr_work_rules_settings" TO app_user;

-- ADR-028: el borrado definitivo de la empresa incluye este ajuste.
CREATE POLICY "hr_work_rules_settings_purge" ON "hr_work_rules_settings"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
