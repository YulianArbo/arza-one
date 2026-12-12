CREATE TABLE "hr_employee_changes" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "field" TEXT NOT NULL CHECK ("field" IN ('name', 'identification', 'bank_account', 'position', 'salary')),
    "status" TEXT NOT NULL DEFAULT 'requested' CHECK ("status" IN ('requested', 'resolved', 'rejected')),
    "reason" TEXT NOT NULL,
    "response" TEXT,
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_employee_changes_tenant_id_employee_id_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_employee_changes_decision_check" CHECK (
        ("status" = 'requested' AND "response" IS NULL AND "decided_by" IS NULL AND "decided_at" IS NULL)
        OR ("status" <> 'requested' AND "response" IS NOT NULL AND "decided_by" IS NOT NULL AND "decided_at" IS NOT NULL)
    )
);

CREATE INDEX "hr_employee_changes_tenant_id_employee_id_created_at_idx"
    ON "hr_employee_changes"("tenant_id", "employee_id", "created_at");
CREATE UNIQUE INDEX "hr_employee_changes_one_pending"
    ON "hr_employee_changes"("tenant_id", "employee_id", "field")
    WHERE "status" = 'requested' AND "deleted_at" IS NULL;

CREATE TRIGGER "hr_employee_changes_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_employee_changes"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_employee_changes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_employee_changes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_employee_changes_tenant_isolation" ON "hr_employee_changes"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_employee_changes_purge" ON "hr_employee_changes"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_employee_changes" TO app_user;
