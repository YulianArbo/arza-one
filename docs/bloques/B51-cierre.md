# Cierre del bloque B51 — Talento Humano y SST: ficha, cargos, expediente y brechas

- Fecha: 11/12/2026
- Ramas: una por etapa, cada una en una copia aislada desde `origin/main` (detalle abajo)
- Estado: en revisión. Las siete etapas están fusionadas en `main` (doce PR, del #133 al #148),
  todas con la CI en verde. **Es un bloque crítico en E1, E2 y E3:** además de su aprobación,
  requieren revisión externa antes de salir a producción. Ningún PR del bloque tiene una revisión
  registrada en GitHub.

## Qué se construyó

El bloque cierra las brechas que impedían operar Talento Humano y SST con el personal real de la
empresa. Usted aprobó 63 decisiones a lo largo del bloque; están resumidas al final y completas en
[B51.md](B51.md).

| Etapa | PR (fusión)              | Qué hace, en palabras sencillas                                                                                                                                                                                                                                                |
| ----- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E1    | #133 (`cbf86ca6`, 05/12) | Talento Humano registra a quien ya trabaja, sin candidatura ni firma, con su contrato en PDF si lo tiene. Cargo principal y cargos adicionales con fechas, motivo e historial. La cuenta toma el cargo de la ficha y Usuarios ya no lo cambia. Lista de «Cargos por confirmar» |
| E2    | #135 (`b42f115b`, 05/12) | Administración inactiva una cuenta con motivo (cierra sus sesiones) y la reactiva: vuelve invitada, sin contraseña, sin segundo factor y sin roles, con el mismo número y correo. Quien vuelve a la empresa recupera su misma cuenta                                           |
| E3.1  | #136 (`35bb9630`, 06/12) | La historia laboral sigue los 19 ítems de RE-GTH-002: estados, revisión (recibido o rechazado con motivo), versiones, retiro con permiso propio, ítems según el cargo y carga del colaborador desde «Mi perfil»                                                                |
| E3.2  | #137 (`0602a498`, 06/12) | Foto de la ficha puesta por Talento Humano. Soporte adjunto en la misma pantalla al registrar ausencias, asistencia a formaciones y hojas de vida                                                                                                                              |
| E4.1  | #138 (`95dca255`, 06/12) | La Dirección solo firma el contrato inicial con los ítems 1 a 8 recibidos. Certificado de evidencias desde la ficha. PDF del contrato registrado que faltaba. La Dirección ve la historia laboral                                                                              |
| E4.2  | #139 (`d450027c`, 07/12) | Prórrogas y otrosíes (cargo y salario, modalidad) con firma electrónica del colaborador y la Dirección; al quedar firmados se aplican solos en su fecha                                                                                                                        |
| E5.1  | #142 (`6521fae9`, 07/12) | Talento Humano expide certificados sin solicitud, con o sin salario. A una persona retirada le llega en pasado a su correo personal, con un enlace que vence a los 30 días                                                                                                     |
| E5.2  | #143 (`54cc8668`, 10/12) | El colaborador pide cambiar su nombre, identificación o cuenta de nómina con soporte; el valor queda cifrado y, al aprobarse, se aplica en Terceros                                                                                                                            |
| E6.1  | #144 (`edf9bdd1`, 10/12) | Debido proceso del artículo 115 del CST (Ley 2466): faltas del reglamento, citación con pruebas y 5 días hábiles, descargos desde «Mi espacio», diligencia y decisión limitada por los artículos 112 y 114, con PDF de la citación y la decisión                               |
| E6.2  | #145 (`87cd6976`, 10/12) | Impugnación en 5 días hábiles, resuelta solo por la Dirección y nunca por quien decidió, sin agravar. Memorando de instrucción sin sanción, con lectura y respuesta                                                                                                            |
| E7.1  | #146 (`51b0da2c`, 10/12) | Peligros de la matriz por cargo y sede. Sede de trabajo en la ficha. EPP por cargo con su estado para SST y en «Mi espacio», con los peligros del cargo                                                                                                                        |
| E7.2  | #148 (`7801e48d`, 11/12) | Soporte obligatorio en la inducción institucional y en la de SST, revisado por el antivirus. Resumen de SST en la ficha; el concepto de aptitud solo para quien tiene `sst.medical.read`, y esa consulta queda en la auditoría                                                 |

Aparte del bloque, el PR #147 (`6fc62592`, 11/12) corrigió dos detalles de pantalla de SST y
Talento Humano vistos en el recorrido de E7.1.

**Migraciones nuevas** (todas con `tenant_id`, RLS y política de borrado en las tablas nuevas):
`20261208000000_hr_position_assignments`, `20261209000000_iam_account_deactivation`,
`20261210000000_hr_employee_file`, `20261211000000_hr_employee_photo`,
`20261212000000_hr_contract_amendments`, `20261213000000_hr_certificate_issue`,
`20261214000000_hr_employee_change_values`, `20261215000000_hr_disciplinary_due_process`,
`20261215010000_hr_disciplinary_purge`, `20261216000000_hr_disciplinary_memos_appeals`,
`20261217000000_sst_position_risks_ppe` y `20261218000000_hr_onboarding_task_support`.
Diccionarios en [`hr.md`](../manual/datos/hr.md), [`sst.md`](../manual/datos/sst.md) e
[`iam.md`](../manual/datos/iam.md).

**Permisos nuevos:** `iam.user.reactivate` (solo Administración de la plataforma),
`hr.file.withdraw` (Talento Humano y Dirección) y `hr.disciplinary.review` (solo Dirección). Además,
Calidad y la Dirección reciben `hr.file.read`. Las rutas nuevas están en el OpenAPI.

### Criterios de aceptación

| Criterio                                                                                                       | Resultado                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| E1: ficha sin candidatura; cambio de cargo en el historial; la cuenta con el mismo cargo; aprobaciones al jefe | Cumplido: `employee-registration` y `employee-positions` (integración) y recorrido del 05/12/2026                                               |
| E2: una cuenta inactiva no entra; al reactivarla conserva identificador, número y correo, sin roles            | Cumplido: pruebas de estados de cuenta y reingreso (8/8) y recorrido del 05/12/2026                                                             |
| E3: rechazo con motivo; reemplazo con versión anterior; el colaborador no ve lo de otros; lista según cargo    | Cumplido: pruebas de historia laboral, foto y cargas, y recorridos del 06/12/2026                                                               |
| E4: la ficha abre el certificado de evidencia; un otrosí firmado queda en el historial                         | Cumplido: pruebas de contrato y modificaciones, y recorridos del 06/12/2026                                                                     |
| E5: un retirado recibe su certificado en pasado; aprobar un cambio actualiza el dato                           | Cumplido: pruebas de certificados y cambios de datos, y recorridos del 07/12 y 09/12/2026                                                       |
| E6: un llamado de atención deja su rastro con los textos aprobados por el propietario                          | Cumplido: pruebas del proceso disciplinario (16 nuevas) y recorridos del 10/12/2026. Los textos no los validó un abogado                        |
| E7: el colaborador ve el EPP de su cargo; sin `sst.medical.read` no se ven conceptos                           | Cumplido: `position-ppe`, `position-risks`, `onboarding-support` y `employee-summary`, y recorridos del 10/12 y 11/12/2026                      |
| Permiso denegado, aislamiento entre empresas y auditoría                                                       | Cumplido en cada etapa: recorrido de auditoría de todas las rutas que escriben y prueba de aislamiento (652 pruebas en la última corrida local) |
| Tablas nuevas con `tenant_id`, RLS y política de borrado                                                       | Cumplido; prueba de borrado de una empresa en verde                                                                                             |
| Migración desde cero y sobre la versión anterior                                                               | Cumplido: desde cero en este equipo y en la CI; sobre la versión anterior, en la CI de cada PR                                                  |
| Recorrido en el navegador con estados de pantalla y accesibilidad                                              | Cumplido en cada etapa, con datos ficticios en una pila local desechable                                                                        |
| `pnpm check` en verde                                                                                          | Cumplido: por partes en este equipo y completo en la CI de los doce PR                                                                          |
| Documentación, OpenAPI y diccionarios                                                                          | Cumplido; guiones de aceptación y manual de usuario de M01, M12 y M13 actualizados con este cierre                                              |

## Cómo lo pruebo yo, paso a paso

Use los guiones de aceptación, que ya tienen los pasos del bloque, en el servidor de pruebas y con
datos ficticios:

- [M12 Talento humano](../aceptacion/M12-talento-humano.md), pasos 8 a 16.
- [M13 SST](../aceptacion/M13-sst.md), pasos 6 a 8.
- [M01 Identidad](../aceptacion/M01-identidad.md), pasos 9 y 10.

Antes de empezar en el servidor de pruebas:

1. Despliegue la versión de `main` que incluye el PR #148: las doce migraciones se aplican solas y
   la semilla de roles agrega los permisos nuevos.
2. Revise la lista «Cargos por confirmar» en Talento y SST: allí quedan las personas cuyo cargo en
   la ficha y en la cuenta no coincidían. Confirme cada una.
3. Cargue en el catálogo de faltas las del Reglamento Interno de Trabajo (artículo, texto,
   gravedad y sanciones previstas).
4. Publique la plantilla FT-GTH-096 si aún no está, para los certificados.
5. Complete los cargos de los peligros registrados antes de este bloque: sin cargos no le aparecen
   a nadie en «Mi espacio».

La guía para cada perfil está en el manual de usuario:
[M12](../manual-usuario/M12-talento-humano.md), [M13](../manual-usuario/M13-sst.md) y
[M01](../manual-usuario/M01-identidad.md).

## Cómo se probó

Todo con datos ficticios, en copias aisladas de cada rama, entre el 05/12 y el 11/12/2026:

- **En este equipo, por etapa:** integración de las partes nuevas y de las suites que tocan; el
  recorrido de auditoría de todas las rutas que escriben con el aislamiento entre empresas (652
  pruebas en E7.2); contratos (353), API con OpenAPI, plantillas, worker y web completa (1187 en
  E7.2); tipos, ESLint, formato, límites entre módulos y código sin uso.
- **Recorrido en el navegador en cada etapa**, en una pila local desechable que nunca tocó su pila
  `arza-one-local`. Los recorridos encontraron y corrigieron, antes de cada PR: el historial de la
  cuenta que no se actualizaba, mensajes en inglés, un punto doble en la vigencia de un enlace, una
  opción vacía repetida, un aviso que daba por aplicada una cuenta pendiente, la lista de
  citaciones que no enviaba el código CSRF y un caso disciplinario con datos viejos. Cada
  corrección tiene su prueba.
- **No se corrió en este equipo:** la suite completa de una sola vez, Playwright y la migración
  sobre la versión anterior, porque no caben en su memoria.
- **CI de los doce PR:** todas las verificaciones en verde, incluidas las anteriores. Los ensayos
  de despliegue se omiten en los PR, como en los bloques anteriores.

## Decisiones

Aprobadas por usted entre el 05/12 y el 10/12/2026, todas con «Apruebo todo» salvo la que se
indica; texto completo en [B51.md](B51.md):

- **1 a 7 (bloque y E1):** siete etapas con un PR cada una; ficha del personal actual sin firma;
  manda el cargo de la ficha; los cargos adicionales no cambian el jefe; diferencias al migrar en
  una lista; reactivación con permiso propio; documentación antes de E1.
- **8 a 11 (E2):** inactivar con `iam.user.lock`; la cuenta reactivada vuelve invitada; Usuarios no
  inactiva una cuenta con ficha activa; el reingreso lo hace Talento Humano.
- **12 a 18 (E3):** autorización de datos fuera de los 19 ítems; revisa Talento Humano y Calidad
  ve; ítems 5 y 6 «no aplica» para quien ya trabajaba; retiro con `hr.file.withdraw`; foto
  independiente; dos PR.
- **19 a 32 (E4):** el contrato se sigue adjuntando en PDF; tres modificaciones con firma y
  aplicación automática; requisito de los ítems 1 a 8; la Dirección ve la historia laboral; fecha
  de efecto; una modificación a la vez; código de negocio en el correo de firma.
- **33 a 44 (E5):** expedición directa; certificados de retirados por correo; marca del ítem del
  retiro; cambios de datos con soporte, valor cifrado que se borra al decidir y aplicación en
  Terceros.
- **45 a 56 (E6):** término de 5 días hábiles; un solo documento de citación; notificación;
  pruebas; defensa; garantías; catálogo de faltas; topes de la suspensión; siempre el proceso
  completo; memorando; impugnación; documentos en PDF. Los textos los redactó el asistente y usted
  los aprobó sin validación de un abogado. Quién resuelve las impugnaciones: «Sí, solo Dirección»
  (10/12/2026).
- **57 a 63 (E7):** peligros por cargo y sede; sede de trabajo; EPP por cargo y su estado; soporte
  en la inducción; resumen de SST en la ficha; SST nunca lee tablas de Talento Humano.

## Qué quedó pendiente

### De usted

- **Faltas del Reglamento Interno de Trabajo:** cargarlas en el catálogo. Las pruebas usaron faltas
  ficticias.
- **Reglamento a la Ley 2466:** confirmar que está actualizado y publicado; el proceso disciplinario
  lo da por hecho.
- **Validación jurídica:** el 13/12/2026 la hizo Claude (IA), autorizada por el representante
  legal, que asumió el riesgo de no contar con abogado. No es una revisión independiente. Registro,
  correcciones y riesgos que quedan en
  [B51-revision-legal.md](../revisiones/B51-revision-legal.md). El representante legal decidió que el despido impugnado produce efectos desde su notificación.
- **Validación de SST:** el 13/12/2026 la hizo Claude (IA), con la misma autorización y el mismo
  riesgo asumido. No es una revisión independiente. Registro en
  [B51-revision-sst.md](../revisiones/B51-revision-sst.md). El diseño del SG-SST sigue
  necesitando una persona con licencia en SST (Resolución 0312 de 2019); se sugiere la asesoría de
  la ARL.
- **Guiones de aceptación:** que los líderes de Talento Humano, SST y Administración los corran en
  el servidor de pruebas y los firmen.

### Revisión externa

- **Obligatoria en E1, E2 y E3** (bloque crítico): ficha y cargos, estados de cuenta e historia
  laboral. Ninguno de sus PR tiene una revisión registrada.
- Recomendada en E4.2 (firma de modificaciones) y E6 (proceso disciplinario), por su efecto legal.

### Al desplegar

- Confirmar «Cargos por confirmar», completar los cargos de los peligros anteriores al bloque y
  publicar FT-GTH-096 (pasos de la sección anterior).
- El antivirus debe estar en marcha: los soportes de la historia laboral, la inducción, las
  pruebas disciplinarias y los cambios de datos no se aceptan hasta que queda revisado.

### Para bloques posteriores

- Generar el contrato desde las plantillas CT-GTH, tras la revisión jurídica (decisión 19).
- La versión del certificado «con funciones» (decisión 33).
- Avisos al colaborador cuando se rechaza un soporte y a Talento Humano cuando llega uno nuevo, si
  usted los pide.

### Límites conocidos

- Quien marca una inducción desde «Mis tareas» necesita tener ficha, porque el soporte se sube por
  la ruta de su propia historia laboral.
- Las tareas de inducción completadas antes de E7.2 quedan sin soporte.
- Los casos disciplinarios decididos antes de E6.2 no registran quién decidió; para ellos la regla
  de que otra persona resuelva la impugnación no se puede comprobar en la base.
