# Portal de clientes con el diseño de la plataforma empresarial

**Estado, 31/12/2026:** plan aprobado por el propietario, con P1 a P4 como se recomendaron. Las cuatro etapas están construidas en `feat/portal-clientes-c1` (solicitud 199), `-c2` (200), `-c3` (201) y `-c4` (202). Cada rama sale de la anterior y todas están en borrador, a la espera del visto bueno. C1, C2 y C3, con las verificaciones de GitHub en verde.

**Decisión del propietario (31/12/2026).** El portal queda con la misma dinámica, los mismos colores y las mismas animaciones de la plataforma empresarial. Reemplaza, de la etapa 8 de `mantenimiento-2026-12-29-botones-franja.md`, lo que decía que el portal conserva su encabezado claro, sus pestañas azules y sus ventanas, sin color de módulo. Los enlaces para clientes también pasan a llevar encabezado de color (agregado A4). Lo demás de ese documento sigue vigente.

**Guía visual:** boceto aprobado el 31/12/2026 (privado). Si el boceto y el código no coinciden en un dato, un texto o un campo, manda el código.

## Diagnóstico

Revisado en `main` `63a26e30`.

1. Lo descrito en el encargo sigue igual: `AppModule module="portal"` en `layout.tsx`, tres lugares que quitan el color y `hover-invert` en `OpenCard`.
2. Los nueve colores cumplen 4,5:1. El más bajo es Soporte, con 5,27. El azul de los enlaces da 5,39.
3. Al cambiar las claves, el color llega a los encabezados y ventanas de todo el portal desde C1, antes de rehacer cada pantalla.
4. El encabezado solo llega a los bordes si es lo primero de la página. Hoy `BackLink` va antes en las fichas de proyecto, solicitud y artículo; debe salir en C1.
5. El menú está atado a `navigation.ts` en cuatro archivos: `sidebar`, `mobile-navigation`, `navigation-list` y `app-breadcrumb`. Se separa el aspecto de la lista.
6. El nombre de la ficha en la ruta exige datos. Se leen de lo ya cargado, sin pedir nada; una consulta desde la barra saldría antes de aceptar los términos y la API la rechazaría.
7. En el primer ingreso la dirección puede ser la de cualquier sección. El color de Inicio depende de si aceptó los términos, no solo de la dirección.
8. Una tarjeta con relleno propio taparía el barrido, y la barra de avance desaparecería sobre su mismo color. `OpenCard` y `Progress` se ajustan juntos.
9. `RecordPath` oculta las franjas cuando el estado se sale del camino; para «Pausado» se usa `ProgressPath`, que las deja vacías.
10. Las pestañas de Soporte solo cargan la que está abierta. Al volver a una, sus datos se piden otra vez, y la búsqueda de Ayuda se perdería si no se guarda en la página.
11. La página de firma puede saber si la persona viene del portal por la página anterior que informa el navegador, sin guardar nada ni tocar la llave.
12. Nada del encargo exige tocar API, contratos, permisos ni textos legales.

## Qué del boceto no se construye

Además de lo que el encargo ya excluye («Ver como», «Propuesta», datos de ejemplo):

| En el boceto                                  | En el código                                           | Queda                                            |
| --------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------ |
| «Código» entre los datos del proyecto         | Sale solo si el proyecto no tiene descripción          | Como en el código                                |
| «Nombre» en «Lo que guardamos de usted»       | El nombre solo está en el campo que se corrige         | La marca de cambio pasa sobre ese campo          |
| Apariencia dentro del menú en celular         | Hoy no sale en celular; tampoco en la plataforma       | Como en el código                                |
| Empresa cliente en el menú lateral            | Está en la barra superior, desde 640 px                | Como en el código                                |
| Botón «Cancelar» en las ventanas              | No existe; se cierran con la X, con Escape o por fuera | Como en el código                                |
| Franjas de hitos cumplidos, todas al comienzo | Los hitos vienen en su orden                           | Una franja por hito, en su orden y con su estado |

## Plan por archivo

Ramas `feat/portal-clientes-c1` a `-c4`, cada una desde la anterior, con un PR en borrador. No se fusiona nada. Los cambios locales del propietario (`CLAUDE.md` y archivos sin seguimiento) no entran.

### C1. Colores, menú, barra superior y entrada

| Archivo                                                               | Cambio                                                                                                                         |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `packages/ui/src/styles/modules.css`                                  | Nueve claves `portal-*` en los grupos de cada tono y en el de texto azul noche. Sale `portal`; queda `enlaces`                 |
| `packages/ui/src/styles/surfaces.css`                                 | Sale `portal` de las dos exclusiones de ventanas                                                                               |
| `packages/ui/src/components/page-header.tsx`                          | Sale `portal` de `PLAIN_MODULES`                                                                                               |
| `packages/ui/src/components/structure.test.tsx`                       | El encabezado sencillo se exige en `enlaces` y `acceso`; se agrega una prueba de color para una clave del portal               |
| `components/app-shell/menu-link.tsx` (nuevo)                          | El enlace del menú, sacado de `navigation-list.tsx`: dirección, nombre, ícono y si es el actual                                |
| `components/app-shell/{sidebar,mobile-navigation,app-breadcrumb}.tsx` | El marco recibe la lista, el nombre del menú y el inicio. La plataforma lo usa con los mismos datos y clases de hoy            |
| `features/portal/portal-sections.ts`                                  | `portalModuleFor(dirección)`, sección actual, a dónde lleva «Volver» y partes de la ruta                                       |
| `features/portal/portal-shell.tsx` (nuevo)                            | Color, «Saltar al contenido», menú, barra, `arza-main` y `useModuleEntrance`. Sin aceptar los términos, usa `portal-inicio`    |
| `features/portal/portal-top-bar.tsx` (nuevo)                          | Lo que hoy muestra `PortalHeader`, «Volver», la ruta y «Abrir menú». En celular, una fila: menú, logo o «Volver», y la persona |
| `features/portal/portal-menu.tsx` (nuevo)                             | Las secciones de `PORTAL_SECTIONS` que el permiso deja ver, cada una con su color                                              |
| `features/portal/portal-queries.ts`                                   | Lectura del nombre de la ficha desde lo ya cargado, sin petición                                                               |
| `app/(portal)/portal/layout.tsx`                                      | Usa `PortalShell`; sale `animate-enter`                                                                                        |
| `features/portal/{portal-projects,portal-ticket,portal-bits}.tsx`     | Sale `BackLink`                                                                                                                |
| `features/portal/portal-tabs.tsx`, `portal-trail.tsx`                 | Se retiran con sus pruebas; `portal-menu.test.tsx` y `portal-top-bar.test.tsx` exigen lo mismo y más                           |
| `features/design-system/button-section.tsx`                           | `portal` pasa a las nueve secciones                                                                                            |
| `e2e/portal.spec.ts`                                                  | Menú en vez de pestañas, color por sección, «Volver» en secciones y fichas a 390 px, y los dos roles                           |

### C2. Primer ingreso, Inicio, Proyectos, Por aprobar, Contratos y firmas

| Archivo                                    | Cambio                                                                                                                                 |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `surfaces.css`                             | Barra de avance inclinada en el color de la sección, que cambia al color del texto dentro de una tarjeta llena                         |
| `portal-bits.tsx`                          | `OpenCard` con `arza-sweep`: el enlace es la tarjeta. `Progress` con la barra nueva y su porcentaje en texto. Franjas de firma         |
| `portal-gate.tsx`                          | Tarjetas y casilla con la estructura nueva; mismos textos, versiones y envío                                                           |
| `portal-home.tsx`, `portal-home-cards.tsx` | Proyecto principal en el color de Proyectos, «Por revisar» con el color de cada sección e hitos que se llenan y llevan al proyecto     |
| `portal-projects.tsx`                      | La ficha pasa a `portal-project.tsx` para no superar 300 líneas. Bloque «Avance» con `ProgressPath` y pestañas «Hitos» y «Entregables» |
| `portal-signatures.tsx`                    | Una franja por firma en cada tarjeta; mismo botón y mismos textos de espera                                                            |
| Pruebas                                    | `portal-screens` y `portal-edges` abren la pestaña o la fila antes de revisar los mismos datos. Se suman estados en riesgo y pausado   |

### C3. Facturas, Soporte, Documentos, Usuarios y Mis datos

| Archivo                                             | Cambio                                                                                                                  |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `portal-support.tsx`                                | Pestañas «Solicitudes», «PQRSF» y «Ayuda»; la búsqueda se conserva al cambiar de pestaña                                |
| `portal-ticket.tsx`                                 | Camino de la solicitud, conversación a izquierda y derecha, y marca al enviar la respuesta. El artículo, en una tarjeta |
| `portal-invoices.tsx`, `portal-documents.tsx`       | Ajustes de espacio; ya son filas que se abren                                                                           |
| `portal-users.tsx`                                  | «Invitar» debajo del encabezado y botones de fila con la estructura común; la marca de rol y estado ya existe           |
| `portal-my-data.tsx`, `portal-privacy-requests.tsx` | Dos tarjetas alineadas, marca al cambiar el nombre y solicitudes en filas con los mismos datos                          |
| Pruebas                                             | `portal-support` abre cada pestaña. Una prueba nueva fija qué pide cada pantalla a la API                               |

### C4. Agregados, limpieza y cierre

| Agregado | Archivo                                                                                              | Cambio                                                                                          |
| -------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A1       | `portal-users.tsx`                                                                                   | «Desactivar» pide confirmación con `ConfirmActionButton`                                        |
| A2       | `portal-project.tsx`                                                                                 | «Abrir aprobaciones» en el entregable «En firma del cliente», con `portal.contract.read`        |
| A3       | `client-signature.tsx`                                                                               | «Volver al portal» al terminar, solo si llegó desde el portal                                   |
| A4       | `app/(client)/layout.tsx`, `client-quote`, `client-signature`, `public-survey`, `client-certificate` | `PageHeader` con nombre y estado; la empresa y su NIT bajan al contenido. Mismos pasos y textos |
| A4       | `page-header.tsx`, `surfaces.css`, `structure.test.tsx`                                              | `enlaces` deja de ser excepción; `acceso` se queda                                              |

El cierre actualiza `ESTADO-PROYECTO.md`, `ENTREGA-AGENTES.md` y este documento, y deja en el de «Franja», `B22A-cierre.md` y `B22B-cierre.md` una nota que remite aquí.

## Decisiones que se aprueban con el plan

| #   | Tema                        | Recomendación                                                                                                                                                                                                            |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P1  | Proyecto pausado            | Franjas vacías con «Pausado» y, al lado, «Sin avance mientras esté pausado». El texto común, «Fuera del camino normal», puede alarmar a un cliente                                                                       |
| P2  | Texto de A1                 | Título «Desactivar a (nombre)». Texto «Se cerrarán sus sesiones y no podrá entrar al portal. Si tenía una invitación sin usar, el enlace deja de servir. Usted puede activar la cuenta de nuevo.» Botón «Sí, desactivar» |
| P3  | «Volver al portal» en firma | También después de rechazar, como en el boceto. Lleva a `/portal`. Si el navegador de la persona oculta la página anterior, el botón no sale                                                                             |
| P4  | Enlace dañado o vencido     | Las cuatro páginas de correo muestran hoy solo el aviso, sin título. Se dejan sin encabezado de color, para no inventar un texto                                                                                         |

## Riesgos

- **La plataforma comparte el menú.** Se comparan capturas y clases de la plataforma antes y después de separar las piezas.
- **Barra superior estrecha entre 768 y 1280 px.** Con el menú al lado hay menos espacio; el nombre de la marca se recoge a su logo, como en la plataforma, y sigue en la ayuda.
- **Colores claros sobre blanco.** Amarillo, lima y aguamarina se distinguen poco como barra. Por eso el porcentaje y el estado van siempre en texto.
- **Peticiones.** Solo Soporte cambia: cada pestaña pide lo suyo al abrirse y al volver a ella.
- **Memoria del equipo.** Si `pnpm check` no cabe de una sola vez, se corre por partes y la corrida completa la hace GitHub. En el PR se dirá qué se corrió dónde.
- **Cloudflare.** La web crece y la copia ya no cabía en el plan gratuito. No se actualiza.

## Verificación de cada etapa

1. `pnpm check`; pruebas del navegador en Chromium y WebKit.
2. axe en claro y oscuro, y `contrast.test.ts` con las claves nuevas.
3. Capturas a 390, 820 y 1440 px, en claro y oscuro, con fila y ventana abiertas y con movimiento reducido, comparadas con el boceto.
4. Sin desborde a 390 px y «Volver» visible en secciones y fichas.
5. Administrador con nueve secciones; usuario con cinco. Las direcciones sin permiso responden igual que hoy.
6. Peticiones a la API y formularios comparados antes y después.
7. Vitrina, acceso y plataforma sin diferencias.
8. En el PR: archivos, datos y acciones antes y después, y cuánto crece la web.

## C1: qué se hizo

- **Menú lateral** igual al de la plataforma: completo en computador, íconos en tableta y panel con «Abrir menú» en celular. Muestra las secciones que el rol permite, en su orden, sin grupos ni contadores.
- **Un color por sección** en menú, encabezado, ventanas y franja de los botones. El botón principal sigue azul. Las fichas usan el color de su sección; el primer ingreso, el de Inicio.
- **Barra superior** con todo lo que ya tenía (logo, apariencia, marca, empresa cliente, persona y «Cerrar sesión»), más «Volver» siempre a la vista y la ruta desde tableta.
- **Entrada animada** al cambiar de sección. Entre una lista y su ficha solo entra el contenido.
- **«Saltar al contenido»** para quien navega con teclado.

**Diferencias con el plan:** las piezas comunes quedaron en archivos propios (`shell-frame`, `sidebar-frame`, `mobile-menu`, `menu-link`, `crumb-trail`), para que el portal no descargue la lista de módulos de la plataforma. Las pruebas del menú, la barra y el color están juntas en `portal-shell.test.tsx`.

**Lo que aún se ve como antes:** el contenido de cada pantalla. Tarjetas, avance, pestañas y conversación cambian en C2 y C3.

### Pruebas que cambiaron

| Prueba                                  | Antes                                    | Ahora                                                                                                         |
| --------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `structure.test.tsx`                    | El portal no lleva franja de color       | Se exige sencillo en `enlaces` y `acceso`, y con franja en el portal                                          |
| `contrast.test.ts`                      | Al menos 24 módulos                      | Al menos 33, y exactamente nueve del portal                                                                   |
| `portal-tabs.test`, `portal-trail.test` | Pestañas y ruta                          | `portal-shell.test.tsx`: lo mismo, más color, fichas, celular y que la barra no repita ni adelante peticiones |
| `e2e/portal.spec.ts`, pestañas          | Llevan a cada sección y marcan la actual | Igual con el menú, más color, los dos roles y la entrada animada                                              |
| `e2e/portal.spec.ts`, encabezado        | Sin franja; la ventana usa `portal`      | Con una franja; la ventana usa `portal-soporte`                                                               |
| `e2e/portal.spec.ts`, «Volver»          | No se revisaba en celular                | A 390 y 820 px, en todas las secciones y fichas                                                               |

### Cómo probar C1

1. Entre al portal como administrador de un cliente. A la izquierda deben salir nueve secciones.
2. Pase el cursor por el menú: cada opción se llena con su color. Abra una: queda llena y el encabezado toma ese color.
3. Abra un proyecto. Arriba deben verse «Volver a Proyectos» y la ruta con el nombre.
4. En el celular, toque «Abrir menú», elija una sección y revise que «Volver al portal» siga a la vista.
5. Repita en modo oscuro.
6. Entre como usuario del cliente: solo Inicio, Proyectos, Soporte, Documentos y Mis datos.
7. Entre a la plataforma: el menú y la barra deben verse como antes.

### Verificación de C1 (31/12/2026)

| Revisión                                                  | Resultado                                                                                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pruebas de `@arza/ui`                                     | 94 pasaron, con el contraste de las nueve claves                                                                                                                   |
| Pruebas web del portal, el menú y el sistema de diseño    | Pasaron. La suite web completa y la cobertura las corre GitHub                                                                                                     |
| Navegador en Chromium: portal, superficies y estructura   | Pasaron, en claro y oscuro, con axe y a 390 px                                                                                                                     |
| Navegador en WebKit: portal                               | 42 de 44 en la corrida completa; las otras dos no cargaron en 10 s con el equipo sin memoria y pasaron tres veces cada una al repetirlas                           |
| Peticiones a la API en las once pantallas del portal      | Idénticas antes y después                                                                                                                                          |
| Plataforma, acceso y vitrina: 36 capturas antes y después | 27 idénticas y seis con un punto de color. Tres distintas sin relación con el cambio: acceso (dos; el mensaje del día sale al azar) y Compras (una quedó cargando) |
| Tamaño de la web                                          | JavaScript +19 KB sin comprimir (comprimido, 2 KB menos). Estilos, 1,6 KB menos                                                                                    |
| Analizador, tipos, límites entre módulos y compilado      | Pasaron; el analizador, solo en los archivos cambiados                                                                                                             |
| Código sin uso                                            | Nada del proyecto. Localmente solo señala archivos sin seguimiento de `.claude/`                                                                                   |

**Pendientes de C1:** entre 768 y 1024 px la ruta puede mostrar solo la página actual, porque no cabe completa; es lo mismo que hace la plataforma. Falta probar el toque en un celular real.

## C2: qué se hizo

- **Primer ingreso:** cada documento completo en su tarjeta y la casilla con su botón en otra. La casilla llega sin marcar. «Aceptar y continuar» pasa de verde a azul (decisión del propietario, 31/12/2026); el de los términos de la plataforma no cambia. Mismos textos, versiones y envío.
- **Inicio:** el proyecto principal y los próximos hitos llevan el color de Proyectos. En «Por revisar», cada fila lleva el ícono y el color de su sección. Los hitos son filas que se llenan y abren el proyecto.
- **Proyectos:** la tarjeta completa se llena con el color. La barra de avance es inclinada, toma el color de la sección y conserva su porcentaje en texto.
- **Ficha del proyecto:** bloque «Avance» con barra, fechas y el camino En planeación, En ejecución, En cierre y Cerrado. «En riesgo» cuenta como ejecución. «Pausado» no llena franjas y dice «Sin avance mientras esté pausado» (P1). Debajo, pestañas «Hitos», con una franja por hito, y «Entregables», con filas que se abren.
- **Por aprobar y Contratos y firmas:** una franja por firma en cada tarjeta. Mismo botón y mismos textos de espera.

**Datos:** los mismos de antes. En la ficha, el hito y el acta de un entregable se ven al abrir su fila; antes estaban siempre a la vista. Las franjas salen de datos que la pantalla ya recibía.

**También cambia en Soporte:** sus tarjetas usan la misma pieza (`OpenCard`), así que ya se llenan con su color. El resto de Soporte es de C3.

### Pruebas que cambiaron

| Prueba                                     | Cambio                                                                                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `portal-screens.test`, `portal-edges.test` | Abren la pestaña «Entregables» y la fila antes de revisar los mismos datos. Se exige la casilla sin marcar |
| `portal-project.test.tsx` (nueva)          | Los seis estados del camino, los hitos que cuentan como cumplidos y el color de cada fila del Inicio       |
| `structure.test.tsx`                       | El lector de pantalla dice la aclaración de un estado fuera del camino                                     |
| `e2e/portal.spec.ts`                       | Tarjeta llena, pestañas y entregable abierto, con axe en claro y oscuro y a 390 px                         |

### Cómo probar C2

1. En Inicio, revise que cada fila de «Por revisar» tenga el color de la sección a la que lleva.
2. Toque un hito: debe abrir su proyecto.
3. En Proyectos, pase el cursor por una tarjeta: se llena de amarillo y todo se sigue leyendo.
4. Abra el proyecto, pase a «Entregables» y abra una fila: deben salir el hito, el acta y la fecha para responder.
5. En «Por aprobar», compare las franjas con el texto «1 de 2 firmas».
6. Repita en el celular y en modo oscuro.

### Verificación de C2 (31/12/2026)

| Revisión                                        | Resultado                                                                                                                                                                                          |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pruebas web del portal, tipos y compilado       | Pasaron                                                                                                                                                                                            |
| Navegador en Chromium: todo el portal           | Pasó completo. En una repetición aparte, la prueba nueva falló en claro y en oscuro; no se alcanzó a ver el error. Luego pasó 12 de 12 veces, con más carga. Conviene mirar su resultado en GitHub |
| Navegador en WebKit: pantallas de C2            | 18 de 18                                                                                                                                                                                           |
| Peticiones a la API en las once pantallas       | Idénticas a las de antes de C1                                                                                                                                                                     |
| Plataforma, acceso y vitrina: 36 capturas       | Sin cambios por esta etapa. Difieren el mensaje del día, que sale al azar, y Compras, que en una de las dos tomas estaba cargando                                                                  |
| Tamaño de la web frente a C1                    | JavaScript +21 KB sin comprimir (comprimido, 6 KB menos). Estilos, +0,6 KB                                                                                                                         |
| Suite web completa, integración y demás pruebas | Las corre GitHub                                                                                                                                                                                   |

**Pendientes de C2:** falta probar en un celular real.

## C3: qué se hizo

- **Soporte:** pestañas «Solicitudes», «PQRSF» y «Ayuda». «Pedir soporte» queda debajo del encabezado y «Radicar PQRSF», dentro de su pestaña con el título completo. Cambiar de pestaña no borra la búsqueda.
- **Ficha de la solicitud:** el aviso si espera su respuesta y el camino Nuevo, Asignado, En curso, Resuelto y Cerrado. «En espera del cliente» cuenta como en curso. El equipo habla a la izquierda, con fondo suave, y la persona a la derecha. La franja pasa una vez al llegar un mensaje.
- **Artículo de ayuda:** el texto en una tarjeta, con un ancho cómodo de leer.
- **Usuarios:** los botones de cada fila usan la pieza común.
- **Mis datos:** la franja pasa una vez sobre el nombre al guardarlo. Las solicitudes sobre sus datos son filas con código, derecho, fecha y estado con su color.
- **Facturas y Documentos:** se revisaron y no necesitaron cambios; el color y las filas ya venían de C1.

**Datos y peticiones:** los mismos. Soporte sigue pidiendo sus tres listas al entrar y no las repite al cambiar de pestaña. En la lista de solicitudes de privacidad, «responderemos a más tardar el» empieza ahora con mayúscula.

### Pruebas que cambiaron

| Prueba                                     | Cambio                                                                                                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `portal-support.test`, `portal-edges.test` | Abren la pestaña antes de revisar lo mismo. Se suman el camino, los lados de la conversación, la franja del mensaje nuevo y que la búsqueda se conserve sin repetir consultas |
| `portal-account.test`                      | Suma las filas de solicitudes de privacidad                                                                                                                                   |
| `portal-requests.test.tsx` (nueva)         | Fija qué pide a la API cada una de las doce pantallas. Se corrió antes y después de los cambios, con el mismo resultado                                                       |
| `e2e/portal.spec.ts`                       | Abre «PQRSF» antes de radicar. Suma pestañas, ficha y usuario abierto, con axe en claro y oscuro y a 390 px                                                                   |

### Cómo probar C3

1. En Soporte, escriba algo en «Buscar en la ayuda», pase a «Solicitudes» y vuelva: la búsqueda sigue ahí.
2. En «PQRSF», toque «Radicar PQRSF»: la ventana se abre con el color de Soporte.
3. Abra una solicitud que espere su respuesta y contéstela: su mensaje aparece a la derecha y la franja pasa una vez.
4. En Usuarios, abra a otra persona y cambie su rol. Su propia cuenta no tiene botones.
5. En Mis datos, corrija su nombre y guarde.
6. Repita en el celular y en modo oscuro.

### Verificación de C3 (31/12/2026)

| Revisión                                        | Resultado                                                                                            |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Pruebas web del portal, tipos y compilado       | Pasaron                                                                                              |
| Navegador en Chromium: todo el portal           | Con tres pruebas a la vez, 3 agotaron el tiempo. Repetidas de una en una, pasaron dos veces cada una |
| Navegador en WebKit: pantallas de C3            | Pasaron. La prueba nueva agotaba el tiempo y se dividió en dos, con las mismas comprobaciones        |
| Capturas a 390, 820 y 1440 px                   | Revisadas las de 390 en oscuro y 1440 en claro                                                       |
| Plataforma, acceso y vitrina                    | No se compararon otra vez: esta etapa solo toca `features/portal`                                    |
| Tamaño de la web frente a C2                    | JavaScript +10 KB sin comprimir (comprimido, 10 KB menos). Estilos, sin cambio                       |
| Suite web completa, integración y demás pruebas | Las corre GitHub                                                                                     |

**Pendientes de C3:** probar en un celular real. «Desactivar» todavía actúa con un toque: la confirmación es el agregado A1, de C4.

## C4: qué se hizo

- **A1. Confirmar antes de desactivar.** La ventana nombra a la persona y dice la consecuencia, con el texto aprobado en P2. «Activar» sigue con un toque.
- **A2. «Abrir aprobaciones».** Sale dentro del entregable con el acta «En firma del cliente», solo para quien puede ver contratos. Lleva a «Por aprobar».
- **A3. «Volver al portal».** Sale después de firmar o rechazar, solo si la persona llegó desde el portal. Lo dice la página anterior que informa el navegador; no se guarda nada ni se toca la llave del enlace.
- **A4. Encabezado azul** en cotización, firma, encuesta y certificado laboral. El nombre y el estado van en el color; la empresa y su NIT, justo debajo. Un enlace dañado o vencido deja solo el aviso (P4).
- **Limpieza.** `enlaces` deja de ser excepción en `PageHeader` y en las ventanas; solo queda `acceso`. Lo demás sin uso (pestañas, ruta y excepciones del portal) ya había salido en C1. La invitación pasó a su propio archivo, `portal-user-invite.tsx`, sin cambios, para no superar 300 líneas. `hover-invert` se queda: lo usa `stat-card.tsx`.

**Datos:** los mismos, y ninguna petición nueva. En los enlaces del correo, la empresa pasa de estar encima del título a estar debajo, y encuesta y certificado usan el mismo ancho que cotización y firma.

### Pruebas que cambiaron

| Prueba                             | Cambio                                                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `structure.test.tsx`               | `enlaces` pasa del encabezado sencillo al de color; `acceso` se sigue exigiendo sencillo              |
| `portal-account.test`              | Confirma antes de desactivar. Suma título, texto y que «Cancelar» no envía nada                       |
| `portal-project.test`              | «Abrir aprobaciones»: con acta en firma, sin permiso y con acta aceptada                              |
| `client-signature.test`            | «Volver al portal» en los tres estados finales; no sale desde el correo, otro sitio o antes de firmar |
| `e2e/client-links.spec.ts` (nueva) | Encabezado azul con axe, enlaces incompletos y el recorrido real portal, firma y regreso              |
| `e2e/portal.spec.ts`               | Ventana de confirmación y paso del entregable a «Por aprobar»                                         |

### Cómo probar C4

1. En Usuarios, toque «Desactivar» en otra persona: debe pedir confirmación. Toque «Cancelar» y revise que siga activa.
2. En un proyecto, abra un entregable «En firma del cliente» y toque «Abrir aprobaciones».
3. En «Por aprobar», toque «Revisar y firmar», firme y toque «Volver al portal».
4. Abra otro enlace de firma desde el correo: ese botón no debe salir.
5. Abra una cotización, una encuesta y un certificado desde el correo, en computador y en celular.

### Verificación de C4 (31/12/2026)

| Revisión                                                          | Resultado                                                                                                                                                                                    |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pruebas web del portal y de las cuatro páginas, tipos y compilado | Pasaron (109 pruebas)                                                                                                                                                                        |
| Navegador en Chromium: lo nuevo y las cuatro páginas              | Pasaron. La primera vez se halló un desborde de 1 a 7 px a 390 px, por la franja inclinada; se corrigió                                                                                      |
| Navegador en WebKit: lo mismo                                     | Pasaron. La confirmación de «Desactivar» agotó el tiempo una vez; repetida, pasó 3 de 3                                                                                                      |
| Capturas de los quince estados de las cuatro páginas              | Revisadas a 1200 px en claro y a 390 px en oscuro                                                                                                                                            |
| Código sin uso (`knip`)                                           | No cupo en la memoria del equipo; lo corre GitHub                                                                                                                                            |
| Plataforma, acceso y vitrina                                      | 36 capturas contra las de antes de C1 (claro y oscuro; 390, 820 y 1440 px): sin cambios de diseño. Solo difieren el «mensaje del día» del acceso, que rota, y el momento de carga de Compras |
| Peticiones de cada pantalla del portal                            | Las mismas que antes de C1                                                                                                                                                                   |
| Suite web completa, integración y demás pruebas                   | Las corre GitHub                                                                                                                                                                             |

## Cierre

**En pocas palabras:** el portal de clientes se ve y se mueve como la plataforma. Tiene menú lateral, un color por sección, «Volver» siempre a la vista, tarjetas que se llenan, avance en franjas y pestañas. Las páginas que el cliente abre desde un correo llevan el encabezado azul de la marca. No cambiaron datos, permisos, textos legales, correos ni PDF.

**Tamaño de la web, de antes de C1 a C4:** JavaScript +35 KB sin comprimir (+6 KB comprimido). Estilos, 1 KB menos. La copia de Cloudflare no se actualizó: ya pasaba el límite gratuito.

**Pendiente del propietario:**

1. Dar el visto bueno y fusionar en orden: C1, C2, C3 y C4.
2. Probar en un celular real, sobre todo firmar desde el portal y volver.
3. Desplegar cuando lo decida; nada de esto se publicó.
