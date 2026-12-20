# Ajustes a la gestión documental oficial de ARZA TECH S.A.S.

> Revisión del 13/12/2026 sobre la carpeta «GESTION DOCUMENTAL OFICIAL ARZA TECH SAS» (408
> archivos) y el inventario `docs/diagnosticos/recorrido-arza-one/inventario-documental.csv`
> (27/11/2026, 321 filas del Listado Maestro RE-SGC-001). Todos los archivos se revisaron **por
> nombre**; por dentro solo se leyeron PL-DG-002, FT-DG-003, CT-DG-001, PR-TEC-004, FT-GTH-083 y
> FT-SST-007. **No se modificó ningún archivo de la carpeta oficial.** No hay archivos más recientes
> que el inventario.

## 1. Qué falta por cargar en la plataforma

**Todo**, porque no hay servidor de producción. La carga se hace una sola vez con la guía
`docs/puesta-en-marcha/carga-inicial.md`: paso 2 (Listado Maestro, Calidad) y paso 3 (Tabla de
Retención RE-SGC-005, Calidad). De las 321 filas, **314 tienen su archivo listo**.

## 2. Corregir en el Listado Maestro antes de cargar

| Código                                                     | Problema                                                                     | Qué hacer                             |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------- |
| DC-DG-002 Informe Ejecutivo Corporativo                    | Vigente sin archivo en la carpeta                                            | Ubicar el archivo o marcarlo obsoleto |
| RE-COM-002 Tarifario 2026                                  | Vigente sin archivo                                                          | Ubicar el archivo o marcarlo obsoleto |
| PL-FIN-001 Ruta de Formalización y Presupuesto de Arranque | Vigente sin archivo                                                          | Ubicar el archivo o marcarlo obsoleto |
| DC-SGC-001                                                 | Dos documentos con el mismo código (organigrama y estructura organizacional) | Dar código propio al anexo o unirlos  |
| RE-SST-001 Matriz de peligros                              | Una fila obsoleta y otra vigente con el mismo código                         | Dejar solo la vigente                 |
| FT-GTH-XXX Plantilla Manual de Funciones                   | Sin consecutivo                                                              | Asignar código                        |

Además, el inventario dejó pendiente cotejar la versión **dentro** de cada archivo y confirmar si la
«Fecha de aprobación» coincide con la fecha desde la que rige cada documento.

## 3. Documentos que deben pasar a nueva versión y volver a cargarse

| Documento                                                                                | Ajuste                                                                                                                                                                                                               | Borrador                          |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| **PL-DG-002** Política de Tratamiento y Aviso de Privacidad                              | v01: NIT, dirección, correo y teléfono; plazo de cada base; ARZA como encargada en ARZA ONE; sitio, cookies, IA y proveedores; RNBD; aviso con contacto                                                              | `publicos/01-…` y `publicos/02-…` |
| **FT-DG-003** Autorización                                                               | v01: dirección y teléfono del responsable; la transmisión pasa de opción a información; plazos; IA                                                                                                                   | `publicos/03-…`                   |
| **CT-DG-001** Contrato de Transmisión                                                    | Se conserva; se agrega el anexo de ARZA ONE y se usa con los proveedores de ARZA                                                                                                                                     | `contractuales/01-…` y `02-…`     |
| **RE-SGC-005** Tabla de Retención (filas nuevas en `retencion-propuesta-trr.md`)         | Alinear con lo que aplica el código (candidatos 12 meses, formularios del sitio 2 años, cookies 3 años, contratos y firmas 10 años) y fijar PQRSF, solicitudes de titulares, incidentes, bitácora e historia laboral | `checklist-tecnico.md` B6         |
| Nuevo documento: Política de Cookies                                                     | Crear código en el Listado Maestro (propuesta: PL-DG-00X)                                                                                                                                                            | `publicos/04-…`                   |
| Nuevos documentos: términos del sitio y de la plataforma y el portal                     | Crear códigos (propuesta: proceso DG o TEC)                                                                                                                                                                          | `publicos/05-…` y `06-…`          |
| Nuevos documentos internos: aviso a colaboradores, aviso de SST y reglas de uso de datos | Crear códigos en GTH, SST y DG                                                                                                                                                                                       | `internos/`                       |
| **CT-COM-002** Contrato de Arrendamiento SaaS y Soporte Cloud                            | Se conserva (ya remite a CT-DG-001 «o anexo equivalente»). Revisar que los 30 días de exportación al terminar (cláusula décima cuarta) coincidan con cómo opera la eliminación de una empresa en la plataforma       | `contractuales/01-…`              |

## 4. Documentos que no se leyeron y conviene revisar (NO VERIFICADO)

- **MN-DG-002** Manual de Políticas Corporativas Integradas: confirmar que su política de seguridad
  de la información y la regla de uso de IA coinciden con PL-DG-002 v01.
- **RE-DG-001** Normograma: agregar Decreto 090 de 2018 (RNBD) y las circulares de la SIC que el
  asesor confirme.
- **PR-SAC-002** Atención de PQRSF: confirmar la tipología «Protección de datos» y el traslado a
  Privacidad.
- **CT-GTH-001 / CT-GTH-005** Contratos laborales: confirmar que remiten a la autorización y al aviso
  interno.
- **RIT-001 Reglamento Interno de Trabajo** (existe en la carpeta; no se leyó): sigue pendiente
  desde B51 confirmar que está actualizado a la Ley 2466 de 2025 y publicado, cargar sus faltas en el
  catálogo e incluir la falta por mal uso de datos personales.
- **CT-FIN-001** (contador) y **CT-GTH-002** (prestación de servicios): si esas personas tratan datos
  por cuenta de ARZA, firmar con ellas CT-DG-001.
