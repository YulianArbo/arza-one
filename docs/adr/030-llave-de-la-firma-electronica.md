# ADR-030: Llave de la plataforma para los enlaces y la cadena de la firma electrónica

- Estado: aceptada
- Fecha: 05/12/2026
- Aprobó: Director General (decisiones del bloque B50, 05/12/2026)

## Contexto

El anexo F define `SIGNATURE_HMAC_KEY` como «llave de los enlaces de firma y de la cadena de
evidencia». La firma electrónica propia (ADR-015) y su cadena de eventos encadenada por huella
(ADR-012, numeral 19.3) se construyeron en el B25. Este registro decide cómo se usa esa llave sin
cambiar lo que deciden esas dos ADR: la huella SHA-256 de cada evento se sigue calculando igual y
se sigue imprimiendo en el certificado de evidencia, y la cadena de los procesos ya firmados no se
reescribe.

## Decisión

1. De `SIGNATURE_HMAC_KEY` se derivan con HKDF-SHA256 dos llaves internas: una para las huellas
   del enlace de firma, del código de seis números y de la confirmación del código, y otra para el
   sello de la cadena. Un identificador de 16 caracteres, derivado aparte, nombra la llave en la
   base y en los registros sin revelarla.
2. Las huellas del enlace, el código y la confirmación son HMAC-SHA256 con la llave de enlaces, cada
   una con su prefijo. Las emiten la API, el worker y el portal del cliente con la misma pieza.
3. Cada evento nuevo de `sig_events` guarda `mac` (HMAC-SHA256 con la llave de la cadena sobre la
   huella anterior y el contenido canónico del evento) y `mac_key_id`. La base rechaza un evento
   nuevo sin sello (regla `NOT VALID`: no revisa las filas anteriores). Cada proceso guarda además
   el sello con la llave del final de su cadena (`head_mac`): cuántos eventos tiene y la huella del
   último. Se renueva con cada evento nuevo y al sellar una cadena anterior; una cadena con algo
   sellado cuyo final no coincide con ese sello no coincide con la llave.
4. Las cadenas anteriores al bloque se sellan con `pnpm firmas:sellar-cadenas` en
   `sig_chain_seals` (solo inserción, uno por cadena y por llave). El sello cubre la cadena hasta
   su último evento y su fecha; protege desde esa fecha y no prueba nada anterior. El comando deja
   además en cada empresa una constancia con la llave (`sig_key_checkpoints`): desde ella, una
   cadena de esa empresa sin ningún sello no coincide con la llave, porque ninguna cadena legítima
   queda así.
5. Rotación: la llave nueva va en `SIGNATURE_HMAC_KEY`; las anteriores en
   `SIGNATURE_HMAC_KEY_PREVIOUS`, solo para comprobar. Las llaves anteriores se conservan mientras se
   conserve la evidencia (mínimo diez años, numeral 19.3).
6. La API y el worker no arrancan sin la llave, con menos de 32 caracteres o con el valor de
   ejemplo. La API, que tiene los tres secretos, exige además que sea distinta de `CSRF_SECRET` y de
   `FIELD_ENCRYPTION_KEY`; el worker no recibe esos dos secretos. Cada servicio registra solo el
   identificador.
7. La llave se fija una vez al arrancar (`configureSignatureKeys`): la API en el módulo de contratos
   y el worker en su arranque. Los flujos que escriben en la cadena (contratos, préstamos,
   contratación, flujos de trabajo y trabajos del worker) la toman de ahí. Si nadie la fijó, la
   escritura se detiene con un error.

## Alternativas consideradas

- Reemplazar la huella SHA-256 de cada evento por un HMAC · una sola columna · el tercero ya no
  podría recalcular la huella impresa en el certificado y habría que reescribir las cadenas
  firmadas · descartada (decisión 2 del bloque).
- Reescribir las cadenas anteriores con la llave · todas quedarían iguales · reescribir evidencia
  contradice la ADR-012 · descartada (decisión 5).
- Pasar la llave como dependencia por cada función que escribe en la cadena · más explícito ·
  obliga a cambiar la firma de contratos, préstamos, contratación y flujos de trabajo, que se
  registran fuera de la inyección de dependencias · descartada; se fija una vez al arrancar, como
  los manejadores de flujos (`onWorkflowTransition`).

## Consecuencias

- Al desplegar, los enlaces y códigos vigentes dejan de servir; el recordatorio o «Reenviar el
  enlace» entregan uno nuevo (decisión 4).
- La pestaña Firmas muestra, solo con `signature.evidence.read`, si la cadena está protegida, si
  está protegida desde una fecha, si es anterior al bloque sin sellar o si no coincide con la llave.
- Perder la llave impide comprobar los sellos, no la huella SHA-256 ni el certificado. Por eso se
  guarda en el gestor de contraseñas y en el sobre, con las anteriores.
- La API y el worker de esta versión se despliegan juntos: desde la migración, la base rechaza un
  evento sin sello.

## Cumplimiento

Pruebas unitarias de la derivación, del sello y del estado de protección
(`platform/crypto/signature-keys.test.ts`, `contract/domain/signature-chain.test.ts`), de la
validación al arrancar en la API y el worker, y de integración en
`test/int/contract/signature-key.int.test.ts` (huellas sin llave rechazadas, rotación, evento sin
sello rechazado, alteración y sellado repetible con auditoría) y
`signature-key-access.int.test.ts` (permiso denegado, aislamiento y eliminación de empresas). Los
casos de cadena recortada y de cadena sin sellos después de la constancia están en ambos niveles.
