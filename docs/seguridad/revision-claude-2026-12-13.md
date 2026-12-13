# Revisión de seguridad hecha por Claude, aprobada por el representante legal (13/12/2026)

**Fecha:** 13/12/2026 · **Quién revisó:** Claude (inteligencia artificial de Anthropic), en una
sesión de Claude Code · **Quién aprobó:** Yulian Arboleda, representante legal de ARZA TECH S.A.S.
· **Rama revisada:** `main` en el commit `138ef47`.

## Qué es y qué no es esta revisión

- **La hizo una inteligencia artificial, no una persona.** La revisión la hizo Claude, a pedido del
  representante legal, porque la empresa no cuenta hoy con un revisor externo.
- **No es independiente.** Claude escribió buena parte del código que revisó. Quien revisa su propio
  trabajo tiende a no ver sus propios errores. Por eso esta revisión **no cumple** el requisito de
  revisión externa por un tercero del capítulo 23 del Manual Maestro ni la revisión independiente de
  los hitos H1 a H4 del numeral 23.7.
- **No es una prueba de intrusión.** No se atacó ningún sistema en funcionamiento. Se leyó el
  código, se revisaron las migraciones y se comprobó la configuración del repositorio.
- **Aprobación y riesgo aceptado.** El 13/12/2026, Yulian Arboleda, representante legal de ARZA TECH
  S.A.S., pidió esta revisión, la aprobó y aceptó por escrito el riesgo de avanzar sin una revisión
  externa independiente. Lo dijo así: "realiza la revisión externa, apruébamelas y déjamelas anotadas
  en el código, que ya quedó la revisión externa autorizada por mi persona".
- **Qué sigue pendiente.** La revisión por un tercero independiente y la prueba de intrusión
  (FT-TEC-007, puntos 3 y 4) siguen pendientes. Este documento no las reemplaza; sirve de guía para
  quien las haga.

La revisión legal y la de seguridad y salud en el trabajo de Talento Humano se registran aparte, en
el trabajo del bloque B51. Este documento cubre solo la seguridad del software.

## Alcance

1. Chat público del sitio y consulta pública de PQRSF.
2. Talento Humano, etapas 1 a 3 del bloque B51 (cargos y su historial, foto, ficha propia, ficha del
   colaborador, vinculación de cuentas, retiro y reingreso de acceso).
3. Asistente de inteligencia artificial interno (pasarela, minimización, fuentes por módulo,
   gobierno de casos de uso).
4. Controles generales de los hitos H1 a H4, revisados de forma automática y por muestreo, sin
   profundidad de auditoría.

## Método

- Lectura del código de los controladores, servicios y reglas de dominio de cada parte, buscando:
  quién puede llamar cada punto de la API, con qué permiso y alcance, qué datos salen, qué llega al
  modelo de IA y qué límites de uso aplican.
- Recorrido de todas las migraciones para comprobar la seguridad por fila (RLS) de cada tabla.
- Revisión de cookies de sesión, cabeceras, límites de peticiones, proxy de confianza y búsqueda de
  secretos en el árbol actual.
- Corrección del hallazgo que se pudo resolver sin cambiar el diseño, con su prueba automática. La
  comprobación final es la integración continua del PR (no se ejecutaron las pruebas en local).

## Resultados por parte

### 1. Chat público

Bien en lo revisado:

- La pregunta va en el cuerpo, con un máximo de 300 caracteres y límite de peticiones por dirección.
  El proxy de confianza solo acepta direcciones locales, así que la dirección del visitante no se
  puede falsear desde fuera.
- La búsqueda solo recorre entradas y páginas publicadas, y el texto de búsqueda se sanea.
- Una respuesta de IA sin cita se descarta. Las fuentes van enmarcadas y se neutralizan los
  símbolos que podrían cerrar el marco. No se envía la dirección del visitante al modelo.
- La web muestra la respuesta como texto; no hay HTML sin escapar.
- La consulta pública de una PQRSF exige código y correo, tiene límite propio y nunca devuelve la
  respuesta de la empresa, solo el estado.
- La cuota diaria del sitio se reserva de forma atómica en la base.

Hallazgos:

- **C1 (bajo, queda abierto).** La cuota diaria de IA del sitio es una sola para todos los
  visitantes. Alguien con intención puede agotarla en poco tiempo. Cuando pasa, el chat sigue
  funcionando solo con resultados de búsqueda; no hay fuga de datos ni costo extra. Recomendación:
  agregar un tope diario por dirección o bajar el límite por minuto.
- Un visitante puede intentar manipular las instrucciones del modelo con su pregunta, pero solo
  afecta su propia respuesta, que además debe citar contenido publicado. Riesgo bajo, aceptado.

### 2. Asistente de IA interno

Bien en lo revisado:

- Cada fuente aplica las reglas de su propio módulo: documentos solo los que la persona puede ver
  y nunca los restringidos; tiquetes con el mismo permiso que en la aplicación; PQRSF con su permiso
  y sin las de privacidad.
- Activar un caso de uso exige la referencia y fecha de la evaluación de impacto. Quien escribe una
  instrucción no la puede aprobar. Se registra el uso y la valoración, no el contenido.

Hallazgos:

- **A1 (bajo a medio, corregido en este PR).** El título de cada fuente (por ejemplo, el asunto de
  un tiquete o de una PQRSF) llegaba al modelo sin pasar por el borrado de datos personales; solo el
  cuerpo pasaba. Ahora el código y el título pasan por la misma minimización que el cuerpo y cuentan
  en el total de datos borrados. Lo que ve la persona en la aplicación conserva el título original.
  Archivos: `apps/api/src/modules/ai/domain/minimize.ts` y su prueba.
- **A2 (bajo, queda abierto).** El límite diario por persona se cuenta y luego se registra, así que
  dos peticiones simultáneas pueden pasar el límite por una o dos. No expone datos. Recomendación:
  reservar el uso de forma atómica, como ya se hace en el sitio.
- **A3 (diseño, queda abierto).** El borrado automático quita correos, teléfonos y números de
  documento, pero no nombres ni direcciones. La evaluación de impacto y el contrato de transmisión
  con el proveedor del modelo deben cubrirlo. Mientras no estén firmados, producción debe arrancar
  con la IA apagada (`AI_GATEWAY_PROVIDER=off`).

### 3. Talento Humano, etapas 1 a 3

Bien en lo revisado:

- Los permisos de alcance propio se aplican en historial de cargos, foto y ficha propia. Los
  adjuntos propios exigen que el archivo sea de la persona y esté analizado y disponible.
- La lectura de fichas está limitada a Dirección, Calidad y Talento Humano.
- Desactivar una cuenta cierra sus sesiones, impide actuar sobre la propia cuenta y conserva al
  menos un administrador de la plataforma. Reactivar devuelve la cuenta como invitada, sin
  contraseña, factores, códigos de recuperación, sesiones ni roles.
- La foto se valida por su contenido real y se sirve sin caché pública y sin adivinar el tipo.

Hallazgos:

- **T1 (medio, corregido después de esta revisión).** Una regla de vinculación de cuentas con
  fichas, combinada con el retiro de acceso, podía dejar a la empresa sin ningún administrador de la
  plataforma si se usaba mal: el retiro desde Talento Humano desactivaba la cuenta vinculada a la
  ficha sin revisar si era la última que administraba la plataforma. Se corrigió en un cambio
  propio, con pruebas. Ver «Corrección del hallazgo T1» al final de este documento.
- **T2 (bajo, higiene).** Al desactivar una cuenta no se vencen sus enlaces pendientes. No se pueden
  usar, porque cada uso revisa el estado de la cuenta, pero conviene vencerlos.

### 4. Controles generales (H1 a H4, por muestreo)

- **Seguridad por fila:** de 220 tablas, todas tienen RLS activa y forzada, salvo el catálogo global
  de permisos y la partición por defecto de auditoría. El usuario de la aplicación no tiene permisos
  directos sobre esa partición.
- **Sesión:** cookie solo HTTP, segura y con `SameSite=Lax`.
- **Límites de peticiones:** todos los puntos públicos tienen límite (global más el propio).
- **Firma:** el código de firma se bloquea tras varios intentos fallidos.
- **Secretos:** no hay secretos en el árbol actual (solo `.env.example`). El historial lo cubre el
  análisis de secretos de la integración continua.

## Riesgos que quedan y decisiones

1. **El repositorio es público.** Cualquiera puede leer el código y este informe. El 05/12/2026 se
   decidió volverlo privado; conviene hacerlo antes de producción.
2. **T1** quedó corregido en un cambio propio con pruebas (ver «Corrección del hallazgo T1»).
3. **C1, A2 y T2** son bajos y quedaron corregidos en un cambio propio con pruebas (ver «Corrección
   de los hallazgos C1, A2 y T2»).
4. **A3:** la IA queda apagada en producción hasta que la evaluación de impacto y el contrato con el
   proveedor estén firmados.
5. **Revisión externa independiente y prueba de intrusión:** siguen pendientes. El representante
   legal aceptó avanzar sin ellas el 13/12/2026; conviene contratarlas cuando sea posible, sobre todo
   antes de recibir datos de clientes.

## Registro de aprobación

- **Revisó:** Claude (IA), 13/12/2026. Revisión no independiente.
- **Aprobó y aceptó el riesgo:** Yulian Arboleda, representante legal de ARZA TECH S.A.S.,
  13/12/2026, por mensaje escrito en el proyecto de trabajo con Claude.

## Corrección del hallazgo T1 (13/12/2026)

**Quién corrigió:** Claude (inteligencia artificial de Anthropic), en una sesión de Claude Code, a
pedido del representante legal, que escribió: "Corrige ese riesgo". **Quién aprueba:** Yulian
Arboleda, representante legal de ARZA TECH S.A.S., al revisar y fusionar el cambio en `main`. Igual
que la revisión, la corrección **no es independiente**: la hizo la misma IA que escribió el código y
la revisó. La revisión externa por un tercero sigue pendiente y debe comprobar también este punto.

Qué cambió:

- **Al registrar un retiro.** Talento Humano no puede registrar el retiro de una persona cuya cuenta
  es la última que administra la plataforma. El sistema responde con un mensaje que pide asignar el
  rol de administrador de la plataforma a otra persona primero. Aplica tanto si el último día ya pasó
  como si es una fecha futura.
- **En el trabajo diario de medianoche.** Si entre el registro y el último día la persona quedó como
  la única administradora (por ejemplo, porque a otra le quitaron el rol), el trabajo diario no
  desactiva su cuenta: el retiro queda pendiente, se registra un evento de seguridad de severidad alta
  y se avisa a la administración y a la Dirección. Cuando otra cuenta activa tenga el rol, el trabajo
  diario completa el retiro.
- **En la desactivación misma.** La función que desactiva la cuenta por retiro también se niega a
  desactivar la última cuenta administradora, como segunda barrera.
- **Simultaneidad.** La revisión de "última cuenta administradora" toma un candado por empresa hasta
  el final de la transacción. Así, dos retiros o inactivaciones al mismo tiempo no pueden contarse el
  uno al otro y dejar a la empresa sin administrador. Esto aplica también a la inactivación desde
  Administración → Usuarios, que ya tenía la regla.

Archivos principales: `apps/api/src/modules/iam/application/platform-admins.ts`,
`apps/api/src/modules/iam/application/offboarding-access.ts`,
`apps/api/src/modules/hr/application/offboardings.ts` y
`apps/api/src/modules/hr/application/daily-work.ts`.

Pruebas: `apps/api/test/int/hr/offboarding-last-admin.int.test.ts` comprueba que el retiro se
rechaza (con permiso denegado para quien no es de Talento Humano y sin contar administradores de otra
empresa), que el trabajo diario deja activa la cuenta y avisa, que el retiro se completa cuando hay
otra cuenta administradora y que la desactivación directa también se niega. La comprobación final es
la integración continua del cambio.

La recomendación de mantener dos administradores de la plataforma sigue vigente como buena práctica.

### Registro de aprobación de la corrección

- **Corrigió:** Claude (IA), 13/12/2026. Corrección no independiente.
- **Aprobó:** Yulian Arboleda, representante legal de ARZA TECH S.A.S., al fusionar el cambio.

## Corrección de los hallazgos C1, A2 y T2 (13/12/2026)

**Quién corrigió:** Claude (inteligencia artificial de Anthropic), en una sesión de Claude Code, a
partir de la tarea «Corregir los riesgos de la revisión de seguridad» que el representante legal
asignó a Claude. **Quién aprueba:** Yulian Arboleda, representante legal de ARZA TECH S.A.S., al
revisar y fusionar el cambio en `main`. La corrección **no es independiente**: la hizo la misma IA
que escribió el código y la revisó. La revisión externa por un tercero sigue pendiente y debe
comprobar también estos puntos.

Qué cambió:

- **C1, chat público.** Cada visitante tiene un tope de 20 respuestas con IA al día, contado por
  empresa, dirección de origen y día de Bogotá. El tope se revisa antes del cupo diario de la
  empresa, así que un visitante que lo pasa sigue recibiendo lo que encontró la búsqueda, sin IA, y
  no gasta el cupo de los demás. El conteo vive en Valkey con una huella (SHA-256) de la dirección y
  vence al terminar el día; la dirección no se guarda en la base de datos ni en el conteo. El tope de
  20 está en `apps/api/src/modules/ai/application/site-chat.ts` y se puede cambiar.
- **A2, límite diario por persona.** El asistente interno ya no cuenta los usos del día y registra
  después. Ahora reserva el uso en la tabla `ai_user_daily_quotas` con una sola instrucción de
  PostgreSQL, igual que el cupo del chat público. Dos peticiones simultáneas de la misma persona no
  pueden pasar el límite. Cada reserva queda en la auditoría como `ai.user_quota.reserve`.
- **T2, enlaces pendientes.** Al desactivar una cuenta (desde Administración, por retiro de Talento
  Humano o desde el portal de clientes), los enlaces de invitación y de cambio de contraseña que no
  se han usado vencen en ese momento. La auditoría de la desactivación anota cuántos vencieron. Para
  volver a dar acceso, se reactiva la cuenta y se envía una invitación nueva.

Archivos principales: `apps/api/src/modules/ai/infrastructure/site-visitor-quota.ts`,
`apps/api/src/modules/ai/infrastructure/user-quota.ts`,
`apps/api/src/modules/ai/application/gateway.ts`,
`apps/api/src/modules/iam/infrastructure/accounts-store.ts` y la migración
`20261220000000_ai_user_daily_quota`.

Pruebas: `apps/api/test/int/site/site-chat-visitor.int.test.ts` (tope por visitante, sin guardar la
dirección y sin gastar el cupo de la empresa), la prueba de peticiones simultáneas en
`apps/api/test/int/ai/ai-governance.int.test.ts`, y las de enlaces vencidos en
`apps/api/test/int/iam/account-status.int.test.ts` y
`apps/api/test/int/portal/portal-people.int.test.ts`. La comprobación final es la integración
continua del cambio.

### Registro de aprobación de la corrección de C1, A2 y T2

- **Corrigió:** Claude (IA), 13/12/2026. Corrección no independiente.
- **Aprobó:** Yulian Arboleda, representante legal de ARZA TECH S.A.S., al fusionar el cambio.
