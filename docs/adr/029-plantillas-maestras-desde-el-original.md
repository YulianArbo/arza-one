# ADR-029: Plantillas maestras de Word copiadas del documento oficial

- Estado: propuesta
- Fecha: 28/11/2026
- Aprobó: Director General (pendiente)

## Contexto

El recorrido del propietario (B49) mostró que el PDF de los formatos digitales no se parece al
formato oficial: la plataforma arma su propio encabezado (B20) en lugar del encabezado del Word
aprobado. Los cinco originales de referencia (MN-DG-002, PR-SGC-001, FT-SGC-001, FT-SGC-006 y
FT-GTH-096) usan Arial, tienen encabezado con logo, el bloque «Elabora / Revisa / Aprueba» y entre
2 y 12 tablas. El motor de plantillas Word (docxtemplater, B20) ya conserva el encabezado y el pie
del propio Word, pero la plantilla se subía a mano, sin relación con el documento oficial.

Decisiones 10 y 11 del bloque B49: las plantillas salen de una copia del Word con marcadores, el
original oficial no cambia de versión, y los documentos oficiales conservan el encabezado del
original; las demás empresas usan su marca.

## Decisión

Una plantilla de salida de Word puede nacer de la versión vigente de un documento: la plataforma
copia su Word a un archivo nuevo, revisa antes la huella del original, guarda en la plantilla la
versión de origen (`doc_output_templates.source_version_id`, que no cambia) y la deja en borrador.
Calidad la descarga, pone las marcas `{campo}`, la sube y la publica con el flujo de B20. El
documento oficial, su versión y su archivo no se tocan.

## Alternativas consideradas

- **Generar el encabezado oficial en HTML**: haría falta copiar a mano logo, tablas y estilos de
  cada formato y mantenerlos iguales al Word; cualquier cambio del original quedaría desalineado.
  Descartada.
- **Marcar el Word oficial y publicarlo como nueva versión**: cambiaría la versión del documento
  controlado sin una Solicitud de Acción Documental y mezclaría el registro en blanco con la
  plantilla técnica. Descartada (decisión 10).
- **Convertir el PDF del original y escribir encima**: frágil con datos largos y tablas que
  crecen. Descartada.

## Consecuencias

- El PDF de cada registro sale con el encabezado, el logo, las tablas y el pie del original, y las
  tablas crecen con los datos.
- Cuando Calidad publica una versión nueva del formato oficial, la plantilla no cambia sola: se crea
  una versión nueva de la plantilla desde la nueva versión vigente. La plantilla muestra de qué
  versión salió.
- Las marcas las pone una persona en Word; una marca mal escrita se detecta al guardar (sintaxis) y
  en la vista previa.
- El Word copiado queda a nombre de quien creó la plantilla y se descarga con el enlace de archivos
  de siempre, con su auditoría.

## Cumplimiento

- `test/int/doc/output-template-from-document.int.test.ts`: la copia tiene la misma huella, la
  versión y el archivo del documento no cambian, queda la auditoría, se niega sin permiso y desde
  otra empresa el documento no existe.
- El disparador `doc_output_templates_keep_source` impide cambiar el origen de una plantilla.
