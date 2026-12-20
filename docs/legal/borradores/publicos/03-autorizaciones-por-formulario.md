# Textos de autorización por formulario — ARZA ONE

> **BORRADOR elaborado con IA el 13/12/2026. No publicar** sin revisión jurídica colombiana y
> aprobación de la Dirección. Desarrolla FT-DG-003 para los formularios digitales. Cada texto cumple
> el artículo 12 de la Ley 1581 de 2012 (verificado el 13/12/2026): tratamiento y finalidad, carácter
> facultativo de los datos sensibles y de menores, derechos e identificación, dirección y teléfono
> del responsable.

## Cómo se cargan

En **Privacidad › Avisos**, cada autorización tiene su texto y sus finalidades del catálogo
«Finalidades del tratamiento». La plataforma guarda qué versión aceptó cada persona, con fecha y la
dirección IP recortada. **Mientras una autorización no esté publicada, el formulario que la usa no
deja guardar** (comportamiento de B17 y B41).

Los textos dicen «[datos del responsable]». Remplácelo siempre por:

> ARZA TECH S.A.S., NIT [PENDIENTE DE CONFIRMACIÓN], Bogotá D.C., [PENDIENTE DE CONFIRMACIÓN:
> dirección], [PENDIENTE DE CONFIRMACIÓN: teléfono], [PENDIENTE DE CONFIRMACIÓN: correo]

Regla: **la finalidad comercial (MARKETING) siempre es una casilla aparte y desmarcada**; negarla no
impide usar el formulario.

---

## 1. Autorización de contactos (`authorization_contact`)

**Dónde:** formularios «Contacto» y «Cotizar» del sitio web.
**Finalidades del catálogo:** COMMERCIAL, SUPPORT (necesarias para responder) y MARKETING (opcional).

> Autorizo a [datos del responsable] a tratar los datos que entrego en este formulario (nombre,
> empresa, correo, teléfono y mensaje) para responder mi solicitud y, si pedí una cotización,
> preparar y enviarme la propuesta. Sé que puedo conocer, actualizar, rectificar y suprimir mis
> datos, pedir prueba de esta autorización y revocarla en [dominio]/derechos-del-titular, y que la
> Política de Tratamiento de Datos está en [dominio]/legal/privacidad. Mis datos de contacto se
> vuelven anónimos a los dos (2) años.
>
> ☐ (Opcional) Además, autorizo el envío de información comercial, novedades y eventos de ARZA
> TECH S.A.S. Puedo darme de baja en cualquier momento.

## 2. Autorización de clientes (`authorization_customer`)

**Dónde:** registro de clientes en Terceros y vinculación al portal.
**Finalidades:** COMMERCIAL, BILLING, SUPPORT (necesarias para el contrato) y MARKETING (opcional).

> Autorizo a [datos del responsable] a tratar mis datos de contacto y los de mi cargo en la empresa
> cliente para ejecutar el contrato, facturar, gestionar pagos y cartera, prestar soporte, atender
> PQRSF y enviar encuestas de satisfacción sobre el servicio contratado. Conozco mis derechos de
> conocer, actualizar, rectificar y suprimir mis datos, pedir prueba de esta autorización, revocarla
> y quejarme ante la SIC, y cómo ejercerlos según la Política de Tratamiento de Datos.
>
> ☐ (Opcional) Autorizo el envío de información comercial, novedades y eventos.

## 3. Autorización de proveedores (`authorization_supplier`)

**Dónde:** registro de proveedores.
**Finalidades:** SUPPLIER y BILLING.

> Autorizo a [datos del responsable] a tratar mis datos (o los de la persona que represento) para
> seleccionarme y evaluarme como proveedor, gestionar órdenes, pagos y obligaciones tributarias y
> controlar el contrato. Conozco mis derechos y cómo ejercerlos según la Política de Tratamiento de
> Datos.

## 4. Autorización de candidatos (`authorization_candidate`)

**Dónde:** registro de candidatos en Talento Humano.
**Finalidad:** RECRUITMENT.

> Autorizo a [datos del responsable] a tratar mi hoja de vida, los resultados de las pruebas y las
> referencias para evaluar mi candidatura y verificar la información que entregué. Si no soy
> vinculado, mis datos se conservan doce (12) meses y luego se eliminan. Las pruebas psicotécnicas
> tienen su propio consentimiento (FT-GTH-083). Responder preguntas sobre datos sensibles es
> facultativo. Conozco mis derechos y cómo ejercerlos según la Política de Tratamiento de Datos.

## 5. Autorización de colaboradores (`authorization_employee`)

**Dónde:** vinculación en Talento Humano.
**Finalidad:** EMPLOYMENT. Ver también el aviso interno `../internos/01-aviso-colaboradores-y-candidatos.md`.

> Autorizo a [datos del responsable] a tratar mis datos personales y los de mis beneficiarios para
> la relación laboral: contrato, nómina, seguridad social, historia laboral, certificados,
> formación, evaluación del desempeño, bienestar, proceso disciplinario y SG-SST. Los datos de
> salud que se requieran para el SG-SST son sensibles; entregarlos, cuando la ley no lo exija, es
> facultativo y los trata solo el personal autorizado de SST. Los datos de mis beneficiarios
> menores de edad los autorizo como su representante legal, en su interés superior. Conozco mis
> derechos y cómo ejercerlos según la Política de Tratamiento de Datos.

## 6. PQRSF y «Sus derechos sobre sus datos» (aviso, no autorización)

Quien radica una PQRSF o una solicitud sobre sus datos entrega esos datos precisamente para que se
le responda. Esa es una **conducta inequívoca** que vale como autorización para esa sola finalidad
(Decreto 1377 de 2013, art. 7, verificado el 13/12/2026). Por eso llevan **aviso** con la finalidad
y no una casilla de consentimiento; cualquier otro uso, como el comercial, sí necesita autorización.
La plataforma muestra el «Aviso de privacidad» vigente (`privacy_notice`) y guarda la versión que la
persona vio (checklist B11). El texto de abajo resume su finalidad para estos formularios.

> ARZA TECH S.A.S. usará los datos de esta solicitud solo para radicarla, tramitarla, responderle y
> demostrar que la atendió dentro del plazo legal. [datos del responsable]. Política de Tratamiento
> de Datos en [dominio]/legal/privacidad.

## 7. Chat del sitio (aviso)

> Este chat responde con lo publicado en el sitio. Si está activo, un sistema de inteligencia
> artificial redacta la respuesta y puede equivocarse. No escriba datos personales ni información
> confidencial. Política de Tratamiento de Datos en [dominio]/legal/privacidad.

## Brechas frente a FT-DG-003 v00

| Brecha                                                                                                                                                                                                                                                                                                                                                          | Propuesta                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| No incluye dirección ni teléfono del responsable (Ley 1581, art. 12 lit. d)                                                                                                                                                                                                                                                                                     | Agregarlos en la versión 01                                          |
| Casilla «Transmisión a encargados ☐ No»: la plataforma no puede funcionar sin sus proveedores, y la transmisión internacional con contrato no requiere consentimiento (Decreto 1377, art. 24 num. 2, verificado); para la nacional rige la misma lógica, porque el encargado actúa por cuenta del responsable (Ley 1581, art. 3), pero no hay norma tan expresa | Convertirla en información (se transmite con contrato), no en opción |
| No menciona plazos de conservación                                                                                                                                                                                                                                                                                                                              | Agregar los de la política                                           |
| No menciona IA                                                                                                                                                                                                                                                                                                                                                  | Agregar el aviso del numeral 7 donde aplique                         |
