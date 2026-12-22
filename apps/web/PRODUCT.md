# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (vitrina pública):** gerentes, directores y responsables de procesos de pequeñas y
  medianas empresas colombianas que buscan ordenar su operación (documentos, proyectos, clientes,
  aprobaciones, talento humano, calidad, privacidad) o contratar desarrollo de software.
  Llegan desde una referencia, una búsqueda o una campaña y deciden si piden una demostración o
  una cotización. _(Inferido del Manual Maestro y del contenido de la vitrina; confirmar.)_
- **Secundarios:** clientes de ARZA TECH que entran al portal de clientes, colaboradores que
  ingresan a la plataforma, ciudadanos que radican una PQRSF, verifican un documento firmado o
  ejercen sus derechos de datos personales.

## Product Purpose

ARZA ONE es la plataforma empresarial de ARZA TECH S.A.S. (Colombia): reúne en un solo lugar la
operación de la empresa con permisos por cargo, trazabilidad y auditoría. La vitrina pública
presenta ARZA ONE y los servicios de ARZA TECH (software a la medida, consultoría digital, nube,
SaaS y soporte), y atiende los trámites públicos. Éxito: el visitante entiende qué hace ARZA ONE
en la primera pantalla y pide una cotización, una demostración o completa su trámite.

## Positioning

Hecha para la empresa colombiana: plazos en días hábiles de Colombia con festivos, Ley 1581 de
datos personales, firma electrónica con verificación pública, PQRSF, contratos y
debido proceso según el Código Sustantivo del Trabajo. Un solo sistema en vez de hojas de cálculo
y herramientas sueltas.

## Operating Context

Oficina y celular. Los visitantes comparan proveedores, revisan desde el teléfono enlaces
recibidos por correo o WhatsApp, y vuelven para trámites puntuales (PQRSF, verificar un documento,
consultar una solicitud).

## Capabilities and Constraints

- Módulos reales: documentos, proyectos, comercial y terceros, contratos, firma electrónica,
  mesa de ayuda, PQRSF, portal de clientes, finanzas, compras, activos, talento humano, SST,
  calidad, innovación, dirección, privacidad, asistente de IA y multiempresa.
- Stack: Next.js 16 (App Router) y Tailwind 4 en `apps/web`; contenido publicado por la API
  (páginas, textos legales, proyectos, noticias, preguntas frecuentes); formularios públicos de
  contacto, cotización, PQRSF y datos personales.
- La web no accede a la base de datos y no es barrera de seguridad.
- Datos de la empresa: el NIT y la dirección viven en Administración → Empresa y sedes; redes
  sociales, teléfono, correo, WhatsApp y horario se administrarán desde Sitio web (decisión del
  propietario, 11/12/2026). Mientras falte un dato, no se muestra.
- La vitrina también se publica como vista previa en Cloudflare Workers (límite gratuito de 3 MB
  comprimido; la web ocupa 2,9 MB a 11/12/2026).

## Brand Commitments

- Nombre ARZA ONE, empresa ARZA TECH S.A.S.; logo existente (`apps/web/public`).
- Azul de marca `#005afe` y navy `#0d1b2a`; tipografía Montserrat.
- Modo claro, oscuro y del sistema en la vitrina.
- Español de Colombia con trato de usted; fechas dd/mm/aaaa; pesos con $.
- La vitrina tiene lenguaje visual propio, más inmersivo que la plataforma interna (decisión del
  propietario, 11/12/2026). La plataforma interna conserva los lineamientos B22A.
- YU es el nombre del avatar y del asistente (decisión del propietario, 21/12/2026).
- La vitrina es solo comercial: no menciona la gestión interna de SST.
- El pie de página se conserva tal como está.
- Vitrina: el propietario eligió el estándar de la categoría (página de software clásica) el
  11/12/2026, ejecutado al nivel de acabado de Linear, Stripe y Vercel, sin perder la cercanía
  comercial de Siigo y Alegra con la pyme colombiana.

## Evidence on Hand

- Pantallas reales de la plataforma, que pueden capturarse con datos de ejemplo.
- No hay testimonios, clientes, cifras ni precios: no se inventan. Las ilustraciones, el
  avatar YU y el video son propios (`src/features/site/media/LEAME.md`).
- Historia, misión, visión y valores: `src/features/site/about-content.ts`, tomados del manual de
  calidad MN-SGC-001 y del manual de marca.
- Campañas: ninguna aprobada todavía.
- Proyectos y noticias: se publican desde la plataforma; hoy no hay ninguno publicado.

## Product Principles

1. Mostrar el producto funcionando antes que describirlo.
2. Nunca simular datos reales: lo ilustrativo se marca como ejemplo.
3. Cada trámite público a dos clics desde la portada.
4. Hecho para Colombia, dicho con precisión.

## Accessibility & Inclusion

WCAG 2.2 AA; revisión con axe en claro y oscuro; uso desde 320 px; movimiento reducido respetado;
áreas táctiles de al menos 44 px en la vitrina.
