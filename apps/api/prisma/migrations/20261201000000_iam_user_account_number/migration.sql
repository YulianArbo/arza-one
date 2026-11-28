-- Número de cuenta por empresa (B49, etapa E2, decisiones 2 y 3): U-0001 para los internos y
-- C-0001 para los clientes del portal, cada serie por empresa. Las cuentas de servicio no son
-- personas y no llevan número. El número nunca cambia ni se reutiliza, aunque la cuenta se retire.

ALTER TABLE "iam_users" ADD COLUMN "account_number" TEXT;

-- Los consecutivos de cuentas usan prefijos de una letra (U y C); los demás siguen igual.
ALTER TABLE "core_sequences" DROP CONSTRAINT "core_sequences_prefix_check";
ALTER TABLE "core_sequences" ADD CONSTRAINT "core_sequences_prefix_check" CHECK (
    ("yearly" AND "prefix" ~ '^([A-Z]{2,6}|[A-Z]{2,3}-[A-Z]{2,3}-[0-9]{3,8})$')
    OR (NOT "yearly" AND "prefix" ~ '^[A-Z]{2,6}(-[A-Z]{2,6})?$')
    OR (NOT "yearly" AND "key" = 'iam.user.internal' AND "prefix" = 'U')
    OR (NOT "yearly" AND "key" = 'iam.user.portal' AND "prefix" = 'C'));

-- Identificador UUID v7 de los consecutivos que abren esta migración y el disparador (ADR-021).
CREATE FUNCTION "iam_uuid_v7"() RETURNS UUID
    LANGUAGE sql VOLATILE
    AS $$ SELECT encode(set_bit(set_bit(overlay(uuid_send(gen_random_uuid())
              PLACING substring(int8send((extract(epoch FROM clock_timestamp()) * 1000)::BIGINT) FROM 3)
              FROM 1 FOR 6), 52, 1), 53, 1), 'hex')::UUID $$;

-- Código visible: la letra de la serie y el número con al menos cuatro dígitos (U-0007, C-12345).
CREATE FUNCTION "iam_account_code"(p_kind TEXT, p_value BIGINT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE
    AS $$ SELECT CASE p_kind WHEN 'internal' THEN 'U' ELSE 'C' END || '-'
              || CASE WHEN length(p_value::text) >= 4 THEN p_value::text
                      ELSE lpad(p_value::text, 4, '0') END $$;

-- Cuentas existentes: se numeran por fecha de creación dentro de cada empresa, incluidas las
-- retiradas, y cada serie queda lista para seguir después del último número. Cada empresa se
-- trabaja en su propio contexto, como lo haría la API.
DO $$
DECLARE
    company UUID;
BEGIN
    FOR company IN SELECT DISTINCT "tenant_id" FROM "iam_users" LOOP
        PERFORM set_config('app.tenant_id', company::text, true);

        UPDATE "iam_users" AS u
           SET "account_number" = numbered."code"
          FROM (SELECT "id",
                       iam_account_code("kind",
                                        row_number() OVER (PARTITION BY "kind"
                                                           ORDER BY "created_at", "id"))
                       AS "code"
                  FROM "iam_users"
                 WHERE "kind" IN ('internal', 'portal')) AS numbered
         WHERE u."id" = numbered."id";

        INSERT INTO "core_sequences"
               ("id", "tenant_id", "key", "name", "prefix", "year", "yearly", "padding",
                "next_value")
        SELECT iam_uuid_v7(), company, series."key", series."name", series."prefix", 0, false,
               4, 1 + (SELECT count(*) FROM "iam_users" WHERE "kind" = series."kind")
          FROM (VALUES ('iam.user.internal', 'Cuentas internas', 'U', 'internal'),
                       ('iam.user.portal', 'Cuentas del portal', 'C', 'portal'))
               AS series("key", "name", "prefix", "kind")
        ON CONFLICT ("tenant_id", "key", "year") DO NOTHING;
    END LOOP;
    PERFORM set_config('app.tenant_id', '', true);
END;
$$;

-- Reglas: internos con U, portal con C, servicio sin número; único dentro de la empresa.
ALTER TABLE "iam_users" ADD CONSTRAINT "iam_users_account_number_check" CHECK (
    ("kind" = 'internal' AND "account_number" ~ '^U-[0-9]{4,}$')
    OR ("kind" = 'portal' AND "account_number" ~ '^C-[0-9]{4,}$')
    OR ("kind" = 'service' AND "account_number" IS NULL));

CREATE UNIQUE INDEX "iam_users_tenant_id_account_number_key"
    ON "iam_users"("tenant_id", "account_number");

-- El número no cambia nunca.
CREATE FUNCTION "iam_users_keep_account_number"() RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW."account_number" IS DISTINCT FROM OLD."account_number" THEN
        RAISE EXCEPTION 'El número de cuenta no se puede cambiar'
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "iam_users_keep_account_number"
    BEFORE UPDATE OF "account_number" ON "iam_users"
    FOR EACH ROW EXECUTE FUNCTION "iam_users_keep_account_number"();

-- Cada cuenta nueva toma su número en la misma transacción que la crea, del consecutivo de su
-- serie con bloqueo de fila (numeral 13.2): dos altas simultáneas reciben números distintos y, si
-- la transacción se revierte, el número no se gasta. Corre en el contexto de la empresa, con la
-- seguridad por fila activa, como cualquier otra escritura.
CREATE FUNCTION "iam_users_assign_account_number"() RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $$
DECLARE
    series_key TEXT;
    taken INTEGER;
BEGIN
    IF NEW."kind" NOT IN ('internal', 'portal') THEN
        NEW."account_number" := NULL;
        RETURN NEW;
    END IF;
    series_key := 'iam.user.' || NEW."kind";
    INSERT INTO "core_sequences"
           ("id", "tenant_id", "key", "name", "prefix", "year", "yearly", "padding")
    VALUES (iam_uuid_v7(), NEW."tenant_id", series_key,
            CASE NEW."kind" WHEN 'internal' THEN 'Cuentas internas' ELSE 'Cuentas del portal' END,
            CASE NEW."kind" WHEN 'internal' THEN 'U' ELSE 'C' END, 0, false, 4)
    ON CONFLICT ("tenant_id", "key", "year") DO NOTHING;
    UPDATE "core_sequences" SET "next_value" = "next_value" + 1
     WHERE "tenant_id" = NEW."tenant_id" AND "key" = series_key AND "year" = 0
     RETURNING "next_value" - 1 INTO taken;
    NEW."account_number" := iam_account_code(NEW."kind", taken);
    RETURN NEW;
END;
$$;

CREATE TRIGGER "iam_users_assign_account_number"
    BEFORE INSERT ON "iam_users"
    FOR EACH ROW EXECUTE FUNCTION "iam_users_assign_account_number"();
