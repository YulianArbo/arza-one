# Ajustes de 12/2026 — Etapa 2: formularios, listas y banco de ubicaciones

Segunda etapa del plan aprobado por el propietario el 22/12/2026. Cambia la web, la API, los contratos y la base de datos (una migración). Sin dependencias, módulos ni permisos nuevos.

## Qué cambió

- **Campos obligatorios.** Llevan asterisco. El formulario no se envía si falta alguno.
- **Ayuda.** Un globo «?» junto a los campos donde no es evidente qué escribir. Se abre con el mouse o el teclado.
- **Listas largas.** Desde doce opciones, los formularios de Talento Humano, SST, Calidad e Innovación muestran un buscador que no distingue tildes ni mayúsculas. También lo usan los bancos y las ubicaciones.
- **«Otro, ¿cuál?».** Al elegir «Otro» se abre un campo de texto obligatorio en prospectos, campañas, activos, candidaturas y proyectos. En los motivos de descarte, pérdida y retiro, y en las novedades de nómina, la nota pasa a ser obligatoria con «Otro».
- **Ubicación del tercero.** Departamento, municipio, localidad o comuna, barrio y vereda. La vereda reemplaza al barrio: una dirección no lleva los dos. Fuera de Colombia, la ciudad se escribe.
- **Listas oficiales.** Bancos, EPS, ARL, pensión, cesantías, cajas de compensación y planes voluntarios. Administración › Catálogos muestra la fuente, la fecha de corte y los datos de cada entidad.

La ficha del colaborador (etapa 3) y los contratos (etapa 4) usarán el mismo campo de ubicación y las mismas listas.

## Fuentes de las listas

| Lista                       | Fuente                                           | Corte      |
| --------------------------- | ------------------------------------------------ | ---------- |
| Bancos, pensión y cesantías | Superintendencia Financiera, entidades vigiladas | 17/12/2026 |
| EPS                         | Ministerio de Salud, listado por régimen         | 05/06/2025 |
| ARL                         | Fasecolda, compañías autorizadas                 | 28/04/2026 |
| Cajas de compensación       | UGPP, listado 2026                               | 31/01/2026 |
| Planes voluntarios de salud | El Tiempo, con datos de la Supersalud            | 09/07/2025 |
| Departamentos y municipios  | DANE, DIVIPOLA                                   | 30/12/2024 |

Las listas deben revisarse cada trimestre. La de planes voluntarios no sale de una fuente oficial directa.

### Barrios

| Municipio     | Fuente                                                          | Corte      |
| ------------- | --------------------------------------------------------------- | ---------- |
| Barranquilla  | Alcaldía de Barranquilla (datos.gov.co, qui6-qeux)              | 30/12/2021 |
| Bogotá        | Catastro Distrital de Bogotá, sector catastral                  | 10/12/2026 |
| Cartagena     | Secretaría de Planeación de Cartagena (datos.gov.co, 7ukm-gc2c) | 24/08/2026 |
| Cali          | Alcaldía de Cali, IDESC, barrios y sectores                     | 22/12/2026 |
| Pereira       | Alcaldía de Pereira (datos.gov.co, ebsr-7cb7)                   | 16/06/2026 |
| Dosquebradas  | Alcaldía de Dosquebradas (datos.gov.co, xnfr-r7re)              | 18/10/2023 |
| Valledupar    | Alcaldía de Valledupar (datos.gov.co, emp6-672w)                | 22/08/2023 |
| Bucaramanga   | Alcaldía de Bucaramanga (datos.gov.co, kn95-8dei)               | 13/12/2025 |
| Tunja         | Alcaldía de Tunja (datos.gov.co, 4ryc-k7fx)                     | 06/03/2022 |
| Villavicencio | Alcaldía de Villavicencio (datos.gov.co, x5yx-u8uk)             | 19/05/2026 |
| Fusagasugá    | Alcaldía de Fusagasugá (datos.gov.co, qegj-5qiz)                | 28/10/2026 |

- No se encontró un listado de barrios ni localidades de la DIAN. Se usaron el del DANE y el de cada alcaldía.
- En los demás municipios, incluido Medellín, el barrio se escribe a mano.
- En Bogotá, la localidad de cada barrio se obtuvo cruzando dos mapas; 23 sectores quedan entre dos localidades.

## Al desplegar

La migración `20261223000000_locations_catalog_sources_and_other_detail` solo agrega columnas y sus controles. La semilla del núcleo carga las listas. La ciudad escrita antes se conserva hasta que alguien elija el municipio.

## Pruebas

- **Unidad e interfaz:** contratos 372, componentes 63, API 635 y web 1.261 pruebas, todas en verde.
- **Integración, corrida completa:** 283 archivos en 79 minutos; 242 pasaron y 41 fallaron, casi todos
  por conexiones cortadas a la base de datos, con el computador casi sin memoria libre. Esos 41 se
  repitieron uno por uno, sin cambiar código, y pasaron completos (860 de 860 pruebas).
  No hubo una sola corrida completa en verde: la confirma la verificación automática del PR.
- **Recorrido en navegador:** 481 de 483 pruebas; las 2 que fallaron eran errores de las pruebas
  nuevas, se corrigieron y pasaron.
- **Migraciones:** aplicadas desde cero y sobre una copia de la base local. Las 226 tablas
  conservaron sus filas. La base local original no se tocó.
