-- Organigrama como diagrama (B49, etapa E4): una fila por vista del DC-SGC-001 (la general y una
-- por gerencia). Las cajas y las líneas van en jsonb, validadas por saveOrgChartRequestSchema
-- (packages/contracts/src/core/org-chart.ts); guardar una vista cambia su fila entera con su
-- versión (If-Match) y deja el evento de auditoría. La seguridad por fila separa las empresas.

CREATE TABLE "core_org_charts" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "nodes" JSONB NOT NULL DEFAULT '[]',
    "edges" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "core_org_charts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "core_org_charts_key_check" CHECK ("key" ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
    CONSTRAINT "core_org_charts_title_check" CHECK (char_length(btrim("title")) BETWEEN 3 AND 160),
    CONSTRAINT "core_org_charts_content_check" CHECK (
        jsonb_typeof("nodes") = 'array' AND jsonb_typeof("edges") = 'array'
        AND jsonb_array_length("nodes") <= 400 AND jsonb_array_length("edges") <= 800),
    CONSTRAINT "core_org_charts_version_check" CHECK ("version" > 0)
);

CREATE UNIQUE INDEX "core_org_charts_tenant_id_key_key" ON "core_org_charts"("tenant_id", "key");

ALTER TABLE "core_org_charts" ADD CONSTRAINT "core_org_charts_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "core_org_charts_control_columns"
    BEFORE INSERT OR UPDATE ON "core_org_charts"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

-- La clave de una vista no cambia: el importador la usa para no duplicar.
CREATE FUNCTION "core_keep_org_chart_key"() RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW."key" IS DISTINCT FROM OLD."key" THEN
        RAISE EXCEPTION 'La clave de una vista del organigrama no se puede cambiar'
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "core_org_charts_keep_key"
    BEFORE UPDATE OF "key" ON "core_org_charts"
    FOR EACH ROW EXECUTE FUNCTION "core_keep_org_chart_key"();

ALTER TABLE "core_org_charts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "core_org_charts" FORCE ROW LEVEL SECURITY;
CREATE POLICY "core_org_charts_tenant_isolation" ON "core_org_charts"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON "core_org_charts" TO app_user;
