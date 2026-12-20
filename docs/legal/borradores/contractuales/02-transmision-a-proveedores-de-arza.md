# Transmisión de datos a los proveedores de ARZA (ARZA como responsable)

> **BORRADOR elaborado con IA el 13/12/2026. Documento contractual, no público.** Requiere revisión
> jurídica colombiana.

Cuando ARZA es **responsable** (datos de sus clientes, prospectos, visitantes, colaboradores,
candidatos y proveedores) y un proveedor los trata por su cuenta, se necesita un contrato de
transmisión con lo que exige el artículo 25 del Decreto 1377 de 2013: alcance, actividades por cuenta
de ARZA y obligaciones del proveedor (principios, seguridad y confidencialidad). Se usa **CT-DG-001**
con ARZA como EL RESPONSABLE.

Con proveedores grandes que no firman contratos a la medida (nube, IA), la práctica habitual es
aceptar su propio acuerdo de tratamiento de datos. En ese caso, antes de aceptarlo, se revisa que
cubra lo del artículo 25 y las cláusulas novena (tratamiento fuera de Colombia), décima (incidentes)
y décima segunda (IA) de CT-DG-001, y se deja la revisión archivada.

| Proveedor                                              | Qué datos recibe                                                  | Instrumento                                                                                                              | Estado                                                                    |
| ------------------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Oracle Cloud Infrastructure, región Bogotá (propuesto) | Todos los de la plataforma, alojados                              | Acuerdo de tratamiento de Oracle, revisado contra CT-DG-001                                                              | Contratar después de constituir                                           |
| Oracle Email Delivery (propuesto)                      | Nombre y correo de destinatarios y el contenido de los correos    | El mismo acuerdo de Oracle                                                                                               | Confirmar disponibilidad en Bogotá                                        |
| Oracle, otra región (propuesto)                        | Reportes técnicos de error                                        | El mismo acuerdo de Oracle                                                                                               | Decidir región                                                            |
| Anthropic, PBC (EE. UU.)                               | Preguntas con datos personales borrados y fragmentos de contenido | Términos comerciales con DPA; verificado que no entrena con los datos del cliente. Falta confirmar plazo de conservación | **Requisito antes de activar la IA**                                      |
| Cloudflare                                             | —                                                                 | —                                                                                                                        | **No se usa en producción** (decisión: solo Oracle). Si cambia, agregarlo |
| Contador público y proveedor de nómina electrónica     | Datos contables, de terceros y de nómina                          | CT-FIN-001 + CT-DG-001                                                                                                   | Al contratar                                                              |

Los prestadores de salud ocupacional y la ARL pueden actuar como **responsables** independientes por
mandato legal; en ese caso no es transmisión sino entrega por obligación legal. La ARL, la IPS de salud ocupacional y el operador de PILA se tratan así en este borrador (ver
`../proveedores-propuestos.md`).

**Ningún acuerdo se firma ni se acepta a nombre de ARZA TECH S.A.S. antes de inscribirla en la Cámara
de Comercio** (Ley 1258 de 2008, art. 7).
