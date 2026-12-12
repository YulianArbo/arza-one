-- El borrado de una empresa incluye sus organigramas sin desactivar el aislamiento por fila.
CREATE POLICY "core_org_charts_purge" ON "core_org_charts"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
