-- B51 E3: foto del colaborador puesta por Talento Humano, independiente de la foto de la cuenta
-- (decisión 17). Guarda el archivo de la gestión documental que pasó el antivirus.
-- Solo expande: la versión anterior sigue funcionando sin leer la columna.

ALTER TABLE "hr_employees" ADD COLUMN "photo_file_id" UUID;
