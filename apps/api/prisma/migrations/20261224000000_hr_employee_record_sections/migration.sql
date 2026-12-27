-- B52: ficha del colaborador por pestañas.
--
-- 1. hr_employee_record_sections guarda, por colaborador, cada sección cifrada en la aplicación:
--    estudios, experiencia, referencias y antecedentes, y seguridad social.
-- 2. hr_employees.personal_details: datos personales cifrados que completan los de contacto.
-- 3. hr_file_supports.expires_on: vencimiento opcional de un soporte.
-- 4. hr_file_checklist admite dos ítems complementarios.
-- Solo expande: la versión anterior sigue funcionando.

CREATE TABLE "hr_employee_record_sections" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "section" TEXT NOT NULL
        CHECK ("section" IN ('studies', 'experience', 'references', 'social_security')),
    "data" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_employee_record_sections_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hr_employee_record_sections_tenant_id_id_key"
    ON "hr_employee_record_sections"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_employee_record_sections_tenant_id_employee_id_section_key"
    ON "hr_employee_record_sections"("tenant_id", "employee_id", "section");

CREATE TRIGGER "hr_employee_record_sections_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_employee_record_sections"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_employee_record_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_employee_record_sections" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_employee_record_sections_tenant_isolation" ON "hr_employee_record_sections"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
-- ADR-028: el borrado definitivo de la empresa incluye la ficha.
CREATE POLICY "hr_employee_record_sections_purge" ON "hr_employee_record_sections"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_employee_record_sections" TO app_user;

ALTER TABLE "hr_employees" ADD COLUMN "personal_details" TEXT;
ALTER TABLE "hr_file_supports" ADD COLUMN "expires_on" DATE;

ALTER TABLE "hr_file_checklist" DROP CONSTRAINT "hr_file_checklist_item_check";
ALTER TABLE "hr_file_checklist"
    ADD CONSTRAINT "hr_file_checklist_item_check" CHECK (
        "item" IN ('id_document', 'rut', 'resume', 'education', 'work_certificates',
                   'personnel_requisition', 'selection_report', 'background_checks',
                   'medical_concept', 'health_affiliation', 'pension_affiliation',
                   'risk_affiliation', 'compensation_fund', 'signed_contract', 'nda',
                   'rit_delivery', 'position_profile', 'induction_start', 'bank_certificate',
                   'emergency_contact', 'data_authorization', 'severance_choice',
                   'sensitive_data_authorization')
        OR "item" ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$'
    );
