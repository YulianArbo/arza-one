-- Formularios y listas (ajuste del 22/12/2026, etapa 2). Solo expande: todas las columnas son
-- opcionales y la versión anterior no las lee ni las escribe.

-- Ubicación del tercero. municipality_code es el código DANE; la lista de municipios y barrios
-- viaja con la plataforma y no es una tabla. Una dirección queda en un barrio o en una vereda.
ALTER TABLE "pty_parties"
    ADD COLUMN "municipality_code" TEXT,
    ADD COLUMN "zone" TEXT,
    ADD COLUMN "neighborhood" TEXT,
    ADD COLUMN "rural_area" TEXT,
    ADD CONSTRAINT "pty_parties_municipality_code_check"
        CHECK ("municipality_code" ~ '^[0-9]{5}$'),
    ADD CONSTRAINT "pty_parties_neighborhood_or_rural_area_check"
        CHECK ("neighborhood" IS NULL OR "rural_area" IS NULL);

-- De dónde sale una lista oficial (EPS, ARL, fondos, cajas, bancos) y los datos de cada entidad.
ALTER TABLE "core_catalogs"
    ADD COLUMN "source" TEXT,
    ADD COLUMN "source_date" DATE;
ALTER TABLE "core_catalog_items" ADD COLUMN "details" JSONB;

-- «Otro, ¿cuál?»: el detalle de quien elige «Otro». Lo exige la API; los registros anteriores
-- quedan sin él.
ALTER TABLE "crm_leads" ADD COLUMN "other_detail" TEXT;
ALTER TABLE "crm_campaigns" ADD COLUMN "other_detail" TEXT;
ALTER TABLE "ast_assets" ADD COLUMN "other_detail" TEXT;
ALTER TABLE "hr_candidates" ADD COLUMN "other_detail" TEXT;
ALTER TABLE "prj_projects" ADD COLUMN "other_detail" TEXT;
