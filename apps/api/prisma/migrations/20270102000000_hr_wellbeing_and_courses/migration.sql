-- B53, paso 3: bienestar y formación. Solo agrega.
-- 1. hr_trainings: de dónde nace la formación, si la gente se inscribe sola, lugar y cupos. Lo
--    guardado queda con origen «hr» (Talento humano) y se ve igual.
-- 2. hr_board_posts: la cartelera interna, con vigencia de una fecha a otra.
-- 3. hr_training_partners: la entidad aliada sobre un tercero ya registrado, con su convenio.
-- 4. hr_course_offers: los cursos de esas entidades.
-- 5. hr_course_enrollments: la inscripción de cada persona y su certificado.
-- La base impide pasar de los cupos: dos personas no pueden tomar el último.

ALTER TABLE "hr_trainings"
    ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'hr',
    ADD COLUMN "open_enrollment" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "place" TEXT,
    ADD COLUMN "seats" INTEGER,
    ADD COLUMN "taken_seats" INTEGER NOT NULL DEFAULT 0,
    ADD CONSTRAINT "hr_trainings_origin_check" CHECK ("origin" IN ('hr', 'board')),
    ADD CONSTRAINT "hr_trainings_board_check" CHECK (
        "origin" <> 'board' OR ("kind" = 'wellbeing' AND "open_enrollment" AND "place" IS NOT NULL)
    ),
    ADD CONSTRAINT "hr_trainings_seats_check" CHECK (
        "seats" > 0 AND "taken_seats" >= 0 AND "taken_seats" <= "seats"
        OR "seats" IS NULL AND "taken_seats" >= 0
    );

CREATE TABLE "hr_board_posts" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "kind" TEXT NOT NULL CHECK ("kind" IN ('activity', 'benefit', 'notice', 'campaign')),
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "image_file_id" UUID,
    "link_url" TEXT CHECK ("link_url" ~ '^https://'),
    "training_id" UUID,
    "ended_at" TIMESTAMPTZ(6),
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_board_posts_dates_check" CHECK ("ends_on" >= "starts_on"),
    CONSTRAINT "hr_board_posts_training_check" CHECK ("training_id" IS NULL OR "kind" = 'activity'),
    CONSTRAINT "hr_board_posts_training_fkey" FOREIGN KEY ("tenant_id", "training_id")
        REFERENCES "hr_trainings"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_board_posts_tenant_id_id_key" ON "hr_board_posts"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_board_posts_tenant_id_request_key_key"
    ON "hr_board_posts"("tenant_id", "request_key");
CREATE UNIQUE INDEX "hr_board_posts_tenant_id_training_id_key" ON "hr_board_posts"("tenant_id", "training_id");
CREATE INDEX "hr_board_posts_tenant_id_ends_on_idx" ON "hr_board_posts"("tenant_id", "ends_on");

CREATE TRIGGER "hr_board_posts_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_board_posts"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_board_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_board_posts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_board_posts_tenant_isolation" ON "hr_board_posts"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_board_posts_purge" ON "hr_board_posts"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_board_posts" TO app_user;

CREATE TABLE "hr_training_partners" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "party_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'talking' CHECK ("status" IN ('talking', 'in_force')),
    "agreement_file_id" UUID,
    "agreement_ends_on" DATE,
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_training_partners_agreement_check" CHECK (
        "status" <> 'in_force' OR ("agreement_file_id" IS NOT NULL AND "agreement_ends_on" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "hr_training_partners_tenant_id_id_key" ON "hr_training_partners"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_training_partners_tenant_id_request_key_key"
    ON "hr_training_partners"("tenant_id", "request_key");
CREATE UNIQUE INDEX "hr_training_partners_one_per_party"
    ON "hr_training_partners"("tenant_id", "party_id") WHERE "deleted_at" IS NULL;

CREATE TRIGGER "hr_training_partners_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_training_partners"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_training_partners" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_training_partners" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_training_partners_tenant_isolation" ON "hr_training_partners"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_training_partners_purge" ON "hr_training_partners"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_training_partners" TO app_user;

CREATE TABLE "hr_course_offers" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "partner_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "modality" TEXT NOT NULL CHECK ("modality" IN ('virtual', 'in_person', 'blended')),
    "hours" INTEGER NOT NULL CHECK ("hours" BETWEEN 1 AND 2000),
    "starts_on" DATE,
    "ends_on" DATE,
    "enroll_until" DATE,
    "schedule" TEXT NOT NULL,
    "within_working_hours" BOOLEAN NOT NULL DEFAULT false,
    "cost" DECIMAL(18,2) NOT NULL CHECK ("cost" >= 0),
    "gives_certificate" BOOLEAN NOT NULL,
    "under_agreement" BOOLEAN NOT NULL DEFAULT false,
    "enrollment_mode" TEXT NOT NULL CHECK ("enrollment_mode" IN ('platform', 'partner')),
    "link_url" TEXT CHECK ("link_url" ~ '^https://'),
    "seats" INTEGER,
    "taken_seats" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'open' CHECK ("status" IN ('open', 'closed')),
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_course_offers_dates_check" CHECK ("ends_on" >= "starts_on"),
    CONSTRAINT "hr_course_offers_link_check" CHECK ("enrollment_mode" = 'platform' OR "link_url" IS NOT NULL),
    CONSTRAINT "hr_course_offers_seats_check" CHECK (
        "seats" > 0 AND "taken_seats" >= 0 AND "taken_seats" <= "seats"
        OR "seats" IS NULL AND "taken_seats" >= 0
    ),
    CONSTRAINT "hr_course_offers_partner_fkey" FOREIGN KEY ("tenant_id", "partner_id")
        REFERENCES "hr_training_partners"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_course_offers_tenant_id_id_key" ON "hr_course_offers"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_course_offers_tenant_id_request_key_key"
    ON "hr_course_offers"("tenant_id", "request_key");
CREATE INDEX "hr_course_offers_tenant_id_status_idx" ON "hr_course_offers"("tenant_id", "status");
CREATE INDEX "hr_course_offers_tenant_id_partner_id_idx" ON "hr_course_offers"("tenant_id", "partner_id");

CREATE TRIGGER "hr_course_offers_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_course_offers"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_course_offers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_course_offers" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_course_offers_tenant_isolation" ON "hr_course_offers"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_course_offers_purge" ON "hr_course_offers"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_course_offers" TO app_user;

CREATE TABLE "hr_course_enrollments" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "course_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "holds_seat" BOOLEAN NOT NULL,
    "reason" TEXT,
    "certificate_file_id" UUID,
    "requested_at" TIMESTAMPTZ(6) NOT NULL,
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_course_enrollments_status_check" CHECK (
        "status" IN ('requested', 'enrolled', 'certificate_review', 'completed', 'rejected', 'cancelled')
    ),
    CONSTRAINT "hr_course_enrollments_reason_check" CHECK ("status" <> 'rejected' OR "reason" IS NOT NULL),
    CONSTRAINT "hr_course_enrollments_certificate_check" CHECK (
        "status" <> 'certificate_review' OR "certificate_file_id" IS NOT NULL
    ),
    CONSTRAINT "hr_course_enrollments_seat_check" CHECK (
        "status" NOT IN ('rejected', 'cancelled') OR NOT "holds_seat"
    ),
    CONSTRAINT "hr_course_enrollments_course_fkey" FOREIGN KEY ("tenant_id", "course_id")
        REFERENCES "hr_course_offers"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_course_enrollments_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_course_enrollments_tenant_id_id_key" ON "hr_course_enrollments"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_course_enrollments_tenant_id_request_key_key"
    ON "hr_course_enrollments"("tenant_id", "request_key");
CREATE UNIQUE INDEX "hr_course_enrollments_one_current"
    ON "hr_course_enrollments"("tenant_id", "course_id", "employee_id")
    WHERE "status" NOT IN ('rejected', 'cancelled') AND "deleted_at" IS NULL;
CREATE INDEX "hr_course_enrollments_tenant_id_employee_id_idx"
    ON "hr_course_enrollments"("tenant_id", "employee_id");
CREATE INDEX "hr_course_enrollments_tenant_id_course_id_status_idx"
    ON "hr_course_enrollments"("tenant_id", "course_id", "status");

CREATE TRIGGER "hr_course_enrollments_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_course_enrollments"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_course_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_course_enrollments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_course_enrollments_tenant_isolation" ON "hr_course_enrollments"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_course_enrollments_purge" ON "hr_course_enrollments"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_course_enrollments" TO app_user;
