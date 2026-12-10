-- B51 E5.2: la solicitud de cambio de un dato protegido trae el valor nuevo, cifrado, y su soporte
-- en PDF (decisiones 36, 37 y 40). Al decidir, el valor se borra (decisión 41); si se aprueba, el
-- cambio queda aplicado en Terceros y la fecha lo dice.
-- Solo expande: la versión anterior sigue funcionando sin leer las columnas nuevas. Las solicitudes
-- abiertas de antes, sin valor, se responden como hasta ahora.

ALTER TABLE "hr_employee_changes"
    ADD COLUMN "new_value" TEXT,
    ADD COLUMN "support_file_id" UUID,
    ADD COLUMN "applied_at" TIMESTAMPTZ(6),
    ADD CONSTRAINT "hr_employee_changes_value_check" CHECK (
        ("status" = 'requested' OR "new_value" IS NULL)
        AND ("new_value" IS NULL OR "field" IN ('name', 'identification', 'bank_account'))
        AND ("applied_at" IS NULL OR ("status" = 'resolved'
            AND "field" IN ('name', 'identification', 'bank_account')))
    );
