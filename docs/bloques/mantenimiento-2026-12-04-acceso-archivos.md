# Mantenimiento: acceso a archivos (lote L0)

- Fecha: 04/12/2026. Aprobado por el propietario («Sí, empiece por L0»).
- Rama `fix/doc-file-access`, desde `main` (`b3887574`).
- **Control de acceso: requiere revisión externa antes de fusionar.**

## Problema

Quien podía leer documentos veía y descargaba todos los archivos de la empresa desde Archivos, incluidos contratos laborales y soportes de descargos. Una prueba lo reprodujo con Dirección, Comercial, Líder técnico, Contador, Calidad y Auditor.

## Qué cambió

- **Archivos** muestra y descarga solo lo que cada persona subió.
- **Plantillas de salida:** quien las administra sigue descargando su Word, aunque lo haya subido otra persona.
- **Historia laboral:** la ficha tiene el botón «Abrir soporte», con el permiso `hr.file.read`. Ruta nueva: `POST /v1/hr/employees/{id}/file/{item}/download-link`.
- **Privacidad:** al editar un encargado se conserva el contrato que subió otra persona.

No hay migraciones ni cambios en los datos.

## Cambio de una prueba existente

La prueba «dirección (lectura de todo) sí obtiene el enlace» exigía el comportamiento inseguro. Se reemplazó por seis pruebas que exigen lo contrario.

## Pendiente: soportes sin botón para abrirlos

Estos soportes solo los puede descargar quien los subió, porque no encontré en su pantalla un botón para abrirlos:

- Finanzas: facturas fiscales, gastos y pagos.
- Compras: cotizaciones y legalización de viajes.
- SST: evidencias y fotos.
- Privacidad: soportes de autorizaciones y contratos de encargados.
- Talento Humano: descargos, ausencias, formación y hojas de vida.

Cada módulo necesita su descarga con su propio permiso.

## Cómo probarlo

1. Con una cuenta de Talento Humano, suba un PDF en Archivos.
2. Con una cuenta Comercial, abra Archivos: el PDF no aparece.
3. Con otra cuenta de Talento Humano, abra la ficha de un colaborador y pulse «Abrir soporte» en un ítem con archivo.

## Comprobaciones

- El problema se reprodujo antes de corregirlo: fallaron las seis pruebas, una por rol.
- Después pasaron las pruebas de integración de archivos, plantillas, contratación, certificados y foto, y la auditoría de rutas.
- Pasaron las pruebas web de Talento Humano, Privacidad, Archivos y formularios.
- Pasaron OpenAPI, tipos, lint de lo modificado, Knip y límites entre módulos.
- **No se ejecutaron** `pnpm check` completo, toda la integración ni el recorrido en el navegador.
