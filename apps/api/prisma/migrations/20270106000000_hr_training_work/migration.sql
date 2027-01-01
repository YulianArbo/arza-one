-- B53, paso 7: el worker recorre solo las empresas con capacitaciones por atender: intentos sin
-- tiempo por calificar e informes definitivos sin su PDF. La función corre como dueña del esquema:
-- lee todas las empresas solo para saber cuáles.
CREATE POLICY "hr_trainings_worker_lookup" ON "hr_trainings"
    FOR SELECT TO migration_user USING (true);
CREATE POLICY "hr_training_attempts_worker_lookup" ON "hr_training_attempts"
    FOR SELECT TO migration_user USING (true);
CREATE FUNCTION "hr_tenants_with_training_work"("at" TIMESTAMPTZ) RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT tenant_id FROM hr_training_attempts
          WHERE submitted_at IS NULL AND deleted_at IS NULL AND expires_at <= "at"
          UNION
          SELECT tenant_id FROM hr_trainings
          WHERE stage = 'closed' AND final_figures IS NOT NULL AND report_file_id IS NULL
            AND deleted_at IS NULL
          ORDER BY 1 $$;
REVOKE EXECUTE ON FUNCTION "hr_tenants_with_training_work"(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "hr_tenants_with_training_work"(TIMESTAMPTZ) TO app_user;
