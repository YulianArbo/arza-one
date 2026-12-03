# Cierre del bloque B49 — Ajustes y retroalimentación

- Módulos: transversal · Fase F9 · Depende de B48.
- Construido en ocho etapas, entre el 27/11/2026 y el 03/12/2026, cada una con su plan aprobado por el propietario.
- El detalle de cada etapa, cómo probarla y sus pruebas están en [B49.md](B49.md).
- **Bloque crítico por el chat público (E7). GitHub no muestra la revisión externa del PR #121: es requisito antes de producción.**

## Qué se construyó

| Etapa | Resultado                                                | PR                |
| ----- | -------------------------------------------------------- | ----------------- |
| E1    | Menú plegable, tarjetas y botones parejos, sin desbordes | #105, #106        |
| E2    | Número de cuenta por empresa (`U-0001`, `C-0001`)        | #107              |
| E3    | Plantillas desde el Word oficial y carga piloto          | #108              |
| E4    | Organigrama DC-SGC-001 editable                          | #109, #118        |
| E5    | «Mi perfil» y certificados laborales                     | #110              |
| E6    | Proyectos y Noticias con aprobación                      | #119              |
| E7    | Asistente flotante, chat público y preguntas frecuentes  | #120, #121        |
| E8    | Carga de documentos vigentes, ajustes visuales y cierre  | PR de este cierre |

## Criterios de aceptación

| Criterio                                                      | Estado                                                                                                                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Pantallas sin tarjetas ni botones desiguales en cinco tamaños | Cumplido. Recorridos de E1 y, en E8, nueve pantallas públicas e internas, sin hallazgos tras corregir el aviso de cookies |
| El menú se pliega sin perder datos; foco solo con teclado     | Cumplido (`e2e/navigation.spec.ts`)                                                                                       |
| Número de cuenta visible y en la auditoría                    | Cumplido                                                                                                                  |
| El PDF de los casos de referencia coincide con el original    | Aprobado por el propietario el 03/12/2026. Las correcciones que aparezcan se harán después                                |
| La carga termina «SIN DIFERENCIAS» y repetirla no duplica     | Cumplido con 290 documentos                                                                                               |
| Organigrama visible y editable con auditoría                  | Cumplido                                                                                                                  |
| El colaborador actualiza sus datos y pide certificados        | Cumplido. Para emitirlos falta publicar la plantilla FT-GTH-096                                                           |
| Proyectos y Noticias con aprobación                           | Cumplido                                                                                                                  |
| El chat público no usa contenido interno ni revela PQRSF      | Cubierto por pruebas. **Pendiente:** revisión externa                                                                     |
| `pnpm check` en verde; permiso, aislamiento y auditoría       | Las pruebas están en cada etapa. Lo confirma la integración continua del PR                                               |
| Documentación y cierre                                        | Cumplido                                                                                                                  |

## Carga de documentos (E8)

La carpeta oficial no cambió desde el inventario del 27/11/2026. El listado tiene 321 filas: se cargaron 290 y quedaron por fuera 31.

| Motivo                                   | Filas | Documentos                                                                                                              |
| ---------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------- |
| Traen el número de cédula de una persona | 16    | DC-DG-001, DC-DG-003, RIT-001, OS-COM-001, CT-COM-001 a 003, CT-FIN-001, CT-ADM-001, CT-GTH-001 a 005, AN-GTH-001 y 002 |
| Registros ya diligenciados               | 5     | RE-DG-001, RE-SGC-001, RE-SGC-005, RE-SGC-006, RE-INN-001                                                               |
| Sin archivo en la carpeta                | 3     | DC-DG-002, RE-COM-002, PL-FIN-001                                                                                       |
| Código repetido                          | 4     | DC-SGC-001 (2 filas), RE-SST-001 (2 filas; una vigente y otra obsoleta)                                                 |
| Código sin consecutivo                   | 1     | FT-GTH-XXX                                                                                                              |
| Su proceso no existe en la plataforma    | 2     | MN-APO-001 (macroproceso APO), MN-MIS-001 (macroproceso MIS)                                                            |

Los documentos cargados conservan, como en el piloto, el nombre de quien los elaboró y aprobó en su encabezado.

## Cómo probarlo

1. Entre a la empresa «Demo Uno» con una cuenta de Calidad y abra Documentos › Listado Maestro: verá los documentos cargados.
2. Busque `PR-SGC-001` y ábralo: es la versión 00, vigente, con su PDF.
3. Para ver noticias, preguntas y chat, corra antes `pnpm db:migrate` y `pnpm db:seed:demo`: la semilla agrega sus permisos. El despliegue ya la corre solo.
4. Con la ventana a 1.280 px, abra Finanzas › Parámetros tributarios: la ruta de arriba ocupa una línea.

## Cómo se probó en E8

- Carga en modo revisión, carga por grupos, conciliación completa y repetición.
- Navegador: 7 de 7 pruebas del menú y la barra superior.
- Sitio público con la API local real: portada, noticias, preguntas frecuentes y chat, todos sin contenido publicado.
- Las cinco migraciones de E5 a E7 se aplicaron sobre la base local anterior, con una copia de respaldo previa.
- Recorrido con la API y la base locales reales, con tres cuentas de prueba creadas por la invitación normal y con segundo factor:
  - Una persona redactó una noticia y una pregunta frecuente y las envió a revisión. No tenía el botón para aprobarlas.
  - Otra las aprobó y las publicó. La noticia se vio en la portada y en su página; el chat público respondió con la pregunta.
  - El chat no encontró el contenido de un documento interno, ni la pregunta antes de publicarla o después de retirarla.
  - El asistente flotante respondió en modo de ensayo con su fuente (PR-SGC-001) y conservó la conversación al abrir el documento.
  - Al terminar se retiraron la noticia y la pregunta, y se apagó el uso del asistente.
- El recorrido encontró un defecto que se corrigió: con la marca de la empresa, la ruta de navegación desaparecía a 1.280 px y en tableta. Se midió de nuevo de 768 a 1.920 px.
- No se repitió en el recorrido la autorización de un proyecto de un cliente ni la publicación programada. Tienen pruebas de integración.

## Pendientes

Del propietario:

- Revisión externa del chat público, antes de producción.
- Aceptar el ADR-029.
- Evaluación de impacto y contrato con el proveedor, antes de usar IA real.

De Calidad:

- Resolver las 10 filas sin archivo, repetidas, sin consecutivo o sin proceso.
- Cargar y publicar las copias marcadas de FT-GTH-096, FT-SGC-006 y FT-SGC-001 en Plantillas de salida.
