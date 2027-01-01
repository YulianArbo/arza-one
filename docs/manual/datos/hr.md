# Talento Humano · B35

El módulo administra vacantes, selección de candidatos, contratos laborales, vinculación y expedientes de ingreso. El recorrido en la web está en **Talento y SST**.

## Selección

Talento Humano registra una vacante para un cargo activo. Una candidatura exige la autorización de selección publicada y vigente. Cada candidatura pasa por postulación, preselección, evaluación y selección. Al descartar, el sistema programa el vencimiento a los doce meses.

Al registrar la candidatura se marca si el candidato autorizó conservar su hoja de vida para futuros procesos (banco de hojas de vida). Al registrar la autorización de selección, el sistema omite la dirección IP y el agente del navegador de quien diligencia el formulario.

El trabajo `hr.retention` corre cada noche (4:00) y elimina los datos de toda candidatura descartada cuya fecha de eliminación llegó (decisiones B y C del 17/11/2026):

- La hoja de vida queda eliminada (`doc_files.deleted_at`), pierde su nombre y se borra del almacenamiento; ninguna descarga la encuentra. Si ya hace parte de la historia laboral de un colaborador, se conserva.
- Las notas y el evaluador de las evaluaciones de selección se borran.
- La persona de Terceros se anonimiza si solo existía para esa candidatura. Si también es cliente, proveedor, contacto, colaborador, tiene cuenta o su autorización tiene soporte firmado, su ficha se conserva y solo pierde el papel de candidato. Si tiene otra candidatura vigente, no se toca.
- Queda el rastro anónimo de la candidatura (vacante, origen, etapas y fechas) y la constancia inmutable de la autorización.

El banco de hojas de vida no conserva los datos indefinidamente: Talento humano puede aplazar la eliminación doce meses (`POST /v1/hr/candidates/{id}/actions/extend-retention`), solo si el candidato lo autorizó. Cada aplazamiento queda en la auditoría (`hr.candidate.extend_retention`).

## Contrato y vinculación

Talento Humano carga el PDF en **Archivos** y espera el resultado del antivirus. Después selecciona el PDF disponible y a la persona de Dirección que firmará. Primero firma la persona seleccionada mediante el enlace de su correo. Dirección abre la ficha laboral, revisa el documento y firma con verificación reciente.

El sistema habilita la vinculación cuando el PDF firmado está sellado. Vincular crea la cuenta interna y la invitación, registra la fecha de ingreso, emite `employee.hired` y abre las tareas de inducción, evaluación médica de ingreso y asignación de equipo. La historia laboral sigue la lista RE-GTH-002 (ver más abajo). La evaluación médica registra la realización de la tarea. El concepto de aptitud corresponde al módulo de SST.

Cada tarea de inducción tiene su responsable (decisión 6):

| Tarea | Responsable |
| --- | --- |
| Evaluación médica de ingreso · Inducción en SST | Primera persona activa con el rol SST |
| Asignación de equipo y activos | Primera persona activa con el rol Administrativo y financiero |
| Entrenamiento en el cargo | Quien ocupa el cargo superior en el organigrama |
| Afiliaciones · Inducción institucional | Quien vincula |

Si no hay nadie con ese rol o cargo, responde quien vincula. El evento `employee.hired` lleva las tareas (sin datos personales) y cada responsable recibe el aviso `hr_onboarding_task`; quien vincula no recibe aviso de sus propias tareas. Talento humano marca las tareas como hechas.

Soporte de la inducción (B51, E7.2, decisión 61): la inducción institucional y la de SST solo se completan con un soporte (PDF o imagen) que el antivirus dejó «Disponible» y que subió la misma persona que marca la tarea; en las demás tareas el soporte es opcional. La columna `hr_onboarding_tasks.support_file_id` guarda el archivo y la auditoría `hr.onboarding.complete` registra `with_support`. Talento Humano abre el soporte desde la ficha con `POST /v1/hr/employees/{id}/onboarding/{taskId}/support/download-link` (`hr.employee.manage`). El responsable que marca la tarea desde Mis tareas sube el soporte por la ruta de su propia historia laboral, así que necesita tener ficha.

## Personal que ya trabajaba y cargos con historial (B51, E1)

**Agregar colaborador** crea la ficha de quien ya trabajaba en la empresa sin pasar por
selección ni por la firma electrónica (`POST /v1/hr/employees`, con `Idempotency-Key`). Exige la
autorización del colaborador publicada (`GET /v1/hr/employee-authorization-notices`), un cargo
activo, la banda de la lista, el salario y la fecha de ingreso (no futura). El contrato vigente
queda con estado `registered` («Registrado, firmado antes de la plataforma») y, si se adjunta su
PDF, se descarga como el firmado y marca recibido el ítem del expediente. La cuenta se vincula a una
interna vigente que aún no tenga ficha (`GET /v1/hr/linkable-accounts`) o se crea con invitación
al correo de trabajo. La ficha queda activa con `origin = existing`; las de selección quedan con
`origin = hiring`.

**Reingreso (B51, E2):** la lista de cuentas incluye las internas inactivas (`inactive = true`).
Si Talento Humano elige una, o vincula o invita con el correo de una cuenta inactiva de la misma
persona, se recupera esa cuenta: vuelve invitada, sin contraseña, sin segundo factor y sin roles, y
recibe la invitación. La vinculación por selección hace lo mismo. Si la persona tiene una cuenta
inactiva con otro correo, el registro responde 409 y pide usar ese correo. Los roles los asigna
Administración.

Cada colaborador tiene un **cargo principal** y puede tener **cargos adicionales**
(`hr_position_assignments`), con fecha de inicio, fecha de terminación y motivo:

- El cargo principal vigente se copia en la ficha y en la cuenta (`iam_users.position_id` con
  `position_managed = true`). De él sale el jefe inmediato que aprueba las solicitudes. Desde
  entonces **Usuarios** muestra el cargo pero no lo cambia.
- Un cargo principal nuevo empieza en su fecha y el anterior termina el día antes. Los adicionales
  no cambian quién aprueba y se terminan con fecha y motivo.
- Al retiro, los cargos vigentes terminan el último día y la cuenta deja de estar administrada
  por Talento Humano.

La migración `20261208000000_hr_position_assignments` crea el historial con el cargo de cada ficha
activa o retirada. Si el cargo de la cuenta era distinto al de la ficha, rige el de la ficha y la
diferencia queda **por confirmar** (`hr_position_reviews`): Talento Humano la ve en
`GET /v1/hr/position-reviews` y la confirma desde la ficha o asigna otro cargo principal.

| Ruta | Permiso |
| --- | --- |
| `GET /v1/hr/employees/{id}/positions` | `hr.employee.read` (el colaborador ve los suyos) |
| `POST /v1/hr/employees/{id}/positions` (`If-Match` de la ficha) | `hr.employee.manage` |
| `POST /v1/hr/employees/{id}/positions/{assignment}/actions/end` | `hr.employee.manage` |
| `POST /v1/hr/employees/{id}/position-review/actions/confirm` | `hr.employee.manage` |

Auditoría: `hr.employee.register`, `hr.position.assign`, `hr.position.end`,
`hr.position.review_confirm`, y en la cuenta `iam.user.position` (con `managed_by: hr`) e
`iam.user.position_release`. La auditoría del registro no lleva el salario ni datos personales.

## Historia laboral según RE-GTH-002 (B51, E3)

La historia laboral de cada colaborador sigue la **Lista de chequeo para la conformación de la
historia laboral digital (RE-GTH-002)**: 19 ítems en cinco secciones (identificación y formación
1–4, selección 5–8, seguridad social 9–12, contractuales 13–16 e inducción 17–19). La
autorización de tratamiento de datos va aparte, como soporte complementario.

- **Estados:** pendiente, por revisar, recibido y no aplica. Un ítem sin registro cuenta como
  pendiente; la fila se crea con la primera acción (`hr_file_checklist`).
- **Resultado:** conforme cuando cada ítem está recibido o no aplica; si falta alguno, no
  conforme. La ficha muestra cuántos faltan y la última verificación (quién y cuándo).
- **Soportes con versiones** (`hr_file_supports`): adjuntar o reemplazar deja la versión anterior
  como reemplazada; rechazar y retirar también quedan en el historial con su motivo. Ningún soporte
  se borra desde la ficha; la eliminación definitiva sigue la retención.
- **Talento Humano** adjunta el soporte desde la ficha (pasa por el antivirus, sin ir a Archivos),
  marca el estado (no aplica exige justificación), revisa lo que sube el colaborador (recibido o
  rechazado con motivo; el rechazo devuelve el ítem a pendiente) y consulta las versiones.
- **El colaborador**, en Mi perfil → «Mi historia laboral», ve sus ítems y el motivo de un
  rechazo, sube sus soportes (quedan por revisar) y abre solo los que él mismo subió.
  Pide el enlace de subida por la historia laboral, sin el permiso general de Archivos; el
  archivo pasa por el antivirus como cualquier otro.
- **Retirar un soporte** exige `hr.file.withdraw` (Talento Humano y Dirección), un motivo de 10 a
  500 caracteres y confirmar la identidad. El ítem vuelve a pendiente.
- **Soportes según el cargo** (`hr_position_file_requirements`): el cargo principal marca qué
  ítems no aplican, con justificación; cada cargo vigente suma soportes adicionales de la lista de
  la empresa «Soportes adicionales del expediente» (`hr_file_extra_items`). El contrato firmado y
  la autorización de datos siempre aplican.
- **Personal que ya trabajaba** (`origin = existing`): los ítems 5 y 6 (requisición y resultado de
  la selección) quedan en «no aplica» con el motivo «Vinculado antes de la plataforma», mientras
  nadie los haya tocado.
- **Vinculación:** el expediente se abre con el contrato firmado y la autorización de datos
  recibidos, cada uno con su soporte del sistema.
- **Migración** `20261210000000_hr_employee_file`: los documentos que ya estaban en la historia
  laboral pasan a ser la primera versión de su ítem; los «certificados de estudio» se unen a la
  hoja de vida (ítem 3), como lo hace RE-GTH-002.

| Ruta | Permiso |
| --- | --- |
| `PUT /v1/hr/employees/{id}/file/{item}` (`If-Match`) | `hr.employee.manage` y `hr.file.read` |
| `POST /v1/hr/employees/{id}/file/{item}/supports` (`If-Match`) | `hr.employee.manage` y `hr.file.read` |
| `POST /v1/hr/employees/{id}/file/{item}/actions/review` (`If-Match`) | `hr.employee.manage` y `hr.file.read` |
| `POST /v1/hr/employees/{id}/file/{item}/actions/withdraw` (`If-Match`) | `hr.file.withdraw`, identidad reciente |
| `GET /v1/hr/employees/{id}/file/{item}/supports` | `hr.file.read` |
| `POST /v1/hr/employees/{id}/file/supports/{supportId}/download-link` | `hr.file.read` |
| `GET /v1/hr/me/file` | `hr.employee.read` (solo la propia) |
| `POST /v1/hr/me/file/uploads` | `hr.employee.read` (solo con ficha propia) |
| `POST /v1/hr/me/file/{item}/supports` (`If-Match`) | `hr.employee.read` (solo la propia) |
| `POST /v1/hr/me/file/{item}/download-link` | `hr.employee.read` (solo lo que subió) |
| `GET` y `PUT /v1/hr/positions/{id}/file-requirements` | `hr.employee.manage` |

Calidad tiene `hr.file.read` y `hr.employee.read` para verificar la lista sin cambiarla.

Auditoría: `hr.file.attach`, `hr.file.update`, `hr.file.review`, `hr.file.submit`,
`hr.file.withdraw` y `hr.position.file_requirements`. Ninguna lleva el contenido del soporte.

### Foto de la ficha y soportes en los registros (B51, E3.2)

- **Foto de la ficha** (`hr_employees.photo_file_id`): Talento Humano la pone o la quita desde la
  ficha, con una imagen PNG o JPG de hasta 2 MB que subió y que pasó el antivirus. Es independiente
  de la foto de la cuenta (decisión 17): cambiar una no cambia la otra. Quien solo ve lo propio ve
  solo la suya. Migración `20261211000000_hr_employee_photo`.
- **Soportes en la misma pantalla:** al registrar una ausencia (soporte), la asistencia a una
  formación (lista firmada) o una candidatura (hoja de vida, PDF), el archivo se sube en el mismo
  formulario, pasa por el antivirus y solo cuando queda disponible viaja con el registro. Mientras
  el antivirus revisa, el formulario pide esperar. Sigue siendo opcional.

| Ruta | Permiso |
| --- | --- |
| `POST /v1/hr/employees/{id}/photo/uploads` | `hr.employee.manage` |
| `PUT` y `DELETE /v1/hr/employees/{id}/photo` | `hr.employee.manage` |
| `GET /v1/hr/employees/{id}/photo` | `hr.employee.read` (solo la propia para quien ve lo propio) |

Auditoría: `hr.employee.photo_update` y `hr.employee.photo_remove`, con el archivo anterior y el
nuevo.

### Sede de trabajo (B51, E7.1, decisión 58)

- `hr_employees.site_id` (opcional, referencia a `core_sites`): Talento Humano la indica o la quita
  desde la ficha con `PUT /v1/hr/employees/{id}/site` (`hr.employee.manage`, con `If-Match` de la
  ficha). Solo acepta sedes activas de la misma empresa. Sin sede, a la persona le aplican los
  peligros de sus cargos en todas las sedes.
- SST la recibe, junto con los cargos vigentes, por `sstScopeOfEmployee` del índice de Talento
  Humano.
- Auditoría: `hr.employee.site_update`, con la sede anterior y la nueva. Migración
  `20261217000000_sst_position_risks_ppe`.

### Documentos y firma del contrato (B51, E4.1)

- **Requisito para la firma de la Dirección (decisión 23):** la Dirección solo firma el contrato
  inicial cuando los ítems 1 a 8 de RE-GTH-002 (identificación, formación y selección) están
  recibidos o en «No aplica». Mientras falte alguno, la firma responde 409 con la lista, y la ficha
  la muestra en `contract.pending_before_signing` a quien ve la historia laboral, sin el botón de
  firmar. Las prórrogas y los otrosíes (E4.2) no tienen este requisito.
- **Certificado de evidencias (decisión 26):** cuando la firma queda sellada, Talento Humano y la
  persona que firmó por la empresa lo descargan desde la ficha (`contract.evidence_available`). El
  colaborador no lo descarga aquí: recibe su copia por correo.
- **PDF de un contrato registrado (decisión 24):** si el contrato registrado no tiene PDF, Talento
  Humano lo adjunta en la ficha, con un PDF que cargó y que pasó el antivirus. Queda como el
  documento del contrato y como el soporte recibido del ítem 13. Un contrato con PDF no se
  reemplaza por esta vía.
- **Dirección ve la historia laboral (decisión 25):** el rol DIRECCION tiene `hr.file.read`, porque
  autoriza los retiros de soportes y firma los contratos.

| Ruta | Permiso |
| --- | --- |
| `POST /v1/hr/employees/{id}/contract/evidence-link` | `hr.employee.read`, y además `hr.file.read` o ser quien firma por la empresa con `hr.salary.read` |
| `PUT /v1/hr/employees/{id}/contract/document` (`If-Match` del contrato) | `hr.employee.manage` |

Auditoría: `hr.contract.document_attach`, con el contrato y el archivo; el enlace del certificado
deja el evento del enlace de descarga.

### Prórrogas y otrosíes (B51, E4.2)

Talento Humano prepara la modificación del contrato laboral desde la ficha, con su PDF, y elige a
la persona de la Dirección que firma por la empresa. Firma primero el colaborador, con su correo de
trabajo, y luego la Dirección, en el mismo proceso de firma electrónica del contrato inicial. No
exige los ítems 1 a 8 de la historia laboral.

- **Tipos (decisiones 20 y 29):**
  - prórroga de un contrato a término fijo, con una fecha de terminación posterior a la actual;
  - otrosí de cargo y salario: nuevo cargo principal, banda y salario;
  - otrosí de modalidad de trabajo: presencial, teletrabajo, trabajo en casa o trabajo remoto.
- **Cuándo rige (decisión 28):** la prórroga, al quedar firmada. Los otrosíes, en la fecha de efecto
  que escribe Talento Humano (hoy o después) o al quedar firmados, lo que ocurra de último.
- **Aplicación (decisión 21):** un trabajo del worker revisa cada minuto las modificaciones abiertas.
  - Cuando todos firman y el PDF queda sellado, la modificación pasa a «firmada».
  - Al llegar su fecha, se aplica y queda «aplicada», con los valores anteriores y los nuevos.
  - El cambio de cargo cierra el cargo principal vigente el día anterior, abre el nuevo y lo copia
    en la cuenta, de donde sale el jefe inmediato.
  - Si a esa fecha la persona ya no está vinculada, la modificación se anula sin aplicarse.
  - La rechazada, la vencida o la anulada en la firma se cierra con su motivo.
- **Una abierta a la vez (decisión 31):** mientras una modificación esté en firma o firmada sin
  aplicar, no se prepara otra para el mismo colaborador. Talento Humano anula la que sigue en firma.
  Una modificación firmada no se anula.
- **Quién ve qué (decisión 30):**
  - Talento Humano y quien firma por la empresa ven todas las modificaciones, su PDF y el
    certificado de evidencias.
  - El colaborador ve solo las suyas ya firmadas y abre su PDF. Su certificado le llega por correo.
  - El salario solo lo ve quien tiene `hr.salary.read`.
- **Código en el correo (decisión 32):** cada modificación tiene su código OTR-aaaa-nnnn y el correo
  de firma lo muestra. En el contrato inicial, el correo muestra el código del proceso de firma.

Tabla `hr_contract_amendments` (migración `20261212000000_hr_contract_amendments`), con
`tenant_id`, seguridad por fila y su política `hr_contract_amendments_purge`. El proceso de firma
usa el origen `hr_contract_amendment`.

| Ruta | Permiso |
| --- | --- |
| `GET /v1/hr/employees/{id}/contract/amendments` | `hr.employee.read` (el colaborador, solo las suyas firmadas) |
| `POST /v1/hr/employees/{id}/contract/amendments` (`Idempotency-Key`) | `hr.employee.manage` |
| `POST …/amendments/{amendmentId}/actions/sign` | `hr.salary.read`, ser quien firma por la empresa y verificación reciente |
| `POST …/amendments/{amendmentId}/actions/cancel` (`If-Match`) | `hr.employee.manage` |
| `POST …/amendments/{amendmentId}/download-link` | `hr.employee.read`; el colaborador, solo firmadas |
| `POST …/amendments/{amendmentId}/evidence-link` | `hr.employee.read`, y además `hr.file.read` o ser quien firma por la empresa con `hr.salary.read` |

Auditoría: `hr.contract.amendment_prepare` y `hr.contract.amendment_cancel` (Talento Humano);
`hr.contract.amendment_signed`, `hr.contract.amendment_apply` y `hr.contract.amendment_close`
(sistema); el cambio de cargo deja además `hr.position.assign`.

### Contratos y otrosíes con el formato oficial (B52, etapa 4)

| Documento | Formato | Terminación |
| --- | --- | --- |
| Término indefinido | CT-GTH-001 | No lleva |
| Término fijo | CT-GTH-004 | Obligatoria |
| Obra o labor | CT-GTH-005 | Opcional: es una estimación |
| Aprendizaje | CT-GTH-003 | Obligatoria |
| Otrosí de teletrabajo | AN-GTH-001 | |
| Otrosí de cargo y salario | AN-GTH-002 | |

- **Flujo:** al vincular sin PDF propio, el contrato queda `preparing`. Talento Humano escribe las
  condiciones, genera el PDF, lo revisa y lo envía a firma. El inicio es la fecha de ingreso.
- **De dónde salen los datos:** la persona, de su ficha; la empresa, de su identidad y de quien
  firma. Si falta un dato, la pantalla lo nombra y no genera.
- **Condiciones** (`hr_contracts.terms`): un documento cifrado. Al cambiarlas, el PDF deja de servir.
- **Privacidad:** los registros y archivos de estos formatos no aparecen en Documentos ni en
  Archivos. Solo se abren desde la ficha.
- **Aprendices de 15 a 17 años:** no hay contrato sin la autorización del Inspector de Trabajo en
  PDF (Ley 1098 de 2006, art. 113). Firman el aprendiz, su representante legal y la empresa. A los
  15 y 16 años, máximo 30 horas semanales. Menores de 15 años, nunca.
- **Otrosíes:** `hr_contract_amendments` gana `form_record_id` y el estado `preparing`. No se envía
  si ya pasó la fecha de efecto. La prórroga y las modalidades distintas del teletrabajo no tienen
  formato: llevan su PDF.
- **Lista de contratos laborales:** en Contratos, sin salarios. La ven Dirección y Talento Humano.

Migración `20261225000000_hr_contract_official_formats`.

| Ruta | Permiso |
| --- | --- |
| `GET /v1/hr/contracts` | `hr.contract.read` |
| `PUT /v1/hr/employees/{id}/contract/terms` (`If-Match`) | `hr.employee.manage` |
| `POST /v1/hr/employees/{id}/contract/actions/generate` (`If-Match`) | `hr.employee.manage` |
| `POST /v1/hr/employees/{id}/contract/actions/send` (`If-Match`) | `hr.employee.manage` |
| `POST …/amendments/{amendmentId}/actions/send` (`If-Match`) | `hr.employee.manage` |

Auditoría: `hr.contract.terms_save`, `hr.contract.generate`, `hr.contract.send` y
`hr.contract.amendment_send`. No llevan los datos del contrato.

### Certificados laborales (B51, E5.1)

- **Expedición directa (decisión 33):** Talento Humano expide desde la ficha, sin solicitud, con o
  sin salario y con un destinatario opcional. Sin destinatario, el certificado dice «A quien
  interese». Se llena el Word oficial FT-GTH-096 con el código CER-aaaa-nnnn, los datos de la
  ficha y la tabla de cargos desempeñados (cargo principal, desde y hasta).
- **Quién lo pidió:** el colaborador cuando viene de su solicitud o de una expedición directa;
  «Terminación del contrato» cuando hay un retiro en curso.
- **Retirados (decisión 34):** la ficha retirada se puede certificar; el texto va en pasado
  («laboró») y trae la fecha de retiro. Con correo personal en la ficha, el certificado se
  entrega por correo: un trabajo del worker (cada minuto) espera el PDF, crea un enlace que vence a
  los 30 días y lo envía. Cada envío reemplaza el enlace anterior. Sin correo personal, se entrega
  en la cuenta y Talento Humano lo descarga para entregarlo.
- **Página del enlace** (`/certificado-laboral`): sin sesión. La llave va después de `#`, nunca en
  la dirección que llega al servidor, y se envía en el cuerpo de la petición. La API guarda solo su
  huella (HMAC con la llave de firmas y prefijo propio).
- **Retiro en curso (decisión 35):** expedir, o aprobar la solicitud del colaborador, marca el ítem
  «Certificado laboral entregado» de la lista del retiro con el código del certificado.
- **Descarga de Talento Humano:** cualquier certificado de la ficha; el que incluye salario exige
  `hr.salary.read`.

Columnas nuevas de `hr_employment_certificates` (migración `20261213000000_hr_certificate_issue`):
`origin` (`request`, `direct`, `offboarding`), `addressee`, `past`, `delivery` (`account`,
`email`), `mail_pending`, `mailed_at`, `link_token_hash` (única) y `link_expires_at`. Las funciones
`hr_tenants_with_certificate_mail()` y `hr_find_certificate_link(hash)` corren como dueñas del
esquema, con la política de solo lectura `hr_employment_certificates_worker_lookup`.

| Ruta | Permiso |
| --- | --- |
| `POST /v1/hr/employees/{id}/certificates` | `hr.employee.manage` y `hr.file.read`; con salario, además `hr.salary.read` |
| `POST /v1/hr/employees/{id}/certificates/{requestId}/download-link` | `hr.employee.manage` y `hr.file.read`; con salario, además `hr.salary.read` |
| `POST /v1/public/hr/certificates/open` | Pública, con la llave del enlace; 20 por minuto |
| `POST /v1/public/hr/certificates/document` | Pública, con la llave del enlace; 20 por minuto |

Auditoría: `hr.employment_certificate.issue` (Talento Humano); `hr.employment_certificate.link_issue`
y `hr.employment_certificate.mail` (sistema); `hr.employment_certificate.link_open` y
`hr.employment_certificate.link_download` (anónimo, con IP y navegador); marcar el retiro deja
`hr.offboarding.item`.

### Cambios de datos protegidos (B51, E5.2)

- **Qué se pide:** desde «Mi perfil › Información laboral», el colaborador pide el cambio de su
  nombre, su identificación o su cuenta de nómina con el valor nuevo, el motivo y un soporte en PDF
  que él mismo subió y que pasó el antivirus (decisiones 36 y 40): documento de identidad o
  soporte del cambio de nombre, documento de identidad, o certificación bancaria. El tipo de
  documento y el banco salen de sus catálogos. Una sola solicitud abierta por dato.
- **Cargo y salario (decisión 38):** ya no se piden aquí; cambian por otrosí. Las solicitudes
  abiertas de antes se responden como hasta ahora, sin cambiar ningún dato.
- **Valor cifrado (decisiones 39 y 41):** `new_value` guarda el valor completo cifrado y atado a su
  fila, solo mientras la solicitud está abierta; al decidir se borra. La auditoría nunca guarda el
  valor.
- **Quién ve qué (decisión 42):** el colaborador y Talento Humano ven el nombre y el documento
  pedidos; de la cuenta, solo el banco, el tipo y los cuatro últimos dígitos.
- **Aprobar aplica el cambio en la misma transacción:** el nombre y el documento quedan en la ficha
  del tercero (Terceros) con su `party.update`; si otro tercero ya tiene ese documento, la
  aprobación se rechaza y no cambia nada. La cuenta nueva queda en Terceros pendiente de revisión
  y reemplaza la aprobada más reciente: sirve para pagos solo cuando otra persona la aprueba
  (decisión 37). El soporte del documento pasa a la historia laboral como versión recibida del
  ítem 1 y la certificación bancaria del ítem 18 (decisión 43). `applied_at` registra cuándo se
  aplicó. Rechazar no cambia ningún dato.
- **Cuenta de usuario (decisión 44):** el nombre de la cuenta no cambia; la ficha, los
  certificados y los contratos toman el nombre de Terceros. Los documentos ya expedidos conservan
  el dato con que se expidieron.

Columnas nuevas de `hr_employee_changes` (migración `20261214000000_hr_employee_change_values`):
`new_value` (cifrado), `support_file_id` y `applied_at`. Una restricción impide guardar un valor
en una solicitud decidida o en una de cargo o salario.

| Ruta | Permiso |
| --- | --- |
| `POST /v1/hr/me/change-requests` | `hr.employee.read`, con ficha propia |
| `POST /v1/hr/employees/{id}/change-requests/{requestId}/actions/decide` | `hr.employee.manage` y `hr.file.read` |
| `POST /v1/hr/employees/{id}/change-requests/{requestId}/support-link` | `hr.employee.manage` y `hr.file.read` |

Auditoría: `hr.employee.change.request` y `hr.employee.change.decide` (con `applied`); al aplicar,
`party.update` o `party.bank_account.create` sobre el tercero; abrir el soporte deja
`doc.file.download_link`.

## Acceso y auditoría

- Las vacantes y candidaturas exigen `hr.vacancy.manage` y `hr.candidate.manage`, respectivamente.
- La ficha aplica `hr.employee.read` y limita las consultas a la cuenta propia cuando el permiso tiene ese alcance. El expediente exige `hr.file.read`. El valor exacto del salario exige `hr.salary.read`.
- La firma de la empresa se limita a la persona de Dirección designada y exige los ítems 1 a 8 de la historia laboral (B51, decisión 23). La descarga del PDF y del certificado de evidencias se entrega mediante un enlace temporal a Talento Humano o a la persona designada para la firma; el PDF también al propio colaborador.
- Las escrituras quedan auditadas dentro de la transacción. Las modificaciones de vacantes, candidaturas, expedientes y tareas controlan la versión con `If-Match`.

# Talento Humano · B36: novedades, desempeño y retiro

Segunda parte del módulo (ficha 17.13). En la web: **Mi espacio** (todo colaborador), **Mi equipo**
(jefes inmediatos) y, dentro de **Talento y SST**, las páginas de ausencias, novedades de nómina,
desempeño y formación, procesos disciplinarios y retiros.

## Reglas laborales (parámetro con vigencia)

Se cambian en Organización › Parámetros › «Reglas laborales». Valores iniciales aprobados
(decisiones 4, 5 y 8 del 19/11/2026), **por validar con Talento humano y el RIT-001**:

| Regla | Valor inicial |
| --- | --- |
| Jornada semanal | 40 horas |
| Horas extras por día / por semana | 2 / 12 |
| Vacaciones por año trabajado | 15 días hábiles |
| Días hábiles entre citación y descargos | 3 |

## Permisos, licencias y vacaciones

- El colaborador ve su saldo (días ganados desde el ingreso, en proporción, menos los usados o
  solicitados) y solicita desde **Mi espacio**. No puede pedir más vacaciones de las disponibles.
- Decide su **jefe inmediato** según el organigrama (quien ocupa el cargo al que reporta). Si no
  hay jefe, decide Talento humano. Talento humano y la Dirección también pueden decidir. Nadie
  decide lo propio. Rechazar exige motivo.
- Estados: radicada → aprobada o rechazada → disfrutada. Mientras está radicada, el colaborador la
  retira. El paso a «disfrutada» lo hace el trabajo diario al terminar la ausencia.
- Las vacaciones se cuentan en días hábiles (horario y festivos de la empresa); las licencias e
  incapacidades, en días calendario.
- Tipos en la lista editable «Tipos de ausencia» (`hr_leave_types`). La incapacidad solo la
  registra Talento humano, sin diagnóstico. Talento humano también registra las vacaciones
  anticipadas; lo que registra queda aprobado.

## Horas extras

Se piden **antes** de trabajarlas (hoy o después), con su clase (diurna, nocturna, dominical o
festiva) y su motivo. Al pedirlas y al autorizarlas se revisan los topes del día y de la semana
(lunes a domingo). Después del día, el colaborador reporta las horas trabajadas, nunca más de las
autorizadas, y la novedad llega a nómina. La plataforma no calcula valores en pesos.

## Novedades de nómina

- Una por mes y por concepto. Llegan solas: ausencias aprobadas (repartidas por mes si cruzan
  dos), horas extras reportadas y retiros. Talento humano registra las demás (bonificación,
  auxilio, descuento, ingreso, otra).
- Conceptos en la lista «Conceptos de novedades de nómina» (`hr_novelty_concepts`), **por validar
  contra RE-GTH-003**, que no está en el repositorio.
- **Cerrar el mes** (Talento humano o Dirección) es definitivo: ninguna novedad cambia y lo que
  llegue tarde va al mes siguiente. Solo de un mes cerrado se descarga el archivo CSV para el
  software de nómina (documento, colaborador, concepto, cantidad, unidad, valor, fechas, origen).
- **Reportes en Excel** (B52, etapa 6): personal activo, contratos laborales y otrosíes, y novedades
  del mes cerrado (RE-GTH-003). Ninguno lleva salarios ni datos de salud.

## Desempeño, formación y bienestar

- Talento humano o el jefe fija hasta cuatro objetivos con pesos que suman 100 %. El jefe califica
  cada objetivo de 1 a 5; la nota es el promedio ponderado. El colaborador la acepta con un
  comentario opcional. Una evaluación por colaborador y periodo.
- Formación (código FOR-AAAA-NNNN): capacitación, inducción, reinducción o bienestar, con sus
  convocados; después, asistencia y calificación de 1 a 5 por persona y la lista firmada.

## Bienestar y formación (B53, paso 3)

- **Cartelera** (`hr_board_posts`): interna y con sesión. Clases: actividad, beneficio, aviso y campaña. Sale y se retira sola según sus fechas de Colombia. Terminarla a mano la quita enseguida y ya no se edita. No lleva datos de una persona.
- **Actividad con «Asistiré»**: es una formación de clase bienestar (`hr_trainings`, código FOR) con `origin = 'board'`, lugar y cupos. La lista es la de siempre, `hr_training_attendance`: cancelar retira la fila (`deleted_at`) y volver a inscribirse la recupera. La asistencia se registra, y la actividad se cancela, con las rutas de formación que ya existían. «Desempeño y formación» y Mi espacio no la muestran.
- **Entidades** (`hr_training_partners`): un tercero ya registrado, una sola vez. Estados: en conversación y convenio vigente, que exige PDF y fecha final. «Vencido» no se guarda: sale de la fecha.
- **Cursos** (`hr_course_offers`): se publican y se cierran. «En convenio» se dice solo mientras el convenio esté vigente. Cerrar no cambia lo ya inscrito.
- **Inscripciones** (`hr_course_enrollments`): solicitada, inscrita, certificado por revisar, terminada, rechazada o cancelada. Una viva por persona y curso. Rechazar y devolver el certificado llevan motivo.
- **Inscripción en la entidad**: «Ya me inscribí» la deja inscrita sin confirmación y no toma cupo aquí, porque los cupos los lleva la entidad. ARZA ONE no le envía datos de nadie.
- **Cupos**: se toman por turnos y la base impide pasar del límite. La solicitud lo reserva; el rechazo o la cancelación lo devuelve.
- **Certificado**: lo abren la persona y Talento humano, y cada enlace queda registrado.
- **Titular de los datos**: la entrega incluye sus cursos y actividades. La supresión los conserva con la historia laboral.

Migración `20270102000000_hr_wellbeing_and_courses`. Permiso nuevo: `hr.wellbeing.manage` (Talento humano), para la cartelera. Cursos, inscripciones y entidades usan `hr.training.manage`; el colaborador usa `hr.employee.read`.

## Capacitaciones internas (B53, pasos 5 a 8)

- **Es la misma formación** (`hr_trainings`, código FOR) con `origin = 'internal'`. El código se asigna con el borrador: uno descartado deja un número sin publicar.
- **Quién carga:** un jefe, a su línea; quien tenga `hr.training.company`, también a toda la compañía. El alcance sale del cargo principal de quien carga y baja todos los niveles del organigrama, también por cargos vacantes o inactivos. Se calcula en cada consulta y en cada escritura.
- **Alcance:** equipo directo, todo el equipo, un área con las que tiene dentro, personas escogidas o toda la compañía. Quien la carga no se cuenta.
- **A su ritmo**, con plazo: quién la recibe se calcula en vivo y la fila de la persona nace cuando abre el primer material. **Con fecha y hora:** los convocados quedan fijos al publicar y la asistencia exige soporte, desde el día de la sesión.
- **Etapas:** borrador (solo lo ve quien lo carga), publicada y cerrada; cancelar lleva motivo. Publicar exige material y cinco preguntas. Cerrar fija la lista de personas.
- **Recordatorio:** `last_reminder_at` guarda el último; se permite uno por día de Colombia, solo a quien la cargó.
- **Vencida** se muestra, pero no bloquea hasta que la cierren.
- **Material** (`hr_training_materials`): PDF, imagen, Word, Excel o un enlace https. Lo abren quien la recibe, quien la cargó y Talento humano, con enlaces de cinco minutos.
- **Cuestionario** (`hr_training_questions`, `hr_training_attempts`): seis clases, cada una vale completa o no vale, de 1 a 3 puntos. Las preguntas cambian solo en borrador. Cada intento guarda el orden mostrado, las respuestas, los puntos y la nota en porcentaje; un índice único permite uno abierto por persona. `extra_attempts` suma los que habilita quien la cargó.
- **Tiempo:** `expires_at` lo pone el servidor. Vencido, se califica con lo guardado, al consultarlo o en la pasada del worker (`hr.training-work`, cada 30 segundos).
- **Informe:** `final_figures` guarda el informe completo al cerrar y `report_file_id` su PDF, que genera el worker. Desde entonces no cambia. Las respuestas de cada persona las ven ella, quien la cargó y Talento humano.
- **Pantallas** (paso 8): cada respuesta se guarda al cambiarla. Sin señal queda en la pestaña del navegador (`sessionStorage`, solo los identificadores de ese intento) y se borra al guardarse. El reloj usa `seconds_left`, que calcula el servidor.
- **Notas:** las ven la persona, quien cargó la capacitación y Talento humano. No generan sanciones, desempeño ni novedades.
- **Titular de los datos:** la entrega incluye sus capacitaciones con su nota. La supresión las conserva con la historia laboral.

Migraciones `20270104000000_hr_internal_trainings` y `20270106000000_hr_training_work` (políticas de lectura y función para el worker). Permiso nuevo: `hr.training.company` (Calidad, SST, Talento humano y Dirección). El jefe y el colaborador usan `hr.employee.read`; el equipo lo define el organigrama.

## Proceso disciplinario (información restringida)

Artículo 115 del CST, modificado por el artículo 7 de la Ley 2466 de 2025 (B51, E6.1, decisiones
45 a 53 y 56). Los textos de la citación y la decisión los aprobó el propietario; no los validó un
abogado.

- Solo Talento humano (`hr.disciplinary.manage`). Código DIS-AAAA-NNNN.
- **Faltas del reglamento** (`hr_disciplinary_faults`): artículo y numeral, texto, gravedad (leve,
  grave, gravísima) y sanciones previstas (llamado de atención, suspensión, terminación). Un
  artículo no se repite; una falta inactiva no se imputa.
- Pasos en orden: apertura con los hechos → **citación** (comunicación formal de apertura con
  fecha, hora y lugar de la diligencia, faltas imputadas y pruebas) → **notificación** → diligencia
  → **decisión motivada**.
- **Término**: la diligencia queda al menos 5 días hábiles completos después de la notificación
  (regla laboral `disciplinary_notice_days`, mínimo 5). Citar de nuevo exige notificar de nuevo.
- **Notificación**: el colaborador confirma en Mi espacio que recibió la citación (solo cuando su
  PDF ya existe), o Talento humano registra la entrega impresa con el recibido firmado.
- **Pruebas** (`hr_disciplinary_evidence`): de la empresa al citar, del colaborador con sus
  descargos o en la diligencia. Ambas partes las ven y descargan; cada descarga queda auditada.
- **Diligencia**: descargos verbales con acta firmada, escritos (enviados desde Mi espacio hasta el
  día citado) o inasistencia con constancia firmada; se registran los representantes sindicales y
  los ajustes razonables.
- **Decisión**: marca las faltas probadas (`hr_disciplinary_case_faults`) y solo impone una sanción
  prevista para ellas (art. 114); sin faltas probadas, archivo. Suspensión de hasta 8 días la
  primera vez y hasta 60 con una sanción anterior (art. 112), desde el día siguiente al término de
  5 días hábiles para impugnar.
- **Documentos**: el worker genera en PDF la citación (FT-GTH-001) y la decisión
  (`citation_pdf_status`, `decision_pdf_status`); la API deja el documento armado en el
  almacenamiento privado y el worker solo lo convierte, sin la llave de cifrado.
- Hechos, descargos, defensa escrita, representantes, ajustes y motivación van **cifrados** en la
  base. Ver el caso completo queda registrado en la auditoría (`hr.disciplinary.read`); nada de
  esto sale en exportaciones.
- El colaborador recibe un aviso de citación sin el contenido y, en **Mi espacio**, ve la
  citación, las faltas, las pruebas y la decisión de su caso (no el resumen de los descargos
  verbales). Su consulta también queda registrada.
- Auditoría: `hr.disciplinary.fault_create`, `fault_update`, `cite`, `notify`, `defense`,
  `hearing`, `decide`, `read`, `read_own`, `citation_render` y `decision_render`.

### Impugnación (B51, E6.2, decisión 55)

- El colaborador impugna la decisión de una sanción (no un archivo) desde **Mi espacio**, una sola
  vez y hasta el quinto día hábil después de la decisión, con sus argumentos (cifrados) y pruebas
  nuevas. Mientras está pendiente, la sanción no se aplica y no cuenta como sanción anterior.
- La resuelve la **Dirección** con el permiso restringido `hr.disciplinary.review`, en
  `/app/talento-y-sst/impugnaciones`. Quien decidió el caso (`decided_by`) nunca la resuelve; la
  base lo impide (`review_check`). Los casos decididos antes de la E6.2 no tienen `decided_by`.
- La respuesta motivada **confirma**, cambia por una sanción **más leve** o **revoca** (archivo);
  nunca agrava. Si queda una suspensión, empieza después del día de la respuesta.
- Columnas nuevas del caso: `appeal_status` (sin impugnar, pendiente, resuelta), `appeal_encrypted`,
  `appealed_on`, `appealed_decision`, `appealed_suspension_days`, `review_outcome`,
  `review_reasoning_encrypted`, `reviewed_on`, `reviewed_by`, `review_pdf_status` y
  `review_file_id`. El worker genera la respuesta en PDF.
- Auditoría: `hr.disciplinary.appeal`, `review` y `review_render`.

### Memorando de instrucción (B51, E6.2, decisión 54)

- Talento humano (`hr.disciplinary.manage`) emite un memorando con asunto e instrucción; código
  MEM-AAAA-NNNN; tabla `hr_disciplinary_memos` con `tenant_id`, seguridad por fila y su política de
  borrado. **No es una sanción**: no imputa faltas ni cuenta como antecedente; si hay una falta, se
  abre un proceso disciplinario.
- Asunto, texto y respuesta van cifrados. El worker genera el PDF (FT-GTH-001); el colaborador lo
  ve en **Mi espacio** cuando está listo, confirma la lectura y puede responder una vez.
- Auditoría: `hr.disciplinary.memo_issue`, `memo_read`, `memo_read_own`, `memo_ack`, `memo_reply` y
  `memo_render`.
- Aviso `hr_disciplinary_update` (sin el contenido): memorando emitido, impugnación presentada (a
  la Dirección, sin quien decidió) y respuesta a la impugnación (al colaborador). Migración
  `20261216000000_hr_disciplinary_memos_appeals`.

## Retiro y paz y salvo

- Talento humano registra motivo y último día laborado. La lista de chequeo reparte:
  devolución de activos y paz y salvo financiero (Administrativo y financiero), examen de egreso
  (SST), liquidación enviada a nómina, entrevista de retiro y certificado laboral (Talento humano).
  Cada responsable recibe un aviso y marca su ítem en **Mi espacio**.
- Los activos por devolver vienen de Activos; su ítem no se marca mientras quede alguno.
- Al terminar el último día (medianoche, trabajo diario de las 0:05) la cuenta queda **inactiva**
  y se cierran todas sus sesiones; si el último día ya pasó al registrarlo, ocurre en el acto. El
  colaborador queda «Retirado», se anota la novedad `RETIRO` y se emite `employee.terminated`.
- Se anula solo mientras la cuenta sigue activa. El **paz y salvo** se emite con la lista
  completa, sin activos y con la cuenta ya desactivada.

## Mi espacio y Mi equipo

- **Mi espacio**: datos laborales, banda salarial (nunca el valor), descarga del contrato
  firmado, saldo de vacaciones, solicitudes, horas extras, evaluaciones, formación, novedades,
  citaciones y tareas de inducción o retiro a cargo (decisiones 11 y 12).
- **Mi equipo**: el equipo directo con su saldo, las ausencias y horas extras por decidir y las
  evaluaciones por calificar.

## Tablas y avisos

Tablas: `hr_leave_requests`, `hr_overtime`, `hr_payroll_periods`, `hr_payroll_novelties`,
`hr_performance_reviews`, `hr_trainings`, `hr_training_attendance`, `hr_disciplinary_cases` y
`hr_offboardings` (migración `20261117000000_hr_novelties_performance_offboarding`), todas con
`tenant_id` y seguridad por fila. Avisos nuevos: `hr_leave_update`, `hr_overtime_update`,
`hr_review_update`, `hr_disciplinary_notice` y `hr_offboarding_task`. Motivo nuevo de cierre de
sesión: `offboarding`.
