# Vitrina «Retícula viva», 28/12/2026

Rediseño del sitio público según el documento del propietario (versión 12), aprobado el 28/12/2026.
Reemplaza la vitrina inmersiva. Rama `feat/vitrina-reticula-viva`.

## Qué cambió

- **Portada:** cuatro afiches con foto, botones para pasar y pausar, y un recorrido guiado de un minuto.
- **Cinta:** los comunicados para clientes y siete accesos. Sin comunicados, solo quedan los accesos.
- **Plataforma:** cinco capítulos con un afiche que queda fijo mientras se lee.
- **Reglas de cada país:** plazos con festivos, autorizaciones de datos, firma y plazos legales. El
  calendario de ejemplo usa el mismo cálculo de días hábiles de la API.
- **Cotizar:** tres pasos, con revisión en cada uno.
- **Verificar:** se consulta en la misma portada.
- **Publicaciones:** noticias y proyectos juntos, por fecha.
- **Páginas:** «Contacto» es nueva; «Nosotros», el pie, el menú y el chat de YU se rediseñaron.
- El cálculo de días hábiles pasó de la API a `packages/contracts`. La API lo usa igual que antes.

No hay migraciones, permisos, puntos de API ni dependencias nuevas.

## Decisiones

- En la vitrina manda el documento del propietario sobre los lineamientos B22A. La plataforma interna
  no cambió.
- «El archivo no cambió» solo aparece si se cargó el PDF y coincide. Se dice cuántas firmas hay, nunca
  los nombres.
- El botón de ingreso lleva a la pantalla de acceso; no se pide el correo en la portada.
- El chat no muestra un número de preguntas disponibles.
- La apariencia elegida se recuerda solo si el visitante acepta las cookies de preferencias.

## Diferencia con el documento

Los documentos firmados llevan un código, no un QR. Por eso la tarjeta de firma muestra una imagen
ilustrativa y no promete un QR.

## Cómo probarla

1. Abra la portada, pase los afiches, páuselos y pulse «Ver recorrido de 1 minuto».
2. Baje despacio: el afiche de Plataforma y las reglas de cada país quedan fijos.
3. En Servicios pulse la flecha de uno: la cotización abre con ese servicio elegido. Siga los tres pasos.
4. En Verificar escriba el código de un documento de prueba y repita con su PDF.
5. Abra el chat de YU, cambie entre claro y oscuro, y repita en un celular.

## Verificaciones

- Pruebas web: 1.342 de 1.342. Cobertura de líneas 96,7 % y de ramas 85,8 %, cerca del mínimo de 85 %.
- Pruebas de contratos (`core` y `site`): 30 de 30. Pruebas de dominio de `core` en la API: 53 de 53.
- Pruebas en navegador del sitio público y de privacidad: 61 de 61, con revisión de accesibilidad en
  claro y oscuro y de desborde entre 320 y 1.440 px. Se usó el Chromium 1255 ya instalado, no el 1260
  que pide Playwright.
- Analizador en los archivos tocados, tipos web, formato, límites entre módulos y compilación web: sin
  errores.
- Revisión visual en 1.440 y 390 px, y detector de diseño de `impeccable`. Lo que quedó marcado
  (Montserrat, cinta en movimiento y tarjetas) es decisión del propietario.
- **No se corrió en este equipo:** `pnpm check` completo, pruebas de integración, demás pruebas de la
  API ni las otras pruebas en navegador. Las corre GitHub.

## Pendientes

- **Antes de fusionar:** completar `docs/vitrina/fotos-fuentes.md` con autor, página y licencia de cada
  foto. Solo se conoce el autor de una.
- Las fotos muestran personas reconocibles. El propietario aceptó usarlas; la licencia de Unsplash no
  incluye el permiso de quienes aparecen.
- Las ilustraciones 3D siguen en `features/site/media/`, sin uso. Decidir si se borran.
