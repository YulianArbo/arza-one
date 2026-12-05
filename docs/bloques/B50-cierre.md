# Cierre del bloque B50 — Llave de la firma electrónica

- Fecha: 05/12/2026
- Rama: `feat/b50-llave-de-firma-electronica` (desde `origin/main` en `38afbc11`)
- Estado: en revisión. **Es un bloque crítico:** además de su aprobación, requiere revisión
  externa de seguridad antes de salir a producción.

## Qué se construyó

El anexo F pide que `SIGNATURE_HMAC_KEY` sea la «llave de los enlaces de firma y de la cadena de
evidencia». Desde este bloque la plataforma la usa: lo que respalda un enlace de firma, un código o
una cadena de eventos solo lo puede producir la plataforma, que es la única que tiene la llave.
Usted aprobó las once decisiones del bloque y los tres puntos del plan; están al final.

| Pieza                         | Qué hace, en palabras sencillas                                                                                                                                                                                                                                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La llave al arrancar          | La API y el worker no arrancan si falta la llave, si tiene menos de 32 caracteres o si dice «REEMPLAZAR». La API además exige que sea distinta de las llaves de antifalsificación y de cifrado. En el registro aparece solo un identificador, nunca la llave                                                                              |
| Enlace, código y confirmación | Lo que la base guarda de cada enlace, código de seis números y confirmación del código se calcula con la llave. Se emiten igual desde el correo (worker) y desde el portal del cliente                                                                                                                                                    |
| Sello de cada evento          | Cada paso nuevo de la cadena (abrió, pidió el código, firmó…) queda con su huella de siempre **y** con un sello hecho con la llave. La base de datos rechaza un paso nuevo sin sello. El proceso guarda además un sello de cuántos pasos tiene y cuál es el último                                                                        |
| Cadenas anteriores            | Los procesos firmados antes de este bloque **no se reescriben**. El comando `pnpm firmas:sellar-cadenas` les pone un sello con fecha; se puede correr varias veces sin duplicar nada y deja auditoría. Una cadena alterada no se sella: el comando lo avisa. Deja en cada empresa una constancia con la llave de que ya selló sus cadenas |
| Rotación                      | La llave nueva va en `SIGNATURE_HMAC_KEY` y las anteriores en `SIGNATURE_HMAC_KEY_PREVIOUS`, solo para comprobar. Lo emitido con una llave anterior sigue sirviendo mientras esté configurada                                                                                                                                             |
| Pestaña **Firmas**            | Junto a «Cadena de eventos intacta» aparece, solo para quien puede ver las evidencias, uno de cuatro textos: «Cadena íntegra y protegida con la llave de la plataforma», «Íntegra; protegida desde el dd/mm/aaaa», «Íntegra, sin llave (anterior a este bloque)» o «No coincide con la llave»                                             |
| Certificado de evidencia      | Sin cambios: sigue mostrando la huella SHA-256 de cada paso, que cualquiera puede recalcular                                                                                                                                                                                                                                              |

**Migración nueva:** `20261207000000_sig_signature_key` (columnas `mac` y `mac_key_id` en
`sig_events`, `head_mac` y `head_mac_key_id` en `sig_envelopes`, tablas `sig_chain_seals` y
`sig_key_checkpoints`). Diccionario en [`sig.md`](../manual/datos/sig.md).
**Decisión técnica:** [ADR-030](../adr/030-llave-de-la-firma-electronica.md). **Rutas nuevas de la
API:** ninguna; el listado de procesos trae el campo nuevo `chain_protection` (OpenAPI actualizado).

### Criterios de aceptación

| Criterio                                                                          | Resultado                                                                                                                                                                                       |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Huella sin llave no sirve; con la llave anterior configurada el enlace abre       | Cumplido: `signature-key.int.test.ts` («huella sin llave no sirve» y «después de rotar…»)                                                                                                       |
| Un evento nuevo sin sello es rechazado por la base                                | Cumplido: «cada evento nuevo queda sellado y la base rechaza uno sin sello»                                                                                                                     |
| Byte cambiado u otra llave: «No coincide con la llave»; anterior sellada: «desde» | Cumplido: pruebas de integración y unitarias de `signature-chain.test.ts`                                                                                                                       |
| El sellado corrido dos veces deja un sello y su auditoría                         | Cumplido: «el comando las sella una vez, con auditoría»                                                                                                                                         |
| API y worker no arrancan sin la llave o con una inválida                          | Cumplido: `load-config.test.ts` (API) y `load-worker-config.test.ts` (worker)                                                                                                                   |
| El recorrido completo de firma del B25 sigue pasando                              | Cumplido: `signature-journey`, `signature-rules`, `signature-access`, `signature-edges` y `signature-amendment` en verde                                                                        |
| Migración desde cero y sobre la versión anterior; la eliminación borra sellos     | Desde cero y eliminación: cumplido (`migrations.int.test.ts`, «borrar una empresa borra también los sellos»). Sobre la versión anterior: la confirma la CI (`migrations-upgrade.sh`), ver abajo |
| `pnpm check` en verde                                                             | Por partes en este equipo (ver «Cómo se probó»); la corrida completa la confirma la CI                                                                                                          |
| Permiso denegado, aislamiento y auditoría                                         | Cumplido: `signature-key-access.int.test.ts` y la auditoría del sellado                                                                                                                         |
| Documentación, ADR-030 y cierre                                                   | Cumplido                                                                                                                                                                                        |

## Cómo lo pruebo yo, paso a paso

### En su navegador, con el entorno local

1. Su `.env` local ya tiene `SIGNATURE_HMAC_KEY` (la creó `pnpm env:local`). Si al arrancar la API
   dice «SIGNATURE_HMAC_KEY: conserva el valor de ejemplo», genere una con
   `openssl rand -hex 32` y póngala en `.env`.
2. `pnpm infra:up`, `pnpm db:migrate` y `pnpm dev`. En la consola de la API aparece «Llave de la
   firma lista (identificador …)»: solo el identificador.
3. Entre con la Dirección, abra un contrato aprobado y envíelo a firma (como en el B25). En la
   pestaña **Firmas** verá «Cadena íntegra y protegida con la llave de la plataforma».
4. Si tenía procesos de firma de antes de este bloque, verán «Íntegra, sin llave (anterior a este
   bloque)». Corra `pnpm firmas:sellar-cadenas`: dirá cuántas selló. Recargue: «Íntegra; protegida
   desde el dd/mm/aaaa». Córralo otra vez: «Cadenas selladas: 0».
5. Un enlace de firma enviado antes de este bloque ya no abre («Este enlace no es válido o ya
   venció»). Use «Reenviar el enlace» y el nuevo funciona.
6. Con una persona que no puede ver las evidencias (por ejemplo un Colaborador responsable del
   contrato) la pestaña no muestra el texto de la llave.

### Cuando despliegue

- Pruebas: agregue `SIGNATURE_HMAC_KEY` al `.env` del servidor con el comando de
  [servidor-de-pruebas.md](../runbooks/servidor-de-pruebas.md) («Variables nuevas de cada bloque»),
  guárdela en el gestor de contraseñas, despliegue y selle las cadenas.
- Producción: `generate-env-production.sh` ya la genera; guárdela en el gestor y en el sobre
  ([servidor-de-produccion.md](../runbooks/servidor-de-produccion.md), paso 7).
- Rotación: [rotacion-de-secretos.md](../runbooks/rotacion-de-secretos.md).

## Cómo se probó

Todo con datos y llaves ficticias, el 05/12/2026, en la copia aislada de la rama:

- **Unitarias:** derivación de la llave, sello y estado de protección, y validación al arrancar:
  32/32 (`signature-keys.test.ts`, `signature-chain.test.ts`, `load-config.test.ts`) más las del
  worker (`load-worker-config.test.ts`). Pantalla de Firmas: 15/15.
- **Integración** (PostgreSQL y Valkey en contenedores desechables, migraciones desde cero):
  `signature-key` y `signature-key-access` 11/11 en una sola corrida. Las del B25 (`signature-journey`,
  `signature-rules`, `signature-access`, `signature-edges`, `signature-amendment`) junto con
  `migrations`, `database-permissions` y `tenant-isolation`: 58/60 en una corrida seguida; los dos
  casos que agotaron el tiempo de espera para abrir una transacción (falta de memoria del equipo)
  pasaron al repetirlos solos.
- **Análisis:** formato (`prettier`) y ESLint sin errores en todos los archivos cambiados; tipado
  (`tsc`) de todos los paquetes y dependencias entre módulos (`pnpm boundaries`).
- **Revisión interna de seguridad** del cambio (comparaciones en tiempo constante, separación de
  mensajes, rotación, función de la base, permisos y registros), sin hallazgos que bloqueen. A raíz
  de ella se fijó la ruta de búsqueda de la función de sellado como en las demás funciones del
  sistema, y con su aprobación del 05/12/2026 se agregaron el sello del final de la cadena y la
  constancia de sellado por empresa. No reemplaza la revisión externa.
- **No se corrió en este equipo:** la migración sobre la versión anterior
  (`infra/scripts/ci/migrations-upgrade.sh`, instala y compila la versión anterior aparte), la
  revisión de código sin uso (`knip`), la suite completa de integración, la del navegador
  (`test:e2e`) ni `pnpm check` de una sola vez: no caben en la memoria de este equipo. Las corre la
  CI del pull request.

## Decisiones

Aprobadas por usted el 05/12/2026 («Apruebo todo»), registradas en [B50.md](B50.md):

1. Bloque B50 en la rama `feat/b50-llave-de-firma-electronica` desde `origin/main`.
2. Se conserva la huella SHA-256 de cada evento y se agrega un sello con llave; la base lo exige en
   los eventos nuevos sin revisar los anteriores.
3. Alcance: enlace de firma, código y confirmación. Los enlaces de cotizaciones quedan fuera.
4. Los enlaces vigentes al desplegar dejan de servir; se reenvían.
5. Las cadenas existentes no se reescriben; se sellan con `pnpm firmas:sellar-cadenas`.
6. Rotación con `SIGNATURE_HMAC_KEY_PREVIOUS`; las llaves anteriores se conservan con la evidencia.
7. La llave es obligatoria al arrancar en todos los ambientes.
8. Los cuatro textos de la ficha.
9. El certificado de evidencia no cambia.
10. En la CI solo se agregó la variable, con valor al azar, en `scan-stack` y `ci.yml`.
11. ADR-030.

Puntos del plan que usted aprobó el mismo día:

- **El worker** revisa la longitud y el valor de ejemplo; la API, que tiene los tres secretos,
  revisa además que sean distintos. El worker no recibe `CSRF_SECRET` ni `FIELD_ENCRYPTION_KEY`.
- **La llave anterior** se acepta también para códigos y confirmaciones, para que una rotación no
  corte a quien está firmando.
- **Cómo se calcula cada texto** de la ficha (ADR-030).

Decisiones técnicas que tomé y que quedan en la ADR-030:

- La llave se fija una vez al arrancar y la toman todos los flujos que escriben en la cadena, en
  lugar de pasarla función por función (contratos, préstamos, contratación y flujos de trabajo).
- El comando de sellado no sella una cadena que ya no está íntegra: la informa y termina con error,
  para no dar por buena una alteración.
- El sello de cada evento se calcula sobre su contenido, no solo sobre su huella: así cambiar un
  byte de un evento da «No coincide con la llave» aunque alguien recalcule las huellas.
- Aprobado por usted el 05/12/2026 («Sí, hágalos»): el proceso guarda un sello con la llave de
  cuántos pasos tiene su cadena y cuál es el último, y el comando deja en cada empresa una
  constancia con la llave de que ya selló sus cadenas. Desde esa constancia, una cadena de la
  empresa sin ningún sello dice «No coincide con la llave».

## Qué quedó pendiente

- **Revisión externa de seguridad** del bloque (es crítico).
- Al desplegar: generar y guardar la llave en cada servidor, y correr el comando de sellado.
- Confirmar en la CI la migración sobre la versión anterior y la suite completa.
