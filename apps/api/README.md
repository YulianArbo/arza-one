# @arza/api

API del backend de ARZA ONE (NestJS 11). Es el único componente que escribe en la base de datos
(capítulo 8.2). Este documento describe la plataforma transversal: la cadena de petición (B02),
la base de datos con contexto de empresa y seguridad por fila (B03), Valkey con las colas de
trabajos (B06) y la identidad (B08). Los módulos se agregan en `src/modules/`.

## Cómo se ejecuta

| Comando                                                          | Qué hace                                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm --filter @arza/api dev`                                    | Arranca la API en http://localhost:4000; al guardar un cambio se recompila y reinicia sola  |
| `pnpm --filter @arza/api start`                                  | Arranca la versión ya compilada (`dist/`)                                                   |
| `pnpm --filter @arza/api test`                                   | Pruebas unitarias y de la cadena de petición con cobertura                                  |
| `pnpm --filter @arza/api test -u`                                | Regenera `openapi.json` después de cambiar un contrato                                      |
| `pnpm test:int`                                                  | Pruebas con PostgreSQL y Valkey reales (requiere Docker)                                    |
| `pnpm db:migrate`                                                | Aplica las migraciones pendientes, como `migration_user`                                    |
| `pnpm db:seed`                                                   | Datos semilla en todas las empresas no cerradas; idempotente                                |
| `pnpm db:seed:demo`                                              | Semilla más dos empresas ficticias; nunca en producción (`pnpm infra:up` la carga en local) |
| `pnpm --filter @arza/api db:generate`                            | Regenera el cliente de Prisma tras cambiar el modelo                                        |
| `pnpm iam:invitar --empresa demo-uno --correo ana@demo-uno.test` | Invita a una persona (B08); ver «Identidad»                                                 |
| `pnpm iam:reiniciar-segundo-factor --correo ana@demo-uno.test`   | Reinicia el segundo factor de quien perdió el celular y los códigos (B09)                   |

Las variables de entorno se leen del archivo `.env` de la raíz del proyecto (ver `.env.example`).
Los servicios locales se encienden con `pnpm infra:up` ([guía](../../docs/runbooks/entorno-local.md)).

## Puntos de la API

| Ruta                                                                                                                           | Acceso                                                                                        | Respuesta                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                                                                                                                  | Público                                                                                       | 200 si la base de datos, las colas y los archivos responden; 503 si alguno no. Sin límite de peticiones (ver «Límite de peticiones»)                                                                                                                     |
| `GET /version`                                                                                                                 | Público                                                                                       | Versión, ambiente (`local`, `staging`, `production`) y commit                                                                                                                                                                                            |
| `GET /api/docs`                                                                                                                | Público                                                                                       | Documentación interactiva. Solo en local y pruebas; no existe en producción                                                                                                                                                                              |
| `GET /api/docs/openapi.json`                                                                                                   | Público                                                                                       | El mismo documento en formato OpenAPI 3.1                                                                                                                                                                                                                |
| `POST /v1/auth/login`                                                                                                          | Público                                                                                       | Inicia sesión; entrega la cookie y el código antifalsificación. Mismo mensaje exista o no el correo                                                                                                                                                      |
| `POST /v1/auth/mfa/verify`                                                                                                     | A medias                                                                                      | Segundo paso: código de la aplicación o de recuperación. Completa la sesión con una llave nueva                                                                                                                                                          |
| `POST /v1/auth/mfa/setup`                                                                                                      | A medias                                                                                      | Empieza a configurar el segundo factor: secreto y dirección para el QR (15 minutos para confirmar)                                                                                                                                                       |
| `POST /v1/auth/mfa/setup/confirm`                                                                                              | A medias                                                                                      | Confirma con el primer código y entrega los diez códigos de recuperación (una sola vez)                                                                                                                                                                  |
| `POST /v1/auth/reauthenticate`                                                                                                 | Sesión                                                                                        | «Confirme que es usted»: contraseña y código. Vale 30 minutos para las acciones de alto riesgo                                                                                                                                                           |
| `GET /v1/auth/session`                                                                                                         | A medias                                                                                      | Sesión actual, su etapa (`stage`) y su código antifalsificación                                                                                                                                                                                          |
| `POST /v1/auth/logout`                                                                                                         | A medias                                                                                      | Cierra la sesión actual                                                                                                                                                                                                                                  |
| `POST /v1/auth/password/forgot`                                                                                                | Público                                                                                       | Pide el enlace de recuperación; siempre responde 202 con el mismo mensaje                                                                                                                                                                                |
| `POST /v1/auth/password/reset`                                                                                                 | Público                                                                                       | Cambia la contraseña con el enlace y cierra todas las sesiones                                                                                                                                                                                           |
| `POST /v1/auth/invitation/accept`                                                                                              | Público                                                                                       | Activa la cuenta con el enlace de la invitación                                                                                                                                                                                                          |
| `GET /v1/me`                                                                                                                   | Sesión                                                                                        | Perfil propio                                                                                                                                                                                                                                            |
| `POST /v1/me/password`                                                                                                         | Sesión                                                                                        | Cambia la contraseña propia y cierra todas las sesiones, incluida la actual                                                                                                                                                                              |
| `GET /v1/me/mfa`                                                                                                               | Sesión                                                                                        | Estado del segundo factor propio: obligatorio, activo, desde cuándo y cuántos códigos quedan                                                                                                                                                             |
| `POST /v1/me/mfa/recovery-codes`                                                                                               | Sesión + confirmación                                                                         | Diez códigos de recuperación nuevos; los anteriores dejan de servir                                                                                                                                                                                      |
| `POST /v1/me/mfa/disable`                                                                                                      | Sesión + confirmación                                                                         | Desactiva el segundo factor, solo si es opcional; cierra las demás sesiones                                                                                                                                                                              |
| `GET /v1/me/sessions`                                                                                                          | Sesión                                                                                        | Sesiones abiertas propias, con navegador, sistema, IP y cuál es la actual                                                                                                                                                                                |
| `POST /v1/me/sessions/{id}/revoke`                                                                                             | Sesión                                                                                        | Cierra una sesión propia; surte efecto en la siguiente petición de ese equipo. La de otra persona responde 404                                                                                                                                           |
| `POST /v1/me/sessions/revoke-others`                                                                                           | Sesión                                                                                        | Cierra todas las demás sesiones propias                                                                                                                                                                                                                  |
| `GET /v1/me/permissions`                                                                                                       | Sesión                                                                                        | Roles y permisos vigentes propios (todo o «solo lo propio»), para que la web decida qué mostrar                                                                                                                                                          |
| `GET /v1/users`                                                                                                                | `iam.user.read`                                                                               | Usuarios por páginas (`limit`, `cursor`), con búsqueda (`q`) y filtros (`status`, `kind`)                                                                                                                                                                |
| `GET /v1/users/{id}`                                                                                                           | `iam.user.read`                                                                               | Ficha con roles vigentes, cargo y versión; los datos de seguridad solo para quien tiene `iam.user.lock` o `iam.user.reset_mfa`                                                                                                                           |
| `PATCH /v1/users/{id}`                                                                                                         | `iam.user.update` + If-Match                                                                  | Cambia el cargo (`position_id`, o null) de una persona interna; el cargo debe estar activo. Nunca sobre la propia cuenta                                                                                                                                 |
| `POST /v1/users`                                                                                                               | `iam.user.invite`                                                                             | Invita a una persona; las internas reciben COLABORADOR y los roles elegidos                                                                                                                                                                              |
| `POST /v1/users/{id}/actions/invite`                                                                                           | `iam.user.invite`                                                                             | Reenvía la invitación de una cuenta que sigue invitada                                                                                                                                                                                                   |
| `POST /v1/users/{id}/actions/lock`                                                                                             | `iam.user.lock`                                                                               | Bloquea la cuenta y cierra sus sesiones                                                                                                                                                                                                                  |
| `POST /v1/users/{id}/actions/unlock`                                                                                           | `iam.user.lock` + conf.                                                                       | Quita el bloqueo del administrador o el de los intentos fallidos                                                                                                                                                                                         |
| `POST /v1/users/{id}/actions/reset-mfa`                                                                                        | `iam.user.reset_mfa` + conf.                                                                  | Reinicia el segundo factor de otra persona y cierra sus sesiones                                                                                                                                                                                         |
| `POST /v1/users/{id}/actions/revoke-sessions`                                                                                  | `iam.session.revoke` + conf.                                                                  | Cierra todas las sesiones de una persona                                                                                                                                                                                                                 |
| `POST /v1/sessions/actions/revoke-all`                                                                                         | `iam.session.revoke` + conf.                                                                  | Cierra todas las sesiones de la empresa salvo la propia (numeral 15.7)                                                                                                                                                                                   |
| `POST /v1/users/{id}/roles`                                                                                                    | `iam.role.assign` + conf.                                                                     | Asigna un rol, con vencimiento opcional (obligatorio para AUDITOR, 90 días como máximo)                                                                                                                                                                  |
| `POST /v1/users/{id}/roles/{assignmentId}/actions/revoke`                                                                      | `iam.role.assign` + conf.                                                                     | Retira un rol                                                                                                                                                                                                                                            |
| `GET /v1/permissions`                                                                                                          | `iam.role.read`                                                                               | Catálogo del anexo G por módulo                                                                                                                                                                                                                          |
| `GET /v1/roles`                                                                                                                | `iam.role.read`                                                                               | Roles del sistema y personalizados, con cuántos permisos y personas tienen                                                                                                                                                                               |
| `GET /v1/roles/{id}`                                                                                                           | `iam.role.read`                                                                               | Un rol con sus permisos                                                                                                                                                                                                                                  |
| `POST /v1/roles`                                                                                                               | `iam.role.manage` + conf.                                                                     | Crea un rol personalizado                                                                                                                                                                                                                                |
| `PATCH /v1/roles/{id}`                                                                                                         | `iam.role.manage` + conf.                                                                     | Edita un rol personalizado con la versión en `If-Match`; nunca uno del sistema ni uno que usted tenga                                                                                                                                                    |
| `GET /v1/delegations`                                                                                                          | `iam.delegation.manage`                                                                       | Todas con el permiso completo; si no, las que la persona hizo o recibió                                                                                                                                                                                  |
| `POST /v1/delegations`                                                                                                         | `iam.delegation.manage` + conf.                                                               | Delega aprobaciones propias hasta 60 días (el administrador, las de otros, nunca a su favor)                                                                                                                                                             |
| `POST /v1/delegations/{id}/actions/revoke`                                                                                     | `iam.delegation.manage`                                                                       | Retira una delegación vigente o programada; la ajena responde 404                                                                                                                                                                                        |
| `GET /v1/access-review`                                                                                                        | `iam.access_review.read`                                                                      | Informe de revisión de accesos; cada consulta queda en la auditoría                                                                                                                                                                                      |
| `GET /v1/audit-events`                                                                                                         | `audit.event.read`                                                                            | Eventos de auditoría del más reciente al más antiguo, por páginas (`cursor` es el lugar en la cadena); filtros `from`, `to`, `actor_id`, `action` (o su comienzo), `entity_type`, `entity_id`, `result`                                                  |
| `GET /v1/entities/{type}/{id}/history`                                                                                         | `audit.event.read`                                                                            | Historial de un registro, por ejemplo `iam_user` o `iam_role`                                                                                                                                                                                            |
| `GET /v1/security-events`                                                                                                      | `audit.security.read`                                                                         | Eventos de seguridad por páginas; filtros `from`, `to`, `severity`, `user_id`                                                                                                                                                                            |
| `GET /v1/audit-exports`                                                                                                        | `audit.event.read`                                                                            | Exportaciones hechas: quién, cuándo, con qué filtros y cuántos eventos                                                                                                                                                                                   |
| `POST /v1/audit-exports`                                                                                                       | `audit.event.export` + conf.                                                                  | Descarga un Excel con los filtros de la consulta (máximo 10.000 eventos; si no, 422 `AUDIT_EXPORT_TOO_LARGE`)                                                                                                                                            |
| `POST /v1/audit-events/verify-chain`                                                                                           | `audit.chain.verify`                                                                          | Verifica la cadena de la empresa; un daño queda como evento de seguridad crítico                                                                                                                                                                         |
| `GET /v1/tenant`                                                                                                               | `core.tenant.read`                                                                            | Datos legales de la empresa                                                                                                                                                                                                                              |
| `PATCH /v1/tenant`                                                                                                             | `core.tenant.update`                                                                          | Cambia razón social, nombre comercial o NIT con la versión en `If-Match`; un NIT de otra empresa responde 409 `CORE_TAX_ID_TAKEN`                                                                                                                        |
| `GET /v1/sites` · `POST` · `PATCH /{id}` · `DELETE /{id}`                                                                      | `core.org.read` / `core.org.manage`                                                           | Sedes; la primera queda como principal y solo hay una                                                                                                                                                                                                    |
| `GET /v1/org-units` · `POST` · `PATCH /{id}` · `DELETE /{id}`                                                                  | `core.org.read` / `core.org.manage`                                                           | Procesos y áreas con su jerarquía y cargo líder                                                                                                                                                                                                          |
| `GET /v1/positions` · `POST` · `PATCH /{id}` · `DELETE /{id}`                                                                  | `core.org.read` / `core.org.manage`                                                           | Cargos y a quién reporta cada uno                                                                                                                                                                                                                        |
| `GET /v1/cost-centers` · `POST` · `PATCH /{id}` · `DELETE /{id}`                                                               | `core.org.read` / `core.org.manage`                                                           | Centros de costo                                                                                                                                                                                                                                         |
| `GET /v1/catalogs` · `GET /v1/catalogs/{key}`                                                                                  | `core.parameter.read`                                                                         | Catálogos y sus opciones                                                                                                                                                                                                                                 |
| `GET /v1/locations/municipalities` · `GET .../{code}/neighborhoods`                                                            | `core.parameter.read`                                                                         | Departamentos y municipios del DANE; localidades y barrios donde la alcaldía los publica                                                                                                                                                                 |
| `GET /v1/reference-lists/{list}?q=`                                                                                            | `core.parameter.read`                                                                         | Sugerencias de instituciones educativas, programas (Ministerio de Educación) y ocupaciones (DANE); hasta 50                                                                                                                                              |
| `POST /v1/catalogs/{key}/items` · `PATCH .../items/{id}`                                                                       | `core.catalog.manage`                                                                         | Agrega, edita, reordena o inactiva opciones                                                                                                                                                                                                              |
| `GET /v1/parameters` · `GET /v1/parameters/{key}/history`                                                                      | `core.parameter.read`                                                                         | Parámetros con la vigencia de hoy y la programada; historial                                                                                                                                                                                             |
| `POST /v1/parameters/{key}/versions`                                                                                           | `core.parameter.manage`                                                                       | Crea una vigencia nueva (hoy o más adelante); la anterior se conserva                                                                                                                                                                                    |
| `GET /v1/sequences` · `POST` · `PATCH /{id}`                                                                                   | `core.sequence.manage`                                                                        | Tipos de consecutivo con el siguiente código; el número no se edita                                                                                                                                                                                      |
| `GET /v1/holidays?year=` · `POST` · `DELETE /{id}`                                                                             | `core.parameter.read` / `core.parameter.manage`                                               | Festivos de un año                                                                                                                                                                                                                                       |
| `GET /v1/business-days?from=&days=`                                                                                            | `core.parameter.read`                                                                         | Fecha en que vence un plazo en días hábiles                                                                                                                                                                                                              |
| `GET /v1/parties` · `GET /v1/parties/{id}`                                                                                     | `party.read`                                                                                  | Terceros con búsqueda, filtros por papel y estado, y su ficha. El equipo de proyecto solo ve los que registró                                                                                                                                            |
| `GET /v1/parties/search`                                                                                                       | `party.read`                                                                                  | Posibles duplicados: mismo documento, correo, teléfono o nombre                                                                                                                                                                                          |
| `POST /v1/parties` · `PATCH /{id}`                                                                                             | `party.create` / `party.update`                                                               | Registra o edita un tercero; una persona nueva trae su autorización (`consent`, B17). Documento repetido: 409 `PARTY_DUPLICATE`                                                                                                                          |
| `POST /v1/parties/{id}/actions/change-status`                                                                                  | `party.update`                                                                                | Activa, inactiva, bloquea (con motivo) o desbloquea, con la versión en `If-Match`                                                                                                                                                                        |
| `POST /v1/parties/{id}/roles` · `DELETE .../roles/{role}`                                                                      | `party.update`                                                                                | Agrega o termina un papel                                                                                                                                                                                                                                |
| `GET /v1/parties/{id}/contacts` · `POST` · `PATCH` · `DELETE`                                                                  | `party.read` / `party.update`                                                                 | Contactos y firmantes de una organización                                                                                                                                                                                                                |
| `GET /v1/parties/{id}/bank-accounts`                                                                                           | `party.bank_account.read`                                                                     | Cuentas con los cuatro últimos dígitos                                                                                                                                                                                                                   |
| `POST /v1/parties/{id}/bank-accounts`                                                                                          | `party.bank_account.manage` + conf.                                                           | Registra una cuenta pendiente; el número se cifra                                                                                                                                                                                                        |
| `POST .../bank-accounts/{accountId}/actions/approve` · `reject`                                                                | `party.bank_account.approve` + conf.                                                          | Aprueba o rechaza; quien la registró responde 403 `PARTY_SAME_REVIEWER`                                                                                                                                                                                  |
| `POST .../bank-accounts/{accountId}/actions/reveal`                                                                            | `party.bank_account.read` + conf.                                                             | Número completo; cada consulta queda en la auditoría                                                                                                                                                                                                     |
| `GET /v1/parties/{id}/due-diligence` · `POST`                                                                                  | `party.read` / `party.due_diligence.manage`                                                   | Conocimiento del tercero y nivel de riesgo                                                                                                                                                                                                               |
| `POST .../due-diligence/{reviewId}/actions/approve` · `reject`                                                                 | `party.due_diligence.approve`                                                                 | Aprueba (próxima revisión en 12 meses si no se indica) o rechaza; nunca quien lo registró                                                                                                                                                                |
| `POST /v1/parties/{id}/merge`                                                                                                  | `party.merge`                                                                                 | Fusiona un duplicado en este tercero; evento `party.merged` en la bandeja de salida                                                                                                                                                                      |
| `GET /v1/parties/{id}/timeline`                                                                                                | `party.read`                                                                                  | Línea de tiempo con lo que el rol puede ver                                                                                                                                                                                                              |
| `POST /v1/files`                                                                                                               | `doc.document.create`                                                                         | Pide subir un archivo (lista blanca y hasta 20 MB); devuelve el enlace de subida de un solo uso, válido 15 minutos                                                                                                                                       |
| `PUT /v1/files/uploads/{token}`                                                                                                | El enlace                                                                                     | Recibe el archivo con el tipo y el tamaño declarados; queda en análisis                                                                                                                                                                                  |
| `GET /v1/files` · `GET /v1/files/{id}`                                                                                         | `doc.document.read`                                                                           | Archivos que subió la persona, con su estado y su huella                                                                                                                                                                                                 |
| `POST /v1/files/{id}/download-link`                                                                                            | `doc.document.read`                                                                           | Enlace de descarga de cinco minutos, solo si el archivo está disponible                                                                                                                                                                                  |
| `GET /v1/files/downloads/{token}`                                                                                              | El enlace                                                                                     | Entrega el archivo como adjunto y deja la descarga en la auditoría                                                                                                                                                                                       |
| `GET /v1/folders`                                                                                                              | `doc.document.read`                                                                           | Árbol de carpetas y expedientes con los documentos visibles de cada una                                                                                                                                                                                  |
| `POST /v1/folders` · `PATCH /v1/folders/{id}`                                                                                  | `doc.document.create` · `doc.document.update`                                                 | Crea una carpeta o el expediente de un tercero (uno por tercero); renombra con If-Match                                                                                                                                                                  |
| `GET /v1/documents` · `GET /v1/documents/{id}`                                                                                 | `doc.document.read`                                                                           | Documentos visibles, por páginas y en orden de código; consultar uno restringido queda en `doc_access_log`                                                                                                                                               |
| `POST /v1/documents`                                                                                                           | `doc.document.create`                                                                         | Crea el documento con su versión 00 en borrador; código TIPO-PROCESO-NNN sin saltos o DOC-AAAA-NNNN                                                                                                                                                      |
| `GET /v1/documents/{id}/versions` · `POST …/versions`                                                                          | `doc.document.read` · `doc.document.update`                                                   | Versiones visibles; una nueva solo si no hay otra en trámite (409 `DOC_VERSION_IN_PROGRESS`)                                                                                                                                                             |
| `PATCH /v1/versions/{id}`                                                                                                      | `doc.document.update`                                                                         | Corrige el borrador propio (If-Match); fuera del borrador responde 409 `DOC_VERSION_NOT_EDITABLE`                                                                                                                                                        |
| `POST /v1/versions/{id}/actions/submit · reject · approve · publish · obsolete`                                                | `doc.version.*`                                                                               | Pasos del trámite con If-Match: decide quien tiene la tarea del paso. Quien elabora no aprueba (403 `DOC_SELF_APPROVAL`); publicar deja obsoleta la vigente anterior y pide la lectura; declarar obsoleto un documento del SGC exige `change_request_id` |
| `POST /v1/versions/{id}/download-link`                                                                                         | `doc.document.read`                                                                           | Enlace de cinco minutos del PDF o del fuente; recalcula la huella y, si no coincide, responde 409 `DOC_INTEGRITY_FAILED`                                                                                                                                 |
| `GET /v1/documents/positions`                                                                                                  | `doc.document.read`                                                                           | Documentos vigentes que aplican a cada cargo                                                                                                                                                                                                             |
| `GET · POST /v1/documents/{id}/links` · `DELETE …/links/{linkId}`                                                              | `doc.document.read` · `doc.document.update`                                                   | Vínculos con cargos, procesos y terceros                                                                                                                                                                                                                 |
| `GET /v1/change-requests` · `GET /v1/change-requests/{id}`                                                                     | `doc.document.read`                                                                           | Solicitudes de Acción Documental (B19) con su paso y sus acciones; quien solo ve lo propio ve las que pidió. `?usable=create · update · obsolete`: las aprobadas sin usar                                                                                |
| `POST /v1/change-requests`                                                                                                     | `doc.change_request.create`                                                                   | Radica una solicitud (código `SAD-AAAA-NNNN`) e inicia su trámite                                                                                                                                                                                        |
| `POST /v1/change-requests/{id}/actions/analyze · approve · reject`                                                             | `doc.change_request.decide`                                                                   | Pasos del trámite con If-Match; quien la pidió no la decide (403 `DOC_SELF_DECISION`); rechazar exige comentario                                                                                                                                         |
| `GET /v1/master-list`                                                                                                          | `doc.document.read`                                                                           | Listado Maestro: documentos del SGC con código, nombre, tipo, proceso, versión, fecha, estado y responsable                                                                                                                                              |
| `POST /v1/master-list/export`                                                                                                  | `doc.export`                                                                                  | El listado con los filtros del cuerpo, en Excel; queda en la auditoría                                                                                                                                                                                   |
| `GET /v1/documents/{id}/acknowledgements`                                                                                      | `doc.document.read`                                                                           | Constancia de lectura de la versión vigente; el informe por cargo, solo para quien ve todo                                                                                                                                                               |
| `POST /v1/documents/{id}/acknowledgements/mine`                                                                                | `doc.document.read`                                                                           | La persona confirma que leyó la versión vigente                                                                                                                                                                                                          |
| `POST /v1/documents/{id}/acknowledgement-requests`                                                                             | `doc.version.publish`                                                                         | Vuelve a pedir la lectura a los cargos destinatarios que no han confirmado                                                                                                                                                                               |
| `GET /v1/form-templates`                                                                                                       | `doc.document.read`                                                                           | Formatos digitales con todas sus versiones; filtros `status`, `code` y `fillable` (la publicada que se puede diligenciar)                                                                                                                                |
| `POST /v1/form-templates`                                                                                                      | `doc.form_template.manage`                                                                    | Formato nuevo o versión nueva en borrador del mismo código (solo un borrador por código); exige plantilla de salida publicada                                                                                                                            |
| `GET /v1/form-templates/{id}`                                                                                                  | `doc.document.read`                                                                           | Una versión con sus secciones, campos, plantilla de salida y acciones                                                                                                                                                                                    |
| `PATCH /v1/form-templates/{id}`                                                                                                | `doc.form_template.manage` + If-Match                                                         | Corrige el borrador; publicado responde 409                                                                                                                                                                                                              |
| `POST /v1/form-templates/{id}/actions/publish`                                                                                 | `doc.form_template.manage` + If-Match                                                         | Publica el borrador: queda inmutable y la publicada anterior pasa a retirada                                                                                                                                                                             |
| `POST /v1/form-templates/{id}/actions/retire`                                                                                  | `doc.form_template.manage` + If-Match                                                         | Retira la versión publicada; sus registros la conservan                                                                                                                                                                                                  |
| `GET /v1/form-templates/{id}/preview`                                                                                          | `doc.form_template.manage`                                                                    | HTML de la primera hoja con el encabezado y el pie institucionales                                                                                                                                                                                       |
| `GET /v1/form-records`                                                                                                         | `doc.document.read`                                                                           | Registros por páginas; filtros `template_code`, `status`, `entity_type`, `entity_id`. Lo propio para el Colaborador; lo confidencial solo para quien debe                                                                                                |
| `POST /v1/form-records`                                                                                                        | `doc.form_record.create`                                                                      | Diligencia la versión publicada de un formato: borrador con código `FT-…-AAAA-NNNN`; acepta lo incompleto, no lo que no cumple su tipo                                                                                                                   |
| `GET /v1/form-records/{id}`                                                                                                    | `doc.document.read`                                                                           | Con los campos de la versión con que se creó, su paso y sus acciones                                                                                                                                                                                     |
| `PATCH /v1/form-records/{id}`                                                                                                  | `doc.form_record.create` + If-Match                                                           | Guarda el borrador propio                                                                                                                                                                                                                                |
| `POST /v1/form-records/{id}/actions/{step}`                                                                                    | `submit`: `doc.form_record.create`; `approve`, `reject`: `doc.form_record.approve` + If-Match | Enviar (con lo obligatorio), aprobar o devolver (con motivo). Quien lo diligenció no lo aprueba                                                                                                                                                          |
| `POST /v1/form-records/{id}/pdf`                                                                                               | `doc.document.read`                                                                           | Enlace de descarga del PDF del registro terminado, después de verificar su huella                                                                                                                                                                        |
| `GET /v1/output-templates`                                                                                                     | `doc.form_template.manage`                                                                    | Plantillas de salida con todas sus versiones                                                                                                                                                                                                             |
| `POST /v1/output-templates`                                                                                                    | `doc.form_template.manage`                                                                    | Plantilla HTML o Word (subida con `/v1/files`) en borrador; revisa la sintaxis y anota las variables                                                                                                                                                     |
| `POST /v1/output-templates/from-document`                                                                                      | `doc.form_template.manage`                                                                    | Plantilla de Word en borrador con una copia del Word vigente de un documento visible (B49, ADR-029); el original no cambia                                                                                                                               |
| `GET /v1/output-templates/{id}`                                                                                                | `doc.form_template.manage`                                                                    | Con su contenido, variables y acciones                                                                                                                                                                                                                   |
| `PATCH /v1/output-templates/{id}`                                                                                              | `doc.form_template.manage` + If-Match                                                         | Corrige el borrador                                                                                                                                                                                                                                      |
| `POST /v1/output-templates/{id}/actions/publish`                                                                               | `doc.form_template.manage` + If-Match                                                         | Publica: queda inmutable y la anterior del mismo código pasa a retirada                                                                                                                                                                                  |
| `GET /v1/output-templates/{id}/preview`                                                                                        | `doc.form_template.manage`                                                                    | La plantilla con valores de ejemplo y el encabezado y el pie institucionales                                                                                                                                                                             |
| `GET /v1/documents/search?q=`                                                                                                  | `doc.document.read`                                                                           | Búsqueda de texto completo en español y sin tildes (código, título y texto de la versión vigente). Solo lo que la persona puede abrir; lo restringido sin fragmento (B21)                                                                                |
| `GET /v1/documents/{id}/retention-rule`                                                                                        | `doc.document.read`                                                                           | Regla de retención del documento, desde cuándo corre el plazo y cuándo vence                                                                                                                                                                             |
| `PUT /v1/documents/{id}/retention-rule`                                                                                        | `doc.retention.manage` + If-Match                                                             | Regla de excepción del documento; `null` vuelve a la de su tipo y su proceso. Un documento eliminado responde 409 `DOC_DOCUMENT_DISPOSED`                                                                                                                |
| `GET /v1/retention-rules`                                                                                                      | `doc.retention.manage`                                                                        | Tabla de retención (RE-SGC-005) con cuántos documentos toma cada regla y cuántos no tienen                                                                                                                                                               |
| `GET /v1/retention-rules/unassigned-documents`                                                                                 | `doc.retention.manage`                                                                        | Los primeros 100 documentos sin regla y el total                                                                                                                                                                                                         |
| `POST /v1/retention-rules` · `PUT /v1/retention-rules/{id}`                                                                    | `doc.retention.manage` (+ If-Match al editar)                                                 | Crea o edita una regla (el código no cambia; se puede desactivar). Código o tipo y proceso repetidos: 409 `DOC_RETENTION_RULE_CONFLICT`                                                                                                                  |
| `GET /v1/dispositions` · `GET /v1/dispositions/{id}`                                                                           | `doc.disposition.approve`                                                                     | Propuestas de disposición; la ficha trae sus documentos, su paso y lo que la persona puede hacer                                                                                                                                                         |
| `POST /v1/dispositions/propose`                                                                                                | `doc.retention.manage`                                                                        | «Generar la propuesta del mes»: la crea si no existe y hay documentos vencidos. No elimina nada                                                                                                                                                          |
| `PUT /v1/dispositions/{id}/items/{itemId}`                                                                                     | `doc.retention.manage` + If-Match                                                             | Conservar un documento (con motivo) o volver a eliminarlo, solo en revisión de Calidad                                                                                                                                                                   |
| `POST /v1/dispositions/{id}/actions/send`                                                                                      | `doc.retention.manage` + If-Match                                                             | Calidad envía la propuesta a aprobación                                                                                                                                                                                                                  |
| `POST /v1/dispositions/{id}/actions/{decision}`                                                                                | `doc.disposition.approve` + If-Match                                                          | `approve` o `reject` (con motivo). Quien la envió no la decide (403 `DOC_SELF_DISPOSITION`); si la retención cambió, no se aprueba                                                                                                                       |
| `POST /v1/dispositions/{id}/certificate`                                                                                       | `doc.disposition.approve`                                                                     | Enlace de descarga del acta de la propuesta ejecutada, después de verificar su huella                                                                                                                                                                    |
| `GET /v1/workflows` · `GET /v1/workflows/{id}`                                                                                 | `wf.definition.manage`                                                                        | Flujos y sus versiones; una versión trae sus estados, transiciones y los problemas que impiden publicarla                                                                                                                                                |
| `POST /v1/workflows` · `PATCH /v1/workflows/{id}`                                                                              | `wf.definition.manage`                                                                        | Crea un borrador (versión 1) o edita un borrador con If-Match; una versión publicada no cambia (409 `WF_DEFINITION_NOT_DRAFT`)                                                                                                                           |
| `POST /v1/workflows/{id}/actions/publish`                                                                                      | `wf.definition.manage`                                                                        | Publica el borrador sin problemas (If-Match); la versión anterior queda retirada                                                                                                                                                                         |
| `POST /v1/workflows/{id}/actions/new-version`                                                                                  | `wf.definition.manage`                                                                        | Copia una versión en un borrador con el número siguiente                                                                                                                                                                                                 |
| `POST /v1/workflows/{id}/actions/start-test`                                                                                   | `wf.definition.manage`                                                                        | Trámite de prueba con la versión publicada, para ensayar el flujo                                                                                                                                                                                        |
| `GET /v1/tasks/mine`                                                                                                           | `wf.task.work` (lo propio)                                                                    | «Mis tareas»: asignadas, de sus roles, delegadas, escaladas o sin responsable (si reasigna). `?view=open · overdue · closed`                                                                                                                             |
| `GET /v1/tasks`                                                                                                                | `wf.task.read_all`                                                                            | Tablero de todas las tareas, por páginas; `?status=` y `?escalated=true`                                                                                                                                                                                 |
| `GET /v1/tasks/{id}`                                                                                                           | `wf.task.work`                                                                                | La tarea, sus acciones y el historial del trámite; a quien no participa le responde 404                                                                                                                                                                  |
| `POST /v1/tasks/{id}/actions/start` · `complete` · `approve` · `reject`                                                        | `wf.task.work`                                                                                | Tomar, completar con una transición, aprobar o rechazar (con motivo)                                                                                                                                                                                     |
| `POST /v1/tasks/{id}/actions/delegate`                                                                                         | `wf.task.work`                                                                                | El responsable la entrega a otro colaborador (`to_user_id` o `to_email`); el plazo sigue                                                                                                                                                                 |
| `POST /v1/tasks/{id}/actions/reassign`                                                                                         | `wf.task.reassign`                                                                            | La entrega a otra persona con un plazo nuevo                                                                                                                                                                                                             |
| `GET /v1/workflow-instances/{id}`                                                                                              | `wf.task.work`                                                                                | Trámite: paso actual, acciones posibles, tareas e historial                                                                                                                                                                                              |
| `POST /v1/workflow-instances/{id}/actions/{action}`                                                                            | `wf.task.work`                                                                                | Transición del flujo; una no definida responde 409 `WF_TRANSITION_NOT_ALLOWED`                                                                                                                                                                           |
| `GET /v1/me/notifications`                                                                                                     | Sesión                                                                                        | Mis avisos ya entregados, los más recientes primero; `?unread=true` y el total sin leer                                                                                                                                                                  |
| `POST /v1/me/notifications/{id}/read` · `read-all`                                                                             | Sesión                                                                                        | Marca uno o todos sus avisos como leídos                                                                                                                                                                                                                 |
| `GET /v1/me/notification-preferences` · `PUT`                                                                                  | Sesión                                                                                        | Qué tipos de aviso recibe también por correo; los urgentes siempre llegan                                                                                                                                                                                |
| `GET /v1/notification-templates` · `PATCH /{kind}`                                                                             | `ntf.template.manage`                                                                         | Plantillas de aviso; cada cambio (If-Match) es una versión nueva. Datos no permitidos: 422 `NTF_TEMPLATE_INVALID`                                                                                                                                        |
| `GET /v1/comments` · `POST` · `DELETE /{id}`                                                                                   | Según el registro                                                                             | Comentarios de un tercero o trámite (`?entity_type=&entity_id=`); menciones por correo; solo el autor retira                                                                                                                                             |
| `GET /v1/attachments` · `POST` · `DELETE /{id}`                                                                                | Según el registro                                                                             | Adjuntos de un registro: archivos propios ya revisados; solo quien adjuntó retira                                                                                                                                                                        |
| `GET /v1/parties/authorization-notices`                                                                                        | `party.read`                                                                                  | Textos de autorización publicados, para el componente de autorización de los formularios (B17)                                                                                                                                                           |
| `POST /v1/parties/{id}/consents`                                                                                               | `party.update`                                                                                | Autorización nueva de una persona con el texto vigente; un texto reemplazado mientras se llenaba responde 409 `PRIVACY_NOTICE_OUTDATED`                                                                                                                  |
| `GET /v1/notices` · `POST` · `GET /{id}` · `PATCH /{id}`                                                                       | `privacy.notice.manage`                                                                       | Avisos y políticas con sus versiones; un borrador a la vez por clase (409 `PRIVACY_NOTICE_DRAFT_EXISTS`); lo publicado no cambia (409 `PRIVACY_NOTICE_NOT_EDITABLE`)                                                                                     |
| `POST /v1/notices/{id}/actions/publish`                                                                                        | `privacy.notice.manage`                                                                       | Publica el borrador (If-Match) y reemplaza la versión vigente de su clase                                                                                                                                                                                |
| `GET /v1/consents` · `GET /{id}`                                                                                               | `privacy.consent.read`                                                                        | Autorizaciones con su evidencia; `?party_id=&status=&notice_key=`. Quien solo ve lo propio ve las que registró                                                                                                                                           |
| `POST /v1/consents/{id}/actions/revoke`                                                                                        | `privacy.request.manage`                                                                      | Revoca una sola vez y con motivo; la autorización no se borra                                                                                                                                                                                            |
| `GET /v1/processing-activities` · `POST` · `GET /{id}` · `PATCH /{id}`                                                         | `privacy.activity.manage`                                                                     | Registro de actividades de tratamiento con sus encargados (If-Match al editar)                                                                                                                                                                           |
| `GET /v1/processors` · `POST` · `GET /{id}` · `PATCH /{id}`                                                                    | `privacy.processor.manage`                                                                    | Encargados: una organización de Terceros, su país y su contrato de transmisión (`has_contract`)                                                                                                                                                          |
| `POST /v1/finance/invoices/{id}/fiscal-document/download-link` · `credit-notes/{noteId}/…` · `payments/{paymentId}/…`          | `finance.invoice.read`                                                                        | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/finance/expenses/{id}/support/download-link`                                                                         | `finance.ledger.read`                                                                         | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/purchase-quotes/{id}/download-link` · `travel-expenses/{id}/…`                                                       | `purchase.read`                                                                               | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `GET /v1/sst/me/breaks` · `materials` · `adjustment`                                                                           | `sst.incident.report`                                                                         | Sus pausas activas de hoy, el material publicado y el ajuste que pidió                                                                                                                                                                                   |
| `POST /v1/sst/me/breaks/actions/start` · `record` · `{id}/actions/pause` · `resume` · `finish`                                 | `sst.incident.report`                                                                         | Hacer una pausa guiada o registrar una recién hecha; la hora la pone el servidor                                                                                                                                                                         |
| `PUT /v1/sst/me/breaks/adjustment` · `DELETE`                                                                                  | `sst.incident.report`                                                                         | Pedir otra rutina o retirar el pedido                                                                                                                                                                                                                    |
| `GET /v1/sst/breaks/summary`                                                                                                   | `sst.read`                                                                                    | Cifras de pausas activas, sin nombres                                                                                                                                                                                                                    |
| `GET /v1/sst/breaks` · `follow-up` · `POST {id}/actions/void`                                                                  | `sst.break.manage`                                                                            | Registro de un día, a quién le falta y anulación con motivo                                                                                                                                                                                              |
| `GET /v1/sst/breaks/materials` · `POST` · `PATCH /{id}` · `actions/publish` · `retire`                                         | `sst.break.manage`                                                                            | Material de pausas activas                                                                                                                                                                                                                               |
| `GET /v1/sst/breaks/programs` · `POST`                                                                                         | `sst.break.manage`                                                                            | Versiones del programa                                                                                                                                                                                                                                   |
| `POST /v1/sst/breaks/adjustments/read` · `{id}/actions/assign`                                                                 | `sst.break.manage`                                                                            | Consultar los ajustes, con registro, y asignar una rutina                                                                                                                                                                                                |
| `POST /v1/sst/breaks/actions/attach-evidence`                                                                                  | `sst.break.manage` y `sst.plan.manage`                                                        | Guardar el Excel de un mes terminado como evidencia de una actividad del plan                                                                                                                                                                            |
| `POST /v1/sst/me/breaks/materials/{id}/file/download-link` · `breaks/materials/{id}/file/…`                                    | `sst.incident.report` · `sst.break.manage`                                                    | Enlace de cinco minutos al archivo de una rutina                                                                                                                                                                                                         |
| `POST /v1/sst/work-plan/{id}/evidence/download-link` · `unsafe-reports/{id}/photo/…`                                           | `sst.read`                                                                                    | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/sst/standards-assessments/{year}/standards/{code}/evidence/download-link`                                            | `sst.read`                                                                                    | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/sst/incidents/{id}/photo/download-link`                                                                              | `sst.incident.investigate`                                                                    | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/consents/{id}/evidence/download-link`                                                                                | `privacy.consent.read`                                                                        | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/processors/{id}/contract/download-link`                                                                              | `privacy.processor.manage`                                                                    | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/hr/candidates/{id}/resume/download-link`                                                                             | `hr.candidate.manage`                                                                         | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/hr/employees/actions/search`                                                                                         | `hr.employee.read`                                                                            | Buscar por documento o por nombre y apellido: máximo 10 resultados y 20 búsquedas por minuto                                                                                                                                                             |
| `GET /v1/hr/employees`                                                                                                         | `hr.employee.read`                                                                            | Toda la planta solo con `hr.employee.list`; con `hr.employee.manage`, las vinculaciones pendientes; los demás, su ficha                                                                                                                                  |
| `GET /v1/hr/contracts`                                                                                                         | `hr.contract.read`                                                                            | Contratos laborales con sus otrosíes, sin salarios                                                                                                                                                                                                       |
| `PUT /v1/hr/employees/{id}/contract/terms`                                                                                     | `hr.employee.manage`                                                                          | Condiciones del contrato en preparación, con `If-Match`                                                                                                                                                                                                  |
| `POST /v1/hr/employees/{id}/contract/actions/generate`                                                                         | `hr.employee.manage`                                                                          | Llenar el Word oficial; el worker genera el PDF                                                                                                                                                                                                          |
| `POST /v1/hr/employees/{id}/contract/actions/send`                                                                             | `hr.employee.manage`                                                                          | Enviar a firma el PDF ya revisado                                                                                                                                                                                                                        |
| `POST /v1/hr/employees/{id}/contract/amendments/{amendmentId}/actions/send`                                                    | `hr.employee.manage`                                                                          | Enviar a firma el otrosí ya revisado                                                                                                                                                                                                                     |
| `GET /v1/hr/employees/{id}/record/{section}`                                                                                   | `hr.employee.read`; Referencias pide `hr.file.read`                                           | Sección de la ficha; la consulta queda auditada                                                                                                                                                                                                          |
| `PUT /v1/hr/employees/{id}/record`                                                                                             | `hr.employee.manage`                                                                          | Guardar una sección completa con `If-Match`; «0» si nunca se ha guardado                                                                                                                                                                                 |
| `POST /v1/hr/employees/{id}/record/{section}/{item}/actions/verify`                                                            | `hr.employee.manage`                                                                          | Marcar verificado un estudio o una experiencia con soporte, o devolverlo                                                                                                                                                                                 |
| `POST /v1/hr/employees/{id}/record/{section}/{item}/download-link`                                                             | `hr.employee.read`                                                                            | Enlace de cinco minutos al soporte de la fila o del subsistema                                                                                                                                                                                           |
| `GET /v1/hr/employees/{id}/access-log`                                                                                         | `hr.file.read`                                                                                | Registro de consultas de la ficha                                                                                                                                                                                                                        |
| `GET /v1/hr/me/wellbeing/board` · `activities` · `courses` · `enrollments`                                                     | `hr.employee.read`                                                                            | Cartelera vigente, cursos abiertos y lo suyo                                                                                                                                                                                                             |
| `POST /v1/hr/me/wellbeing/activities/{id}/actions/join` · `leave`                                                              | `hr.employee.read`                                                                            | Asistir a una actividad o cancelar; toma o devuelve el cupo                                                                                                                                                                                              |
| `POST /v1/hr/me/wellbeing/courses/{id}/actions/enroll` · `enrollments/{id}/actions/certificate` · `cancel`                     | `hr.employee.read`                                                                            | Inscribirse, adjuntar el certificado o cancelar                                                                                                                                                                                                          |
| `GET /v1/hr/board-posts` · `POST` · `PATCH /{id}` · `actions/pin` · `end`                                                      | `hr.wellbeing.manage`                                                                         | Publicar, cambiar, poner de primera y terminar                                                                                                                                                                                                           |
| `GET /v1/hr/course-offers` · `POST` · `{id}/actions/close`                                                                     | `hr.training.manage`                                                                          | Cursos de entidades aliadas                                                                                                                                                                                                                              |
| `GET /v1/hr/course-enrollments` · `{id}/actions/confirm` · `reject` · `approve` · `return`                                     | `hr.training.manage`                                                                          | Decidir inscripciones y certificados                                                                                                                                                                                                                     |
| `GET /v1/hr/training-partners` · `POST` · `PATCH /{id}`                                                                        | `hr.training.manage`                                                                          | Entidades y su convenio                                                                                                                                                                                                                                  |
| `POST /v1/hr/…/image/download-link` · `agreement/…` · `certificate/…`                                                          | `hr.wellbeing.manage` · `hr.training.manage` · `hr.employee.read`                             | Enlaces de cinco minutos: imagen, convenio y certificado                                                                                                                                                                                                 |
| `GET /v1/hr/internal-trainings` · `audience` · `people` · `areas` · `{id}` · `POST` · `PATCH /{id}`                            | `hr.employee.read` y tener equipo, o `hr.training.company`                                    | Cargar y seguir capacitaciones internas según el organigrama                                                                                                                                                                                             |
| `POST …/{id}/materials` · `DELETE …/{materialId}` · `actions/publish` · `attendance` · `close` · `cancel`                      | `hr.employee.read`; solo quien la cargó                                                       | Material, publicación, asistencia de la sesión y cierre, que también hace Talento humano                                                                                                                                                                 |
| `POST …/{id}/materials/{materialId}/download-link` · `evidence/download-link`                                                  | `hr.employee.read`; quien la cargó o `hr.training.manage`                                     | Enlaces de cinco minutos del material y del soporte                                                                                                                                                                                                      |
| `GET /v1/hr/me/internal-trainings` · `/{id}` · `POST …/materials/{materialId}/actions/open`                                    | `hr.employee.read`                                                                            | Mis capacitaciones y su material                                                                                                                                                                                                                         |
| `POST /v1/hr/trainings/{id}/evidence/download-link`                                                                            | `hr.training.manage`                                                                          | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/hr/leave-requests/{id}/support/download-link`                                                                        | `hr.leave.approve`                                                                            | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `POST /v1/hr/disciplinary-cases/{id}/documents/{document}/download-link`                                                       | `hr.disciplinary.manage`                                                                      | Enlace de cinco minutos al soporte del registro                                                                                                                                                                                                          |
| `GET /v1/privacy-requests` · `POST` · `GET /{id}` · `POST export`                                                              | `privacy.request.manage`                                                                      | Solicitudes de titulares con su plazo legal en días hábiles (B42); `POST` registra lo que llega por correo, teléfono, en persona o por escrito; `export` descarga el registro en Excel                                                                   |
| `POST /v1/privacy-requests/{id}/actions/start-verification` · `verify` · `require` · `answer-requirement` · `extend` · `close` | `privacy.request.manage`                                                                      | Recorrido con If-Match: verificar identidad contra Terceros, requerir (suspende el plazo), registrar lo completado, una prórroga y cerrar (cierra la tarea del Oficial)                                                                                  |
| `POST /v1/privacy-requests/{id}/actions/respond`                                                                               | `privacy.request.respond`                                                                     | Respuesta al titular; le llega por correo                                                                                                                                                                                                                |
| `POST /v1/parties/{id}/personal-data/export` · `erase`                                                                         | `privacy.data.export` · `privacy.data.erase`                                                  | Desde una solicitud verificada del mismo titular (`request_id`); la supresión bloquea con su motivo lo que la ley obliga a conservar                                                                                                                     |
| `GET /v1/privacy-requests/{id}/exports/{exportId}/pdf` · `data`                                                                | `privacy.data.export`                                                                         | El PDF legible (cuando el worker lo termina) y la copia en formato de datos                                                                                                                                                                              |
| `POST /v1/public/privacy-requests` · `status`                                                                                  | Pública                                                                                       | Derechos del titular en el sitio (cinco por minuto); la consulta pide código y correo                                                                                                                                                                    |
| `GET /v1/portal/me/privacy-requests` · `POST`                                                                                  | `portal.personal_data.manage`                                                                 | Solicitudes del cliente desde el portal                                                                                                                                                                                                                  |
| `GET /v1/privacy-incidents` · `POST` · `GET /{id}` · `PATCH /{id}` · `POST export`                                             | `privacy.incident.manage`                                                                     | Incidentes con datos personales y su plazo de 15 días hábiles para la SIC                                                                                                                                                                                |
| `POST /v1/privacy-incidents/{id}/actions/contain` · `report` · `notify-holders` · `close` · `POST /{id}/measures`              | `privacy.incident.manage`                                                                     | Contención, reporte a la SIC, aviso a titulares, bitácora y cierre (con reporte o con motivo)                                                                                                                                                            |
| `GET /v1/privacy/cookie-consents` · `report`                                                                                   | `privacy.notice.manage`                                                                       | Elecciones de cookies del sitio y su resumen por categoría y versión (`?from=&to=`)                                                                                                                                                                      |
| `POST /v1/attachments/{id}/download-link`                                                                                      | Según el registro                                                                             | Enlace de descarga de cinco minutos para quien ve el registro                                                                                                                                                                                            |
| `GET /v1/crm/leads` · `POST` · `GET /{id}` · `PATCH /{id}`                                                                     | `crm.lead.read` · `create` · `update`                                                         | Prospectos (B22). Registrar crea la persona como tercero «prospecto» (sin documento si no lo dio), guarda su autorización y abre la tarea «Contactar al prospecto». Editar solo si sigue abierto (If-Match)                                              |
| `GET /v1/crm/leads/authorization-notices`                                                                                      | `crm.lead.create`                                                                             | Textos de autorización publicados para el formulario del prospecto                                                                                                                                                                                       |
| `POST /v1/crm/leads/{id}/actions/qualify` · `discard`                                                                          | `crm.lead.update`                                                                             | Calificar o descartar (con motivo del catálogo); cierra la tarea de contacto. Uno cerrado responde 409 `CRM_STATUS_INVALID`                                                                                                                              |
| `POST /v1/crm/leads/{id}/actions/convert`                                                                                      | `crm.lead.convert`                                                                            | Solo uno calificado: crea la oportunidad en Prospección y devuelve su id                                                                                                                                                                                 |
| `GET /v1/crm/opportunities` · `POST` · `GET /{id}` · `PATCH /{id}`                                                             | `crm.opportunity.read` · `create` · `update`                                                  | Embudo: `?view=open` (el tablero, por fecha de cierre), `closed` o `all`. Una cerrada no cambia                                                                                                                                                          |
| `POST /v1/crm/opportunities/{id}/actions/move`                                                                                 | `crm.opportunity.update`                                                                      | Cambiar entre las etapas abiertas; sin probabilidad, la de la etapa                                                                                                                                                                                      |
| `POST /v1/crm/opportunities/{id}/actions/win` · `lose`                                                                         | `crm.opportunity.close`                                                                       | Ganar deja al cliente activo y con el papel de cliente (sin documento: 422 `CRM_DOCUMENT_REQUIRED`). Perder exige el motivo                                                                                                                              |
| `GET /v1/crm/activities` · `POST` · `PATCH /{id}` · `POST /{id}/actions/complete`                                              | `crm.lead.read` y el del registro                                                             | Actividades de un prospecto (`crm.lead.*`) o una oportunidad (`crm.opportunity.*`); `?mine=true` es la agenda. Hecha, con su resultado                                                                                                                   |
| `GET /v1/crm/campaigns` · `POST` · `PUT /{id}`                                                                                 | `crm.lead.read` · `crm.lead.update`                                                           | Campañas con cuántos prospectos trajo cada una; el nombre no se repite (409 `CRM_CAMPAIGN_DUPLICATE`)                                                                                                                                                    |
| `GET /v1/crm/reports/funnel` · `POST /export`                                                                                  | `crm.report.read`                                                                             | Informe del embudo RE-COM-001 del periodo (`from`, `to`, `owner_id`); la exportación en Excel queda en la auditoría                                                                                                                                      |
| `GET /v1/crm/services` · `POST` · `PUT /{id}`                                                                                  | `crm.quote.read` · `crm.service.manage`                                                       | Portafolio (B23): `?view=active` o `all`. Código `SRV-NNNN`; el nombre no se repite (409 `CRM_SERVICE_DUPLICATE`); el impuesto debe tener tarifa vigente (422 `CRM_TAX_INVALID`)                                                                         |
| `GET /v1/crm/quotes` · `GET /{id}`                                                                                             | `crm.quote.read`                                                                              | Cotizaciones (B23): por defecto la última versión de cada una (`?view=all` para todas); `?status=&opportunity_id=&q=`. La ficha trae ítems, totales, aprobación, envío, evidencia y versiones                                                            |
| `GET /v1/crm/quotes/options`                                                                                                   | `crm.quote.create`                                                                            | Servicios activos, impuestos con tarifa vigente y el tope de descuento, para el asistente                                                                                                                                                                |
| `POST /v1/crm/quotes` · `PUT /{id}`                                                                                            | `crm.quote.create` · `crm.quote.update`                                                       | Borrador de una oportunidad abierta, guardado completo (encabezado e ítems). La API calcula los totales con la tarifa vigente. Fuera de borrador: 409 `CRM_STATUS_INVALID`                                                                               |
| `POST /v1/crm/quotes/{id}/actions/submit`                                                                                      | `crm.quote.update`                                                                            | Pedir el envío: si un descuento pasa el tope va a la Dirección (tarea en Mis tareas); si no, queda aprobada y el worker prepara el PDF                                                                                                                   |
| `POST /v1/crm/quotes/{id}/actions/approve` · `return`                                                                          | `crm.quote.approve`                                                                           | La Dirección aprueba o devuelve (con comentario). Quien la elaboró no decide (403 `CRM_SELF_APPROVAL`)                                                                                                                                                   |
| `POST /v1/crm/quotes/{id}/actions/send`                                                                                        | `crm.quote.send`                                                                              | Solo una aprobada con su PDF listo (409 `CRM_QUOTE_PDF_NOT_READY`) y vigente (409 `QUOTE_EXPIRED`). El worker envía el correo con el enlace                                                                                                              |
| `POST /v1/crm/quotes/{id}/actions/new-version`                                                                                 | `crm.quote.create`                                                                            | Versión siguiente como borrador, desde una aprobada, enviada, rechazada o vencida; la aprobada o enviada queda reemplazada                                                                                                                               |
| `POST /v1/crm/quotes/{id}/pdf`                                                                                                 | `crm.quote.read`                                                                              | Enlace temporal del PDF FT-COM-001                                                                                                                                                                                                                       |
| `POST /v1/public/quotes/view` · `pdf` · `accept` · `reject`                                                                    | Sin sesión (la llave del enlace)                                                              | El cliente ve, descarga y responde una vez; la llave va en el cuerpo. Límite de 20 por minuto. Vencida: 409 `QUOTE_EXPIRED`; enlace que no existe: 404 `CRM_QUOTE_LINK_INVALID`                                                                          |
| `GET /v1/finance/tax-parameters` · `GET /{key}/history`                                                                        | `finance.tax_parameter.manage`                                                                | Parámetros tributarios y laborales (B23 y B52): valor de hoy, programado, por autorizar e historial                                                                                                                                                      |
| `POST /v1/finance/tax-parameters/versions` · `PUT /versions/{id}`                                                              | `finance.tax_parameter.manage`                                                                | Cargar un valor o corregir uno por autorizar (`If-Match`). El IVA rige hoy o después (422 `FIN_TAX_VALID_FROM_INVALID`)                                                                                                                                  |
| `POST /v1/finance/tax-parameters/versions/{id}/decision`                                                                       | `finance.tax_parameter.approve`                                                               | Autorizar o rechazar con motivo (`If-Match`). Lo hace otra persona; uno por confirmar no se autoriza (`FIN_TAX_TENTATIVE`)                                                                                                                               |

«Sesión» quiere decir cualquier sesión completa, sobre la cuenta propia (`@OwnAccount()`). «Según el
registro» es `@RequireRecordAccess()` (B16): el permiso lo define el módulo dueño del registro
(ver [ntf.md](../../docs/manual/datos/ntf.md)). Un
permiso como `iam.user.read` quiere decir que la ruta lo exige (`@RequirePermission()`, B10): sin
él responde 403 `PERMISSION_DENIED`. «A medias» quiere decir que también la atiende una sesión que solo verificó la contraseña
(`@SigningIn()`); cualquier otra ruta le responde 403 `SECOND_FACTOR_REQUIRED`. «Confirmación» es
`@RecentAuthentication()` («conf.» en la tabla): sin una confirmación de identidad de los últimos 30 minutos responde
403 `REAUTHENTICATION_REQUIRED`.

`/health` y `/version` están fuera de `/v1` porque son de operación (los consultan Caddy y
Docker). Los recursos de negocio van bajo `/v1`; en los servidores Caddy les antepone `/api`, así
que desde el navegador son `/api/v1/...` (capítulo 14.1).

El documento OpenAPI se genera desde los esquemas Zod de `packages/contracts` (ADR-010) y se
guarda en [`openapi.json`](openapi.json). Una prueba falla si el archivo no coincide con el código.

## Cadena de petición (capítulo 13.1)

Cada petición pasa por los mismos eslabones, definidos una sola vez en `src/platform/`:

| Paso | Eslabón                      | Dónde                                     | Si falla                    |
| ---- | ---------------------------- | ----------------------------------------- | --------------------------- |
| —    | Cabeceras de seguridad       | `platform/security/security-headers.ts`   | —                           |
| 2    | Identificador de correlación | `platform/correlation/correlation-id.ts`  | —                           |
| 3    | Límite de peticiones         | `ThrottlerGuard` en `app.module.ts`       | 429 `RATE_LIMITED`          |
| 4    | Acceso y sesión              | `platform/access/access.guard.ts`         | 401 `UNAUTHENTICATED`       |
| 5    | Antifalsificación (CSRF)     | `platform/security/csrf.guard.ts`         | 403 `CSRF_INVALID`          |
| 8    | Autorización (B10)           | `platform/access/authorization.guard.ts`  | 403 `PERMISSION_DENIED`     |
| 7    | Validación con Zod           | `ZodValidationPipe` en `app.module.ts`    | 422 `VALIDATION_FAILED`     |
| 12   | Respuesta validada con Zod   | `ZodSerializerInterceptor`                | 500 `INTERNAL_ERROR`        |
| —    | Formato único de error       | `platform/errors/api-exception.filter.ts` | Siempre el formato del 14.2 |

El paso 6 (contexto de empresa) lo fija cada caso de uso con la empresa de la sesión. El paso 11
(auditoría) existe en versión mínima desde B08 (`platform/audit/`); B11 lo completa. El paso 8
(autorización) llega en B10 y corre antes de la validación (paso 7): quien no tiene el permiso no
llega a saber qué datos acepta la ruta. El paso 9 (idempotencia) llega con los módulos que la
necesiten.

### Configuración

`platform/config/env-schema.ts` valida las variables al arrancar. Si falta una obligatoria o
tiene formato inválido, la API no arranca y lista las variables con problema, nunca sus valores.
Solo se exigen las variables que la API usa hoy; cada bloque agrega las suyas.

### Registros

JSON con Pino. Cada línea de una petición lleva `correlation_id`, `service` y `environment`.
Se ocultan los encabezados `Authorization`, `Cookie` y `X-CSRF-Token`, la cookie de respuesta y
los campos `password`, `token`, `otp_code` y `verification_code`. Los cuerpos de las peticiones
no se registran.

### Identificador de correlación

Si la petición trae `X-Correlation-Id` con un UUID válido, se reutiliza; si no, se genera un
UUID v7. Se devuelve siempre en la cabecera `X-Correlation-Id` y en todo error.

### Errores

Todo error sale con el formato del numeral 14.2:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "El recurso solicitado no existe.",
    "details": [],
    "correlation_id": "01a10f6d-79a4-73f1-94d9-da2a6f95a5d5"
  }
}
```

Un error inesperado responde 500 con un mensaje genérico que incluye el identificador; la traza
queda solo en el registro interno. Códigos de la plataforma: `BAD_REQUEST`, `UNAUTHENTICATED`,
`FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `VALIDATION_FAILED`, `RATE_LIMITED` e
`INTERNAL_ERROR` (`packages/contracts/src/platform/error-response.ts`).

### Acceso

Toda ruta debe declarar cómo se accede a ella con `@Public()`, `@SigningIn()`, `@OwnAccount()` o
`@RequirePermission()` (`platform/access/access.decorators.ts`). Sin declaración, la ruta queda
cerrada. Una prueba (`test/access.test.ts`) falla si alguna ruta de la API no lo declara (ver
«Roles, permisos y autorización»). Las rutas con sesión exigen una sesión válida (ver «Identidad»);
la persona llega al controlador con `@CurrentPrincipal()` y sus permisos con `@CurrentAbility()`.

### Límite de peticiones

`RATE_LIMIT_MAX_REQUESTS` peticiones por dirección IP cada `RATE_LIMIT_WINDOW_SECONDS` segundos.
Detrás de Caddy, la IP real se toma de `X-Forwarded-For` (solo de proxies de red local). Las
rutas de acceso (iniciar sesión, recuperar y restablecer la contraseña, activar la cuenta) tienen
un límite más estricto: 10 por minuto por IP. Además, cada correo tiene su propia espera
progresiva y su bloqueo (ver «Identidad»).

Desde B06 el conteo vive en Valkey (`platform/valkey/valkey-throttler-storage.ts`): un guion de
Valkey cuenta y bloquea en un solo paso, así que no se lo saltan peticiones simultáneas, se
conserva si la API se reinicia y es el mismo para todas sus copias. Si Valkey no responde, toda
petición con límite falla con 500: el límite es un control de seguridad y no se omite. `/health`
no tiene límite (`@SkipThrottle`) para poder informar justamente esa caída; sus revisiones son
baratas y tienen tiempo máximo, y en los servidores Caddy limita el tráfico antes (B07).

### Cabeceras de seguridad (numeral 15.6)

`Strict-Transport-Security`, `Content-Security-Policy` (`default-src 'none'`),
`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`,
`Cache-Control: no-store` y `X-Robots-Tag: noindex`. La página `/api/docs` permite estilos en
línea porque Swagger UI los necesita. CORS solo admite `APP_URL`, `PORTAL_URL` y `PUBLIC_URL`.

## Base de datos (B03)

PostgreSQL 17 con Prisma 7 (ADR-006). El modelo está en [`prisma/schema.prisma`](prisma/schema.prisma)
y las migraciones en `prisma/migrations/`. El cliente de Prisma se genera en `src/generated/`
(fuera del repositorio) al instalar, compilar o ejecutar `db:generate`. El diccionario de las
tablas está en [`docs/manual/datos/core.md`](../../docs/manual/datos/core.md).

### Dos usuarios de base de datos

[`infra/postgres/init/01-roles-and-database.sh`](../../infra/postgres/init/01-roles-and-database.sh)
crea la base `arza_one` (UTF-8, intercalación ICU `es-CO`, zona UTC) y dos usuarios, con las
contraseñas de `MIGRATION_DB_PASSWORD` y `APP_DB_PASSWORD`:

| Usuario          | Lo usa                                       | Puede                                                                                                               |
| ---------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `migration_user` | `pnpm db:migrate` (`DATABASE_MIGRATION_URL`) | Es dueño del esquema y de las tablas; aplica migraciones                                                            |
| `app_user`       | La API y los datos semilla (`DATABASE_URL`)  | Solo lo que cada migración le concede. No es dueño ni superusuario, no salta la seguridad por fila y no borra filas |

### Contexto de empresa y seguridad por fila (ADR-007)

Toda lectura o escritura de datos de negocio pasa por `DatabaseService.withTenant`:

```ts
await database.withTenant({ tenantId, userId }, async (transaction) => {
  await transaction.outboxEvent.create({
    data: { tenantId, eventType: 'quote.accepted', payload },
  });
});
```

`withTenant` valida que los identificadores sean UUID, abre una transacción y fija
`app.tenant_id` y `app.user_id` solo para ella (`set_config(..., true)`, equivalente a `SET LOCAL`,
con parámetros). Las políticas RLS comparan cada fila con `core_current_tenant_id()`. Sin contexto
no se ve ni se escribe ninguna fila; al terminar la transacción el contexto desaparece, así que una
conexión reutilizada no lo hereda. Si el trabajo lanza un error, se revierte todo.

### Reglas para cada tabla nueva de negocio

Prisma no expresa estas piezas; van en el SQL de la migración (ver la primera migración):

1. Columna `tenant_id` (primera en los índices compuestos) y las columnas de control.
2. `ENABLE` y `FORCE ROW LEVEL SECURITY` y una política `USING` y `WITH CHECK` con
   `core_current_tenant_id()`.
3. El disparador `core_set_control_columns()`: fija `created_*`, `updated_*` y `version` (sube en
   cada cambio) y ese valor no se puede falsificar desde el código.
4. `GRANT` explícito a `app_user` solo de lo necesario. Sin `DELETE` salvo que el borrado físico
   esté justificado (capítulo 12.1).
5. Pruebas de aislamiento entre empresas y de permiso denegado en `test/int/`.

Las migraciones nuevas se escriben con `prisma migrate diff` y se completan a mano con lo anterior;
`migration_user` no puede crear la base auxiliar que usa `prisma migrate dev`. Una prueba falla si
la base migrada no coincide con el modelo.

## Valkey y colas de trabajos (B06)

`platform/valkey/valkey.module.ts` abre **una sola conexión** a Valkey para toda la API (límite de
peticiones y `/health`). Sin conexión, cada comando falla de inmediato en lugar de quedar en
espera, y ioredis reintenta conectarse solo. La API arranca aunque Valkey no responda.

`platform/queues/` define las colas y los trabajos (ADR-014): el nombre de cada trabajo, el
esquema Zod de sus datos (todo trabajo lleva `tenantId`, `userId` y `correlationId`) y la
política de reintentos (`DEFAULT_JOB_OPTIONS`: 6 intentos con espera creciente). `JobQueue`
valida los datos antes de encolar. El worker procesa los trabajos ([`apps/worker`](../worker/README.md)).

### Interfaz pública para el worker

[`src/platform/index.ts`](src/platform/index.ts) se publica como `@arza/api/platform` y el
módulo de identidad como `@arza/api/iam` (campo `exports` de `package.json`). Es lo único que el worker puede importar de la API (ADR-004):
configuración, `DatabaseService`, empresas semilla, datos que no se registran y colas. Agregar algo
ahí es ampliar ese contrato.

## Identidad (B08, módulo `src/modules/iam`)

Cuentas, inicio de sesión, sesiones y contraseñas según el numeral 15.1 y la ADR-008. Las tablas
están en [`docs/manual/datos/iam.md`](../../docs/manual/datos/iam.md).

| Regla                        | Cómo se cumple                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alta solo por invitación     | `pnpm iam:invitar` crea la cuenta invitada y encola el correo; el enlace vence en 72 horas y sirve una vez. Desde B10 también la pantalla de usuarios, con `iam.user.invite` |
| Contraseñas                  | De 12 a 128 caracteres, sin reglas de composición, fuera de la lista de filtradas ([`data/`](data/README.md)). Argon2id de Node.js, parámetros de OWASP, sal propia          |
| Sesión                       | 256 bits al azar en la cookie `__Host-arza_session` (HttpOnly, Secure, SameSite=Lax); en la base solo su huella. Vence a las 8 horas sin uso y a las 12 en total             |
| Antifalsificación            | Código por sesión (HMAC con `CSRF_SECRET`) en la cabecera `X-CSRF-Token` y origen propio en toda operación que modifica datos                                                |
| Espera y bloqueo             | 1, 2, 4 y 8 segundos tras cada fallo; al quinto, 15 minutos con evento de seguridad, alerta en la bandeja de salida y auditoría. Igual para correos sin cuenta               |
| El error no revela el correo | Mismo código y mensaje para correo inexistente, contraseña equivocada o cuenta no activa; sin cuenta se calcula igual un hash para gastar el mismo tiempo                    |
| Recuperación                 | Enlace de 30 minutos; al usarlo se cierran todas las sesiones y se avisa por correo                                                                                          |
| Cambio de contraseña         | Pide la actual; cierra todas las sesiones, incluida la actual, y avisa por correo                                                                                            |

Los correos los envía el worker (trabajo `iam.account-email`). El trabajo solo lleva el usuario y
el propósito: el enlace se crea al enviarlo, así su llave nunca queda guardada en la cola.

**Cómo encuentra la empresa.** Al iniciar sesión todavía no se sabe la empresa. Unas funciones
estrechas de la base de datos (`iam_find_login_user`, `iam_find_session`, `iam_find_token`) dicen
a qué usuario y empresa pertenece un correo, una sesión o un enlace; todo lo demás ocurre dentro de
la transacción de esa empresa. Por eso el correo es único en toda la plataforma.

## Segundo factor y seguridad de sesión (B09)

| Regla                           | Cómo se cumple                                                                                                                                                             |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Obligatorio por tipo de usuario | Siempre para los internos (no se puede desactivar). En el portal, para quien tenga `mfa_required` (asignar el rol `CLIENTE_ADMIN` lo activa, B10); opcional para los demás |
| Dos pasos                       | La contraseña correcta abre una sesión a medias de 10 minutos que solo atiende el segundo paso; al completarlo la sesión recibe una llave nueva y sus 12 horas             |
| TOTP                            | `otpauth` (MIT): seis dígitos cada 30 segundos, se acepta el anterior y el siguiente, y cada código sirve una sola vez (se guarda el último paso usado)                    |
| Secreto cifrado                 | AES-256-GCM con `FIELD_ENCRYPTION_KEY` (`src/platform/crypto/field-cipher.ts`), atado a la empresa y la persona; la base rechaza un secreto sin cifrar                     |
| Códigos de recuperación         | Diez de 16 caracteres, de un solo uso; solo su huella SHA-256. Usar uno deja evento de seguridad y aviso por correo                                                        |
| Cinco códigos equivocados       | Cierran la sesión y bloquean la cuenta 15 minutos, con evento de seguridad grave, alerta en la bandeja de salida y auditoría (también al confirmar la identidad)           |
| Confirmar la identidad          | `POST /v1/auth/reauthenticate`; vale 30 minutos. Lo exigen: códigos nuevos, cambiar de celular y desactivar                                                                |
| Sesiones activas                | La lista y el cierre remoto; como cada petición valida la sesión en la base, el cierre surte efecto en la siguiente petición                                               |
| Dispositivo nuevo (15.5)        | Marca aleatoria en la cookie `__Host-arza_device` (400 días; solo su huella en `iam_known_devices`). El primer equipo no avisa; los siguientes dejan evento y correo       |
| Avisos por correo               | Activó, cambió, desactivó o reiniciaron el segundo factor; códigos nuevos; código usado; equipo nuevo. Nunca llevan códigos ni secretos                                    |

**Reiniciar el segundo factor de alguien** que perdió el celular y los códigos (desde B10 también
en la pantalla de usuarios, con el permiso `iam.user.reset_mfa`). Antes, confirme la identidad de la persona
por otro medio:

```bash
pnpm iam:reiniciar-segundo-factor --correo ana@demo-uno.test
```

Cierra todas sus sesiones, deja auditoría y evento de seguridad, y le avisa por correo. Al volver a
entrar, la persona configura el segundo factor de nuevo.

**Invitar a una persona** (con `pnpm infra:up` y `pnpm dev` encendidos):

```bash
pnpm iam:invitar --empresa demo-uno --correo ana@demo-uno.test --nombre "Ana Pérez" --tipo interno
```

`--empresa` acepta `plataforma`, `demo-uno`, `demo-dos` o el identificador de la empresa; `--tipo`,
`interno` (aplicación) o `portal`. Si la invitación sigue pendiente, la reenvía. Para un
administrador de cliente agregue `--exige-segundo-factor`.

## Roles, permisos y autorización (B10)

Permisos por rol y por registro con CASL (ADR-009). El catálogo del anexo G, la matriz del numeral
15.3 y los 16 roles del sistema viven en `packages/contracts/src/iam/` y la semilla los carga en
cada empresa. La tabla legible de qué tiene cada rol está en
[`permisos-por-rol.md`](../../docs/manual/datos/permisos-por-rol.md) y las tablas en
[`iam.md`](../../docs/manual/datos/iam.md).

| Regla                                    | Cómo se cumple                                                                                                                                                                                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cada punto declara su permiso            | `@RequirePermission('iam.user.lock')`, `@OwnAccount()` (solo en `/v1/me` y `/v1/auth`), `@SigningIn()` o `@Public()`. `test/access.test.ts` falla si alguna ruta no declara nada, si nombra un permiso fuera del catálogo o si usa `@OwnAccount()` fuera de su lugar |
| Permisos de la persona                   | La suma de sus roles vigentes (no retirados, empezados y sin vencer), calculada en cada petición: retirar un rol surte efecto en la siguiente                                                                                                                        |
| «manage» no es comodín                   | CASL trata «manage» como cualquier acción; `buildAbility()` lo desactiva para que `party.due_diligence.manage` no incluya aprobar (B13)                                                                                                                              |
| Sin el permiso                           | 403 `PERMISSION_DENIED`, sin decir qué permiso falta. La guarda va después de la protección CSRF y antes de pedir confirmar la identidad                                                                                                                             |
| «Solo lo propio» (letra P)               | El permiso pasa la ruta; el caso de uso revisa el registro con `canOnRecord()` y responde 404 si no es de la persona (numeral 15.5, BOLA)                                                                                                                            |
| Respuesta según el rol                   | La ficha de un usuario trae sus datos de seguridad solo a quien puede bloquear o reiniciar el segundo factor; a los demás, `security: null`                                                                                                                          |
| Nadie se asigna permisos a sí mismo      | La API responde 403 `SELF_PERMISSION_CHANGE` al asignarse o retirarse un rol, al editar un rol que se tiene y al registrar una delegación a su favor; la base de datos lo impide además con restricciones                                                            |
| Roles del sistema                        | No se editan (422 `SYSTEM_ROLE_READONLY`); la semilla los deja como dice la matriz y audita cada corrección (`iam.role.sync`)                                                                                                                                        |
| Auditor por tiempo limitado              | Su asignación siempre vence, a los 90 días como máximo (422 `ROLE_EXPIRY_INVALID`)                                                                                                                                                                                   |
| Administrador del cliente                | Asignar `CLIENTE_ADMIN` vuelve obligatorio el segundo factor de esa cuenta                                                                                                                                                                                           |
| Toda persona interna                     | Recibe COLABORADOR al ser invitada (por la pantalla o por el comando)                                                                                                                                                                                                |
| Alerta de cada cambio de permisos (15.5) | Auditoría, evento de seguridad `iam.permissions.changed` y alerta `security.alert` en la bandeja de salida, en la misma transacción; correo a la persona cuando cambian sus roles                                                                                    |
| Delegaciones                             | Solo aprobaciones que quien delega tiene hoy, hasta 60 días, nunca a uno mismo. Quien no ve la lista de usuarios indica el correo de quien recibe                                                                                                                    |

Las acciones de alto riesgo («+ conf.» en la tabla de puntos) piden además confirmar la identidad
en los últimos 30 minutos, como en B09.

**Para un módulo nuevo:** declare cada ruta con `@RequirePermission()` y un permiso del catálogo.
Si el permiso tiene «solo lo propio», arme en cada registro el campo `involved_user_ids` con las
personas relacionadas (quien lo creó, sus miembros, a quien está asignado) y revíselo con
`canOnRecord(ability, código, registro)` usando `@CurrentAbility()`. Agregar un permiso exige
agregarlo al catálogo y a la matriz, y regenerar `permisos-por-rol.md` con
`pnpm --filter @arza/contracts test -u`.

**Dar el primer rol de administrador** (desde la pantalla nadie se asigna roles a sí mismo):

```bash
pnpm iam:asignar-rol --correo ana@demo-uno.test --rol ADMIN_PLATAFORMA
```

`--vence dd/mm/aaaa` fija el último día del rol (obligatorio para `AUDITOR`). La asignación queda a
nombre del sistema en la auditoría y la persona recibe un aviso por correo.

## Auditoría y trazabilidad (B11, módulo `src/modules/audit`)

Evidencia inalterable de todo lo que ocurre (ficha 17.20, ADR-012). Las tablas están en
[`aud.md`](../../docs/manual/datos/aud.md).

| Regla                            | Cómo se cumple                                                                                                                                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Toda escritura deja su evento    | El caso de uso llama a `recordAuditEvent()` (o `recordSecurityEvent()`) dentro de su transacción. `DatabaseService.withTenant` revierte la transacción que escribió sin evento; las excepciones van en `UnauditedWrite` con su porqué                     |
| Una prueba lo comprueba          | `test/int/audit/write-routes-audited.int.test.ts` toma del OpenAPI cada ruta `POST`, `PUT`, `PATCH` o `DELETE`, la llama con un identificador de correlación y exige un evento con ese identificador. Una ruta nueva sin su llamada hace fallar la prueba |
| Nadie modifica la auditoría      | `app_user` solo lee e inserta; no tiene acceso a las particiones                                                                                                                                                                                          |
| Cadena de hash                   | La base de datos fija `seq`, `prev_hash` y `hash` al insertar; `aud_verify_chain()` encuentra el primer evento faltante, alterado, desunido o borrado al final                                                                                            |
| Valor anterior y nuevo           | `changesBetween(antes, después, restringidos)`: de los restringidos solo «cambió»                                                                                                                                                                         |
| Consultar también queda auditado | Cada consulta, historial, exportación y verificación deja su evento                                                                                                                                                                                       |
| Verificación diaria              | El worker ejecuta `audit.chain-check` a las 3:00 a. m.: particiones de los próximos meses y verificación de cada empresa                                                                                                                                  |

**Para un módulo nuevo:** en cada caso de uso que escribe, registre el evento con
`recordAuditEvent()` en la misma transacción, con la acción en el formato del permiso
(`crm.quote.approve`) y `changes: changesBetween(...)`, marcando los campos restringidos. Agregue
la llamada de cada ruta nueva que escribe a `test/int/audit/support/write-route-calls.ts`, y el
nombre de la acción a `apps/web/src/features/audit/labels.ts`. Para el historial de una ficha
use `<EntityHistory entityType="..." entityId={...} />` en la web.

## Núcleo: organización, catálogos, consecutivos y parámetros (B12, módulo `src/modules/core`)

Datos maestros de cada empresa (ficha 17.1). Las tablas están en
[`core.md`](../../docs/manual/datos/core.md).

| Regla                                            | Cómo se cumple                                                                                                                                                                        |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un parámetro nunca se sobrescribe                | `POST /v1/parameters/{key}/versions` crea una vigencia que empieza hoy o más adelante y cierra la anterior el día antes; el disparador `core_parameters_keep_history` impide el resto |
| Cambiar un parámetro deja valor anterior y nuevo | El evento `core.parameter.update` guarda `value.from` y `value.to`                                                                                                                    |
| Un cargo o proceso con registros no se elimina   | `DELETE` responde 409 `CORE_RECORD_IN_USE` si tiene subordinados, cargos, procesos a cargo, centros de costo o personas (`usersInPosition()` del módulo de identidad)                 |
| Ninguna jerarquía es circular                    | `createsCycle()` (dominio) antes de guardar; 422 `CORE_HIERARCHY_CYCLE`                                                                                                               |
| Consecutivos sin saltos ni duplicados            | `nextBusinessCode(tx, key, now)` bloquea la fila del tipo y el año dentro de la transacción del caso de uso; si se revierte, el número vuelve                                         |
| Días hábiles con festivos y horario              | `businessDeadline(tx, from, days)`: horario `work.schedule` vigente ese día y festivos de la empresa. Los festivos de Colombia los calcula `colombianHolidays(year)`                  |
| Una sola sede principal                          | Al marcar una, las demás dejan de serlo; la principal no se inactiva ni se elimina                                                                                                    |

**Para un módulo nuevo:** pida el código de cada registro con `nextBusinessCode(tx, 'crm.quote',
now)` dentro de la misma transacción que lo crea (el tipo de consecutivo se crea en la semilla del
módulo o en Administración › Consecutivos), y calcule los vencimientos con
`businessDeadline(tx, desde, días)`. Ambos se importan de `src/modules/core/index.ts`; nunca lea
las tablas `core_` directamente. Un parámetro nuevo se agrega a `PARAMETER_DEFINITIONS` y a
`parameterValueSchema` en `packages/contracts/src/core/calendar.ts`.

### Comunicados del acceso (B36A)

| Regla                                             | Cómo se cumple                                                                                                                                                              |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Los administra solo quien tiene el permiso        | `core.announcement.manage`: Dirección y Administrador de plataforma                                                                                                         |
| Vigencia de una fecha a otra, en hora de Colombia | `announcementStatus()` (dominio): programado, vigente, vencido o terminado. La base exige fin ≥ inicio; crear o editar con fin pasado responde 422 `CORE_ANNOUNCEMENT_PAST` |
| Nunca se borran                                   | `POST /v1/announcements/{id}/end` los termina antes de tiempo; uno terminado no se edita (409 `CORE_ANNOUNCEMENT_ENDED`). Cada cambio queda en la auditoría                 |
| Imagen opcional segura                            | La misma carga de la foto de perfil (`PROFILE_IMAGES`): PNG o JPG de hasta 2 MB, propia y revisada por el antivirus                                                         |
| La lectura pública no expone más de lo necesario  | `GET /v1/public/announcements?audience=staff\|clients`: sin sesión, 60 por minuto, solo los vigentes hoy de la empresa de `PUBLIC_SITE_TAX_ID`, máximo 10, sin autor        |

`pnpm db:seed` carga en cada empresa: los festivos de 2025 a 2030, el horario laboral, el catálogo
de tipos de documento y el organigrama **provisional** (`core-seed-data.ts`). La semilla solo crea
lo que falta: nunca deshace lo que la empresa cambió.

## Terceros (B13, módulo `src/modules/party`)

Registro único de cada persona u organización (ficha 17.3). Las tablas están en
[`pty.md`](../../docs/manual/datos/pty.md).

| Regla                                            | Cómo se cumple                                                                                                                                                                   |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documento único y NIT con su dígito              | Índice único `(tenant_id, id_type, id_number)` y restricción con `pty_nit_check_digit()`; el contrato valida lo mismo en la web y la API                                         |
| Crear con documento repetido ofrece el existente | 409 `PARTY_DUPLICATE`; `GET /v1/parties/search?id_number=` devuelve el tercero, o el que se conservó si el documento es de un duplicado fusionado                                |
| Datos personales con finalidad y autorización    | Obligatorios en personas (contrato y restricción de la base); la finalidad sale del catálogo `personal_data_purposes`                                                            |
| Cuentas bancarias cifradas con doble aprobación  | `FieldCipher` con contexto de empresa y fila; `reviewed_by <> created_by` en la base; el disparador `pty_keep_reviews` impide cambiar una cuenta revisada                        |
| Conocimiento aprobado por otra persona           | Solo Dirección tiene `party.due_diligence.approve`; quien registró no aprueba. «Apto» = último aprobado y vigente                                                                |
| La fusión conserva el historial de ambos         | El duplicado queda con `merged_into_id` y `deleted_at`; papeles, contactos, cuentas y conocimiento pasan al que se conserva; evento `party.merge` y `party.merged` en la bandeja |
| La línea de tiempo muestra solo lo que el rol ve | `entityHistory()` del módulo de auditoría con los registros del tercero; los de cuentas bancarias solo con `party.bank_account.read`                                             |

**Para un módulo nuevo:** guarde `party_id` con llave foránea `(tenant_id, party_id)` a
`pty_parties`, escuche `party.merged` para reasignar sus registros, y antes de facturar o contratar
exija que la ficha diga `due_diligence.state = 'approved'` (ficha 17.3). Nunca lea las tablas
`pty_` directamente.

`pnpm db:seed:demo` carga en las empresas de demostración tres organizaciones (dos de ellas son la
misma escrita distinto, para ensayar la fusión) y dos personas de contacto, todas ficticias.

## Archivos (B14, módulo `src/modules/doc`)

Carga, análisis y descarga de archivos (numeral 13.2, ADR-013). La tabla está en
[`doc.md`](../../docs/manual/datos/doc.md).

| Regla                                     | Cómo se cumple                                                                                                                                                                                                         |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Garage nunca queda expuesto               | Los enlaces temporales son de la API (`/v1/files/uploads/…` y `/downloads/…`): el contenido pasa por ella. La llave tiene 256 bits y Valkey guarda solo su huella                                                      |
| Lista blanca por contenido real           | El contrato revisa tipo, extensión y tamaño; el worker reconoce el tipo por los primeros bytes (`detectFileType()`): un ejecutable renombrado como PDF queda `type_mismatch`                                           |
| Antivirus antes de aceptar                | `scanWithClamav()` usa la orden INSTREAM de clamd. Si ClamAV no responde, el trabajo se reintenta y el archivo sigue «en análisis»: nunca se acepta sin revisar                                                        |
| Huella SHA-256 fija                       | La calcula el worker; el disparador `doc_keep_analyzed_files` no deja cambiarla después                                                                                                                                |
| Descarga solo con permiso y por 5 minutos | El enlace general es solo de archivos propios (y del Word de las plantillas, para quien las administra); lo adjunto a un registro lo entrega su módulo. Vence a los cinco minutos y la respuesta es siempre un adjunto |
| Registro de accesos                       | Pedir el enlace y descargar dejan `doc.file.download_link` y `doc.file.download` en la auditoría; un virus deja además el evento de seguridad `doc.file.virus_detected`                                                |

**Para un módulo nuevo:** guarde el `file_id` del archivo y decida quién lo ve según sus propios
registros; para servirlo, use el índice del módulo `doc` (nunca la tabla `doc_files` ni Garage
directamente).

Las pruebas de integración levantan Garage y un ClamAV con una sola firma, la del archivo de
ensayo EICAR, que arranca en segundos (`test/int/support/file-services.ts`).

## Documentos, versiones y expedientes (B18, módulo `src/modules/doc`)

Documento lógico, versiones con su ciclo y su PDF, carpetas y expedientes, vínculos y registro de
accesos (ficha 17.4). Las tablas están en [`doc.md`](../../docs/manual/datos/doc.md).

| Regla                             | Cómo se cumple                                                                                                                                                                           |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Código de PR-SGC-001 sin saltos   | `nextPlainCode()` del núcleo, un consecutivo sin año por tipo y proceso, en la misma transacción que crea el documento                                                                   |
| Una sola versión vigente          | Publicar deja obsoleta la anterior en la misma transacción, con el bloqueo del documento; el disparador `doc_keep_versions` rechaza una segunda vigente o una segunda versión en trámite |
| Lo vigente no cambia              | El disparador no deja cambiar el contenido de una versión fuera del borrador, ni los datos del documento publicado sin publicar otra versión                                             |
| Quien elabora no aprueba          | Regla de `allowedActions()` y restricción `doc_versions_approver_check` en la base de datos                                                                                              |
| Visibilidad                       | Quien solo ve «lo propio» (Colaborador) ve lo que creó y los vigentes de su proceso; lo restringido exige además `doc.restricted.read`, que se da por persona con un rol propio          |
| PDF de Word y Excel               | El trabajo `doc.version-render` del worker usa Gotenberg (`GOTENBERG_URL`); mientras no está listo, la versión no se envía a revisión                                                    |
| Huella al descargar               | `VersionDownloadsUseCase` recalcula el SHA-256 antes de emitir el enlace; si no coincide deja el evento de seguridad `doc.file.integrity_failed`                                         |
| Terceros sin dependencia circular | Documentos pide los terceros por el puerto `DOC_PARTY_LOOKUP`, que implementa el módulo de terceros                                                                                      |

`pnpm db:seed` crea en cada empresa la carpeta «Sistema de Gestión de Calidad», una por proceso, y
«Expedientes» (`seedDocFolders()`).

## Control documental del SGC (B19, módulo `src/modules/doc`)

Solicitud de Acción Documental, trámite de las versiones, constancia de lectura, Listado Maestro
y carga inicial (ficha 17.4, capítulo 18, ADR-023). Tablas en
[`doc.md`](../../docs/manual/datos/doc.md).

| Regla                                          | Cómo se cumple                                                                                                                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cambios del SGC con solicitud                  | `usableChangeRequest()` exige una solicitud aprobada, sin usar, que pida esa acción para ese documento (o ese tipo y proceso); al publicar o declarar obsoleto queda ejecutada |
| Trámites en el motor                           | `seedDocWorkflows()` publica los flujos `doc.change_request` y `doc.version`; el módulo se inscribe con `onWorkflowTransition()` y sigue cada paso en la misma transacción     |
| Quien pide no decide; quien elabora no aprueba | El oyente rechaza el paso (también desde «Mis tareas» y por delegación) y la base de datos lo impide con `doc_change_requests_decider_check` y `doc_versions_approver_check`   |
| Publicar avisa                                 | `requestReading()` deja una constancia pendiente por persona de los cargos «Aplica a» y el evento `doc.acknowledgement.requested`                                              |
| Listado Maestro                                | Se arma con los documentos mismos; la exportación usa las mismas columnas que la carga inicial                                                                                 |
| Carga inicial                                  | `pnpm doc:importar-listado` (`importMasterList()`): revisa, sube por el antivirus, crea con el código del listado, publica con el PDF listo y concilia                         |

**Para otro módulo con trámite:** inscríbase con `onWorkflowTransition(tipoDeRegistro, oyente)` del
índice de `wf` al arrancar (`onModuleInit`) y siembre su flujo con `seedPublishedFlow()`.

## Formatos digitales y generación de documentos (B20, módulo `src/modules/doc`)

Formatos con su esquema versionado, registros diligenciados con aprobación, plantillas de salida
HTML y Word y PDF con el encabezado institucional (ficha 17.4, capítulo 18, numeral 13.2). Tablas
y variables de las plantillas en [`doc.md`](../../docs/manual/datos/doc.md#formatos-digitales-y-generación-de-documentos-b20).

| Regla                                       | Cómo se cumple                                                                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El registro conserva la versión del formato | `doc_form_records` guarda `template_id` y `template_version`, amarrados por llave foránea; el disparador impide cambiarlos y un formato publicado no cambia                     |
| Datos validados                             | `formDataSchema()` (contratos) con los campos de la versión del registro: el borrador acepta lo incompleto; enviar exige lo obligatorio                                         |
| Aprobación en el motor                      | `seedDocForms()` publica los flujos `doc.form_record.direction` y `doc.form_record.quality`; el oyente `followFormRecordFlow()` sigue cada paso, también desde «Mis tareas»     |
| Quien diligencia no aprueba                 | El oyente rechaza el paso (incluso por delegación) y la base de datos lo impide con `doc_form_records_approver_check`                                                           |
| PDF con encabezado y pie institucionales    | El trabajo programado `doc.pdf-render` (`renderPendingPdfs()`) arma el documento con `@arza/templates` y lo convierte con Gotenberg (Chromium para HTML, LibreOffice para Word) |
| Copia no controlada                         | El mismo trabajo estampa el pie (código, versión, vigencia y leyenda) en la copia de consulta de cada versión vigente (`stampWithGotenberg()`)                                  |
| FT-SGC-001 y FT-SGC-002                     | Al decidirse una solicitud queda su FT-SGC-001 (`recordChangeRequestForm()`); aprobar la revisión de una versión exige su FT-SGC-002 terminado (`assertChecklistDone()`)        |
| Auditoría sin datos personales              | Los eventos de un registro guardan el código, el formato y los nombres de los campos, nunca sus valores                                                                         |

## Retención, disposición y búsqueda (B21, módulo `src/modules/doc`)

Tabla de retención RE-SGC-005, propuesta mensual de disposición con su acta y búsqueda de texto
completo (ficha 17.4, numerales 12.4 y 13.2). Tablas y reglas en
[`doc.md`](../../docs/manual/datos/doc.md#retención-disposición-y-búsqueda-b21).

| Regla                                               | Cómo se cumple                                                                                                                                                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Una sola definición de la retención                 | Las funciones `doc_retention_rule_of`, `doc_retention_base_on` y `doc_retention_due_on` de la base de datos: las usan la API, el worker y los disparadores                                                               |
| Nada se elimina sin regla vencida y aprobación      | `doc_keep_documents` solo deja pasar a `disposed` un documento cuya regla dice eliminar, ya venció y está en una propuesta aprobada; `doc_keep_analyzed_files` solo deja eliminar los archivos de un documento eliminado |
| Quien envía no aprueba                              | El oyente `followDispositionFlow()` rechaza el paso (también desde «Mis tareas» y por delegación) y la base de datos lo impide con `doc_disposition_proposals_decider_check`                                             |
| Propuesta mensual                                   | El trabajo `doc.disposition-propose` (cada día 6:10 a. m.) crea la del mes si no existe y hay vencidos; `POST /v1/dispositions/propose` hace lo mismo a pedido. Lo rechazado se vuelve a proponer el mes siguiente       |
| Ejecución y acta                                    | `doc.disposition-execute` (cada minuto) marca los documentos, borra sus archivos de Garage y genera el acta con `@arza/templates` y Gotenberg; repetirlo no cambia nada                                                  |
| La búsqueda nunca muestra lo que la persona no abre | `DocumentSearchUseCase` ordena con la búsqueda de PostgreSQL (`doc_spanish`: español sin tildes) y después filtra con `visibleDocuments()`, la misma regla de la ficha; lo restringido nunca muestra fragmento           |
| Texto de los PDF                                    | `doc.text-extract` (cada minuto) lee con pdfjs-dist el PDF de cada versión vigente y lo guarda en `doc_version_texts`; un PDF escaneado queda «failed» y se busca por código y título                                    |
| Lo que escribe la persona no es un operador         | `searchTerms()` deja solo letras, números y guiones antes de armar la consulta                                                                                                                                           |
| Carga del RE-SGC-005                                | `pnpm doc:importar-retencion --correo <correo> --tabla <archivo.csv> [--aplicar]`: revisa cada fila; con `--aplicar` y sin problemas crea las reglas que faltan, todas o ninguna                                         |

## CRM: prospectos, oportunidades y actividades (B22, módulo `src/modules/crm`)

Prospectos, embudo de oportunidades, actividades con recordatorio, campañas e informe del embudo
RE-COM-001 (ficha 17.6). Tablas y reglas en [`crm.md`](../../docs/manual/datos/crm.md).

| Regla                                 | Cómo se cumple                                                                                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Todo prospecto guarda su autorización | `captureLead()` registra la persona con `registerProspect()` (terceros) y su autorización con `grantConsent()` (privacidad, origen `crm_lead`) en la misma transacción                          |
| La tarea de contacto                  | El flujo `crm.lead` (semilla `seedCrmWorkflows`) asigna al rol Comercial «Contactar al prospecto»; el oyente `followLeadFlow()` califica o descarta el prospecto si se atiende desde Mis tareas |
| Una oportunidad perdida exige motivo  | El catálogo `crm_lost_reasons` y `crm_opportunities_lost_check`; ganada o perdida ya no cambia (`crm_keep_closed_opportunities`)                                                                |
| Ganar vuelve cliente al tercero       | `makeCustomer()` (terceros): sin documento no se gana; con él queda activo y con el papel de cliente                                                                                            |
| Dinero sin pérdida de centavos        | `numeric(18,2)` en la base y `decimal.js` en `domain/money.ts`: ponderado y totales con redondeo de la mitad hacia arriba                                                                       |
| Recordatorios                         | `crm.activity-remind` (cada minuto) avisa una vez, por la bandeja de salida, las actividades de los próximos 30 minutos; cambiar la hora vuelve a programarlo                                   |
| Informe RE-COM-001                    | `funnelReport()` (cálculo puro, con pruebas al centavo) y `funnelCsv()` (punto y coma, fechas dd/mm/aaaa); la descarga queda en la auditoría como `crm.report.export`                           |

## Portafolio y cotizaciones (B23, módulos `src/modules/crm` y `src/modules/fin`)

Portafolio de servicios, cotizaciones con versiones, aprobación por descuento, PDF FT-COM-001,
envío y aceptación en línea con evidencia (ficha 17.6, anexo D), y los parámetros tributarios
vigentes. Tablas y reglas en [`crm.md`](../../docs/manual/datos/crm.md) y
[`fin.md`](../../docs/manual/datos/fin.md).

| Regla                     | Cómo se cumple                                                                                                                                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Totales al centavo        | `quoteTotals()` (contratos, decimal.js) redondea cada línea con la mitad hacia arriba y suma las líneas; lo usan la API al guardar y la web al mostrar. Diez casos calculados a mano en `quote-totals.test.ts`                               |
| Impuestos vigentes        | `taxRatesOn()` (módulo `fin`) da la tarifa del día; el ítem guarda la tarifa usada. Semilla `seedTaxParameters()`: IVA 19 % y 0 %; los demás parámetros entran por autorizar                                                                 |
| Tope de descuento         | Parámetro con vigencia `crm.discount_cap` (núcleo, 10 % en la semilla); al pedir el envío se compara con el mayor descuento por ítem                                                                                                         |
| Solo la Dirección aprueba | `crm.quote.approve` se retiene a Comercial en la matriz (`WITHHELD`); el flujo `crm.quote` asigna la tarea al rol Dirección; `assertNotAuthor()` impide aprobar la propia, también desde Mis tareas                                          |
| Una enviada no se edita   | La API solo edita borradores y el disparador `crm_keep_quotes` impide cambiar el contenido fuera de borrador; los ítems solo se escriben en borrador (`crm_keep_quote_items`)                                                                |
| PDF y correo              | `crm.quote-work` (cada 20 s): `quoteHtml()` arma el FT-COM-001 con el marco institucional, Gotenberg lo convierte y `storeGeneratedPdf()` (doc) lo guarda con su huella; luego emite el enlace (solo su huella en la base) y envía el correo |
| No se acepta una vencida  | `publicStateOf()` revisa la fecha en cada respuesta (409 `QUOTE_EXPIRED`) y `crm.quote-expire` (cada día, 0:05) las marca vencidas y avisa al autor                                                                                          |
| Evidencia                 | Aceptar o rechazar guarda fecha, IP, navegador, nombre, motivo y la huella del PDF; abrir la cotización o su PDF queda en la auditoría (`crm.quote.client_view` · `client_download`)                                                         |
| Permiso denegado          | Desde B23, cada 403 por permiso deja el evento de seguridad `access.permission_denied` (anexo D, M05-H012)                                                                                                                                   |

## Contratos (B24, módulo `src/modules/contract`)

Contratos, acuerdos de confidencialidad y órdenes de servicio generados desde las plantillas
CT-COM y OS-COM con la biblioteca de cláusulas aprobadas, control de cláusulas modificadas,
aprobación de la Dirección, PDF definitivo, firma manuscrita digitalizada, obligaciones, otrosíes,
prórrogas, terminación y alertas de vencimiento (ficha 17.7). Tablas y reglas en
[`ctr.md`](../../docs/manual/datos/ctr.md).

| Regla                                      | Cómo se cumple                                                                                                                                                                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Idéntico al modelo salvo las variables     | `fillClause()` (contratos) reemplaza solo las variables `{{así}}`; `fitsModel()` comprueba que todo lo demás es igual letra por letra. `composeClauses()` (dominio) arma el texto desde la plantilla y la biblioteca              |
| Una cláusula modificada exige la Dirección | Al guardar el borrador, una cláusula cuyo texto o título se aparta de la biblioteca queda `modified` y una agregada `added`. Aprobar exige `reviewed_clause_ids` con todas ellas; desde Mis tareas no se aprueba (`reviewInCard`) |
| Solo la Dirección aprueba                  | `contract.approve`, `terminate`, `renew` y `clause.manage` son de la Dirección en la matriz; el flujo `ctr.contract` asigna la tarea al rol; `assertNotAuthor()` impide aprobar el propio                                         |
| Un aprobado no se edita                    | La API solo edita borradores y el disparador `ctr_keep_contracts` impide cambiar el contenido fuera de borrador; las cláusulas solo se escriben en borrador (`ctr_keep_contract_clauses`)                                         |
| PDF definitivo                             | `ctr.pdf-render` (cada 20 s): `contractHtml()` arma el texto con el marco institucional, Gotenberg lo convierte y `storeGeneratedPdf()` (doc) lo guarda con su huella SHA-256                                                     |
| Firma manuscrita                           | `register-signature` recibe un PDF que la persona subió y pasó el antivirus, con fecha entre la aprobación y hoy; el contrato queda vigente                                                                                       |
| Alertas a 90, 60 y 30 días                 | `ctr.follow-up` (cada día, 6:15): `expiryAlertDue()` decide el umbral; el contrato queda «por vencer» y el responsable recibe la tarea del flujo `ctr.expiry` (con `initiator`) y el aviso; al pasar el fin queda terminado       |
| Obligaciones                               | El mismo trabajo avisa al responsable 7 días antes y marca vencida la que pasó su fecha                                                                                                                                           |
| Otrosíes y prórrogas                       | El otrosí lo aprueba la Dirección (flujo `ctr.amendment`); la prórroga la crea la Dirección ya aprobada; los dos rigen al registrar su copia firmada, que cambia la fecha de fin o el valor                                       |
| Solo lo propio                             | Talento humano y Colaborador ven los contratos de los que son responsables o autores (`visibleContracts()`, `canSeeContract()`); los demás responden 404                                                                          |
| Desde la cotización aceptada               | `acceptedQuote()` (índice del CRM) llena el asistente; el aviso `crm.quote.accepted` lleva a `/app/contratos/nuevo?cotizacion=…`                                                                                                  |

### Firma electrónica (B25, en el mismo módulo)

Nivel 2 del capítulo 19: enlace único y código de seis números al correo, paquete de evidencia y
verificación pública. Tablas y reglas en [`sig.md`](../../docs/manual/datos/sig.md).

| Regla                                  | Cómo se cumple                                                                                                                                                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Solo se envía lo aprobado              | `assertSignable()`: contrato `approved` u otrosí `approved` de un contrato vigente, con su PDF listo. El documento queda `in_signature` y su archivo y huella no cambian (`sig_envelopes_keep`)                   |
| Firmantes autorizados y verificados    | `prepareEnvelope()`: solo contactos `can_sign` del cliente con correo y documento, el conocimiento del tercero aprobado (`partyVerified()`) y, por la empresa, una persona de la Dirección vinculada a su persona |
| Comercial prepara, la Dirección envía  | `signature.envelope.create` y `signature.envelope.send`/`cancel` según la matriz; el envío exige `If-Match` e `Idempotency-Key` (`idempotencyKeyFrom()`, plataforma); la misma llave no lo repite                 |
| Orden de firma                         | `signerOnTurn()`: el cliente en el orden elegido y la empresa de última. Al firmante del cliente le llega su enlace; a la empresa, la tarea del flujo `sig.company`, que solo se cierra firmando desde la ficha   |
| Código al correo                       | `POST /v1/public/signatures/code` lo pide (uno por minuto); el worker lo genera y lo envía (`sig.work`, cada 10 s): la base guarda su huella. 10 minutos y 5 intentos por enlace; al quinto se bloquea            |
| La empresa firma con su segundo factor | `actions/sign` exige `@RecentAuthentication()` (contraseña y código, B09) y que sea la persona elegida                                                                                                            |
| Evidencia encadenada                   | `appendSignatureEvent()` bloquea el proceso y agrega el evento con la huella del anterior (`linkHash()`); la base no deja cambiarlos ni borrarlos (`sig_append_only`); `chainIntact()` lo comprueba               |
| Documento firmado y certificado        | Al firmar todos, el worker une con Gotenberg (`mergeWithGotenberg()`) el PDF aprobado, la página de firmas y el certificado (`@arza/templates`), guarda los dos con su huella y deja el contrato vigente          |
| Verificación pública                   | `POST /v1/public/verifications` con el código o con la huella que calcula el navegador; responde `valid`, `mismatch` o `not_found` sin contenido ni nombres. Cambiar un byte cambia la huella                     |
| Recordatorios y vencimiento            | `sig.follow-up` (cada día, 7:00): recuerda cada 3 días, hasta 3 veces, con un enlace nuevo; pasado el plazo, el proceso vence y el documento vuelve a «aprobado»                                                  |

`pnpm contratos:vincular-firmante --correo <correo> --documento <número>` vincula la cuenta de la
Dirección con su persona en Terceros (su nombre y su documento salen de allí), mientras Talento
humano (M12) vincula a los colaboradores.

#### Llave de la firma (B50, ADR-030)

| Regla                         | Cómo se cumple                                                                                                                                                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Llave obligatoria al arrancar | `SIGNATURE_HMAC_KEY` en la API y el worker (`signature-key-env.ts`): al menos 32 caracteres, sin el valor de ejemplo y, en la API, distinta de `CSRF_SECRET` y `FIELD_ENCRYPTION_KEY`. Se registra solo su identificador                                                       |
| Huellas con llave             | `signature-secrets.ts`: el enlace, el código y la confirmación se guardan como HMAC-SHA256 con la llave de enlaces (`SignatureKeys`, HKDF). Se aceptan también las llaves de `SIGNATURE_HMAC_KEY_PREVIOUS`                                                                     |
| Sello por evento              | `appendSignatureEvent()` guarda `mac` y `mac_key_id`; la base rechaza un evento nuevo sin sello (`sig_events_mac_check`, `NOT VALID`)                                                                                                                                          |
| Final de la cadena            | `sig_envelopes.head_mac`: sello de cuántos eventos tiene la cadena y cuál es el último; lo renuevan cada evento y el sellado (`chainHeadSeal()`)                                                                                                                               |
| Cadenas anteriores            | `pnpm firmas:sellar-cadenas` (`sealSignatureChains()`): un sello por cadena y llave en `sig_chain_seals`, con auditoría `signature.chain.seal`; una cadena alterada no se sella. Deja una constancia por empresa y llave en `sig_key_checkpoints` (`signature.key.checkpoint`) |
| Estado en la ficha            | `chain_protection` (solo con `signature.evidence.read`): `protected`, `protected_since`, `unkeyed` o `mismatch` (`chainProtection()`)                                                                                                                                          |

## Proyectos: estructura y tablero (B26, módulo `src/modules/project`)

Proyectos creados desde un contrato vigente o con la autorización expresa de la Dirección, su
equipo, hitos, iteraciones, lista de pendientes, tablero de trabajo y enlaces (ficha 17.8). Desde
el B27, horas, entregables con su acta firmada, revisiones de código, riesgos, liberaciones,
incidentes, indicadores y cierre. Tablas y reglas en
[`prj.md`](../../docs/manual/datos/prj.md).

| Regla                                       | Cómo se cumple                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Creación desde el contrato                  | `GET /v1/projects/options` lista los contratos vigentes sin proyecto (`contractsInForce()`, índice de Contratos); `POST /v1/projects` toma su cliente y su valor. Un contrato, un proyecto                                                                                                                                                                                    |
| Sin contrato vigente, autoriza la Dirección | `actions/start` exige contrato vigente o autorización (`assertMayStart()`); `actions/request-authorization` abre el trámite `prj.start` en Mis tareas, que la Dirección decide (`followStartFlow()`)                                                                                                                                                                          |
| Un miembro solo ve sus proyectos            | `project.read_member` es «solo lo propio» con los miembros activos como `involved_user_ids` (`canSeeProject()`, `visibleProjects()`); lo ajeno responde 404. La pertenencia se lee en cada solicitud                                                                                                                                                                          |
| El equipo gestiona los ítems                | `project.item.manage` sobre el registro (`findProjectForItems()`); el Líder técnico, en todos los proyectos. Editar el proyecto, hitos, iteraciones y enlaces pide `project.update`                                                                                                                                                                                           |
| Criterios para entrar a una iteración       | `actions/plan` y `prj_items_sprint_check`: una épica o un ítem sin criterios de aceptación no entra; quitar los criterios de un ítem planeado se rechaza                                                                                                                                                                                                                      |
| Tablero                                     | `actions/move`: avanza de a una columna o vuelve a cualquiera anterior (`canMoveItem()`), con el proyecto en ejecución o en riesgo y con `If-Match`. Terminar pide `test_note` y, desde el B27, la última revisión FT-TEC-002 aprobada                                                                                                                                        |
| Tiempo real                                 | `GET /v1/projects/{id}/board`; la web lo vuelve a pedir cada 10 s (`BOARD_REFRESH_SECONDS`). Una versión vieja responde 409 y no pisa el cambio de otro                                                                                                                                                                                                                       |
| Hitos                                       | `billingExceeds()` con decimal.js: entre todos, máximo 100 % del valor, con la fila del proyecto bloqueada                                                                                                                                                                                                                                                                    |
| Iteraciones                                 | Dentro de las fechas del proyecto; una en curso por proyecto (`prj_sprints_one_active`); al cerrar, lo no terminado vuelve a pendientes                                                                                                                                                                                                                                       |
| Avisos                                      | `project.created` al líder, `project.member.added` a quien entra y la decisión de la Dirección al líder (`prj_project_update`)                                                                                                                                                                                                                                                |
| Horas (B27)                                 | `time-entries`: el miembro registra con `project.time.log`; `workDateProblem()` (siete días) y `dayTotalExceeds()` (24 h por persona y día, con las filas del día bloqueadas). `actions/approve` y `actions/return` piden `project.time.approve` y nunca sobre las propias. `GET /v1/time-entries/mine` y `options` para «Mis horas»                                          |
| Entregables y actas (B27)                   | `deliverables`: el equipo prepara (`project.item.manage`); `actions/deliver` pide `project.deliverable.submit` (el Equipo de proyecto no lo tiene), llena el FT-TEC-001 con `recordSystemForm()` (índice de Documentos) y deja el acta `preparing`. El worker `prj.acceptance-work` la envía con `sendAcceptanceSignature()` y lee `signatureOutcome()` (índice de Contratos) |
| Para facturar (B27)                         | Al aceptarse el último entregable de un hito, `markMilestoneBillable()` lo deja `billable` con su valor (decimal.js) y publica `project.milestone.billable` para Facturación (B31); Administrativo y financiero recibe el aviso                                                                                                                                               |
| Revisiones de código (B27)                  | `code-reviews`: lista FT-TEC-002 punto por punto; quien tiene asignado el ítem no se revisa; con un «no cumple» no se aprueba (`reviewProblem()`). Terminar un ítem exige su última revisión aprobada                                                                                                                                                                         |
| Riesgos, liberaciones e incidentes (B27)    | `risks` (`project.update`; uno alto publica `project.risk.high`), `releases` (`project.release.manage`; informe de pruebas en PDF obligatorio, sin edición) e `incidents` (`project.incident.manage`; `INC-AAAA-NNNN`; con datos personales avisa al Oficial de datos)                                                                                                        |
| Indicadores y cierre (B27)                  | `indicators`: avance (el mismo de la ficha), horas, desviación y rentabilidad solo para quien ve todos los proyectos (`seesMoney()`). `control-settings` (costo de la hora, plazo y aceptación tácita), `actions/start-closing` y `actions/close` (`project.close`; `closingProblems()`); cerrado, toda escritura responde 409                                                |

## Mesa de ayuda (B28, módulo `src/modules/service`)

Tiquetes con niveles, prioridades y acuerdos de tiempo cuyo reloj se pausa en espera del cliente,
alerta al 80 % del plazo, escalamiento, conversación con mensajes públicos y notas internas,
garantías por entregable y compensaciones técnicas RE-SAC-001 (ficha 17.9). Tablas y reglas en
[`svc.md`](../../docs/manual/datos/svc.md).

| Regla                       | Cómo se cumple                                                                                                                                                                                                                                                                                                             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quién ve qué                | `service.ticket.read` «solo lo propio» con quien lo pidió, lo registró o lo tiene asignado como `involved_user_ids` (`findVisibleTicket()`, `visibleTickets()`); lo ajeno responde 404. Las notas internas solo las ve quien lee todos los tiquetes                                                                        |
| Registro                    | `POST /v1/tickets` (`service.ticket.create`): código `TIQ-AAAA-NNNN`; cliente, proyecto y entregable por los índices de Terceros y Proyectos (`resolveLinks()`); quien solo registra lo propio queda como `requester_id`                                                                                                   |
| Reloj del acuerdo           | `wf_sla_policies` por prioridad (`policyFor()` crea el de fábrica si falta). `sla-clock.ts` lleva los minutos consumidos en el calendario del acuerdo (horas hábiles con `businessHoursDeadline()` y `businessMinutesElapsed()` del núcleo, o corridas)                                                                    |
| Recorrido                   | `actions/assign` · `escalate` (`service.ticket.assign`), `start` · `wait` · `resume` · `resolve` (`service.ticket.resolve`), `reopen` (quien atiende o quien lo pidió) y `close` (`service.ticket.close`), con `If-Match` y la tabla `TICKET_ACTIONS` (`applyStep()`)                                                      |
| Pausa en espera del cliente | `wait` suma lo corrido y deja vacíos los vencimientos; `resume`, o un mensaje del cliente (`from_client`), los recalcula con lo que queda                                                                                                                                                                                  |
| Alerta al 80 % y vencido    | El worker `svc.sla-work`, cada 5 minutos (`followTicketClocks()`): marca `warned_at` y `breached_at` una vez y publica `service.ticket.warned` · `breached`; el aviso `svc_ticket_alert` va al responsable y al líder del proceso SAC (urgente: llega aunque sea fuera de la jornada, por decisión del dueño del producto) |
| Cierre automático           | `resolve` programa `auto_close_at` al final del quinto día hábil; el mismo worker cierra los que nadie reabrió                                                                                                                                                                                                             |
| Tiquete crítico             | `service.ticket.created` con prioridad `critical` avisa de inmediato al Líder técnico, al líder de Servicio y a la Dirección (PT-TEC-003)                                                                                                                                                                                  |
| Garantías                   | Proyectos avisa en la misma transacción con `onDeliverableAccepted()`; nace la garantía de 90 días. `GET /v1/warranties` (quien lee todos los tiquetes) y `PUT /v1/warranties/{id}` (`service.sla.manage`)                                                                                                                 |
| Compensaciones              | `tickets/{id}/compensations`: propone quien atiende; `actions/decide` y `actions/apply` piden `service.compensation.approve` y nunca sobre la propia (también en la base). La aprobada publica `service.compensation.approved` para Facturación (B31)                                                                      |

## PQRSF, encuestas y base de conocimiento (B29, módulo `src/modules/service`)

PQRSF con radicado, acuse y plazo en días hábiles, respuesta aprobada por otra persona y traslado a
Privacidad o a Calidad; encuesta de satisfacción al resolver un tiquete con su NPS; base de
conocimiento (ficha 17.9). Tablas y reglas en [`svc.md`](../../docs/manual/datos/svc.md).

| Regla                     | Cómo se cumple                                                                                                                                                                                                                                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Radicación pública        | `POST /v1/public/pqrsf` (sin sesión, 5 por minuto por equipo): la empresa sale de `PUBLIC_SITE_TAX_ID` con `tenantIdByTaxId()` (función `core_tenant_by_tax_id`); sin ella responde 503. Código `PQRSF-AAAA-NNNN`, casilla de tratamiento, versión del aviso mostrado (B11) y campo trampa `website` |
| Plazo en días hábiles     | `pqrsfDeadline()`: parámetro con vigencia `service.pqrsf_terms` (por tipo o por la Ley 1581) y `businessDeadline()` del núcleo, contado desde el día siguiente; `warn_on` dos días hábiles antes                                                                                                     |
| Consulta de estado        | `POST /v1/public/pqrsf/status` con radicado y correo en el cuerpo; sin coincidencia exacta, 404. Queda en la auditoría (`service.pqrsf.consult`)                                                                                                                                                     |
| Recorrido                 | `actions/classify` · `assign` (`service.pqrsf.classify`), `draft` · `respond` (`service.pqrsf.respond`), `approve` · `return` (`service.pqrsf.approve`, nunca quien redactó; también en la base) y `close`, con `If-Match` y la tabla `PQRSF_ACTIONS`                                                |
| Traslados                 | Clasificar con `privacy_kind` publica `service.pqrsf.transferred` (Privacidad, B42) y avisa al Oficial de datos; aprobar una queja o un reclamo procedente publica `service.pqrsf.nonconforming` (Calidad, B38) y avisa a Calidad                                                                    |
| Correos y avisos de plazo | El worker `svc.care-work`, cada 30 segundos (`followCustomerCare()`): acuse, respuesta e invitación a la encuesta (la llave del enlace solo va en el correo); `service.pqrsf.warned` · `breached` con el aviso `svc_pqrsf_update` (no urgente)                                                       |
| Encuesta                  | Al resolver, `inviteToSurvey()` en la misma transacción: al correo del usuario que lo pidió o `requester_email`; reemplaza la invitación anterior sin responder. `POST /v1/public/surveys/view` · `answer` (una vez; enlace de 30 días). `service.survey.answered` para el indicador (B39)           |
| NPS                       | `GET /v1/survey-responses` (quien lee todos los tiquetes): `npsOf()` (contratos) y promedio de satisfacción del periodo. `PUT /v1/surveys/{id}` (`service.survey.manage`) cambia textos y encendido                                                                                                  |
| Base de conocimiento      | `kb-articles` con `service.kb.read` (todo rol interno) y `service.kb.manage`; quien no administra solo ve lo publicado (un borrador responde 404). Tabla `KB_ACTIONS`                                                                                                                                |

## Portal del cliente (B30, módulo `src/modules/portal`)

El cliente ve y hace en `/v1/portal/*` lo que le corresponde (ficha 17.10). El módulo no tiene
tablas: compone lo que exponen los índices de Proyectos, Contratos, Servicio, Identidad, Privacidad
y Terceros, siempre filtrado por la empresa cliente de la persona (`iam_users.party_id`). Tablas
nuevas en [`prj.md`](../../docs/manual/datos/prj.md) e [`iam.md`](../../docs/manual/datos/iam.md).

| Regla                      | Cómo se cumple                                                                                                                                                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Puerta del portal          | `PortalAccess.run()`: cuenta `portal` con empresa (si no, 403 `PORTAL_NO_COMPANY`) y términos vigentes aceptados (403 `PORTAL_TERMS_PENDING`; sin términos publicados, 503 `PORTAL_TERMS_UNAVAILABLE`)                            |
| Permisos                   | Cada ruta declara un permiso `portal.*`; el administrador del cliente los tiene todos y el usuario solo proyectos, tiquetes y datos propios. Ninguna persona interna tiene permisos `portal.*`                                    |
| Aislamiento entre clientes | Toda consulta filtra por `party_id`; lo de otra empresa responde 404. `portal-isolation.int.test.ts` recorre todas las rutas del portal y falla si se agrega una sin cubrir                                                       |
| Proyectos                  | Solo los iniciados con `portal_visible`; el usuario, además, los de `prj_client_access`. Avance = tareas terminadas sobre planeadas. Sin horas, dinero, riesgos ni notas del equipo                                               |
| Firmas                     | `POST /v1/portal/signatures/{id}/link`: solo a quien le toca firmar con el correo de su cuenta y con el permiso de esa clase de documento; enlace nuevo de un solo uso (el del correo deja de servir); `signature.link.issue`     |
| Contratos y documentos     | Contratos desde `in_signature`; descargas con enlace temporal (`doc.file.download_link`). Documentos: contratos y otrosíes firmados, actas firmadas y `prj_shared_files`                                                          |
| Soporte                    | Tiquetes `channel = 'portal'` a nombre de la persona; solo mensajes públicos; su respuesta reanuda el reloj si esperaba al cliente. PQRSF `channel = 'portal'` con el acuse al correo. Artículos `audience = 'client'` publicados |
| Usuarios y datos           | `portal.user.manage`: invitar (invitación de siempre), cambiar el rol, activar o desactivar y asignar proyectos, nunca a sí mismo ni a otra empresa. `me` y `me/export` (copia sin secretos, auditada)                            |

## Compras, proveedores y viajes (B33, módulo `src/modules/purchase`)

Solicitud de compra con aprobación por montos, cotizaciones y cuadro comparativo, orden, recepción
y cierre; evaluación de proveedores; viajes con su legalización (ficha 17.12). Tablas y rutas en
[`pur.md`](../../docs/manual/datos/pur.md).

| Regla                    | Cómo se cumple                                                                                                                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aprobación por montos    | Parámetro con vigencia `purchase.approval_tiers` (Núcleo). `purchaseTierOf` ubica el valor en su tramo; el tramo alto exige `purchase.request.approve_high` (solo Dirección), si no 403 `PUR_APPROVAL_LEVEL_REQUIRED` |
| Cotizaciones mínimas     | Al elegir la ganadora (`quoteSelectionOutcome`): sin las que exige el tramo, 409 `PUR_QUOTES_MISSING`. Si la elegida sube de tramo, la solicitud vuelve a aprobación                                                  |
| Segregación de funciones | Quien solicita no aprueba ni recibe; el viajero no aprueba su viaje: 409 `PUR_SEGREGATION_REQUIRED`, y restricciones `*_segregation_check` en la base                                                                 |
| Conocimiento del tercero | La orden solo se emite si el proveedor tiene su último conocimiento aprobado y vigente (`purchaseSupplierRefs` de Terceros); si no, 409 `PUR_SUPPLIER_NOT_VERIFIED`                                                   |
| Solo lo propio           | Las rutas `…/mine` listan lo de la persona; editar, enviar y legalizar exigen ser el autor (lo ajeno responde 404)                                                                                                    |
| Viajes                   | Gastos con soporte desde el día de salida; legalizar exige al menos uno. El saldo se informa, sin movimientos en Finanzas                                                                                             |

## Activos (B34, módulo `src/modules/asset`)

Inventario de activos fijos y licencias, asignación en comodato con contrato firmado,
mantenimientos, bajas y libro de activos (ficha 17.12). Tablas y rutas en
[`ast.md`](../../docs/manual/datos/ast.md).

| Regla                                       | Cómo se cumple                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Todo activo asignado tiene comodato firmado | Asignar llena el CT-ADM-001 con `recordSystemForm()` (índice de Documentos) y deja el activo `reserved`. El worker `ast.loan-work` lo envía con `sendLoanSignature()` y lee `loanSignatureOutcome()` (índice de Contratos): solo firmado queda `assigned`. Lo respaldan la restricción `ast_assignments_signed_loan_check` y el disparador `ast_assets_require_signed_loan` |
| Quién recibe                                | Colaborador interno activo vinculado con su persona en Terceros y su documento; si no, 422 `AST_HOLDER_NOT_READY`                                                                                                                                                                                                                                                           |
| Sin firma                                   | Rechazo, vencimiento (15 días) o anulación (`cancelLoanSignature()`) dejan la asignación `cancelled` y el activo `available`                                                                                                                                                                                                                                                |
| Bajas                                       | Solo de un activo `available`, con fecha, motivo y detalle; si no, 409 `AST_STATUS_INVALID`                                                                                                                                                                                                                                                                                 |
| Solo lo propio                              | Con `asset.read` limitado a lo propio, la persona ve los activos que tiene o está por recibir; lo ajeno responde 404 y el libro, 403                                                                                                                                                                                                                                        |
| Depreciación                                | `straightLineDepreciation` (contratos): informativa, sin movimientos en Finanzas                                                                                                                                                                                                                                                                                            |
| Libro (RE-ADM-003)                          | `POST /v1/assets/book/export`: Excel institucional; cada descarga se audita                                                                                                                                                                                                                                                                                                 |

## Talento humano (B35, módulo `src/modules/hr`)

Vacantes, selección de candidatos, contrato laboral con firma electrónica, vinculación, inducción e
historia laboral (ficha 17.13). Tablas, reglas y rutas en
[`hr.md`](../../docs/manual/datos/hr.md).

| Regla                                    | Cómo se cumple                                                                                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Candidato con autorización               | El registro crea la persona en Terceros (`registerCandidateParty()`) y la autorización de selección vigente en Privacidad en la misma transacción                                                             |
| Descartado con fecha de eliminación      | Descartar fija `retention_until` a doce meses; la restricción `hr_candidates_discard_check` lo exige. El banco de hojas de vida la aplaza doce meses (`…/actions/extend-retention`), nunca la quita           |
| Eliminación al vencer                    | El trabajo `hr.retention` (4:00) borra la hoja de vida (`disposeAttachedFile()` de Documentos), las notas de evaluación y anonimiza la persona, o solo le quita el papel de candidato (`dropCandidateRole()`) |
| Contrato firmado electrónicamente        | Contratos firma el PDF con `sendEmploymentSignature()`: primero la persona, luego la Dirección designada con autenticación reciente (`signEmploymentAsCompany()`)                                             |
| Vincular exige el contrato firmado       | El disparador `hr_employees_require_signed_contract` impide un colaborador `active` sin contrato `signed` con su PDF sellado                                                                                  |
| Vincular crea cuenta, inducción y equipo | En una transacción: cuenta e invitación (Identidad), tareas de inducción con su responsable, 13 ítems de historia laboral y el evento `employee.hired`, que avisa a cada responsable (`hr_onboarding_task`)   |
| Historia laboral y salario restringidos  | El expediente exige `hr.file.read`; el salario exacto, `hr.salary.read` (Talento humano, Dirección y Contador). Sin ellos la API responde `null`                                                              |
| Solo lo propio                           | Con `hr.employee.read` limitado a lo propio, la persona ve solo su ficha; lo ajeno responde 404                                                                                                               |

### Novedades, desempeño y retiro (B36)

| Regla                                 | Cómo se cumple                                                                                                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El jefe decide lo de su equipo (15.4) | Las rutas de decisión exigen `hr.employee.read` y el caso de uso revisa que quien decide sea el jefe designado al radicar (`approver_id`) o tenga el permiso sobre todos; nunca lo propio         |
| Vacaciones con saldo                  | 15 días hábiles por año trabajado (`laborRulesOn()`), contados con el horario y los festivos (`workCalendarBetween()`); el colaborador no pide más de lo disponible                               |
| Horas extras previas y con topes      | Se piden para hoy o después; al pedir y al autorizar se revisan los topes por día y por semana; solo se reporta lo autorizado (`hr_overtime_report_check`)                                        |
| Mes de nómina cerrado no cambia       | Los disparadores `hr_payroll_novelties_period_open` y `hr_payroll_periods_stay_closed` lo impiden en la base; lo que llega tarde va al siguiente mes abierto (`openPeriodFrom()`)                 |
| Archivo para nómina                   | `POST /v1/hr/payroll-novelties/periods/{period}/export` solo de un mes cerrado, CSV con punto y coma y coma decimal, sin fórmulas; la descarga queda auditada                                     |
| Disciplinario con debido proceso      | Pasos en orden (restricciones `hr_disciplinary_cases_*_check`); hechos, descargos y motivación cifrados con `FieldCipher`; cada lectura deja `hr.disciplinary.read`                               |
| El retiro revoca accesos              | `applyTermination()` desactiva la cuenta y cierra las sesiones (`revokeEmployeeAccess()` de Identidad), pasa el colaborador a «Retirado», anota la novedad `RETIRO` y emite `employee.terminated` |
| Activos por devolver                  | La lista del retiro pregunta a Activos (`assetsHeldBy()`); la devolución de activos no se marca hecha mientras quede alguno                                                                       |
| Trabajo diario                        | `hr.daily-work` (0:05): ausencias aprobadas que terminaron pasan a «disfrutada» y los retiros cuyo último día pasó desactivan la cuenta                                                           |

## Flujos y tareas (B15, módulo `src/modules/wf`)

Motor de flujos definido por datos (ficha 17.5, numeral 13.2, ADR-011). Las tablas están en
[`wf.md`](../../docs/manual/datos/wf.md).

| Regla                                   | Cómo se cumple                                                                                                                                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Una transición no definida es imposible | `transitionProblem()` (dominio) la rechaza antes de escribir: 409 `WF_TRANSITION_NOT_ALLOWED`, también por la API                                                                                                      |
| Permiso, condición y comentario         | La transición exige su permiso del anexo G (o atender el paso), que el registro cumpla su condición (comparaciones con datos, nunca código) y el comentario si lo pide                                                 |
| Versiones                               | Publicar retira la versión anterior; los trámites guardan su `definition_id` y terminan con su versión. Los disparadores `wf_keep_published_definitions` y `wf_only_draft_parts` impiden cambiar una publicada         |
| Aprobaciones en serie y en paralelo     | Cada decisión queda en `wf_approvals`; `approvalOutcome()` crea la tarea del siguiente aprobador, espera o hace la transición `approve` o `reject`                                                                     |
| Delegación                              | Delegar entrega la tarea; además, una delegación de B10 vigente deja aprobar a nombre de quien delegó si cubre el permiso de la transición `approve`                                                                   |
| Plazos y escalamiento                   | Plazos en horas hábiles (`businessHoursDeadline()` del núcleo). El worker escala cada 15 minutos las tareas vencidas al jefe inmediato (cargo superior en el organigrama); sin jefe, las atiende quien reasigna tareas |
| Auditoría y avisos                      | Cada escritura deja su evento `wf.*`; la bandeja de salida recibe `wf.instance.started`, `wf.instance.transitioned`, `wf.task.assigned` y `wf.task.escalated` (B16 los convierte en avisos)                            |

**Para un módulo nuevo:** inicie el flujo de su registro con `startWorkflow()` y pida los pasos con
`requestTransition()` del índice del módulo `wf`, dentro de la transacción de su caso de uso, y
reaccione a los eventos `wf.instance.*` de la bandeja de salida. Nunca lea las tablas `wf_`.

`pnpm db:seed:demo` carga en las empresas de demostración el flujo «Solicitud de prueba»: hasta
$5.000.000 lo revisan en serie el jefe inmediato y Calidad; más, en paralelo, Dirección y
Administrativo y financiero.

## Avisos, comentarios y adjuntos (B16, módulo `src/modules/ntf`)

Centro de avisos, correo con plantillas institucionales, preferencias y comentarios con menciones
y adjuntos en cualquier registro (ficha 17.5, numeral 13.2). Las tablas están en
[`ntf.md`](../../docs/manual/datos/ntf.md).

| Regla                                        | Cómo se cumple                                                                                                                                                                                                             |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ningún evento se pierde                      | `publishOutboxEvents()` publica cada evento en su propia transacción (`FOR UPDATE SKIP LOCKED`): sus avisos y la marca de publicado se guardan juntos o nada; si el worker se detiene, sigue pendiente                     |
| Un aviso fuera de jornada espera             | `nextBusinessMoment()` del núcleo: el mismo instante si cae en una jornada de un día hábil, o el inicio de la siguiente. Un aviso del sábado se entrega el lunes a las 8:00                                                |
| Excepciones                                  | La marca «urgente» de cada plantilla (Administración › Plantillas). Al empezar son urgentes la alerta de seguridad y la de la mesa de ayuda (B28); las personas del portal no son colaboradores y reciben todo al instante |
| Correo                                       | `sendDueNoticeEmails()` envía los correos cuya hora llegó, con reserva de 10 minutos y reintentos (1, 5, 15 y 60 minutos; al quinto fallo, `failed`). El worker pone el marco de `@arza/templates`                         |
| Comentarios y adjuntos de cualquier registro | `record-access.ts` le pregunta al módulo dueño si la persona ve el registro (`visiblePartyName()`, `visibleInstanceTitle()`); las rutas usan `@RequireRecordAccess()`                                                      |

**Para un módulo nuevo:** produzca avisos con un evento en la bandeja de salida y agregue su manejo
en `event-notices.ts`, con su tipo, su plantilla y sus variables en `packages/contracts`. Para que
sus registros tengan comentarios y adjuntos, agregue el tipo a `commentableEntityTypeSchema`, a la
regla de la base de datos y a `RECORD_TYPES`, y ponga `<RecordActivity>` en su ficha.

`pnpm db:seed` carga las plantillas de cada empresa (`seedNotificationTemplates()`); no toca las que
ya existen.

## Privacidad (B17, módulo `src/modules/privacy`)

Avisos y políticas versionados, autorizaciones de tratamiento con la versión aceptada, registro de
actividades de tratamiento y encargados (ficha 17.19, numeral 20.1). Las tablas están en
[`prv.md`](../../docs/manual/datos/prv.md).

| Regla                                        | Cómo se cumple                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ningún formulario se envía sin autorización  | El contrato del formulario exige `consent` con `accepted: true`; el caso de uso llama a `grantConsent()` en su misma transacción: si la autorización no vale, no se guarda nada |
| Cada autorización guarda la versión aceptada | `prv_consents.notice_id` apunta a la versión exacta; el disparador `prv_keep_consents` solo acepta textos de autorización publicados e impide editarla                          |
| Lo publicado no cambia                       | El disparador `prv_keep_notices`: borrador → publicado → reemplazado, uno de cada uno por clase; publicar toma un bloqueo por clase (`pg_advisory_xact_lock`)                   |
| Sin dependencia circular con terceros        | Terceros usa el índice de privacidad; privacidad pide los nombres de los terceros por el puerto `PARTY_DIRECTORY`, que presta `PartyDirectoryModule`                            |

**Para un formulario nuevo con datos personales:** agregue `consent: consentGrantSchema` a su
contrato, muestre `<ConsentFields>` de `apps/web/src/features/privacy` con los textos de
autorización publicados y llame a `grantConsent()` del índice de privacidad dentro de la
transacción de su caso de uso, con su propio `source` (agréguelo al contrato y a la regla de la
base de datos).

`pnpm db:seed` carga en cada empresa un borrador provisional de cada texto
(`seedPrivacyNotices()`), marcado «PENDIENTE DE CONCEPTO JURÍDICO»; mientras no se publique uno,
no se pueden registrar personas. `pnpm db:seed:demo` los publica en las empresas de demostración.

## Privacidad completa (B42)

Solicitudes de titulares, entrega y supresión de datos, incidentes y elecciones de cookies (ficha
17.19; Ley 1581 de 2012, arts. 8, 14 y 15). Decisiones en
[`B42-cierre.md`](../../docs/bloques/B42-cierre.md).

| Regla                                                    | Cómo se cumple                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La solicitud genera tarea con la fecha límite legal      | `fileRequest()` calcula la fecha con `businessDeadline()` del núcleo y abre el flujo `prv.request` con `dueAt` (el motor acepta la fecha del módulo dueño y `rescheduleWorkflow()` la mueve con la prórroga o el requerimiento)                                                                                                                                  |
| Ningún módulo lee tablas ajenas al entregar o suprimir   | Cada módulo registra su fuente en `PersonalDataRegistry` (crm, service, web, hr, fin, contract); Terceros responde por el puerto `PARTY_DIRECTORY` (`holder`, `settleErasure`) e Identidad por su índice                                                                                                                                                         |
| Lo que la ley obliga a conservar se bloquea y se informa | Una fuente responde `blocked` con su motivo; la ficha del titular queda con `data_blocked_at` y ese motivo. Si nada se bloquea, la ficha se vuelve anónima y queda retirada                                                                                                                                                                                      |
| Revocar detiene las comunicaciones comerciales           | `mayContactCommercially()` del índice del sitio: correo no dado de baja y autorización `MARKETING` vigente (`hasCommercialConsent()`). Todo envío comercial futuro debe consultarla                                                                                                                                                                              |
| Versión del aviso mostrado (B11)                         | `GET /v1/public/privacy-requests/notice` y `GET /v1/portal/me/privacy-requests/notice` dan el aviso `privacy_notice` vigente; las PQRSF y solicitudes del sitio y del portal envían `notice_id` y `acceptShownNotice()` lo guarda solo si sigue vigente (si no, 409). Vacío o sin el campo, se recibe igual y la auditoría dice `not_published` o `not_reported` |
| Correos al titular y PDF de la entrega                   | Trabajo `prv.request-work` (cada 30 s); avisos de plazo, desistimiento y retención en `prv.daily-work` (7:00)                                                                                                                                                                                                                                                    |

**Para un módulo nuevo que guarde datos personales:** escriba una `PersonalDataSource` (qué
entrega con etiquetas en español y qué suprime o por qué conserva) y regístrela en el constructor
de su módulo con `PersonalDataRegistry`.

## Endurecimiento de seguridad (B43)

Revisión contra OWASP ASVS 5.0 nivel 2 en
[`docs/seguridad/asvs-nivel-2.md`](../../docs/seguridad/asvs-nivel-2.md). Decisiones en
[`B43-cierre.md`](../../docs/bloques/B43-cierre.md).

| Regla                                               | Cómo se cumple                                                                                                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| El PDF firmado lleva el sello de la empresa         | `platform/pdf/pdf-seal.ts` (`pdfSealFromPkcs12`, `temporaryPdfSeal`); el worker lo entrega como `pdfSeal` a `processSignatureWork`, que sella después de unir y antes de la huella    |
| El certificado que selló no cambia                  | `sig_envelopes.seal_certificate_sha256`, protegido por el disparador `sig_envelopes_keep_seal_certificate`; también en el evento `sealed` y en la auditoría `signature.envelope.seal` |
| Sin el certificado real no se arranca en producción | `PDF_SEAL_PKCS12` y `PDF_SEAL_PASSPHRASE` en `apps/worker/src/config/env-schema.ts`                                                                                                   |
| Nada sensible en los registros                      | `REDACTED_PATHS` también oculta `current_password`, `new_password`, `secret`, `recovery_codes` y `passphrase`                                                                         |

En las pruebas, `test/support/sealed-pdf.ts` da un PDF real (`minimalPdf`), el sello de pruebas
(`TEST_PDF_SEAL`) y `checkPdfSeal`, que comprueba el sello como lo haría un lector de PDF.

## Operación y monitoreo (B44)

Producción, copias y vigilancia: guías en [`docs/runbooks/`](../../docs/runbooks/README.md);
decisiones en [`B44-cierre.md`](../../docs/bloques/B44-cierre.md) y ADR-026.

| Regla (numeral 10.7)                                  | Cómo se cumple                                                                                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Los vigilantes leen tiempos, errores y colas          | `GET /ops/status` (`platform/ops`): percentil 95 y tasa de 5xx de los últimos 10 minutos y trabajos en espera o fallidos; 503 si alguno pasa su umbral                                                                    |
| Solo los vigilantes                                   | Regla de acceso `monitor` (`@MonitorToken()`): `Authorization: Bearer <MONITOR_TOKEN>` en tiempo constante; una sesión de usuario no sirve; sin llave, 401                                                                |
| Errores inesperados a GlitchTip, sin datos personales | `platform/ops/error-reporter.ts`: tipo, mensaje depurado (sin correos, números largos ni valores), pila, ruta declarada y correlación. Lo usan el filtro de errores (5xx) y el worker (trabajos que fallan sin reintento) |
| Alerta por ingreso de un administrador                | `SignInCompletion`: evento `iam.login.admin` y `security.alert` en la transacción del ingreso                                                                                                                             |
| Alerta por exportación masiva                         | `recordAuditEvent` con `platform/audit/bulk-export.ts`: más de 500 registros, o siempre la auditoría y los datos de un titular; evento `data.export.bulk`                                                                 |

Toda exportación nueva debe dejar en la auditoría el número de registros en `rows` o `row_count`:
así la alerta la cubre sin código adicional.

## Carga inicial y puesta en marcha (B45, módulo `src/modules/golive`)

Módulo sin tablas ni rutas propias: solo dos comandos que usan los demás módulos por su `index.ts`.
Guía funcional en [`docs/puesta-en-marcha`](../../docs/puesta-en-marcha/README.md).

- `pnpm puesta:cargar --correo <correo> --carpeta <carpeta> [--aplicar]`
  ([`initial-load-main.ts`](src/modules/golive/interface/cli/initial-load-main.ts)): lee
  `areas.csv`, `cargos.csv`, `usuarios.csv` y `terceros.csv`. Las reglas de cada plantilla son
  funciones puras en `golive/domain` (`planStructure`, `planUsers`, `planCompanies`). La persona del
  `--correo` debe tener **sin condición** los permisos de las pantallas: `core.org.manage`;
  `iam.user.invite` e `iam.role.assign`; `party.create`. Si falta uno, no se revisa nada. Con un
  solo problema no se aplica nada. Cada alta va en su transacción con el evento de la pantalla y
  `source: import`. Las personas se crean con `InvitationUseCase.invite`, que ahora acepta
  `positionId`. ADMIN_PLATAFORMA y COLABORADOR nunca se asignan por lote (`loadableRoles`).
- `pnpm puesta:revisar [--empresa <empresa>]`
  ([`readiness-main.ts`](src/modules/golive/interface/cli/readiness-main.ts)): solo lee. Revisa:
  empresas de demostración (`tenantRegistered`), cuentas de dominios reservados y cuentas internas
  sin segundo factor (`accountFindings`), documentos vigentes y sin regla de retención
  (`documentFigures`) y textos legales publicados con concepto (`legalTextsWithoutConcept`).
  Sale con código 1 si algo no cumple.
- Revisión de accesos: `GET /v1/access-review` agrega `second_factor` por cuenta y
  `totals.without_second_factor`; `POST /v1/access-review/export` (permiso
  `iam.access_review.read`) entrega un Excel (lo arma `core`, etapa 6 de B52) y deja `iam.access_review.export` con `rows` (dispara
  la alerta de exportación masiva de B44 si corresponde).
- El lector de CSV de Excel pasó de `doc/domain/csv.ts` a `platform/export/csv-read.ts`.

## Reportes en Excel (B52, etapa 6)

- El catálogo está en `REPORTS` (`packages/contracts/src/core/reports.ts`): título, código, proceso,
  permiso, ruta y filtros. La web y la API usan el mismo.
- `POST /v1/reports/<reporte>/export` entrega el archivo. `ReportRoute(key)` pone el permiso del
  catálogo. Los reportes que ya existían conservan su ruta.
- Cada módulo arma columnas y filas; `reportFile` (`core`) pone el encabezado, guarda la descarga en
  `core_report_downloads` y deja la auditoría. `reportFormat` (`doc`) trae la versión vigente del
  código en el Listado Maestro. El archivo lo escribe `excelReport` (`packages/templates`), sin
  dependencias nuevas; el texto nunca queda como fórmula.
- `GET /v1/reports/{key}/downloads`: historial. Quien solo ve lo propio, ve solo sus descargas.
- Más de 10.000 filas responde 422 `REPORT_TOO_LARGE`.

## Asistente de inteligencia artificial (B47, módulo `src/modules/ai`)

Pasarela de IA (ADR-022, ADR-027). Ficha del módulo en
[`docs/manual/datos/ai.md`](../../docs/manual/datos/ai.md); evaluación de impacto en
[`docs/privacidad/evaluacion-impacto-ia.md`](../../docs/privacidad/evaluacion-impacto-ia.md).

- Toda llamada al modelo pasa por `AiGateway`, en este orden:
  1. `admit`: revisa el proveedor, que el uso esté activo y el límite del día.
  2. Lee el registro con el módulo dueño (`assistantCandidates`, `assistantDocument`,
     `ticketForAssistant`, `pqrsfForAssistant`).
  3. `minimized`: borra datos personales y recorta al tope.
  4. `frameOf`: arma el marco con las reglas fijas.
  5. Llama al modelo y `readAnswer` valida el JSON y las citas.
  6. Registra en `ai_requests` con `ai.request.create` y el evento `ai.request.recorded`.
- Un fallo del proveedor queda registrado como `failed` y responde 502. Un registro restringido o
  una PQRSF de datos personales queda como `blocked` y responde 422 `AI_SOURCE_EXCLUDED`.
- El proveedor es una pieza intercambiable (`AI_MODEL`):
  - `rehearsalModel()`: sin IA. Las pruebas de integración lo usan (`createIamTestApp`).
  - `anthropicModel()`: `fetch` a `https://api.anthropic.com/v1/messages` con
    `output_config.format` y `fallbacks: "default"`.
  - Las variables `AI_GATEWAY_*` se validan en `env-schema.ts`: rehearsal no se acepta en
    producción y anthropic exige la llave.
- El índice lo mantiene el worker (`ai.index-work`, cada 5 minutos, `refreshAiIndex`): lee
  `indexableVersions` y `versionText` de Documentos y escribe `ai_index_chunks`.
- Para agregar un uso:
  1. Agregue la clave en `AI_USE_CASES` (contratos) y en los `CHECK` de `ai_use_cases`,
     `ai_prompts` y `ai_requests`.
  2. Escriba su instrucción de fábrica en `domain/default-prompts.ts` y su esquema en
     `answerSchema`.
  3. Haga que el módulo dueño publique la lectura por su `index.ts`.
  4. Actualice la evaluación de impacto.

## Multiempresa (B48, módulo `src/modules/tenancy`)

Alta, plan y límites, marca, suspensión, exportación completa y eliminación de empresas. Ficha técnica en `docs/manual/datos/multiempresa.md`; decisión de la eliminación en ADR-028.

- **Operador de la plataforma.** Rol `OPERADOR_PLATAFORMA`, que solo existe en la empresa operadora (`OPERATOR_TENANT_ID` en `platform/database/operator-tenant.ts`, el mismo valor que `core_operator_tenant_id()`). Las funciones `core_platform_*` exigen ese contexto en la base de datos.
- **Estado de la empresa.** Identidad pregunta por `TENANT_GATE` (lo presta `core/interface/tenant-gate.module.ts`) al iniciar sesión y en cada petición. Las funciones `*_tenants_with_*` del worker filtran las empresas suspendidas con `core_tenant_runs_jobs`; una función nueva de ese tipo debe hacerlo también.
- **Límites.** Los hacen cumplir disparadores (`iam_users_plan_limit`, `doc_files_plan_limit`); el error `PLAN_LIMIT:<tipo>` lo traduce `platform/errors/database-raised.ts` a `PLAN_LIMIT_REACHED` (409).
- **Exportación.** `runTenantExportWork` (worker, cada 5 minutos) arma el ZIP en una carpeta temporal con `ZipWriter` y lo sube a `exports/<empresa>/<id>-<intento>.zip` (un archivo por intento: si dos pasadas coinciden, solo la que tomó la exportación la deja lista). Las tablas salen de `core_export_tables()`; lo que nunca sale, de `core_export_omissions()` y `core_export_omits_column()`.
- **Eliminación.** `runTenantPurgeWork` (worker, 2:30) llama a `core_purge_tenant` con `DatabaseService.withTenantFor` (transacción de hasta 10 minutos) en el contexto de la operadora. **Toda tabla nueva con `tenant_id` debe crear su política `<tabla>_purge`** (ver la migración `20261130000000_core_multi_tenant`); `tenant-purge.int.test.ts` lo comprueba.
- **Pruebas.** `test/int/tenancy/` (permisos, aislamiento, exportación completa contra el catálogo, eliminación, marca) y las rutas en `test/int/audit/support/tenancy-route-calls.ts`. El operador y su empresa se crean con `operator()`.

## Imágenes Docker (B05 y B07)

[`Dockerfile`](Dockerfile) produce dos imágenes, sin gestores de paquetes y con usuario sin
privilegios:

| Imagen      | Cómo se construye                                               | Qué lleva                                                                                                                                                                              |
| ----------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API         | `bash infra/scripts/ci/build-image.sh api arza-one/api`         | La API compilada y sus dependencias de producción                                                                                                                                      |
| Migraciones | `bash infra/scripts/ci/build-image.sh migrate arza-one/migrate` | Solo la consola de Prisma ([`infra/migrate`](../../infra/migrate/package.json)), el esquema y las migraciones. El despliegue la ejecuta una vez con `DATABASE_MIGRATION_URL` y termina |

En pruebas la API vive detrás de Caddy en `https://pruebas.[dominio]/api`; Caddy quita el prefijo
`/api` antes de pasarle la petición ([`infra/caddy/Caddyfile`](../../infra/caddy/Caddyfile)).

## Pruebas

- `src/**/*.test.ts`: unitarias (configuración, identificador, registros, revisiones de /health).
- `test/*.test.ts`: la API completa en memoria con Supertest, con la misma cadena que en
  producción. Las piezas externas de `/health` se simulan; `test/support/sample.controller.ts`
  agrega rutas de ensayo que solo existen en las pruebas.
- `test/startup.test.ts`: arranca el programa compilado real y comprueba que no arranca sin
  una variable obligatoria; sin Valkey, atiende `/health` y rechaza el resto (no omite el límite).
  Las demás pruebas en memoria cuentan el límite de peticiones en memoria.
- `test/int/*.int.test.ts` (`pnpm test:int`): con PostgreSQL 17 y Valkey 8 reales en Docker
  (Testcontainers). `test/int/support/global-setup.ts` crea la base con el mismo guion de
  `infra/postgres/init`, contraseñas desechables, y aplica las migraciones desde cero; también
  levanta Valkey con contraseña. Cubren aislamiento entre empresas, permisos denegados a
  `app_user`, columnas de control, transacciones, migraciones, semillas, el límite de peticiones
  en Valkey (429, conteo exacto con peticiones simultáneas, conteo compartido entre dos copias de
  la API) y la cola de trabajos. El worker reutiliza la misma preparación.
- `test/int/iam/`: identidad contra la base real, con un reloj de prueba para adelantar el
  tiempo (bloqueo, inactividad, vencimiento de enlaces): inicio de sesión, sesiones, contraseñas,
  invitación, aislamiento entre empresas y auditoría de solo inserción.
- `test/session-chain.test.ts` y `test/csrf.test.ts`: pasos 4 y 5 de la cadena, sin base de datos.
- Cobertura mínima: 90 % de líneas, funciones e instrucciones y 85 % de ramas (capítulo 21.1).
  [`vitest.shared.ts`](vitest.shared.ts) dice qué se mide en `test:int` (lo que trabaja contra la
  base de datos o Valkey); cada archivo se mide en un solo lado.
  Los datos semilla, el conteo en Valkey y `JobQueue` se miden en `test:int`, con el mismo umbral,
  porque solo se prueban con PostgreSQL y Valkey reales. `@prisma/client` figura como dependencia usada en `knip.json` porque solo lo
  importa el cliente generado, que no está en el repositorio.
