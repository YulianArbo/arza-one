# Revisión de SST de la matriz de peligros y el EPP de B51 (E7)

- Fecha: 13/12/2026
- Quién la hizo: **Claude (IA), asistente de Anthropic**, sin participación de un profesional de
  seguridad y salud en el trabajo.
- Autorización: Yulian Arboleda, representante legal de ARZA TECH S.A.S., autorizó el 13/12/2026
  que Claude hiciera esta revisión y **asumió el riesgo de no contar con un profesional de SST**. Su
  aprobación del contenido de este registro queda al fusionar el PR que lo trae.
- Alcance: valoración de peligros (`packages/contracts/src/sst/hazards.ts`), EPP por cargo
  (`packages/contracts/src/sst/ppe.ts`), catálogos de ejemplo
  (`apps/api/src/modules/core/application/sst-seed-catalogs.ts`), conceptos de aptitud y reporte de
  accidentes.

> **Esta no es una revisión independiente ni una validación profesional.** No la hizo una persona
> con licencia en SST. **La Resolución 0312 de 2019 exige que el diseño del SG-SST lo haga una
> persona con licencia en SST y el curso virtual de 50 horas.** El representante legal no tiene esa
> licencia, así que esta revisión no cumple ese requisito. Se recomienda pedir la asesoría de la
> ARL, que la presta sin costo a sus empresas afiliadas, o contratar a una persona con licencia.

## Normas tenidas en cuenta

- Decreto 1072 de 2015, libro 2, parte 2, título 4, capítulo 6 (SG-SST): artículo 2.2.4.6.15
  (identificación de peligros y valoración de riesgos) y 2.2.4.6.24 (jerarquía de controles).
- Resolución 0312 de 2019 (estándares mínimos: 7, 21 o 60 según tamaño y riesgo).
- Guía Técnica Colombiana GTC 45 de 2012.
- Resolución 2400 de 1979 (EPP) y Resolución 2346 de 2007 (evaluaciones médicas ocupacionales).
- Decreto 1295 de 1994 y Resolución 156 de 2005 (reporte de accidentes a la ARL).

## Resultado

Los valores de la GTC 45 son correctos y los conceptos de aptitud se manejan bien. La matriz es
útil para empezar, pero le faltan campos que la guía y el Decreto 1072 piden; no se corrigió en
código porque es un cambio de esquema que necesita su propio bloque aprobado.

## Hallazgos

| #   | Hallazgo                                                                                                                                                                                                                                       | Nivel | Qué hacer                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Nivel de deficiencia (10, 6, 2, 0), exposición (4, 3, 2, 1), consecuencia (100, 60, 25, 10), probabilidad (ND × NE, con rangos 24, 10 y 6) y riesgo (NP × NC, con cortes 600, 150 y 40) coinciden con la GTC 45                                | —     | Sin cambio                                                                                                                                                |
| 2   | Con deficiencia «Bajo» (0) el riesgo da 0 y se muestra como nivel IV «Aceptable». Es lo que dice la guía, pero puede leerse como que no hay peligro                                                                                            | Bajo  | En un bloque posterior, mostrar «Controlado (ND 0)» en ese caso                                                                                           |
| 3   | La matriz no registra número de expuestos, peor consecuencia, requisito legal asociado, controles existentes por fuente, medio e individuo, ni controles propuestos por jerarquía (eliminación, sustitución, ingeniería, administrativos, EPP) | Medio | En un bloque posterior, agregar esos campos. Mientras tanto, escribir los controles en el texto libre en el orden de la jerarquía del artículo 2.2.4.6.24 |
| 4   | El catálogo de EPP sembrado tiene nueve elementos de ejemplo y las listas de verificación son ejemplos                                                                                                                                         | Medio | La persona con licencia o la ARL debe definir el EPP real de cada cargo antes de usar el módulo con personal real                                         |
| 5   | La entrega de EPP queda con constancia del colaborador, pero no la capacitación en su uso                                                                                                                                                      | Bajo  | Registrar la capacitación en uso y mantenimiento del EPP como formación, hasta que exista un campo propio                                                 |
| 6   | Los registros médicos guardan solo el concepto de aptitud y sus restricciones, nunca diagnósticos, y solo los ve quien tiene `sst.medical.read`                                                                                                | —     | Sin cambio: cumple la Resolución 2346 de 2007                                                                                                             |
| 7   | El plazo de dos días hábiles para reportar un accidente a la ARL                                                                                                                                                                               | —     | Sin cambio: es el plazo del Decreto 1295 de 1994 y la Resolución 156 de 2005                                                                              |
| 8   | Estándares mínimos: con 10 trabajadores o menos y riesgo I, II o III aplican los 7 estándares del capítulo I de la Resolución 0312                                                                                                             | —     | Confirmar el número de trabajadores y la clase de riesgo de la ARL                                                                                        |

## Riesgos que quedan (asumidos por el representante legal)

1. **SG-SST sin persona con licencia.** El diseño del sistema y la matriz real deben hacerlos una
   persona con licencia o la ARL. Sin eso, la empresa no cumple la Resolución 0312 aunque la
   plataforma esté lista.
2. **Datos reales.** No hay peligros, EPP ni conceptos reales cargados; todo lo probado es ficticio.
3. **Campos que faltan en la matriz** (hallazgo 3): quedan para un bloque posterior.
4. **Trabajo en casa.** Si hay personal en trabajo en casa (Ley 2088 de 2021), su puesto también
   debe valorarse en la matriz.
