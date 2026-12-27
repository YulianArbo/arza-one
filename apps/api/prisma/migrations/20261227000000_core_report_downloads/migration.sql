-- B52, etapa 6: historial de descargas de los reportes. Solo se agrega: ni la aplicación cambia o
-- borra una descarga. Solo expande: la versión anterior sigue funcionando.

CREATE TABLE "core_report_downloads" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "report_key" TEXT NOT NULL CHECK ("report_key" ~ '^[a-z_]{3,40}$'),
    "format" TEXT NOT NULL CHECK ("format" IN ('xlsx', 'csv')),
    "filters" TEXT NOT NULL,
    "row_count" INTEGER NOT NULL CHECK ("row_count" >= 0),
    "downloaded_by" UUID NOT NULL,
    "downloaded_at" TIMESTAMPTZ(6) NOT NULL
);

CREATE INDEX "core_report_downloads_tenant_id_report_key_downloaded_at_idx"
    ON "core_report_downloads"("tenant_id", "report_key", "downloaded_at");

ALTER TABLE "core_report_downloads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core_report_downloads" FORCE ROW LEVEL SECURITY;
CREATE POLICY "core_report_downloads_tenant_isolation" ON "core_report_downloads"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
-- ADR-028: el borrado definitivo de la empresa incluye el historial.
CREATE POLICY "core_report_downloads_purge" ON "core_report_downloads"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT ON "core_report_downloads" TO app_user;
