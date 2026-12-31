-- B53, paso 1: pausas activas. Solo agrega tablas.
-- 1. sst_break_programs: versiones del programa con la fecha en que empiezan a regir.
-- 2. sst_break_materials: rutinas con su fuente, en borrador, publicadas o retiradas.
-- 3. sst_breaks: las pausas de cada colaborador; guarda el cargo, el área y la sede de ese día.
-- 4. sst_break_adjustments: lo que la persona prefiere evitar (cifrado) y la rutina asignada.

CREATE TABLE "sst_break_programs" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "valid_from" DATE NOT NULL,
    "pauses_per_day" INTEGER NOT NULL CHECK ("pauses_per_day" BETWEEN 1 AND 6),
    "min_minutes" INTEGER NOT NULL CHECK ("min_minutes" BETWEEN 1 AND 30),
    "suggested_times" TEXT[] NOT NULL,
    "days" INTEGER[] NOT NULL,
    "reminder" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_break_programs_times_check" CHECK (cardinality("suggested_times") = "pauses_per_day"),
    CONSTRAINT "sst_break_programs_days_check" CHECK (
        cardinality("days") BETWEEN 1 AND 7 AND "days" <@ ARRAY[1, 2, 3, 4, 5, 6, 7]
    )
);

CREATE UNIQUE INDEX "sst_break_programs_tenant_id_id_key" ON "sst_break_programs"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_break_programs_one_start"
    ON "sst_break_programs"("tenant_id", "valid_from") WHERE "deleted_at" IS NULL;
CREATE INDEX "sst_break_programs_tenant_id_valid_from_idx" ON "sst_break_programs"("tenant_id", "valid_from");

CREATE TRIGGER "sst_break_programs_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_break_programs"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_break_programs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_break_programs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_break_programs_tenant_isolation" ON "sst_break_programs"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_break_programs_purge" ON "sst_break_programs"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_break_programs" TO app_user;

CREATE TABLE "sst_break_materials" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL CHECK ("type" ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$'),
    "minutes" INTEGER NOT NULL CHECK ("minutes" BETWEEN 1 AND 30),
    "posture" TEXT NOT NULL CHECK ("posture" IN ('sitting', 'standing')),
    "with_music" BOOLEAN NOT NULL DEFAULT false,
    "steps" JSONB NOT NULL DEFAULT '[]',
    "file_id" UUID,
    "video_url" TEXT CHECK ("video_url" ~ '^https://'),
    "source" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft' CHECK ("status" IN ('draft', 'published', 'retired')),
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_break_materials_content_check" CHECK (
        "status" <> 'published' OR "steps" <> '[]'::jsonb OR "file_id" IS NOT NULL OR "video_url" IS NOT NULL
    )
);

CREATE UNIQUE INDEX "sst_break_materials_tenant_id_id_key" ON "sst_break_materials"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_break_materials_tenant_id_request_key_key"
    ON "sst_break_materials"("tenant_id", "request_key");
CREATE INDEX "sst_break_materials_tenant_id_status_idx" ON "sst_break_materials"("tenant_id", "status");

CREATE TRIGGER "sst_break_materials_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_break_materials"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_break_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_break_materials" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_break_materials_tenant_isolation" ON "sst_break_materials"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_break_materials_purge" ON "sst_break_materials"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_break_materials" TO app_user;

CREATE TABLE "sst_breaks" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "material_id" UUID,
    "activity" TEXT NOT NULL,
    "form" TEXT NOT NULL CHECK ("form" IN ('guided', 'self_marked', 'led')),
    "status" TEXT NOT NULL DEFAULT 'open' CHECK ("status" IN ('open', 'done', 'discarded', 'voided')),
    "on_date" DATE NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "finished_at" TIMESTAMPTZ(6),
    "paused_at" TIMESTAMPTZ(6),
    "paused_seconds" INTEGER NOT NULL DEFAULT 0 CHECK ("paused_seconds" >= 0),
    "minutes" INTEGER CHECK ("minutes" >= 0),
    "counts" BOOLEAN NOT NULL DEFAULT false,
    "position_name" TEXT NOT NULL,
    "area_name" TEXT NOT NULL,
    "site_name" TEXT,
    "void_reason" TEXT,
    "voided_at" TIMESTAMPTZ(6),
    "voided_by" UUID,
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_breaks_finish_check" CHECK (
        ("status" IN ('done', 'voided')) = ("finished_at" IS NOT NULL AND "minutes" IS NOT NULL)
    ),
    CONSTRAINT "sst_breaks_counts_check" CHECK (NOT "counts" OR "status" IN ('done', 'voided')),
    CONSTRAINT "sst_breaks_void_check" CHECK (
        ("status" = 'voided')
        = ("void_reason" IS NOT NULL AND "voided_at" IS NOT NULL AND "voided_by" IS NOT NULL)
    ),
    CONSTRAINT "sst_breaks_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sst_breaks_material_fkey" FOREIGN KEY ("tenant_id", "material_id")
        REFERENCES "sst_break_materials"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "sst_breaks_tenant_id_id_key" ON "sst_breaks"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_breaks_tenant_id_request_key_key" ON "sst_breaks"("tenant_id", "request_key");
CREATE UNIQUE INDEX "sst_breaks_one_open" ON "sst_breaks"("tenant_id", "employee_id") WHERE "status" = 'open';
CREATE INDEX "sst_breaks_tenant_id_on_date_idx" ON "sst_breaks"("tenant_id", "on_date");
CREATE INDEX "sst_breaks_tenant_id_employee_id_on_date_idx"
    ON "sst_breaks"("tenant_id", "employee_id", "on_date");

CREATE TRIGGER "sst_breaks_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_breaks"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_breaks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_breaks" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_breaks_tenant_isolation" ON "sst_breaks"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_breaks_purge" ON "sst_breaks"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_breaks" TO app_user;

CREATE TABLE "sst_break_adjustments" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "avoid_encrypted" TEXT,
    "requested_at" TIMESTAMPTZ(6) NOT NULL,
    "material_id" UUID,
    "assigned_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "sst_break_adjustments_withdrawn_check" CHECK (
        ("deleted_at" IS NULL) = ("avoid_encrypted" IS NOT NULL)
    ),
    CONSTRAINT "sst_break_adjustments_assigned_check" CHECK (
        "assigned_at" IS NULL OR "material_id" IS NOT NULL
    ),
    CONSTRAINT "sst_break_adjustments_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "sst_break_adjustments_material_fkey" FOREIGN KEY ("tenant_id", "material_id")
        REFERENCES "sst_break_materials"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "sst_break_adjustments_tenant_id_id_key" ON "sst_break_adjustments"("tenant_id", "id");
CREATE UNIQUE INDEX "sst_break_adjustments_one_current"
    ON "sst_break_adjustments"("tenant_id", "employee_id") WHERE "deleted_at" IS NULL;
CREATE INDEX "sst_break_adjustments_tenant_id_employee_id_idx"
    ON "sst_break_adjustments"("tenant_id", "employee_id");

CREATE TRIGGER "sst_break_adjustments_control_columns"
    BEFORE INSERT OR UPDATE ON "sst_break_adjustments"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "sst_break_adjustments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sst_break_adjustments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sst_break_adjustments_tenant_isolation" ON "sst_break_adjustments"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sst_break_adjustments_purge" ON "sst_break_adjustments"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "sst_break_adjustments" TO app_user;
