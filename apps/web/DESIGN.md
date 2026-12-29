# Lenguaje visual de la vitrina pública

«Retícula viva», 12/2026. Este documento rige solo el sitio público (`app/(public)`, todo lo que está
dentro de `#inicio`). La plataforma interna y el portal siguen los lineamientos B22A.

## Dirección

Una cartelera de afiches sobre una retícula: títulos grandes, fotos reales en dos azules y la franja
inclinada del logotipo. No lleva capturas de la plataforma como imagen de venta, ni cifras, clientes o
testimonios. Lo ilustrativo dice «Datos de ejemplo». No se muestran números ni códigos de documento.

## Fotos, YU y video

- Las fotos están en `public/vitrina` y se muestran con `SitePhoto`. Su origen va en
  `docs/vitrina/fotos-fuentes.md`. La franja es `SiteStripe`.
- **YU** es el asistente (`Yu`): sigue el cursor con la mirada, máximo 2 px. Su ventana es propia de la
  vitrina y no se arrastra. En el celular va siempre encima de la barra de accesos.
- El video (`public/site/arza-one.*`) no está en la portada. Se inserta en una publicación con un
  párrafo que diga `[video:arza-one]`. `SiteFilm` también sale en la vista previa de la plataforma: solo
  usa utilidades, nunca clases de `site.css`.
- La vitrina es comercial: la gestión interna de SST no se menciona.

## Superficies y color

- Los estilos están en `app/(public)/site.css`, sin capa. Los colores se declaran una sola vez en
  `:where(#inicio, .site-theme)` con `light-dark()`. Lo que se abre fuera de `#inicio` (menú del
  celular, ventana de YU) lleva `site-theme`.
- Las secciones azules llevan `site-dark`, que cambia el texto y el anillo de foco.
- Las letras de contorno se rellenan con el color del fondo (`paint-order: stroke fill`): la fuente
  variable cruza los trazos por dentro.

## Tipografía y composición

- Montserrat con `Montserrat Fallback`. Los títulos de sección usan `SiteTitle`. No hay etiquetas sobre
  los títulos.
- `site-frame` mide hasta 1.240 px.
- Orden de la portada: afiches, cinta de anuncios y accesos, plataforma, banda de palabras, reglas de
  cada país, servicios, cotizar, publicaciones, ingresar, verificar y cierre.
- La cinta muestra los comunicados para clientes (`GET /v1/public/announcements`). Sin comunicados,
  solo quedan los accesos.
- «Reglas de cada país» queda fija y avanza de lado si el bloque cabe en la pantalla. Si no cabe, en el
  celular o con movimiento reducido, es un carrusel. Los datos de un país van en `country-data.ts`.
- La cotización va en tres pasos y no trae un servicio elegido, salvo que llegue en la dirección
  (`?servicio=`).
- Verificar solo dice «El archivo no cambió» cuando el visitante cargó el PDF y coincide.

## Movimiento

- Una pieza entra al bajar si lleva `data-enter` (`title`, `text`, `rows`, `photo` o `plane`).
  `SiteMotion` pone `data-pre` solo a lo que está debajo de la pantalla. Sin JavaScript, todo se ve.
- El corrimiento inicial nunca pasa del margen lateral (`min(36px, 4vw)`). Si pasa, la página se corre
  de lado en el celular.
- Todo lo que se mueve solo tiene su botón para detenerlo.
- Con movimiento reducido, todo queda quieto y completo.

## Datos de la empresa

La razón social, el NIT y la dirección vienen de la empresa y de su sede principal. El teléfono,
WhatsApp, el correo, el horario y las redes se editan en «Sitio web › Datos de la empresa». La vitrina
los lee de `GET /v1/public/profile` (`features/site/site-profile.tsx`) y no muestra lo que está vacío.
