-- Vitrina inmersiva (E4, 12/2026): datos de la empresa en el sitio público, editables desde la
-- plataforma. Uno por empresa. La razón social, el NIT y la dirección vienen de la empresa y de su
-- sede principal; aquí solo van el teléfono, WhatsApp, el correo, el horario y las redes sociales.
CREATE TABLE "web_site_profiles" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "phone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "hours" TEXT,
    "facebook" TEXT,
    "instagram" TEXT,
    "x" TEXT,
    "linkedin" TEXT,
    "youtube" TEXT,
    "tiktok" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "web_site_profiles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "web_site_profiles_social_https_check" CHECK (
        COALESCE("facebook", 'https://') LIKE 'https://%'
        AND COALESCE("instagram", 'https://') LIKE 'https://%'
        AND COALESCE("x", 'https://') LIKE 'https://%'
        AND COALESCE("linkedin", 'https://') LIKE 'https://%'
        AND COALESCE("youtube", 'https://') LIKE 'https://%'
        AND COALESCE("tiktok", 'https://') LIKE 'https://%'
    )
);

CREATE UNIQUE INDEX "web_site_profiles_tenant_id_key" ON "web_site_profiles"("tenant_id");
CREATE UNIQUE INDEX "web_site_profiles_tenant_id_id_key" ON "web_site_profiles"("tenant_id", "id");

ALTER TABLE "web_site_profiles" ADD CONSTRAINT "web_site_profiles_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "web_site_profiles_control_columns" BEFORE INSERT OR UPDATE ON "web_site_profiles"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "web_site_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "web_site_profiles" FORCE ROW LEVEL SECURITY;
CREATE POLICY "web_site_profiles_tenant_isolation" ON "web_site_profiles"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON "web_site_profiles" TO app_user;
