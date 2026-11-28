-- Plantilla maestra desde el Word oficial (B49, etapa E3, decisiones 10 y 11): la plantilla de
-- salida guarda de qué versión del documento se copió su Word. El original no cambia.

ALTER TABLE "doc_output_templates" ADD COLUMN "source_version_id" UUID;

ALTER TABLE "doc_output_templates"
    ADD CONSTRAINT "doc_output_templates_tenant_id_source_version_id_fkey"
    FOREIGN KEY ("tenant_id", "source_version_id") REFERENCES "doc_versions"("tenant_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- Una plantilla copiada de un documento es siempre de Word.
ALTER TABLE "doc_output_templates" ADD CONSTRAINT "doc_output_templates_source_check"
    CHECK ("source_version_id" IS NULL OR "engine" = 'docx');

CREATE INDEX "doc_output_templates_tenant_id_source_version_id_idx"
    ON "doc_output_templates"("tenant_id", "source_version_id");

-- El origen de la plantilla no cambia nunca: es la trazabilidad con el documento oficial.
CREATE FUNCTION "doc_keep_output_template_source"() RETURNS TRIGGER
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW."source_version_id" IS DISTINCT FROM OLD."source_version_id" THEN
        RAISE EXCEPTION 'El documento de origen de una plantilla no se puede cambiar'
            USING ERRCODE = 'integrity_constraint_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "doc_output_templates_keep_source"
    BEFORE UPDATE OF "source_version_id" ON "doc_output_templates"
    FOR EACH ROW EXECUTE FUNCTION "doc_keep_output_template_source"();
