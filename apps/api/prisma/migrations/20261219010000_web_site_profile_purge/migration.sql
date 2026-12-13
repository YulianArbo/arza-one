-- ADR-028: el borrado definitivo incluye los datos de contacto del sitio de esa empresa.
-- Solo el dueño del esquema puede acceder a las filas de la empresa que se está purgando.
CREATE POLICY "web_site_profiles_purge" ON "web_site_profiles"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
