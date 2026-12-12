-- B49 E6 — Proyectos y Noticias del sitio público (M17, decisiones 1 a 6 de E6 aprobadas el
-- 02/12/2026). Una sola tabla con dos clases de contenido: borrador → en revisión → aprobado →
-- publicado → retirado. Nadie aprueba lo que redactó; un proyecto de un cliente no se aprueba sin
-- su autorización (cliente, fecha y documento firmado); la publicación puede quedar programada y
-- antes de esa fecha no se ve. Solo expande: la versión anterior sigue funcionando.

CREATE TABLE "web_entries" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 100,
    "image_file_id" UUID,
    "image_alt" TEXT,
    "client_party_id" UUID,
    "client_authorized_on" DATE,
    "client_authorization_file_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "drafted_by" UUID,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "withdrawn_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "web_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "web_entries_kind_check" CHECK ("kind" IN ('project', 'news')),
    CONSTRAINT "web_entries_slug_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT "web_entries_status_check" CHECK (
        "status" IN ('draft', 'in_review', 'approved', 'published', 'withdrawn')
    ),
    -- Decisión 4: solo las noticias tienen categoría, y siempre la tienen.
    CONSTRAINT "web_entries_category_check" CHECK (
        ("kind" = 'news' AND "category" IN ('update', 'event', 'offer', 'publication'))
        OR ("kind" = 'project' AND "category" IS NULL)
    ),
    -- Decisión 6: la imagen siempre lleva su texto alternativo.
    CONSTRAINT "web_entries_image_alt_check" CHECK (
        "image_file_id" IS NULL OR length(btrim(coalesce("image_alt", ''))) > 0
    ),
    -- Decisión 3: el cliente solo en proyectos; aprobado o publicado, con su autorización completa.
    CONSTRAINT "web_entries_client_kind_check" CHECK ("kind" = 'project' OR "client_party_id" IS NULL),
    CONSTRAINT "web_entries_client_authorization_check" CHECK (
        "client_party_id" IS NULL
        OR "status" IN ('draft', 'in_review')
        OR ("client_authorized_on" IS NOT NULL AND "client_authorization_file_id" IS NOT NULL)
    ),
    -- Decisión 2: nadie aprueba lo que redactó.
    CONSTRAINT "web_entries_independence_check" CHECK (
        "approved_by" IS NULL OR "drafted_by" IS NULL OR "approved_by" <> "drafted_by"
    ),
    CONSTRAINT "web_entries_approved_check" CHECK (
        "status" IN ('draft', 'in_review') OR ("approved_by" IS NOT NULL AND "approved_at" IS NOT NULL)
    ),
    CONSTRAINT "web_entries_published_check" CHECK (
        "status" NOT IN ('published', 'withdrawn') OR "published_at" IS NOT NULL
    ),
    CONSTRAINT "web_entries_withdrawn_check" CHECK (("status" = 'withdrawn') = ("withdrawn_at" IS NOT NULL))
);

CREATE UNIQUE INDEX "web_entries_tenant_id_id_key" ON "web_entries"("tenant_id", "id");
CREATE UNIQUE INDEX "web_entries_tenant_id_kind_slug_key" ON "web_entries"("tenant_id", "kind", "slug");
CREATE INDEX "web_entries_tenant_id_kind_status_published_at_idx"
    ON "web_entries"("tenant_id", "kind", "status", "published_at");

ALTER TABLE "web_entries" ADD CONSTRAINT "web_entries_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "web_entries_control_columns" BEFORE INSERT OR UPDATE ON "web_entries"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "web_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "web_entries" FORCE ROW LEVEL SECURITY;
CREATE POLICY "web_entries_tenant_isolation" ON "web_entries"
    USING ("tenant_id" = core_current_tenant_id()) WITH CHECK ("tenant_id" = core_current_tenant_id());

GRANT SELECT, INSERT, UPDATE ON "web_entries" TO app_user;

-- El borrado de una empresa incluye sus proyectos y noticias sin desactivar el aislamiento por fila.
CREATE POLICY "web_entries_purge" ON "web_entries"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());

-- Decisión 6: la imagen principal también puede ser WebP. Se conservan los tipos de B14.
ALTER TABLE "doc_files" DROP CONSTRAINT "doc_files_mime_type_check";
ALTER TABLE "doc_files"
    ADD CONSTRAINT "doc_files_mime_type_check" CHECK ("mime_type" IN (
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
