# Checklist técnico: que la plataforma cumpla lo que dicen los textos

> Elaborado el 13/12/2026 con el código de `main` (`cd7db2b0`). **En este encargo no se cambió
> código.** Cada punto necesita su propia aprobación (y, si toca código, su rama y su PR). La
> columna «Estado» describe el código; lo activo en producción queda NO VERIFICADO porque no hay
> despliegue.

## A. Antes de publicar los textos (sin código)

- [ ] Llenar «Sitio web › Datos de la empresa»: NIT, dirección, correo y teléfono (B49/vitrina).
- [ ] Cargar y **publicar** en ARZA TECH, con aprobación de la Dirección:
  - Privacidad › Avisos: política (`privacy_policy`), aviso (`privacy_notice`), términos del portal
    (`portal_terms`) y las cinco autorizaciones (`authorization_*`).
  - Sitio web › Textos legales: términos del sitio, términos de la plataforma, cookies, derechos del
    titular, seguridad y avisos de terceros.
  - Hoy todos son marcadores «PENDIENTE DE CONCEPTO JURÍDICO» (`site-seed.ts`, `privacy-seed.ts`), y
    mientras no estén publicados **los formularios de ARZA TECH no guardan**.
- [ ] Nombrar al Oficial de Protección de Datos en la plataforma (rol y correo).
- [ ] Revisar o firmar los acuerdos de transmisión con los proveedores (`contractuales/02-…`). El de
      IA es **requisito antes de activar el asistente** con un proveedor real.

## B. Brechas en el código (proponer cambio)

| #   | Brecha                                                                                                                                                                                                                                                                                                                                                     | Dónde                                                                                     | Por qué importa                                                                                                 | Prioridad                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | Los formularios «Contacto» y «Cotizar» tienen **una sola casilla** (`accept_privacy`), pero la autorización de contactos incluye la finalidad comercial (`MARKETING`)                                                                                                                                                                                      | `packages/contracts/src/site/forms.ts`, `privacy-seed.ts`, `features/site/site-forms.tsx` | La autorización para información comercial debe ser libre y separada; hoy quedaría atada a pedir una cotización | **Hecho y unido a `main` (YulianArbo/arza-one#163)** |
| 2   | El texto de «Estrictamente necesarias» habla de «Sesión, protección contra falsificación de peticiones y esta misma elección», pero en el sitio público solo se instala `arza_cookie_consent`; la sesión y la cookie de equipo son de la plataforma. No se verificó que exista una cookie antifalsificación (el token viaja en la cabecera `X-CSRF-Token`) | `packages/contracts/src/site/cookies.ts`                                                  | El aviso debe describir exactamente lo que se instala                                                           | Media                                                |
| 3   | La cookie `__Host-arza_device` dura 400 días y no aparece en ningún aviso                                                                                                                                                                                                                                                                                  | `apps/api/src/modules/iam/interface/session-http.ts`                                      | Ya queda descrita en la Política de Cookies; decidir si se mantiene esa duración                                | Baja                                                 |
| 4   | El manual (20.4) dice que la aplicación y el portal usan solo cookies necesarias; además usan `arza_theme` y almacenamiento local (menú, módulos recientes con el identificador del usuario, borrador de formulario)                                                                                                                                       | `apps/web/src/lib/theme/`, `components/app-shell/`, `features/session/form-draft.ts`      | Ya queda descrito en la Política de Cookies. Alternativa: guardar esas preferencias en la cuenta                | Baja                                                 |
| 5   | Decidir si el chat público advierte «No escriba datos personales» antes de la primera pregunta (hoy cada respuesta con IA dice que fue redactada con IA)                                                                                                                                                                                                   | `features/site/site-chat.tsx`                                                             | Minimiza lo que llega al proveedor                                                                              | Baja                                                 |
| 6   | No se verificó el plazo de conservación de PQRSF, solicitudes de titulares, incidentes y bitácora de auditoría                                                                                                                                                                                                                                             | módulos `care`, `privacy`, `audit`                                                        | La política debe decir cuánto se conservan                                                                      | Media                                                |
| 7   | La edad mínima de los términos no se controla en ningún lugar                                                                                                                                                                                                                                                                                              | —                                                                                         | Decidir si basta con declararla                                                                                 | Baja                                                 |
| 8   | No existe un procedimiento ni un registro para que el personal de ARZA acceda al contenido de una empresa cliente por soporte                                                                                                                                                                                                                              | —                                                                                         | El anexo de ARZA ONE lo promete                                                                                 | Media                                                |
| 9   | No se verificó cuándo salen de las copias de seguridad los datos de una empresa eliminada                                                                                                                                                                                                                                                                  | ADR-028, B44                                                                              | El anexo de ARZA ONE debe decirlo                                                                               | Media                                                |

| 10 | La bitácora de auditoría, las sesiones y el registro de usos de IA no tienen borrado automático (verificado: no hay `deleteMany` en `audit`, `iam` ni `ai`, salvo el índice del asistente) | módulos `audit`, `iam`, `ai` | La política anuncia 10, 2 y 3 años (`retencion-propuesta-trr.md`) | Sesiones, intentos e IA: **hecho y unido a `main` (YulianArbo/arza-one#164)**. Bitácora: disposición aprobada por la Dirección; ADR antes de 2036 |
| 11 | Guardar la versión del aviso mostrado en PQRSF y en «Sus derechos sobre sus datos» | módulos `care` y `privacy` | Prueba de haber informado (Ley 1581, art. 12, parágrafo) | **Hecho en la rama `fix/privacy-notice-shown`**: se muestra el «Aviso de privacidad» vigente y se guarda su versión |
| 12 | Candidatos: el código usa 12 meses y la TRR v00 dice 6 | `CANDIDATE_RETENTION_MONTHS` | Un solo plazo; se propone dejar 12 y ajustar la TRR | Decisión |
| 13 | Mantener `AI_GATEWAY_PROVIDER=off` en producción hasta contratar Anthropic a nombre de la sociedad | configuración del servidor | Transmisión internacional sin contrato | **Alta** |

## C. Ya cumple (verificado en el código)

- Aviso de cookies con tres botones iguales, casillas desmarcadas, enlace «Preferencias de cookies»,
  nueva petición a los 12 meses o con nueva versión, IP recortada y borrado de elecciones a los 3 años.
- Sin analítica, publicidad ni recursos de terceros en la web.
- Autorizaciones versionadas por formulario; los formularios no guardan sin un texto publicado.
- Solicitudes de titulares con plazos de 10+5 y 15+8 días hábiles, verificación de identidad,
  entrega en PDF y JSON, supresión con bloqueo legal y desistimiento a los dos meses (B42).
- Baja inmediata de comunicaciones comerciales (`mayContactCommercially`).
- Incidentes con fecha límite para la SIC y bitácora (B42).
- Candidatos: 12 meses; formularios del sitio anónimos a los 2 años; contratos y firmas bloqueados 10 años.
- Asistente: borrado de datos personales antes de enviar, exclusión de lo restringido y aviso de IA.
- Concepto médico visible solo con `sst.medical.read` (rol SST, «nunca diagnósticos»).
- Cuenta de nómina cifrada; operador de la plataforma sin acceso al contenido de las empresas.
