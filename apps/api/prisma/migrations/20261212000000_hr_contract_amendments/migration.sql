-- B51 E4.2: prórrogas y otrosíes del contrato laboral (decisiones 20 a 22 y 28 a 31). Cada
-- modificación lleva su PDF, sale a firma del colaborador y de la persona de la Dirección elegida
-- y, cuando todos firman, la plataforma aplica el cambio: nueva fecha de terminación, cargo con
-- salario y banda, o modalidad de trabajo. Guarda los valores anteriores y los nuevos.
-- Solo expande: la versión anterior sigue funcionando sin leer la tabla.

CREATE TABLE "hr_contract_amendments" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    -- Desde cuándo rige el cambio; vacío en la prórroga, que rige al firmarse (decisión 28).
    "effective_on" DATE,
    "new_ends_on" DATE,
    "new_position_id" UUID,
    "new_salary_band" TEXT,
    "new_salary" NUMERIC(18, 2),
    "new_work_mode" TEXT,
    -- Lo que había al aplicar el cambio, para el historial.
    "previous_ends_on" DATE,
    "previous_position_id" UUID,
    "previous_salary_band" TEXT,
    "previous_salary" NUMERIC(18, 2),
    "previous_work_mode" TEXT,
    "status" TEXT NOT NULL DEFAULT 'in_signature',
    "document_id" UUID NOT NULL,
    "envelope_id" UUID,
    "envelope_code" TEXT,
    "company_signer_id" UUID NOT NULL,
    "sign_by" DATE NOT NULL,
    "message" TEXT,
    "signed_file_id" UUID,
    "signed_on" DATE,
    "applied_at" TIMESTAMPTZ(6),
    "closed_reason" TEXT,
    "sent_by" UUID NOT NULL,
    "request_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_contract_amendments_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_contract_amendments_contract_fkey" FOREIGN KEY ("tenant_id", "contract_id")
        REFERENCES "hr_contracts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_contract_amendments_position_fkey" FOREIGN KEY ("tenant_id", "new_position_id")
        REFERENCES "core_positions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_contract_amendments_code_check" CHECK ("code" ~ '^OTR-[0-9]{4}-[0-9]{4,8}$'),
    CONSTRAINT "hr_contract_amendments_kind_check"
        CHECK ("kind" IN ('extension', 'position_salary', 'work_mode')),
    CONSTRAINT "hr_contract_amendments_status_check" CHECK (
        "status" IN ('in_signature', 'signed', 'applied', 'rejected', 'expired', 'cancelled')),
    -- Cada tipo lleva solo sus valores nuevos.
    CONSTRAINT "hr_contract_amendments_values_check" CHECK (
        ("kind" = 'extension' AND "new_ends_on" IS NOT NULL AND "effective_on" IS NULL
            AND "new_position_id" IS NULL AND "new_salary" IS NULL AND "new_work_mode" IS NULL)
        OR ("kind" = 'position_salary' AND "effective_on" IS NOT NULL
            AND "new_position_id" IS NOT NULL AND "new_salary_band" IS NOT NULL
            AND "new_salary" > 0 AND "new_ends_on" IS NULL AND "new_work_mode" IS NULL)
        OR ("kind" = 'work_mode' AND "effective_on" IS NOT NULL
            AND "new_work_mode" IN ('on_site', 'telework', 'home', 'remote')
            AND "new_ends_on" IS NULL AND "new_position_id" IS NULL AND "new_salary" IS NULL)),
    CONSTRAINT "hr_contract_amendments_signature_check"
        CHECK ("status" <> 'in_signature' OR "envelope_id" IS NOT NULL),
    CONSTRAINT "hr_contract_amendments_signed_check" CHECK (
        "status" NOT IN ('signed', 'applied')
        OR ("signed_file_id" IS NOT NULL AND "signed_on" IS NOT NULL)),
    CONSTRAINT "hr_contract_amendments_applied_check"
        CHECK (("status" = 'applied') = ("applied_at" IS NOT NULL)),
    CONSTRAINT "hr_contract_amendments_closed_check"
        CHECK ("status" NOT IN ('rejected', 'cancelled') OR "closed_reason" IS NOT NULL)
);

CREATE UNIQUE INDEX "hr_contract_amendments_tenant_id_id_key"
    ON "hr_contract_amendments"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_contract_amendments_tenant_id_code_key"
    ON "hr_contract_amendments"("tenant_id", "code");
CREATE UNIQUE INDEX "hr_contract_amendments_tenant_id_request_key_key"
    ON "hr_contract_amendments"("tenant_id", "request_key");
CREATE INDEX "hr_contract_amendments_tenant_id_employee_id_idx"
    ON "hr_contract_amendments"("tenant_id", "employee_id");
CREATE INDEX "hr_contract_amendments_tenant_id_status_idx"
    ON "hr_contract_amendments"("tenant_id", "status");
-- Una sola modificación abierta (en firma o firmada sin aplicar) por colaborador (decisión 31).
CREATE UNIQUE INDEX "hr_contract_amendments_one_open"
    ON "hr_contract_amendments"("tenant_id", "employee_id")
    WHERE "status" IN ('in_signature', 'signed') AND "deleted_at" IS NULL;

CREATE TRIGGER "hr_contract_amendments_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_contract_amendments"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_contract_amendments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_contract_amendments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_contract_amendments_tenant_isolation" ON "hr_contract_amendments"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_contract_amendments_purge" ON "hr_contract_amendments"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_contract_amendments" TO app_user;

-- El worker sigue las modificaciones abiertas: la función corre como dueña del esquema y solo
-- dice qué empresas tienen alguna (como prj_tenants_with_acceptances).
CREATE POLICY "hr_contract_amendments_worker_lookup" ON "hr_contract_amendments"
    FOR SELECT TO migration_user USING (true);

CREATE FUNCTION "hr_tenants_with_open_amendments"() RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT DISTINCT tenant_id FROM hr_contract_amendments
          WHERE status IN ('in_signature', 'signed') AND deleted_at IS NULL ORDER BY 1 $$;

REVOKE EXECUTE ON FUNCTION "hr_tenants_with_open_amendments"() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "hr_tenants_with_open_amendments"() TO app_user;

-- Firma electrónica: también las modificaciones del contrato laboral. El módulo de Contratos
-- guarda su identificador y la persona que firma; no lee las tablas hr_. Parte de la definición
-- vigente del B35 (20261115000000).
ALTER TABLE "sig_envelopes" DROP CONSTRAINT "sig_envelopes_source_check";
ALTER TABLE "sig_envelopes"
    ADD CONSTRAINT "sig_envelopes_source_check" CHECK (
        ("source" = 'contract' AND "contract_id" IS NOT NULL AND "amendment_id" IS NULL
            AND "source_id" IS NULL)
        OR ("source" = 'amendment' AND "contract_id" IS NOT NULL AND "amendment_id" IS NOT NULL
            AND "source_id" IS NULL)
        OR ("source" IN ('acceptance', 'asset_loan', 'hr_contract', 'hr_contract_amendment')
            AND "contract_id" IS NULL AND "amendment_id" IS NULL AND "source_id" IS NOT NULL
            AND "party_id" IS NOT NULL));

CREATE UNIQUE INDEX "sig_envelopes_open_hr_amendment_key" ON "sig_envelopes"("tenant_id", "source_id")
    WHERE "status" IN ('draft', 'sent') AND "source" = 'hr_contract_amendment'
        AND "deleted_at" IS NULL;
