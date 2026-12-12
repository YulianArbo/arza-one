# Mantenimiento: ajuste de la vitrina pública

- Fecha: 11/12/2026. Plan aprobado por el propietario («Acepto»), con las sugerencias que ese plan proponía.
- Referencia: paquete `PLAN-VITRINA-PUBLICA-ARZA-ONE.md` (06/12/2026), prototipo `vitrina-arza-one-ampliada.html` y sus capturas. No se asignó número de bloque.
- Rama `feat/site-showcase-refresh`, en una copia aparte (`C:\Users\yeaze\arza-one-vitrina`) creada desde `origin/main` (`e5fc10c5`).
- Solo frontend del sitio público. Sin cambios de API, contratos, permisos, migraciones ni dependencias. El panel interno y el portal no cambian.

## Qué cambió

| Superficie      | Cambio                                                                                                                                                                                                                                                                                                                |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Encabezado      | Menú Plataforma, Servicios, Recursos y Atención («Campañas» solo con una campaña aprobada). Desde 1024 px, enlaces en línea. En pantallas más angostas, botón «Menú» con panel lateral (se cierra al elegir un enlace o con Escape y devuelve el foco).                                                               |
| Sección actual  | El enlace de la sección que se lee lleva `aria-current="location"` y un subrayado, no solo color.                                                                                                                                                                                                                     |
| Línea de avance | Línea fina bajo el encabezado, solo en la portada. Se pinta sin re-renderizar, se recalcula si la página cambia de alto y no aparece si todo cabe en pantalla. Es decorativa (`aria-hidden`).                                                                                                                         |
| Anclajes        | `scroll-padding-top` usa la altura real del encabezado (`--site-header-height`), así los títulos no quedan tapados con campaña o texto ampliado.                                                                                                                                                                      |
| Apariencia      | Lista «Apariencia» con Claro, Oscuro y Sistema. En celular está dentro del menú. Usa el mismo `ThemeProvider` y la misma cookie: se recuerda solo con las cookies de preferencias aceptadas. `ThemeMenu` de la aplicación y del portal no cambió.                                                                     |
| Portada         | «Gestione su operación en un solo lugar.», con «Explorar la plataforma» y «Solicitar cotización». Vista ilustrativa de ARZA ONE dibujada con HTML y CSS, con datos de ejemplo y oculta a lectores de pantalla. Atajos: cotización, verificación, PQRSF y portal. Se retiró el espacio «Disponible pronto» del video.  |
| Explorador      | Seis tareas en pestañas WAI-ARIA (flechas, Inicio, Fin): Documentos, Proyectos, Comercial y terceros, Aprobaciones y tareas, Privacidad y Auditoría. Cada una tiene una vista de ejemplo. Debajo, «Y además» nombra los demás módulos. «Solicitar una presentación» abre la cotización con «Soluciones SaaS» elegido. |
| Campañas        | Lista `SITE_CAMPAIGNS` en `site-content.ts`, vacía: no hay barra superior, sección ni enlace. Para publicar una campaña aprobada, se agrega allí.                                                                                                                                                                     |
| Servicios       | Las cinco tarjetas tienen «Cotizar», que abre el formulario con ese servicio ya elegido (`/?servicio=<clave>#cotizar`). Un valor desconocido se ignora. El contrato y el envío no cambian.                                                                                                                            |
| Recursos        | Accesos a proyectos, noticias y preguntas frecuentes, seguidos de los proyectos y noticias publicados (sin cambios en su lectura ni en sus estados vacíos).                                                                                                                                                           |
| Atención        | Tarjetas por intención que separan radicar de consultar (PQRSF y datos personales), más verificación y ayuda. Conservan los anclajes `#verificar` y `#pqrsf`. Los formularios de cotización y contacto siguen visibles.                                                                                               |
| Acceso y pie    | Franja «Ingrese a su espacio». Pie de cinco grupos: marca, Empresa, Producto, Atención y Legal y privacidad. Se agregó «Volver arriba». Las redes sin perfil oficial no se muestran. «X (Twitter)» pasa a «X».                                                                                                        |
| Tipografía      | En el sitio, mientras carga Montserrat se usa Arial ajustada a sus medidas (`Montserrat Fallback`). Así el título no salta al cargar la fuente.                                                                                                                                                                       |
| Retirado        | La tarjeta «Boletín mensual — Disponible pronto», según el plan: se omite hasta que exista un flujo autorizado.                                                                                                                                                                                                       |

Los ids públicos `#plataforma`, `#servicios`, `#proyectos`, `#noticias`, `#cotizar`, `#contacto`, `#verificar` y `#pqrsf` se conservan. Se agregan `#atencion`, `#recursos`, `#acceso` e `#inicio`.

## Archivos

- Nuevos: `features/site/site-nav.tsx`, `use-site-scroll.ts`, `site-theme-select.tsx`, `hero-preview.tsx`, `showcase-content.ts`, `care-sections.tsx`, y las pruebas `site-header.test.tsx`, `care-sections.test.tsx`, `site-home.test.tsx` y `e2e/site-showcase.spec.ts`.
- Modificados: `app/(public)/page.tsx` y `layout.tsx`, `app/globals.css`, y en `features/site/` los archivos `site-chrome.tsx`, `site-sections.tsx`, `platform-showcase.tsx`, `service-sections.tsx`, `site-content.ts`, `site-forms.tsx` (solo la preselección), `entry-list.tsx` y `cookie-consent.tsx` (estilo del enlace del pie). También `e2e/site.spec.ts`, `platform-showcase.test.tsx` y `site-public.test.tsx`.

## Cómo se probó

| Comprobación                                                                     | Resultado                                                                          |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `git diff --check`, Prettier de los archivos de la tarea                         | Sin problemas                                                                      |
| `pnpm --filter @arza/web typecheck`                                              | Sin errores                                                                        |
| ESLint de `apps/web` (`--max-warnings 0`)                                        | Sin errores                                                                        |
| `pnpm unused` (knip)                                                             | Sin problemas                                                                      |
| `pnpm boundaries` (tras `pnpm build:types`)                                      | Sin violaciones                                                                    |
| Vitest de `src/features/site`                                                    | 40 de 40                                                                           |
| Vitest de la web con cobertura                                                   | 215 archivos, 1.207 de 1.207; cobertura 95,6 % líneas y 85,1 % ramas (mínimo 85 %) |
| `pnpm turbo run build --filter=@arza/web`                                        | Compila                                                                            |
| Playwright: `site`, `site-entries`, `site-showcase`, `surfaces`, `accessibility` | 52 de 52, incluido axe en claro y oscuro en `/` y en 390 px                        |

Pruebas en navegador nuevas: menú a 320 y 390 px sin desborde horizontal; Escape devuelve el foco; anclaje directo, Atrás y Adelante; avance que sube y baja, y sección actual; «Cotizar» con servicio elegido; menú desde `/noticias`; preferencias revocadas que borran la cookie del tema; «Volver arriba» con teclado. Se reforzaron las pruebas existentes: el tema elegido se verifica en `<html>` y tras recargar, y la PQRSF se comprueba con sus dos enlaces.

Las pruebas que dependían de los textos anteriores se actualizaron a los nuevos, con comprobaciones equivalentes o más estrictas. Ninguna se debilitó.

### Rendimiento (compilación local, `next start`, Chromium sin limitación, 2 o 3 cargas)

| Medida                           | Antes            | Después          |
| -------------------------------- | ---------------- | ---------------- |
| JS de la portada (sin comprimir) | 1.116 KB         | 1.122 KB         |
| CSS                              | 54 KB            | 57 KB            |
| CLS 390 px / 1440 px             | 0,0121 / 0,0007  | 0 / 0            |
| LCP 390 px                       | 464–524 ms       | 536–608 ms       |
| LCP 1440 px                      | 672–872 ms       | 528–608 ms       |
| Alto de la página 390 / 1440 px  | 6.978 / 4.106 px | 9.852 / 5.561 px |

En la primera medición el CLS de escritorio subió a 0,109: el título cambiaba de líneas al cargar Montserrat. Se corrigió con la fuente de respaldo ajustada y quitando la animación de entrada del texto de la portada. Las medidas son locales y tienen ruido; deben repetirse en el servidor de pruebas.

## Pendiente (decisión del propietario)

1. **Datos de la empresa antes de publicar.** El pie y el contacto muestran `[NIT]`, `[TELÉFONO]`, `[CORREO COMERCIAL]`, `[DIRECCIÓN]` y `[HORARIO DE ATENCIÓN]`. Se entregan en `COMPANY` (`site-content.ts`).
2. **Redes sociales.** Ninguna tiene URL oficial, así que no se muestra ninguna. Se activan agregando la URL en `SOCIAL_NETWORKS`.
3. **Campañas.** No hay ninguna aprobada. El «Diagnóstico digital» del prototipo es ilustrativo y no se publicó.
4. **Textos.** Revisar el título, los textos de la portada y del explorador, y los datos de ejemplo de las vistas ilustrativas.
5. **Diferencia documental.** El manual 16.2 cita Inter para el texto y Montserrat 600 y 700 para los títulos. El código usa solo Montserrat (decisión del 31/10/2026) con títulos en 600 y nada más grueso (`tokens.css`). Por eso no se agregó el peso 700 que sugería el plan. Falta decidir si se actualiza el manual.
6. **Verificar certificados de otro tipo.** El sitio aclara que verifica documentos firmados en ARZA ONE. Otros certificados necesitan su propio alcance.
7. **Baja de comunicaciones.** El pie no tiene enlace a `/baja`; la baja sigue funcionando con el enlace personal del mensaje. Se sugiere explicarla en una pregunta frecuente publicada desde «Sitio web».

## Cómo probarlo

1. En la copia `C:\Users\yeaze\arza-one-vitrina`: `pnpm turbo run build --filter=@arza/web`.
2. Abra la vista previa «vitrina-construida» (puerto 3201) o ejecute `pnpm --filter @arza/web test:e2e site.spec.ts site-entries.spec.ts site-showcase.spec.ts`.
3. En la portada: baje y suba para ver la línea y la sección marcada. Pruebe las pestañas del explorador con el ratón y con las flechas. Use «Cotizar» en un servicio. Cambie la apariencia. Reduzca la ventana a celular y use «Menú».
