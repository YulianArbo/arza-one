# Estado del proyecto ARZA ONE

**Revisión jurídica y de SST de B51, 13/12/2026 (Claude Code).** El propietario no tiene abogado ni profesional de SST y autorizó que Claude (IA) hiciera ambas revisiones, asumiendo el riesgo. No son revisiones independientes ni las hizo un abogado o una persona con licencia. Registros en `docs/revisiones/B51-revision-legal.md` y `docs/revisiones/B51-revision-sst.md`. Correcciones en los textos disciplinarios: entrega de copia de las pruebas con la citación, línea de dos testigos si el colaborador no firma, justa causa del literal A del artículo 62 en el despido, fecha de notificación en el trámite de la decisión y cita del Decreto 1074 de 2015 en la página de firmas. El propietario decidió que el despido impugnado produce efectos desde su notificación (las demás sanciones esperan la respuesta). Pendiente del propietario: el Reglamento Interno de Trabajo y sus faltas, y una persona con licencia en SST o la ARL para el SG-SST. La revisión externa de E1 a E3 sigue pendiente y no se registra como hecha.

**Vitrina inmersiva y datos de la empresa, 12/12/2026 (Claude Code).** Plan aprobado por el propietario en etapas E0 a E5. Fusionado en `main` con el PR #153 (`138ef47b`) el 12/12/2026, con la CI en verde (nueve verificaciones; los tres ensayos de despliegue se omitieron). Incluye la corrección del propietario `fba4094f`: la purga definitiva de una empresa borra también sus datos de contacto del sitio (migración `20261219010000_web_site_profile_purge`). Migraciones aplicadas en la base local el 13/12/2026; no está desplegado. Nuevo lenguaje visual del sitio público: portada centrada con la pantalla real de ARZA ONE, capítulos de la plataforma con pantalla fija, listas con líneas y cierre oscuro; mismo contenido y mismo pie. Los datos de la empresa se editan en «Sitio web › Datos de la empresa» (tabla `web_site_profiles` con RLS, `GET /v1/public/profile`, `GET`/`PUT /v1/site/profile` con `web.page.manage`); la razón social, el NIT y la dirección vienen de la empresa y de su sede principal, y la vitrina no muestra lo vacío. Verificado en este equipo: tipado, ESLint, Prettier, límites, knip, Vitest de contratos (353), web del sitio (75), API de OpenAPI y acceso (14), integración (21), Vitest de toda la web (1.214), Playwright completo (467) y CLS 0 en la portada. Detalle en `docs/bloques/mantenimiento-2026-12-12-vitrina-inmersiva.md`. Pendiente: sincronizar la vista previa de Cloudflare y llenar los datos reales de la empresa.

**Mantenimiento de la vitrina pública, 11/12/2026 (Claude Code).** Plan aprobado por el propietario («Acepto»). Fusionado en `main` con el PR #150 (`b9a5c7b3`) el 11/12/2026, con la CI en verde (nueve verificaciones; los tres ensayos de despliegue se omitieron, como en los demás PR). No está desplegado. Solo frontend del sitio público, sin cambios de API, contratos, migraciones ni dependencias. Cambios: encabezado con menú compacto en celular, sección actual y línea de avance; selector «Apariencia» (Claro, Oscuro, Sistema) con la misma cookie condicionada a las preferencias; nueva portada con vista ilustrativa y atajos; explorador de seis tareas en pestañas; campañas ocultas hasta tener una aprobada; «Cotizar» con el servicio ya elegido; recursos; centro de atención que separa radicar de consultar; pie de cinco grupos. Verificado en este equipo: tipado, ESLint, knip, límites de dependencias, Vitest del sitio (40) y de toda la web (1.207) y Playwright del sitio, superficies y accesibilidad en claro y oscuro. Detalle, medidas y pendientes en `docs/bloques/mantenimiento-2026-12-11-vitrina-publica.md`. Pendiente del propietario antes de publicar: datos de la empresa (NIT, dirección, correo, teléfono, horario), URL de las redes, campañas aprobadas y revisión de los textos.

**B51 cerrado y en revisión, 11/12/2026 (Claude Code).** Las siete etapas están fusionadas en `main` (PR #133 al #148, doce PR, todos con la CI en verde); el último es el PR #148 (`7801e48d`). Cierre en `docs/bloques/B51-cierre.md`; guiones de aceptación y manual de usuario de M01, M12 y M13 actualizados. **Bloque crítico en E1, E2 y E3: requiere revisión externa**, y ningún PR del bloque tiene una revisión registrada. Pendiente del propietario: cargar las faltas del Reglamento Interno de Trabajo y confirmar que está actualizado a la Ley 2466 y publicado; hacer validar por un abogado los textos del proceso disciplinario y por un profesional de SST con licencia los valores de la GTC 45 y las listas de EPP por cargo; correr los guiones de aceptación en el servidor de pruebas. Al desplegar: confirmar «Cargos por confirmar», completar los cargos de los peligros anteriores al bloque y publicar FT-GTH-096.

**Corrección web, 10/12/2026 (Claude Code).** Rama `fix/web-sst-refresh-idempotency`, aparte de B51. Fusionada con el PR #147 (`6fc62592`) el 11/12/2026. Al guardar en las pantallas de SST, la lista se actualiza sin recargar la página. Los formularios de Talento Humano y SST que abren en un diálogo usan una llave de idempotencia nueva por cada registro y la conservan en el reintento de un envío fallido. Verificado en este equipo: ESLint de los archivos cambiados, tipado de la web y suite de pantalla completa (210 archivos, 1176 pruebas) con las nuevas `sst-save-refresh.test.tsx` y `hr-form-idempotency.test.tsx`.

**Dictamen documental H4, 06/12/2026 (Codex).** Cierre técnico favorable para cupo del chat y PQRSF en el PR borrador #134. La CI de 2906ba86 terminó en verde. El anexo E mantiene pendientes la revisión independiente, el informe de intrusión y los registros de restauración y alertas.

**Seguimiento H4, 05/12/2026 (Codex).** Dirección aprobó limitar la consulta pública de PQRSF al estado y las fechas. El cambio se incorpora en la rama del PR #134 y queda sujeto a su CI. La API responde `response: null` por compatibilidad con `/v1` y la pantalla remite al correo registrado para leer la respuesta. El envío al titular y la auditoría se conservan. Verificación local de esta corrección: 19 pruebas de integración, 7 de pantalla y 4 de OpenAPI aprobadas.

**H4 y corrección B49, 05/12/2026 (Codex).** El propietario aprobó corregir la reserva del
cupo diario del chat público. La migración `20261208010000_ai_site_daily_quota` y el cambio en la
pasarela están en el PR borrador #134, actualizado sobre `cbf86ca6`.
La revisión externa de H4, el informe de intrusión, el ensayo operativo de restauración y el de alertas siguen
pendientes de evidencia. Véase [cierre B49](bloques/B49-cierre.md).

- Antes de modificar B49, pasaron 44 casos de integración focalizados de H4 en ocho archivos
  al regenerar el cliente Prisma. Abarcaron retención de candidatos, sitio, chat, privacidad,
  preparación de salida y gobierno del asistente. Se usaron contenedores desechables y se
  bloqueó la carga del archivo de entorno local en la repetición.
- Con la corrección de B49 pasaron siete casos seleccionados del chat, el límite del asistente
  interno y la política de eliminación por empresa. La migración se aplicó desde cero en
  PostgreSQL desechable. El ensayo de actualización sobre `57945f8a`, con B50 aplicado,
  conservó el uso ficticio previo y el aislamiento del contador. Falta repetir en la CI la
  comparación de Prisma contra la base actualizada, interrumpida por `P1001`.

**B51 aprobado, 05/12/2026 (Claude Code).** El propietario aprobó el bloque y siete decisiones («Apruebo todo»). Talento Humano y SST: ficha del personal actual, cargos con historial, estados de cuenta, expediente, contratación, certificados, disciplina y SST, en siete etapas con un PR cada una. Detalle en `docs/bloques/B51.md`. E1 (ficha y cargos) fusionada en `main` con el PR #133 (`cbf86ca6`), CI en verde; la revisión externa no quedó registrada en el PR. E2 (estados de cuenta) fusionada con el PR #135 (`b42f115b`). E3.1 (historia laboral según RE-GTH-002) fusionada con el PR #136 (`35bb9630`), CI en verde: los 19 ítems con estados, revisión, versiones, retiro con permiso propio, cargas desde la ficha y desde Mi perfil, y soportes por cargo; siete decisiones nuevas (12 a 18). E3.2 (foto de la ficha y soportes adjuntos al registrar ausencias, asistencia a formación y candidaturas) fusionada con el PR #137 (`0602a498`); falta la revisión externa de E3. E4 aprobada el 06/12/2026 con nueve decisiones (19 a 27): el contrato se sigue adjuntando en PDF y su generación desde CT-GTH pasa a un bloque posterior, tras la revisión jurídica. E4.1 (certificado de evidencias, PDF del contrato registrado, requisito de los ítems 1 a 8 para la firma de la Dirección y lectura de la historia laboral para la Dirección) fusionada con el PR #138 (`95dca255`), CI en verde. E4.2 (prórrogas y otrosíes, decisiones 28 a 32 del 06/12/2026) fusionada con el PR #139 (`d450027c`). E5 aprobada el 07/12/2026 con siete decisiones (33 a 39) y dos PR. E5.1 (expedición directa, certificados de retirados en pasado con enlace al correo personal y marca del ítem del retiro) fusionada con el PR #142 (`6521fae9`), CI en verde. E5.2 (cambios de nombre, identificación y cuenta de nómina con el valor cifrado y su soporte; al aprobar se aplican en Terceros; decisiones 40 a 44 del 09/12/2026) fusionada con el PR #143 (`54cc8668`), CI en verde. E6 aprobada el 10/12/2026 con doce decisiones (45 a 56) sobre el artículo 115 del CST modificado por la Ley 2466 de 2025; los textos los redactó el asistente y los aprobó el propietario, sin validación de un abogado. E6.1 (debido proceso: catálogo de faltas del reglamento, citación con pruebas y término de 5 días hábiles desde la notificación, defensa escrita desde Mi espacio, diligencia, decisión limitada por los artículos 112 y 114, y PDF de la citación y la decisión) fusionada con el PR #144 (`edf9bdd1`), CI en verde. E6.2 (impugnación dentro de 5 días hábiles, resuelta solo por la Dirección con el permiso nuevo `hr.disciplinary.review` y nunca por quien decidió, sin agravar la sanción; memorando de instrucción sin sanción con lectura y respuesta; PDF de ambos) fusionada con el PR #145 (`87cd6976`), CI en verde. E7 (SST) aprobada el 10/12/2026 con siete decisiones (57 a 63) y dos PR. E7.1 (peligros de la matriz por cargo y sede, sede de trabajo en la ficha, EPP por cargo con su estado para SST y en Mi espacio, y peligros del cargo en Mi espacio) fusionada con el PR #146 (`51b0da2c`), CI en verde. E7.2 (soporte obligatorio en la inducción institucional y en la de SST, revisado por el antivirus, y resumen de SST en la ficha con el concepto de aptitud solo para quien tiene `sst.medical.read`) fusionada con el PR #148 (`7801e48d`) el 11/12/2026, CI en verde. Bloque cerrado el 11/12/2026: ver la entrada de arriba. Los valores de la GTC 45 y las listas de EPP por cargo deben validarse con el profesional de SST con licencia. Pendiente del propietario: las faltas del Reglamento Interno de Trabajo (las carga en el catálogo) y confirmar que el reglamento está actualizado a la Ley 2466 y publicado.

**B50 fusionado y en revisión, 05/12/2026 (Claude Code).** El propietario aprobó el plan y tres puntos («Apruebo todo»). PR #130 fusionado en `main` el 05/12/2026 (`6c4dfa5f`), con todas las verificaciones de la CI en verde. **Bloque crítico: requiere revisión externa.**

- `SIGNATURE_HMAC_KEY` ya se usa: huellas con llave del enlace, el código y la confirmación; sello con llave en cada evento nuevo de la cadena; sello de las cadenas anteriores con `pnpm firmas:sellar-cadenas`; rotación con `SIGNATURE_HMAC_KEY_PREVIOUS`. ADR-030.
- Migración `20261207000000_sig_signature_key` (columnas `mac` y `mac_key_id` en `sig_events`, `head_mac` y `head_mac_key_id` en `sig_envelopes`, tablas `sig_chain_seals` y `sig_key_checkpoints`). La API y el worker no arrancan sin la llave.
- Pestaña Firmas: texto de protección de la cadena, solo con `signature.evidence.read`.
- Verificado en este equipo: unitarias, pantalla de Firmas, integración de la llave 9/9 y del B25 con migraciones, permisos y aislamiento; formato, ESLint de los archivos cambiados y tipado. Detalle en `docs/bloques/B50-cierre.md`.
- Confirmado por la CI del PR #130: `knip`, suite completa de integración, navegador y accesibilidad, migraciones desde cero y sobre la versión anterior, imágenes con Trivy, OWASP ZAP y rendimiento con k6.
- Pendientes: revisión externa; al desplegar, generar y guardar la llave en cada servidor, sellar las cadenas con `pnpm firmas:sellar-cadenas` y reenviar los enlaces de firma vigentes.

**Mantenimiento, 05/12/2026 (Claude Code).** Hechos verificados en GitHub:

- B40 a B49 están fusionados en `main`; el cierre de B49 entró con el PR #123. En el índice de bloques, B40, B41 y B44 a B48 pasan de «Pendiente» a «En revisión», como los demás bloques fusionados sin revisión externa confirmada.
- Acceso a archivos: PR #124 y PR #125 fusionados con la CI en verde. Registros en `docs/bloques/mantenimiento-2026-12-04-acceso-archivos.md` y `mantenimiento-2026-12-04-abrir-soportes.md`. Falta registrar la revisión externa y desplegarlos.
- Los respaldos de la base salieron de la carpeta del repositorio a una carpeta del propietario, con las huellas comprobadas.
- PR #126 retira las instrucciones de Prisma copiadas en `apps/api`.
- Lote L5: se retiran variables y valores sin uso. `SIGNATURE_HMAC_KEY` se conserva: el propietario decidió el 05/12/2026 implementar su uso, como pide el anexo F, en un bloque propio.
- **El repositorio estaba público.** El propietario decidió el 05/12/2026 que debe ser privado y lo cambia en GitHub. La ADR-025 (runner propio) entra con este cambio. No hay runners registrados ni la variable `CI_RUNNER`.

**B49 E5 en verificación, 28/11/2026 (Codex).** Rama aislada de Talento Humano desde E4. Incluye reorganización de «Mi perfil» con banda salarial, edición de datos propios, solicitudes de cambios protegidos y flujo de certificados FT-GTH-096. Los detalles de implementación y validación están en [B49](bloques/B49.md).

**B48 construido y en revisión, 27/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 12 decisiones). Rama `feat/b48-multiempresa` desde `55314990` (`main` con B47 fusionado, PR #103). **Bloque crítico: requiere revisión externa.**

- Módulo nuevo `tenancy` y cambios en el núcleo (M00): alta, plan y límites, marca, suspensión, exportación completa y eliminación de empresas. Migración `20261130000000_core_multi_tenant` (columnas en `core_tenants`, tabla `core_tenant_exports`, funciones de la plataforma, políticas `<tabla>_purge`).
- Rol nuevo `OPERADOR_PLATAFORMA`, solo en ARZA TECH; permisos `platform.tenant.read · manage · delete` y `core.tenant.export` (Dirección).
- Web: Administración → Empresas de la plataforma; marca y exportación en Empresa y sedes; marca en la barra superior de la aplicación y del portal.
- Verificado en este equipo: integración de multiempresa 26/26 (112/112 con migraciones, permisos y firmas), recorrido de auditoría de las rutas nuevas 13/13, navegador 25/25. Detalle y pendientes en `docs/bloques/B48-cierre.md`; la suite completa la confirma la CI.
- Pendientes: revisión externa, validación jurídica de la eliminación, valores reales de los planes, módulos por plan y logo en los PDF.

**B47 construido y en revisión, 26/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 12 decisiones). Rama `feat/b47-asistente-de-inteligencia-arti` encima de `feat/b46-tableros-gerenciales-y-requisi` (`e481b487`; PR #102 aún sin fusionar). **Bloque crítico: requiere revisión externa.**

- Módulo nuevo `ai` (M20): pasarela de IA con control de permisos, minimización y registro. Tablas `ai_use_cases`, `ai_prompts`, `ai_requests`, `ai_index_chunks`. Migración `20261129000000_ai_assistant_gateway`.
- Usos: preguntas sobre documentos con fuentes, resumen de documento, resumen, borrador y clasificación de tiquetes, borrador y tipo de PQRSF. Nunca lo restringido ni las PQRSF de datos personales.
- Proveedor `AI_GATEWAY_PROVIDER`: off por defecto, rehearsal (sin IA, nunca en producción) o anthropic. Búsqueda sin vectores (ADR-027).
- Web: menú «Asistente» con registro de usos, usos activos e instrucciones, y panel en las fichas de documento, tiquete y PQRSF.
- Verificado en este equipo: integración del asistente 18/18, recorrido de auditoría de las rutas nuevas 7/7, pantallas 45/45, contratos 325/325. Resto de verificaciones en `docs/bloques/B47-cierre.md`; la suite completa de integración la confirma la CI.
- PR #103 abierto contra `main` (B46 ya fusionado en el PR #102). Pendientes: revisión externa, contrato de transmisión con Anthropic, firma de la evaluación de impacto (`docs/privacidad/evaluacion-impacto-ia.md`), variables de producción.

**B46 construido y en revisión, 26/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 12 decisiones). Rama `feat/b46-tableros-gerenciales-y-requisi` desde `e1b2394` (`main` con B45 fusionado, PR #101). Bloque no crítico.

- Módulo nuevo `dashboard` (sin tablas): tablero gerencial, tablero de cumplimiento y cuadro de mando en `/v1/dashboards/...`. Cada cifra sale de una lectura que publica su módulo, solo se calcula con el permiso del listado de origen y lleva a sus registros.
- En Calidad: normograma (`qms_legal_requirements`), evaluaciones semestrales (`qms_legal_evaluations`, solo se agregan) y objetivos estratégicos (`qms_strategic_objectives`). Migración `20261128000000_qms_legal_requirements_scorecard`. Aviso `qms_legal_due` en el trabajo diario de Calidad.
- Web: menú «Dirección» con cuatro pantallas; reemplaza la entrada «Indicadores» en construcción.
- Verificado en este equipo: integración de lo nuevo, recorrido de auditoría 536/536, pruebas unitarias de todos los paquetes, navegador 46/46 y compilación. La suite completa de integración la confirma la CI.
- Pendientes: validar columnas de RE-DG-001 y los pares de funciones en conflicto, cargar el normograma real, registrar los objetivos de PL-DG-001, decidir 60 o 90 días para «cuentas sin uso». Cierre en `docs/bloques/B46-cierre.md`.

**CI de B46, 26/11/2026.** En la ejecución `45893015444` del PR #102 pasaron las 1.896 pruebas de integración de la API y las 26 del worker. La cobertura global de ramas de la API quedó en 84,84 % frente al mínimo de 85 %. Por ese resultado fallaron Integración y su resumen, Verificaciones. Se ampliaron los casos de integración de Dirección y Calidad. Pasaron los 18 casos focalizados. La cobertura global del ajuste se comprueba en GitHub.

- La ejecución `45897831968` pasó las 1.897 pruebas de la API y las 26 del worker. La cobertura de ramas subió a 84,99 %. Se amplió la prueba del tablero gerencial para incluir un proyecto en riesgo y se añadió el caso de las solicitudes de cambio radicadas al tablero de cumplimiento. Pasaron los 10 casos de ambos archivos.
- La ejecución `45911707457` pasó las 1.898 pruebas de la API y las 26 del worker, con 84,98 % de ramas. Se añadieron casos del promedio de satisfacción de los últimos 90 días, el desglose de tareas vencidas y el límite de 200 registros del detalle. Pasaron los 13 casos focalizados de ambos tableros.

**CI de B45, 26/11/2026.** En el PR #101 pasaron los 223 archivos de integración de la API. La cobertura de ramas (84,94 % frente al mínimo de 85 %) hizo fallar Integración y su resumen, Verificaciones. Se añadieron pruebas de carga inicial que comprueban el informe por fila y la continuidad de la carga cuando falla el alta de un usuario o de un tercero.

**B45 construido y en revisión, 25/11/2026 (Claude Code). Puesta en marcha pendiente.** El propietario aprobó el plan («Apruebo todo», 11 decisiones). Rama `feat/b45-carga-inicial-aceptacion-y-pue` desde `d303732` (`main` con B44 fusionado, PR #100). Bloque crítico: requiere revisión externa.

- Módulo nuevo `golive` (sin tablas ni rutas): `pnpm puesta:cargar` revisa y carga `areas.csv`, `cargos.csv`, `usuarios.csv` y `terceros.csv` con los permisos y la auditoría de las pantallas (nada se carga con un solo problema; repetible; ADMIN_PLATAFORMA nunca por lote; terceros solo empresas con NIT y por Comercial o Finanzas). `pnpm puesta:revisar` solo lee y revisa los puntos 12, 16, 17 y 22 del anexo E.
- Revisión de accesos: segundo factor por cuenta, total de internas sin él y descarga CSV auditada (`POST /v1/access-review/export`).
- Documentos: `docs/puesta-en-marcha/` (guía de carga, plantillas, FT-TEC-007 lista del anexo E, FT-TEC-008 acta, planes de reversión y capacitación), `docs/aceptacion/` (19 guiones) y `docs/manual-usuario/` (20 capítulos).
- Pendientes principales: carga de datos reales, aceptación por módulo, capacitación, validaciones externas (jurídica, Contador, revisión externa, intrusión), acta firmada. Cierre en `docs/bloques/B45-cierre.md`.

**Corrección de CI de B44, 24/11/2026.** El PR #100 registró fallas de pruebas unitarias, cobertura del worker, ShellCheck, Trivy y ensayo de restauración. Se ajustaron las pruebas de vigilancia y reporte de errores, las redirecciones del ensayo, la configuración local de pgBackRest y la imagen de PostgreSQL. La corrida del PR debe confirmar el ensayo completo.

**B44 construido y en revisión, 24/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 10 decisiones). Rama `feat/b44-servidor-de-produccion-copias` desde `5eed7a9` (`main` con B43 fusionado, PR #99). Bloque crítico: requiere revisión externa.

- Producción por guion (`provision.sh --role production`, `infra/compose/production.yml`, `Caddyfile.production`): `www`, `app`, `clientes` y `api`; PostgreSQL con pgBackRest (`infra/postgres/Dockerfile`).
- Despliegue a producción a mano (`despliegue-produccion.yml`): solo `PRODUCTION_APPROVER`, solo etiquetas vX.Y.Z, ventana del 10.6 con festivos del módulo Núcleo, copia previa, pruebas de humo y reversión automática.
- Copias: pgBackRest (30 días a cualquier minuto, mensual 12, anual 10) y restic (archivos) a un depósito S3 externo, con temporizadores de systemd; `restore.sh` y `verify-restore.sh`. La tarea 13 de la CI despliega, copia, lo borra todo, restaura y mide contra el RTO.
- Vigilancia en un servidor aparte (ADR-026): Uptime Kuma y GlitchTip (`infra/compose/monitoring.yml`). La API publica `/ops/status` (regla de acceso `monitor` con `MONITOR_TOKEN`) y envía los errores a GlitchTip sin datos personales; el worker también. Alertas nuevas: ingreso de administrador y exportación masiva.
- Guías nuevas en `docs/runbooks/` y formatos FT-TEC-005/006. Cierre en `docs/bloques/B44-cierre.md`.
- Pendientes principales: contratar servidores y depósito, certificado del sello, ensayo real de alertas (criterio parcial), revisión externa.

**B43 construido y en revisión, 24/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 8 decisiones). Rama `feat/b43-endurecimiento-de-seguridad-y` desde `cccd5e2` (`main` con B42 fusionado, PR #98). PR #99. Bloque crítico: requiere revisión externa.

- Cabeceras definitivas: aislamiento de ventanas (COOP y CORP) en web y API; las pantallas de enlace personal (firmar, cotización, encuesta, baja, segundo factor, términos) ya no se guardan en caché ni se indexan.
- Sello de integridad de la empresa en cada PDF firmado por todos (`@signpdf`, licencia MIT); la huella del certificado queda en `sig_envelopes.seal_certificate_sha256` y en la auditoría. Migración `20261127000000_sig_pdf_integrity_seal`. Variables nuevas del worker: `PDF_SEAL_PKCS12` y `PDF_SEAL_PASSPHRASE` (obligatorias en producción).
- Revisión OWASP ASVS 5.0 nivel 2 en `docs/seguridad/asvs-nivel-2.md`; más secretos ocultos en los registros.
- Integración continua: ZAP también con sesión iniciada, pruebas de carga k6 con las metas del 21.1, revisión de licencias, avisos de terceros y SBOM por imagen.
- Verificado en este equipo: tipos de los 13 paquetes, límites, knip, unitarias de API (466, una repetida aparte por tiempo), worker e infraestructura, e integración de firma, activos, contratación, portal, proyectos y esquema. El resto lo confirma la CI del PR #99.
- Pendientes principales: certificado real del sello (B44), revisión externa y prueba de intrusión. Cierre en `docs/bloques/B43-cierre.md`.

**B42 construido y en revisión, 23/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 12 decisiones). Rama `feat/b42-privacidad-completa` desde `a776f34` (`main` con B41 fusionado). Bloque crítico: requiere revisión externa.

- Se completó el módulo de privacidad (M18): solicitudes del titular (sitio público, portal, registro interno y traslado desde PQRSF) con plazos legales en días hábiles, prórroga, requerimiento de reclamos incompletos y desistimiento; verificación de identidad; exportación de datos en PDF y JSON; supresión con bloqueo por obligación legal; incidentes de seguridad con reporte a la SIC; informe de consentimientos de cookies; retención automática y alertas al Oficial de datos.
- Migraciones: `20261126000000_prv_requests_incidents_exports` y `20261126010000_ntf_privacy_notices`. Trabajos nuevos: `prv.request-work` (cada 30 s) y `prv.daily-work` (7:00).
- Verificado: privacidad 60/60, resto de la integración por partes en verde, pantallas 1011/1011 (85,34 % de ramas), worker 20/20, tipos, límites, knip y secretos. Sin ejecutar en este equipo: pruebas de navegador y `pnpm build` completo; los confirma la CI.
- Pendientes principales: concepto jurídico de los textos al titular, revisión en el navegador y revisión externa. Cierre en `docs/bloques/B42-cierre.md`.

**B41 construido y en revisión, 23/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 12 decisiones). Rama `feat/b41-sitio-publico-formularios-text` desde `896c925` (`main` con B40 fusionado). Bloque crítico: requiere revisión externa.

- Se construyó el módulo del sitio público (M17): formularios de contacto y cotización que crean el prospecto en Comercial con su autorización y acuse, textos legales versionados (borrador → aprobado → publicado → reemplazado, aprobados por otra persona), términos de la plataforma que se aceptan en el siguiente ingreso (la API bloquea hasta aceptarlos), aviso y centro de preferencias de cookies, baja de comunicaciones en un clic, páginas administrables y el módulo «Sitio web» en el menú.
- Migración: `20261125000000_web_public_site_legal_cookies` (`web_pages`, `web_legal_texts`, `web_legal_acceptances`, `web_form_submissions`, `web_unsubscribes`, `prv_cookie_consents` e `iam_sessions.terms_pending`). Sin permisos nuevos (ya estaban en el catálogo). Trabajo nuevo: `web.site-work` (cada 30 s).
- Verificado: integración del sitio 25/25, recorrido de auditoría 505/505, pantallas 982/982 (cobertura 85,5 % de ramas), API unitarias 456/456, tipos, límites, knip y secretos. Sin ejecutar en este equipo: pruebas de navegador (versión de Playwright) y revisión manual completa (memoria); las confirma la CI.
- Pendientes principales: concepto jurídico de los textos, datos reales de la empresa en el pie, revisión en el navegador y revisión externa. Cierre en `docs/bloques/B41-cierre.md`.

**B40 construido y en revisión, 22/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 10 decisiones). Rama `feat/b40-innovacion-y-propiedad-intelec` desde `c5a8c65` (`main` ya tiene B38 y B39, PR #90 fusionado).

- Se construyó el módulo de Innovación y propiedad intelectual (M15): banco de ideas con la evaluación de viabilidad FT-INN-003 (motor de formatos, con PDF), hoja de ruta de productos propios cuya liberación propone el registro de software con su tarea, portafolio de marcas, software y dominios con cadena de titularidad, alertas de renovación (marcas a 6 meses, dominios a 60 días) y CSV RE-INN-001, y vigilancia tecnológica y competencia.
- Migración: `20261124000000_inn_innovation_ip`. Permiso nuevo: `inn.read` (216 en total). Trabajo nuevo: `inn.daily-work` (6:45). Flujo nuevo: `inn.ip`.
- Verificado: pruebas de Innovación (contratos 9, integración 16, pantallas 16), recorrido de auditoría 493/493, suite de integración repetida por partes en verde, tipos, límites, knip, gitleaks y compilación. Sin ejecutar: pruebas de navegador (versión de Playwright) y cobertura web completa (memoria del equipo); las confirma la CI.
- Pendientes principales: validar FT-INN-003 y RE-INN-001 con los formatos originales y revisar en el navegador. Cierre en `docs/bloques/B40-cierre.md`.

**B39 construido y en revisión, 22/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 11 decisiones). Rama `feat/b39-calidad-auditorias-indicadores` desde `445a87b`, el commit donde el PR #89 (B38) se fusionó en la rama de B37: la rama `main` todavía no tiene Calidad.

- Se construyó el resto del módulo de Calidad (M14): programa anual y auditorías internas con auditor independiente del proceso, lista de chequeo, hallazgos e informe en PDF; indicadores con ficha, medición manual con evidencia, 8 cálculos automáticos, tendencia y matriz RE-SGC-006 en CSV; y el acta de revisión por la dirección con entradas precargadas, decisiones que se vuelven acciones y aprobación solo de la Dirección, con su PDF.
- Migración: `20261123000000_qms_audits_indicators_reviews`. Permiso nuevo: `qms.review.approve` (215 en total); `qms.audit.execute` pasó a «solo lo propio». Trabajos nuevos: `qms.indicator-work` (6:30) y `qms.pdf-work` (cada 30 s).
- Pasaron en local: formato de los archivos del repositorio, límites entre módulos, `knip`, analizador de los 85 archivos tocados, tipos de los 13 paquetes, unitarias de los 13 paquetes con sus mínimos de cobertura y `gitleaks`. Integración de Calidad (46) y recorrido de auditoría de las 27 rutas nuevas, en verde. Suite completa de integración: 194 archivos; en la primera pasada la base local se reinició por falta de memoria y fallaron 66, que al repetirlos pasaron (423 pruebas). Compilación de los 7 paquetes en verde.
- No se ejecutaron en local las pruebas de navegador (navegador 1243 frente a 1255 de Playwright 1.65).
- Pendientes principales: validar RE-SGC-003, RE-SGC-004, RE-SGC-006 y RE-SGC-007, y llevar B38 y B39 a `main`. Cierre en `docs/bloques/B39-cierre.md`.

**B38 construido y en revisión, 21/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 12 decisiones). Rama `feat/b38-calidad-procesos-riesgos-no-co` desde la rama de B37 (`84d99ba`); el PR #88 lleva a `main` las pantallas de SST y debe fusionarse antes.

- Se construyó el módulo de Calidad (M14): mapa de procesos sobre el organigrama, contexto DOFA-PESTEL y partes interesadas, riesgos y oportunidades con nivel calculado, no conformidades con contención, análisis de causa y plan, acciones correctivas y de mejora con verificación por un tercero, bitácora RE-SGC-002 en CSV, escalamiento diario de vencidas y lecciones aprendidas.
- Una queja o un reclamo procedente abre la no conformidad en la misma operación; Calidad puede abrirla desde un incidente de SST.
- Migración: `20261122000000_qms_quality_processes_risks_actions`. Permisos nuevos: `qms.read` y `qms.lesson.read` (214 en total).
- Pasaron en local: formato, analizador, tipos, límites, `knip`, unitarias de los 13 paquetes (web 924, cobertura de ramas 85,2 %), integración (corrida completa más repetición de las que fallaron por conexiones agotadas), compilación y `gitleaks`. Las pruebas hallaron dos errores reales, ya corregidos (espina de pescado y fechas en hora de Colombia).
- No se ejecutaron en local las pruebas de navegador (navegador 1243 frente a 1255 de Playwright 1.65); las corre la CI.
- Pendientes principales: validar las columnas de RE-SGC-002 y la escala de FT-SGC-003. Cierre en `docs/bloques/B38-cierre.md`.

**B37 construido y en revisión, 20/11/2026 (Claude Code).** El propietario aprobó el plan («Apruebo todo», 14 decisiones). Rama `feat/b37-seguridad-y-salud-en-el-trabaj` desde `main` (f312d42).

- Se construyó el módulo de Seguridad y salud en el trabajo (M13): reporte desde el celular, incidentes y accidentes con plazo para la ARL e investigación, matriz de peligros GTC 45, plan anual con evidencias, inspecciones (también la del puesto en casa), conceptos de aptitud cifrados, elementos de protección, comités con lo de Convivencia restringido a sus integrantes, canal confidencial de quejas y autoevaluación de estándares mínimos.
- Migración: `20261121000000_sst_safety_and_health`. Permisos nuevos: `sst.read` y `sst.ppe.manage` (212 en total).
- Pasaron en local: contratos (257), API unitarias (443), worker (42), integración de SST (19) y recorrido de auditoría de 28 rutas, integración general afectada (84 y 58 de Talento humano), pantallas de SST (29) y typecheck completo.
- No se ejecutaron en local las pruebas de navegador: el navegador de Playwright instalado no corresponde a la versión del repositorio.
- El PR #86 lleva los datos, la API y las pruebas; un segundo PR lleva las pantallas y el cierre (`docs/bloques/B37-cierre.md`).
- Pendientes principales: comparar con RE-SST-003, definir el número de trabajadores (7, 21 o 60 estándares) y la validación del profesional de SST.

**B36 construido y en revisión, 19/11/2026 (Claude Code).** Plan aprobado por el propietario («Apruebo todo», 12 decisiones). Rama `feat/b36-talento-humano-novedades-desem` desde `main` (53d211b). Se construyeron Mi espacio, Mi equipo, permisos y vacaciones con saldo, horas extras con autorización previa y topes, novedades de nómina por mes con cierre y archivo CSV, desempeño, formación, proceso disciplinario cifrado y retiro que desactiva la cuenta y lista los activos por devolver (migración `20261117000000_hr_novelties_performance_offboarding`). Pasaron las pruebas de contratos (24), unitarias de API (15), OpenAPI (4) y de pantallas (43), con tipos y analizador limpios en lo tocado. Tras reiniciar el equipo se corrió `pnpm check` paso a paso: todo en verde salvo fallas de infraestructura (conexiones a la base de prueba agotadas, que pasan al repetirlas, y una prueba de navegador de Administración por tiempo). Las pruebas de integración hallaron y se corrigieron cuatro errores reales (códigos de lista largos, nombre de evento inválido, alta de formación y plantilla de aviso). Cierre en `docs/bloques/B36-cierre.md`.

**B35 terminado y en revisión, 17/11/2026 (Claude Code).** Tras diagnosticar lo dejado por OpenCode, se resolvieron siete pendientes con el plan aprobado por el propietario («Apruebo el plan», decisiones A, B y C): OpenAPI con las 19 rutas de Talento humano; eliminación nocturna completa de los datos de candidatos (hoja de vida, evaluaciones y persona, o solo el papel de candidato si la persona se usa en otra parte); botón para aplazar 12 meses la eliminación del banco de hojas de vida; casilla del banco en el registro; responsables de cada tarea de inducción con aviso `hr_onboarding_task` (migración `20261116000000_ntf_hr_onboarding_notice`); lista editable «Bandas salariales»; y 19 pruebas de pantalla. Cierre en `docs/bloques/B35-cierre.md`; `docs/bloques/README.md` marca B35 «En revisión». Es bloque crítico: falta la revisión externa. `pnpm check` completo queda a cargo de la integración continua del pull request.

**Lint y commit de B35, 16/11/2026.** Se corrigieron los errores de ESLint del bloque sin desactivar reglas ni debilitar pruebas: los formularios web, las pruebas de integración y las rutas de auditoría se dividieron en archivos y ayudas con nombre, y las comparaciones laxas se sustituyeron por comprobaciones explícitas. En verde: `pnpm typecheck` (13 de 13 paquetes), Prettier sobre las rutas de trabajo, ESLint sobre los 74 archivos preparados y `gitleaks`. No se ejecutó `pnpm check` ni la suite de integración, que requiere infraestructura. El propietario aprobó registrar el rediseño visual como B22B (`docs/bloques/B22B.md`), con los seis bocetos aprobados como dirección vinculante y la regla «misma identidad, nueva jerarquía».

**Retención B35.** Pasó la prueba de retención de identidades exclusivas de selección sin adjuntos. El trabajo diario conserva la evidencia inmutable del consentimiento y respeta la autorización vigente del banco de talento. Los casos con soportes o identidad compartida requieren tratamiento adicional. La compilación web predeterminada falló por un error de Turbopack al iniciar el proceso de CSS en Windows.

**Expediente e interfaz B35.** Pasaron las pruebas dirigidas de actualización del expediente, tareas de inducción y auditoría. La web incorpora vacantes, candidaturas, preparación de contrato, ficha laboral y acciones de firma y vinculación. Pasaron 11 pruebas dirigidas de la web. Sigue pendiente el recorrido completo en navegador y la ejecución automática de la retención.

**Vinculación B35.** Pasó el recorrido dirigido de preparación del PDF, firmas, sellado, vinculación, alta de cuenta y creación del expediente y las tareas de inducción. El PDF y el expediente se consultan con control de acceso en la API. La interfaz web y la ejecución de la retención de datos siguen pendientes.

**Selección B35.** Pasó el recorrido dirigido de registro, autorización de selección, avance, evaluación y consulta por vacante. La autorización y el alta se guardan en la misma transacción y los eventos de auditoría del alta no guardan el correo de la persona.

**API de vacantes de B35.** El alta, la consulta y el cierre de vacantes tienen dos pruebas de integración aprobadas que cubren el permiso, el aislamiento por empresa, los reintentos, el control de versión y la auditoría. El proceso de selección y vinculación sigue en desarrollo.

**B35 en construcción.** El diseño local incluye los modelos y la migración de selección y vinculación. El propietario aprobó los 13 ítems del expediente y la firma desde un PDF adjunto. Pasaron 9 pruebas de contratos, 12 de archivos y 4 del recorrido de firma, incluida la entrega del turno a Dirección tras la firma del colaborador. Faltan los recorridos de Talento Humano en API y web, la vinculación, las verificaciones de aceptación y la revisión externa.

**Mantenimiento de dependencias.** El PR #43 se fusionó en main con ff715d2 tras aprobar GitHub Actions 43674124988. El lockfile conserva las versiones compatibles de OpenAPI y alinea Playwright con el peer de axe. GitHub confirmó que no quedan PR abiertos.

**CI B34.** El PR #51 se fusionó en main con ab686eb tras aprobar GitHub Actions 43668218286. Las 10 pruebas locales de activos pasaron. Se verificaron reintentos, control de versiones, mantenimiento y devoluciones. Queda abierto el PR #43. Sigue pendiente validar administrativamente RE-ADM-003 y CT-ADM-001.

**CI B33.** El PR #50 se fusionó en main con df5a826 tras aprobar GitHub Actions 43663505490. Se verificaron los dos nuevos permisos y se cubrieron los reintentos de solicitudes, recepciones y viajes, las fechas inválidas y el control de versiones. Quedan abiertos #51 y #43.

**CI B32.** El PR #49 se fusionó en `main` con `9eccfc3`. GitHub Actions aprobó el commit `1678aec` en `43658220294` y `43658201350`, con 1.333 pruebas de integración de API aprobadas y 85,09 % de cobertura de ramas (mínimo 85 %). Se añadieron casos de presupuesto en borrador, referencias históricas, ejecución presupuestal y huella de exportación. Quedan abiertos #50, #51 y #43. El #50 apunta a main y se relanzó su CI en 43659193528.

**CI B32.** Se sincronizó la PR #49 con `main` sin conflictos, se publicó `589a306` y se cambió la base a `main`. En `43639047621` el único fallo de integración reportado fue el conteo del catálogo IAM: espera 204 y B32 agrega tres permisos, para un total de 207. Unitarias, navegador, migraciones y ensayo de despliegue pasaron.

**CI B31, 14/11/2026.** La PR #48 pasó CI completo en `43637626175` sobre `020fda6`, con 1.298 pruebas de integración de API y 85,02 % de cobertura de ramas. Se fusionó en `main` mediante `8a58e44`. La PR #49 sigue abierta con B31 como base.

**CI B31.** La PR #48 se sincronizó con `main`, cambió su base a `main` y publicó `e3e9226`. CI `43630047286` pasó unitarias, migraciones y despliegue, pero falló integración por cobertura de ramas (84,36 % frente a 85 %) y tres casos de navegador que esperan «Disponible pronto» en Facturas. #48 sigue abierta.

**CI B30, 14/11/2026.** En la PR #47, el commit `cf4079a` pasó integración y Verificaciones en `43628298298`. B30 queda pendiente de revisión externa antes del merge.

**CI B30.** Se sincronizó #47 con `main` sin conflictos y se publicó `6366a6c`. En CI `43611593863` fallaron los trabajos 4 y 5 por cobertura y el resumen Verificaciones. Migraciones, navegador y ensayo de despliegue pasaron. B30 requiere revisión externa antes de fusionarse.

**CI B29.** GitHub Actions `43610177037` aprobó integración y Verificaciones en `10e6195`. La PR #46 se fusionó en `main` con `dafc989`. La PR #47 sigue abierta con la rama B29 como base. También quedan abiertas #43 y #48–#51.

**CI B29.** La PR #46 apunta a `main`. Se corrigió la preparación del festivo de PQRSF y se ampliaron las pruebas de encuestas y artículos. La ejecución `43607215256` quedó en 84,96 % de cobertura de ramas. Se publicó `bc70f83` con otro caso y se inició `43608015204`. La PR permanece abierta.

**CI B28, 14/11/2026.** La PR #45 pasó CI completo en `43598806698` y `43598800706`, con 85,02 % de cobertura de ramas. Se integró en `main` mediante `5c2ac5f`. La PR #46 sigue abierta y GitHub reporta conflictos con su base actual. Su registro de integración muestra una colisión con el festivo ya sembrado.

**CI B28, 14/11/2026.** Se publicó `567dd52` para aislar por empresa los workers de los fixtures de firma y actas. En `43593777520` pasaron las unitarias, las migraciones y las 1.180 pruebas de integración de API. El trabajo 5 quedó en rojo por cobertura de ramas de 84,55 % frente al 85 % exigido. Sigue pendiente ampliar cobertura de B28.

**CI B28, 14/11/2026.** Se publicó `be954bf` en #45, con la cobertura de las capas de Servicio en integración y el catálogo esperado de 203 permisos. Pasaron los ganchos de Git. Se relanzó CI en `43593360480`. El reintento del commit anterior confirmó una colisión intermitente en `sig_envelopes_open_source_key` durante la prueba de actas. La causa y la cobertura de integración siguen pendientes de validación.

**CI B28.** Tras integrar #44 en `main`, se sincronizó la rama de #45 con `main` sin conflictos y se publicó `e3f25e6` desde un checkout aislado. CI manual `43554138519` valida ese commit. La base de la PR sigue siendo la rama anterior de B27.

**CI B27.** En la ejecución `43552897638` del commit `8b9cabd` pasaron el trabajo 5 y el resumen Verificaciones. La PR #44 sigue abierta. Las PR #43 y #45–#51 quedan pendientes de corrección y validación.

**CI B27.** En `25e030b` pasaron 1.139 pruebas de API y la cobertura de ramas subió a 84,64 % frente al 85 % exigido. Se publicó `74b95b5` con pruebas de retiro de horas y actualización de riesgos. Pasaron los ganchos locales de formato, lint, secretos y commitlint. La ejecución `43549365654` valida los casos nuevos.

**CI B27.** En #44, `aeedb31` pasó la verificación 7 y las 1.136 pruebas de API, pero quedó en 84,15 % de cobertura de ramas (mínimo 85 %). Se publicó `25e030b` con casos adicionales de entregables, horas e incidentes. Pasaron las 16 pruebas focalizadas antes de dividir un caso por el límite de líneas. El commit final pasó formato, lint, secretos y commitlint. Se inició CI `43548346750`. Las PR #43 y #45–#51 siguen pendientes.

**CI B27, 13/11/2026.** Se publicó `aeedb31` en la PR #44. Se declaró en Prisma el índice existente sobre `sig_envelopes(tenant_id, source_id)` y se separó la relajación de nulabilidad de las adiciones de columnas en la migración B27. Pasaron las cinco pruebas de `migrations.int.test.ts` en PostgreSQL desechable y `node infra/scripts/ci/check-migrations.ts origin/main`. Los trabajos 5 y 7 se relanzaron en `43545053943`. La suite completa y el ensayo de actualización quedan pendientes de esa ejecución.

**CI B27, 13/11/2026.** Con autorización del propietario, se integró `main` en la rama de la PR #44 en un checkout aislado y se publicó `5727693`. Se inició la ejecución manual `43543718544` sobre ese commit. La validación de migraciones queda pendiente del resultado. Los cambios preexistentes de B35 quedaron intactos.

**Actualización, 13/11/2026.** Se publicó la corrección de la prueba de reasignación en la PR #39, commit `3f11fdb`. La ejecución `43542491143` inició en GitHub Actions. El commit incluye solo la prueba y se creó en un checkout aislado. El cambio preparado en `infra-fix` quedó intacto.

**CI, 13/11/2026.** GitHub aceptó el reintento de los trabajos fallidos de las PR #39 y #43–#51. El intento 3 de #39 falló en la prueba de reasignación de B15 con ambos plazos iguales. La corrección local mueve el reloj de la prueba más allá del plazo original y está pendiente de publicación en #39.

El intento 4 de #39 repitió la misma aserción en el commit original. Prettier y `git diff --check` pasaron para el archivo corregido. La prueba puntual con Testcontainers pasó (una prueba ejecutada, siete omitidas por el filtro). La integración completa sobre la rama de #39 queda pendiente de publicar el cambio.

> Registro inicial preparado el 07/11/2026 a partir de la información revisada con el propietario. Los datos de Git y el avance deben actualizarse al comenzar cada sesión; no asumir que este registro sigue siendo actual.

## 1. Identificación

- Producto: ARZA ONE.
- Organización: ARZA TECH S.A.S. (Colombia).
- Repositorio local: `C:\Users\yeaze\arza-one`.
- Rama observada en la última revisión: `feat/b30-portal-del-cliente`.
- Agentes previstos: Claude Code, Codex CLI y OpenCode, utilizados secuencialmente.
- OmniRoute: no forma parte de la solución acordada para alternar agentes.

## 2. Estado funcional conocido

- El bloque B30 — Portal del cliente — está implementado y en revisión, según `docs/bloques/B30-cierre.md`.
- El cierre B30 indica que la rama `feat/b30-portal-del-cliente` procede de la rama B29 y aún no está integrada en `main`.
- B31 está iniciado por decisión del propietario: la rama `feat/b31-facturacion-cartera-y-recaudo` sale del HEAD de B30 (`3d3c14d`) y tiene cambios locales sin commit.
- `docs/bloques/README.md` se corrigió el 10/11/2026: B01 queda «Terminado» y B02 a B31 «En revisión», conforme a sus cierres; B32 y siguientes siguen «Pendiente».
- B31 ya tiene cierre escrito (`docs/bloques/B31-cierre.md`): facturas, notas crédito, recaudos y consulta/descarga de facturas en el portal. El criterio de B30 «el cliente descarga la factura y el soporte fiscal» queda cubierto por el B31, pero ninguno de los dos puede darse por terminado hasta surtir aprobación (y, en B30, revisión externa).
- B32 (presupuesto, gastos, caja menor, conciliación, certificación de costos, cierre de periodo y exportación contable) está implementado y en revisión en `feat/b32-presupuesto-gastos-caja-menor`, que sale de la rama del B31; cierre en `docs/bloques/B32-cierre.md`. `docs/bloques/README.md` marca B32 «En revisión».
- B33 (compras, proveedores y viajes: solicitudes con aprobación por montos, cuadro comparativo, órdenes, recepciones, evaluación de proveedores y viajes con legalización) está implementado y en revisión en `feat/b33-compras-proveedores-y-viajes`, que sale de la rama del B32; cierre en `docs/bloques/B33-cierre.md`. `docs/bloques/README.md` marca B33 «En revisión».
- B34 (activos: inventario, asignación en comodato con contrato firmado, mantenimientos, bajas y libro de activos) está implementado y en revisión en `feat/b34-activos`, que sale de la rama del B33; cierre en `docs/bloques/B34-cierre.md`. `docs/bloques/README.md` marca B34 «En revisión». El formato del libro (RE-ADM-003) y el texto del comodato (CT-ADM-001) son propuestas por validar.
- La cadena completa de `pnpm check` sigue pendiente en una sola corrida. El 11/11/2026, sin `pnpm dev` y con la integración en un solo worker, pasaron 138 de 151 archivos y 1240 de 1262 pruebas de integración; los 13 archivos restantes fallan por esperas de PostgreSQL por saturación del equipo, no por comprobaciones. El propietario decidió aceptar y documentar ese límite. El resto de la cadena (formato, tipos, límites, código sin usar, compilación, secretos y unitarias de la API) está en verde.

## 3. Estado de Git observado

En la revisión del 16/11/2026 se observó:

- Rama: `feat/b35-talento-humano-colaboradores-s`.
- 79 archivos de B35 preparados en el índice: 57 en `apps/api`, 15 en `apps/web`, 3 en `packages/contracts`, 2 en `apps/worker`, 1 en `docs/bloques` y 1 en `docs/manual`.
- Cambios locales sin commit del propietario:
  - `.prettierignore`
  - `CLAUDE.md`
  - `docs/adr/024-integracion-continua-sin-repeticiones.md`
  - `docs/adr/README.md`
- Cambio de esta sesión pendiente de commit: `docs/bloques/README.md` (fila de B22B).
- Archivos/directorios sin seguimiento:
  - `.agents/`
  - `.claude/`
  - `AGENTS.md`
  - `docs/ESTADO-PROYECTO.md`
  - `docs/ENTREGA-AGENTES.md`
  - `docs/bloques/B22B.md`
  - `docs/adr/025-runner-propio-en-wsl2.md` y su copia `adr025-runner-propio-en-wsl2.md` en la raíz
  - `skills-lock.json`
  - `Preparar-ARZA-ONE-Agentes.ps1`, los volcados de base de datos, los CSV y SQL de recuperación, `estructura-*.txt` y los artefactos de redirección de PowerShell de la raíz

Estos cambios preexistentes deben preservarse. **No asumir que este estado sigue vigente:** ejecutar `git status --short --branch` al iniciar una sesión y comparar antes de actuar. No incluir automáticamente estos archivos en commits.

## 4. CI y runner propio: hallazgos revisados

La configuración inspeccionada en `.github/workflows/ci.yml` muestra que:

- El job `plan` (tarea 0) corre en `ubuntu-24.04`.
- Las tareas 1 a 5 (`quality`, `unit`, `integration`) usan el runner calculado por el job `plan`.
- La selección del runner propio exige `vars.CI_RUNNER == 'local'` y:
  - para `push`, que la rama sea `main`; o
  - para `pull_request`, que el PR provenga del mismo repositorio, su autor sea el propietario del repositorio y tanto `github.actor` como `github.triggering_actor` sean el propietario.
- Si no se cumplen las condiciones, las tareas 1 a 5 usan `ubuntu-24.04`.
- Las tareas 6 a 9, 11 y 12, y el job `verifications`, aparecen configurados en `ubuntu-24.04`.

El runbook `docs/runbooks/integracion-continua.md` describe la ejecución local de tareas 1 a 5, en concordancia con el fragmento del workflow revisado.

## 5. Discrepancia documental pendiente

`docs/adr/025-runner-propio-en-wsl2.md` contiene una descripción más amplia: menciona que las tareas 0 a 9 y «Verificaciones» pueden correr en el runner propio. Esa descripción no coincide con la distribución observada en el workflow ni con el runbook.

- No corregir automáticamente la ADR, el runbook ni el workflow.
- Revisar la ADR completa y el historial/decisión de aprobación antes de proponer una corrección.
- El `ci.yml` y el runbook observados coinciden en la distribución de tareas 1 a 5; las demás tareas enumeradas permanecen en GitHub.

## 6. Documentación y arquitectura

- `CLAUDE.md` contiene las instrucciones previas de trabajo, arquitectura, seguridad, comandos y definición de terminado. Debe conservarse; este proyecto no debe reemplazarlo por una versión nueva.
- El Manual Maestro `MN-TEC-002` y sus capítulos son la especificación oficial.
- Los bloques se encuentran en `docs/bloques/`.
- Las decisiones se encuentran en `docs/adr/`.
- La ADR-025 referencia `docs/runbooks/runner-propio-wsl2.md`, pero ese archivo no apareció en el listado revisado de `docs/runbooks/`. Verificar si se creó posteriormente antes de tratarlo como faltante.
- `docs/runbooks/` sí contenía `integracion-continua.md`, `despliegue-y-reversion.md`, `entorno-local.md`, `proveedores-de-servidor-y-dominio.md`, `servidor-de-pruebas.md` y `README.md` en la revisión anterior.

## 7. Pendientes conocidos de B30

Según `docs/bloques/B30-cierre.md`, entre los asuntos pendientes o sujetos a revisión se encuentran:

- revisión externa antes de integrar el bloque;
- completar o definir textos legales definitivos;
- firma con certificado;
- notificaciones vinculadas a B41/B42;
- facturación/estado de cuenta vinculados a B31;
- runner propio de GitHub.

Confirmar cada punto en el cierre vigente antes de marcarlo como pendiente actual o resolverlo.

## 8. Registro de sesiones

Añada una entrada por sesión con fecha, agente, bloque, resumen de trabajo, archivos modificados, verificaciones realmente ejecutadas y pendientes. No registre secretos ni datos personales.

| Fecha      | Agente                 | Bloque                                              | Resultado / siguiente paso                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------- | ---------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 07/11/2026 | Preparación compartida | Revisión de continuidad                             | Preparación de instrucciones comunes; no se ha iniciado B31 ni se han modificado archivos de aplicación.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 08/11/2026 | Codex                  | B31 — inicio y delimitación                         | El propietario confirmó iniciar B31 y excluyó las notas débito. Se creó `feat/b31-facturacion-cartera-y-recaudo` desde el HEAD observado de B30 (`3d3c14d`). Se precisó el alcance en `docs/bloques/B31.md`. No hay cambios de código ni verificaciones funcionales. Pendiente confirmar reglas/documentos SGC de antigüedad, deterioro y cobro.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 08/11/2026 | Codex                  | B31 — facturación, notas crédito, recaudos y portal | El propietario confirmó este alcance, excluyó cartera por edades, deterioro y programación de cobros hasta definir reglas, y ordenó registrar valores fiscales emitidos sin cálculo automático. Se implementaron modelos/migración, API, contratos y pantallas para solicitudes desde hitos, aprobación, registro de documento fiscal, notas crédito, recaudos y consulta/descarga de facturas y notas crédito en el portal. Pasaron los chequeos de tipos de contratos/API/web, contratos (4/4), Finanzas web (3/3), portal web (12/12), integración B31 (1/1) y `git diff --check`. El global setup de la integración aplicó todas las migraciones desde cero sobre PostgreSQL desechable y detuvo los contenedores al terminar. Se formatearon los 21 archivos reportados por Prettier. `pnpm check` pasó `format:check` y `build:types` (5/5 paquetes), pero ESLint falló con 50 errores, 49 en archivos de B31 y uno en el cambio preexistente de `apps/web/src/features/access/login-form.tsx`; no continuó a las etapas siguientes. |
| 10/11/2026 | OpenCode               | B30 — diagnóstico y guardas de pruebas              | Diagnóstico: B30 implementado y en revisión, sin integrar a `main` (45 commits por delante); su criterio de facturas depende de B31 y la cadena completa de `pnpm check` sigue pendiente. Se corrigió B30 a «En revisión» en `docs/bloques/README.md` y se anotó el estado en su cierre. Se actualizaron las guardas de aislamiento y auditoría para las rutas de facturas del portal y las seis rutas de escritura de Finanzas del B31, solo en pruebas. Pasaron: aislamiento del portal (4/4), recorrido de auditoría (305/305), `typecheck` de la API, ESLint de los archivos tocados y portal web (37/37). No se ejecutó `pnpm check` completo ni se hizo commit.                                                                                                                                                                                                                                                                                                                                                                      |
| 10/11/2026 | OpenCode               | B31 — verificación por partes y cierre              | Se corrigieron los estados de `docs/bloques/README.md` según los cierres (B01 terminado; B02 a B31 en revisión). En verde: `format:check`, `build:types`, `typecheck`, `boundaries`, `unused`, `build`, `secrets` y las pruebas unitarias de la API (406, cobertura 97,43/92,01/96,11). Se ajustó la infraestructura de pruebas: `maxWorkers: 4` en las unitarias de la API, espera de arranque de la prueba del proceso real y cobertura de Finanzas (B31) y portal (B30) trasladada a integración. No cerró la suite completa de integración ni la web por esperas mientras había un `pnpm dev` en ejecución; los archivos pasan al correrlos solos. Se escribió `docs/bloques/B31-cierre.md`, se actualizó `B31.md` y se dejó `pnpm check` completo como pendiente. Sin commit ni push.                                                                                                                                                                                                                                                 |
| 11/11/2026 | OpenCode               | B31 — depuración de la suite de integración         | Se detuvo `pnpm dev` y se repitió la integración completa con 4, 2 y 1 worker. Se añadieron cierre de clientes por archivo (`database-teardown.ts`), tope `max_connections=300`, y opciones de `poolSize`, espera de conexión y límites de transacción en `DatabaseService`, activadas solo por entorno de pruebas. La última corrida (1 worker, 83 min) pasó 138/151 archivos y 1240/1262 pruebas; los 13 fallos restantes son esperas de PostgreSQL por saturación, no de lógica. El propietario decidió aceptar y documentar el límite. Sin commit ni push.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 11/11/2026 | Claude Code            | B31 — diagnóstico y culminación                     | Diagnóstico de lo dejado por Codex y OpenCode: bloque construido y sin commits. Se corrigieron dos fallas (una solicitud anulada bloqueaba su hito; la nota crédito no consideraba lo recaudado y ahora se limita al saldo pendiente), con la migración `20261111000000_fin_invoices_release_voided_milestone`. Pruebas nuevas: reglas de facturación (4) y pantalla de facturas en navegador (12). En verde: formato, ESLint de lo cambiado, tipos, límites, código sin usar, contratos 4/4, pantallas 19/19, integración de Finanzas 5/5 y E2E de facturas 12/12. No se corrió `pnpm check` completo en este equipo; queda a cargo de la integración continua del pull request. Commits solo de B31; los cambios preexistentes del propietario y los respaldos quedaron fuera.                                                                                                                                                                                                                                                           |
| 12/11/2026 | Claude Code            | B32 — presupuesto, gastos, caja menor y exportación | Plan con 8 decisiones aprobado por el propietario. Migración `20261112000000_fin_budget_expenses_petty_cash_exports` (8 tablas, RLS, disparador de periodo cerrado que también cubre recaudos, notas crédito y registro fiscal del B31), API, permisos nuevos (`finance.ledger.read`, `finance.cost_certification.manage`, `finance.period.close`), seis pantallas y pruebas. En verde: formato, tipos, ESLint global, límites, código sin usar, secretos, unitarias API 415/415 y web 720/720 (repetidas solas por esperas del equipo), integración Finanzas 20/20 y recorrido de auditoría/migraciones/semilla/permisos 336/336, E2E de Finanzas y navegación 31/31. Suite completa de integración no corrida (límite del equipo). Commits solo del B32; pull request apilado sobre el del B31.                                                                                                                                                                                                                                          |
| 12/11/2026 | Claude Code            | B33 — compras, proveedores y viajes                 | Plan con 9 decisiones aprobado por el propietario («Apruebo todo»). Migración `20261113000000_pur_requests_orders_evaluations_travel` (7 tablas, RLS, restricciones de segregación), módulo `purchase` en la API (24 rutas, 19 que escriben), parámetro con vigencia `purchase.approval_tiers`, permisos nuevos (`purchase.read`, `purchase.request.approve_high`), menú Compras con seis pantallas y pruebas. Resultados en la tabla de `docs/bloques/B33-cierre.md`. Suite completa de integración no corrida (límite del equipo). Commits solo del B33; pull request apilado sobre el del B32.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 12/11/2026 | Claude Code            | B34 — activos                                       | Plan con 10 decisiones aprobado por el propietario («Apruebo todo»). Migración `20261114000000_ast_assets_assignments_maintenance` (3 tablas, RLS, restricción y disparador «asignado solo con comodato firmado»), módulo `asset` en la API (12 rutas, 10 que escriben), comodato CT-ADM-001 firmado con la firma electrónica (nuevo origen `asset_loan`), trabajo del worker `ast.loan-work`, pantallas `/app/compras/activos` y `/app/compras/activos/mantenimientos`. Sin permisos nuevos. Resultados en `docs/bloques/B34-cierre.md`. Suite completa de integración no corrida (límite del equipo). Commits solo del B34; pull request apilado sobre el del B33.                                                                                                                                                                                                                                                                                                                                                                       |
| 16/11/2026 | OpenCode               | B35 — lint, verificación y registro de B22B         | Se corrigieron los errores de ESLint de B35 sin desactivar reglas ni debilitar pruebas: se dividieron formularios web, pruebas de integración y rutas de auditoría en archivos y ayudas con nombre, y las comparaciones laxas se sustituyeron por comprobaciones explícitas. En verde: `pnpm typecheck` (13 de 13 paquetes), Prettier sobre las rutas de trabajo, ESLint sobre los 74 archivos preparados y `gitleaks`. No se ejecutó `pnpm check` ni la suite de integración. Se registró B22B (`docs/bloques/B22B.md`) con los seis bocetos aprobados como dirección vinculante y la regla «misma identidad, nueva jerarquía». Los commits de B35 quedan locales, sin push.                                                                                                                                                                                                                                                                                                                                                              |
| 17/11/2026 | Claude Code            | B35 — diagnóstico y culminación                     | Diagnóstico de lo dejado por OpenCode: siete pendientes (OpenAPI desactualizado, eliminación de candidatos que se saltaba casos, sin aplazamiento ni casilla del banco de hojas de vida, tareas de inducción sin responsable ni aviso, banda salarial como texto libre, una sola prueba de pantalla). Plan aprobado por el propietario con decisiones A (PDF adjunto), B (persona compartida conserva su ficha) y C (el banco aplaza, nunca cancela). Resultados en `docs/bloques/B35-cierre.md`. Commits solo del B35; pull request contra `main`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## 9. Validación de lectura de instrucciones de los agentes — 07/11/2026

Se realizaron pruebas de lectura de las instrucciones compartidas del proyecto, sin modificar código ni ejecutar operaciones Git, pruebas de aplicación o migraciones.

| Agente              | Resultado | Observaciones                                                                                                                                                                                                          |
| ------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex CLI 0.163.0   | Validado  | Encontró y leyó `AGENTS.md`, `docs/ESTADO-PROYECTO.md` y `docs/ENTREGA-AGENTES.md`. Comprendió las reglas de autorización, protección de cambios y estado de B30/B31. La sesión se inició con sandbox de solo lectura. |
| OpenCode 1.19.5     | Validado  | Encontró y leyó los tres documentos anteriores. Comprendió las reglas de autorización, protección de cambios y estado de B30/B31. La prueba utilizó una configuración temporal restrictiva y el agente `plan`.         |
| Claude Code 2.1.310 | Pendiente | No se pudo completar la prueba por límite semanal de uso. La aplicación informó que el límite se restablecería el 11/11/2026 a las 16:00, hora de Bogotá. Esto no demuestra un fallo de configuración.                 |

### Alcance y límites de las verificaciones

- Codex y OpenCode confirmaron que no tenían autorización para modificar archivos, ejecutar migraciones, crear commits ni desplegar.
- Ninguno de los dos agentes ejecutó operaciones Git durante su prueba.
- No se verificó el estado actual de Git durante estas pruebas. La información de rama y cambios locales de las secciones anteriores continúa siendo histórica y debe comprobarse antes de cualquier trabajo.
- La prueba de OpenCode utilizó `OPENCODE_CONFIG_CONTENT` temporal. Al terminar la sesión debe cerrarse OpenCode y eliminarse esa variable de entorno de la ventana de PowerShell.
- La validación confirma la lectura de instrucciones; no constituye una prueba de ejecución funcional, calidad de código ni integración entre agentes.
- El uso de los agentes debe seguir siendo secuencial, uno a la vez, sobre el mismo repositorio.
