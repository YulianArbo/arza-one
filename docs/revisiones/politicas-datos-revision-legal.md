# Revisión jurídica de los borradores de políticas y textos legales de ARZA ONE

- Fecha: 13/12/2026
- Quién la hizo: **Claude (IA), asistente de Anthropic**, sin participación de un abogado.
- Autorización: el propietario y futuro representante legal de ARZA TECH S.A.S. pidió el 13/12/2026
  que Claude hiciera esta revisión «como todo un abogado», igual que la de B51
  (`B51-revision-legal.md`), y asume el riesgo de no contar con un abogado.
- Alcance: todo `docs/legal/borradores/` (públicos, contractuales e internos), contrastado con los
  documentos oficiales PL-DG-002, FT-DG-003, CT-DG-001, CT-COM-002, RE-SGC-005 y DC-DG-001, y con lo
  que el código de ARZA ONE hace de verdad.

> **Esta no es una revisión independiente ni un concepto jurídico.** No la hizo un abogado inscrito
> y no reemplaza la validación del numeral 20.5 del Manual Maestro. Una IA puede equivocarse sobre la
> norma vigente o su interpretación. **Antes de publicar los textos o firmar un contrato con un
> cliente, lo prudente es una consulta puntual con un abogado en protección de datos.** Las
> correcciones de esta revisión ya están aplicadas en los borradores, salvo las marcadas
> «recomendación».

## Normas verificadas en fuente oficial (13/12/2026)

| Norma                                                                    | Artículos leídos                                                                                                                                              | Fuente                                            |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Ley 1581 de 2012                                                         | 10, 12, 17 lit. n), 25 y 26                                                                                                                                   | Gestor Normativo, Función Pública                 |
| Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015)              | 7 (modo de obtener la autorización, incluida la conducta inequívoca), 13 (política), 15 (aviso), 24 (transmisión internacional), 25 (contrato de transmisión) | Gestor Normativo                                  |
| Decreto 090 de 2018                                                      | Umbral del RNBD: activos totales superiores a 100.000 UVT                                                                                                     | sic.gov.co, «Registro Nacional de Bases de Datos» |
| Circular Única SIC, Título V, numeral 2.1 (Circular Externa 003 de 2018) | Reporte de incidentes dentro de 15 días hábiles; los responsables no obligados al RNBD reportan por el aplicativo de la SIC                                   | sic.gov.co (PDF del Título V, versión 29/09/2022) |
| Ley 962 de 2005, art. 28                                                 | Libros y papeles del comerciante: 10 años                                                                                                                     | Gestor Normativo                                  |
| Decreto 1072 de 2015, art. 2.2.4.6.13                                    | Registros del SG-SST: mínimo 20 años desde el retiro                                                                                                          | Gestor Normativo                                  |
| Ley 1437 de 2011, art. 52                                                | Caducidad de la facultad sancionatoria: 3 años                                                                                                                | Gestor Normativo                                  |
| Ley 1258 de 2008, arts. 2, 5 y 7                                         | Personalidad jurídica al inscribir; contenido del documento de constitución; antes de inscribir, el accionista único responde personalmente                   | Secretaría del Senado                             |

**No verificadas:** Circular Externa 002 de 2024 de la SIC (IA), el criterio de la SIC sobre
cookies que cita el numeral 20.4 del manual, y si hay una versión del Título V posterior a 2022.

## Hallazgos

### Críticos (impiden publicar o firmar)

1. **La sociedad todavía no existe.** Por la Ley 1258, art. 2, la SAS solo es persona jurídica
   cuando se inscribe en el Registro Mercantil. Por el art. 7, mientras tanto el accionista único
   **responde personalmente**. Ningún texto puede publicarse nombrando a ARZA TECH S.A.S. como
   responsable, ni puede firmarse un contrato a su nombre, antes de la inscripción. Si antes de
   constituir se recogen datos reales (por ejemplo, de un prospecto), el responsable es el fundador
   como persona natural.
   **Corrección aplicada:** advertencia en la política y en los proveedores; guía
   `docs/legal/borradores/pasos-antes-y-despues-de-constituir.md`.
2. **Faltan los datos de identificación del responsable** (NIT, dirección, correo y teléfono), que
   exigen la Ley 1581, art. 12 lit. d), y el Decreto 1377, arts. 13 num. 1 y 15 num. 1. Sin ellos la
   política, el aviso y las autorizaciones no cumplen. **Se completan al constituir.**
3. **Casilla única en los formularios del sitio.** La autorización de contactos incluye la finalidad
   comercial, pero el formulario tiene una sola casilla obligatoria. Atar el consentimiento comercial
   a pedir una cotización contradice el principio de libertad (Ley 1581, art. 4 lit. c) y la
   autorización «previa, expresa e informada» (art. 9). **Recomendación:** casilla comercial aparte y
   desmarcada (checklist técnico B1) **antes de recibir el primer formulario real**.

### Importantes

4. **Transmisión a encargados como opción «No» en FT-DG-003.** El Decreto 1377, art. 24 num. 2,
   dispensa del consentimiento la transmisión internacional con contrato. Ofrecer una opción que no
   se puede respetar es engañoso. **Corrección aplicada:** pasa a ser información.
5. **PQRSF y solicitudes de titulares sin casilla.** Es válido: radicarlas es una conducta
   inequívoca (Decreto 1377, art. 7) limitada a esa finalidad. Pero el responsable debe **poder
   probar** qué se informó (Ley 1581, art. 12, parágrafo). **Recomendación:** que la plataforma
   guarde la versión del aviso mostrada en esos trámites, como ya lo hace en los formularios.
6. **Plazos de conservación.** El Decreto 1377, art. 13 num. 6, exige el periodo de vigencia de las
   bases. La TRR oficial ya cubría casi todo. **Corrección aplicada:** la política lista los plazos
   de cada base, y `retencion-propuesta-trr.md` agrega los de la plataforma.
   **Recomendación:** hoy el código guarda sin límite la bitácora, las sesiones y el registro de IA;
   la política no puede prometer plazos que el sistema no cumple, así que hay que programar su
   disposición antes de publicar o decir «sin borrado automático hasta [fecha]».
7. **Candidatos: 6 meses en la TRR y 12 en el código.** Ambas cifras son defendibles; lo que no lo
   es son dos plazos distintos para lo mismo (principio de finalidad y temporalidad). **Decisión
   propuesta:** 12 meses en todos lados.
8. **IA en EE. UU.** Es transmisión internacional a un encargado. Basta el contrato del art. 25 (art.
   24 num. 2), siempre que el acuerdo de Anthropic cubra lo del art. 25: alcance, tratamiento por
   cuenta de ARZA, seguridad y confidencialidad. Sus términos comerciales prohíben entrenar con los
   datos del cliente (verificado). **Recomendación:** revisar el DPA y el plazo de conservación antes
   de activar; mientras tanto, `AI_GATEWAY_PROVIDER=off`.
9. **Datos en Colombia.** Alojar en Oracle, región Bogotá, evita la transmisión internacional del
   grueso de los datos. Solo el monitoreo (si queda en otra región) y la IA salen del país; ambos
   deben figurar en el anexo para clientes.
10. **Datos sensibles de SST.** La política y el aviso de SST dicen que entregarlos es facultativo
    cuando la ley no lo exige, y que ARZA solo recibe el concepto de aptitud. Es correcto: el código
    restringe el concepto al rol SST («nunca diagnósticos»). El Decreto 1072, art. 2.2.4.6.13, exige
    20 años de conservación; quedó reflejado.

### Menores

11. **Oficial de Protección de Datos = Director General.** Es válido en una empresa pequeña. El Decreto
    1377, art. 13 num. 4 (verificado), pide identificar la «persona o área responsable» de atender a
    los titulares, no un cargo exclusivo. **Recomendación:** dejarlo por escrito en un acta del accionista único al constituir y
    actualizar PL-DG-002 donde dice «Analista de Riesgos y Cumplimiento».
12. **RNBD.** Con su capital inicial, ARZA queda muy por debajo de 100.000 UVT y no está obligada.
    **Corrección aplicada:** la política lo dice y fija una revisión anual con el cierre contable.
    Los incidentes se reportan entonces por el aplicativo de la SIC, no por el RNBD.
13. **Términos del sitio y cláusulas de responsabilidad.** Si un visitante es consumidor, son
    ineficaces las cláusulas abusivas que limiten la responsabilidad del productor (Ley 1480 de 2011).
    El borrador ya dice que nada limita los derechos del consumidor ni del titular. Sin cambios.
14. **Edad mínima de 18 años.** Es lícita para una herramienta empresarial; no hay un control
    técnico y basta la declaración, con suspensión si se conoce un caso. **Aplicada.**
15. **Desconexión laboral (Ley 2191 de 2022).** El manual (20.3) reconoce ese derecho a los
    colaboradores. **Recomendación:** mencionarlo en la parte A de los términos de la plataforma
    cuando se confirme qué avisos respetan la jornada (no verificado para todos).
16. **CT-COM-002 y la eliminación de una empresa.** El contrato SaaS da 30 días calendario para
    exportar al terminar, y la plataforma da 30 días para cancelar la eliminación. Pueden convivir,
    pero el anexo debe decir cómo se garantiza la exportación en ese plazo y cuándo salen los datos de
    las copias de seguridad.

## Documento de constitución (DC-DG-001)

Revisado solo frente al art. 5 de la Ley 1258 (sin copiar datos personales a este registro): trae
accionista, razón social con «S.A.S.», domicilio en Bogotá, duración, objeto social amplio, capital
autorizado, suscrito y pagado, órganos y representante legal, y una cláusula de protección de datos.
**Recomendaciones:** confirmar con la Cámara de Comercio de Bogotá los requisitos de forma y el
nombre antes de radicar; si el aporte se acredita en efectivo, guardar el soporte; y designar en el
mismo acto o en un acta posterior al Oficial de Protección de Datos.

## Qué falta para que esto deje de ser un borrador

1. Constituir e inscribir la sociedad; obtener RUT/NIT.
2. Llenar NIT, dirección de notificaciones, correo, teléfono y dominio.
3. Hecho después de esta revisión: casilla comercial separada (B1) y borrado automático de sesiones y
   registro de IA (B10), en `main` desde el 14/12/2026.
4. Aprobación de la Dirección de cada texto y publicación en la plataforma.
5. **Consulta con un abogado colombiano en protección de datos**, al menos de la política, el anexo
   de ARZA ONE y los términos de la plataforma, antes del primer cliente.
