-- B51, E2: Administración inactiva cuentas desde Usuarios. Sus sesiones se cierran con un motivo
-- propio, distinto del bloqueo y del retiro. Parte de la última definición (core_multi_tenant).
ALTER TABLE "iam_sessions" DROP CONSTRAINT "iam_sessions_revoked_reason_check";
ALTER TABLE "iam_sessions" ADD CONSTRAINT "iam_sessions_revoked_reason_check" CHECK (
    "revoked_reason" IS NULL
    OR "revoked_reason" IN (
        'logout', 'idle', 'password_changed', 'password_reset',
        'remote_revoke', 'mfa_failures', 'mfa_changed', 'mfa_reset', 'account_locked',
        'offboarding', 'tenant_suspended', 'account_deactivated'
    )
);
