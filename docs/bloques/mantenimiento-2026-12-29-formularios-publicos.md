# Formularios públicos que borraban lo escrito

Plan aprobado por el propietario el 29/12/2026. **Estado: fusionado (solicitud 194).**

## Qué pasaba

La página se dibuja antes de que el navegador cargue su lógica. Lo escrito en ese momento se veía, pero el formulario no lo recibía: al enviar, pedía llenar el campo y lo borraba. El botón de enviar ya esperaba; los campos, no. Se veía sobre todo en Safari y con conexiones lentas.

## Qué se hizo

- Pieza nueva `ReadyFields` (`apps/web/src/components/ready-fields.tsx`): los campos se activan cuando la página está lista. Mientras tanto conservan su aspecto.
- Se usa en radicar y consultar una PQRSF, enviar y consultar una solicitud de derechos del titular, y verificar un documento, en su página y en la portada.
- No cambian textos, validaciones, avisos legales ni lo que se envía. Sin cambios en API, contratos, base de datos ni dependencias.

Contacto, cotización y encuesta no lo necesitan: aparecen cuando la página ya cargó.

## Cómo probarlo

1. En el computador, abra `/pqrsf` con las herramientas del navegador en «Red» › «3G lenta».
2. Intente escribir apenas aparezca el formulario: el campo todavía no recibe texto.
3. Cuando lo reciba, llene el formulario y envíelo: no debe pedir campos ya llenos.
4. Repita en `/pqrsf/consulta`, `/derechos-del-titular`, `/derechos-del-titular/consulta`, `/verificar` y en la portada, en «Verifique un documento firmado».

## Verificación

| Revisión                                                       | Resultado                                                  |
| -------------------------------------------------------------- | ---------------------------------------------------------- |
| Conexión lenta (`e2e/early-input.spec.ts`), versión anterior   | falla en los 6 formularios, como se esperaba               |
| Conexión lenta, versión corregida                              | 6 de 6 en Chromium y en WebKit                             |
| WebKit: PQRSF, derechos del titular, firmas y vitrina          | 74 de 74; incluye las 3 que fallaban por esto              |
| Chromium: las mismas, acceso, seguridad, accesibilidad y sitio | 132 de 132                                                 |
| Unitarias de la web                                            | 1.415; ramas 85,31 %                                       |
| Aspecto antes y después, 1440 y 390 px                         | portada idéntica; en las demás solo cambia la hora del pie |

## Segunda parte: iniciar sesión y recuperar contraseña (30/12/2026)

Aprobada por el propietario el 30/12/2026. **Estado: construida, en solicitud en borrador.** La primera parte se fusionó con la solicitud 194 (`4b0f925f`).

Estas dos pantallas tenían el mismo problema. Aquí los campos no se bloquean, porque eso puede estorbar a los gestores de contraseñas. Apenas la página está lista, el formulario recoge lo que ya tengan el correo y la contraseña (`useEarlyText`, en `apps/web/src/lib/hydration/use-early-text.ts`).

- Sirve para lo escrito a mano y para lo que llene el navegador.
- La contraseña va solo al formulario, igual que si se acabara de escribir. No se guarda ni se registra.
- No cambian el aspecto, los mensajes, las reglas de acceso ni lo que se envía.
- Activar cuenta, contraseña nueva, segundo factor y aceptar términos no lo necesitan: aparecen cuando la página ya cargó.

**Cómo probarlo:** con «3G lenta», escriba el correo y la contraseña apenas aparezca `/iniciar-sesion` y pulse el botón cuando se active. Debe entrar sin volver a pedirlos. Repita en `/recuperar-contrasena`.

| Revisión                                                                            | Resultado                                            |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Cuatro pruebas nuevas (escrito y llenado automático), versión anterior              | fallan las 4, como se esperaba                       |
| Chromium: conexión lenta, acceso, segundo factor, seguridad, accesibilidad e Inicio | 63 de 63                                             |
| WebKit: las mismas                                                                  | 62 de 63 la primera vez; 63 de 63 en dos vueltas más |
| Unitarias de la web                                                                 | en verde; ramas 85,31 %                              |

La que falló una vez en WebKit fue «cambiar la contraseña» en Mi perfil. No se encontró la causa ni se pudo repetir: pasó 38 veces seguidas sola, 30 de ellas con más carga, y en las dos vueltas completas. En esa pantalla el campo aparece vacío y la corrección no actúa.

## Pendientes

- El propietario prueba una vez con su gestor de contraseñas real; aquí solo se simuló.
- Si «cambiar la contraseña» vuelve a fallar en WebKit, revisar el registro de esa falla.

## Arreglos relacionados (30/12/2026)

- **Puerto 443 (solicitud 195):** los equipos de GitHub traen un programa propio, `outbound-proxy`, en `127.0.0.2:443`, y Caddy no podía abrir el puerto. Los ensayos usan ahora solo `127.0.0.1` (`CADDY_BIND`). Sin esa variable, la configuración de pruebas y de producción es idéntica a la anterior.
- **Prueba nocturna (solicitud 196):** `legal-notice.int.test.ts` fallaba entre las 11 p. m. y la medianoche al final de cada semestre. Ahora simula el último instante del día.
