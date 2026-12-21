# Cierre del bloque B49 — Ajustes y retroalimentación

- Módulos: transversal (M00, M01, M03, M12, M17, M20 y el marco de la aplicación) · Fase F9 · Depende de B48.
- Construido entre el 27/11/2026 y el 03/12/2026 en ocho etapas, cada una con su plan aprobado por el propietario.
- Todo está fusionado en `main` (PR #105 a #110 y #118 a #122).
- El registro por etapa está en [B49.md](B49.md). Decisión técnica: [ADR-029](../adr/029-plantillas-maestras-desde-el-original.md), propuesta.
- **Bloque crítico por el chat público (E7).** No hay constancia de la revisión externa del PR #121: es requisito antes de producción.

## Qué se construyó

- **Marco visual (E1; #105, #106).** Menú que se pliega a iconos, tarjetas y botones parejos y pantallas sin desbordes, de 360 a 1.440 px.
- **Número de cuenta (E2; #107).** `U-0001` para el personal interno y `C-0001` para clientes, por empresa. No cambia ni se reutiliza, y aparece en el perfil, la lista de usuarios, el portal y la auditoría.
- **Documentos fieles al original (E3; #108).** Las plantillas de salida pueden nacer de una copia del Word oficial vigente. El original no cambia.
- **Organigrama (E4; #109, #118).** El DC-SGC-001 se ve y se edita como diagrama, con una vista general y una por gerencia.
- **Mi perfil y certificados (E5; #110).** El colaborador actualiza sus datos de contacto, pide cambios de los datos protegidos y solicita certificados laborales.
- **Vitrina (E6; #119).** Sitio de hasta 1.400 px, con Proyectos y Noticias que una persona redacta y otra aprueba.
- **Chats (E7; #120, #121).** Asistente interno en ventana flotante. En el sitio público, preguntas frecuentes y un chat que solo responde con lo publicado.
- **Carga y cierre (E8; #122).** 290 documentos vigentes en la empresa de prueba local, y ajustes de la barra superior y del aviso de cookies.

**Migraciones:** nueve, de `20261201000000_iam_user_account_number` a `20261206000000_site_chat`. La semilla agrega los permisos `web.entry.*`.

### Criterios de aceptación

| Criterio                                                            | Cómo se cumple                                                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Ninguna pantalla con tarjetas o botones desiguales en cinco tamaños | Recorridos de E1 (23 portadas y 127 subpantallas) y, en E8, nueve pantallas públicas e internas                                       |
| El menú se pliega sin perder datos; foco solo con teclado           | `e2e/navigation.spec.ts`                                                                                                              |
| Cada cuenta tiene su número y la auditoría lo muestra               | `account-number.int.test.ts`                                                                                                          |
| El PDF de los casos de referencia coincide con el original          | Aprobado por el propietario el 03/12/2026; las correcciones que aparezcan se harán después                                            |
| La carga termina «SIN DIFERENCIAS» y repetirla no duplica           | 36 documentos en el piloto y 290 en E8                                                                                                |
| El organigrama se ve y se edita con auditoría                       | `org-charts.int.test.ts`                                                                                                              |
| El colaborador actualiza sus datos y solicita certificados          | Pruebas de E5. Para expedirlos falta publicar la plantilla FT-GTH-096                                                                 |
| Proyectos y Noticias con aprobación                                 | `entries.int.test.ts` y recorrido real                                                                                                |
| El chat público no usa contenido interno ni revela PQRSF            | `site-chat.int.test.ts` y recorrido real. **Falta la revisión externa**                                                               |
| `pnpm check` en verde; permiso, aislamiento y auditoría             | Integración continua en verde sobre `main` ([ejecución 47126420916](https://github.com/YulianArbo/arza-one/actions/runs/47126420916)) |
| Documentación y cierre                                              | Este documento, los guiones de aceptación y el manual de usuario                                                                      |

## Carga de documentos (E8)

La carpeta oficial no cambió desde el inventario del 27/11/2026. El listado tiene 321 filas: se cargaron 290 y quedaron por fuera 31.

| Motivo                                   | Filas | Documentos                                                                                                              |
| ---------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------- |
| Traen el número de cédula de una persona | 16    | DC-DG-001, DC-DG-003, RIT-001, OS-COM-001, CT-COM-001 a 003, CT-FIN-001, CT-ADM-001, CT-GTH-001 a 005, AN-GTH-001 y 002 |
| Registros ya diligenciados               | 5     | RE-DG-001, RE-SGC-001, RE-SGC-005, RE-SGC-006, RE-INN-001                                                               |
| Sin archivo en la carpeta                | 3     | DC-DG-002, RE-COM-002, PL-FIN-001                                                                                       |
| Código repetido                          | 4     | DC-SGC-001 (2 filas), RE-SST-001 (2 filas; una vigente y otra obsoleta)                                                 |
| Código sin consecutivo                   | 1     | FT-GTH-XXX                                                                                                              |
| Su proceso no existe en la plataforma    | 2     | MN-APO-001 (macroproceso APO), MN-MIS-001 (macroproceso MIS)                                                            |

Los documentos cargados conservan, como en el piloto, el nombre de quien los elaboró y aprobó en su encabezado.

## Decisiones

Las 17 decisiones del plan (27/11/2026) y las de E6 y E7 están en [B49.md](B49.md). Las del cierre, aprobadas el 03/12/2026 («Sí, apruebo todo»):

1. Se cargan solo documentos en blanco y sin datos personales.
2. Los documentos sin archivo, repetidos o sin consecutivo quedan para Calidad.
3. No se modifican la carpeta oficial ni el Listado Maestro.
4. No se tocan `ESTADO-PROYECTO.md` ni `ENTREGA-AGENTES.md`, porque el propietario tiene cambios suyos sin guardar. Su texto está al final de este cierre.

### Ajustes y decisiones técnicas tomadas durante la construcción

- **Contratos con cédula.** Los contratos en blanco traen la cédula del representante legal, así que no se cargaron.
- **MN-APO-001 y MN-MIS-001.** Sus procesos (APO y MIS) no existen en la plataforma. No se crearon sin decisión de Calidad.
- **Barra superior.** En pantallas medianas, la búsqueda, la marca de la empresa y el nombre de la persona se ven compactos para dar espacio a la ruta.
- **Aviso de cookies.** Tapa el botón del chat hasta que el visitante elige.

## Cómo probarlo en su navegador

Antes de empezar, una sola vez (agrega tablas, columnas y permisos; no borra datos):

```powershell
pnpm db:migrate
```

```powershell
pnpm db:seed:demo
```

```powershell
pnpm dev
```

Luego, en `http://localhost:3000/app`:

1. **Menú.** Elija «Contraer menú»: queda en iconos y lo recuerda al recargar.
2. **Número de cuenta.** Abra Mi perfil: verá su número.
3. **Documentos.** En «Demo Uno», abra Documentos › Listado Maestro: hay 290 vigentes. Abra `PR-SGC-001`.
4. **Organigrama.** En Administración › Procesos y cargos, recorra las pestañas y elija «Editar diagrama».
5. **Certificado.** En Mi perfil, solicite un certificado laboral. Talento Humano lo ve en la ficha del colaborador.
6. **Noticias.** En ARZA TECH, con una cuenta Comercial, redacte una noticia y envíela a revisión. Con una de Dirección, apruébela y publíquela. Se ve en `http://localhost:3000`.
7. **Chat público.** Publique una pregunta frecuente igual que la noticia. Sin iniciar sesión, pulse el botón redondo del sitio y pregúntela.
8. **Asistente.** Solo con un proveedor de IA o en modo de ensayo (`AI_GATEWAY_PROVIDER=rehearsal`) y el uso activo: pulse el botón redondo dentro de la aplicación.

## Cómo se probó

Cada etapa tiene sus pruebas en [B49.md](B49.md). En E8:

- Carga en modo revisión, carga por grupos, conciliación completa y repetición.
- Navegador: 33 de 33 pruebas del menú, la búsqueda, la retención, el asistente y el sitio.
- Sitio público con la API local real: portada, noticias, preguntas frecuentes y chat, primero sin contenido publicado.
- Las cinco migraciones de E5 a E7 se aplicaron sobre la base local anterior, con una copia de respaldo previa.
- Recorrido con la API y la base locales reales, con tres cuentas de prueba creadas por la invitación normal y con segundo factor:
  - Una persona redactó una noticia y una pregunta frecuente y las envió a revisión. No tenía el botón para aprobarlas.
  - Otra las aprobó y las publicó. La noticia se vio en la portada y en su página; el chat público respondió con la pregunta.
  - El chat no encontró el contenido de un documento interno, ni la pregunta antes de publicarla o después de retirarla.
  - El asistente flotante respondió en modo de ensayo con su fuente (PR-SGC-001) y conservó la conversación al abrir el documento.
  - Al terminar se retiraron la noticia y la pregunta, y se apagó el uso del asistente.
- El recorrido encontró un defecto que se corrigió: con la marca de la empresa, la ruta de navegación desaparecía a 1.280 px y en tableta. Se midió de nuevo de 768 a 1.920 px.
- No se repitió en el recorrido la autorización de un proyecto de un cliente ni la publicación programada. Tienen pruebas de integración.

## Corrección de la integración continua

- **E2 (ejecución 46158830179):** 71 pruebas fallidas, porque la nueva regla de prefijos dejaba por fuera los códigos anuales de formatos. Se corrigió la migración y se agregó una prueba.
- **E3 (ejecuciones 484 a 486):** exportaciones sin uso, una ruta ausente del recorrido de auditoría y pruebas que dependían de datos de otras. Se aislaron por empresa.
- **E4 (ejecuciones 489 y 490):** faltaban la política de borrado del organigrama, dos rutas en la auditoría y cobertura de pruebas. Se agregaron.

## Corrección del cupo diario del chat público

La pasarela reserva el cupo en PostgreSQL antes de llamar al proveedor. La tabla
`ai_site_daily_quotas` mantiene una fila por empresa con el día de Bogotá y el número de
reservas. Si una llamada se interrumpe después de reservar, conserva la reserva hasta el
cambio de día. Cuando se agota el cupo, el visitante sigue recibiendo resultados de búsqueda.
La migración conserva el consumo que ya se había registrado para el día al abrir su contador.
Cada reserva deja auditoría y un evento en la bandeja de salida, sin identificar al visitante.

La verificación local aplicó la migración desde cero en PostgreSQL desechable. Pasaron siete
casos focalizados. Incluyen dos solicitudes simultáneas para un último cupo, una reserva sin
respuesta, el cambio de día, el aislamiento por empresa y la política de eliminación.

También se aplicó la migración sobre una base desechable creada desde `origin/main` en
`57945f8a`, con B50 y un uso ficticio del chat ya registrado. El registro se conservó,
contó para el cupo del día y la segunda empresa no pudo leer el contador de la primera.
La comparación del esquema contra la base quedó sin resultado por un error de conexión
de Prisma (`P1001`). Debe repetirse en la CI de integración de la corrección.

## Consulta pública del estado de una PQRSF

Dirección aprobó limitar la consulta pública por radicado y correo al estado y las fechas.
La API ya no selecciona ni devuelve el texto de la respuesta y la pantalla remite al correo
registrado. El campo `response` devuelve `null` por compatibilidad con /v1. El envío al titular
por correo y la auditoría de la consulta se conservan. Verificación local de esta corrección: 19 pruebas de integración, 7 de pantalla y 4 de OpenAPI aprobadas.

## Pendientes

Del propietario:

- **Revisión externa del chat público**, antes de producción. Incluya la separación entre el estado público y la entrega de la respuesta de PQRSF, las entradas que puedan manipular al asistente y la reserva del cupo diario ante solicitudes simultáneas.
- **Aceptar el ADR-029.**
- **Evaluación de impacto y contrato con el proveedor**, antes de usar IA real.
- **Desactivar las tres cuentas de prueba** `e8-` de la base local.

De Calidad:

- ~~**Resolver las 10 filas** sin archivo, repetidas, sin consecutivo o sin proceso.~~ Resuelto el 20/12/2026 en el listado maestro RE-SGC-001 de la carpeta oficial (ver «Avance del 20 y 21/12/2026»).
- **Publicar las plantillas marcadas** de FT-GTH-096, FT-SGC-006 y FT-SGC-001 en Plantillas de salida. Sin la primera no se expiden certificados. Hecho y probado **solo en el entorno local** (empresa «Demo Uno»); falta repetirlo en producción con el kit de carga.

### Avance del 20 y 21/12/2026 (Claude Code)

Autorizado por el propietario. Sin cambios de código; todo con datos ficticios y solo en el entorno local.

- **Listado maestro (RE-SGC-001, carpeta oficial de OneDrive).** DC-DG-002, RE-COM-002 y PL-FIN-001 pasan a «Pendiente de elaborar»; la fila 12 de DC-SGC-001 queda como «Anexo A de DC-SGC-001 — Organigrama»; FT-GTH-XXX pasa a FT-GTH-103 (archivo renombrado). RE-SST-001 (vigente y obsoleto) es correcto y no cambia. MN-APO-001 y MN-MIS-001 solo necesitaban los procesos APO y MIS en la plataforma.
- **Copias con campos (ADR-029).** Las tres copias de Word con campos quedan en la carpeta oficial, en `Plantillas con campos (ARZA ONE)` junto a cada original. FT-SGC-001 se publicó con el código **FT-SGC-001-W**, porque el código FT-SGC-001 ya lo usa la plantilla HTML del sistema y un mismo código no admite dos motores; la plantilla HTML queda sin enlazar, no se borró.
- **Carga en «Demo Uno» (local).** 295 documentos vigentes importados con `pnpm doc:importar-listado`, con el informe final «SIN DIFERENCIAS». No se cargaron los 21 documentos con datos personales ni los tres «Pendiente de elaborar». Se crearon los procesos APO y MIS y sus carpetas `SGC-APO` y `SGC-MIS`. DC-SGC-001 (3 MB, 26 páginas) necesitó subir el límite de Gotenberg a 110 s (ajuste local, se pierde con `pnpm infra:up`).
- **Pruebas con datos ficticios:**
  - acta FT-SGC-006-2026-0001;
  - certificado CER-2026-0001 de la colaboradora ficticia «Laura Prueba Ficticia»;
  - SAD-2026-0001, radicada por ella y aprobada por la Dirección, con su registro FT-SGC-001-2026-0001.

  Los tres PDF salieron bien con las plantillas de Word.

- **Kit para repetir la carga en producción.** Está en la carpeta oficial, en `Kit de carga ARZA ONE\`:
  - el instructivo «LEAME»;
  - el programa `preparar-carga.cjs`, que reconstruye el mismo listado de 295 filas (verificado);
  - el listado cargado y el informe final;
  - el ajuste de Gotenberg.

Pendientes nuevos:

- **Calidad:** corregir en los Word originales el encabezado «Actualización: dd/mm/aaaa» y el correo de ejemplo `[talento.humano@dominio corporativo]` de FT-GTH-096.
- **Propietario:** desactivar en la base local la cuenta de prueba `laura.prueba@demo-uno.test`.
- **Producción:** repetir la carga con el kit, una vez constituida la empresa y aprobados los documentos.

## Texto para ESTADO-PROYECTO y ENTREGA-AGENTES

> **B49 construido y fusionado, 03/12/2026.** Ocho etapas, PR #105 a #110 y #118 a #122, con la integración continua en verde. Cierre en `docs/bloques/B49-cierre.md`. Pendientes: revisión externa del chat público antes de producción, ADR-029, 10 documentos por resolver con Calidad y publicar FT-GTH-096.
>
> Para quien continúe: los permisos `web.entry.*` llegan con la semilla; un uso nuevo de IA se agrega también a los `CHECK` de las tablas `ai_`; la entrada `public` del asistente solo admite contenido publicado del sitio.
