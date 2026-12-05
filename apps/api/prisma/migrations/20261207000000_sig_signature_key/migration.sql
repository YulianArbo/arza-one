-- B50 — Llave de la firma electrónica (decisiones aprobadas el 05/12/2026, ADR-030).
--
-- 1. Cada evento nuevo de la cadena (sig_events) lleva un sello con la llave de la plataforma
--    (`mac`) y el identificador de esa llave (`mac_key_id`). La huella SHA-256 de cada evento no
--    cambia. La regla se agrega NOT VALID: vale para toda fila que se inserte desde ahora y no revisa
--    las anteriores, que no se reescriben (decisión 5). Como todo evento nuevo queda sellado, desde
--    el primer evento sellado de una cadena todos los siguientes lo están (decisión 2).
-- 2. sig_chain_seals: sellos de las cadenas anteriores a este bloque, que hace el comando
--    `pnpm firmas:sellar-cadenas`. Solo se agregan; uno por cadena y por llave.
--
-- La API y el worker de esta versión se despliegan juntos; desde esta migración la base rechaza un
-- evento sin sello, como pide la decisión 2.

ALTER TABLE "sig_events" ADD COLUMN "mac" TEXT, ADD COLUMN "mac_key_id" TEXT;

ALTER TABLE "sig_events"
    ADD CONSTRAINT "sig_events_mac_check" CHECK (
        "mac" IS NOT NULL AND "mac" ~ '^[0-9a-f]{64}$'
        AND "mac_key_id" IS NOT NULL AND "mac_key_id" ~ '^[0-9a-f]{16}$'
    ) NOT VALID;

CREATE TABLE "sig_chain_seals" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "envelope_id" UUID NOT NULL,
    "event_count" INTEGER NOT NULL,
    "last_event_hash" TEXT NOT NULL,
    "key_id" TEXT NOT NULL,
    "mac" TEXT NOT NULL,
    "sealed_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "sig_chain_seals_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sig_chain_seals_tenant_id_envelope_id_key_id_key"
    ON "sig_chain_seals"("tenant_id", "envelope_id", "key_id");

ALTER TABLE "sig_chain_seals"
    ADD CONSTRAINT "sig_chain_seals_tenant_id_fkey" FOREIGN KEY ("tenant_id")
        REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "sig_chain_seals_tenant_id_envelope_id_fkey" FOREIGN KEY ("tenant_id", "envelope_id")
        REFERENCES "sig_envelopes"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "sig_chain_seals_count_check" CHECK ("event_count" > 0),
    ADD CONSTRAINT "sig_chain_seals_hash_check" CHECK (
        "last_event_hash" ~ '^[0-9a-f]{64}$' AND "mac" ~ '^[0-9a-f]{64}$'
        AND "key_id" ~ '^[0-9a-f]{16}$'
    );

-- Solo se agregan; la única excepción es el borrado de la empresa entera (B48).
CREATE TRIGGER "sig_chain_seals_append_only"
    BEFORE UPDATE OR DELETE ON "sig_chain_seals"
    FOR EACH ROW EXECUTE FUNCTION "sig_append_only"();

ALTER TABLE "sig_chain_seals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sig_chain_seals" FORCE ROW LEVEL SECURITY;
CREATE POLICY "sig_chain_seals_tenant_isolation" ON "sig_chain_seals"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "sig_chain_seals_purge" ON "sig_chain_seals"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
-- Solo para sig_tenants_with_unsealed_chains, que corre como dueño del esquema.
CREATE POLICY "sig_chain_seals_system_lookup" ON "sig_chain_seals"
    FOR SELECT TO migration_user USING (true);
CREATE POLICY "sig_events_system_lookup" ON "sig_events"
    FOR SELECT TO migration_user USING (true);

GRANT SELECT, INSERT ON "sig_chain_seals" TO app_user;

-- Empresas con cadenas anteriores al bloque (algún evento sin sello) que aún no tienen el sello de
-- la llave dada, para el comando de sellado. Solo los identificadores de las empresas activas, como
-- las demás funciones *_tenants_with_* (B48).
CREATE FUNCTION "sig_tenants_with_unsealed_chains"(p_key_id TEXT) RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
    AS $$
        SELECT DISTINCT e.tenant_id
          FROM sig_envelopes e
         WHERE e.deleted_at IS NULL
           AND core_tenant_runs_jobs(e.tenant_id)
           AND EXISTS (SELECT 1 FROM sig_events ev
                        WHERE ev.tenant_id = e.tenant_id AND ev.envelope_id = e.id
                          AND ev.mac IS NULL)
           AND NOT EXISTS (SELECT 1 FROM sig_chain_seals s
                            WHERE s.tenant_id = e.tenant_id AND s.envelope_id = e.id
                              AND s.key_id = p_key_id)
    $$;
REVOKE EXECUTE ON FUNCTION "sig_tenants_with_unsealed_chains"(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "sig_tenants_with_unsealed_chains"(TEXT) TO app_user;
