# Mantenimiento: vitrina inmersiva y datos de la empresa

- Fecha: 12/12/2026. Plan aprobado por el propietario («Apruebo el plan»), en etapas E0 a E5, cada una autorizada («Seguir con E2», «Seguir con E3», «Seguir con E4», «Seguir con E5»).
- Dirección visual elegida por el propietario: «Lo de siempre» (canon). Referencias: Linear, Stripe, Vercel, Siigo y Alegra.
- Decisiones del propietario:
  - Los datos de la empresa se editan desde la plataforma.
  - Las imágenes son el producto real más ilustración.
  - La vitrina tiene un lenguaje visual propio.
- Rama `feat/vitrina-inmersiva`, en una copia aparte (`C:\Users\yeaze\arza-one-vitrina-inmersiva`) creada desde `main` (`50c2e5be`). No se asignó número de bloque.
- Se pidió conservar todo el contenido y el pie de página. Lo único nuevo son los datos de la empresa: redes sociales, dirección y NIT, más teléfono, WhatsApp, correo y horario. Las políticas llegan después.

## Qué cambió en la vitrina

| Superficie              | Cambio                                                                                                                                                                                                                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base visual (E1)        | Tokens propios dentro de `#inicio`: fondo, tarjeta, borde, luces azules y la curva `--ease-out`. Movimiento: botones que responden al cursor y al presionar, subrayados que se dibujan, tarjetas que suben 2 px y una sola entrada de la portada. Todo respeta el movimiento reducido. |
| Portada (E2)            | Título centrado «Gestione su operación en un solo lugar.» y dos acciones: «Solicitar demostración» y «Cotizar un proyecto». Debajo, la pantalla «Su jornada» de ARZA ONE en un marco de aplicación, con datos de ejemplo marcados como tales.                                          |
| Plataforma (E2)         | Las seis tareas pasan de pestañas a capítulos. En escritorio, la pantalla queda fija y cambia según la tarea que se lee (`aria-current="step"`). En celular, cada capítulo trae su pantalla.                                                                                           |
| Servicios (E3)          | Lista con líneas y título fijo a la izquierda. Cada servicio conserva «Cotizar» con el servicio elegido.                                                                                                                                                                               |
| Recursos (E3)           | Accesos en píldoras. Proyectos y noticias publicados en dos columnas, con los mismos estados vacíos.                                                                                                                                                                                   |
| Atención (E3)           | Acciones abiertas con flecha. Se conservan los anclajes `#verificar`, `#pqrsf` y `#datos-personales`.                                                                                                                                                                                  |
| Cotizar y contacto (E3) | Título fijo a la izquierda y formulario en un panel. El contacto muestra los datos registrados de la empresa.                                                                                                                                                                          |
| Cierre (E3)             | Franja oscura «Ingrese a su espacio» con luz azul.                                                                                                                                                                                                                                     |
| Pie                     | Misma estructura de cinco grupos. Solo cambió el origen de los datos (ver abajo).                                                                                                                                                                                                      |

Retirado: las etiquetas sobre los títulos y los marcadores entre corchetes ([NIT], [TELÉFONO], …).

## Datos de la empresa (E4)

- **Pantalla nueva:** «Sitio web › Datos de la empresa» (`/app/sitio-web/datos-empresa`), con el permiso existente `web.page.manage`.
  - Se editan el teléfono, WhatsApp, el correo comercial, el horario y seis redes: Facebook, Instagram, X, LinkedIn, YouTube y TikTok.
  - Cada red solo acepta `https://` y el dominio de esa red.
- **Datos que no se editan aquí:** la razón social, el NIT y la dirección se leen de la empresa y de su sede principal activa. Se cambian en «Administración › Empresa».
- **API:**
  - `GET /v1/public/profile` es público, de solo lectura, con límite de lectura.
  - `GET` y `PUT /v1/site/profile` exigen sesión y `web.page.manage`. El primer guardado va sin `If-Match`; los siguientes llevan la versión vista, y una versión vieja responde 409.
- **Base de datos:**
  - Tabla `web_site_profiles` (migración `20261219000000_web_site_profile`), una fila por empresa.
  - `tenant_id` con RLS forzada, columnas de control con su disparador y comprobación `https` en las redes.
  - Cada guardado registra la auditoría `web.site_profile.update` y el evento `web.profile.updated` en la misma transacción.
- **Vitrina:** `features/site/site-profile.tsx` muestra solo lo registrado.
  - Contacto: horario, teléfono (`tel:`), WhatsApp (`wa.me`), correo (`mailto:`) y oficina.
  - Pie: la línea de identificación y los íconos de las redes que tengan dirección.
  - Sin datos, no aparece nada.
- **Documentación:** contratos en `packages/contracts/src/site/profile.ts` y OpenAPI regenerado.

## Correcciones de la verificación (E5)

- Desborde lateral en celulares:
  - La tarjeta «Pendientes de hoy» de la portada (`min-w-0`).
  - Los halos de luz de «Cotizar» y de la franja de la plataforma (`overflow-x-clip`, que conserva la pantalla fija).
- `publicProfile` dejó de exportarse, por aviso de knip.
- Las pruebas de navegador simulan por defecto `/v1/public/profile` sin datos, como en una instalación nueva.
- Ajustes de las pruebas al nuevo diseño:
  - El título de servicios ahora es «Servicios de ARZA TECH para su empresa».
  - El ancho máximo de 1.400 px se mide en el contenedor de recursos.

## Archivos

- API, nuevos:
  - `modules/web/application/site-profile.ts`
  - `modules/web/interface/site-profile.controller.ts`
  - la migración
  - `test/int/site/profile.int.test.ts`
- API, modificados:
  - `schema.prisma`
  - `core/application/site-directory.ts` (`mainSiteAddress`) y `core/index.ts`
  - `web.module.ts`
  - `openapi.json`
  - `test/access.test.ts` (ruta pública autorizada)
  - `test/support/api-paths-site.ts`
  - `site-scenario.ts` (ayudante `put`)
- Contratos: `site/profile.ts` (nuevo) y `site/index.ts`.
- Web, nuevos:
  - `features/site/app-frame.tsx` y `site-profile.tsx`
  - `features/website/profile-panel.tsx`
  - la página `datos-empresa`
  - las pruebas `site-profile.test.tsx`, `profile-panel.test.tsx` y `e2e/site-layout.spec.ts`
  - `PRODUCT.md` y `DESIGN.md`
- Web, modificados:
  - `globals.css`
  - `app/(public)/page.tsx`
  - en `features/site/`: `site-sections`, `platform-showcase`, `hero-preview`, `service-sections`, `care-sections`, `entry-list`, `site-chrome`, `site-content`, `site-nav` y `cookie-consent` (clase de presión)
  - `features/website/` (`labels`, `queries`, `website-home`)
  - `app-shell/submodules.ts`
  - pruebas unitarias y E2E del sitio
- No se agregan dependencias.

## Cómo se probó

| Comprobación                                                                                                                          | Resultado                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Tipado de API y web (`tsc --noEmit`)                                                                                                  | Sin errores                                                                                      |
| ESLint de los archivos tocados (`--max-warnings 0`)                                                                                   | Sin errores                                                                                      |
| Prettier (`pnpm format:check`)                                                                                                        | Sin problemas en los archivos de la tarea (avisa solo sobre `.impeccable/`, que no se incorpora) |
| `git diff --check`                                                                                                                    | Sin problemas                                                                                    |
| Límites de dependencias (`pnpm boundaries`)                                                                                           | Sin violaciones (3.213 módulos)                                                                  |
| Código sin usar (`pnpm unused`, knip)                                                                                                 | Sin hallazgos                                                                                    |
| Vitest de contratos                                                                                                                   | 353 aprobadas                                                                                    |
| Vitest de la web: sitio, sitio web y atención                                                                                         | 75 aprobadas                                                                                     |
| Vitest de la API: OpenAPI y acceso                                                                                                    | 14 aprobadas                                                                                     |
| Integración en PostgreSQL desechable: datos de la empresa, migraciones desde cero, permisos de la base y sitio sin configurar         | 21 aprobadas                                                                                     |
| Playwright de la vitrina, incluido axe en claro y oscuro, sin desborde a 320, 390, 768, 1024 y 1440, y pantalla fija de la plataforma | 24 aprobadas                                                                                     |
| Playwright completo de la web (`next build` y `playwright test`)                                                                      | 467 aprobadas (15,9 min)                                                                         |
| Vitest de toda la web                                                                                                                 | 1.214 aprobadas (217 archivos)                                                                   |
| Desplazamiento de diseño (CLS) de la portada, al cargar y al recorrerla, a 1440 y 390 px                                              | 0                                                                                                |

Integración de datos de la empresa:

- Primer guardado y edición con la versión vista.
- 409 con una versión vieja o al crear cuando ya existe la fila.
- 422 con una red de otro dominio, con `http` o con un correo inválido.
- 403 para COLABORADOR.
- Aislamiento: lo guardado por otra empresa no se ve en la vitrina, pero sí en su propia administración.
- Dos registros de auditoría.

## Pendientes

- **Del propietario:**
  - Llenar los datos en «Sitio web › Datos de la empresa» y revisar la sede principal en «Administración › Empresa».
  - Entregar las políticas.
  - Decidir si quiere un permiso aparte para los datos de contacto (hoy usa `web.page.manage`).
- **No verificado:**
  - La pantalla de gestión en un navegador con sesión real (sí la cubren las pruebas unitarias y de integración).
  - Los formularios de cotización y contacto contra la API local, porque la API solo admite el puerto 3000 y esta copia usa el 3100.
- Fusionado en `main` con el PR #153 (`138ef47b`) el 12/12/2026, CI en verde. El propietario agregó `fba4094f`: purga definitiva de los datos de contacto (migración `20261219010000_web_site_profile_purge`) y su verificación de auditoría.
- Migraciones aplicadas en la base local del propietario el 13/12/2026.
- No está desplegado. La vista previa de Cloudflare se sincroniza con un PR aparte hacia `deploy/cloudflare`.
- `apps/web/.impeccable/` contiene los bocetos de trabajo de la dirección visual. No se incorpora al repositorio.
