-- B52, etapa 5: parámetros tributarios y laborales.
--
-- La tabla de impuestos (B23) guarda ahora también las retenciones, los valores de referencia, los
-- salarios, los recargos y los aportes. Una persona de Finanzas carga el valor y otra lo autoriza;
-- mientras tanto no rige. Solo agrega columnas con un valor por defecto: las tarifas que ya
-- existían quedan autorizadas, en porcentaje y en el grupo del IVA, y la versión anterior de la
-- aplicación sigue leyendo la tabla.
--
-- arza:contract no quita ni reduce nada: «rate» se amplía de DECIMAL(5,2) a DECIMAL(18,4) y la versión anterior la lee igual. Excepción aceptada por el propietario el 27/12/2026.
--
-- Si se vuelve a la versión anterior con los valores nuevos ya cargados, no cree cotizaciones ni
-- cambie tarifas: esa versión muestra todos los valores como impuestos y no distingue los que
-- están por autorizar.

ALTER TABLE "fin_tax_parameters"
    ALTER COLUMN "rate" TYPE DECIMAL(18,4),
    ADD COLUMN "group_key" TEXT NOT NULL DEFAULT 'vat',
    ADD COLUMN "unit" TEXT NOT NULL DEFAULT 'percent',
    ADD COLUMN "annual" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "status" TEXT NOT NULL DEFAULT 'approved',
    ADD COLUMN "tentative" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "proposed_by" UUID,
    ADD COLUMN "decided_by" UUID,
    ADD COLUMN "decided_at" TIMESTAMPTZ(6),
    ADD COLUMN "decision_note" TEXT;

ALTER TABLE "fin_tax_parameters" DROP CONSTRAINT "fin_tax_parameters_rate_check";
ALTER TABLE "fin_tax_parameters"
    ADD CONSTRAINT "fin_tax_parameters_group_check" CHECK ("group_key" IN ('vat', 'withholding',
        'income', 'municipal', 'other_tax', 'reference', 'salary', 'workday', 'surcharge',
        'social_security', 'benefit')),
    ADD CONSTRAINT "fin_tax_parameters_unit_check" CHECK ("unit" IN ('percent', 'per_thousand',
        'cop', 'uvt', 'smmlv', 'hours', 'days')),
    -- El IVA se calcula en las cotizaciones con dos decimales.
    ADD CONSTRAINT "fin_tax_parameters_rate_check" CHECK ("rate" >= 0
        AND ("unit" <> 'percent' OR "rate" <= 100)
        AND ("unit" <> 'per_thousand' OR "rate" <= 1000)
        AND ("group_key" <> 'vat' OR ("unit" = 'percent' AND "rate" = round("rate", 2)))),
    ADD CONSTRAINT "fin_tax_parameters_status_check"
        CHECK ("status" IN ('proposed', 'approved', 'rejected')),
    -- Un valor «por confirmar» no puede regir.
    ADD CONSTRAINT "fin_tax_parameters_tentative_check"
        CHECK (NOT ("tentative" AND "status" = 'approved')),
    ADD CONSTRAINT "fin_tax_parameters_decision_note_check"
        CHECK ("decision_note" IS NULL OR char_length(btrim("decision_note")) BETWEEN 5 AND 500);

-- Un valor rechazado se conserva en el historial y deja libre su fecha para cargar el correcto.
DROP INDEX "fin_tax_parameters_tenant_id_key_valid_from_key";
CREATE UNIQUE INDEX "fin_tax_parameters_active_key" ON "fin_tax_parameters"("tenant_id", "key", "valid_from")
    WHERE "status" <> 'rejected' AND "deleted_at" IS NULL;
CREATE INDEX "fin_tax_parameters_tenant_id_key_valid_from_idx"
    ON "fin_tax_parameters"("tenant_id", "key", "valid_from");

-- El recordatorio semanal recorre todas las empresas solo para saber cuáles tienen algo pendiente:
-- valores por autorizar o, si se da la fecha, valores anuales sin autorizar para ese 1 de enero.
CREATE POLICY "fin_tax_parameters_worker_lookup" ON "fin_tax_parameters"
    FOR SELECT TO migration_user USING (true);
CREATE FUNCTION "fin_tenants_with_parameter_work"(annual_from DATE) RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT DISTINCT p.tenant_id FROM fin_tax_parameters p
          WHERE p.deleted_at IS NULL
            AND (p.status = 'proposed'
              OR (annual_from IS NOT NULL AND p.annual AND NOT EXISTS (
                SELECT 1 FROM fin_tax_parameters n
                WHERE n.tenant_id = p.tenant_id AND n.key = p.key AND n.status = 'approved'
                  AND n.valid_from >= annual_from AND n.deleted_at IS NULL)))
          ORDER BY 1 $$;
REVOKE EXECUTE ON FUNCTION "fin_tenants_with_parameter_work"(DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "fin_tenants_with_parameter_work"(DATE) TO app_user;

-- Aviso nuevo de Finanzas: hay parámetros por cargar o autorizar. Las listas parten de la última
-- definición (20261216000000).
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
        'prv_request_received', 'prv_request_due', 'prv_incident_due', 'qms_legal_due',
        'fin_parameters_pending'));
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
        'prv_request_received', 'prv_request_due', 'prv_incident_due', 'qms_legal_due',
        'fin_parameters_pending'));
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
        'prv_request_received', 'prv_request_due', 'prv_incident_due', 'qms_legal_due',
        'fin_parameters_pending'));
