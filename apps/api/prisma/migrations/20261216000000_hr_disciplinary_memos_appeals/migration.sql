-- Memorando de instrucción e impugnación de la decisión disciplinaria (B51, E6.2, decisiones 54 a
-- 56):
-- * hr_disciplinary_cases: quién decidió; la impugnación del colaborador (dentro de cinco días
--   hábiles), la sanción que impugnó y la respuesta motivada de la Dirección, que nunca es la
--   persona que decidió. La respuesta confirma, cambia por una sanción más leve o revoca; su PDF lo
--   genera el worker.
-- * hr_disciplinary_memos: el memorando de instrucción, que no es una sanción, con la confirmación
--   de lectura y la respuesta escrita del colaborador. Su PDF también lo genera el worker.
-- * Un aviso nuevo, hr_disciplinary_update, sin el contenido del caso.
-- Solo expande: los casos anteriores quedan sin impugnar y sin quién decidió.

ALTER TABLE "hr_disciplinary_cases"
    ADD COLUMN "decided_by" UUID,
    ADD COLUMN "appeal_status" TEXT NOT NULL DEFAULT 'none',
    ADD COLUMN "appeal_encrypted" TEXT,
    ADD COLUMN "appealed_on" DATE,
    ADD COLUMN "appealed_decision" TEXT,
    ADD COLUMN "appealed_suspension_days" INTEGER,
    ADD COLUMN "review_outcome" TEXT,
    ADD COLUMN "review_reasoning_encrypted" TEXT,
    ADD COLUMN "reviewed_on" DATE,
    ADD COLUMN "reviewed_by" UUID,
    ADD COLUMN "review_pdf_status" TEXT NOT NULL DEFAULT 'none',
    ADD COLUMN "review_file_id" UUID;

ALTER TABLE "hr_disciplinary_cases"
    -- Solo se impugna una decisión con sanción; queda la sanción impugnada para comparar.
    ADD CONSTRAINT "hr_disciplinary_cases_appeal_check" CHECK (
        "appeal_status" IN ('none', 'pending', 'resolved')
        AND (("appeal_status" = 'none') = ("appeal_encrypted" IS NULL))
        AND (("appeal_status" = 'none') = ("appealed_on" IS NULL))
        AND (("appeal_status" = 'none') = ("appealed_decision" IS NULL))
        AND ("appeal_status" = 'none' OR ("status" = 'decided' AND "appealed_on" >= "decided_on"))
        AND ("appealed_decision" IS NULL
            OR "appealed_decision" IN ('warning', 'suspension', 'dismissal'))
        AND (("appealed_decision" = 'suspension') = ("appealed_suspension_days" IS NOT NULL))
    ),
    -- La respuesta es motivada, de otra persona y posterior a la impugnación.
    ADD CONSTRAINT "hr_disciplinary_cases_review_check" CHECK (
        (("appeal_status" = 'resolved') = ("review_outcome" IS NOT NULL))
        AND (("review_outcome" IS NULL) = ("review_reasoning_encrypted" IS NULL))
        AND (("review_outcome" IS NULL) = ("reviewed_on" IS NULL))
        AND (("review_outcome" IS NULL) = ("reviewed_by" IS NULL))
        AND ("review_outcome" IS NULL OR "review_outcome" IN ('confirmed', 'modified', 'revoked'))
        AND ("reviewed_on" IS NULL OR "reviewed_on" >= "appealed_on")
        AND ("reviewed_by" IS NULL OR "reviewed_by" IS DISTINCT FROM "decided_by")
        AND ("review_outcome" IS DISTINCT FROM 'revoked' OR "decision" = 'archive')
        AND ("review_outcome" IS DISTINCT FROM 'confirmed' OR "decision" = "appealed_decision")
    ),
    ADD CONSTRAINT "hr_disciplinary_cases_review_pdf_check" CHECK (
        "review_pdf_status" IN ('none', 'pending', 'ready')
        AND ("review_pdf_status" <> 'ready' OR "review_file_id" IS NOT NULL)
        AND ("review_pdf_status" <> 'pending' OR "review_file_id" IS NULL)
        AND ("review_pdf_status" = 'none' OR "review_outcome" IS NOT NULL)
    );

CREATE TABLE "hr_disciplinary_memos" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "employee_id" UUID NOT NULL,
    "subject_encrypted" TEXT NOT NULL,
    "body_encrypted" TEXT NOT NULL,
    "issued_on" DATE NOT NULL,
    "pdf_status" TEXT NOT NULL DEFAULT 'pending',
    "file_id" UUID,
    "read_on" DATE,
    "reply_encrypted" TEXT,
    "replied_on" DATE,
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_disciplinary_memos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hr_disciplinary_memos_code_check" CHECK ("code" ~ '^MEM-[0-9]{4}-[0-9]{4,8}$'),
    CONSTRAINT "hr_disciplinary_memos_pdf_check" CHECK (
        "pdf_status" IN ('pending', 'ready')
        AND (("pdf_status" = 'ready') = ("file_id" IS NOT NULL))
    ),
    -- Primero el PDF, luego la lectura y, si quiere, una sola respuesta.
    CONSTRAINT "hr_disciplinary_memos_read_check" CHECK (
        ("read_on" IS NULL OR ("pdf_status" = 'ready' AND "read_on" >= "issued_on"))
        AND (("reply_encrypted" IS NULL) = ("replied_on" IS NULL))
        AND ("replied_on" IS NULL OR ("read_on" IS NOT NULL AND "replied_on" >= "read_on"))
    )
);

CREATE UNIQUE INDEX "hr_disciplinary_memos_tenant_id_id_key"
    ON "hr_disciplinary_memos"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_disciplinary_memos_tenant_id_code_key"
    ON "hr_disciplinary_memos"("tenant_id", "code");
CREATE UNIQUE INDEX "hr_disciplinary_memos_tenant_id_request_key_key"
    ON "hr_disciplinary_memos"("tenant_id", "request_key");
CREATE INDEX "hr_disciplinary_memos_tenant_id_employee_id_idx"
    ON "hr_disciplinary_memos"("tenant_id", "employee_id");

ALTER TABLE "hr_disciplinary_memos" ADD CONSTRAINT "hr_disciplinary_memos_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "hr_disciplinary_memos"
    ADD CONSTRAINT "hr_disciplinary_memos_tenant_id_employee_id_fkey"
    FOREIGN KEY ("tenant_id", "employee_id") REFERENCES "hr_employees"("tenant_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "hr_disciplinary_memos_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_disciplinary_memos"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_disciplinary_memos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_disciplinary_memos" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_disciplinary_memos_tenant_isolation" ON "hr_disciplinary_memos"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());
-- ADR-028: el borrado definitivo de una empresa incluye sus memorandos.
CREATE POLICY "hr_disciplinary_memos_purge" ON "hr_disciplinary_memos"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
-- El worker busca las empresas con memorandos por generar (ver la función de abajo).
CREATE POLICY "hr_disciplinary_memos_worker_lookup" ON "hr_disciplinary_memos"
    FOR SELECT TO migration_user USING (true);
GRANT SELECT, INSERT, UPDATE ON "hr_disciplinary_memos" TO app_user;

-- El worker también genera la respuesta a la impugnación y los memorandos.
CREATE OR REPLACE FUNCTION "hr_tenants_with_disciplinary_pdfs"() RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT tenant_id FROM hr_disciplinary_cases
          WHERE (citation_pdf_status = 'pending' OR decision_pdf_status = 'pending'
                 OR review_pdf_status = 'pending')
            AND deleted_at IS NULL
          UNION
          SELECT tenant_id FROM hr_disciplinary_memos
          WHERE pdf_status = 'pending' AND deleted_at IS NULL
          ORDER BY 1 $$;

REVOKE EXECUTE ON FUNCTION "hr_tenants_with_disciplinary_pdfs"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "hr_tenants_with_disciplinary_pdfs"() TO app_user;

ALTER TABLE "ntf_templates" DROP CONSTRAINT "ntf_templates_key_check";
ALTER TABLE "ntf_notifications" DROP CONSTRAINT "ntf_notifications_kind_check";
ALTER TABLE "ntf_preferences" DROP CONSTRAINT "ntf_preferences_event_key_check";

ALTER TABLE "ntf_templates"
    ADD CONSTRAINT "ntf_templates_key_check" CHECK ("key" IN ('task_assigned', 'task_escalated',
        'comment_mention', 'security_alert', 'doc_read_requested', 'doc_request_decided',
        'crm_activity_due', 'crm_quote_update', 'ctr_contract_update', 'prj_project_update',
        'svc_ticket_update', 'svc_ticket_alert', 'svc_pqrsf_update', 'hr_onboarding_task', 'hr_certificate_ready',
        'hr_leave_update', 'hr_overtime_update', 'hr_review_update', 'hr_disciplinary_notice',
        'hr_disciplinary_update',
        'hr_offboarding_task', 'sst_report_received', 'sst_arl_due', 'sst_exam_due',
        'sst_task_assigned', 'sst_complaint_received', 'qms_nonconformity_reported',
        'qms_action_assigned', 'qms_action_to_verify', 'qms_action_overdue',
        'qms_audit_assigned', 'qms_indicator_due', 'qms_review_to_approve',
        'prv_request_received', 'prv_request_due', 'prv_incident_due', 'qms_legal_due'));
ALTER TABLE "ntf_notifications"
    ADD CONSTRAINT "ntf_notifications_kind_check" CHECK ("kind" IN ('task_assigned', 'task_escalated',
        'comment_mention', 'security_alert', 'doc_read_requested', 'doc_request_decided',
        'crm_activity_due', 'crm_quote_update', 'ctr_contract_update', 'prj_project_update',
        'svc_ticket_update', 'svc_ticket_alert', 'svc_pqrsf_update', 'hr_onboarding_task', 'hr_certificate_ready',
        'hr_leave_update', 'hr_overtime_update', 'hr_review_update', 'hr_disciplinary_notice',
        'hr_disciplinary_update',
        'hr_offboarding_task', 'sst_report_received', 'sst_arl_due', 'sst_exam_due',
        'sst_task_assigned', 'sst_complaint_received', 'qms_nonconformity_reported',
        'qms_action_assigned', 'qms_action_to_verify', 'qms_action_overdue',
        'qms_audit_assigned', 'qms_indicator_due', 'qms_review_to_approve',
        'prv_request_received', 'prv_request_due', 'prv_incident_due', 'qms_legal_due'));
ALTER TABLE "ntf_preferences"
    ADD CONSTRAINT "ntf_preferences_event_key_check" CHECK ("event_key" IN ('task_assigned', 'task_escalated',
        'comment_mention', 'security_alert', 'doc_read_requested', 'doc_request_decided',
        'crm_activity_due', 'crm_quote_update', 'ctr_contract_update', 'prj_project_update',
        'svc_ticket_update', 'svc_ticket_alert', 'svc_pqrsf_update', 'hr_onboarding_task', 'hr_certificate_ready',
        'hr_leave_update', 'hr_overtime_update', 'hr_review_update', 'hr_disciplinary_notice',
        'hr_disciplinary_update',
        'hr_offboarding_task', 'sst_report_received', 'sst_arl_due', 'sst_exam_due',
        'sst_task_assigned', 'sst_complaint_received', 'qms_nonconformity_reported',
        'qms_action_assigned', 'qms_action_to_verify', 'qms_action_overdue',
        'qms_audit_assigned', 'qms_indicator_due', 'qms_review_to_approve',
        'prv_request_received', 'prv_request_due', 'prv_incident_due', 'qms_legal_due'));
