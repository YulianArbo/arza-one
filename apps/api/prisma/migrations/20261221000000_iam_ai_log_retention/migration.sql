-- arza:contract no borra datos al aplicarse: los DELETE están dentro de iam_purge_access_logs, iam_purge_anonymous_login_attempts y ai_purge_requests, la retención de dos años de sesiones e intentos de ingreso y de tres años del registro de IA (RE-PLT-006 y RE-PLT-008) que el trabajo diario ejecuta; no borra ni cambia objetos que la versión anterior use

-- Excepción al numeral 12.4 del manual («nada se elimina automáticamente sin aprobación»), igual que
-- las cookies (B42, decisión 10): son registros técnicos sin valor documental cuyo plazo fija la
-- política de datos; la Dirección los aprobó el 13/12/2026 al aprobar este cambio. La bitácora de
-- auditoría (ADR-012) no entra aquí: su disposición sigue siendo aprobada.

-- Empresas con sesiones o intentos de ingreso vencidos (dos años).
CREATE FUNCTION "iam_tenants_with_expired_access_logs"(cutoff TIMESTAMPTZ)
    RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT tenant_id FROM iam_sessions WHERE expires_at < cutoff
          UNION
          SELECT tenant_id FROM iam_login_attempts
            WHERE occurred_at < cutoff AND tenant_id IS NOT NULL
          ORDER BY 1 $$;
REVOKE EXECUTE ON FUNCTION "iam_tenants_with_expired_access_logs"(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "iam_tenants_with_expired_access_logs"(TIMESTAMPTZ) TO app_user;

-- La aplicación no tiene DELETE: borra esta función, solo en la empresa de la transacción y solo lo
-- vencido. Una sesión vencida hace más de dos años ya no puede estar activa.
CREATE FUNCTION "iam_purge_access_logs"(cutoff TIMESTAMPTZ)
    RETURNS TABLE ("sessions" INTEGER, "attempts" INTEGER)
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
    AS $$
BEGIN
    IF core_current_tenant_id() IS NULL THEN
        RAISE EXCEPTION 'iam_purge_access_logs requires a tenant';
    END IF;
    DELETE FROM iam_sessions
        WHERE tenant_id = core_current_tenant_id() AND expires_at < cutoff;
    GET DIAGNOSTICS sessions = ROW_COUNT;
    DELETE FROM iam_login_attempts
        WHERE tenant_id = core_current_tenant_id() AND occurred_at < cutoff;
    GET DIAGNOSTICS attempts = ROW_COUNT;
    RETURN NEXT;
END $$;
REVOKE EXECUTE ON FUNCTION "iam_purge_access_logs"(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "iam_purge_access_logs"(TIMESTAMPTZ) TO app_user;

-- Intentos con un correo que no es de ninguna empresa: no tienen empresa en la cual auditarse. Solo
-- el dueño del esquema, por medio de la función, puede borrarlos, y solo los que no tienen empresa.
CREATE POLICY "iam_login_attempts_anonymous_purge" ON "iam_login_attempts"
    FOR DELETE TO migration_user USING ("tenant_id" IS NULL);

CREATE FUNCTION "iam_purge_anonymous_login_attempts"(cutoff TIMESTAMPTZ) RETURNS INTEGER
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
    AS $$
DECLARE
    removed INTEGER;
BEGIN
    DELETE FROM iam_login_attempts WHERE tenant_id IS NULL AND occurred_at < cutoff;
    GET DIAGNOSTICS removed = ROW_COUNT;
    RETURN removed;
END $$;
REVOKE EXECUTE ON FUNCTION "iam_purge_anonymous_login_attempts"(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "iam_purge_anonymous_login_attempts"(TIMESTAMPTZ) TO app_user;

-- Empresas con usos del asistente de más de tres años. La función corre como dueña del esquema, y
-- ai_requests fuerza la seguridad por fila: sin esta política de solo lectura no vería ninguna
-- empresa y el trabajo diario nunca borraría nada. Devuelve solo cuáles empresas, como
-- doc_tenants_with_ready_texts.
CREATE POLICY "ai_requests_retention_lookup" ON "ai_requests"
    FOR SELECT TO migration_user USING (true);

CREATE FUNCTION "ai_tenants_with_expired_requests"(cutoff TIMESTAMPTZ)
    RETURNS SETOF UUID
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
    AS $$ SELECT DISTINCT tenant_id FROM ai_requests WHERE created_at < cutoff ORDER BY 1 $$;
REVOKE EXECUTE ON FUNCTION "ai_tenants_with_expired_requests"(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "ai_tenants_with_expired_requests"(TIMESTAMPTZ) TO app_user;

CREATE FUNCTION "ai_purge_requests"(cutoff TIMESTAMPTZ) RETURNS INTEGER
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
    AS $$
DECLARE
    removed INTEGER;
BEGIN
    IF core_current_tenant_id() IS NULL THEN
        RAISE EXCEPTION 'ai_purge_requests requires a tenant';
    END IF;
    DELETE FROM ai_requests WHERE tenant_id = core_current_tenant_id() AND created_at < cutoff;
    GET DIAGNOSTICS removed = ROW_COUNT;
    RETURN removed;
END $$;
REVOKE EXECUTE ON FUNCTION "ai_purge_requests"(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "ai_purge_requests"(TIMESTAMPTZ) TO app_user;
