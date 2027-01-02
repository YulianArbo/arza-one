# ADR-031: Ver archivos en el navegador sin descargarlos

- Estado: aceptada
- Fecha: 01/01/2027
- Aprobó: Director General (plan del bloque B54, etapa 2). La revisión externa de seguridad está pendiente y es requisito para desplegar.

## Contexto

Hasta ahora todo archivo salía como adjunto (numeral 15.5 del manual, control «Carga de archivos
maliciosos»; B14). Para leer un contrato o un soporte había que descargarlo primero. El propietario
pidió que los documentos se abran en una pestaña nueva y que solo «Descargar» y «Exportar» guarden
el archivo en el equipo.

## Decisión

La llave del enlace temporal sirve también en `GET /v1/files/views/{llave}`. Esa ruta entrega en
línea solo PDF, PNG, JPEG y WebP; Word y Excel salen como copia en PDF hecha en ese momento por
Gotenberg, que no se guarda. «Descargar» sigue por `GET /v1/files/downloads/{llave}`, siempre como
adjunto.

Controles que se conservan o se agregan:

- El permiso se revisa al pedir el enlace, que vence a los cinco minutos.
- Solo se muestran archivos que pasaron el antivirus y la revisión del tipo por su contenido.
- El tipo que se entrega es el revisado, nunca el que sugiere el nombre: un PDF llamado «x.html» se
  abre como PDF.
- Cabeceras `nosniff`, `no-store`, `no-referrer`, `frame-ancestors 'none'` y una política de
  contenido que no deja cargar ni ejecutar nada.
- La pestaña nueva no puede manejar la de ARZA ONE (`opener` vacío).
- La auditoría distingue `doc.file.view` de `doc.file.download`.

## Alternativas consideradas

- **Traer el archivo y mostrarlo desde la memoria del navegador (`blob:`)**: el contenido queda en el
  origen de la aplicación, donde está la sesión. Se usa solo en las páginas públicas del cliente, con
  PDF que genera la plataforma, porque su llave no puede ir en una dirección.
- **Guardar una copia en PDF de cada Word y Excel**: más rápido al abrir, pero duplica datos
  personales que también habría que retener y eliminar. Descartada.
- **Abrir Word y Excel con un visor de terceros**: saca documentos de la empresa a otro proveedor.
  Descartada.

## Consecuencias

La API habla con Gotenberg (`GOTENBERG_URL`), que antes solo usaba el worker. Un Word largo puede
tardar varios segundos en abrir; si no se logra convertir en 60 segundos, la pestaña pide
descargarlo. La dirección de la pestaña deja de servir a los cinco minutos.

## Cumplimiento

`apps/api/test/int/doc/file-views.int.test.ts` y
`apps/api/src/modules/doc/interface/file-view-response.test.ts`.
