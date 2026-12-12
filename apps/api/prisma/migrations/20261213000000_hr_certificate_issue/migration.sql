-- Certificados laborales (B51, E5.1, decisiones 33 a 35): expedición directa por Talento Humano,
-- certificados del personal retirado con el texto en pasado y entrega por correo personal con un
-- enlace de 30 días. La base guarda solo la huella con llave del enlace.

ALTER TABLE "hr_employment_certificates"
    ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'request',
    ADD COLUMN "addressee" TEXT,
    ADD COLUMN "past" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "delivery" TEXT NOT NULL DEFAULT 'account',
    ADD COLUMN "mail_pending" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "mailed_at" TIMESTAMPTZ(6),
    ADD COLUMN "link_token_hash" TEXT,
    ADD COLUMN "link_expires_at" TIMESTAMPTZ(6);

ALTER TABLE "hr_employment_certificates"
    ADD CONSTRAINT "hr_employment_certificates_origin_check" CHECK (
        "origin" IN ('request', 'direct', 'offboarding')
        AND ("origin" = 'request' OR "status" = 'issued')
    ),
    ADD CONSTRAINT "hr_employment_certificates_addressee_check" CHECK (
        "addressee" IS NULL OR char_length("addressee") BETWEEN 3 AND 160
    ),
    ADD CONSTRAINT "hr_employment_certificates_delivery_check" CHECK (
        "delivery" IN ('account', 'email')
        AND ("delivery" = 'email' OR ("mail_pending" = false AND "mailed_at" IS NULL
            AND "link_token_hash" IS NULL AND "link_expires_at" IS NULL))
        AND ("mail_pending" = false OR "status" = 'issued')
        AND (("link_token_hash" IS NULL) = ("link_expires_at" IS NULL))
        AND ("link_token_hash" IS NULL OR "mailed_at" IS NOT NULL OR "mail_pending" = true)
    );

CREATE UNIQUE INDEX "hr_employment_certificates_link_token_hash_key"
    ON "hr_employment_certificates"("link_token_hash");

-- El worker busca las empresas con correos por enviar; la página pública, el certificado de un
-- enlace. Las dos funciones devuelven solo identificadores.
-- Las dos funciones corren como dueñas del esquema: el worker solo sabe qué empresas tienen
-- correos pendientes y el enlace solo encuentra su certificado (como hr_contract_amendments).
CREATE POLICY "hr_employment_certificates_worker_lookup" ON "hr_employment_certificates"
    FOR SELECT TO migration_user USING (true);

CREATE FUNCTION "hr_tenants_with_certificate_mail"() RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT DISTINCT tenant_id FROM hr_employment_certificates
          WHERE mail_pending AND deleted_at IS NULL ORDER BY 1 $$;

CREATE FUNCTION "hr_find_certificate_link"(p_token_hash TEXT)
    RETURNS TABLE (certificate_id UUID, tenant_id UUID)
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
    AS $$ SELECT c.id, c.tenant_id FROM hr_employment_certificates c
          WHERE c.link_token_hash = p_token_hash AND c.deleted_at IS NULL $$;

REVOKE EXECUTE ON FUNCTION "hr_tenants_with_certificate_mail"() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION "hr_find_certificate_link"(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "hr_tenants_with_certificate_mail"() TO app_user;
GRANT EXECUTE ON FUNCTION "hr_find_certificate_link"(TEXT) TO app_user;
