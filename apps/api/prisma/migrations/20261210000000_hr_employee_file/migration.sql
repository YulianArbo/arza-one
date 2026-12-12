-- B51 E3: la historia laboral sigue el formato oficial RE-GTH-002.
--
-- 1. hr_file_checklist admite los 19 ítems de RE-GTH-002, la autorización de datos (complementaria)
--    y los soportes adicionales del cargo (código de la lista «Soportes adicionales del
--    expediente»). Admite el estado «in_review» (soporte que subió el colaborador) y guarda el
--    motivo del último rechazo y quién verificó el ítem. «education» se conserva solo para la
--    versión anterior: su contenido pasa al ítem 3 («resume»).
-- 2. hr_file_supports guarda cada versión del soporte de un ítem: reemplazar conserva el anterior.
-- 3. hr_position_file_requirements: por cargo, los ítems que no aplican (con justificación) y los
--    soportes adicionales.
-- Solo expande: la versión anterior sigue funcionando con estas tablas y restricciones.

ALTER TABLE "hr_file_checklist" DROP CONSTRAINT "hr_file_checklist_item_check";
ALTER TABLE "hr_file_checklist"
    ADD CONSTRAINT "hr_file_checklist_item_check" CHECK (
        "item" IN ('id_document', 'rut', 'resume', 'education', 'work_certificates',
                   'personnel_requisition', 'selection_report', 'background_checks',
                   'medical_concept', 'health_affiliation', 'pension_affiliation',
                   'risk_affiliation', 'compensation_fund', 'signed_contract', 'nda',
                   'rit_delivery', 'position_profile', 'induction_start', 'bank_certificate',
                   'emergency_contact', 'data_authorization')
        OR "item" ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$'
    );
ALTER TABLE "hr_file_checklist" DROP CONSTRAINT "hr_file_checklist_status_check";
ALTER TABLE "hr_file_checklist"
    ADD CONSTRAINT "hr_file_checklist_status_check"
    CHECK ("status" IN ('pending', 'in_review', 'received', 'not_applicable'));
ALTER TABLE "hr_file_checklist" DROP CONSTRAINT "hr_file_checklist_document_check";
ALTER TABLE "hr_file_checklist"
    ADD CONSTRAINT "hr_file_checklist_document_check"
    CHECK ("status" IN ('received', 'in_review') OR "document_id" IS NULL);
ALTER TABLE "hr_file_checklist"
    ADD CONSTRAINT "hr_file_checklist_review_document_check"
    CHECK ("status" <> 'in_review' OR "document_id" IS NOT NULL);
ALTER TABLE "hr_file_checklist" ADD COLUMN "rejection_reason" TEXT;
ALTER TABLE "hr_file_checklist" ADD COLUMN "reviewed_by" UUID;
ALTER TABLE "hr_file_checklist" ADD COLUMN "reviewed_at" TIMESTAMPTZ(6);
ALTER TABLE "hr_file_checklist"
    ADD CONSTRAINT "hr_file_checklist_reviewed_check" CHECK (("reviewed_by" IS NULL) = ("reviewed_at" IS NULL));

CREATE TABLE "hr_file_supports" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "item" TEXT NOT NULL,
    "file_id" UUID NOT NULL,
    "source" TEXT NOT NULL CHECK ("source" IN ('hr', 'employee', 'system', 'migration')),
    "state" TEXT NOT NULL CHECK ("state" IN ('in_review', 'received', 'rejected', 'replaced', 'withdrawn')),
    "uploaded_by" UUID,
    "uploaded_at" TIMESTAMPTZ(6) NOT NULL,
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_file_supports_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    -- Rechazar y retirar exigen motivo.
    CONSTRAINT "hr_file_supports_reason_check"
        CHECK ("state" NOT IN ('rejected', 'withdrawn') OR "reason" IS NOT NULL),
    CONSTRAINT "hr_file_supports_decision_check" CHECK (("decided_by" IS NULL) = ("decided_at" IS NULL))
);

CREATE UNIQUE INDEX "hr_file_supports_tenant_id_id_key" ON "hr_file_supports"("tenant_id", "id");
CREATE INDEX "hr_file_supports_tenant_id_employee_id_item_idx"
    ON "hr_file_supports"("tenant_id", "employee_id", "item");
CREATE INDEX "hr_file_supports_tenant_id_file_id_idx" ON "hr_file_supports"("tenant_id", "file_id");
-- Un solo soporte vigente (recibido o por revisar) por ítem.
CREATE UNIQUE INDEX "hr_file_supports_one_current"
    ON "hr_file_supports"("tenant_id", "employee_id", "item")
    WHERE "state" IN ('in_review', 'received') AND "deleted_at" IS NULL;

CREATE TRIGGER "hr_file_supports_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_file_supports"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_file_supports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_file_supports" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_file_supports_tenant_isolation" ON "hr_file_supports"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_file_supports_purge" ON "hr_file_supports"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_file_supports" TO app_user;

CREATE TABLE "hr_position_file_requirements" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "position_id" UUID NOT NULL,
    "item" TEXT NOT NULL,
    "kind" TEXT NOT NULL CHECK ("kind" IN ('not_applicable', 'additional')),
    "justification" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_position_file_requirements_position_fkey" FOREIGN KEY ("tenant_id", "position_id")
        REFERENCES "core_positions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    -- «No aplica» es para un ítem de RE-GTH-002 y lleva justificación; el adicional, un código
    -- de la lista de la empresa.
    CONSTRAINT "hr_position_file_requirements_rule_check" CHECK (
        ("kind" = 'not_applicable' AND "justification" IS NOT NULL AND "item" ~ '^[a-z_]+$'
            AND "item" NOT IN ('signed_contract', 'data_authorization', 'education'))
        OR ("kind" = 'additional' AND "justification" IS NULL AND "item" ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$')
    )
);

CREATE UNIQUE INDEX "hr_position_file_requirements_tenant_id_id_key"
    ON "hr_position_file_requirements"("tenant_id", "id");
CREATE INDEX "hr_position_file_requirements_tenant_id_position_id_idx"
    ON "hr_position_file_requirements"("tenant_id", "position_id");
CREATE UNIQUE INDEX "hr_position_file_requirements_one_item"
    ON "hr_position_file_requirements"("tenant_id", "position_id", "item")
    WHERE "deleted_at" IS NULL;

CREATE TRIGGER "hr_position_file_requirements_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_position_file_requirements"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_position_file_requirements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_position_file_requirements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_position_file_requirements_tenant_isolation" ON "hr_position_file_requirements"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_position_file_requirements_purge" ON "hr_position_file_requirements"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_position_file_requirements" TO app_user;

-- Identificador UUID v7 de las filas que crea esta migración (ADR-021).
CREATE FUNCTION pg_temp.hr_file_uuid_v7() RETURNS UUID
    LANGUAGE sql VOLATILE
    AS $$ SELECT encode(set_bit(set_bit(overlay(uuid_send(gen_random_uuid())
              PLACING substring(int8send((extract(epoch FROM clock_timestamp()) * 1000)::BIGINT) FROM 3)
              FROM 1 FOR 6), 52, 1), 53, 1), 'hex')::UUID $$;

-- Datos, empresa por empresa en su propio contexto, como lo haría la API.
DO $$
DECLARE
    company UUID;
BEGIN
    FOR company IN SELECT DISTINCT "tenant_id" FROM "hr_file_checklist" LOOP
        PERFORM set_config('app.tenant_id', company::text, true);

        -- Cada soporte que ya tenía el expediente queda como su primera versión, recibida.
        INSERT INTO "hr_file_supports"
            ("id", "tenant_id", "employee_id", "item", "file_id", "source", "state",
             "uploaded_by", "uploaded_at")
        SELECT pg_temp.hr_file_uuid_v7(), c."tenant_id", c."employee_id",
               CASE WHEN c."item" = 'education' THEN 'resume' ELSE c."item" END,
               c."document_id", 'migration',
               -- Si la hoja de vida ya estaba recibida, rige ella y los certificados de estudio
               -- quedan en el historial del ítem 3.
               CASE WHEN c."item" = 'education' AND EXISTS (
                        SELECT 1 FROM "hr_file_checklist" r
                         WHERE r."tenant_id" = c."tenant_id" AND r."employee_id" = c."employee_id"
                           AND r."item" = 'resume' AND r."status" = 'received'
                           AND r."deleted_at" IS NULL)
                    THEN 'replaced' ELSE 'received' END,
               COALESCE(c."updated_by", c."created_by"), c."updated_at"
          FROM "hr_file_checklist" c
         WHERE c."tenant_id" = company AND c."document_id" IS NOT NULL AND c."deleted_at" IS NULL;

        -- El ítem 3 reúne la hoja de vida y los certificados de estudio.
        UPDATE "hr_file_checklist" r
           SET "status" = 'received',
               "document_id" = COALESCE(r."document_id", e."document_id"),
               "note" = COALESCE(r."note", e."note")
          FROM "hr_file_checklist" e
         WHERE r."tenant_id" = company AND e."tenant_id" = company
           AND r."employee_id" = e."employee_id"
           AND r."item" = 'resume' AND e."item" = 'education'
           AND r."deleted_at" IS NULL AND e."deleted_at" IS NULL
           AND r."status" <> 'received' AND e."status" = 'received';
        UPDATE "hr_file_checklist"
           SET "deleted_at" = CURRENT_TIMESTAMP
         WHERE "tenant_id" = company AND "item" = 'education' AND "deleted_at" IS NULL;
    END LOOP;
    PERFORM set_config('app.tenant_id', '', true);
END;
$$;
