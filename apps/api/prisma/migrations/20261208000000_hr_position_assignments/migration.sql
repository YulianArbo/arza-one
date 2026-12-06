-- B51 E1: ficha del personal que ya trabaja y cargos con historial.
--
-- 1. hr_employees.origin distingue la ficha que nace de una candidatura con firma (hiring) de la
--    ficha del personal que ya trabajaba al llegar la plataforma (existing).
-- 2. hr_contracts admite el estado «registered»: contrato vigente firmado fuera de la plataforma.
--    Solo lo usa la ficha «existing»; su PDF es opcional y no tiene sobre de firma.
-- 3. hr_position_assignments guarda cada asignación de cargo: principal o adicional, con fechas y
--    motivo. Un solo cargo principal vigente por colaborador. hr_employees.position_id sigue
--    siendo el cargo principal vigente, para los lectores que ya existen.
-- 4. hr_position_reviews lista las fichas cuyo cargo no coincidía con el de la cuenta al migrar.
--    Rige el de la ficha; Talento Humano lo confirma o lo cambia.
-- 5. iam_users.position_managed marca las cuentas cuyo cargo administra Talento Humano.

ALTER TABLE "hr_employees" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'hiring';
ALTER TABLE "hr_employees"
    ADD CONSTRAINT "hr_employees_origin_check" CHECK ("origin" IN ('hiring', 'existing'));

ALTER TABLE "hr_contracts" ALTER COLUMN "sign_by" DROP NOT NULL;
ALTER TABLE "hr_contracts" ALTER COLUMN "company_signer_id" DROP NOT NULL;
ALTER TABLE "hr_contracts" DROP CONSTRAINT "hr_contracts_status_check";
ALTER TABLE "hr_contracts"
    ADD CONSTRAINT "hr_contracts_status_check"
    CHECK ("status" IN ('preparing', 'in_signature', 'signed', 'cancelled', 'registered'));
ALTER TABLE "hr_contracts"
    ADD CONSTRAINT "hr_contracts_registered_check" CHECK (
        ("status" = 'registered' AND "envelope_id" IS NULL)
        OR ("status" <> 'registered' AND "sign_by" IS NOT NULL AND "company_signer_id" IS NOT NULL)
    );

-- Vincular exige el contrato laboral firmado (ficha 17.13). La ficha del personal que ya trabajaba
-- se activa con su contrato registrado.
CREATE OR REPLACE FUNCTION "hr_require_signed_contract"() RETURNS TRIGGER
    LANGUAGE plpgsql SET search_path = public
    AS $$
BEGIN
    IF NEW."status" = 'active' AND NOT EXISTS (
        SELECT 1 FROM "hr_contracts" c
        WHERE c."tenant_id" = NEW."tenant_id" AND c."employee_id" = NEW."id"
          AND c."deleted_at" IS NULL
          AND (
              (c."status" = 'signed' AND c."document_id" IS NOT NULL)
              OR (c."status" = 'registered' AND NEW."origin" = 'existing')
          )
    ) THEN
        RAISE EXCEPTION 'hr_employees: vincular exige el contrato laboral firmado'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TABLE "hr_position_assignments" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    "position_id" UUID NOT NULL,
    "kind" TEXT NOT NULL CHECK ("kind" IN ('primary', 'additional')),
    "starts_on" DATE NOT NULL,
    "ends_on" DATE,
    "reason" TEXT NOT NULL,
    "end_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_position_assignments_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_position_assignments_position_fkey" FOREIGN KEY ("tenant_id", "position_id")
        REFERENCES "core_positions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_position_assignments_dates_check" CHECK ("ends_on" IS NULL OR "ends_on" >= "starts_on"),
    CONSTRAINT "hr_position_assignments_end_check" CHECK (("ends_on" IS NULL) = ("end_reason" IS NULL))
);

CREATE UNIQUE INDEX "hr_position_assignments_tenant_id_id_key"
    ON "hr_position_assignments"("tenant_id", "id");
CREATE INDEX "hr_position_assignments_tenant_id_employee_id_starts_on_idx"
    ON "hr_position_assignments"("tenant_id", "employee_id", "starts_on");
CREATE INDEX "hr_position_assignments_tenant_id_position_id_idx"
    ON "hr_position_assignments"("tenant_id", "position_id");
-- Un solo cargo principal vigente por colaborador.
CREATE UNIQUE INDEX "hr_position_assignments_one_primary"
    ON "hr_position_assignments"("tenant_id", "employee_id")
    WHERE "kind" = 'primary' AND "ends_on" IS NULL AND "deleted_at" IS NULL;
-- El mismo cargo no se asigna dos veces a la vez.
CREATE UNIQUE INDEX "hr_position_assignments_one_open_position"
    ON "hr_position_assignments"("tenant_id", "employee_id", "position_id")
    WHERE "ends_on" IS NULL AND "deleted_at" IS NULL;

CREATE TRIGGER "hr_position_assignments_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_position_assignments"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_position_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_position_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_position_assignments_tenant_isolation" ON "hr_position_assignments"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_position_assignments_purge" ON "hr_position_assignments"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_position_assignments" TO app_user;

CREATE TABLE "hr_position_reviews" (
    "id" UUID NOT NULL PRIMARY KEY,
    "tenant_id" UUID NOT NULL REFERENCES "core_tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "employee_id" UUID NOT NULL,
    -- Cargo que tenía la cuenta antes de migrar; null si no tenía.
    "account_position_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'open' CHECK ("status" IN ('open', 'confirmed')),
    "confirmed_by" UUID,
    "confirmed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deleted_at" TIMESTAMPTZ(6),
    CONSTRAINT "hr_position_reviews_employee_fkey" FOREIGN KEY ("tenant_id", "employee_id")
        REFERENCES "hr_employees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "hr_position_reviews_confirmation_check" CHECK (
        ("status" = 'confirmed') = ("confirmed_by" IS NOT NULL AND "confirmed_at" IS NOT NULL)
        AND ("status" = 'confirmed' OR ("confirmed_by" IS NULL AND "confirmed_at" IS NULL))
    )
);

CREATE UNIQUE INDEX "hr_position_reviews_tenant_id_id_key" ON "hr_position_reviews"("tenant_id", "id");
CREATE UNIQUE INDEX "hr_position_reviews_one_open"
    ON "hr_position_reviews"("tenant_id", "employee_id")
    WHERE "status" = 'open' AND "deleted_at" IS NULL;

CREATE TRIGGER "hr_position_reviews_control_columns"
    BEFORE INSERT OR UPDATE ON "hr_position_reviews"
    FOR EACH ROW EXECUTE FUNCTION "core_set_control_columns"();

ALTER TABLE "hr_position_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hr_position_reviews" FORCE ROW LEVEL SECURITY;
CREATE POLICY "hr_position_reviews_tenant_isolation" ON "hr_position_reviews"
    USING ("tenant_id" = core_current_tenant_id())
    WITH CHECK ("tenant_id" = core_current_tenant_id());
CREATE POLICY "hr_position_reviews_purge" ON "hr_position_reviews"
    FOR ALL TO migration_user USING ("tenant_id" = core_purging_tenant());
GRANT SELECT, INSERT, UPDATE ON "hr_position_reviews" TO app_user;

ALTER TABLE "iam_users" ADD COLUMN "position_managed" BOOLEAN NOT NULL DEFAULT false;

-- Identificador UUID v7 de las filas que crea esta migración (ADR-021).
CREATE FUNCTION pg_temp.hr_uuid_v7() RETURNS UUID
    LANGUAGE sql VOLATILE
    AS $$ SELECT encode(set_bit(set_bit(overlay(uuid_send(gen_random_uuid())
              PLACING substring(int8send((extract(epoch FROM clock_timestamp()) * 1000)::BIGINT) FROM 3)
              FROM 1 FOR 6), 52, 1), 53, 1), 'hex')::UUID $$;

-- Datos, empresa por empresa en su propio contexto, como lo haría la API.
DO $$
DECLARE
    company UUID;
BEGIN
    FOR company IN SELECT DISTINCT "tenant_id" FROM "hr_employees" LOOP
        PERFORM set_config('app.tenant_id', company::text, true);

        -- El cargo actual de cada ficha activa o retirada pasa a ser su cargo principal.
        INSERT INTO "hr_position_assignments"
            ("id", "tenant_id", "employee_id", "position_id", "kind", "starts_on", "ends_on",
             "reason", "end_reason")
        SELECT pg_temp.hr_uuid_v7(), e."tenant_id", e."id", e."position_id", 'primary',
               e."hire_date", e."termination_date",
               'Cargo registrado antes del historial de cargos',
               CASE WHEN e."termination_date" IS NULL THEN NULL ELSE 'Retiro' END
          FROM "hr_employees" e
         WHERE e."tenant_id" = company
           AND e."status" IN ('active', 'terminated') AND e."deleted_at" IS NULL
           AND EXISTS (SELECT 1 FROM "core_positions" p
                        WHERE p."tenant_id" = e."tenant_id" AND p."id" = e."position_id");

        -- Fichas activas cuyo cargo no coincide con el de su cuenta: quedan por confirmar.
        INSERT INTO "hr_position_reviews" ("id", "tenant_id", "employee_id", "account_position_id")
        SELECT pg_temp.hr_uuid_v7(), e."tenant_id", e."id", u."position_id"
          FROM "hr_employees" e
          JOIN "iam_users" u ON u."tenant_id" = e."tenant_id" AND u."id" = e."user_id"
         WHERE e."tenant_id" = company
           AND e."status" = 'active' AND e."deleted_at" IS NULL
           AND u."position_id" IS DISTINCT FROM e."position_id";

        -- Rige el cargo de la ficha, y Talento Humano administra el cargo de esas cuentas.
        UPDATE "iam_users" u
           SET "position_id" = e."position_id", "position_managed" = true
          FROM "hr_employees" e
         WHERE e."tenant_id" = company AND u."tenant_id" = company AND e."user_id" = u."id"
           AND e."status" = 'active' AND e."deleted_at" IS NULL
           AND EXISTS (SELECT 1 FROM "core_positions" p
                        WHERE p."tenant_id" = e."tenant_id" AND p."id" = e."position_id");
    END LOOP;
    PERFORM set_config('app.tenant_id', '', true);
END;
$$;
