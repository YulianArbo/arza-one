-- B53, paso 5: capacitaciones internas. Solo agrega.
-- 1. hr_trainings: a quién va, quién la carga, cómo se hace, las reglas del cuestionario y su cierre.
--    Lo guardado sigue igual: ninguna de estas columnas le aplica.
-- 2. hr_training_attendance: el avance de cada persona y su mejor nota.
-- 3. hr_training_materials: archivos y enlaces.
-- 4. hr_training_questions y hr_training_attempts: el cuestionario. Se usan desde el paso 7.

ALTER TABLE "hr_trainings"
    ADD COLUMN "stage" TEXT,
    ADD COLUMN "audience" TEXT,
    ADD COLUMN "area_id" UUID,
    ADD COLUMN "audience_employee_ids" UUID[] NOT NULL DEFAULT '{}',
    ADD COLUMN "company_wide" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "owner_id" UUID,
    ADD COLUMN "owner_position_id" UUID,
    ADD COLUMN "modality" TEXT,
    ADD COLUMN "due_on" DATE,
    ADD COLUMN "start_time" TEXT,
    ADD COLUMN "meeting_url" TEXT,
    ADD COLUMN "mandatory" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "counts_for_sst" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "pass_score" INTEGER,
    ADD COLUMN "max_attempts" INTEGER,
    ADD COLUMN "time_limit_minutes" INTEGER,
    ADD COLUMN "shuffle" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "show_answers" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "adherence_goal" INTEGER,
    ADD COLUMN "published_at" TIMESTAMPTZ(6),
    ADD COLUMN "closed_at" TIMESTAMPTZ(6),
    ADD COLUMN "last_reminder_at" TIMESTAMPTZ(6),
    ADD COLUMN "observations" TEXT,
    ADD COLUMN "final_figures" JSONB,
    ADD COLUMN "report_file_id" UUID;

ALTER TABLE "hr_trainings"
    DROP CONSTRAINT "hr_trainings_origin_check",
    ADD CONSTRAINT "hr_trainings_origin_check" CHECK ("origin" IN ('hr', 'board', 'internal')),
    ADD CONSTRAINT "hr_trainings_stage_check" CHECK (
        ("origin" = 'internal') = ("stage" IS NOT NULL)
        AND "stage" IN ('draft', 'published', 'closed')
    ),
    ADD CONSTRAINT "hr_trainings_internal_check" CHECK (
        "origin" <> 'internal' OR (
            "kind" = 'training' AND "audience" IS NOT NULL AND "owner_id" IS NOT NULL
            AND "modality" IS NOT NULL AND "pass_score" IS NOT NULL AND "adherence_goal" IS NOT NULL
        )
    ),
    ADD CONSTRAINT "hr_trainings_audience_check" CHECK (
        "audience" IS NULL OR (
            "audience" IN ('direct', 'team', 'area', 'people', 'company')
            AND ("audience" = 'area') = ("area_id" IS NOT NULL)
            AND ("audience" = 'people') = (cardinality("audience_employee_ids") > 0)
            AND ("audience" <> 'company' OR "company_wide")
            AND ("company_wide" OR "owner_position_id" IS NOT NULL)
        )
    ),
    ADD CONSTRAINT "hr_trainings_modality_check" CHECK (
        "modality" IS NULL
        OR "modality" = 'self_paced' AND "due_on" IS NOT NULL AND "start_time" IS NULL
        OR "modality" = 'scheduled' AND "due_on" IS NULL AND "start_time" IS NOT NULL
            AND ("place" IS NOT NULL OR "meeting_url" IS NOT NULL)
    ),
    ADD CONSTRAINT "hr_trainings_start_time_check"
        CHECK ("start_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    ADD CONSTRAINT "hr_trainings_meeting_url_check" CHECK ("meeting_url" ~ '^https://'),
    ADD CONSTRAINT "hr_trainings_quiz_check" CHECK (
        "pass_score" BETWEEN 1 AND 100 AND "adherence_goal" BETWEEN 1 AND 100
        AND "max_attempts" BETWEEN 1 AND 20 AND "time_limit_minutes" BETWEEN 1 AND 480
    ),
    ADD CONSTRAINT "hr_trainings_published_check" CHECK (
        "stage" IS NULL OR ("stage" = 'draft') = ("published_at" IS NULL)
    ),
    ADD CONSTRAINT "hr_trainings_closed_check" CHECK (
        "stage" IS NULL OR ("stage" = 'closed') = ("closed_at" IS NOT NULL)
    );

CREATE INDEX "hr_trainings_tenant_id_stage_idx" ON "hr_trainings"("tenant_id", "stage");

ALTER TABLE "hr_training_attendance"
    ADD COLUMN "opened_material_ids" UUID[] NOT NULL DEFAULT '{}',
    ADD COLUMN "extra_attempts" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "best_score" INTEGER,
    ADD COLUMN "approved_at" TIMESTAMPTZ(6),
    ADD CONSTRAINT "hr_training_attendance_attempts_check" CHECK ("extra_attempts" >= 0),
    ADD CONSTRAINT "hr_training_attendance_score_check" CHECK (
        "best_score" IS NULL AND "approved_at" IS NULL OR "best_score" BETWEEN 0 AND 100
    );

CREATE TABLE "hr_training_materials" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "training_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL CHECK ("position" > 0),
    "file_id" UUID,
    "url" TEXT CHECK ("url" ~ '^https://'),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_training_materials_source_check" CHECK (("file_id" IS NULL) <> ("url" IS NULL)),
    CONSTRAINT "hr_training_materials_training_fkey" FOREIGN KEY ("tenant_id", "training_id")
        REFERENCES "hr_trainings"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_training_materials_tenant_id_id_key" ON "hr_training_materials"("tenant_id", "id");
CREATE INDEX "hr_training_materials_tenant_id_training_id_idx"
    ON "hr_training_materials"("tenant_id", "training_id");

CREATE TRIGGER "hr_training_materials_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_training_materials"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_training_materials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_training_materials" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_training_materials_tenant_isolation" ON "hr_training_materials"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_training_materials_purge" ON "hr_training_materials"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_training_materials" TO app_user;

CREATE TABLE "hr_training_questions" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "training_id" UUID NOT NULL,
    "kind" TEXT NOT NULL CHECK (
        "kind" IN ('single', 'multiple', 'true_false', 'complete', 'match', 'order')
    ),
    "prompt" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "answer" JSONB NOT NULL,
    "points" INTEGER NOT NULL CHECK ("points" BETWEEN 1 AND 3),
    "explanation" TEXT,
    "position" INTEGER NOT NULL CHECK ("position" > 0),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_training_questions_training_fkey" FOREIGN KEY ("tenant_id", "training_id")
        REFERENCES "hr_trainings"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_training_questions_tenant_id_id_key" ON "hr_training_questions"("tenant_id", "id");
CREATE INDEX "hr_training_questions_tenant_id_training_id_idx"
    ON "hr_training_questions"("tenant_id", "training_id");

CREATE TRIGGER "hr_training_questions_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_training_questions"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_training_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_training_questions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_training_questions_tenant_isolation" ON "hr_training_questions"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_training_questions_purge" ON "hr_training_questions"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_training_questions" TO app_user;

CREATE TABLE "hr_training_attempts" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "training_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "expires_at" TIMESTAMPTZ(6),
    "shown_order" JSONB NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "earned_points" INTEGER,
    "total_points" INTEGER NOT NULL CHECK ("total_points" > 0),
    "score" INTEGER CHECK ("score" BETWEEN 0 AND 100),
    "submitted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_training_attempts_points_check" CHECK (
        "earned_points" BETWEEN 0 AND "total_points"
    ),
    CONSTRAINT "hr_training_attempts_submitted_check" CHECK (
        ("submitted_at" IS NULL) = ("score" IS NULL)
        AND ("submitted_at" IS NULL) = ("earned_points" IS NULL)
    ),
    CONSTRAINT "hr_training_attempts_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_training_attempts_training_fkey" FOREIGN KEY ("tenant_id", "training_id")
        REFERENCES "hr_trainings"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_training_attempts_tenant_id_id_key" ON "hr_training_attempts"("tenant_id", "id");
CREATE INDEX "hr_training_attempts_tenant_id_training_id_employee_id_idx"
    ON "hr_training_attempts"("tenant_id", "training_id", "employee_id");
CREATE INDEX "hr_training_attempts_tenant_id_employee_id_idx"
    ON "hr_training_attempts"("tenant_id", "employee_id");
-- Un intento abierto por persona y capacitación, aunque lo pidan dos veces a la vez.
CREATE UNIQUE INDEX "hr_training_attempts_one_open"
    ON "hr_training_attempts"("tenant_id", "training_id", "employee_id")
    WHERE "submitted_at" IS NULL AND "deleted_at" IS NULL;

CREATE TRIGGER "hr_training_attempts_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_training_attempts"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_training_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_training_attempts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_training_attempts_tenant_isolation" ON "hr_training_attempts"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_training_attempts_purge" ON "hr_training_attempts"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_training_attempts" TO app_user;
