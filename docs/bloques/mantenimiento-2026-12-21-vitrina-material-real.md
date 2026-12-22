# Mantenimiento: vitrina con material propio, YU y página «Nosotros»

- Fecha: 21/12/2026. Pedido del propietario: un rediseño definitivo, serio, inmersivo y animado de la vitrina pública.
- Sin número de bloque. Rama `feat/vitrina-material-propio`.
- El propietario rechazó las fotos de banco de la primera versión y aprobó las piezas propias con ajustes.
- Reemplaza dos decisiones del 12/12/2026: «las imágenes son el producto real más ilustración» y «nada aparece al desplazarse».

## Decisiones del propietario

1. El avatar y el chat se llaman **YU**, y la ventana se mueve a cualquier parte de la pantalla.
2. La apariencia usa el mismo selector de la plataforma.
3. La vitrina y el video son solo comerciales: no mencionan SST.
4. Los accesos de la portada son una banda animada con iconos.
5. Los flyers no llevan datos de contacto.
6. El video es hablado, más largo y con traducción.

## Qué cambió

| Superficie                      | Cambio                                                                                                                                          |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Portada                         | Ciudad ilustrada de noche, YU delante de la plataforma siguiendo el cursor, y banda de nueve accesos en movimiento con botón para detenerla     |
| Islas                           | Hojas de cálculo, mensajes y papeles sueltos se reúnen en ARZA ONE al bajar                                                                     |
| Video                           | 1 min 11 s en Full HD, presentado y hablado por YU, con subtítulos en español e inglés                                                          |
| Lo que puede hacer con ARZA ONE | Sección nueva: seis piezas publicitarias que se deslizan                                                                                        |
| Servicios                       | Cada servicio tiene su ilustración, que cambia al señalarlo                                                                                     |
| Hecha para trabajar en Colombia | Firma electrónica, plazos en días hábiles, PQRSF y Ley 1581                                                                                     |
| Atención                        | Cada trámite tiene su ilustración                                                                                                               |
| Nosotros                        | Página `/nosotros`: historia, origen del nombre, misión, visión, valores, política de calidad y forma de trabajo                                |
| Noticias                        | La más reciente en grande y dos al lado; un artículo puede llevar el video con un párrafo que diga `[video:arza-one]`                           |
| Chat                            | YU se arrastra con el cursor, el dedo o las flechas; un botón lo lleva de esquina en esquina; en escritorio la ventana cambia de tamaño         |
| Logo                            | Ya era vectorial; se ajustó su tamaño a píxeles enteros para que no se vea borroso                                                              |
| Movimiento                      | Tarjetas que se inclinan en 3D, botones con cuerpo, cubos al hacer clic y piezas que llegan al bajar. Con movimiento reducido todo queda quieto |

El componente `floating-chat` es compartido: el asistente interno también se puede mover ahora.

## «Nosotros»: qué se edita y dónde

- La misión, la visión, los valores y la política están en `apps/web/src/features/site/about-content.ts`, copiados del MN-SGC-001 (numeral 6.1). Se cambian después de cambiar el documento oficial.
- La historia se puede reemplazar sin programar: publique una página con la dirección `nosotros` en «Sitio web › Páginas».

## Cómo probarlo

1. Con los servicios locales arriba, inicie la API y la web y abra `http://localhost:3000`.
2. Mueva el cursor: YU lo sigue. Señale la banda de accesos: se detiene.
3. Arrastre a YU a otra parte y haga clic para abrir el chat.
4. Pulse el video. Los subtítulos se activan en el menú del reproductor.
5. Abra «Nosotros» y luego una noticia.

## Datos de ejemplo (solo en el equipo local)

Tres noticias y un proyecto, publicados por el flujo normal con dos cuentas de prueba (`vitrina-redacta@arza-tech.test` y `vitrina-publica@arza-tech.test`). No están en las semillas ni en producción: allá se redactan desde «Sitio web».

## Verificación

- Suite completa de la web: 1.250 pruebas en verde, con la cobertura exigida. Después se dividieron tres funciones largas y se repitieron las pruebas relacionadas (34 en verde).
- Pruebas en navegador de la vitrina: 31 en verde, con accesibilidad en claro y oscuro, sin desborde de 320 a 1.440 px, arrastre de YU, banda y subtítulos. Se corrieron con el Chrome instalado.
- Contraste del texto sobre las ilustraciones, medido en píxeles: mínimo 5,3:1.
- ESLint de los archivos de la vitrina, tipos y compilación de producción, sin errores.
- Video decodificado y comprobado en los dos formatos (Full HD, 71 s, con audio).
- No se corrieron `pnpm check` completo ni las pruebas de la API y el worker: no cambió su código. La integración continua las corre en el PR.

## Pendientes del propietario

- Escuchar la voz del video. Es la voz en español de Windows; antes de usarla en publicidad conviene revisar sus condiciones de uso comercial o grabar una voz propia.
- Confirmar que los apellidos del fundador pueden aparecer en «Nosotros» y que se puede ofrecer la demostración con un proceso del cliente.
- La visión del MN-SGC-001 menciona soporte certificado bajo ISO 9001:2015: confirmar que se publica así.
- Dos conjuntos de valores: se usaron los del MN-SGC-001; el documento de identidad de marca trae otros cinco.
- La plataforma no tiene módulo de foros; si se quiere uno, es un bloque nuevo.
- Los formularios de cotización y contacto no se ven en el equipo local porque esa empresa no tiene publicada la autorización de datos.
- La copia de Cloudflare no se actualizó.
