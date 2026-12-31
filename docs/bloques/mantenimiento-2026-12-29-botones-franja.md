# Botones «Franja» y estructura de la ficha en todos los módulos

> **Nota, 31/12/2026.** El portal de clientes y las páginas que el cliente abre desde un correo cambiaron de apariencia después: menú lateral, un color por sección y encabezado de color. Reemplaza lo que la etapa 8 dice del encabezado, las pestañas y las ventanas del portal y de los enlaces para clientes. Manda `docs/bloques/mantenimiento-2026-12-31-portal-clientes.md`.

Pedido y diseño aprobados por el propietario el 28/12/2026. **Estado: plan y decisiones D1 a D6 aprobados el 29/12/2026. Las ocho etapas están construidas, en solicitudes en borrador, a la espera del visto bueno del propietario.**

Solo cambia la interfaz: `packages/ui` y `apps/web`. No se tocan API, contratos, base de datos, permisos, rutas, consultas, validaciones, textos legales, correos ni PDF. No se encontró nada del diseño que obligue a tocarlos.

## Diagnóstico

1. Hay 229 botones escritos directamente en las pantallas internas, de acceso y del portal; 183, en 128 archivos, no tienen ícono.
2. De los comunes, no llevan ícono `HrActionButton` (36 usos), `SmallButton` (9), `AssetButton` (1), los `ActionButton` de contrato laboral, otrosíes y flujos, y el botón que confirma en `ConfirmActionButton`.
3. `@arza/ui` y `SubmitButton` también los usa la vitrina. Cambiarlos sin separarlos le cambiaría la forma y le agregaría íconos, por ejemplo en «Consultar».
4. Los diálogos y menús se dibujan fuera del contenedor de la página: `data-module` no les llega solo. Hay que pasarles el módulo.
5. Los 13 pares de color cumplen AA. El más bajo es blanco sobre #CF1470, con 5,27:1.
6. El anillo de foco azul no se ve sobre los colores de módulo (en claro, de 1,02:1 a 3,33:1). Ahí tomará el color del texto del módulo.
7. Todos los verbos de los textos fijos revisados están en la tabla. «cargar», «citar» y «vincular» aparecen dos veces, y «Subir campo» recibiría el ícono de subir archivo.
8. Las confirmaciones «Sí, …» (15 textos) hoy son siempre rojas, también «Sí, aprobar» y «Sí, publicar».
9. `HrDialogForm` (98 usos) siempre sale como botón principal: hay pantallas de Talento con varios principales a la vez.
10. En la ficha, «Quitar» borra con un toque en estudios, experiencia, referencias, beneficiarios, plan voluntario y foto.
11. El total de `file_result` suma los ítems del cargo y puede pasar de 19. Las franjas se cuentan sobre los ítems numerados de `file`.
12. «Volver a» no aparece en celular ni en Avisos, Mi perfil › Sesiones y Mi perfil › Avisos.
13. Los destinos de las tres portadas están todos en el menú, también en celular: Privacidad 7, Sitio web 7 y Administración 16.
14. De 114 tablas, 58 tienen hasta cinco columnas, 35 tienen seis o más y 21 cambian según el permiso.
15. La copia de Cloudflare medía 2.908,6 de 3.072 KiB el 11/12/2026. Queda poco margen y la vitrina creció después; no se ha vuelto a medir.

## Decisiones aprobadas

El propietario aprobó las seis recomendaciones el 29/12/2026.

| #   | Tema                                                | Recomendación                                                                                                                                                                                       |
| --- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Confirmaciones «Sí, …»                              | Leer el verbo que sigue: «Sí, eliminar» roja con papelera, «Sí, aprobar» verde, «Sí, publicar» azul. Con la tabla tal cual, «Sí, eliminar» llevaría un visto bueno.                                 |
| D2  | Pantallas de acceso                                 | El encargo les da color (#A5D01F), pero no están en el alcance ni en las etapas. Cambiar solo sus botones, en la etapa 8.                                                                           |
| D3  | Tablas de hasta cinco columnas que comparan o suman | Dejarlas como tablas en computador y como filas en celular. Son las de la lista «Se quedan como tabla».                                                                                             |
| D4  | Varios botones principales en una pantalla          | Dejar como principal solo la acción que sigue; los demás «Agregar…» pasan a secundarios. No cambia lo que hacen.                                                                                    |
| D5  | Portadas sin accesos                                | El encabezado conserva el nombre del módulo y debajo va la primera pantalla permitida, con su título como sección. En esa pantalla, «Volver a Privacidad» lleva a la portada, que muestra lo mismo. |
| D6  | Prueba en WebKit                                    | Descargar el navegador WebKit de Playwright en este equipo, desde su fuente oficial. Hoy solo está Chromium.                                                                                        |

**Se quedan como tabla (D3):** historial de activos (2), usos del asistente, informe comercial, cuadro de mando (2), importación del normograma, partidas y resúmenes de presupuesto (3), cierre contable, cookies (3), cuadro comparativo, legalización de viajes, fusión de terceros, historial de reportes (2), compensaciones de tiquetes, lecturas de documentos, auditoría de calidad, trámite de un flujo y tablero de tareas.

**Se resuelve así, sin consulta:**

- «cargar» usa subir, «citar» usa agendar y «vincular» usa enlace, como en el boceto. «Agregar» ya cubre el signo más.
- «Subir campo» y «Bajar campo» usan flecha arriba y flecha abajo, como en el boceto de botones.
- Inicio no está en la tabla de títulos: conserva «Su jornada» y su descripción. El saludo, el mensaje del día y «Ver mis tareas» bajan al contenido.
- Dirección conserva sus botones horizontales, decisión del 22/12/2026.
- En la foto, la confirmación de «Quitar» se agrega solo en la ficha. Mi perfil y los logos siguen igual.
- Las pantallas internas de un módulo llevan el mismo encabezado de color, con su propio nombre.
- La indicación «PNG o JPG de hasta 2 MB…» de la foto se conserva, debajo del encabezado.

## Excepción aprobada a B22A

Cambia: un color por módulo además del azul; barrido e ícono en movimiento; módulos y tarjetas que se llenan con su color en lugar de `hover-invert`; esquinas de 10 px en botones; sombra suave en el botón principal.

Se conserva: una sola acción principal por pantalla, Montserrat hasta 600, los textos de los botones, la confirmación de pasos delicados, los estados de carga, vacío y error, y el contraste AA.

Los lineamientos se actualizan en la etapa 1 con una nota en `B22A-cierre.md` y `B22B-cierre.md` que remite a este documento. El manual no se toca; la diferencia con 16.2 queda registrada aquí.

## Cómo se construye

- **Aislar la vitrina.** El estilo nuevo solo existe dentro de un contenedor `data-module`. La vitrina no lo tiene y conserva sus clases y su mapa de íconos.
- **Un solo proveedor.** `ModuleScope` (en `@arza/ui`) escribe `data-module` y entrega el módulo y el catálogo de íconos. Los diálogos, hojas y menús lo leen y repiten el atributo. La vitrina no carga el catálogo.
- **Ícono automático.** Un `Button` con solo texto toma su ícono del verbo. Así se cubre la mayoría de los 183 sin editar cada archivo; los demás se corrigen en la etapa de su módulo.
- **Estados.** `Button` recibe `pending`, `done` y `failed`. `pending` conserva el ícono y se distingue de «deshabilitado», que hoy se ven igual. Mientras la página carga su lógica, el botón no se pone gris.
- **Trazos.** El movimiento `draw` necesita medir cada trazo como 1; se agrega `pathLength` al dibujar el ícono, sin librerías.

## Quién pinta botones

| Pieza                      | Archivo                                                                              | Usos                          | Ícono hoy                      |
| -------------------------- | ------------------------------------------------------------------------------------ | ----------------------------- | ------------------------------ |
| `Button` directo           | varias pantallas                                                                     | 229                           | 46 sí, 183 no                  |
| `buttonVariants` (enlaces) | 36 archivos                                                                          | 85 menciones                  | según la pantalla              |
| `SubmitButton`             | `features/access/submit-button.tsx`                                                  | 121 internos                  | sí, salvo al enviar            |
| `RecordDialog`             | `features/organization/record-dialog.tsx`                                            | 137                           | sí                             |
| `ConfirmActionButton`      | `components/confirm-action-button.tsx`                                               | 34                            | abre sí, confirma no           |
| `HrDialogForm`             | `features/hr/hr-dialog.tsx`                                                          | 98                            | sí, por `NewRecord`            |
| `HrActionButton`           | `features/hr/hr-dialog.tsx`                                                          | 36                            | **no**                         |
| `NewRecord`                | `features/finance/ledger-ui.tsx`                                                     | 43                            | sí, por `RecordDialog`         |
| `ActionButton` de Finanzas | `features/finance/ledger-ui.tsx`                                                     | 15 entre los del mismo nombre | sí                             |
| `ActionButton` propios     | contrato, otrosíes, flujos y códigos de recuperación                                 | incluidos arriba              | códigos: sí; los demás: **no** |
| `PurchaseButton`           | `features/purchases/purchase-ui.tsx`                                                 | 10                            | sí                             |
| `AssetButton`              | `features/assets/asset-ui.tsx`                                                       | 1                             | **no**                         |
| `SmallButton`              | `features/forms/small-button.tsx`                                                    | 9                             | **no**                         |
| `ShortcutGroups`           | `components/app-shell/shortcut-groups.tsx`                                           | 1                             | sí; se retira con la portada   |
| Menú lateral y del celular | `navigation-list.tsx`, `submodule-list.tsx`, `mobile-navigation.tsx`                 | —                             | sí                             |
| Barra superior             | `top-bar-menus.tsx`, `global-search.tsx`, `notifications-menu.tsx`, `theme-menu.tsx` | —                             | sí                             |

## Plan por archivo

Un PR en borrador por etapa, sin fusionar. Cada rama sale de la anterior y espera el visto bueno.

### Etapa 1. Tokens, botón e íconos

| Archivo                                                                                                                                                        | Cambio                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `packages/ui/src/styles/tokens.css`                                                                                                                            | Colores de módulo con su texto, verde, rojo, azul noche, radio de botón y curvas. `hover-invert` se retira en la etapa 2.    |
| `packages/ui/src/styles/button.css` (nuevo)                                                                                                                    | Franja, barrido, estados, 11 movimientos, táctil y movimiento reducido.                                                      |
| `packages/ui/src/components/button.tsx` y `button-variants.ts` (nuevo)                                                                                         | `tone`, `pending`, `done`, `failed` e ícono automático. Las variantes quedan aparte para que sirvan en páginas del servidor. |
| `packages/ui/src/lib/module-scope.tsx` (nuevo)                                                                                                                 | Proveedor del módulo y del catálogo.                                                                                         |
| `apps/web/src/lib/ui/action-icon.tsx` y `action-look.ts` (nuevo)                                                                                               | `iconForAction` devuelve ícono, movimiento y tono. El mapa actual queda para la vitrina.                                     |
| `submit-button.tsx`, `record-dialog.tsx`, `confirm-action-button.tsx`, `hr-dialog.tsx`, `ledger-ui.tsx`, `purchase-ui.tsx`, `asset-ui.tsx`, `small-button.tsx` | Pasan `pending` y tono; `HrDialogForm` acepta `variant` (D4).                                                                |
| `apps/web/src/features/design-system/*`                                                                                                                        | Botón nuevo en todos sus estados y colores.                                                                                  |
| Pruebas                                                                                                                                                        | `action-icon.test.tsx`, `components.test.tsx`, contraste de todos los pares y vitrina sin cambios.                           |

### Etapa 2. Marco y piezas comunes

| Archivo                                                                                                                                        | Cambio                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `components/app-shell/app-shell.tsx`, `navigation.ts`                                                                                          | `data-module` según la ruta, incluidos Avisos y Mi perfil.                                    |
| `navigation-list.tsx`, `submodule-list.tsx`, `sidebar.tsx`, `mobile-navigation.tsx`                                                            | Color propio de cada módulo, barrido y módulo abierto relleno. Mismos grupos, sin contadores. |
| `top-bar.tsx`, `back-to-module.tsx`, `top-bar-menus.tsx`                                                                                       | «Volver a» también en celular, Avisos y las páginas de Mi perfil.                             |
| `packages/ui`: `dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx`, `dropdown-menu.tsx`, `tooltip.tsx`                                               | Reciben el módulo y el encabezado nuevo.                                                      |
| `packages/ui`: `page-header.tsx`, `section-tabs.tsx`, `table.tsx`, `stage-summary.tsx`, `highlight-card.tsx`, `attention-list.tsx`, `card.tsx` | Apariencia nueva. `SectionTabs` admite número y pestaña controlada, con el mismo teclado.     |
| `packages/ui`: `progress-strips.tsx`, `expandable-row.tsx`, `fact-groups.tsx`, `entrance.tsx` (nuevos)                                         | Franjas de avance, fila que se abre, grupos de datos y entrada.                               |
| `packages/ui`: campos                                                                                                                          | 16 px en celular, solo dentro de `data-module`.                                               |

### Etapa 3. Ficha del colaborador y Talento y SST

| Archivo                                                                                                                                                                             | Cambio                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `employee-panel.tsx`, `employee-photo.tsx`, `employee-site.tsx`                                                                                                                     | Encabezado, datos, expediente de 19 franjas y pestañas. Cada pestaña sigue pidiendo sus datos al abrirse. |
| `record-personal.tsx`, `record-section.tsx`                                                                                                                                         | Tres grupos y «Sin registrar» en tono de aviso.                                                           |
| `record-rows.tsx`, `record-studies.tsx`, `record-references.tsx`, `record-beneficiaries.tsx`, `record-voluntary-plan.tsx`                                                           | Filas que se abren y «Quitar» con confirmación.                                                           |
| `record-social.tsx`                                                                                                                                                                 | Tres pasos de la ARL y `risk_problem` en rojo.                                                            |
| `employee-file*.tsx`, `employee-contract.tsx`, `employee-amendments.tsx`, `employee-positions.tsx`, `employee-certificates.tsx`, `employee-checklists.tsx`, `record-access-log.tsx` | Tarjetas y filas; mismo contenido y reglas.                                                               |
| `employee-finder.tsx`, `employee-search-box.tsx`, `hr-home.tsx`, `hr-admin-*.tsx`, `features/sst/*`                                                                                 | Encabezado, listas y botones.                                                                             |

El número de las pestañas sale de `pending_sections` y `file`, que ya vienen al abrir la ficha.

### Etapas 4 a 8. Módulos

| Etapa | Carpetas de `apps/web/src/features`                                                                                                                           | Fichas `[id]`                                                                             |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 4     | `home`, `workflows`, `hr/my-*`, `assistant`, `profile`, `sessions`, `notifications`                                                                           | Tarea, trámite y flujo                                                                    |
| 5     | `parties`, `crm`, `contracts`, `signatures`, `projects`, `service`                                                                                            | Tercero, prospecto, oportunidad, cotización, contrato, proyecto, tiquete, PQRSF, artículo |
| 6     | `purchases`, `assets`, `finance`, `documents`, `forms`, `files`, `records`                                                                                    | Documento, formato, registro, solicitud, disposición                                      |
| 7     | `direction`, `quality`, `innovation`, `website`, `privacy`, `administration`, `organization`, `tenancy`, `announcements`, `audit`, `system-status`, `reports` | Auditoría, indicador, revisión, propiedad intelectual, incidente, solicitud, usuario, rol |
| 8     | `portal`, `client-quote`, `client-signature`, `client-certificate`; botones de `access` y `second-factor` (D2)                                                | Las 3 del portal                                                                          |

Son 33 rutas internas con `[id]`: 7 editores y 26 fichas. En cada etapa se aplican encabezado, acción principal junto a la búsqueda, listas, franjas de avance y los botones que falten.

**Franjas de avance.** «Por vencer» cuenta como contrato vigente, «En riesgo» como proyecto en ejecución y «En espera del cliente» como tiquete en curso; los tres lo dicen también con texto. Rechazada, vencida, reemplazada, perdida, pausado y terminado no llenan franja, porque el dato no dice en qué paso iban.

**Portadas (etapa 7).** `privacy-home.tsx`, `website-home.tsx` y `admin-home.tsx` muestran la primera pantalla permitida. En celular, para ir a otra hay que abrir el menú otra vez, porque los submódulos aparecen dentro del módulo abierto.

## Riesgos

| Riesgo                              | Control                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| Que cambie la vitrina               | Prueba de clases y capturas antes y después en cada etapa.                          |
| Pasar el límite de Cloudflare       | Medir antes de la etapa 1 y en cada PR. Si no cabe, me detengo y pregunto.          |
| Consultas de más en la ficha        | Prueba que compara las peticiones antes y después, pestaña por pestaña.             |
| Botones más anchos                  | Revisión de desborde a 390 px en todas las pantallas tocadas.                       |
| Un toque más para abrir un registro | Viene de la fila que se abre. El enlace queda como primera acción.                  |
| Poca memoria en este equipo         | Pruebas por partes; `pnpm check` completo se confirma en GitHub si aquí no alcanza. |

## Verificación de cada etapa

- `pnpm check`, sin debilitar pruebas. Las pruebas de navegador corren hoy sin movimiento: se agrega un grupo con movimiento.
- axe en claro y oscuro, y prueba de contraste de 4,5:1.
- Capturas a 390 y 1440 px, en claro, oscuro y movimiento reducido, comparadas con los bocetos. También en WebKit (D6).
- En el PR: archivos cambiados, solo de `packages/ui`, `apps/web` y `docs`; lista de columnas, datos, filtros, acciones y permisos antes y después; y comparación de cada formulario tocado.
- «Volver a» en todas las pantallas internas a 390 y 1440 px.

## Fuentes revisadas

Los tres bocetos (los dos enlaces abren; «Plataforma completa» se leyó del archivo entregado), B22A, B22B, el capítulo 16 y el código. Los conteos salen de una lectura automática del código del 29/12/2026. No se corrieron pruebas ni se compiló.

Los cambios sin guardar que ya estaban en el equipo (`CLAUDE.md`, `.agents/`, `.claude/`, `piezas-para-aprobar/` y otros) no son de este trabajo y no entran en los PR.

El diagnóstico y el plan describen el código antes de la etapa 1. Lo construido está en la sección que sigue.

## Etapa 1: qué se hizo

- **Colores:** los de cada módulo con su texto, el verde, el rojo y el azul noche, en `styles/modules.css`.
- **Botón:** franja, barrido, estados (trabajando, terminó bien, falló, deshabilitado), alto para táctil y tablas, y movimiento reducido, en `styles/button.css` y `styles/icon-motion.css`.
- **Íconos:** `lookForAction` (`apps/web/src/lib/ui/action-look.ts`) da ícono, movimiento y color según el texto. `iconForAction` y su prueba siguen iguales, para la vitrina.
- **Botones comunes:** los de envío, Talento, Finanzas, Compras y Activos avisan cuando trabajan y cuando fallan. `HrDialogForm` acepta `variant` para la decisión D4. Los demás no necesitaron cambios.
- **Sistema de diseño:** muestra clases, estados, 28 verbos y los 27 colores.

**Dónde se ve:** solo en Sistema de diseño. Las demás pantallas quedan como estaban hasta la etapa 2, que pone el módulo en toda la plataforma. Ningún formulario cambió de campos, obligatorios, validaciones ni envío.

**Diferencia con el plan:** los colores están en `modules.css` y no dentro de `tokens.css`, que lo importa.

### Cómo probarla

1. Entre a la plataforma y abra Sistema de diseño.
2. Pase el cursor por los botones: el color entra de izquierda a derecha y el ícono se mueve una vez.
3. Pulse «Anular registro»: la ventana de confirmación usa el mismo estilo. Es un ejemplo y no borra nada.
4. Cambie entre claro y oscuro, y repita en el celular tocando los botones.
5. Abra la vitrina: debe verse igual que antes.

### Verificación

| Qué                           | Resultado                                                                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vitrina                       | Sin diferencias en 319 enlaces y botones de siete páginas públicas y de acceso, comparados antes y después en tamaño, color, borde, ícono y movimiento, en claro y oscuro, a 390 y 1440 px |
| Contraste                     | Todos los pares de todos los módulos cumplen 4,5:1 en claro y oscuro, también mientras el botón trabaja                                                                                    |
| Accesibilidad (axe)           | Sin violaciones en Sistema de diseño ni en su ventana, en claro y oscuro                                                                                                                   |
| Capturas de Sistema de diseño | 390 y 1440 px, claro, oscuro y con y sin movimiento, en Chromium y WebKit; sin desborde                                                                                                    |
| Pruebas de `packages/ui`      | Pasaron, con la cobertura exigida                                                                                                                                                          |
| Pruebas de la web             | Pasaron, con la cobertura exigida                                                                                                                                                          |
| Pruebas en navegador          | 498 de 498, con el Chromium 1255 que ya estaba en el equipo; el proyecto pide el 1260, que usa GitHub                                                                                      |
| Tipos, límites y ESLint       | En verde; ESLint solo sobre los archivos cambiados                                                                                                                                         |
| Tamaño comprimido de la web   | Navegador: de 1.895 a 1.918 KiB (+23). Servidor: de 3.237 a 3.253 KiB (+16)                                                                                                                |

**No se corrió en este equipo:** `pnpm check` de una sola vez ni las pruebas de integración de la API, que no cambió. Los hace GitHub en la solicitud.

### Pendientes

- El tamaño exacto en Cloudflare no se midió: su copia está en otra rama. El último dato es del 11/12/2026: 2.908,6 de 3.072 KiB.
- Probar el toque en un celular real.
- El propietario revisa la página y aprueba la etapa 1 para seguir con la 2.

## Etapa 2: qué se hizo

- **Color por ruta:** toda la plataforma toma el color del módulo según la dirección (`module-look.ts`). Avisos usa el azul de Inicio y Mi perfil, el suyo.
- **Menú lateral:** cada módulo se llena con su color al señalarlo y queda lleno cuando está abierto. El submódulo actual lleva fondo suave y una franja. Mismos grupos, orden y permisos; sin contadores.
- **Barra superior:** «Volver a» sale también en celular, en una segunda fila, y en Avisos y las páginas de Mi perfil.
- **Encabezado:** franja de color con el nombre y la primera frase. El resto del texto, el saludo y la acción principal van debajo; no se quitó nada.
- **Ventanas:** el título va en un encabezado de color que queda fijo al desplazar. El asistente, los menús y la ayuda también toman el color.
- **Piezas comunes:** pestañas de 44 px que pueden decir cuánto falta, tablas, tarjetas, etapas y pendientes con el estilo nuevo.
- **Piezas nuevas:** filas que se abren, franjas de avance, camino de estados, grupos de datos y marca de cambio. Por ahora solo están en Sistema de diseño; las pantallas las usan desde la etapa 3.
- **Movimiento:** el plano azul noche corre al entrar a un módulo, no entre sus pantallas ni al actualizar datos.
- **Campos:** 16 px en celular, para que el iPhone no acerque la pantalla.

Ningún formulario cambió de campos, obligatorios, validaciones ni envío. Los números de las pestañas y las listas de cada módulo llegan en su etapa.

**Diferencias con el plan:** los estilos están juntos en `styles/surfaces.css`. La entrada se resolvió con estilos, sin `entrance.tsx`, y `expandable-row.tsx` quedó como `expandable-list.tsx`. `hover-invert` sigue en el código porque el portal lo usa hasta la etapa 8; dentro de la plataforma ya toma el color del módulo. Se tocó `report-history.tsx` porque su tabla no se podía recorrer con teclado en celular.

### Cómo probarla

1. Entre a la plataforma y pase el cursor por el menú: cada módulo muestra su color.
2. Abra Compras y luego Solicitudes: el color se mantiene y aparece «Volver a Compras».
3. En el celular, abra Mi perfil y Sesiones activas: «Volver a Mi perfil» queda debajo del logo.
4. Abra una ventana larga, por ejemplo Sitio web, Noticias, «Nueva noticia», y desplácela: el título no se mueve. Ciérrela sin guardar.
5. En Sistema de diseño, busque «Piezas de la estructura»: abra una fila, cambie de pestaña y pulse «Avanzar el ejemplo». Son datos de muestra.
6. Repita en claro y oscuro. Abra la vitrina y el portal: deben verse igual que antes.

### Verificación

| Qué                                            | Resultado                                                                                                                                                                                                                                                                                                        |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vitrina y acceso                               | Sin diferencias en 319 enlaces y botones de siete páginas, en claro y oscuro, a 390 y 1440 px, frente a la versión anterior a la etapa 1                                                                                                                                                                         |
| Portal                                         | No toma el estilo; sus pruebas de navegador pasaron. No se comparó imagen por imagen                                                                                                                                                                                                                             |
| Accesibilidad (axe)                            | Sin violaciones en claro y oscuro, también con filas abiertas y tarjetas señaladas                                                                                                                                                                                                                               |
| «Volver a»                                     | Una prueba revisa todas las pantallas internas; en el navegador se comprobaron tres, a 390 y 1440 px                                                                                                                                                                                                             |
| Capturas                                       | Inicio, Compras, Sesiones, Avisos, Sistema de diseño, menú y ventana; 390 y 1440 px, claro y oscuro, en Chromium y WebKit; sin desborde                                                                                                                                                                          |
| Pruebas en navegador                           | Corrida completa: 496 de 498. Las 2 fallas eran la tabla del historial de descargas en celular; se corrigió y se repitieron 49 pruebas relacionadas. Después solo cambió el texto que lee el lector de pantalla en las pestañas, y sus pruebas pasaron. La suite completa sobre la versión final la corre GitHub |
| WebKit                                         | Pruebas de estructura, ventanas y botones en verde                                                                                                                                                                                                                                                               |
| Pruebas de `packages/ui`                       | 88 en verde, con la cobertura exigida                                                                                                                                                                                                                                                                            |
| Pruebas de la web                              | 1.359 en verde, con la cobertura exigida                                                                                                                                                                                                                                                                         |
| Tipos, límites entre módulos, formato y ESLint | En verde; ESLint solo sobre los archivos cambiados. `knip` solo señala archivos locales del propietario, que no entran en la solicitud                                                                                                                                                                           |
| Tamaño comprimido de la web                    | Navegador: de 1.918 a 1.979 KiB (+61). Servidor: de 3.253 a 3.269 KiB (+16)                                                                                                                                                                                                                                      |

**No se corrió en este equipo:** `pnpm check` de una sola vez ni las pruebas de integración de la API, que no cambió. Los hace GitHub en la solicitud.

### Pendientes

- El tamaño exacto en Cloudflare sigue sin medirse. El último dato es del 11/12/2026: 2.908,6 de 3.072 KiB, y las dos etapas han sumado al servidor. Conviene medirlo antes de fusionar.
- Probar el toque en un celular real.
- El propietario revisa y aprueba la etapa 2 para seguir con la 3.

## Etapa 3: qué se hizo

**Ficha del colaborador**

- **Encabezado:** foto o iniciales, nombre, cargo, estado y «Elegir foto» en la franja naranja. Debajo van documento, área, ingreso, tipo de contrato, correo y sede con «Cambiar sede».
- **Expediente:** 19 franjas con «15 de 19» y el conteo en texto. Al tocarlo abre Documentos. Lo ve solo quien ya veía la historia laboral.
- **Nueve pestañas:** mismo orden, permisos y consultas. Cada una pide sus datos al abrirse, como antes. El número de lo que falta sale solo si la ficha ya lo traía.
- **Datos personales:** tres grupos; lo vacío dice «Sin registrar».
- **Filas:** se ven nombre, detalle y estado; al tocar una se llena de naranja y muestra la nota y las acciones. Solo una abierta a la vez.
- **«Quitar»** pregunta antes y nombra lo que sale: estudios, experiencia, referencias, antecedentes, beneficiarios, plan voluntario y foto.
- **Experiencia:** el total en grande y una línea de tiempo. **Riesgos laborales:** afiliación, cobertura y primer día de trabajo, con sus fechas y el aviso rojo en la misma tarjeta.

**Talento y SST**

- Vacantes, candidatos, ausencias, horas extra, nómina, desempeño, formación, disciplinarios, impugnaciones, retiros y todo SST usan las mismas tarjetas y filas.
- En cada pantalla queda una sola acción principal; las demás son secundarias (D4).

Ningún formulario cambió de campos, obligatorios, ayudas, validaciones ni envío. No se quitó ningún dato ni acción; varios quedaron dentro de la fila que se abre.

**También cambian:** «Mi espacio» y «Mi perfil» comparten con la ficha las listas de certificados, solicitudes de cambio y elementos de protección, así que toman las filas nuevas.

**Correcciones de accesibilidad:** el nombre que lee el lector de pantalla ahora contiene el texto visible en «Abrir soporte», «Emitir paz y salvo», «Revisar y enviar a firma», «Confirmar y firmar por la empresa» y los botones «Ver…» de SST.

### Cómo probarla

1. Entre a Talento y SST, busque un colaborador de prueba y abra su ficha.
2. Toque el expediente: debe abrir Documentos. Abra una fila y luego otra: la primera se cierra.
3. En Estudios y cursos, abra una fila, pulse «Quitar» y luego «Cancelar»: no debe borrarse nada.
4. Recorra las nueve pestañas; revise Seguridad social y Experiencia.
5. En Talento, abra Ausencias, Disciplinarios y Retiros. En SST, abra Incidentes, Peligros y Estándares.
6. Repita en el celular y en modo oscuro.

### Verificación

| Qué                                            | Resultado                                                                                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Consultas y permisos de cada pestaña           | Una prueba escrita sobre el código anterior sigue pasando sin cambios                                                                    |
| Pruebas en navegador (Chromium)                | 534 en verde, corrida completa                                                                                                           |
| Accesibilidad (axe)                            | Sin violaciones en las nueve pestañas y 13 pantallas de Talento y SST con una fila abierta: 390 px en un modo y 1440 px en el otro       |
| WebKit                                         | La ficha completa en verde: nueve pestañas, expediente, teclado y «Quitar»                                                               |
| Capturas                                       | Nueve pestañas a 390 y 1440 px, claro y oscuro, en Chromium y WebKit; 13 listas en Chromium; todas con movimiento reducido; sin desborde |
| Movimiento normal                              | Las 9 pruebas de la ficha y la portada pasan también con las animaciones activas; no se guardaron capturas de la animación               |
| Pruebas de la web                              | 1.361 en verde, con la cobertura exigida (ramas 85,77 %; mínimo 85 %)                                                                    |
| Pruebas de `packages/ui`                       | 91 en verde, con la cobertura exigida                                                                                                    |
| Tipos, límites entre módulos, formato y ESLint | En verde; ESLint solo sobre los archivos cambiados. `knip` solo señala archivos locales del propietario, que no entran en la solicitud   |
| Tamaño comprimido de la web                    | Navegador: de 1.979 a 2.000 KiB (+21). Servidor: de 3.269 a 3.264 KiB (−5)                                                               |

**Sin revisar en navegador con datos:** Comités. Tiene pruebas automáticas.

**No se corrió en este equipo:** `pnpm check` de una sola vez ni las pruebas de integración de la API, que no cambió. Los hace GitHub en la solicitud.

### Pendientes

- Al pulsar «Ver resumen de SST» sale el aviso «Los cambios quedaron guardados», aunque solo se consulta. Ya pasaba antes y también en otros botones «Ver…». No se tocó porque cambia un mensaje, no la apariencia. Decide el propietario.
- El tamaño exacto en Cloudflare sigue sin medirse; conviene medirlo antes de fusionar.
- Probar el toque en un celular real.
- El propietario revisa y aprueba la etapa 3 para seguir con la 4.

## Etapa 4: qué se hizo

**Inicio**

- Mismos paneles, en el mismo orden. Cada botón de «Continuar trabajando» lleva el color de su propio módulo. Los avisos recientes son filas.

**Mis tareas y flujos**

- **Bandeja:** filas que se abren con tarea, flujo, vencimiento, estado y prioridad. Al abrir: trámite, por qué la ve y «Abrir la tarea».
- **Ficha de la tarea:** estado y prioridad en el encabezado, recorrido Pendiente → En curso → Completada, tarjeta con lo que sigue y pestañas Datos, Delegar o reasignar (si puede) e Historial. Vencida y cancelada no llevan recorrido: las dice el estado.
- **Ficha del trámite:** paso actual en el encabezado, acciones y pestañas Tareas, Historial y Comentarios y adjuntos.
- **Tablero y tareas de un trámite:** tabla en computador y filas en celular (D3).
- **Flujos:** filas; el editor conserva su orden. El botón principal es «Publicar» si el borrador está completo y «Guardar» si no.

**Mi espacio y Mi equipo**

- Todas las listas pasan a filas con estado de color: ausencias, horas extras, evaluaciones, formación, novedades, tareas, SST, calidad, citaciones y memorandos. La primera citación y el memorando sin leer salen abiertos.

**Asistente**

- Registro y usos activos: tabla en computador y filas en celular. Las versiones de cada instrucción son filas.

**Mi perfil**

- Mismas secciones y formularios. La historia laboral pasa a filas y el motivo de rechazo queda siempre a la vista. Contraseña, segundo factor y sesiones no cambiaron.

En cada pantalla queda una sola acción principal (D4). Ningún formulario cambió de campos, obligatorios, ayudas, validaciones ni envío.

**No se hizo:** el recorrido de pasos en la ficha del trámite. La API entrega solo el paso actual, no la lista de pasos, y cambiarla está fuera del encargo. Se ve el paso actual y el historial.

### Cómo probarla

1. En Inicio, revise que cada botón de «Continuar trabajando» tenga el color de su módulo.
2. En Mis tareas, abra una fila, pulse «Abrir la tarea» y recorra sus pestañas. Entre al trámite desde Datos.
3. En Mi espacio, solicite una ausencia de prueba y retírela desde su fila.
4. En Mi equipo, abra una solicitud: «Aprobar» es la principal y «Rechazar» pide el motivo.
5. En Asistente, abra Registro de usos en el computador (tabla) y en el celular (filas).
6. En Mi perfil, abra una fila de su historia laboral.
7. Repita en modo oscuro.

### Verificación

| Qué                                            | Resultado                                                                                                                                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Consultas de Mi espacio                        | Una prueba escrita sobre el código anterior sigue pasando sin cambios                                                                                                                                               |
| Pruebas en navegador (Chromium)                | 564 de 564, en dos corridas: en la completa pasaron 554; de las 10 que fallaron, una era un selector de la prueba de Mi perfil (corregido) y nueve cayeron con el equipo sin recursos. Las 10 pasaron al repetirlas |
| Accesibilidad (axe) y ancho                    | Sin violaciones ni desborde en 13 pantallas, a 390 y 1440 px, claro y oscuro, con una fila abierta, en Chromium y WebKit                                                                                            |
| Tabla en computador, filas en celular          | Cuatro pantallas comprobadas en Chromium y WebKit                                                                                                                                                                   |
| Capturas                                       | 104: las mismas 13 pantallas, con movimiento reducido                                                                                                                                                               |
| Movimiento normal                              | Las pantallas de la etapa pasan también con las animaciones activas                                                                                                                                                 |
| Pruebas de la web                              | 1.364 en verde, con la cobertura exigida (ramas 85,75 %; mínimo 85 %)                                                                                                                                               |
| Tipos, límites entre módulos, formato y ESLint | En verde; ESLint solo sobre los archivos cambiados. `knip` solo señala archivos locales que no entran en la solicitud                                                                                               |
| Tamaño comprimido de la web                    | Navegador: de 2.000 a 2.022 KiB (+22). Servidor: de 3.264 a 3.282 KiB (+18)                                                                                                                                         |

**Sin revisar en navegador en esta etapa:** Preguntar, Reportar a SST, Sesiones, Avisos y Preferencias no cambiaron de código; los cubre la corrida completa, sin capturas nuevas.

**No se corrió en este equipo:** `pnpm check` de una sola vez ni las pruebas de integración de la API, que no cambió. Los hace GitHub en la solicitud. `packages/ui` no cambió.

### Pendientes

- El tamaño exacto en Cloudflare sigue sin medirse; conviene medirlo antes de fusionar.
- Probar el toque en un celular real.
- En «Usos activos», si gira el celular mientras llena el formulario y cambia de filas a tabla, se pierde lo escrito.
- En Inicio, la gráfica «Tareas abiertas por flujo» corta los nombres largos. Ya pasaba antes; no se tocó.
- El propietario revisa y aprueba la etapa 4 para seguir con la 5.

## Etapa 5: qué se hizo

**Terceros**

- **Directorio:** filas que se abren con documento, papeles y estado. «Registrar un tercero» queda junto a la búsqueda.
- **Ficha:** estado en el encabezado, una tarjeta con las acciones y las mismas seis pestañas. Contactos, cuentas y conocimiento son filas; el número de cuenta sigue oculto hasta pedirlo.

**Comercial**

- **Embudo:** mismas columnas y mismas formas de mover. Cambian la tarjeta y sus botones.
- **Fichas de prospecto, oportunidad y cotización:** recorrido en franjas, acciones y pestañas.
- **Actividades y cotizaciones:** filas. **Prospectos, campañas, portafolio e informe:** tabla en computador y filas en celular.

**Contratos y firma electrónica**

- **Listas:** contratos, contratos laborales, obligaciones, otrosíes y cláusulas son filas. Los firmantes son tabla en computador y filas en celular.
- **Ficha:** recorrido Borrador → En revisión → Aprobado → En firma → Vigente. «Por vencer» cuenta como vigente. Los textos legales no cambiaron.

**Proyectos**

- **Ficha:** estado y avance en el encabezado, recorrido En planeación → En ejecución → En cierre → Cerrado y las mismas 14 pestañas. «En riesgo» cuenta como ejecución.
- **Iteraciones, hitos, equipo y entregables:** filas. **Proyectos, pendientes, horas, riesgos, liberaciones e incidentes:** tabla en computador y filas en celular. El tablero conserva sus columnas.

**Servicio**

- **Fichas de tiquete, PQRSF y artículo:** estado en el encabezado, recorrido y acciones. «En espera del cliente» cuenta como tiquete en curso.
- **Acuerdos, garantías y artículos:** filas. **Tiquetes, PQRSF, compensaciones y respuestas de encuestas:** tabla en computador y filas en celular.

Rechazada, vencida, reemplazada, perdida, descartado, pausado, terminado y anulado no llenan franjas: los dicen el texto y el color.

En cada pantalla o fila queda una acción principal, la que sigue según el estado (D4). Ningún formulario cambió de campos, obligatorios, ayudas, validaciones ni envío.

**Dos cambios de comportamiento que conviene conocer**

- En las fichas de prospecto y oportunidad, las actividades y las cotizaciones se consultan al abrir su pestaña, no al entrar a la ficha. Son las mismas consultas.
- Se quitó el enlace «← Volver a…» de la página donde repetía el botón «Volver a…» de la barra superior. Sigue en Prospectos, Cotizaciones, PQRSF y Conocimiento, porque lleva a otra lista.

### Cómo probarla

1. En Terceros, abra una fila y entre a su ficha. En Cuentas bancarias, abra una cuenta y pulse «Ver número completo».
2. En Comercial, mueva una oportunidad con «Mover a». Entre a su ficha: la franja debe avanzar.
3. Abra una cotización en borrador, recorra sus pestañas y pulse «Pedir el envío».
4. En Contratos, abra uno en revisión: «Aprobar» es la principal.
5. En Proyectos, recorra las pestañas de uno. Pendientes y Horas son tabla en computador y filas en celular.
6. En Servicio, abra un tiquete y una PQRSF y revise que la acción principal sea la que sigue.
7. Repita en el celular y en modo oscuro.

### Verificación

| Qué                                                        | Resultado                                                                                                                                    |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Pruebas en navegador (Chromium)                            | 564 casos: 562 pasaron en la corrida completa. Las 2 restantes, de la portada pública, se vencieron por tiempo y pasaron al repetirlas solas |
| WebKit (el motor de Safari), los seis módulos              | 111 de 114. Los 3 que fallan se explican abajo; no vienen de esta etapa                                                                      |
| Movimiento normal                                          | 114 de 114 en Chromium con las animaciones activas                                                                                           |
| Accesibilidad (axe) y ancho                                | Sin violaciones a 1440 y a 390 px, claro y oscuro, con una fila abierta. Sin desborde a 390 px                                               |
| Tablas en celular                                          | Prueba nueva: 15 tablas conservan sus datos y sus botones como filas                                                                         |
| Consultas de Comercial                                     | Prueba nueva, escrita antes sobre el código anterior: las fichas piden lo mismo. Se ajustó para abrir cada pestaña                           |
| Pruebas de la web                                          | 1.382 en verde; ramas 85,67 % (mínimo 85 %)                                                                                                  |
| Tipos, ESLint de los archivos cambiados, límites y formato | En verde                                                                                                                                     |
| Tamaño comprimido de la web                                | Navegador: de 2.022 a 2.089 KiB (+67). Servidor: de 3.282 a 3.295 KiB (+13)                                                                  |

Después de la corrida completa hubo dos ajustes: el ancho de una etiqueta en Entregables y el color del nivel de riesgo en Terceros. Con el primero se repitieron los seis módulos en Chromium; con el segundo, Terceros en ambos navegadores (36 de 36).

**Los 3 casos de WebKit**

- **Arrastrar una tarjeta del tablero:** el WebKit de pruebas en Windows no entrega el evento de soltar ni en una página vacía. «Mover a» sí pasa. Falta probar el arrastre en un Safari real.
- **Radicar una PQRSF en el sitio y verificar un documento por código:** si se escribe antes de que la página termine de cargar, el formulario no registra el texto y pide el campo. En la verificación se comprobó: esperando la carga, pasa. En la PQRSF el síntoma es igual. Son páginas públicas que esta etapa no tocó.

### Pendientes

- El tamaño exacto en Cloudflare sigue sin medirse; conviene medirlo antes de fusionar.
- Probar el toque en un celular real y el arrastre del tablero en Safari.
- Decidir si se corrige, en una tarea aparte, que los formularios públicos pierdan lo escrito antes de terminar la carga.
- El propietario revisa y aprueba la etapa 5 para seguir con la 6.

## Etapa 6: qué se hizo

**Compras y Activos**

- **Compras:** el recorrido se conserva. Solicitudes, órdenes, recepciones, proveedores y viajes son tabla en computador y filas en celular.
- **Cuadro comparativo y legalización de viajes:** igual, dentro de su tarjeta o ventana.
- **Activos:** inventario, mantenimientos y las dos tablas del historial, igual.

**Finanzas**

- **Facturas y presupuestos:** filas que se abren. Las partidas y la ejecución del presupuesto siguen como tabla en computador.
- **Gastos, caja menor, conciliaciones, certificaciones y cierre:** tabla en computador y filas en celular.
- **Parámetros tributarios:** filas por grupo, con «Por autorizar» a la vista. El historial es tabla en computador.
- «Exportar a Excel» bajó del encabezado y quedó junto a la acción principal.

**Documentos, formatos y archivos**

- **Explorador:** las carpetas siguen en su lugar y los documentos son filas.
- **Ficha del documento:** estado en el encabezado, acciones y las mismas cinco pestañas. Cada versión muestra su recorrido Borrador → En revisión → Aprobada → Vigente, porque es la versión la que avanza, no el documento.
- **Solicitudes de acción documental y disposición final:** filas, y ficha con recorrido, acciones y datos.
- **Listado Maestro, tabla de retención y lectura por cargo:** tabla en computador y filas en celular.
- **Formatos, registros y plantillas de salida:** filas. Las fichas de formato y registro tienen recorrido y una tarjeta por sección.
- **Archivos, adjuntos y comentarios:** filas o tarjeta. El motivo de un rechazo del antivirus se lee sin abrir la fila.

Rechazada, anulada, obsoleta y retirado no llenan franjas: los dicen el texto y el color.

En cada pantalla o fila queda una acción principal (D4). Ningún formulario cambió de campos, obligatorios, ayudas, validaciones ni envío.

**Tres cambios que conviene conocer**

- El cuerpo de una plantilla de salida se consulta al abrir su fila, no al entrar a la lista. Es la misma consulta.
- La huella SHA-256 de un archivo, la serie de un documento por eliminar y el motivo por el que se conserva se ven al abrir la fila.
- «Subir archivo», «Adjuntar» y «Comentar» mostraban un instante el chulo verde de «listo» sin haber enviado nada. Ahora solo se ven deshabilitados hasta que haya algo por enviar.

### Cómo probarla

1. En Compras, abra una solicitud aprobada y pulse «Ir al cuadro comparativo». Elija una cotización y emita la orden.
2. En Activos, pulse «Ver historial» de uno. Repita en el celular.
3. En Finanzas › Facturas, abra una fila: la acción principal debe ser la que sigue según el estado.
4. En Presupuesto, abra un año y pulse «Ver». Agregue una línea.
5. En Documentos, elija una carpeta, abra un documento y entre a Versiones.
6. En Formatos, pulse «Diligenciar», guarde el borrador y envíelo: la franja debe avanzar.
7. En Archivos, suba uno y descárguelo.
8. Repita en el celular y en modo oscuro.

### Verificación

| Qué                                                  | Resultado                                                                                                                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pruebas en navegador (Chromium)                      | 564 casos: 563 pasaron en la corrida completa. La restante, de la portada pública, pasó al repetirla sola                                                  |
| WebKit (el motor de Safari), los módulos de la etapa | 98 de 98                                                                                                                                                   |
| Movimiento normal                                    | 142 de 144 en Chromium. Las otras 2, Órdenes y Recepciones en claro, midieron el contraste con la entrada a medio camino; pasaron al repetirlas (12 de 12) |
| Accesibilidad (axe) y ancho                          | Sin violaciones a 1440 y a 390 px, claro y oscuro, con una fila abierta. Sin desborde a 390 px                                                             |
| Tablas en celular                                    | Prueba nueva: 14 tablas conservan sus datos y sus botones como filas                                                                                       |
| Pruebas de la web                                    | 1.396 en verde; ramas 85,53 % (mínimo 85 %)                                                                                                                |
| Tipos, ESLint de los archivos cambiados y límites    | En verde. Formato y código sin uso solo señalan archivos locales del propietario                                                                           |
| Tamaño comprimido de la web                          | Navegador: de 2.089 a 2.144 KiB (+55). Servidor: de 3.295 a 3.302 KiB (+7)                                                                                 |

Después de la corrida completa solo cambió el apoyo de las pruebas a 390 px: ahora espera a que la tabla pase a filas. La corrida con movimiento normal ya lo usó; la de WebKit fue anterior.

### Pendientes

- El tamaño exacto en Cloudflare sigue sin medirse; conviene medirlo antes de fusionar.
- Probar el toque en un celular real.
- El editor de plantillas de aviso muestra el mismo chulo verde al entrar. Es de Avisos y se corrige en la etapa 7.
- El propietario revisa y aprueba la etapa 6 para seguir con la 7.

## Etapa 7: qué se hizo

**Calidad e Innovación**

- **No conformidades, acciones, riesgos, contexto, lecciones y procesos:** filas que se abren. La no conformidad muestra su recorrido; reabierta sale de él y lo dice su estado.
- **Auditorías y actas de revisión:** ficha con recorrido, una tarjeta de acciones, datos y pestañas (Lista de chequeo, Hallazgos y Conclusiones; Entradas, Conclusiones y Decisiones).
- **Indicadores:** la matriz y las mediciones son tabla en computador y filas en celular.
- **Ideas, hoja de ruta, propiedad intelectual y vigilancia:** filas; la ficha del activo separa datos y autores.

**Dirección y reportes**

- Se conservan los botones horizontales. Los registros de cada cifra, el cuadro de mando, el normograma, sus evaluaciones y la importación son tabla en computador y filas en celular.

**Privacidad y Sitio web**

- **Solicitudes de titulares e incidentes:** tabla en computador y filas en celular. Las fichas llevan recorrido, acciones y datos.
- **Avisos, autorizaciones, actividades, encargados y cookies:** igual. «Sí, suprimir los datos» ahora es rojo.
- **Páginas, proyectos, noticias, textos legales y formularios:** filas o tarjetas. No cambió ningún texto legal.

**Administración y Auditoría**

- **Usuarios y roles:** filas. La ficha del usuario lleva sus iniciales y su estado en el encabezado.
- **Delegaciones, revisión de accesos, cargos, procesos, vigencias y eventos de auditoría:** tabla en computador y filas en celular. Al imprimir siempre sale la tabla completa.
- **Sedes, centros de costo, catálogos, consecutivos, festivos, comunicados y empresas:** filas o tabla según sus columnas.

**Portadas (D5)**

Privacidad, Sitio web y Administración ya no repiten los accesos del menú: muestran la primera pantalla que la persona puede usar. Los permisos y las rutas son los mismos. Las demás pantallas siguen en el menú, también en el celular.

**Cambios que conviene conocer**

- El editor de plantillas de aviso ya no muestra el chulo verde al entrar.
- Ocho botones con ícono decían al lector de pantalla un nombre distinto del que se lee («Descargar el acta» por «Descargar acta (PDF)»). Ahora coinciden.
- En el organigrama, «Quitar la caja» y «Quitar la línea» no preguntan: el cambio solo existe en pantalla hasta pulsar «Guardar» y «Cancelar» lo deshace.

### Cómo probarla

1. En Calidad › No conformidades, abra una fila: la acción principal debe ser la que sigue según el estado.
2. En Calidad › Auditorías, abra una y recorra sus pestañas.
3. En Calidad › Indicadores, compare la matriz en computador y en celular.
4. Entre a Privacidad, Sitio web y Administración: deben abrir directamente la primera pantalla, sin tarjetas de accesos.
5. En Privacidad › Solicitudes, abra una y revise el recorrido y la fecha límite.
6. En Administración › Usuarios, busque a alguien, abra la fila y luego su ficha.
7. En Administración › Revisión de accesos, pulse «Imprimir o guardar en PDF»: debe salir la tabla completa.
8. Repita en el celular y en modo oscuro, y con una persona de permisos limitados.

### Verificación

| Qué                                                  | Resultado                                                                                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pruebas en navegador (Chromium)                      | 615 de 615                                                                                                                                                                           |
| WebKit (el motor de Safari), los módulos de la etapa | 159 de 160. La otra es el formulario público «Derechos del titular», sin cambios en esta etapa: lo escrito antes de que cargue la página se borra. Esperando 4 segundos, se conserva |
| Movimiento normal                                    | 158 de 160 en Chromium. Las otras 2 son de la vitrina: miden el contraste de los títulos mientras sus palabras aparecen. Pasan con movimiento reducido                               |
| Accesibilidad (axe) y ancho                          | Sin violaciones a 1440 y a 390 px, claro y oscuro, con una fila abierta. Sin desborde a 390 px                                                                                       |
| Tablas en celular                                    | Prueba nueva: 14 tablas conservan sus datos y sus botones como filas                                                                                                                 |
| Pruebas de la web                                    | 1.414 en verde; ramas 85,32 % (mínimo 85 %)                                                                                                                                          |
| Tipos, ESLint de los archivos cambiados y límites    | En verde. Formato y código sin uso solo señalan archivos locales del propietario                                                                                                     |
| Tamaño comprimido de la web                          | Navegador: de 2.144 a 2.433 KiB (+289), sumando todos los archivos. Servidor: de 3.302 a 3.321 KiB (+19)                                                                             |

El compilador repite las piezas comunes en unos 130 archivos de pantalla; por eso sube la suma. Una persona descarga solo los de la pantalla que abre.

### Pendientes

- El tamaño exacto en Cloudflare sigue sin medirse; conviene medirlo antes de fusionar.
- Probar el toque en un celular real.
- El propietario revisa y aprueba la etapa 7 para seguir con la 8.

## Etapa 8: qué se hizo

**Portal del cliente**

> Reemplazado el 31/12/2026: el portal toma el menú, los colores y el encabezado de la plataforma. Ver `mantenimiento-2026-12-31-portal-clientes.md`.

- **Conserva** su encabezado claro u oscuro, las pestañas subrayadas en azul, «Volver al portal», sus títulos y sus ventanas. No lleva encabezado de color.
- **Botones:** el estilo «Franja» en azul, con ícono según la acción y sus estados de trabajando y error.
- **Contratos, facturas, documentos, PQRSF y usuarios:** filas que se abren. Los datos y botones que antes estaban a la vista en cada tarjeta ahora salen al abrir la fila.
- **Solicitudes, proyectos, firmas por hacer y artículos de ayuda:** siguen en tarjetas.
- **Proyecto y solicitud de soporte:** el estado pasa al encabezado.
- **Facturas:** el estado tiene color (verde pagada, naranja pago parcial, rojo anulada).

**Enlaces para clientes** (cotización, firma, encuesta y certificado laboral)

- Botones nuevos. En la cotización, «Aceptar» es verde y «Rechazar» lleva la franja roja.
- Los servicios cotizados son tabla en computador y filas en celular, con los mismos datos.

**Acceso (D2)**

- Solo cambian los botones del formulario, con la franja verde limón. El panel de marca, los comunicados y el selector quedan iguales.

**Barrido final**

- Las pruebas de accesibilidad ahora fallan si un botón con el estilo nuevo sale sin ícono, en cualquier pantalla que revisan.

### Cómo probarla

1. Entre al portal como administrador de un cliente. El encabezado y las pestañas deben verse como antes.
2. En Facturas, abra una: deben estar el total, las fechas, «Descargar factura» y sus notas crédito.
3. En Usuarios, abra a otra persona: puede cambiar su rol, desactivarla y elegir sus proyectos. En su propia fila no hay botones.
4. En Contratos y firmas, abra un contrato y descargue la copia firmada.
5. En Soporte, radique una PQRSF y ábrala en la lista.
6. Abra el enlace de una cotización en computador y en celular.
7. Cierre sesión y revise iniciar sesión, recuperar contraseña y el segundo factor.
8. Repita en el celular y en modo oscuro. La vitrina debe verse igual que antes.

### Verificación

| Qué                                                    | Resultado                                                                                                                                                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pruebas en navegador (Chromium)                        | 617 de 617                                                                                                                                                                                                                                   |
| WebKit (el motor de Safari), las pantallas de la etapa | 126 de 128. Las otras 2 son formularios públicos sin cambios (radicar una PQRSF y verificar un documento), que ya fallaban en la etapa 5: lo escrito antes de que cargue la página se borra                                                  |
| Movimiento normal                                      | 124 de 128 en Chromium. Dos son de la portada de la vitrina, que se mide mientras aparecen los títulos. Una exige movimiento reducido y no aplica aquí. La del asistente de cotizaciones pasa si se espera a que termine la entrada (4 de 4) |
| Accesibilidad (axe) y ancho                            | Sin violaciones a 1440 y a 390 px, claro y oscuro, con una fila abierta. Sin desborde a 390 px                                                                                                                                               |
| Botones sin ícono                                      | Ninguno en las pantallas revisadas                                                                                                                                                                                                           |
| Pruebas de la web                                      | 1.414 en verde; ramas 85,31 % (mínimo 85 %)                                                                                                                                                                                                  |
| Pruebas de `@arza/ui`                                  | 94 en verde                                                                                                                                                                                                                                  |
| Tipos, ESLint de los archivos cambiados y límites      | En verde                                                                                                                                                                                                                                     |
| Tamaño comprimido de la web                            | Navegador: de 2.433 a 2.480 KiB (+47), sumando todos los archivos. Servidor: de 3.321 a 3.343 KiB (+22)                                                                                                                                      |

### Tamaño en Cloudflare

Medido el 29/12/2026 en Windows con `wrangler deploy --dry-run`, sin publicar. El límite del plan gratuito, según `docs/runbooks/vista-previa-cloudflare.md` de la rama `deploy/cloudflare`, es de 3 MB (3.072 KiB).

| Copia                             | Comprimido  | Frente al límite    |
| --------------------------------- | ----------- | ------------------- |
| 11/12/2026, medición anterior     | 2.908,6 KiB | Cabía               |
| `main` (`93d5442e`), sin «Franja» | 3.843,1 KiB | Se pasa por 771 KiB |
| Etapas 1 a 8 (`cafbdfde`)         | 3.901,4 KiB | Se pasa por 829 KiB |

- «Franja» suma 58 KiB; `main` ya no cabía.
- Unos 600 KiB son de `next/og`, que genera la imagen para compartir (`apps/web/src/app/(public)/opengraph-image.tsx`). Con una imagen fija la web quedaría cerca de 3.300 KiB, todavía por encima.
- No impide fusionar en `main` ni afecta al servidor propio. Actualizar `deploy/cloudflare` exige antes el plan pagado o reducir la web.
- La cifra en Cloudflare puede variar un poco: las versiones de algunas dependencias no son idénticas a las de esa rama.

### Pendientes

- Decisión del propietario: la vista previa de Cloudflare no cabe en el plan gratuito. No actualice `deploy/cloudflare` hasta resolverlo.
- Probar el toque en un celular real.
- Decisión del propietario: algunos formularios públicos pierden lo escrito si se llenan antes de que termine de cargar la página. Ya pasaba antes de este trabajo.
- El propietario revisa las ocho solicitudes. Se fusionan en orden, de la 1 a la 8.
