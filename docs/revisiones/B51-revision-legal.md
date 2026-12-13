# Revisión jurídica de los textos disciplinarios de B51 (E6)

- Fecha: 13/12/2026
- Quién la hizo: **Claude (IA), asistente de Anthropic**, sin participación de un abogado.
- Autorización: Yulian Arboleda, representante legal de ARZA TECH S.A.S., autorizó el 13/12/2026
  que Claude hiciera esta revisión y **asumió el riesgo de no contar con un abogado**. Su aprobación
  del contenido de este registro y de las correcciones queda al fusionar el PR que lo trae.
- Alcance: textos de la citación a descargos, la decisión, la respuesta a la impugnación y el
  memorando (`packages/templates/src/disciplinary-documents.ts` y `disciplinary-followup.ts`), las
  reglas que los acompañan (`apps/api/src/modules/hr/application/disciplinary-*.ts`,
  `packages/contracts/src/hr/discipline-steps.ts` y `labor-rules.ts`), los avisos al colaborador y
  la página de firmas (`packages/templates/src/signature-evidence.ts`).

> **Esta no es una revisión independiente ni un concepto jurídico.** No la hizo un abogado y no
> reemplaza la revisión externa del bloque. Una IA puede equivocarse sobre la norma vigente o su
> interpretación. Antes de un despido o de un caso con un trabajador con protección especial, lo
> prudente es una consulta puntual con un abogado laboral.

## Normas tenidas en cuenta

- Código Sustantivo del Trabajo: artículos 23 (subordinación), 62 (justas causas y parágrafo), 104
  a 125 (reglamento interno), 112 (suspensión), 114 (sanciones no previstas) y 115 (procedimiento),
  este último modificado por el artículo 7 de la Ley 2466 de 2025.
- Constitución Política, artículo 29 (debido proceso) y 33 (no autoincriminación).
- Corte Constitucional: Sentencia C-593 de 2014 (elementos mínimos del procedimiento disciplinario
  laboral) y SU-449 de 2020 (el despido con justa causa no es una sanción, pero exige oír al
  trabajador).
- Ley 2101 de 2021 (reducción de la jornada a 42 horas desde el 15/07/2026).
- Ley 1581 de 2012 y Decreto 1377 de 2013 (datos personales).
- Ley 527 de 1999 y Decreto 2364 de 2012, compilado en el Decreto 1074 de 2015 (firma electrónica).
- Protecciones especiales: fuero sindical (artículos 405 y siguientes del CST), maternidad y
  lactancia (artículos 239 y 240 del CST) y estabilidad laboral reforzada por salud (Ley 361 de
  1997, artículo 26).

## Resultado

Los textos cumplen los elementos de la Sentencia C-593 de 2014 y del artículo 115 modificado:
comunicación formal de apertura, hechos, faltas y sanciones posibles, traslado de pruebas, término
no menor de cinco días hábiles para la defensa, presunción de inocencia y duda a favor, derechos
del colaborador (incluidos el acompañamiento sindical y los ajustes razonables), decisión motivada
y congruente, límites de los artículos 112 y 114, e impugnación ante una persona distinta. Se
hicieron seis correcciones y quedan riesgos que dependen de la empresa, no del software.

## Hallazgos y correcciones

| #   | Hallazgo                                                                                                                                                                   | Nivel | Corrección                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | La citación decía que las pruebas «se trasladan», pero solo ofrecía consultarlas en la plataforma o pedir copia. Un trabajador sin acceso podría alegar que no las recibió | Medio | La citación dice que con ella se entrega copia de las pruebas listadas, y la constancia dice «Recibí esta comunicación y copia de las pruebas listadas». Talento humano debe entregar las copias con la citación impresa                                                                                  |
| 2   | Las constancias no preveían que el colaborador se niegue a firmar                                                                                                          | Medio | Las cuatro constancias (citación, decisión, respuesta a la impugnación y memorando) tienen una línea para que dos testigos acrediten la entrega                                                                                                                                                           |
| 3   | La decisión de despido citaba el parágrafo del artículo 62 pero no decía que las faltas probadas constituyen justa causa                                                   | Medio | El texto dice que las faltas probadas son justa causa según el literal A del artículo 62 y el Reglamento, y mantiene que después no pueden alegarse motivos distintos                                                                                                                                     |
| 4   | El «Trámite» de la decisión fechaba la comunicación con el día de la citación, aunque el término de defensa corre desde la notificación                                    | Bajo  | La decisión usa la fecha de notificación cuando está registrada (`notifiedOn`) y, si no, la de la citación                                                                                                                                                                                                |
| 5   | La página de firmas citaba el Decreto 2364 de 2012 sin decir que hoy está compilado                                                                                        | Bajo  | Dice «Decreto 2364 de 2012 (compilado en el Decreto 1074 de 2015)». La cláusula de firma electrónica de la biblioteca de contratos (`library-seed-data.ts`) no se cambió porque es un texto sembrado; la cita sigue siendo válida                                                                         |
| 6   | Días hábiles para la defensa y la impugnación                                                                                                                              | —     | Sin cambio: contar días hábiles completos desde el día siguiente a la notificación es la lectura más protectora                                                                                                                                                                                           |
| 7   | Toda sanción en firme anterior cuenta como reincidencia; la suspensión máxima de 60 días sustituye a «dos meses» del artículo 112                                          | —     | Sin cambio: es razonable y no perjudica al colaborador                                                                                                                                                                                                                                                    |
| 8   | El proceso completo también se aplica antes de un despido                                                                                                                  | —     | Sin cambio: es más garantista que lo que exige la SU-449 de 2020                                                                                                                                                                                                                                          |
| 9   | Reserva del proceso, avisos sin contenido, conceptos de aptitud sin diagnóstico                                                                                            | —     | Sin cambio: cumplen la Ley 1581. El borrado de `20261215010000_hr_disciplinary_purge` solo actúa al eliminar una empresa; no borra expedientes por tiempo                                                                                                                                                 |
| 10  | Jornada de 40 horas semanales en las reglas laborales                                                                                                                      | —     | Sin cambio: está por debajo del máximo legal de 42 horas. Es válida si los contratos y el Reglamento dicen 40                                                                                                                                                                                             |
| 11  | Al impugnar un despido, los textos decían que la sanción no se aplicaba mientras se resolvía: el contrato seguía vigente y se causaba salario                              | Medio | Por decisión del representante legal del 13/12/2026, el despido produce efectos desde su notificación y, si la impugnación prospera, se reintegra con pago de salarios y prestaciones. Cambian la decisión, la respuesta a la impugnación, «Mi espacio» y la etiqueta «Impugnada: pendiente de respuesta» |

Las pruebas de `disciplinary-documents.test.ts` y `disciplinary-followup.test.ts` comprueban las
correcciones 1 a 3 y 11.

## Riesgos que quedan (asumidos por el representante legal)

1. **Efecto de impugnar un despido (decidido).** Los textos decían que mientras se resolvía la
   impugnación la sanción no se aplicaba, lo que en un despido mantenía vigente el contrato y
   causaba salario. El 13/12/2026 el representante legal decidió que **el despido produce efectos
   desde su notificación**. La decisión, la respuesta a la impugnación y «Mi espacio» ya lo dicen, y
   si la impugnación prospera la terminación queda sin efecto con reintegro y pago de salarios y
   prestaciones dejados de recibir. Las demás sanciones siguen sin aplicarse mientras se resuelve.
2. **Trabajadores con protección especial.** La plataforma no detecta fuero sindical, embarazo o
   lactancia, ni estabilidad reforzada por salud o por estar próximo a pensionarse. Antes de un
   despido, Talento humano debe verificarlo: con fuero sindical se necesita autorización judicial;
   en embarazo o lactancia, permiso del inspector del trabajo; con estabilidad reforzada por salud,
   autorización del Ministerio del Trabajo según la jurisprudencia.
3. **Inmediatez.** La plataforma no controla cuánto tiempo pasa entre conocer los hechos y abrir el
   proceso, ni entre la decisión y el despido. Un plazo largo puede hacer que se entienda perdonada
   la falta. Recomendación: abrir el proceso en cuanto se conozcan los hechos.
4. **No sancionar dos veces por lo mismo.** La plataforma no impide abrir dos procesos por los
   mismos hechos; Talento humano debe evitarlo.
5. **Reglamento Interno de Trabajo.** Todo el proceso supone que el Reglamento está actualizado a la
   Ley 2466 de 2025, publicado y con sus faltas cargadas en el catálogo. Las pruebas usaron faltas
   ficticias.
6. **Acta de descargos y constancia de inasistencia.** La plataforma no las genera: exige subir el
   acta firmada o la constancia. Falta un modelo de ambas; Claude puede redactarlo.
7. **Retención de expedientes.** Falta definir en la tabla de retención documental cuánto tiempo se
   conservan los procesos disciplinarios después del retiro.

## Pruebas

Este cambio no se corrió en local: la CI del PR ejecuta las pruebas, el tipado y el formato.
