-- Contratos y otrosíes con su formato oficial (B52, etapa 4).

-- Las condiciones del contrato laboral que se prepara, cifradas por la aplicación.
ALTER TABLE "hr_contracts" ADD COLUMN "terms" TEXT;

-- Un contrato por obra termina con la obra: su fecha es una estimación y puede no estar.
ALTER TABLE "hr_contracts" DROP CONSTRAINT "hr_contracts_values_check";
ALTER TABLE "hr_contracts"
    ADD CONSTRAINT "hr_contracts_values_check" CHECK (
        "salary" > 0
        AND ("type" <> 'indefinite' OR "ends_on" IS NULL)
        AND ("type" NOT IN ('fixed', 'apprenticeship') OR "ends_on" IS NOT NULL)
        AND ("ends_on" IS NULL OR "ends_on" > "starts_on"));

-- El otrosí generado se revisa antes de enviarlo: mientras tanto no tiene archivo ni firma.
ALTER TABLE "hr_contract_amendments" ADD COLUMN "form_record_id" UUID;
ALTER TABLE "hr_contract_amendments" ALTER COLUMN "document_id" DROP NOT NULL;
ALTER TABLE "hr_contract_amendments" DROP CONSTRAINT "hr_contract_amendments_status_check";
ALTER TABLE "hr_contract_amendments"
    ADD CONSTRAINT "hr_contract_amendments_status_check" CHECK ("status" IN
        ('preparing', 'in_signature', 'signed', 'applied', 'rejected', 'expired', 'cancelled')),
    ADD CONSTRAINT "hr_contract_amendments_document_check" CHECK (
        "document_id" IS NOT NULL
        OR ("form_record_id" IS NOT NULL AND "status" IN ('preparing', 'cancelled')));
DROP INDEX "hr_contract_amendments_one_open";
CREATE UNIQUE INDEX "hr_contract_amendments_one_open"
    ON "hr_contract_amendments"("tenant_id", "employee_id")
    WHERE "status" IN ('preparing', 'in_signature', 'signed') AND "deleted_at" IS NULL;

ALTER TABLE "doc_form_records" DROP CONSTRAINT "doc_form_records_entity_check";
ALTER TABLE "doc_form_records"
    ADD CONSTRAINT "doc_form_records_entity_check" CHECK (
        ("entity_type" IS NULL) = ("entity_id" IS NULL)
        AND ("entity_type" IS NULL OR "entity_type" IN ('doc_version', 'party',
            'doc_change_request', 'prj_acceptance', 'prj_code_review', 'ast_assignment',
            'hr_contract', 'hr_contract_amendment', 'inn_idea', 'hr_employee_certificate')));

-- Contratos de la empresa con un contratista y acuerdos de transmisión de datos personales.
ALTER TABLE "ctr_templates" DROP CONSTRAINT "ctr_templates_kind_check";
ALTER TABLE "ctr_templates" DROP CONSTRAINT "ctr_templates_code_check";
ALTER TABLE "ctr_templates"
    -- El código oficial de la Dirección General lleva dos letras (CT-DG-001).
    ADD CONSTRAINT "ctr_templates_code_check" CHECK ("code" ~ '^(CT|OS)-[A-Z]{2,3}-[0-9]{3}$'),
    ADD CONSTRAINT "ctr_templates_kind_check" CHECK (
        "kind" IN ('contract', 'nda', 'service_order', 'provider', 'data_transfer'));
ALTER TABLE "ctr_contracts" DROP CONSTRAINT "ctr_contracts_kind_check";
ALTER TABLE "ctr_contracts" DROP CONSTRAINT "ctr_contracts_value_check";
ALTER TABLE "ctr_contracts"
    ADD CONSTRAINT "ctr_contracts_kind_check" CHECK (
        "kind" IN ('contract', 'nda', 'service_order', 'provider', 'data_transfer')),
    -- Solo los acuerdos de confidencialidad y de datos pueden no tener valor.
    ADD CONSTRAINT "ctr_contracts_value_check" CHECK (
        ("value" IS NULL OR "value" >= 0)
        AND ("kind" IN ('nda', 'data_transfer') OR "value" IS NOT NULL));

-- Las cláusulas retiradas de una plantilla no ocupan el lugar de las oficiales.
DROP INDEX "ctr_template_clauses_tenant_id_template_id_position_key";
DROP INDEX "ctr_template_clauses_tenant_id_template_id_clause_key_key";
CREATE UNIQUE INDEX "ctr_template_clauses_position_active_key"
    ON "ctr_template_clauses"("tenant_id", "template_id", "position") WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "ctr_template_clauses_clause_active_key"
    ON "ctr_template_clauses"("tenant_id", "template_id", "clause_key") WHERE "deleted_at" IS NULL;
