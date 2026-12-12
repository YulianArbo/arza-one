-- ADR-028: el borrado definitivo incluye el catálogo, las faltas imputadas y las pruebas.
-- Solo el dueño del esquema puede ver y borrar las filas de la empresa que se está purgando.
CREATE POLICY "hr_disciplinary_faults_purge" ON "hr_disciplinary_faults"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
CREATE POLICY "hr_disciplinary_case_faults_purge" ON "hr_disciplinary_case_faults"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
CREATE POLICY "hr_disciplinary_evidence_purge" ON "hr_disciplinary_evidence"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
