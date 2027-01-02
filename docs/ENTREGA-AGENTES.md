# Entrega entre agentes — ARZA ONE

**B54, etapa 3: PDF uniformes, 01/01/2027 (Claude Code).** Rama `feat/b54-3-pdf-uniformes`. Para quien continúe:

1. Un PDF nuevo usa `institutionalFrame(tx, {code, name, version}, referencia)`, de `doc/index.ts`. No arme el encabezado en cada módulo.
2. La versión impresa es la del Listado Maestro. La que pasa el módulo solo se usa si el código no está en el listado.
3. El encabezado y el pie van cada uno en un solo `div`: Chromium ignora los estilos de `body` en esas zonas.
4. En los documentos de la carga inicial no se sabe quién elaboró: los tres responsables son quien ocupa el cargo más alto.

**B54, etapa 2: ver documentos, 01/01/2027 (Claude Code).** Rama `feat/b54-2-ver-documentos`. Para quien continúe:

1. Un documento nuevo en pantalla usa `DocumentButtons` (o `SupportButton` para un soporte), de `apps/web/src/features/files/`. En páginas sin sesión, `PublicDocumentButtons`. No llame `window.open` en cada módulo.
2. Lo que el navegador puede mostrar está en `VIEWABLE` (`doc/interface/file-view-response.ts`). No agregue tipos que ejecuten código (HTML, SVG) sin una ADR.
3. La API no arranca sin `GOTENBERG_URL`.

**B54, etapa 1: listados solo con consulta, 01/01/2027 (Claude Code).** Rama `feat/b54-1-listados-con-consulta`. Para quien continúe: un listado nuevo con buscador usa `useSearchFirst` y `SearchResults` (`apps/web/src/components/search-first.tsx`); no monte la consulta fuera de `SearchResults`. Si la API pide dos letras, pase `useSearchFirst(2)`. En las pruebas, `searchList` escribe y pulsa «Buscar». Tiquetes y PQRSF no cambian (R1). En Proyectos sigue visible la «Cartera activa».

**Portada de Talento y SST sin listado, 01/01/2027 (Claude Code).** Rama `fix/hr-home-search-only`. Para quien continúe: `GET /v1/hr/employees` no cambió; la portada solo lo consulta para la ficha propia. Si Bienestar o Capacitaciones fallan en un equipo local, revise primero que estén aplicadas las migraciones (`pnpm db:migrate`) y la semilla (`pnpm db:seed`).

**Texto de los afiches de la vitrina, 01/01/2027 (Claude Code).** Rama `fix/vitrina-texto-afiches`. Para quien continúe: desde 900 px el afiche tiene alto fijo y corta lo que no cabe. Si cambia un título, un texto o un botón de los afiches, corra `site-layout.spec.ts`: mide los cuatro en once tamaños de pantalla, también a lo alto.

**Mensajes de los formularios en español, 01/01/2027 (Claude Code).** Rama `fix/spanish-validation-messages`. Para quien continúe: los mensajes por defecto están en `apps/web/src/lib/messages/validation-messages.ts` y se activan en `api-provider.tsx`. El mensaje escrito en el contrato tiene prioridad; escríbalo cuando el campo necesite una explicación propia. Una prueba recorre los contratos y falla si aparece un mensaje en inglés o técnico.

**Cambio de año, 01/01/2027 (Claude Code).** Rama `fix/year-rollover`. Para quien continúe: en código y en pruebas, el año y la fecha de hoy salen de la hora de Colombia (`bogotaToday`), nunca de `getFullYear()` ni de `toISOString()`. En lo que se dibuja en el servidor, una fecha con la zona del equipo causa el error 418 de React.

**B53, paso 8: pantallas del cuestionario y del informe, y cierre, 01/01/2027 (Claude Code).** Rama `feat/b53-cuestionario-web`, sale de `feat/b53-cuestionario-api`. Con esto termina el bloque: los ocho pasos están fusionados en `main` (solicitudes 204 a 210 y 212, `c71631e4`), sin desplegar. Para quien continúe:

1. No despliegue sin autorización: falta la revisión externa de seguridad y las decisiones de `docs/bloques/B53-cierre.md`. Las ramas de los ocho pasos no se han borrado.
2. `question-draft.ts` traduce entre el formulario y el contrato. Una clase nueva de pregunta se agrega ahí, en `question-rows.tsx` y en `answer-field.tsx`.
3. `attempt-answers.ts` guarda de a una petición y conserva lo pendiente en `sessionStorage`. Un guardado puede volver con `result`: el tiempo se acabó y la pantalla pasa al resultado.
4. El reloj parte de `seconds_left`, no de `expires_at`.
5. Las rutas que no piden versión se llaman con `version: undefined` explícito (`api-client.ts`).
6. Datos de prueba: `training-fixtures.ts` y `quiz-fixtures.ts`.

**B53, paso 7: API del cuestionario y del informe, 01/01/2027 (Claude Code).** Rama `feat/b53-cuestionario-api`, sale de `feat/b53-capacitaciones-web`. Para quien continúe:

1. La nota sale solo de `gradeQuiz` (`hr/domain/quiz-grading.ts`). `shownQuestions` es lo único que puede viajar de un intento abierto: no agregue ahí nada de la respuesta.
2. Guardar y enviar responden siempre el intento completo. Si el tiempo se acabó, llega con `result` y sin preguntas: la pantalla debe pasar al resultado, no mostrar un error.
3. Al relacionar y ordenar, `selected` lleva un valor por cada elemento de `items`, en ese orden, y `null` donde falta. En las demás clases va solo lo marcado.
4. Cada cambio de preguntas sube la versión de la capacitación: recargue antes del siguiente.
5. El informe se arma en `training-report-data.ts` y se imprime en `training-report-output.ts`. Un dato nuevo va en los dos, y en el esquema con valor opcional: los definitivos ya guardados se leen con ese mismo esquema.
6. El código del formato se cambia solo en `REPORTS.internal_training`. La versión y la fecha salen solas de la Lista Maestra cuando exista el documento.
7. `excelReport` acepta `sections`: partes con título debajo de la tabla.
8. El PDF lo genera `hr.training-work` cada 30 segundos; la pantalla lee `pdf: 'none' | 'pending' | 'ready'`.
9. En las pruebas, `training-quiz-fixture.ts` carga y responde por la API; `internal-training-fixture.ts` sigue poniendo preguntas directo en la base cuando no importan, para no alargar el recorrido.

**B53, paso 6: pantallas y avisos de capacitaciones internas, 31/12/2026 (Claude Code).** Rama `feat/b53-capacitaciones-web`, sale de `feat/b53-capacitaciones-api`. Para quien continúe:

1. Las pantallas están en `apps/web/src/features/internal-trainings/`: `training-*` son de quien carga, `my-*` de quien recibe y `trainings-admin.tsx` de Talento Humano. Lo compartido va en `training-parts.tsx`.
2. `trainingsOpen()` (`training-access.ts`) esconde todos los accesos. En el paso 8 se quita junto con sus condiciones y las pruebas que revisan que estén ocultos.
3. Los avisos salen de `notifyTraining` (`hr/application/internal-training-notices.ts`), dentro de la misma transacción.
4. El formulario de editar reenvía las reglas del cuestionario sin mostrarlas; el paso 8 las hace editables.
5. El bloque «Cuestionario» de `training-detail.tsx` y «Qué sigue» de `my-training-detail.tsx` son el lugar de las pantallas del paso 8.

**B53, paso 5: datos y API de capacitaciones internas, 31/12/2026 (Claude Code).** Rama `feat/b53-capacitaciones-api`, sale de `feat/b53-bienestar-web`. Para quien continúe:

1. Quién recibe cada capacitación sale de `hr/domain/training-audience.ts` (reglas puras) y `hr/application/training-audience.ts` (organigrama y permisos). No calcule alcances en otra parte ni confíe en los que mande la petición.
2. `participantsOf` (`internal-training-support.ts`) decide si la lista es en vivo o fija. Úselo para cualquier cifra, también en el informe.
3. El paso 7 llena `hr_training_questions` y `hr_training_attempts`, y las columnas `observations`, `final_figures` y `report_file_id`. El paso 6 usa `last_reminder_at`.
4. En las pruebas, `internal-training-fixture.ts` publica poniendo las preguntas directo en la base. Con el paso 7, cámbielo por la API.
5. En Prisma, `{ not: true }` no encuentra filas nulas: por eso `fixParticipants` pregunta por nulo o falso.

**B53, paso 4: pantallas de bienestar y formación, 31/12/2026 (Claude Code).** Rama `feat/b53-bienestar-web`, sale de `feat/b53-bienestar-api`. Para quien continúe:

1. Las pantallas están en `apps/web/src/features/wellbeing/`: `my-*` son del colaborador y `admin-*` de Talento Humano. Lo compartido va en `wellbeing-parts.tsx`.
2. `TrainingActions` (`hr/hr-admin-development.tsx`) registra la asistencia y cancela tanto una formación como una actividad de la cartelera.
3. Las pestañas del colaborador se abren por dirección con `?ver=cursos` o `?ver=mio`.
4. Los colores de las clases están en `packages/ui/src/styles/modules.css`; `contrast.test.ts` los revisa solo.
5. En el recorrido de auditoría, reutilice personas con `sharedStaff`: la empresa de prueba tiene un límite de usuarios y crear personas en cada ruta lo agota al final.
6. Los submódulos de Talento y SST pasaron a `submodule-talent.ts`, y `sub`/`companySub` a `submodule-entry.ts`, por el límite de 300 líneas.
7. **Pendiente ajeno a B53:** dos fallas por el cambio de año, vistas el 31/12/2026 después de las 7 p. m. (ya 01/01/2027 en UTC). `due-diligence.int.test.ts` compara el año en UTC con una fecha de Bogotá, y el año del pie del sitio público (`site-profile.tsx`) se calcula en el servidor y en el navegador, que pueden no coincidir. Falta la decisión del propietario.

**B53, paso 3: API de bienestar y formación, 31/12/2026 (Claude Code).** Rama `feat/b53-bienestar-api`, sale de `feat/b53-pausas-activas-web`. Para quien continúe:

1. Los cupos se cambian solo después de `lockSeats` (`hr/application/wellbeing-support.ts`). La restricción de la base es el respaldo, no el mensaje para la persona.
2. La actividad de la cartelera es una fila de `hr_trainings` con `origin = 'board'`. `GET /v1/hr/trainings` y `/v1/hr/me/trainings` filtran `origin = 'hr'`: en el paso 5, un origen nuevo debe ampliar `hr_trainings_origin_check` y no aparecer ahí.
3. Para registrar la asistencia o cancelar una actividad, la pantalla usa `/v1/hr/trainings/{id}/actions/attendance` y `cancel`, con la versión de `activity.version`. Cada inscripción la cambia: recargue antes de guardar.
4. `trainingPartner.status = 'expired'` y `under_agreement` se calculan con la fecha del día. No se guardan.
5. La hora de una actividad va en el texto: la columna de hora llega en el paso 5.
6. El aviso de novedad de curso va en el paso 4.
7. En las pruebas, adelantar días vence las sesiones: use `afterDays` (`test/int/hr/support/wellbeing-fixture.ts`).

**B53, paso 2: pantallas de pausas activas, 31/12/2026 (Claude Code).** Rama `feat/b53-pausas-activas-web`, sale de `feat/b53-pausas-activas-api`. Para quien continúe:

1. Todo lo de la web está en `features/breaks/`: `my-breaks*` es del colaborador, `sst-breaks*` de SST y `break-fixtures.ts` tiene los datos ficticios de las pruebas.
2. El reloj no cuenta: resta la hora de inicio del servidor (`break-time.ts`). Recargar la página no lo reinicia.
3. La figura (`break-figure.tsx`, estilos en `packages/ui/src/styles/break-figure.css`) solo usa los colores del módulo y de la marca. Un movimiento nuevo se agrega en `BREAK_MOVEMENTS` y en `POSES`.
4. «Para usted» (`profile-for-you.tsx`) es la sección donde se suman los botones de los pasos 4 y 8.
5. El aviso que se puede apagar en la plataforma va en `IN_APP_OPTIONAL_KINDS`; el que nunca va por correo, en `PLATFORM_ONLY_KINDS`. Apagado, el aviso nace retirado: así el evento no se repite.
6. Un tipo de evento no admite guion bajo: `sst.break.assigned`.
7. El worker usa `apps/api/dist`: reconstruya la API antes de probar `job-router.test.ts`.
8. `storeGeneratedFile` (`doc`) guarda un archivo generado y sirve para el Excel del informe del paso 7.

**B53, paso 1: API de pausas activas, 31/12/2026 (Claude Code).** Rama `feat/b53-pausas-activas-api`. Para quien continúe:

1. SST no lee tablas `hr_`: pide todo a `hr/application/sst-break-links.ts`. De una ausencia solo llega el día.
2. El cálculo está en `sst/domain/break-compliance.ts` y no toca la base. El reporte del paso 2 debe salir de ahí para que las cifras coincidan.
3. `sst.read` solo ve cifras. No agregue nombres a `breaks/summary`: lo revisa `break-control.int.test.ts`.
4. Cada persona tiene a lo sumo una pausa en curso; lo garantiza un índice único. Empezar otra descarta la abierta.
5. Lo que alguien evita va cifrado. No lo lleve a avisos, Excel ni auditoría.
6. Las pruebas adelantan el reloj a un día hábil con `toBusinessDay` (`test/int/sst/support/break-fixture.ts`).
7. El original RE-SST-002 no menciona las pausas activas: Calidad debe confirmar su alcance.

**Portal de clientes con el diseño de la plataforma, cuatro etapas, 31/12/2026 (Claude Code).** Ramas `feat/portal-clientes-c1`, `-c2`, `-c3` y `-c4` (cada una sale de la anterior), solicitudes 199 a 202, fusionadas en orden en `main` (`bf3e6e5e`). Sin desplegar. Plan y resultados en `docs/bloques/mantenimiento-2026-12-31-portal-clientes.md`. Para quien continúe:

1. `ShellFrame`, `SidebarFrame`, `MobileMenu`, `MenuLink` y `CrumbTrail` (`components/app-shell`) son el marco común; la plataforma y el portal les pasan su propia lista. Un cambio en ellos se ve en los dos.
2. El color de cada sección sale de la dirección: `portalSectionAt` y `portalModule` en `features/portal/portal-sections.ts`. Sin aceptar los términos se usa `portal-inicio`.
3. La barra del portal no hace peticiones propias para el nombre de la ficha: `usePortalRecordName` solo lee lo que la pantalla ya pidió. Antes de aceptar los términos la API rechazaría la petición.
4. En el portal, `PageHeader` debe ser lo primero de la pantalla para que el encabezado llegue a los bordes. «Volver» está en la barra.
5. `Progress` (`portal-bits.tsx`) usa `.arza-progress`: dentro de una tarjeta que se llena (`arza-sweep`) cambia al color del texto.
6. Para mostrar algo con el color de otra sección, envuélvalo en `data-module` con `portalModule(...)`, como «Por revisar» en el Inicio.
7. `portal-requests.test.tsx` fija qué pide a la API cada pantalla. En Soporte las consultas viven en `SupportTabs`, no en cada pestaña, para no repetirlas.
8. Las páginas del correo (`app/(client)`) usan `PageHeader` con el azul de `enlaces`. Solo `acceso` conserva el encabezado sencillo. El `overflow-x-clip` de su `main` evita que la franja inclinada desborde en celular.
9. «Volver al portal» en la firma depende de `document.referrer`: no cambie `Referrer-Policy` sin revisarlo.
10. `pdf-seal.test.ts` fallaba al azar, 1 de cada 256 veces: la ayuda `checkPdfSeal` quitaba ceros que eran de la firma. Ahora lee el largo que declara la firma (`withoutPadding`). El sello del producto no cambió.

**Formularios públicos, 29/12/2026 (Claude Code).** Un formulario que ya viene dibujado desde el servidor debe envolver sus campos en `ReadyFields` (`components/ready-fields.tsx`); si no, se pierde lo escrito antes de cargar. No la use en el acceso: allí `EmailField` y `CurrentPasswordField` recogen lo que ya tengan con `useEarlyText`. `e2e/early-input.spec.ts` lo revisa reteniendo los programas de la página.

**Botones «Franja», etapas 1 a 8, 29/12/2026 (Claude Code).** Ramas `feat/botones-franja-e1`, `-e2`, `-e3`, `-e4`, `-e5`, `-e6`, `-e7` y `-e8` (cada una salió de la anterior), fusionadas en `main` el 29/12/2026. Para quien continúe:

1. El estilo solo existe dentro de `<AppModule module="…">` (`apps/web/src/components/app-module.tsx`). `AppShell` ya lo pone según la dirección. La vitrina no lo usa: no la envuelva. Los enlaces para clientes (`enlaces`) y el acceso (`acceso`) sí, desde sus `layout.tsx`; el portal, desde `PortalShell`, con una clave por sección (`portal-…`).
2. Un `Button` con solo texto toma ícono, movimiento y color de su texto. Un verbo nuevo se agrega en `lib/ui/action-look.ts`. Si el texto cambia al trabajar, pase `action` con el texto original.
3. Use `pending`, `done` y `failed`, no solo `disabled`: así se distingue «trabajando» de «deshabilitado».
4. Las ventanas se dibujan fuera de la página y deben repetir `data-module`. Ya lo hacen todas las piezas de `@arza/ui` que se abren encima.
5. Los colores van en `packages/ui/src/styles/modules.css`; `contrast.test.ts` revisa los pares de cada módulo.
6. La copia de Cloudflare ya no cabe en el plan gratuito (3.901 de 3.072 KiB el 29/12/2026; `main` sin «Franja», 3.843). No actualice `deploy/cloudflare` sin decisión del propietario.
7. Las superficies están en `packages/ui/src/styles/surfaces.css`. `arza-sweep` es el barrido común; un botón dentro del marco pierde `absolute` porque su estilo manda sobre las utilidades.
8. Piezas para las fichas: `ExpandableList`, `ProgressStrips`, `ProgressPath`, `FactGroups`, `ChangeMark` y `pending` en `SectionTabs`. Hay ejemplos en Sistema de diseño.
9. Una tabla ancha necesita `scrollLabel`: sin él no se recorre con teclado y axe falla a 390 px.
10. Listas de Talento y SST: `HrBlock`, `HrRows` y `RowActions` (`features/hr/hr-block.tsx`). `HrSection` y `HrList` siguen iguales porque los usan otros módulos hasta su etapa.
11. El contenido de una fila se monta al abrirla. En las pruebas, ábrala primero con `openRow` (`test-support/hr-fixtures.ts`). Una fila sin contenido no es botón.
12. `employee-record-requests.test.tsx` fija qué pide cada pestaña y con qué permiso: no debe cambiar. `e2e/hr-lists.spec.ts` y `e2e/employee-record.spec.ts` revisan contraste y ancho.
13. El nombre accesible debe contener el texto visible del botón; axe lo revisa.
14. Una tabla que se queda como tabla (D3) usa `RecordTable` (`components/record-table.tsx`): tabla desde 768 px y filas en celular.
15. `e2e/daily-modules.spec.ts` revisa los módulos de la etapa 4. Sus datos simulados están en `e2e/support/workflow-api.ts` y `profile-api.ts`.
16. Piezas de listas y fichas en `components/record-parts.tsx`: `ListToolbar`, `OpenRecord`, `BackToList`, `RecordState` y `RecordPath`. `BackToList` va en `eyebrow` de `PageHeader`: si queda antes, el encabezado deja de ocupar todo el ancho.
17. Un botón con un ícono al final necesita también uno al comienzo (`ActionIcon`); si no, la franja tapa el texto.
18. `checkOnPhone` (`e2e/support/fixtures.ts`) repite cualquier pantalla a 390 px con una fila abierta. Úselo en toda pantalla nueva.
19. `record-table-screens.test.tsx` fija los datos y botones de cada tabla en el celular; `crm/record-requests.test.tsx`, las consultas de las fichas de Comercial.
20. `plainRow` (`components/record-table.tsx`) convierte en fila una tabla sin acciones. Las tablas de la etapa 6 en celular las fija `record-table-ledger.test.tsx`.
21. En `SubmitButton`, `done` es «ya se envió» y muestra el chulo; si solo falta un dato, use `disabled`.
22. Un enlace con forma de botón no toma ícono solo: póngale `<ActionIcon label="…" />`. Si el texto no dice la acción, `ActionButton` y `PurchaseButton` reciben `iconFor`.
23. `FirstScreen` (`components/app-shell/first-screen.tsx`) es la portada sin tarjetas: recibe las pantallas en el orden del menú. Impórtelas con `dynamic` para no descargarlas todas.
24. El nombre accesible de un botón debe contener su texto visible tal cual («Descargar acta (PDF) RD-…»); `e2e/governance.spec.ts` lo revisa en Calidad, Innovación y Sitio web.
25. Las tablas de la etapa 7 en celular las fija `record-table-governance.test.tsx`. Al imprimir, `RecordTable` siempre es tabla.
26. `enlaces` y `acceso` no llevan encabezado de color: `PLAIN_MODULES` en `page-header.tsx` y la misma excepción para las ventanas en `surfaces.css`.
27. `accessibilityViolations` también falla si un botón «Franja» sale sin ícono.

**Vitrina «Retícula viva», 28/12/2026 (Claude Code).** Fusionada en `main` el 29/12/2026 (solicitud 184); la rama se borró. Para quien continúe:

1. Los estilos de la vitrina están en `apps/web/src/app/(public)/site.css`, ya no en `globals.css`. Las reglas están en `apps/web/DESIGN.md`.
2. El cálculo de días hábiles está en `packages/contracts/src/core/business-days.ts`; la API lo reexporta. Recompile `packages/contracts` si lo cambia.
3. Las pruebas de desborde deben correr también con movimiento: con movimiento reducido no se ve un corrimiento de las entradas.
4. Las ilustraciones 3D de `features/site/media/` se borraron el 29/12/2026 porque nada las usaba. Siguen en el historial de Git.
5. Las fuentes de las fotos están completas en `docs/vitrina/fotos-fuentes.md`. Si cambia una foto, actualice su fila.

**Administración, 27/12/2026 (Claude Code).** Rama `feat/administracion-etapa-7`, desde `main` con las etapas 1 a 6. Para quien continúe:

1. Una lista guarda NIT, código y régimen si tiene `source`. Si la petición no trae `details`, los datos no cambian.
2. `GET /v1/documents/positions` entrega los documentos vigentes que aplican a cada cargo; respeta lo que cada persona puede ver.
3. La cobertura de ramas de la API en integración está cerca del mínimo de 85 %. Una prueba que falla oculta esa medición en GitHub.
4. Un proceso nuevo (`*-main.ts`) se agrega a `ENTRY_POINTS` en `apps/api/vitest.shared.ts`.

**Reportes en Excel, 26/12/2026 (Claude Code).** Sin commit, junto con las etapas 1 a 5. Para quien continúe:

1. Un reporte nuevo se agrega en `REPORTS` (`packages/contracts/src/core/reports.ts`). El módulo arma columnas y filas, y `reportFile` (`core`) hace el resto. En la web use `<ReportExport report="…" />`.
2. Las celdas van sin formato: fechas AAAA-MM-DD o ISO, números con punto decimal. El tipo de columna les da la presentación.
3. En las pruebas de integración use `excelOf` (`test/int/support/excel-steps.ts`); en las de pantalla, `downloadReport` (`test-support/report-export.ts`).
4. `iam` no puede usar `core`: por eso la revisión de accesos se exporta desde `core`.

**Parámetros tributarios y laborales, 26/12/2026 (Claude Code).** Sin commit, junto con las etapas 1 a 4. Para quien continúe:

1. Para leer un valor use solo los autorizados (`approvedOf` en `fin/application/tax-parameters.ts`). `taxRatesOn` entrega únicamente el grupo `vat`.
2. Un valor inicial nuevo va en `fin/domain/parameter-seed-*.ts`, con su norma. Si no se leyó en la fuente oficial, lleva `tentative`.
3. En las pruebas de cotizaciones, una tarifa nueva se autoriza con `approveTax(key)`.
4. Recompile `apps/api` antes de probar el worker. En este equipo necesita `NODE_OPTIONS=--max-old-space-size=4096`.

**Contratos y otrosíes con formato oficial, 23/12/2026 (Claude Code).** Sin commit, junto con las etapas 1 a 3. Para quien continúe:

1. Un contrato laboral nuevo nace en `preparing` si no trae PDF. Después de las firmas, Talento Humano pulsa «Vincular colaborador»: es un paso aparte.
2. Los textos legales nunca van en el código ni en el repositorio: entran con `pnpm contratos:cargar-oficiales`. Los Word traen datos del representante legal; tampoco se suben a Git.
3. Una plantilla es oficial si sus cláusulas tienen llaves como `ct-com-001-01`. Los campos de cada ficha están en `packages/contracts/src/contract/contract-form-fields.ts`.
4. Los registros y archivos de contratos laborales son privados: `private-forms.ts` los saca de Documentos y de Archivos.
5. En las pruebas use `officialForm` y `publishOfficialWord`. No siembre todos los formatos en la empresa compartida: rompe otras rutas.
6. El recorrido `write-routes-audited` tarda unos 30 minutos en este equipo. No corra nada pesado a la vez: hay rutas que pasan del límite de 30 s.

**Bloque B52, ficha del colaborador, 22/12/2026 (Claude Code).** Sin commit, junto con las etapas 1 y 2. Para quien continúe:

1. Para elegir a un colaborador en un formulario use el campo `type: 'employee'` de `HrForm`. No vuelva a pedir `GET /v1/hr/employees`: solo la Dirección recibe toda la planta.
2. Cada sección de la ficha es un documento cifrado en `hr_employee_record_sections` y se guarda completa con su versión. Los datos personales van en `hr_employees.personal_details` y los de contacto siguen en `personal_contact`, que también edita el colaborador.
3. Toda lectura de la ficha de otra persona debe llamar a `auditView`. La auditoría lleva nombres de campos, nunca valores.
4. `assertRiskCovered` impide vincular sin ARL. En las pruebas use `riskCovered` (`test/int/hr/support/record-fixture.ts`).
5. Los menores de edad están bloqueados. La autorización del inspector para aprendices va en la etapa 4.

**Ajustes de 12/2026, etapa 2: formularios, listas y ubicaciones, 22/12/2026 (Claude Code).** Sin commit, junto con la etapa 1. Para quien continúe:

1. Los campos de `@arza/ui` marcan el asterisco solos. Un campo es opcional si su etiqueta dice «(opcional)» o lleva `required={false}`. La ayuda va en `help`.
2. Para una dirección use `LocationFields` (`features/organization/location-fields.tsx`) y, en el contrato, `locationFields` con `checkLocation`.
3. Para una opción «Otro» use `otherDetailSchema` con `checkOther`, o `requireNoteForOther` si ya hay una nota.
4. Una lista oficial se agrega en `core/application/entity-seed-catalogs.ts` con su fuente y su fecha.
5. Con poca memoria libre, corra las pruebas por módulo y con `--maxWorkers=2`; en paralelo Windows falla al abrir archivos.

**Ajustes de 12/2026, etapa 1: menús y arreglos visibles, 22/12/2026 (Claude Code).** Sin commit, sobre `chore/remove-module-placeholder` (su contenido es igual al de `main`). Para quien continúe:

1. Un submódulo nuevo se agrega solo en `components/app-shell/submodule-catalog.ts`. No lo repita con pestañas ni botones en la pantalla.
2. `within` limita una entrada a una parte del módulo; lo usa Seguridad y salud.
3. Dirección es la excepción aprobada: sus botones están en `features/direction/direction-nav.tsx`.
4. Para subir archivos use `useFileSender` y `UploadProgress` (`features/files`): muestran el porcentaje.
5. Playwright 1.66.1 pide un navegador (1260) que no está en este equipo; está el 1255. Se puede instalar con `npx playwright install chromium`, con permiso del propietario.

**Auditoría general y limpieza, 22/12/2026 (Claude Code).** Rama `chore/remove-module-placeholder`. Para quien continúe:

1. Un módulo nuevo del menú necesita su propia ruta en `app/(app)/app/`: ya no hay pantalla «en construcción» que lo cubra.
2. No borre `app/(app)/app/[modulo]/page.tsx`: da la página «no encontrada» dentro de la aplicación (`e2e/shell.spec.ts`).
3. `apps/web/AGENTS.md` lo crea Next.js al arrancar; si reaparece, se puede borrar.
4. Los volúmenes de recuperación y la demostración `arza-one-demo` de Docker se borraron con autorización del propietario. La base local y las ramas remotas siguen intactas y esperan su decisión.

**Vitrina con material propio, 21/12/2026 (Claude Code).** Rama `feat/vitrina-material-propio`. Para quien continúe:

1. Siguen sin commit y no son de este trabajo: `CLAUDE.md`, `.agents/`, `.claude/`, `Preparar-ARZA-ONE-Agentes.ps1`, `apps/web/AGENTS.md`, `docs/diagnosticos/` y `skills-lock.json`. `piezas-para-aprobar/` son los flyers y el folleto del propietario; no van en Git.
2. `apps/web/public/` es nueva: la salida autónoma de Next no la incluye, por eso el Dockerfile la copia. La publicación en Cloudflare también debe incluirla.
3. El encabezado va fijo y transparente cuando la página tiene `data-site-hero`; `data-top` lo cambia `useHeaderOverPhoto`.
4. Las islas usan `animation-timeline`; `animation-timeline` y `animation-range` se escriben después de `animation`, porque el atajo las borra.
5. Una página publicada con la dirección `nosotros` reemplaza solo la historia; la ruta fija gana sobre `/[pagina]`.
6. `site-tilt` usa `transform`; `site-reveal` y `site-float` usan `translate` y `scale`, para no pisarse.
7. Las pruebas de navegador corren con movimiento reducido: para probar animaciones, active `no-preference`.
8. Fuentes de las ilustraciones y del video: `C:\Users\yeaze\arza-one-piezas-fuente`, fuera del repositorio.

**Gotenberg con 110 s, 21/12/2026 (Claude Code).** Rama `fix/gotenberg-api-timeout`. Para quien continúe:

1. El límite está en `command:` del servicio `gotenberg` de los tres compose.
2. Si lo cambia, déjelo por debajo de `CONVERSION_TIMEOUT_MS` (120 s, en `apps/worker/src/worker.module.ts`). Así Gotenberg responde con su error antes de que el worker aborte la espera.
3. Ya no hace falta el archivo `gotenberg-tiempo.yml` del kit de carga.

**Carga documental en «Demo Uno» y plantillas de Word, 21/12/2026 (Claude Code).** Rama `docs/b49-quality-load-demo`, solo documentación. Para quien continúe:

1. Para repetir la carga, siga el «LEAME» de `Kit de carga ARZA ONE\`, en la carpeta oficial de OneDrive. `preparar-carga.cjs` arma el listado y los archivos fuera de OneDrive, y luego se ejecuta `pnpm doc:importar-listado` (primero sin `--aplicar`). Antes cree los procesos APO y MIS y sus carpetas `SGC-<proceso>` (`seedDocFolders`).
2. El importador usa el tiempo fijo de 5 s de las transacciones de Prisma. Con poca memoria falla: reintente, o detenga la web, el worker o ClamAV mientras importa. Es idempotente.
3. Los documentos grandes (DC-SGC-001) necesitan Gotenberg con `--api-timeout=110s`. El ajuste está en el kit (`gotenberg-tiempo.yml`) y `pnpm infra:up` lo revierte.
4. Plantilla de Word desde un documento:
   - créela con `POST /v1/output-templates/from-document`;
   - suba el Word con `POST /v1/files` y un `PUT` al enlace de un solo uso;
   - asígnelo con `PATCH` (`file_id`) y publíquela;
   - enlácela creando una versión nueva del formulario con `output_template_id`.

   Un código no admite dos motores; por eso se usa FT-SGC-001-W.

5. Los certificados laborales salen de Talento Humano (`POST /v1/hr/employees/:id/certificates`), no de `form-records`.
6. En la base local quedan la colaboradora ficticia «Laura Prueba Ficticia» y su cuenta `laura.prueba@demo-uno.test`. El propietario decidirá si se desactiva.

**Reglamento interno en «Mi perfil», 20/12/2026 (Claude Code).** Rama `feat/work-rules-in-profile`. Para quien continúe: (1) la gestión documental expone `designatableByCode` y `designatedReading`, y los casos de uso `AcknowledgementsUseCase.confirmDesignated` y `VersionDownloadsUseCase.issueDesignatedLink`, en `doc/application/designated-documents.ts` y su índice; sirven para cualquier documento que otro módulo designe para todo el personal; (2) Talento Humano guarda solo el identificador del documento en `hr_work_rules_settings`, sin llave foránea hacia `doc_`, porque los módulos no se enlazan por tablas; (3) en la web, `features/profile/profile-work-rules.tsx`; (4) los roles existentes reciben los permisos nuevos cuando se sincroniza el acceso (`pnpm db:seed`, `seedAccessControl`); (5) el anexo G del manual (`27-anexos.md`) no se tocó: ya estaba desactualizado frente al catálogo; `docs/manual/datos/permisos-por-rol.md` sí se regeneró.

**Aviso mostrado (B11), 20/12/2026 (Claude Code).** Rama `fix/privacy-notice-shown` en `../arza-one-wt-notice`. Para quien continúe: (1) la pieza es `privacy/application/shown-notice.ts` (`acceptShownNotice`, `registeredNotice`, `NO_SHOWN_NOTICE`), expuesta por el índice de privacidad; en la web, `features/privacy/request-notice.tsx` (`useRequestNotice`, `RequestNoticeText`); (2) un formulario nuevo de solicitud debe enviar `notice_id` con `useRequestNotice().send`; (3) `notice_id` es opcional en la API para no romper páginas abiertas antes del cambio; (4) se corrieron localmente contratos (24), pantallas (140), OpenAPI y 5 archivos de integración (40); `pnpm check` completo y Playwright quedan para la CI.

**Textos legales al repositorio, 20/12/2026 (Claude Code).** Rama `docs/legal-drafts`, solo documentación. Para quien continúe: (1) B1 (YulianArbo/arza-one#163) y B10 (YulianArbo/arza-one#164) ya están en `main`; el siguiente punto posible del checklist técnico es B11 (versión del aviso en PQRSF y derechos), con aprobación y rama propias; (2) la skill `.claude/skills/politicas-arza-one/` no se incorporó y sigue solo en el equipo del propietario; (3) el equipo tiene 7,4 GB de memoria: `pnpm dev` junto con otra compilación la agota y la API se cae; para probar, use lo compilado con `pnpm --filter @arza/api start` (y lo mismo con `@arza/worker` y `@arza/web`).

**Ventanas con desplazamiento, 20/12/2026 (Claude Code).** Rama `fix/ui-dialog-scroll`: `packages/ui/src/components/{dialog,alert-dialog,dropdown-menu}.tsx`, seis pantallas que usan `DialogContent`, `floating-chat.tsx`, `e2e/dialog-scroll.spec.ts` (nueva) y `e2e/forms.spec.ts`. Para quien continúe: (1) `DialogContent` tiene dos zonas: `className` ajusta la ventana (ancho, posición) y `bodyClassName` el contenido (relleno, distribución); (2) no agregue `max-h` ni `overflow` en cada pantalla; (3) para una ventana ancha use `sm:max-w-4xl`, porque `max-w-4xl` sin prefijo pierde contra `sm:max-w-lg`. Falta correr `test:int` (lo hará la CI) al abrir el PR.

**Casilla comercial separada (checklist B1), 13/12/2026.** Hecha en el worktree `../arza-one-wt-marketing`, rama `fix/site-marketing-consent` (desde `main` cd7db2b0); unida a `main` con YulianArbo/arza-one#163. Campo opcional `accept_marketing`; sin él la autorización del sitio no guarda `MARKETING`. Verificado: tipos de api y web, eslint y Prettier de los archivos tocados, pruebas de contrato (14), pantalla del sitio (50) e integración de formularios (11), OpenAPI regenerado (+10 líneas). La CI completa pasó antes de unirla.

**Decisiones legales del propietario, 13/12/2026 (Claude Code).** Para quien continúe: (1) el repositorio ya es privado; (2) ARZA TECH S.A.S. no está constituida, así que no configure proveedores reales, no active `AI_GATEWAY_PROVIDER` ni publique textos con datos de la empresa; (3) el siguiente código posible está en `docs/legal/borradores/checklist-tecnico.md` (B11 versión del aviso en PQRSF y derechos; B1 y B10 ya se hicieron), cada uno con aprobación y rama propias; (4) la revisión jurídica es de IA y no cuenta como la validación del numeral 20.5.

**Políticas y textos legales, 13/12/2026 (Claude Code).** Trabajo en el checkout principal (`main`, `cd7db2b0`), solo archivos nuevos sin seguimiento: `.claude/skills/politicas-arza-one/SKILL.md` y `docs/legal/borradores/`; además estas dos entradas. No se tocó código ni la carpeta oficial de OneDrive. Para quien continúe: (1) los textos se cargan desde la interfaz (Privacidad › Avisos y Sitio web › Textos legales), no desde las semillas; (2) el siguiente trabajo de código posible es el checklist técnico (`docs/legal/borradores/checklist-tecnico.md`) (B1 y B10 ya se hicieron), y necesita aprobación y rama propias; (3) los cambios previos del propietario (`CLAUDE.md`, `.agents/`, `.claude/`, `docs/diagnosticos/`, `skills-lock.json`, `Preparar-ARZA-ONE-Agentes.ps1`, `apps/web/AGENTS.md`) siguen sin commit y no se tocaron.

**Vitrina para buscadores, 13/12/2026 (Claude Code).** Rama `feat/site-seo-basics` en `C:\Users\yeaze\arza-one-aviso-ia`. (1) La dirección pública sale del dominio de la visita (`features/site/site-origin.ts`); no hay variable nueva. (2) La canónica usa la cabecera `x-site-path` que pone `proxy.ts`; las peticiones de precarga no pasan por el proxy y no llevan canónica, lo cual es correcto. (3) `app/(public)/opengraph-image.tsx` lee Montserrat en `.woff` de `node_modules/@fontsource/montserrat/files` al compilar (Satori no lee `.woff2`). (4) Una ruta privada nueva debe sumarse a `PRIVATE_PAGES`: de ahí salen el `noindex` y el `robots.txt`.

**Aviso de IA en el asistente, 13/12/2026 (Claude Code).** Rama `fix/assistant-ai-notice` en `C:\Users\yeaze\arza-one-aviso-ia`. El texto vive en `AI_NOTICE` y `PROPOSAL_NOTICE` de `features/assistant/labels.ts`; las pruebas lo leen de ahí, así que cambiar el texto no rompe las pruebas, pero quitarlo de una pantalla sí.

**Auditoría integral y limpieza, 13/12/2026 (Claude Code).** Para quien continúe: (1) se quitaron las copias de trabajo y las ramas ya fusionadas en `main`; quedan `C:\Users\yeaze\arza-one-cloudflare` (`deploy/cloudflare`, publicación de la vitrina) y cinco copias o ramas con trabajo pequeño sin fusionar que el propietario decidirá (`arza-one-b51-e52`, `pr47` en `.codex`, `sharp-goldstine-77fabc`, `infra-fix`, `claude/nifty-mirzakhani-c228b6`); no las borre sin su autorización. (2) El historial de este documento anterior al 05/12/2026 se retiró; está en Git (`git show 0be0d620:docs/ENTREGA-AGENTES.md`) y en los cierres de bloque. (3) No hay bloque activo confirmado: pregunte al propietario.

**Revisión jurídica y de SST de B51, 13/12/2026 (Claude Code).** El propietario no tiene abogado ni profesional de SST y autorizó que Claude (IA) hiciera ambas revisiones, asumiendo el riesgo. No son revisiones independientes ni las hizo un abogado o una persona con licencia. Registros en `docs/revisiones/B51-revision-legal.md` y `docs/revisiones/B51-revision-sst.md`. Correcciones en los textos disciplinarios: entrega de copia de las pruebas con la citación, línea de dos testigos si el colaborador no firma, justa causa del literal A del artículo 62 en el despido, fecha de notificación en el trámite de la decisión y cita del Decreto 1074 de 2015 en la página de firmas. El propietario decidió que el despido impugnado produce efectos desde su notificación (las demás sanciones esperan la respuesta). Pendiente del propietario: el Reglamento Interno de Trabajo y sus faltas, y una persona con licencia en SST o la ARL para el SG-SST. La revisión externa de E1 a E3 sigue pendiente y no se registra como hecha.

**Vitrina inmersiva, 12/12/2026 (Claude Code).** Fusionada en `main` con el PR #153 (`138ef47b`), CI en verde; no hay trabajo de la vitrina sin fusionar. Registro en `docs/bloques/mantenimiento-2026-12-12-vitrina-inmersiva.md`; lenguaje visual en `apps/web/DESIGN.md`. Para quien continúe:

1. Los estilos de la vitrina viven en `#inicio`, sin capa, en `app/globals.css`. Una utilidad arbitraria de Tailwind pierde contra esas reglas: use una clase propia (`site-close .site-display`).
2. Todo halo (`site-stage::before`) sale de su caja: la sección que lo contiene necesita `overflow-x-clip` o `overflow-hidden`, o habrá desplazamiento lateral. `e2e/site-layout.spec.ts` lo vigila de 320 a 1440 px.
3. Capítulos de la plataforma: `useActiveChapter` observa `ol > li[data-index]` y lee la referencia solo dentro del efecto (regla `react-hooks/refs`).
4. Datos de la empresa: el evento de la bandeja de salida no admite guion bajo (`web.profile.updated`); la acción de auditoría sí (`web.site_profile.update`). Una ruta pública nueva debe sumarse a `OTHER_PUBLIC_PATHS` de `test/access.test.ts` y a `api-paths-site.ts`, y su respuesta por defecto a `e2e/support/fixtures.ts`.
5. Una tabla nueva por empresa debe entrar en la purga definitiva (ADR-028): política `FOR ALL TO migration_user USING (tenant_id = core_purging_tenant())` y caso en `tenant-purge.int.test.ts`. Se agregó para `web_site_profiles` en `fba4094f`.
6. `apps/web/.impeccable/` son bocetos de trabajo; no se incorporan.

**Vitrina pública, 11/12/2026 (Claude Code).** Fusionada en `main` con el PR #150 (`b9a5c7b3`), CI en verde; no hay trabajo de la vitrina sin fusionar. El checkout principal `C:\Users\yeaze\arza-one` conserva intactos los cambios previos del propietario (cuota del chat B49 y documentos) y su `main` local está detrás de `origin/main`. Registro en `docs/bloques/mantenimiento-2026-12-11-vitrina-publica.md`. Para quien continúe:

1. Menú, sección actual y línea de avance: `features/site/site-nav.tsx` (cliente) con `use-site-scroll.ts`. La línea cambia solo su `transform` en cada cuadro; no cause re-renderizados por desplazamiento. La altura del encabezado se publica en `--site-header-height` y la usa `scroll-padding-top` en `app/globals.css`.
2. Campañas: `SITE_CAMPAIGNS` en `site-content.ts`. Vacía, no hay barra, sección ni enlace. Publique solo contenido aprobado por Comercial.
3. Apariencia del sitio: `site-theme-select.tsx` usa `useTheme`. `ThemeMenu` sigue en la aplicación, el acceso y el portal. En E2E: `page.getByRole('banner').getByLabel('Apariencia').selectOption('dark')`.
4. La franja del explorador usa los tokens `brand-panel`. No use `scheme-dark` para forzar oscuro: LightningCSS resuelve `light-dark()` de los tokens en `:root` y el contraste falla en modo claro.
5. Cotizar con servicio: `quoteHref(clave)` y `ServiceFromAddress` en `site-forms.tsx` (`useSearchParams` dentro de `Suspense`). Las pruebas unitarias simulan `next/navigation`.
6. El sitio usa `Montserrat Fallback` (Arial con `size-adjust`) en `#inicio` para evitar el CLS al cargar la fuente. Si cambia la fuente, recalcule esas medidas.

**B51 cerrado, 11/12/2026 (Claude Code).** Las siete etapas están en `main` (último PR #148, `7801e48d`) y el cierre está en `docs/bloques/B51-cierre.md`, con lo pendiente agrupado por responsable. No hay trabajo de B51 sin fusionar. Quien continúe: no hay un bloque siguiente confirmado; pregunte al propietario. Lo que queda de B51 no es código: revisión externa de E1 a E3, faltas del reglamento, validación jurídica de los textos disciplinarios, validación de SST de la GTC 45 y del EPP, guiones de aceptación y pasos de despliegue. Los trabajos para bloques posteriores (contrato desde CT-GTH, certificado «con funciones», avisos de la historia laboral) necesitan su propio bloque aprobado.

**Corrección web, 10/12/2026 (Claude Code).** Rama `fix/web-sst-refresh-idempotency`, fusionada con el PR #147. Para quien continúe: (1) las consultas de SST viven bajo la raíz de Talento Humano (`SST_KEY = [...HR_QUERY_ROOT, 'sst']` en `features/sst/sst-queries.ts`), así que los formularios de Talento Humano las refrescan al guardar; no hace falta pasar `refresh`. (2) `HrForm` crea la llave de idempotencia y la entrega como tercer argumento de `run` (`run={(body, csrfToken, key) => …}`); la renueva tras un envío exitoso. No cree la llave con `useState` en un componente que siga montado después de cerrar el diálogo.

**Dictamen documental H4, 06/12/2026 (Codex).** Cierre técnico favorable para cupo del chat y PQRSF en el PR borrador #134. La CI de 2906ba86 terminó en verde. El anexo E mantiene pendientes la revisión independiente, el informe de intrusión y los registros de restauración y alertas.

**Seguimiento H4, 05/12/2026 (Codex).** La consulta pública de PQRSF devuelve `response: null` y solo selecciona estado, fechas y los identificadores necesarios para la auditoría. La respuesta aprobada sigue en el correo registrado. Se actualizaron el contrato y los recorridos de API y pantalla. El cambio se incorpora en la rama `fix/b49-site-daily-quota`. Verificación local de esta corrección: 19 pruebas de integración, 7 de pantalla y 4 de OpenAPI aprobadas.

**H4 y corrección B49, 05/12/2026 (Codex).** El propietario aprobó acotar el cambio al cupo
del chat público. La reserva se toma antes del proveedor, por empresa y día de Bogotá, con
auditoría y outbox en la misma transacción. Un intento interrumpido consume su reserva hasta
el cambio de día y la búsqueda permanece disponible al agotarse el cupo.

- El PR borrador #134 está actualizado sobre origin/main en cbf86ca6. La migración de B49 se ordenó después de la de B51 E1.
- La prueba focalizada vive en `apps/api/test/int/site/site-chat.int.test.ts`. Use contenedores
  desechables y ejecute Prisma con su cliente regenerado y sin cargar el archivo de entorno local.
- Verificación: siete casos seleccionados en tres archivos de integración (chat público,
  límite diario del asistente y política de eliminación). Pasó el tipado de la API.
- En PostgreSQL desechable, la actualización sobre `57945f8a` conservó un uso previo con B50
  aplicado y lo contó al reservar el cupo. El contador permaneció aislado por empresa.
  La comparación del esquema contra la base requiere repetición en CI (`P1001` local).
- Pendientes de cierre: CI de la versión que incorpore la corrección, dictamen independiente de
  H4, informe de intrusión y verificaciones operativas. Los archivos sin seguimiento previos del
  propietario quedaron fuera del cambio.

**B51, 06/12/2026 (Claude Code).** Bloque aprobado; decisiones en `docs/bloques/B51.md`. Se trabaja una etapa a la vez, cada una en una copia aislada desde `origin/main` y con su propio PR. E1, E2 y E3 requieren revisión externa. E1 (PR #133), E2 (PR #135), E3.1 (PR #136) y E3.2 (PR #137) están fusionadas. E4 tiene sus decisiones (19 a 27): E4.1 está fusionada (PR #138). E4.2 está fusionada (PR #139). E5 tiene sus decisiones (33 a 44): E5.1 (certificados) está fusionada (PR #142). E5.2 (cambios de datos protegidos) está fusionada (PR #143). E6 tiene sus decisiones (45 a 56): E6.1 (debido proceso) está fusionada (PR #144). E6.2 (memorando e impugnación) está fusionada (PR #145). E7 tiene sus decisiones (57 a 63): E7.1 (riesgos y EPP por cargo) está fusionada (PR #146). E7.2 (soporte de la inducción y resumen de SST) está fusionada (PR #148). Bloque cerrado el 11/12/2026. Puntos para quien continúe:

1. El cargo principal vigente vive en `hr_position_assignments` y se copia en `hr_employees.position_id` y en `iam_users.position_id` (`position_managed = true`). Cambie cargos solo con `position-records.ts` (`createAssignment`, `syncAccountPosition`, `closeAssignmentsOnTermination`).
2. Un contrato `registered` no tiene sobre de firma; su PDF es `hr_contracts.document_id`. Los lectores del contrato aceptan `signed` o `registered`; el enlace con innovación sigue exigiendo el contrato firmado electrónicamente.
3. Las pruebas de integración de E1 están en `test/int/hr/employee-registration.int.test.ts` y `employee-positions.int.test.ts`, con apoyo en `test/int/hr/support/position-fixture.ts`.
4. E2: inactivar y reactivar viven en `iam/application/account-status.ts` y `account-status-records.ts`. Toda reactivación pasa por `restoreAsInvited`: la cuenta vuelve invitada, sin contraseña, sin segundo factor y sin roles. El reingreso desde Talento Humano usa `rehire-account.ts` dentro de `InvitationUseCase.createEmployeeInvitation` y `reactivateEmployeeAccount`. `position_managed = true` significa «tiene ficha activa» y bloquea inactivar desde Usuarios.
5. Las pruebas de E2 están en `test/int/iam/account-status.int.test.ts` y `test/int/hr/employee-rehire.int.test.ts`. Las rutas de usuarios están ahora en `test/support/api-paths-iam.ts`.
6. E3: los ítems de RE-GTH-002 viven en `packages/contracts/src/hr/employee-file.ts` (los oficiales en minúscula; los adicionales son códigos del catálogo `hr_file_extra_items`, en mayúscula). Un ítem sin fila en `hr_file_checklist` es pendiente en versión 1; `ensureFileRow` (`hr/application/employee-file-store.ts`) la crea con la primera escritura. El «no aplica» por cargo u origen solo se aplica a filas sin tocar (`untouched` en `hr/domain/employee-file.ts`).
7. Cada soporte es una fila de `hr_file_supports`; a lo sumo una vigente por ítem (índice parcial). Cambie soportes solo con `addSupport` y `closeCurrentSupport`. El expediente se abre con `openEmployeeFile` al vincular o registrar.
8. Pruebas de E3: `test/int/hr/employee-file.int.test.ts`; rutas del recorrido de auditoría en `test/int/audit/support/hr-file-route-calls.ts`.
9. E3.2: la foto de la ficha está en `hr/application/employee-photo.ts` y usa el puerto `PROFILE_IMAGES` de Identidad, como el logo de la empresa; es aparte de `iam_users.photo_file_id`. Los formularios de Talento Humano adjuntan un soporte con la propiedad `attachment` de `HrForm` y `HrDialogForm` (`features/hr/hr-attachment.tsx`). Pruebas: `test/int/hr/employee-photo.int.test.ts`, `hr-photo-route-calls.ts` y `hr-attachments.test.tsx`.
10. E4.1: el requisito para la firma de la Dirección está en `hr/domain/signature-readiness.ts` (regla pura) y `hr/application/signature-readiness.ts` (`assertReadyToSign`, llamado en `signPendingContract`). Las pruebas que firman como empresa deben completar antes los ítems 1 a 8 con `readyToSign` (`test/int/hr/support/hiring-fixture.ts`). Quién ve y descarga el contrato está en `hr/application/contract-access.ts` (`downloadableContract` con `ownerToo`). El PDF del contrato registrado está en `contract-document.ts`. Pruebas: `hiring.int.test.ts`, `contract-document.int.test.ts`, `hr-contract-route-calls.ts` y `employee-contract.test.tsx` (web).
11. E4.2: las prórrogas y otrosíes usan la firma del contrato laboral con el origen `hr_contract_amendment` (`contract/application/employment-signature-send.ts` y `employment-signatures.ts`, con `EmploymentTarget`). Talento Humano: `hr/application/amendment-preparation.ts` (reglas y envío), `contract-amendments.ts` (rutas), `amendment-records.ts` (quién ve qué) y `amendment-work.ts` con `amendment-effects.ts` (worker: firmada, cerrada o aplicada). El cambio de cargo usa `applyPrimaryChange` (`position-changes.ts`). La lista de trabajos programados pasó a `platform/queues/scheduled-jobs.ts`. Pruebas: `contract-amendments.int.test.ts` (con `AmendmentScenario.amendmentWork`), `hr-amendment-route-calls.ts` y `employee-amendments.test.tsx` (web).
12. E5.1: la expedición vive en `hr/application/certificate-issue.ts` (datos en `certificate-data.ts`, lista y PDF en `certificate-views.ts`). El correo al retirado lo envía `certificate-mail-work.ts` (trabajo `hr.certificate-mail`, cada minuto) y el enlace público lo atiende `certificate-public.ts` con `public-certificates.controller.ts`; la huella usa `signatureKeys()` con el prefijo de `certificate-mail.ts`. Las funciones SQL de búsqueda necesitan la política `hr_employment_certificates_worker_lookup`. Pruebas: `certificate-issue.int.test.ts`, `support/certificate-word.ts` (publica el Word de FT-GTH-096) y, en el recorrido de auditoría, `hr-certificate-fixture.ts`.
13. E5.2: la solicitud y la decisión viven en `hr/application/employee-changes.ts`; el valor (cifrado con el contexto `hr.employee.change:{empresa}:{id}:value`) en `employee-change-values.ts`, y su aplicación en `employee-change-apply.ts`, que llama a Terceros (`renameEmployeeParty`, `changeEmployeeDocument`, `replaceEmployeeBankAccount`) y a `receiveSupport` (`employee-file-store.ts`). La cuenta nueva se registra con `addBankAccount` (`party/application/bank-account-store.ts`), el mismo de la ficha del tercero. La web pide el cambio en `features/hr/employee-change-requests.tsx`; `HrAttachment` acepta `uploadPath` para subir por `/v1/hr/me/file/uploads`. Pruebas: `employee-changes.int.test.ts`, `hr-change-route-calls.ts` y `employee-change-requests.test.tsx` (web).
14. E6.1: la citación y la notificación viven en `hr/application/disciplinary-citation.ts`; la defensa, la diligencia y la decisión en `disciplinary-steps.ts`; las piezas comunes en `disciplinary-step-support.ts`; el catálogo en `disciplinary-faults.ts`; lo del colaborador en `disciplinary-own.ts` (controlador `my-discipline.controller.ts`). Los PDF: la API arma el HTML (`disciplinary-documents.ts`, plantillas `packages/templates/src/disciplinary-documents.ts`) y lo deja en el almacenamiento (`disciplinary-staging.ts`); el worker solo lo convierte (`disciplinary-pdf-work.ts`, trabajo `hr.disciplinary-pdf` cada 20 segundos) y así no necesita la llave de cifrado. `HrForm` acepta `attachments` (varios soportes; con `max`, lista de pruebas) y campos `textarea`, `time` y `checkboxes`. Pruebas: `discipline.int.test.ts`, `discipline-rules.int.test.ts`, `hr-discipline-route-calls.ts` y `discipline.test.tsx` (web).
15. E6.2: las reglas comunes de sanción (pesos, término para impugnar, sanción en firme, tope del art. 112) viven en `disciplinary-sanctions.ts`; la impugnación en `disciplinary-appeals.ts` (colaborador y resolución) y `disciplinary-reviews.ts` (lectura de la Dirección, controlador `discipline-appeals.controller.ts`); los memorandos en `disciplinary-memos.ts` y `disciplinary-memos-own.ts`. Una sanción impugnada y pendiente no cuenta como anterior, y una no impugnada solo cuenta cuando vence su término; en las pruebas, `settleDecision` del fixture corre las fechas del caso hacia atrás. El HTML de la respuesta y del memorando sale de `disciplinary-followup-documents.ts` y de `packages/templates/src/disciplinary-followup.ts`. Solo la Dirección tiene `hr.disciplinary.review` (aprobado por el propietario el 10/12/2026); `decided_by` es nulo en los casos decididos antes de E6.2.
16. E7.1: SST pide los cargos vigentes y la sede con `sstScopeOfEmployee` (índice de Talento Humano) y el nombre de las sedes con `sitesById` (índice del núcleo); nunca lee tablas `hr_`. El alcance de un peligro vive en `sst/application/hazard-scope.ts` (quitar un cargo o una sede marca `deleted_at`); el estado del EPP sale de `sst/domain/ppe-status.ts` (une los cargos con la mayor cantidad y la renovación más frecuente; si el mes no tiene el día, el último del mes) y `sst/application/ppe-status.ts`. Los peligros anteriores al B51 no tienen cargos y no aparecen en Mi espacio hasta que SST los complete. En las pruebas, `hazardBody` pide un cargo (`positionOf` del fixture de SST).
17. E7.2: la regla del soporte está en `hr/application/onboarding-support.ts` (`assertTaskSupport`; obligatoriedad con `onboardingSupportRequired` de los contratos), usada por `employee-checklists.ts` (Talento Humano) y `my-tasks.ts` (responsable). Las pruebas que completan la inducción institucional o la de SST deben adjuntar un archivo propio disponible (`availableFile` de `test/int/hr/support/people-fixture.ts`). En la web, «Mis tareas» sube por `/v1/hr/me/file/uploads`, así que el responsable necesita ficha. El resumen de SST vive en `sst/application/employee-summary.ts` (POST, porque con `sst.medical.read` audita la consulta); lee la inducción con `sstInductionOfEmployee` y los peligros con `risksOfEmployee`, que también usa Mi espacio. En el recorrido de auditoría, el resumen se llama con el rol SST y un examen registrado, para que deje evento. Pruebas: `onboarding-support.int.test.ts`, `employee-summary.int.test.ts` y, en la web, `onboarding-support.test.tsx` y `employee-sst-summary.test.tsx`.

**B50, 05/12/2026 (Claude Code).** Fusionado en `main` con el PR #130 (`6c4dfa5f`), CI en verde; falta la revisión externa. Decisiones en `docs/bloques/B50-cierre.md`; ADR-030. Puntos para quien continúe:

1. Toda escritura en `sig_events` pasa por `appendSignatureEvent` (`contract/application/signature-records.ts`), que calcula el sello con `signatureKeys()`. La llave se fija al arrancar con `configureSignatureKeys` (API: `contract.module.ts`; worker: `worker.module.ts`). Un proceso que escriba en la cadena sin haberla fijado se detiene con error.
2. Las huellas del enlace, el código y la confirmación se calculan solo con `contract/application/signature-secrets.ts`. No vuelva a usar SHA-256 simple para ellas.
3. La base rechaza un evento nuevo sin `mac` (regla `NOT VALID`). Para simular en pruebas eventos anteriores al bloque use `makeLegacy` de `test/int/contract/support/signature-key-steps.ts`.
4. `sig_chain_seals` y `sig_key_checkpoints` solo admiten inserción; tienen su política `_purge` (B48) y la función `sig_tenants_to_seal` filtra con `core_tenant_runs_jobs`. Todo cambio del final de la cadena (`event_count`, `last_event_hash`) debe renovar `head_mac` (`chainHeadSeal()` en `signature-records.ts`).
   4a. El comando de sellado recorre todas las empresas de la base: en pruebas de integración solo lo llama `signature-key.int.test.ts`; los demás archivos usan `sealDirectly` de `test/int/contract/support/signature-key-steps.ts`, porque la base de pruebas es compartida.
5. Las pruebas usan la llave ficticia de `test/support/test-env.ts`; las que cambian de llave la devuelven en `afterEach`.
6. En este equipo, correr muchos archivos de integración a la vez agota el tiempo de espera de las transacciones: repita los que fallen con `--no-file-parallelism` o solos.

**Mantenimiento, 05/12/2026 (Claude Code).** Para quien continúe:

1. El plan de limpieza tiene lotes L0 a L5. L0 (acceso a archivos) y L1 (respaldos) están hechos; L2 es el PR #126; L3 es este cambio. Quedan L4 (carpetas viejas) y L5 (variables y exportaciones sin uso), cada uno con aprobación propia.
2. **El repositorio estaba público;** el propietario decidió el 05/12/2026 que sea privado. Confirme la visibilidad con `gh repo view --json visibility`. Mientras sea público, no escriba en commits, PR ni documentos detalles de fallas sin corregir, datos de usuarios ni rutas del equipo del propietario. No registre un runner propio ni active `CI_RUNNER` sin una decisión nueva del propietario.
3. La ADR-025 y sus referencias entraron con el PR del lote L3. Su supuesto de repositorio privado vuelve a cumplirse cuando el propietario cambie la visibilidad. La guía que cita, `docs/runbooks/runner-propio-wsl2.md`, no existe en ninguna rama: falta escribirla antes de volver a usar el runner.
4. La carpeta principal está en la rama `feat/b49-e4-organigrama`, 30 commits por detrás de `main`. Tiene cambios sin guardar del propietario: no la cambie de rama ni descarte nada. Trabaje en copias aisladas desde `origin/main`.
5. `SIGNATURE_HMAC_KEY` está en `.env.example` y en el anexo F, pero el código aún no la lee. No la retire: el propietario decidió el 05/12/2026 implementar su uso en los enlaces de firma y la cadena de evidencia, en un bloque propio.
6. Sus notas locales viejas de `docs/ESTADO-PROYECTO.md` y `docs/ENTREGA-AGENTES.md` quedaron fuera de este cambio porque reemplazaban texto más reciente de `main`.

---

Este documento es el registro operativo para pasar el trabajo entre Claude Code, Codex CLI y OpenCode. Los agentes se utilizan **uno a la vez** sobre el mismo repositorio local.

## 1. Instrucciones para el agente que recibe

Antes de actuar:

1. Lea `AGENTS.md` y `CLAUDE.md` (cuando trabaje con Claude Code).
2. Lea `docs/ESTADO-PROYECTO.md`.
3. Ejecute `git status --short --branch` y revise los cambios locales sin sobrescribirlos.
4. Lea el bloque activo confirmado por el propietario, su cierre, el Manual Maestro aplicable y las ADR pertinentes.
5. No continúe una tarea si no está claro qué agente la dejó, qué quedó sin terminar o qué autorizó el propietario. Pregunte antes de modificar.

## 2. Condiciones de traspaso

El agente que entrega debe registrar:

- Agente que entrega y agente sugerido para recibir.
- Fecha y bloque/tarea.
- Objetivo aprobado por el propietario.
- Trabajo completado y trabajo no completado.
- Archivos creados/modificados/eliminados.
- Cambios preexistentes del propietario que permanecen sin commit.
- Comandos de prueba/verificación ejecutados y resultados reales.
- Errores, riesgos, decisiones pendientes y siguiente paso seguro.
- Estado de Git (rama y resumen), sin incluir secretos.

No declare completada una tarea si quedan verificaciones obligatorias pendientes.

## 3. Hallazgo pendiente de revisión

Se observó una discrepancia entre el alcance del runner descrito en ADR-025 y el workflow/runbook: el workflow y `integracion-continua.md` describen tareas 1 a 5 en runner propio bajo condiciones restringidas; ADR-025 menciona tareas 0 a 9 y «Verificaciones». No cambiar estos documentos ni el workflow sin revisión y aprobación.

## 4. Plantilla para el siguiente traspaso

Copie esta sección al final del documento para cada entrega nueva:

### Entrega — [AAAA-MM-DD]

- **Agente que entrega:**
- **Agente que recibe:**
- **Bloque/tarea:**
- **Autorización del propietario:**
- **Objetivo:**
- **Completado:**
- **Pendiente:**
- **Archivos modificados:**
- **Cambios preexistentes preservados:**
- **Verificaciones ejecutadas y resultado:**
- **Riesgos / decisiones por resolver:**
- **Rama y estado de Git:**
- **Siguiente paso seguro:**

---
