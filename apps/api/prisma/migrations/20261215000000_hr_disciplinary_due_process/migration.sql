-- Debido proceso disciplinario (B51, E6.1, decisiones 45 a 53 y 56), conforme al artículo 115 del
-- Código Sustantivo del Trabajo, modificado por el artículo 7 de la Ley 2466 de 2025:
-- * hr_disciplinary_faults: las faltas del Reglamento Interno de Trabajo, con su gravedad y las
--   sanciones que el reglamento prevé (art. 114: no se imponen sanciones no previstas).
-- * hr_disciplinary_case_faults: las faltas imputadas en cada proceso y las que quedaron probadas.
-- * hr_disciplinary_evidence: las pruebas de cada proceso, de la empresa (se trasladan todas al
--   colaborador) o aportadas por él.
-- * hr_disciplinary_cases: hora y lugar de la diligencia, notificación con su constancia, descargos
--   escritos, forma de la diligencia, acompañamiento sindical, ajustes razonables, fecha de inicio
--   de la suspensión y los PDF de la citación y la decisión que genera el worker.
-- Solo expande: los casos anteriores quedan como estaban; los ya oídos pasan a «verbal», que era la
-- única forma que existía.

CREATE TABLE "hr_disciplinary_faults" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "article" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "sanctions" TEXT[] NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_disciplinary_faults_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_disciplinary_faults_article_check" CHECK (char_length("article") BETWEEN 3 AND 80),
    CONSTRAINT "hr_disciplinary_faults_description_check" CHECK (
        char_length("description") BETWEEN 10 AND 2000
    ),
    CONSTRAINT "hr_disciplinary_faults_severity_check" CHECK (
        "severity" IN ('minor', 'serious', 'very_serious')
    ),
    CONSTRAINT "hr_disciplinary_faults_sanctions_check" CHECK (
        cardinality("sanctions") BETWEEN 1 AND 3
        AND "sanctions" <@ ARRAY['warning', 'suspension', 'dismissal']::TEXT[]
    )
);

CREATE TABLE "hr_disciplinary_case_faults" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "fault_id" UUID NOT NULL,
    "proven" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_disciplinary_case_faults_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "hr_disciplinary_evidence" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "party" TEXT NOT NULL,
    "added_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_disciplinary_evidence_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_disciplinary_evidence_party_check" CHECK ("party" IN ('company', 'employee'))
);

CREATE UNIQUE INDEX "hr_disciplinary_faults_tenant_id_id_key"
    ON "hr_disciplinary_faults"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_disciplinary_faults_tenant_id_article_key"
    ON "hr_disciplinary_faults"("tenant_id", "article");
CREATE UNIQUE INDEX "hr_disciplinary_case_faults_tenant_id_case_id_fault_id_key"
    ON "hr_disciplinary_case_faults"("tenant_id", "case_id", "fault_id");
CREATE INDEX "hr_disciplinary_case_faults_tenant_id_fault_id_idx"
    ON "hr_disciplinary_case_faults"("tenant_id", "fault_id");
CREATE UNIQUE INDEX "hr_disciplinary_evidence_tenant_id_case_id_file_id_key"
    ON "hr_disciplinary_evidence"("tenant_id", "case_id", "file_id");

ALTER TABLE "hr_disciplinary_faults" ADD CONSTRAINT "hr_disciplinary_faults_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "hr_disciplinary_case_faults" ADD CONSTRAINT "hr_disciplinary_case_faults_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "hr_disciplinary_case_faults"
    ADD CONSTRAINT "hr_disciplinary_case_faults_tenant_id_case_id_fkey"
    FOREIGN KEY ("tenant_id", "case_id") REFERENCES "hr_disciplinary_cases"("tenant_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "hr_disciplinary_case_faults"
    ADD CONSTRAINT "hr_disciplinary_case_faults_tenant_id_fault_id_fkey"
    FOREIGN KEY ("tenant_id", "fault_id") REFERENCES "hr_disciplinary_faults"("tenant_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "hr_disciplinary_evidence" ADD CONSTRAINT "hr_disciplinary_evidence_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "hr_disciplinary_evidence"
    ADD CONSTRAINT "hr_disciplinary_evidence_tenant_id_case_id_fkey"
    FOREIGN KEY ("tenant_id", "case_id") REFERENCES "hr_disciplinary_cases"("tenant_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "hr_disciplinary_faults_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_disciplinary_faults"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();
CREATE TRIGGER "hr_disciplinary_case_faults_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_disciplinary_case_faults"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();
CREATE TRIGGER "hr_disciplinary_evidence_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_disciplinary_evidence"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_disciplinary_faults" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_disciplinary_faults" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_disciplinary_faults_tenant_isolation" ON "hr_disciplinary_faults"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());
ALTER TABLE "hr_disciplinary_case_faults" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_disciplinary_case_faults" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_disciplinary_case_faults_tenant_isolation" ON "hr_disciplinary_case_faults"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());
ALTER TABLE "hr_disciplinary_evidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_disciplinary_evidence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_disciplinary_evidence_tenant_isolation" ON "hr_disciplinary_evidence"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON "hr_disciplinary_faults" TO app_user;
GRANT SELECT, INSERT, UPDATE ON "hr_disciplinary_case_faults" TO app_user;
GRANT SELECT, INSERT, UPDATE ON "hr_disciplinary_evidence" TO app_user;

ALTER TABLE "hr_disciplinary_cases"
    ADD COLUMN "hearing_time" TEXT,
    ADD COLUMN "hearing_place" TEXT,
    ADD COLUMN "citation_pdf_status" TEXT NOT NULL DEFAULT 'none',
    ADD COLUMN "notified_on" DATE,
    ADD COLUMN "notified_via" TEXT,
    ADD COLUMN "notice_receipt_file_id" UUID,
    ADD COLUMN "written_defense_encrypted" TEXT,
    ADD COLUMN "defense_submitted_on" DATE,
    ADD COLUMN "hearing_mode" TEXT,
    ADD COLUMN "union_representatives_encrypted" TEXT,
    ADD COLUMN "adjustments_encrypted" TEXT,
    ADD COLUMN "suspension_starts_on" DATE,
    ADD COLUMN "decision_pdf_status" TEXT NOT NULL DEFAULT 'none';

-- El worker busca las empresas con citaciones o decisiones por generar. Corre como dueña del
-- esquema y solo devuelve identificadores de empresa (como hr_tenants_with_certificate_mail). La
-- misma política deja que esta migración encuentre las empresas con casos ya oídos.
CREATE POLICY "hr_disciplinary_cases_worker_lookup" ON "hr_disciplinary_cases"
    FOR SELECT TO migration_user USING (true);

-- Los casos ya oídos tuvieron descargos verbales con acta, la única forma que existía. Cada
-- empresa se actualiza dentro de su propio contexto, como lo haría la API.
DO $$
DECLARE
    company UUID;
BEGIN
    FOR company IN
        SELECT DISTINCT "tenant_id" FROM "hr_disciplinary_cases"
        WHERE "status" IN ('heard', 'decided')
    LOOP
        PERFORM set_config('app.tenant_id', company::text, false);
        UPDATE "hr_disciplinary_cases" SET "hearing_mode" = 'verbal'
            WHERE "tenant_id" = company AND "status" IN ('heard', 'decided');
    END LOOP;
    PERFORM set_config('app.tenant_id', '', false);
END $$;

ALTER TABLE "hr_disciplinary_cases" DROP CONSTRAINT "hr_disciplinary_cases_hearing_check";

ALTER TABLE "hr_disciplinary_cases"
    ADD CONSTRAINT "hr_disciplinary_cases_hearing_check" CHECK (
        ("status" IN ('heard', 'decided')) = ("hearing_mode" IS NOT NULL)
        AND ("hearing_mode" IS NULL OR "hearing_mode" IN ('verbal', 'written', 'absent'))
        AND (("hearing_mode" = 'verbal') = ("statement_encrypted" IS NOT NULL))
        AND ("hearing_mode" NOT IN ('verbal', 'absent') OR "hearing_record_file_id" IS NOT NULL)
        AND ("hearing_mode" <> 'written' OR "written_defense_encrypted" IS NOT NULL)
    ),
    ADD CONSTRAINT "hr_disciplinary_cases_appointment_check" CHECK (
        ("hearing_time" IS NULL OR "hearing_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
        AND ("hearing_place" IS NULL OR char_length("hearing_place") BETWEEN 5 AND 200)
        AND ("hearing_time" IS NULL OR "hearing_on" IS NOT NULL)
        AND (("hearing_time" IS NULL) = ("hearing_place" IS NULL))
    ),
    -- La notificación se da desde la citación, por la plataforma o impresa con su recibido.
    ADD CONSTRAINT "hr_disciplinary_cases_notice_check" CHECK (
        (("notified_on" IS NULL) = ("notified_via" IS NULL))
        AND ("notified_via" IS NULL OR "notified_via" IN ('platform', 'paper'))
        AND (("notified_via" = 'paper') = ("notice_receipt_file_id" IS NOT NULL))
        AND ("notified_on" IS NULL OR ("cited_on" IS NOT NULL AND "notified_on" >= "cited_on"))
    ),
    -- Los descargos escritos se conservan aunque Talento humano cite de nuevo.
    ADD CONSTRAINT "hr_disciplinary_cases_defense_check" CHECK (
        ("written_defense_encrypted" IS NULL) = ("defense_submitted_on" IS NULL)
    ),
    ADD CONSTRAINT "hr_disciplinary_cases_suspension_start_check" CHECK (
        ("suspension_starts_on" IS NULL OR "decision" = 'suspension')
        AND ("suspension_starts_on" IS NULL OR "suspension_starts_on" >= "decided_on")
    ),
    -- El worker genera la citación y la decisión; el archivo queda cuando el PDF está listo.
    ADD CONSTRAINT "hr_disciplinary_cases_pdf_check" CHECK (
        "citation_pdf_status" IN ('none', 'pending', 'ready')
        AND "decision_pdf_status" IN ('none', 'pending', 'ready')
        AND ("citation_pdf_status" <> 'ready' OR "citation_file_id" IS NOT NULL)
        AND ("citation_pdf_status" <> 'pending' OR "citation_file_id" IS NULL)
        AND ("decision_pdf_status" <> 'ready' OR "decision_file_id" IS NOT NULL)
        AND ("decision_pdf_status" <> 'pending' OR "decision_file_id" IS NULL)
        AND ("citation_pdf_status" = 'none' OR "cited_on" IS NOT NULL)
        AND ("decision_pdf_status" = 'none' OR "decision" IS NOT NULL)
    );

CREATE FUNCTION "hr_tenants_with_disciplinary_pdfs"() RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT DISTINCT tenant_id FROM hr_disciplinary_cases
          WHERE (citation_pdf_status = 'pending' OR decision_pdf_status = 'pending')
            AND deleted_at IS NULL ORDER BY 1 $$;

REVOKE EXECUTE ON FUNCTION "hr_tenants_with_disciplinary_pdfs"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "hr_tenants_with_disciplinary_pdfs"() TO app_user;
