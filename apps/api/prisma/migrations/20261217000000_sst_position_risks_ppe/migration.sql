-- B51, E7.1: riesgos y EPP por cargo (decisiones 57 a 60).
-- 1. sst_hazard_positions y sst_hazard_sites: cada peligro de la matriz aplica a uno o varios cargos
--    y, si se indican, solo a ciertas sedes (sin sedes = todas).
-- 2. hr_employees.site_id: la sede de trabajo que indica Talento Humano; vacía = todas las sedes.
-- 3. sst_position_ppe: los elementos de protección que necesita cada cargo, con cantidad y meses de
--    renovación (vacío si no se renueva).

-- Las referencias compuestas a una sede exigen la llave (tenant_id, id), como en los cargos.
CREATE UNIQUE INDEX "core_sites_tenant_id_id_key" ON "core_sites"("tenant_id", "id");

CREATE TABLE "sst_hazard_positions" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "hazard_id" UUID NOT NULL,
    "position_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_hazard_positions_hazard_fkey" FOREIGN KEY ("tenant_id", "hazard_id")
        REFERENCES "sst_hazards"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sst_hazard_positions_position_fkey" FOREIGN KEY ("tenant_id", "position_id")
        REFERENCES "core_positions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "sst_hazard_positions_tenant_id_id_key" ON "sst_hazard_positions"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_hazard_positions_one_position"
    ON "sst_hazard_positions"("tenant_id", "hazard_id", "position_id") WHERE "deleted_at" IS NULL;
CREATE INDEX "sst_hazard_positions_tenant_id_position_id_idx"
    ON "sst_hazard_positions"("tenant_id", "position_id");

CREATE TRIGGER "sst_hazard_positions_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_hazard_positions"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_hazard_positions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_hazard_positions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_hazard_positions_tenant_isolation" ON "sst_hazard_positions"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_hazard_positions_purge" ON "sst_hazard_positions"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_hazard_positions" TO app_user;

CREATE TABLE "sst_hazard_sites" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "hazard_id" UUID NOT NULL,
    "site_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_hazard_sites_hazard_fkey" FOREIGN KEY ("tenant_id", "hazard_id")
        REFERENCES "sst_hazards"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sst_hazard_sites_site_fkey" FOREIGN KEY ("tenant_id", "site_id")
        REFERENCES "core_sites"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "sst_hazard_sites_tenant_id_id_key" ON "sst_hazard_sites"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_hazard_sites_one_site"
    ON "sst_hazard_sites"("tenant_id", "hazard_id", "site_id") WHERE "deleted_at" IS NULL;
CREATE INDEX "sst_hazard_sites_tenant_id_site_id_idx" ON "sst_hazard_sites"("tenant_id", "site_id");

CREATE TRIGGER "sst_hazard_sites_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_hazard_sites"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_hazard_sites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_hazard_sites" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_hazard_sites_tenant_isolation" ON "sst_hazard_sites"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_hazard_sites_purge" ON "sst_hazard_sites"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_hazard_sites" TO app_user;

ALTER TABLE "hr_employees" ADD COLUMN "site_id" UUID;
ALTER TABLE "hr_employees" ADD CONSTRAINT "hr_employees_site_fkey" FOREIGN KEY ("tenant_id", "site_id")
    REFERENCES "core_sites"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "hr_employees_tenant_id_site_id_idx" ON "hr_employees"("tenant_id", "site_id");

CREATE TABLE "sst_position_ppe" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "position_id" UUID NOT NULL,
    "item" TEXT NOT NULL CHECK ("item" ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$'),
    "quantity" INTEGER NOT NULL DEFAULT 1 CHECK ("quantity" BETWEEN 1 AND 100),
    "renewal_months" INTEGER CHECK ("renewal_months" BETWEEN 1 AND 60),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_position_ppe_position_fkey" FOREIGN KEY ("tenant_id", "position_id")
        REFERENCES "core_positions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "sst_position_ppe_tenant_id_id_key" ON "sst_position_ppe"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_position_ppe_one_item"
    ON "sst_position_ppe"("tenant_id", "position_id", "item") WHERE "deleted_at" IS NULL;
CREATE INDEX "sst_position_ppe_tenant_id_position_id_idx" ON "sst_position_ppe"("tenant_id", "position_id");

CREATE TRIGGER "sst_position_ppe_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_position_ppe"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_position_ppe" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_position_ppe" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_position_ppe_tenant_isolation" ON "sst_position_ppe"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_position_ppe_purge" ON "sst_position_ppe"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_position_ppe" TO app_user;
