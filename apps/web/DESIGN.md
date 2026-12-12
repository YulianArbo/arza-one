# Lenguaje visual de la vitrina pública

Vitrina inmersiva, 12/2026. Este documento rige solo el sitio público (`app/(public)`, todo lo que
está dentro de `#inicio`). La plataforma interna y el portal siguen los lineamientos B22A.

## Dirección

Una vitrina de producto de software, en la línea de Linear, Stripe y Vercel, hecha para la empresa
colombiana. El producto real lleva la página: cada pantalla muestra ARZA ONE tal como se ve, con
datos de ejemplo y el aviso «Datos de ejemplo». No hay capturas inventadas ni cifras de clientes.

## Superficies y color

- Los tokens propios de la vitrina se declaran en `#inicio` (`app/globals.css`), sin capa, para
  ganar a las utilidades de los componentes compartidos sin modificarlos.
- Fondo `light-dark(#f6f7f9, #07080b)` y tarjeta `light-dark(#ffffff, #0c0e12)`. El acento es el
  azul de la marca (`--site-glow`, `--site-glow-soft`); no se usan violeta ni texto con degradado.
- La profundidad sale de la luz, no de las cajas:
  - `site-aurora`: luz de la portada.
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

- La portada va centrada: el título, dos acciones y el producto en `AppFrame`
  (`features/site/app-frame.tsx`), recortado abajo con `site-stage-cut`.
- La plataforma se cuenta por capítulos. En escritorio, la pantalla queda fija mientras se leen las
  tareas; la tarea visible lleva `aria-current="step"`. En celular, cada capítulo trae su pantalla.
- Servicios y atención son listas con líneas, no rejillas de tarjetas iguales con ícono.
- Cotizar y contacto: título fijo a la izquierda y formulario en un panel a la derecha.

## Movimiento

| Clase        | Uso                                                              |
| ------------ | ---------------------------------------------------------------- |
| `site-enter` | Entrada única de la portada al cargar (`--enter-delay`).         |
| `site-press` | Botones: cambian con el cursor y se reducen a 0,97 al presionar. |
| `site-lift`  | Tarjetas enlazadas: suben 2 px.                                  |
| `site-link`  | Subrayado que se dibuja.                                         |
| `site-row`   | Filas de lista enlazadas.                                        |
| `site-arrow` | Flecha que avanza con el cursor.                                 |

- Curva `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` y menos de 300 ms en la interfaz.
- El efecto al pasar el cursor solo aplica con `(hover: hover) and (pointer: fine)`.
- Con movimiento reducido, todo queda quieto y visible.
- Nada aparece al desplazarse, salvo el cambio de capítulo de la plataforma.

## Datos de la empresa

La razón social, el NIT y la dirección vienen de la empresa y de su sede principal. El teléfono,
WhatsApp, el correo, el horario y las redes se editan en «Sitio web › Datos de la empresa». La
vitrina los lee de `GET /v1/public/profile` (`features/site/site-profile.tsx`) y no muestra lo que
está vacío. No se escriben marcadores ni datos de ejemplo en el sitio.
