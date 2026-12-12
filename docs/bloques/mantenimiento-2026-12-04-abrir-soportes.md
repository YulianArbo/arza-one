# Mantenimiento: abrir los soportes desde su registro

- Fecha: 04/12/2026. Plan aprobado por el propietario («Sí, apruebo»).
- Complementa el lote L0 (`fix/doc-file-access`), que limita Archivos a lo que cada persona subió.
- **Control de acceso: requiere revisión externa antes de fusionar.**

## Qué cambió

Cada registro con archivo tiene un botón para abrirlo. El enlace vence a los cinco minutos y queda en la auditoría (`doc.file.download_link`). El archivo sale siempre del registro: la ruta nunca recibe un identificador de archivo.

| Módulo         | Soportes                                                   | Permiso                                           |
| -------------- | ---------------------------------------------------------- | ------------------------------------------------- |
| Finanzas       | Factura fiscal, notas crédito y recaudos                   | `finance.invoice.read`                            |
| Finanzas       | Gastos                                                     | `finance.ledger.read`                             |
| Compras        | Cotizaciones y gastos de viaje                             | `purchase.read`                                   |
| SST            | Evidencias del plan y de los estándares; fotos de reportes | `sst.read`                                        |
| SST            | Fotos de incidentes y accidentes (pueden mostrar lesiones) | `sst.incident.investigate`                        |
| Privacidad     | Soportes de autorizaciones                                 | `privacy.consent.read`, con su límite a lo propio |
| Privacidad     | Contratos de encargados                                    | `privacy.processor.manage`                        |
| Talento Humano | Hojas de vida, formación y procesos disciplinarios         | El de gestión de cada registro                    |
| Talento Humano | Soportes de ausencias                                      | `hr.leave.approve`                                |

Abrir un documento disciplinario también deja la consulta del caso (`hr.disciplinary.read`). El detalle de la factura ahora incluye sus recaudos. No hay migraciones.

## Pendiente

En estos casos el botón no aparece en los registros creados desde la pantalla, porque esta no permite adjuntar el archivo: recaudos, ausencias, formación, hojas de vida y estándares de SST. En descargos se pide pegar un identificador que Archivos no muestra.

## Cómo probarlo

1. Con una cuenta de Finanzas, registre un gasto con su soporte.
2. Con una cuenta del Contador, abra Finanzas › Gastos y pulse «Abrir soporte»: se descarga.
3. Con una cuenta Comercial, la pantalla de Gastos no muestra ese gasto ni su botón.

## Comprobaciones

- Tipos (`tsc`) de la API y de la web: sin errores.
- Prueba de OpenAPI: en verde con el `openapi.json` regenerado.
- Recorrido de auditoría de rutas de escritura más las pruebas de soportes: 606 de 606 en verde.
- Pruebas de integración de Finanzas, Compras, SST, Privacidad y Talento Humano: 224 de 224 en verde.
- Pruebas de pantalla: en verde, incluidas las 4 nuevas de `support-button.test.tsx`.
- Analizador (eslint) sobre los archivos cambiados, límites entre módulos y knip: sin errores.
- No ejecutado en este equipo: `pnpm check` completo, el analizador sobre todo el repositorio y las pruebas e2e. El equipo tiene 7,4 GB de RAM y el analizador completo junto con la base de datos la agota. Deben confirmarse en CI antes de unir el cambio.
