# Formularios públicos que borraban lo escrito

Plan aprobado por el propietario el 29/12/2026. **Estado: construido, en solicitud en borrador.**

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

## Pendientes

- Iniciar sesión y recuperar contraseña están hechos igual. No se cambiaron porque un campo inactivo puede estorbar a los gestores de contraseñas. Queda a decisión del propietario revisarlo aparte.
