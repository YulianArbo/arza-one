-- B53, paso 2: recordatorio de pausa activa y avisos nuevos. Solo agrega.
-- 1. Última hora sugerida de la que ya se avisó: una segunda pasada del worker no repite el aviso.
ALTER TABLE "sst_break_programs" ADD COLUMN "reminded_at" TIMESTAMPTZ(6);

-- 2. Empresas con un programa que pide recordatorio, para el trabajo programado.
CREATE POLICY "sst_break_programs_worker_lookup" ON "sst_break_programs"
    FOR SELECT TO migration_user USING (true);
CREATE FUNCTION "sst_tenants_with_break_reminders"() RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT DISTINCT tenant_id FROM sst_break_programs
          WHERE reminder AND deleted_at IS NULL ORDER BY 1 $$;
REVOKE EXECUTE ON FUNCTION "sst_tenants_with_break_reminders"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "sst_tenants_with_break_reminders"() TO app_user;

-- 3. Hay avisos que también se pueden apagar en la plataforma.
ALTER TABLE "ntf_preferences" DROP CONSTRAINT "ntf_preferences_channel_check";
ALTER TABLE "ntf_preferences"
    ADD CONSTRAINT "ntf_preferences_channel_check" CHECK ("channel" IN ('email', 'in_app'));

-- 4. Avisos nuevos: hora de la pausa y rutina asignada por SST.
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
        'fin_parameters_pending', 'sst_break_reminder', 'sst_break_routine'));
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
        'fin_parameters_pending', 'sst_break_reminder', 'sst_break_routine'));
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
        'fin_parameters_pending', 'sst_break_reminder', 'sst_break_routine'));
