CREATE TABLE "ai_site_daily_quotas" (
    "tenant_id" UUID PRIMARY KEY REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "day" DATE NOT NULL,
    "reserved" INTEGER NOT NULL CHECK ("reserved" > 0)
);

ALTER TABLE "ai_site_daily_quotas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_site_daily_quotas" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ai_site_daily_quotas_tenant_isolation" ON "ai_site_daily_quotas"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "ai_site_daily_quotas_purge" ON "ai_site_daily_quotas"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());

GRANT SELECT, INSERT, UPDATE ON "ai_site_daily_quotas" TO app_user;
