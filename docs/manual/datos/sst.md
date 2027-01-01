# Seguridad y salud en el trabajo · B37

El módulo M13 ejecuta y evidencia el SG-SST (ficha 17.14). En la web está en **Talento y SST › Seguridad y salud**; cada colaborador lo usa desde **Mi espacio** y reporta en **Mi espacio › Reportar a SST** (`/app/mi-espacio/reportar`). Nunca se registran diagnósticos.

## Tablas

| Tabla | Para qué |
| --- | --- |
| `sst_hazards` | Matriz de peligros con la GTC 45. La base verifica NP = ND × NE, NR = NP × NC y el nivel I a IV. |
| `sst_work_plan_items` | Plan anual. Una actividad solo queda hecha con su evidencia (`evidence_file_id`). |
| `sst_incidents` | Incidentes y accidentes (`SST-AAAA-NNNN`). El accidente lleva `arl_due_on`: dos días hábiles después del hecho, con el calendario de festivos. |
| `sst_investigations` · `sst_investigation_actions` | Equipo, causas, conclusión y acciones con responsable y fecha. Las acciones viven aquí hasta que exista Calidad (B38). |
| `sst_unsafe_reports` | Actos y condiciones inseguras (`RPT-AAAA-NNNN`). |
| `sst_inspections` | Inspecciones de instalaciones, emergencias y puesto en casa, con las respuestas de su lista de chequeo. |
| `sst_medical_exams` | Concepto de aptitud, restricciones cifradas y próxima fecha. |
| `sst_ppe_deliveries` | Entregas de elementos de protección y la confirmación del colaborador. |
| `sst_hazard_positions` · `sst_hazard_sites` | Cargos expuestos a cada peligro y, si se indican, las sedes donde aplica (B51, E7.1). |
| `sst_position_ppe` | Elementos de protección que necesita cada cargo: cantidad y meses de renovación (B51, E7.1). |
| `sst_committee_members` · `sst_committee_minutes` | Integrantes del COPASST (o Vigía) y del Comité de Convivencia; actas con el resumen cifrado. |
| `sst_coexistence_complaints` | Quejas de convivencia (`CCL-AAAA-NNNN`) con los hechos y la gestión cifrados. |
| `sst_standards_assessments` | Un registro por estándar y año de la autoevaluación (Resolución 0312 de 2019). |
| `sst_break_programs` · `sst_break_materials` | Versiones del programa de pausas activas y su material, con la fuente (B53). |
| `sst_breaks` | Pausas de cada colaborador: hora del servidor, minutos, si cuenta y el cargo, el área y la sede de ese día. No guarda nombre ni documento. Una sola en curso por persona. |
| `sst_break_adjustments` | Lo que alguien prefiere evitar, cifrado, y la rutina que SST le asignó. |

Todas llevan `tenant_id` y RLS. Las de pausas activas las crea la migración `20261231000000_sst_active_breaks`. Las demás las crea la migración `20261121000000_sst_safety_and_health`; las tres del B51 (E7.1), la migración `20261217000000_sst_position_risks_ppe`, que también agrega `hr_employees.site_id`. Quitar un cargo o una sede de un peligro, o un elemento de un cargo, marca la fila como borrada (`deleted_at`) y queda en la auditoría.

## Reglas

- **Reporte desde el celular.** Pide tres datos (qué pasa, dónde y una foto opcional) y en un accidente, quién se lesionó. La foto se sube a Archivos y solo se usa cuando el antivirus la deja «Disponible». El reporte no es anónimo, pero solo lo ve SST. SST recibe el aviso `sst_report_received`.
- **ARL.** Solo los accidentes se reportan a la ARL. SST recibe la alerta `sst_arl_due` al reportarse el accidente y cada día a las 6:00 hasta que registra la fecha y el radicado del FURAT. Un accidente sin ese reporte no se cierra.
- **Investigación.** El incidente pasa por reportado → en investigación → con plan de acción → cerrado. El plan exige causas inmediatas, causas raíz y al menos una acción. Cada responsable recibe el aviso `sst_task_assigned` y ve su acción en Mi espacio. El incidente se cierra cuando todas las acciones están hechas.
- **Matriz de peligros.** Usa la GTC 45: SST elige los niveles de deficiencia, exposición y consecuencia, y la plataforma calcula el nivel de riesgo y su aceptabilidad. Los valores están por validar con el profesional de SST con licencia.
- **Plan anual.** Muestra el cumplimiento del año (hechas sobre el total) y el cumplimiento a la fecha (hechas sobre las que ya vencieron; sin nada vencido, 100 %). El responsable de una actividad vencida recibe un aviso.
- **Inspecciones.** Las listas de chequeo son los catálogos `sst_check_facility`, `sst_check_home` y `sst_check_emergency`, y se editan en Administración › Catálogos. Cada respuesta guarda la pregunta tal como estaba ese día. En la autoinspección del puesto en casa no se pide la dirección exacta.
- **Salud.** Solo se guarda el concepto (apto, apto con restricciones, aplazado o no apto), las restricciones y la próxima fecha (Resolución 2346 de 2007). Las restricciones van cifradas con `FIELD_ENCRYPTION_KEY`, no salen en la lista ni en la auditoría, y cada consulta queda registrada (`sst.medical.read`, `sst.medical.read_own`).
  - Las ven SST y la propia persona.
  - SST recibe el aviso `sst_exam_due` una vez, 30 días antes de la próxima evaluación.
  - El examen de ingreso da por hecha la tarea de inducción «evaluación médica» de Talento humano, y el de egreso, el ítem del retiro.
- **Elementos de protección.** El catálogo es `sst_ppe_items`. SST registra la entrega y el colaborador confirma el recibo desde Mi espacio.
- **Riesgos por cargo (B51, E7.1, decisiones 57 y 58).** Cada peligro de la matriz indica los cargos expuestos (al menos uno) y, si se quiere, las sedes donde aplica; sin sedes, aplica en todas. Los peligros registrados antes del B51 no tienen cargos: SST debe completarlos. A una persona le aplican los peligros de sus cargos vigentes (principal y adicionales) en su sede de trabajo; si Talento Humano no ha indicado la sede, le aplican los de todas las sedes. SST recibe los cargos y la sede de Talento Humano por su interfaz y nunca lee las tablas `hr_` (decisión 63).
- **EPP por cargo (B51, E7.1, decisiones 59 y 60).** SST define para cada cargo los elementos del catálogo, la cantidad y cada cuántos meses se renuevan (vacío: no se renueva). Si dos cargos de la persona piden el mismo elemento, manda la mayor cantidad y la renovación más frecuente. El estado sale de la última entrega de ese elemento: **pendiente de entrega** si nunca se le ha entregado; **por renovar** desde la fecha de la última entrega más los meses del periodo (si el mes no tiene ese día, el último día del mes); **entregado** en otro caso. SST consulta el estado de cada colaborador en Salud y protección antes de registrar una entrega, y la persona lo ve en Mi espacio junto con los peligros de su cargo.
- **Resumen de SST en la ficha (B51, E7.2, decisión 62).** Quien tiene `sst.read` abre a pedido, en la ficha de un colaborador activo, sus peligros con el nivel de riesgo, el estado de sus elementos de protección, la tarea de inducción en SST (fecha, si se hizo y si tiene soporte) y la última y la próxima evaluación médica. El concepto de aptitud y las restricciones solo llegan con `sst.medical.read`, y esa consulta queda registrada (`sst.medical.read`). El resumen nunca muestra incidentes ni quejas. SST lee la inducción por la interfaz de Talento Humano (`sstInductionOfEmployee`).
- Los valores de la GTC 45 y las listas de EPP por cargo deben validarse con el profesional de SST con licencia.
- **Comités.** SST registra a los integrantes y sus periodos; el periodo incluye su último día.
  - Las actas del COPASST las ven sus integrantes y quien tiene `sst.committee.read`.
  - Las actas y las quejas del Comité de Convivencia solo las ven y gestionan sus **integrantes vigentes**. Ningún rol da ese acceso: ni SST, ni la Dirección, ni el administrador lo tienen si no integran el comité.
  - Cada lectura de lo de Convivencia queda registrada.
  - El aviso `sst_complaint_received` no lleva el contenido de la queja.
- **Estándares mínimos.** La tabla de 60 estándares con sus pesos suma 100 puntos (`packages/contracts/src/sst/standards-table.ts`). «Cumple» y «No aplica» con justificación suman el peso; «No cumple» exige una acción de mejora y suma 0. Menos de 60 puntos es crítico; de 60 a 85, moderadamente aceptable; más de 85, aceptable. La tabla está por validar contra RE-SST-003.
- **Pausas activas (B53).** Son tiempo de trabajo: no tocan horas, ausencias ni nómina.
  - La persona sale de la sesión y la hora, del servidor. No se registra por otro ni en días anteriores.
  - Cuenta si dura al menos el mínimo del programa. La corta se guarda, pero no suma. Lo que estuvo detenida no suma. La que no se termina en una hora se descarta.
  - «Ya la hice» termina en ese momento y no puede cruzarse con otra pausa ni haber empezado ayer.
  - Cumplimiento: pausas que cuentan, con tope por persona y día, sobre las programadas. Cada día se mide con el programa que regía. No se programan pausas en festivos, días fuera del programa ni a quien tiene un permiso aprobado. Sin nada programado no hay porcentaje.
  - Nadie borra una pausa: SST la anula con motivo y deja de contar.
  - De un permiso, Talento Humano solo responde «ausente», sin tipo ni motivo.
  - En «Pedir otra rutina» se escoge de una lista, sin motivo ni texto libre. Lo ven la persona y SST, y cada consulta de SST queda registrada (`sst.break_adjustment.read`) sin decir qué se escogió.
  - Los tipos y lo que se puede evitar son los catálogos `sst_break_types` y `sst_break_avoid`.
  - No hay programa ni material inicial: los carga SST.
  - Recordatorio: si el programa lo pide, a la hora sugerida avisa en la campanita a quien le falte la pausa. No llega por correo ni a quien está ausente o ya va al día. `reminded_at` evita repetirlo. La función `sst_tenants_with_break_reminders()` dice al worker qué empresas lo usan.
  - Reporte RE-SST-002: un mes, con las mismas filas y estados del registro en pantalla. Un mes terminado y con pausas puede quedar como evidencia de una actividad pendiente del plan anual; pide también `sst.plan.manage`.

## Acceso

| Permiso | Quién lo tiene | Para qué |
| --- | --- | --- |
| `sst.read` | Dirección, Calidad, Talento humano, SST, Auditor | Ver el módulo, sin datos de salud ni de convivencia |
| `sst.incident.report` (solo lo propio) | Todo colaborador y SST | Reportar, Mi espacio, quejas, actas (con la regla de integrantes) |
| `sst.hazard.manage` · `sst.plan.manage` · `sst.incident.investigate` · `sst.inspection.manage` · `sst.committee.manage` · `sst.ppe.manage` | SST | Gestionar cada parte |
| `sst.incident.close` · `sst.standards.manage` | SST | Cerrar incidentes y evaluar estándares |
| `sst.medical.read` · `sst.medical.manage` | SST | Conceptos de aptitud |
| `sst.break.manage` | SST | Pausas activas: registro con nombres, anulación, material, programa y ajustes |

Rutas del B53: `/v1/sst/me/breaks…` pide `sst.incident.report` y solo trata lo propio; `GET /v1/sst/breaks/summary` pide `sst.read` y responde cifras sin nombres; el resto de `/v1/sst/breaks…` pide `sst.break.manage`. El jefe inmediato no ve las pausas de su equipo.

Rutas del B51 (E7.1): `GET /v1/sst/position-ppe` y `GET /v1/sst/employees/{id}/ppe-status` piden `sst.read`; `POST /v1/sst/position-ppe`, `PATCH` y `DELETE /v1/sst/position-ppe/{id}` piden `sst.ppe.manage` (las dos últimas con `If-Match`). Auditoría: `sst.position_ppe.create`, `sst.position_ppe.update` y `sst.position_ppe.remove`; `sst.hazard.create` y `sst.hazard.update` registran además los cargos y sedes (`position_ids`, `site_ids`).

Ruta del B51 (E7.2): `POST /v1/sst/employees/{id}/summary` pide `sst.read` y responde 404 si la ficha no existe, no está activa o es de otra empresa. Se pide con `POST` porque, con `sst.medical.read`, la consulta queda en la auditoría.

Toda ruta que escribe deja su evento de auditoría en la misma transacción.

## Trabajo diario

El trabajo `sst.daily-work` corre a las 6:00 y recorre solo las empresas que tienen alertas pendientes: accidentes sin reportar, evaluaciones por vencer sin aviso y actividades del plan vencidas sin aviso.
