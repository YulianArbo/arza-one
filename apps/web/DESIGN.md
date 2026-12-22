# Lenguaje visual de la vitrina pública

Vitrina inmersiva y con material propio, 12/2026. Este documento rige solo el sitio público (`app/(public)`, todo lo que
está dentro de `#inicio`). La plataforma interna y el portal siguen los lineamientos B22A.

## Dirección

Una vitrina de producto de software, en la línea de Linear, Stripe y Vercel, hecha para la empresa
colombiana. La idea que une la página es la de la marca: **de las islas a una sola empresa, de la A a
la Z**. El producto y la ilustración la cuentan juntos: cada pantalla muestra ARZA ONE con datos de
ejemplo y el aviso «Datos de ejemplo». No hay capturas inventadas ni cifras de clientes.

## Ilustración, YU y video

- Todo el material es propio: ilustraciones 3D hechas para ARZA ONE. No se usan fotos de banco ni
  personas reales (decisión del propietario, 21/12/2026).
- Viven en `features/site/media/` y se muestran con `SiteArt`. Cómo se hacen: `media/LEAME.md`.
- **YU** es el avatar y el asistente. `Yu` lo muestra de cuerpo o de cara y sigue el cursor con la
  mirada. En el chat se arrastra a cualquier parte, con flechas o de esquina en esquina.
- La vitrina es comercial: qué se desarrolla, qué se vende y novedades. La gestión interna de SST no
  se menciona. Las piezas no llevan datos de contacto.
- Todo texto sobre ilustración lleva su velo azul noche (`site-hero-shade`, `site-tile-shade`,
  `site-banner-shade`, `site-about-shade`) y contraste mínimo de 4,5:1. En tarjetas, el texto va
  fuera de la imagen.
- El video (`public/site/arza-one.*`, 1 min 11 s) lo presenta YU, hablado y con subtítulos en
  español e inglés (`.vtt`). No arranca solo ni se descarga hasta que el visitante lo pide. En un
  artículo se inserta con un párrafo que diga `[video:arza-one]`.
- Sobre la portada el encabezado va transparente y fijo (`data-site-hero`, `data-top`). El selector
  de apariencia es el mismo de la plataforma (`ThemeMenu`).
- El logo del encabezado mide 32 px en escritorio para que sus trazos caigan en píxeles enteros.

## Superficies y color

- Los tokens propios de la vitrina se declaran en `#inicio` (`app/globals.css`), sin capa, para
  ganar a las utilidades de los componentes compartidos sin modificarlos.
- Fondo `light-dark(#f6f7f9, #07080b)` y tarjeta `light-dark(#ffffff, #0c0e12)`. El acento es el
  azul de la marca (`--site-glow`, `--site-glow-soft`); no se usan violeta ni texto con degradado.
- La profundidad sale de la luz, no de las cajas:
  - `site-stage`: halo detrás del producto.
  - `site-band`: franja oscura de la plataforma.
  - `site-close`: luz del cierre.
- Un halo nunca puede crear desplazamiento lateral. Toda sección que lo use lleva `overflow-hidden`
  u `overflow-x-clip`; `clip` conserva la pantalla fija de los capítulos.

## Tipografía

- Montserrat con `Montserrat Fallback`, que evita el salto al cargar la fuente.
- `site-display` para el título de la portada y del cierre: `clamp(2.375rem, 5.4vw, 4.75rem)`,
  peso 800 y letras juntas (-0.035em).
- `text-section` para los títulos de sección. No hay etiquetas sobre los títulos ni números de
  sección.

## Composición

- La portada llena la pantalla con la ciudad ilustrada: título y dos acciones a la izquierda, el producto en
  `AppFrame` a la derecha con YU delante, y la banda de accesos en el borde inferior.
- Orden: portada, islas, video, plataforma, piezas, servicios, Colombia, campañas, demostración, Nosotros,
  noticias y proyectos, atención, cotizar, contacto y cierre.
- Noticias: la más reciente en grande y dos al lado. Una sola publicación va con imagen y texto en
  paralelo.
- La plataforma se cuenta por capítulos. En escritorio, la pantalla queda fija mientras se leen las
  tareas; la tarea visible lleva `aria-current="step"`. En celular, cada capítulo trae su pantalla.
- Servicios es una lista con líneas; atención son tarjetas con su ilustración.
- Cotizar y contacto: título fijo a la izquierda y formulario en un panel a la derecha.

## Movimiento

| Clase          | Uso                                                                     |
| -------------- | ----------------------------------------------------------------------- |
| `site-enter`   | Entrada única de la portada al cargar (`--enter-delay`).                |
| `site-press`   | Botones: cambian con el cursor y se reducen a 0,97 al presionar.        |
| `site-lift`    | Tarjetas enlazadas: suben 2 px.                                         |
| `site-link`    | Subrayado que se dibuja.                                                |
| `site-row`     | Filas de lista enlazadas.                                               |
| `site-arrow`   | Flecha que avanza con el cursor.                                        |
| `site-tilt`    | Tarjetas que se inclinan en 3D hacia el cursor.                         |
| `site-reveal`  | Piezas que suben al entrar en pantalla.                                 |
| `site-marquee` | Banda de accesos; se detiene al señalarla, al enfocarla o con su botón. |
| `site-burst`   | Cubos pequeños al presionar un botón o enlace.                          |

- Curva `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` y menos de 300 ms en la interfaz.
- El efecto al pasar el cursor solo aplica con `(hover: hover) and (pointer: fine)`.
- Con movimiento reducido, todo queda quieto y visible.
- Al desplazarse responden las islas que convergen (`site-islands`), los capítulos, las líneas de
  «Nosotros» (`site-converge`) y la llegada de tarjetas y títulos (`site-reveal`). Se hacen con CSS
  (`animation-timeline`); sin soporte o con movimiento reducido quedan quietos y completos. La llegada
  nunca oculta el texto: solo lo desplaza.

## Datos de la empresa

La razón social, el NIT y la dirección vienen de la empresa y de su sede principal. El teléfono,
WhatsApp, el correo, el horario y las redes se editan en «Sitio web › Datos de la empresa». La
vitrina los lee de `GET /v1/public/profile` (`features/site/site-profile.tsx`) y no muestra lo que
está vacío. No se escriben marcadores ni datos de ejemplo en el sitio.
