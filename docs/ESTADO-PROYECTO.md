# Estado del proyecto ARZA ONE

**B54, etapa 3 de 6: PDF con la estructura documental, 01/01/2027 (Claude Code).** Todos los PDF que arma la plataforma llevan el encabezado, el pie, la letra y los márgenes de los Word oficiales: logo, tipo, título, proceso, código, fechas, versión y página arriba; «Elabora, Revisa y Aprueba» abajo. Los datos salen del Listado Maestro de la empresa; si el código no está en el listado, quedan con una raya. Los PDF ya generados o en firma no cambian. Sin migraciones, rutas, permisos ni dependencias. Rama `feat/b54-3-pdf-uniformes`, sale de la etapa 2, sin fusionar ni desplegar.

**B54, etapa 2 de 6: ver documentos en una pestaña nueva, 01/01/2027 (Claude Code).** «Ver» y «Abrir» muestran PDF e imágenes, y Word y Excel como copia en PDF; «Descargar» guarda el original. Aplica a los módulos, al portal y a las páginas públicas del cliente. Ruta nueva `GET /v1/files/views/{llave}` con la acción de auditoría `doc.file.view` (ADR-031). La API ahora necesita `GOTENBERG_URL`, ya puesta en los archivos de despliegue. Sin migraciones, permisos ni dependencias. Rama `feat/b54-2-ver-documentos`, sale de la etapa 1, sin fusionar ni desplegar: **falta la revisión externa de seguridad**.

**B54, etapa 1 de 6: listados solo con consulta, 01/01/2027 (Claude Code).** Diez listados (Terceros, Contratos, Contratos laborales, Prospectos, Cotizaciones, Proyectos, Usuarios, Auditoría, Listado Maestro y Base de conocimiento) abren sin registros y solo los piden al buscar. Solo pantallas y sus pruebas; sin cambios en API, permisos, datos ni dependencias. Rama `feat/b54-1-listados-con-consulta`, sin fusionar ni desplegar. Plan en `docs/bloques/B54.md`.

**Portada de Talento y SST sin listado, 01/01/2027 (Claude Code).** Por pedido del propietario, la portada ya no lista a los colaboradores ni las vinculaciones pendientes: quedan el buscador y «Agregar colaborador». Quien no puede ver fichas ajenas sigue viendo la suya. Solo cambia la pantalla y su prueba; sin cambios en API, permisos, datos ni dependencias. Rama `fix/hr-home-search-only`, en borrador, sin fusionar ni desplegar.

**Texto de los afiches de la vitrina, 01/01/2027 (Claude Code).** En portátiles de pantalla baja, el título de un afiche se metía debajo del encabezado y los botones quedaban sobre los controles. Ahora el tamaño del título mira también el alto de la pantalla y el afiche cabe completo en computador. Solo estilos de la portada pública y su prueba; sin cambios en API, datos ni dependencias. Solicitud 217, fusionada en `main` el 01/01/2027 (`50652fc5`), sin desplegar. Producción no se tocó. Detalle en `docs/bloques/mantenimiento-2027-01-01-texto-afiches-vitrina.md`.

**Mensajes de los formularios en español, 01/01/2027 (Claude Code).** Cuando un dato no tenía mensaje propio, la web mostraba el del validador en inglés («Too small», «Invalid input»). Ahora toda la web usa frases claras en español, definidas en un solo archivo. No cambió qué datos se aceptan. Sin cambios en API, datos ni dependencias. Solicitud 215, fusionada en `main` el 01/01/2027 (`0e266ecf`), sin desplegar. Producción no se tocó.

**Cambio de año, 01/01/2027 (Claude Code).** Entre las 7 p. m. y la medianoche del 31 de diciembre, el pie del sitio público mostraba un año en el servidor y otro en el navegador, y fallaban sus pruebas. Ahora usa el año de Colombia. También se corrigió una prueba de conocimiento del tercero que calculaba el año en UTC; la plataforma lo hacía bien. Sin cambios en API, datos ni dependencias. Solicitud 214, fusionada en `main` el 01/01/2027 (`ef9258d3`), sin desplegar. Producción no se tocó.

**B53, paso 8 de 8: cuestionario e informe de las capacitaciones internas, pantallas y cierre del bloque, 01/01/2027 (Claude Code).** Editor de preguntas, reglas, pantalla para responder con guardado automático, resultado, intentos por persona e informe con Excel y PDF. **Los accesos ya se ven** en Mi perfil, Mi equipo, Mi espacio y Talento Humano. Sin migraciones, rutas, permisos ni dependencias nuevas; dos campos nuevos en respuestas que ya existían (`seconds_left` y `format.version`). Rama `feat/b53-cuestionario-web`, que sale de la del paso 7; fusionada en `main` el 01/01/2027. Producción no se tocó. Los ocho pasos se fusionaron en orden (solicitudes 204 a 210 y 212, `c71631e4`), sin desplegar. El bloque espera la revisión externa de seguridad y las decisiones del cierre. **Pendiente de gestión documental:** crear en el SGC el formato «Informe de capacitación», con su código. Cierre en `docs/bloques/B53-cierre.md`.

**B53, paso 7 de 8: cuestionario e informe de las capacitaciones internas, API, 01/01/2027 (Claude Code).** Seis clases de pregunta, intentos que califica el servidor, límite de tiempo, copia para corregir una publicada e informe con Excel y PDF, provisional mientras está abierta y definitivo al cerrarla. Sin pantallas: **los accesos siguen ocultos hasta el paso 8**. Migración `hr_training_work`, que solo agrega dos políticas de lectura y una función para el worker; sin permisos ni dependencias nuevas. Rama `feat/b53-cuestionario-api`, que sale de la del paso 6; fusionada en `main` el 01/01/2027. Producción no se tocó. **Pendiente de gestión documental:** crear en el SGC el formato «Informe de capacitación» con su código y versión; mientras tanto el informe dice «Por asignar».

**B53, paso 6 de 8: pantallas y avisos de las capacitaciones internas, 31/12/2026 (Claude Code).** Pantallas para quien carga, para quien recibe y para Talento Humano, recordatorio una vez al día y dos avisos que se pueden apagar. **Los accesos siguen ocultos hasta el paso 8** y nadie puede publicar hasta que lleguen las preguntas (paso 7). Migración `ntf_training_notices`, que solo agrega dos tipos de aviso; una ruta nueva (`remind`); sin permisos ni dependencias nuevas. Rama `feat/b53-capacitaciones-web`, que sale de la del paso 5; fusionada en `main` el 01/01/2027. Producción no se tocó. Direcciones para revisarlas en `docs/bloques/B53.md`, paso 6.

**B53, paso 5 de 8: datos y API de las capacitaciones internas, 31/12/2026 (Claude Code).** Un jefe carga capacitaciones para su línea según el organigrama; Calidad, SST, Talento Humano y Dirección, para toda la compañía. Sin pantallas todavía, y nadie puede publicar hasta que lleguen las preguntas (paso 7). Migración `hr_internal_trainings`, que solo agrega; permiso nuevo `hr.training.company`. Rama `feat/b53-capacitaciones-api`, que sale de la del paso 4; fusionada en `main` el 01/01/2027. Producción no se tocó. **Por decidir:** si Compras se separa de Finanzas y a quién reporta el Asistente Administrativo y Contable (detalle en `docs/bloques/B53.md`, paso 5). **Por cargar:** los cargos de Finanzas de DC-SGC-001 en ARZA TECH.

**B53, paso 4 de 8: pantallas de bienestar y formación, 31/12/2026 (Claude Code).** El colaborador tiene en Mi perfil la cartelera, los cursos y «Lo mío»; Talento Humano, en Talento y SST, la cartelera, los cursos, las inscripciones y las entidades. Se suma el aviso de novedad de curso (migración `ntf_course_update`, que solo agrega un tipo de aviso). Sin rutas, permisos ni dependencias nuevas. Rama `feat/b53-bienestar-web`, que sale de la del paso 3; fusionada en `main` el 01/01/2027. Producción no se tocó.

**B53, paso 3 de 8: datos y API de bienestar y formación, 31/12/2026 (Claude Code).** Cartelera con vigencia, actividades con cupos sobre la formación que ya existía, entidades aliadas con convenio, cursos, inscripciones y certificados. Sin pantallas: llegan en el paso 4. Cuatro tablas y cinco columnas en `hr_trainings` (migración `hr_wellbeing_and_courses`), un permiso nuevo (`hr.wellbeing.manage`, solo Talento humano) y 27 rutas. Las rutas existentes no cambian y no hay dependencias nuevas. Rama `feat/b53-bienestar-api`, que sale de la del paso 2; fusionada en `main` el 01/01/2027. Producción no se tocó.

**B53, paso 2 de 8: pantallas, reporte y evidencia de las pausas activas, 31/12/2026 (Claude Code).** «Para usted» en Mi perfil, pausa guiada con reloj, «Ya la hice», «Pedir otra rutina» y registro propio. En Seguridad y salud, Control, Material, Programa y Ajustes pedidos, más el cumplimiento del mes en la portada. Excel RE-SST-002, evidencia en el plan anual, recordatorio y aviso de rutina asignada, que se pueden apagar. Una migración (`sst_break_reminders`), sin permisos ni dependencias nuevas. Rama `feat/b53-pausas-activas-web`, que sale de la del paso 1; fusionada en `main` el 01/01/2027. Producción no se tocó. Falta que Calidad confirme el alcance de RE-SST-002.

**B53, paso 1 de 8: pausas activas, 31/12/2026 (Claude Code).** Contratos, cuatro tablas, el permiso `sst.break.manage` (solo SST) y la API. Sin pantallas: llegan en el paso 2. Sin dependencias nuevas; las rutas existentes no cambian. Rama `feat/b53-pausas-activas-api`, fusionada en `main` el 01/01/2027. Producción no se tocó. Plan, decisiones y pasos en `docs/bloques/B53.md`.

**Portal de clientes con el diseño de la plataforma, cuatro etapas, 31/12/2026 (Claude Code).** Menú lateral, un color por sección, encabezado de color, barra superior con «Volver» y ruta, y la misma entrada animada de la plataforma. Solo `packages/ui`, `apps/web` y documentación. C2 rehace por dentro el primer ingreso, Inicio, Proyectos y su ficha, Por aprobar, y Contratos y firmas. C3 hace lo mismo con Soporte y sus fichas, Usuarios y Mis datos; Facturas y Documentos ya estaban. Ramas `feat/portal-clientes-c1` (solicitud 199), `-c2` (200), `-c3` (201) y `-c4` (202), fusionadas en orden en `main` el 31/12/2026 (`bf3e6e5e`). Sin desplegar; falta probar en un celular real. C4 agrega la confirmación para desactivar, «Abrir aprobaciones», «Volver al portal» después de firmar y el encabezado azul en cotización, firma, encuesta y certificado. Detalle en `docs/bloques/mantenimiento-2026-12-31-portal-clientes.md`.

**Formularios públicos, 29/12/2026 (Claude Code).** Los campos de PQRSF, derechos del titular y verificación (también en la portada) esperan a que la página esté lista, para que no se pierda lo escrito. Fusionado en `main` (solicitud 194, `4b0f925f`). El 30/12/2026, iniciar sesión y recuperar contraseña recogen lo escrito antes de cargar: rama `fix/access-early-input`, solicitud en borrador. Detalle en `docs/bloques/mantenimiento-2026-12-29-formularios-publicos.md`.

**Botones «Franja», etapa 8 de 8, 29/12/2026 (Claude Code).**

- **Hecho en la etapa 1:** colores por módulo, botón nuevo con sus estados, íconos y movimiento según el verbo.
- **Hecho en la etapa 2:** el color del módulo en toda la plataforma: menú, barra superior, encabezado, ventanas, tablas y pestañas. Piezas nuevas para las fichas.
- **Hecho en la etapa 3:** ficha del colaborador (encabezado, expediente, nueve pestañas, filas que se abren) y todas las listas de Talento y SST. «Quitar» pide confirmación.
- **Hecho en la etapa 4:** Inicio, Mis tareas y flujos, Mi espacio, Mi equipo, Asistente y Mi perfil.
- **Hecho en la etapa 5:** Terceros, Comercial, Contratos, Proyectos y Servicio.
- **Hecho en la etapa 6:** Compras, Activos, Finanzas, Documentos, Formatos, Archivos, adjuntos y comentarios.
- **Hecho en la etapa 7:** Calidad, Innovación, Dirección, Privacidad, Sitio web, Administración, Auditoría, Estado del sistema y comunicados. Las portadas de Privacidad, Sitio web y Administración abren la primera pantalla permitida.
- **Hecho en la etapa 8:** portal del cliente, enlaces de cotización, firma, encuesta y certificado, y los botones de acceso. El portal conservó su encabezado y sus pestañas hasta el 31/12/2026 (ver arriba).
- **Alcance:** `packages/ui`, `apps/web` y documentación. Sin cambios en API, contratos, permisos, migraciones ni dependencias. La vitrina no cambia.
- **Estado:** ramas `feat/botones-franja-e1` (solicitud 186), `-e2` (187), `-e3` (188), `-e4` (189), `-e5` (190), `-e6` (191), `-e7` (192) y `-e8`, fusionadas en orden en `main` el 29/12/2026 (`d98c0d96`). Producción no se tocó.
- **Siguiente:** probar el toque en un celular real. La copia de Cloudflare no cabe en el plan gratuito (3.901 de 3.072 KiB); `main` ya no cabía (3.843).

Detalle, plan y pruebas en `docs/bloques/mantenimiento-2026-12-29-botones-franja.md`.

**Vitrina «Retícula viva», 28/12/2026 (Claude Code).**

- **Hecho:** rediseño completo del sitio público: afiches, cinta de anuncios, reglas de cada país, cotización en tres pasos, verificación en la portada, página de contacto y chat de YU.
- **Alcance:** web y contratos. La API solo cambia de dónde toma el cálculo de días hábiles. Sin migraciones, permisos ni dependencias nuevas.
- **Fotos:** autor, página y licencia de las ocho, comprobados el 29/12/2026 en `docs/vitrina/fotos-fuentes.md`.
- **Estado:** fusionada en `main` el 29/12/2026 (solicitud 184), con las verificaciones de la solicitud en verde. Producción no se tocó.

Detalle, pruebas y pendientes en `docs/bloques/mantenimiento-2026-12-28-vitrina-reticula-viva.md`.

**Administración (etapa 7 de 7 de los ajustes de 12/2026), 27/12/2026 (Claude Code).**

- **Hecho:** botón para cerrar todas las sesiones de la empresa, listas de entidades con NIT, código y régimen, buscador en las listas largas y manual de funciones en cada cargo.
- **Alcance:** web, API y contratos. Sin migraciones, permisos ni dependencias nuevas.
- **Etapas 1 a 6:** fusionadas en `main` el 27/12/2026 (solicitud 176), con todas las verificaciones en verde.
- **Estado:** etapa 7 en su propia solicitud de revisión. Producción no se tocó.

Detalle, pruebas y pendientes en `docs/bloques/B52-etapa7-cierre.md`.

**Reportes en Excel (etapa 6 de 7 de los ajustes de 12/2026), 26/12/2026 (Claude Code).**

- **Hecho:** 23 reportes en Excel con el formato de la empresa, desde una sola ventana con filtros e historial de descargas. El CSV queda solo para nómina y contabilidad.
- **Alcance:** web, API, contratos, plantillas, una migración y un permiso nuevo, `hr.staff_report.export`, para Dirección y Talento humano. Sin dependencias nuevas.
- **Límites:** no hay balance general ni cartera por edades. A 12 reportes les falta el código de Calidad.
- **Siguiente:** etapa 7, Administración.
- **Estado:** cambios locales sin commit. Producción no se tocó.

Detalle, pruebas y pendientes en `docs/bloques/B52-etapa6-cierre.md`.

**Parámetros tributarios y laborales (etapa 5 de 7 de los ajustes de 12/2026), 26/12/2026 (Claude Code).**

- **Hecho:** impuestos, retenciones, salarios, recargos y aportes por grupos, con norma e historial; una persona carga y otra autoriza; recordatorio de los valores del año nuevo.
- **Alcance:** web, API, worker, contratos, una migración y un permiso nuevo, `finance.tax_parameter.approve`, para el Contador y el Administrativo y financiero. Sin dependencias nuevas.
- **Para usarla:** el Contador revisa y autoriza los valores cargados. Los marcados «Por confirmar» esperan la norma.
- **Siguiente:** etapa 6, reportes en Excel.
- **Estado:** cambios locales sin commit. Producción no se tocó.

Detalle, pruebas y pendientes en `docs/bloques/B52-etapa5-cierre.md`.

**Contratos y otrosíes con formato oficial (etapa 4 de 7 de los ajustes de 12/2026), 23/12/2026 (Claude Code).**

- **Hecho:** 13 de los 14 documentos aprobados se llenan y salen en PDF para firma en línea; contratos laborales con inicio en la fecha de ingreso; otrosíes oficiales; aprendices menores con autorización del Inspector de Trabajo; lista de contratos laborales.
- **Alcance:** web, API, contratos, plantillas, una migración y un permiso nuevo, `hr.contract.read`, para Dirección y Talento Humano. Sin dependencias nuevas.
- **Para usarla:** Calidad publica los Word con campos y el responsable técnico carga las cláusulas.
- **Antes de usarla con personas reales:** revisión del abogado y revisión externa de seguridad.
- **Pendiente:** el comodato CT-ADM-001 no quedó conectado.
- **Estado:** cambios locales sin commit. Producción no se tocó.

Detalle, pruebas y pendientes en `docs/bloques/B52-etapa4-cierre.md`.

**Bloque B52, ficha del colaborador (etapa 3 de 7 de los ajustes de 12/2026), 22/12/2026 (Claude Code).**

- **Hecho:** búsqueda sin lista abierta; ficha con encabezado y nueve pestañas; datos personales, estudios, experiencia, referencias, antecedentes y seguridad social; soportes con vencimiento; bloqueo de la vinculación sin ARL; registro de consultas.
- **Alcance:** web, API, contratos, una migración y un permiso nuevo, `hr.employee.list`, solo para la Dirección. Sin dependencias nuevas.
- **Antes de usarla con personas reales:** revisión externa de seguridad, porque guarda datos personales y sensibles.
- **Estado:** cambios locales sin commit. Producción no se tocó.

Detalle, fuentes, pruebas y pendientes en `docs/bloques/B52-cierre.md`.

**Ajustes de 12/2026, etapa 2 de 7: formularios, listas y banco de ubicaciones, 22/12/2026 (Claude Code).**

- **Hecho:** asterisco y ayuda en los formularios; listas con buscador; «Otro, ¿cuál?» obligatorio; municipio, localidad, barrio y vereda en Terceros; listas oficiales de bancos y seguridad social con fuente y corte.
- **Alcance:** web, API, contratos y una migración que solo agrega columnas. Sin dependencias ni permisos nuevos.
- **Siguiente:** etapa 3, ficha del colaborador (B52).
- **Estado:** cambios locales sin commit. Producción no se tocó.

Detalle, fuentes y pruebas en `docs/bloques/mantenimiento-2026-12-22-formularios-y-listas.md`.

**Ajustes de 12/2026, etapa 1 de 7: menús y arreglos visibles, 22/12/2026 (Claude Code).** Plan aprobado por el propietario el mismo día.

- **Hecho:** submódulos solo en el menú lateral, también en tableta; botones y gráficas de Dirección; borde azul de Compras solo con cursor o teclado; barra con porcentaje al subir archivos; filtros de Auditoría en una línea.
- **Alcance:** solo web. Sin cambios de API, contratos, base de datos, permisos ni dependencias.
- **Estado:** cambios locales sin commit. Producción no se tocó.

Detalle y pruebas en `docs/bloques/mantenimiento-2026-12-22-menus-y-arreglos-visibles.md`.

**Auditoría general, limpieza y lista de pendientes, 22/12/2026 (Claude Code).** Pedido del propietario.

- **Informe:** `docs/diagnosticos/05-auditoria-general-y-pendientes-2026-12-22.md`, solo en el equipo del propietario. Trae todos los pendientes con responsable y prioridad.
- **Código retirado:** la pantalla «módulo en construcción» (`features/modules`), el campo `block` y el grupo «Bloques posteriores» del menú. Ya no queda ningún módulo sin construir. `/app/[modulo]` se conserva solo para responder «no encontrada».
- **Equipo local:** respaldos viejos a la Papelera, dos copias de trabajo y siete ramas ya unidas a `main`, y caché de compilación.
- **Hallazgos nuevos:** ningún módulo atiende `party.merged` al fusionar terceros; 389 de 502 acciones de auditoría se muestran con su nombre técnico.
- **Estado:** rama `chore/remove-module-placeholder`, desde `main` con la vitrina (PR #174) ya unida. Producción no se tocó.

**Vitrina con material propio, YU y página «Nosotros», 21/12/2026 (Claude Code).** Rediseño aprobado por el propietario, con ilustraciones propias en lugar de fotos de banco.

- **La vitrina:** portada ilustrada con YU, banda animada de accesos, video hablado de 1 min 11 s con subtítulos en español e inglés, piezas publicitarias, ilustraciones por servicio y trámite, y movimiento 3D. No menciona SST.
- **El chat:** se llama YU y se mueve a cualquier parte de la pantalla. El asistente interno comparte ese comportamiento.
- **«Nosotros»:** botón en el menú y el pie, y página `/nosotros` con los textos del MN-SGC-001.
- **Sin cambios** en la API, la base de datos ni los permisos. Sin dependencias nuevas.
- **Estado:** unida a `main` con el PR #174. Producción y la copia de Cloudflare no se tocaron.

Pruebas, datos de ejemplo locales y pendientes en `docs/bloques/mantenimiento-2026-12-21-vitrina-material-real.md`.

**Gotenberg con 110 s por conversión, 21/12/2026 (Claude Code).** Plan aprobado por el propietario.

- **El problema:** Gotenberg cortaba toda conversión a los 30 s, su límite de fábrica. DC-SGC-001 (Word de 26 páginas) tarda unos 66 s y no se podía publicar.
- **El ajuste:** `infra/compose/local.yml`, `staging.yml` y `production.yml` arrancan Gotenberg con `--api-timeout=110s`, por debajo de los 120 s que espera el worker. Sin cambios de código ni de secretos.
- **Verificado:**
  - `docker compose config` de los tres archivos;
  - el Gotenberg local, sano, con la opción nueva;
  - las pruebas de los scripts de infraestructura de la pila local, `release` y `deploy` (54).
- **Pendiente:** producción lo toma en el próximo despliegue.

Rama `fix/gotenberg-api-timeout`.

**Integración continua estable para Renovate (issue #170), 21/12/2026 (Claude Code).** Pedido del propietario: que la propuesta semanal de dependencias no falle sin cambiar el código. Había tres causas, ninguna del código de la plataforma: jsdom 31.3 movió un archivo interno que Vitest 5.1 lee para los Blob (vitest-dev/vitest#12288) y dos pruebas de la web fallaban; ESLint de todo el repositorio en un proceso llegaba a 8,2 GB y la máquina de 2 núcleos de GitHub tiene unos 7; la integración tardó de 27 a más de 40 minutos según la máquina y GitHub la cortaba a los 40. Cambios: las actualizaciones de Renovate del 21/12/2026 con jsdom en 31.2.0; Renovate propone Vitest y jsdom aparte y no sube jsdom a 31.3 hasta que Vitest lo corrija; `pnpm lint` revisa por partes (`infra/scripts/ci/lint.ts`, máximo 5,2 GB, mismo resultado; en GitHub bajó de 7-11 a 3 minutos); límite de la integración en 60 minutos (en el PR #171 tardó 34). Verificado en este equipo: Prettier, ESLint completo, tipado, límites, knip, Vitest de la web (1.231), de componentes (60) e infra (216). En la CI del PR #171 pasaron las 11 verificaciones. Detalle en «Tiempo y minutos» de `docs/runbooks/integracion-continua.md`. Rama `fix/ci-renovate-estable`.

**Gestión documental cargada en el entorno local y plantillas de Word publicadas (pendientes de Calidad de B49), 21/12/2026 (Claude Code).** Autorizado por el propietario, sin cambios de código y con datos ficticios. Solo afecta el entorno local, empresa «Demo Uno»; producción no se tocó.

- Las 10 filas del listado maestro RE-SGC-001 quedaron resueltas en la carpeta oficial.
- Se importaron 295 documentos vigentes (informe «SIN DIFERENCIAS»). Quedaron fuera los 21 que tienen datos personales.
- Se publicaron y enlazaron las plantillas de Word FT-GTH-096, FT-SGC-006 y FT-SGC-001-W. Esta última lleva código propio porque FT-SGC-001 ya lo usa la plantilla HTML.
- Se probaron un acta, un certificado laboral y una SAD con su registro, y los tres PDF salieron bien.
- El kit para repetir la carga en producción quedó en la carpeta oficial, en `Kit de carga ARZA ONE\`.

Detalle en `docs/bloques/B49-cierre.md` («Avance del 20 y 21/12/2026»). Rama `docs/b49-quality-load-demo`, solo documentación.

**Reglamento interno de trabajo en «Mi perfil» (ajuste corto), 20/12/2026 (Claude Code).** Plan aprobado por el propietario, con tres decisiones: cada colaborador confirma «Leí el reglamento» en cada versión nueva (se usa la constancia de lectura de la gestión documental); lo escogen Talento Humano y la Dirección; se registra como ajuste corto. Todo colaborador interno ve en «Mi perfil» el código, la versión y la fecha de vigencia del reglamento, abre su PDF (copia de consulta, con verificación de huella y auditoría) y confirma la lectura. Cuando se publica una versión nueva, el perfil la muestra sola y vuelve a pedir la confirmación. Talento Humano o la Dirección escogen el documento por su código desde la misma tarjeta. Solo ese documento se lee sin la visibilidad por proceso, y nunca si es restringido. El portal de clientes no lo ve. Permisos nuevos: `hr.work_rules.read` (todo rol interno) y `hr.work_rules.manage` (Dirección y Talento Humano). Migración `20261222000000_hr_work_rules_setting` (una fila por empresa). Rama `feat/work-rules-in-profile`. Para que funcione en producción falta publicar el RIT-001 en la gestión documental y escogerlo.

**Versión del aviso mostrado en PQRSF y solicitudes sobre datos (checklist B11), 20/12/2026 (Claude Code).** Plan aprobado por el propietario, con cuatro decisiones: usar el «Aviso de privacidad» existente, recibir la solicitud aunque no haya aviso publicado, conservar la casilla actual y no corregir registros anteriores. Hallazgo: las columnas `privacy_notice_id` ya existían, pero guardaban textos que la persona no veía (la autorización de contactos en las PQRSF y la política en las solicitudes), con la versión vigente al enviar y sin mostrarla en ninguna ficha. Ahora los cuatro formularios (PQRSF y derechos, en el sitio y en el portal) muestran el aviso vigente y envían su versión; la API la guarda solo si sigue vigente (si no, 409 y la persona lee la nueva sin perder lo escrito); las fichas internas dicen qué versión se mostró; la auditoría dice `shown`, `not_published` o `not_reported`. Sin migración. Rama `fix/privacy-notice-shown`.

**Textos legales al repositorio y cambios técnicos unidos, 20/12/2026 (Claude Code).** Autorizado por el propietario. Los borradores de `docs/legal/borradores/` y la revisión `docs/revisiones/politicas-datos-revision-legal.md` entran al repositorio privado en la rama `docs/legal-drafts`, solo documentación. Siguen siendo **borradores**: no están cargados ni publicados en la plataforma y faltan los datos de la empresa, la aprobación de la Dirección y la revisión de un abogado colombiano. Ya están en `main`, con la CI en verde, la casilla comercial separada (checklist B1, YulianArbo/arza-one#163) y el borrado automático de sesiones, intentos de ingreso y registro de usos de IA (checklist B10, YulianArbo/arza-one#164). La bitácora de auditoría no se borra sola: su disposición la aprueba la Dirección y necesita una ADR antes de 2036.

**Ventanas, confirmaciones y menús que se cortaban, 20/12/2026 (Claude Code).** Plan aprobado por el propietario, con las ventanas anchas incluidas. Los formularios más altos que la pantalla quedaban cortados y sin desplazamiento en todos los módulos. Se corrigió en los componentes comunes de `packages/ui` (`dialog.tsx`, `alert-dialog.tsx`, `dropdown-menu.tsx`): no superan el alto de la pantalla, se desplazan por dentro y el botón de cerrar de las ventanas queda siempre visible. Cinco ventanas (tablero de Dirección, dos del normograma, vista previa de archivos y de formatos) ahora sí abren anchas. Solo web, sin cambios de API, contratos, base de datos ni dependencias. Verificado en este equipo: Playwright completo (471), Vitest de la web (1.222) y de componentes (60), tipado, límites, y ESLint y Prettier de los archivos cambiados. No se corrió `pnpm check` completo: `test:int` necesita Docker y el equipo no tiene memoria libre; `pnpm unused` falla en este equipo por carpetas de herramientas sin seguimiento (`.claude/`, `.agents/`). Rama `fix/ui-dialog-scroll`.

**Decisiones del propietario sobre los borradores legales, 13/12/2026 (Claude Code).** El repositorio de GitHub quedó **privado** (verificado con `gh repo view`). ARZA TECH S.A.S. **aún no está constituida**: los textos no se publican ni se firma nada a su nombre antes de inscribirla (Ley 1258, art. 7). Decisiones: Oficial de Protección de Datos = Director General; sin sede (se retiró la videovigilancia); edad mínima 18 años; RNBD no obligado hoy, revisión anual. A pedido del propietario, Claude propuso proveedores (Oracle región Bogotá para nube y correo, otra región de Oracle para monitoreo, Anthropic en EE. UU. con la IA apagada hasta contratar), plazos de conservación para RE-SGC-005 v01 e hizo la revisión jurídica (IA, sin abogado, con el riesgo asumido por el propietario) en `docs/revisiones/politicas-datos-revision-legal.md`. Guía de pasos en `docs/legal/borradores/pasos-antes-y-despues-de-constituir.md`. Hallazgos en el código a esa fecha: la bitácora, las sesiones y el registro de IA no tenían borrado automático (checklist B10, ver la entrada del 20/12/2026); candidatos 12 meses en el código y 6 en la TRR (B12). Sin cambios de código ni commit.

**Borradores de políticas y textos legales, 13/12/2026 (Claude Code).** Plan aprobado por el propietario («Sí, apruebo»). Solo documentación, sin cambios de código, sin commit ni despliegue. Nueva skill de invocación manual `.claude/skills/politicas-arza-one/SKILL.md`. Borradores en `docs/legal/borradores/` (índice en su `README.md`): política de tratamiento (PL-DG-002 v01 propuesta), aviso, autorizaciones por formulario, cookies con el inventario real, términos del sitio y de la plataforma y el portal (públicos); anexo de ARZA ONE a CT-DG-001 y transmisión a proveedores (contractuales); avisos de Talento Humano y SST y reglas internas (internos); `checklist-tecnico.md` y `ajustes-documentales.md`. Hallazgos: todos los textos cargados en la plataforma siguen siendo marcadores «PENDIENTE DE CONCEPTO JURÍDICO»; los formularios del sitio tienen una sola casilla aunque la autorización incluye la finalidad comercial (checklist B1). Fuentes verificadas: Ley 1581 (arts. 10, 12, 17, 25, 26), Decreto 1377 (arts. 13, 15, 25) y umbral del RNBD en sic.gov.co; no verificados: plazo de reporte de incidentes y Circular 002 de 2024. Todo requiere aprobación de la Dirección y revisión de un abogado colombiano. Con el repositorio público, no incorporar `internos/` ni `contractuales/`.

**Terminaciones de la vitrina para buscadores y para compartir, 13/12/2026 (Claude Code).** Aprobado por el propietario tras revisar la guía de los 12 detalles técnicos. Rama `feat/site-seo-basics`. Tarjeta al compartir (Open Graph y X) con imagen de 1200 × 630 generada al compilar con el logotipo oficial, los colores de la marca y Montserrat; etiqueta canónica en cada página de la vitrina; título y descripción propios en la portada, los textos legales y las páginas institucionales; mapa del sitio con PQRSF, derechos del titular, textos legales y páginas publicadas; `robots.txt` nuevo que deja fuera la aplicación, el portal, el acceso y los enlaces personales. Solo web, sin dependencias ni variables nuevas. Pendiente del propietario al publicar: medir la velocidad en pagespeed.web.dev, dar de alta el dominio en Google Search Console, registros SPF, DKIM y DMARC del correo y respaldos en el servidor. El botón «Contacto» en el encabezado queda para su decisión.

**Aviso de inteligencia artificial en el asistente interno, 13/12/2026 (Claude Code).** Aprobado por el propietario tras revisar la guía de los 20 puntos legales (único punto que faltaba en código). El asistente flotante, la pantalla «Asistente» y el panel de las fichas dicen, antes de la primera pregunta, «Responde un sistema de inteligencia artificial y puede equivocarse.», y cada propuesta dice que fue redactada con inteligencia artificial. Solo web (`apps/web/src/features/assistant`), sin cambios de API, contratos ni base de datos. Verificado en este equipo: Vitest del asistente (19, tres nuevas), ESLint, Prettier y tipado de la web. Pendientes del propietario de esa revisión (no son código): NIT, dirección y teléfono de la empresa; textos legales con concepto de abogado y edad mínima en los términos; contratos de transmisión con los proveedores.

**Auditoría integral y limpieza, 13/12/2026 (Claude Code).** Plan aprobado por el propietario. Auditoría de solo lectura de `origin/main` (`0be0d620`) según el playbook de auditoría integral: informe GG-INF-AUD-01 en la carpeta local del propietario `docs/diagnosticos/04-auditoria-integral-2026-12.md` (no se incorpora al repositorio porque es público). Hallazgo crítico: el repositorio de GitHub sigue público. Sin hallazgos nuevos en el código: gitleaks sin secretos en 881 commits, knip sin código sin uso, ningún SQL sin parametrizar; solo avisos de `minimatch` en las herramientas de ESLint. Pendientes del propietario: volver privado el repositorio, cargar NIT y dirección, contratos de transmisión con los proveedores, validación jurídica, RNBD, revisión externa y prueba de intrusión. Limpieza aprobada: se quitaron las copias de trabajo y las ramas ya fusionadas, y este documento y `ENTREGA-AGENTES.md` se redujeron a lo vigente.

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

## Historial anterior al 05/12/2026

Las entradas anteriores (B30 a B49, CI de noviembre, estado de Git del 07/11 y 16/11, registro de sesiones) se retiraron el 13/12/2026 para que este documento sea corto. Siguen en Git: `git show 0be0d620:docs/ESTADO-PROYECTO.md`. El estado de cada bloque está en `docs/bloques/README.md` y lo pendiente de cada uno, en su cierre `docs/bloques/Bnn-cierre.md`.

## Discrepancia documental pendiente

`docs/adr/025-runner-propio-en-wsl2.md` contiene una descripción más amplia: menciona que las tareas 0 a 9 y «Verificaciones» pueden correr en el runner propio. Esa descripción no coincide con la distribución observada en el workflow ni con el runbook.

- No corregir automáticamente la ADR, el runbook ni el workflow.
- Revisar la ADR completa y el historial/decisión de aprobación antes de proponer una corrección.
- El `ci.yml` y el runbook observados coinciden en la distribución de tareas 1 a 5; las demás tareas enumeradas permanecen en GitHub.
