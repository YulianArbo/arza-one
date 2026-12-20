# Qué hacer, y en qué orden, mientras ARZA TECH S.A.S. no está constituida

> Guía elaborada con IA el 13/12/2026 para el propietario. No es asesoría jurídica, contable ni
> tributaria. Los trámites ante la Cámara de Comercio y la DIAN cambian: **confirme cada paso en la
> fuente** (Cámara de Comercio de Bogotá, DIAN) o con un contador. Lo marcado «verificado» se
> comprobó en la norma.

## Por qué importa el orden

- La SAS solo existe como persona jurídica cuando el documento de constitución se inscribe en el
  Registro Mercantil (Ley 1258 de 2008, art. 2, verificado).
- **Antes de inscribirla, si usted es el único accionista, responde personalmente** por lo que
  contraiga en desarrollo de la empresa (art. 7, verificado).
- Por eso, hasta la inscripción: **no firme contratos, no contrate proveedores, no publique la
  vitrina con formularios activos y no recoja datos personales reales a nombre de ARZA TECH S.A.S.**
  El desarrollo de ARZA ONE puede seguir, porque usa solo datos ficticios.

## Etapa 0 — Ahora, antes de constituir (lo puede hacer ya)

- [ ] Revisar con la Cámara de Comercio de Bogotá que el nombre «ARZA TECH S.A.S.» esté disponible y
      los requisitos de forma del documento DC-DG-001 (ya cumple el contenido mínimo del art. 5 de la
      Ley 1258, ver `docs/revisiones/politicas-datos-revision-legal.md`).
- [ ] Decidir y reservar el **dominio** (el `.co` que usará la vitrina y el correo).
- [ ] Decidir el proveedor de **correo corporativo** (Google Workspace, Microsoft 365 o Zoho) para
      crear los buzones de la Dirección y de protección de datos.
- [ ] Mantener el repositorio **privado** (hecho el 13/12/2026) y la IA apagada.
- [ ] Revisar con un contador la parte tributaria inicial (régimen, facturación electrónica, Registro
      Único de Beneficiarios Finales y libros) [PENDIENTE: confirmar con el contador].

## Etapa 1 — Constituir

- [ ] Firmar y radicar DC-DG-001 en la Cámara de Comercio de Bogotá; pagar el registro y la
      matrícula mercantil.
- [ ] Obtener el **RUT y el NIT** (en Bogotá suele tramitarse junto con la inscripción) [PENDIENTE:
      confirmar el trámite vigente con la Cámara].
- [ ] Inscribir el libro de registro de accionistas (cláusula décima de DC-DG-001).
- [ ] Firmar un **acta del accionista único** que designe al Director General como Oficial de
      Protección de Datos y adopte la Política de Tratamiento de Datos (PL-DG-002 v01).
- [ ] Abrir la cuenta bancaria de la sociedad y no mezclar dineros (cláusula vigésima sexta de
      DC-DG-001).
- [ ] Definir la **dirección de notificaciones** (puede ser la que registre en la Cámara aunque no
      tenga sede de atención) y el **teléfono** de la empresa.

## Etapa 2 — Justo después de constituir, antes del primer cliente

Datos personales (lo que pidió este encargo):

- [ ] Llenar NIT, dirección, correo y teléfono en todos los borradores (`[PENDIENTE DE
CONFIRMACIÓN …]`) y en «Sitio web › Datos de la empresa».
- [ ] Pasar a versión 01 y aprobar PL-DG-002, FT-DG-003 y RE-SGC-005; crear en el Listado Maestro
      los documentos nuevos (cookies, términos, avisos internos) — ver `ajustes-documentales.md`.
- [x] Aplicar del checklist técnico la casilla comercial separada (**B1**) y el borrado automático de
      sesiones y registro de IA (**B10**). La bitácora no se borra sola: la dispone la Dirección.
- [ ] Consulta con un **abogado colombiano** en protección de datos sobre la política, el anexo de
      ARZA ONE y los términos de la plataforma.
- [ ] Publicar los textos en la plataforma (Privacidad › Avisos y Sitio web › Textos legales).
- [ ] RNBD: **no** está obligada (activos muy por debajo de 100.000 UVT). Dejarlo anotado en el acta
      de cierre de cada año y revisarlo con los estados financieros.

Proveedores (ver `proveedores-propuestos.md`):

- [ ] Contratar Oracle Cloud a nombre de la sociedad, en la región **Bogotá**, y revisar su acuerdo de
      tratamiento contra CT-DG-001.
- [ ] Confirmar el correo de la plataforma (Oracle Email Delivery) y la región del monitoreo.
- [ ] Solo si va a usar la IA: aceptar los términos comerciales de Anthropic **a nombre de la
      sociedad**, revisar su DPA y plazo de conservación y activar el asistente.
- [ ] Contratar al contador con CT-FIN-001 + CT-DG-001.

Clientes:

- [ ] Por cada cliente de ARZA ONE: CT-COM-002 + CT-DG-001 con el anexo de ARZA ONE.

## Etapa 3 — Antes de contratar al primer trabajador

- [ ] Afiliar a la empresa y al trabajador a la **ARL**, EPS, fondo de pensiones y caja de
      compensación **antes de que empiece a trabajar** [PENDIENTE: confirmar con el contador].
- [ ] Diseñar el **SG-SST** con una persona con licencia en SST (propia, de una IPS o con apoyo de la
      ARL) y contratar una IPS para los exámenes ocupacionales.
- [ ] Nómina electrónica ante la DIAN y operador de PILA [PENDIENTE: con el contador].
- [ ] Entregar al trabajador la autorización de colaboradores, el aviso interno, el aviso de SST y
      las reglas de uso de datos (`internos/`).
- [ ] Revisar RIT-001 (Reglamento Interno de Trabajo) frente a la Ley 2466 de 2025 y cargar sus
      faltas en la plataforma (pendiente desde B51).

## Lo que no hay que hacer mientras no tenga sede

- No incluir videovigilancia ni control de acceso en la política (ya se retiraron).
- No anunciar atención presencial; los canales son el sitio, el portal y el correo.
