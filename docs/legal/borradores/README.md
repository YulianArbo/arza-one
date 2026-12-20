# Borradores de políticas y textos legales de ARZA ONE

> **Todo lo de esta carpeta es un BORRADOR elaborado con IA (Claude Code) el 13/12/2026, con el
> proceso de la skill `politicas-arza-one`.** No es concepto jurídico. Antes de publicar o firmar,
> cada texto necesita la **aprobación de la Dirección de ARZA TECH S.A.S.** y la **revisión de un
> abogado colombiano** (numeral 20.5 del Manual Maestro). Lo que no se pudo acreditar está marcado
> `[PENDIENTE DE CONFIRMACIÓN: …]`.
>
> **ARZA TECH S.A.S. aún no está constituida**: nada de esto se publica ni se firma antes de
> inscribirla (ver `pasos-antes-y-despues-de-constituir.md`). El repositorio quedó **privado** el
> 13/12/2026. Los textos no están cargados ni publicados en la plataforma.

## Índice

| Carpeta          | Archivo                                           | Qué es                                                               | Dónde se carga                                                  |
| ---------------- | ------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------- |
| `publicos/`      | `01-politica-de-tratamiento-de-datos.md`          | PL-DG-002 v01 propuesta                                              | Privacidad › Avisos › Política                                  |
|                  | `02-aviso-de-privacidad.md`                       | Aviso completo y versión corta                                       | Privacidad › Avisos › Aviso                                     |
|                  | `03-autorizaciones-por-formulario.md`             | Cinco autorizaciones, aviso de PQRSF y derechos, aviso del chat      | Privacidad › Avisos › Autorización de …                         |
|                  | `04-politica-de-cookies.md`                       | Política de cookies con el inventario real                           | Sitio web › Textos legales › Cookies                            |
|                  | `05-terminos-del-sitio.md`                        | Términos y condiciones de la vitrina                                 | Sitio web › Textos legales › Términos                           |
|                  | `06-terminos-de-la-plataforma-y-del-portal.md`    | Parte A plataforma, parte B portal                                   | Textos legales (`platform_terms`) y Privacidad (`portal_terms`) |
| `contractuales/` | `01-anexo-arza-one-al-contrato-de-transmision.md` | Ficha de CT-DG-001 para clientes de ARZA ONE (ARZA encargada)        | Anexo de CT-COM-002                                             |
|                  | `02-transmision-a-proveedores-de-arza.md`         | Proveedores que necesitan contrato de transmisión (ARZA responsable) | Gestión contractual                                             |
| `internos/`      | `01-aviso-colaboradores-y-candidatos.md`          | Qué guarda Talento Humano y quién lo ve                              | Vinculación y Mi espacio                                        |
|                  | `02-aviso-sst-datos-de-salud.md`                  | Datos de salud en SST                                                | Inducción de SST                                                |
|                  | `03-reglas-internas-de-uso-de-datos.md`           | Trece reglas para quienes usan la plataforma                         | Inducción institucional                                         |
| —                | `checklist-tecnico.md`                            | Cambios para que la plataforma cumpla lo que dicen los textos        | Bloque futuro                                                   |
| —                | `ajustes-documentales.md`                         | Qué corregir y versionar en la gestión documental oficial            | Calidad                                                         |

## Qué se conservó

- **PL-DG-002, FT-DG-003 y CT-DG-001** (v00, 13/11/2026) son la base: estaban bien estructurados.
  Solo se corrigieron brechas demostradas.
- **CT-COM-002** (contrato SaaS) ya remite a CT-DG-001 «o anexo equivalente».
- **FT-GTH-083** y **FT-SST-007** (consentimientos psicotécnico y psicosocial) se conservan sin cambios.
- En la plataforma, la mecánica de textos versionados, autorizaciones, cookies, solicitudes e
  incidentes (B17, B41, B42) ya cumple; faltan los textos.

## Fuentes

**Oficiales colombianas (consultadas el 13/12/2026 en el navegador):**

| Fuente                                                      | Qué se verificó                                                                                                                       | Enlace                                                                  |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Ley 1581 de 2012                                            | Arts. 10 (casos sin autorización), 12 (deber de informar), 17 lit. n) (informar violaciones a la SIC), 25 (RNBD), 26 (transferencias) | https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981 |
| Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015) | Arts. 13 (contenido de la política), 15 (contenido del aviso), 25 (contrato de transmisión)                                           | https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646 |
| SIC — Registro Nacional de Bases de Datos                   | Decreto 090 de 2018: obligadas las sociedades con activos totales superiores a 100.000 UVT y las entidades públicas                   | https://www.sic.gov.co/registro-nacional-de-bases-de-datos              |

Verificadas después: Decreto 1377 arts. 7 y 24; Ley 962 de 2005 art. 28; Decreto 1072 de 2015 art.
2.2.4.6.13; Ley 1437 de 2011 art. 52; Ley 1258 de 2008 arts. 2, 5 y 7; Circular Única de la SIC,
Título V, numeral 2.1 (incidentes en 15 días hábiles); regiones de Oracle (docs.oracle.com) y
términos comerciales de Anthropic (anthropic.com/legal/commercial-terms).

**NO VERIFICADO en la fuente oficial:** Circular Externa 002 de 2024 de
la SIC sobre IA (citada en CT-DG-001, cláusula décima segunda); el criterio de la SIC sobre cookies
que cita el numeral 20.4 del manual. Los artículos 14 y 15 de la Ley 1581 (plazos de consultas y
reclamos) se tomaron de PL-DG-002 y de B42, no se releyeron.

**Estructura de referencia (no requisitos):** General Legal, `legal-templates`, licencia CC0,
commit `bac15c1ec456f813e806907bcbcb1d469ddab256` (07/12/2026), plantillas `cookie-notice`,
`privacy-policy-gdpr`, `privacy-policy-us`, `terms-of-use`, `dpa-global` y `dpa-us`. Clonada en una
carpeta temporal fuera del repositorio; no se ejecutó nada. No se trasladaron requisitos del GDPR ni
de EE. UU. (bases legales del art. 6 GDPR, «Do Not Track», arbitraje, renuncias colectivas).

**Del propio proyecto:** código de `main` en `cd7db2b0`, Manual Maestro capítulo 20, cierres B41 y
B42, evaluación de impacto de IA (`docs/privacidad/evaluacion-impacto-ia.md`).

## Decisiones del propietario (13/12/2026)

| Tema                                       | Decisión                                                                                                                                                                              | Dónde quedó                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| NIT, dirección, correo, teléfono y dominio | Pendientes hasta constituir la sociedad                                                                                                                                               | Marcados `[PENDIENTE DE CONFIRMACIÓN]` en todos los textos |
| Oficial de Protección de Datos             | El **Director General**                                                                                                                                                               | Política, avisos internos                                  |
| Videovigilancia                            | No hay sede física: se retira                                                                                                                                                         | Política                                                   |
| Proveedores y países                       | Propuestos por Claude: Oracle región Bogotá (nube y correo), Oracle otra región (monitoreo), Anthropic EE. UU. (IA, apagada hasta contratar); ARL, IPS, contador y nómina a contratar | `proveedores-propuestos.md`, anexo de ARZA ONE             |
| RNBD                                       | No obligada hoy; revisión anual con el cierre contable                                                                                                                                | Política, sección 12                                       |
| Edad mínima                                | **18 años**                                                                                                                                                                           | Términos de la plataforma y del portal                     |
| Plazos de conservación                     | Propuestos por Claude con base en la TRR y normas verificadas                                                                                                                         | `retencion-propuesta-trr.md`, política                     |
| Revisión jurídica                          | Hecha por Claude (IA), con el riesgo asumido por el propietario                                                                                                                       | `docs/revisiones/politicas-datos-revision-legal.md`        |

## Decisiones que siguen pendientes

1. Constituir la sociedad y llenar NIT, dirección de notificaciones, correo, teléfono y dominio.
2. Región del servidor de monitoreo (Chile o México) y disponibilidad del correo de Oracle en Bogotá.
3. Candidatos: 12 meses (código y política) o 6 meses (TRR v00). Se propone 12.
4. Códigos del Listado Maestro para los documentos nuevos.
5. Aprobar los cambios que quedan del checklist técnico (**B1** y **B10** ya están hechos; de B10 queda la
   disposición de la bitácora, con una ADR antes de 2036).
6. Consulta con un abogado colombiano antes del primer cliente; persona con licencia en SST antes del
   primer trabajador.
