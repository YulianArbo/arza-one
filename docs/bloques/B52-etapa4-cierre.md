# Cierre de la etapa 4 — Contratos y otrosíes con el formato oficial

- Fecha: 23/12/2026
- Estado: cambios locales, sin commit. Producción no se tocó.
- **Antes de usarla con personas reales:** revisión de los contratos por el abogado y revisión externa de seguridad.

## Qué se construyó

- **13 de los 14 documentos aprobados** se llenan con los datos de la plataforma y salen en PDF con el mismo diseño: logo, código, encabezado, cláusulas y firmas.
- **Contratos laborales.** Indefinido, fijo, obra o labor y aprendizaje. Talento Humano escribe las condiciones, genera el PDF, lo revisa y lo envía a firma. Los datos de la persona salen de su ficha.
- **Fechas.** El contrato empieza en la fecha de ingreso. El indefinido no pide terminación; el fijo y el aprendizaje sí; en obra o labor es opcional.
- **Otrosíes.** El de teletrabajo y el de cargo y salario salen con su formato. La prórroga y las demás modalidades siguen con PDF adjunto, porque no tienen formato oficial.
- **Contratos con clientes y terceros.** Marco de software, SaaS, confidencialidad, orden de servicio, prestación de servicios, contaduría y transmisión de datos. Cada uno pide los datos de su propia ficha.
- **Aprendices menores de edad.** No hay contrato sin la autorización del Inspector de Trabajo en PDF. Firman el aprendiz, su representante legal y la empresa.
- **Lista de contratos laborales** en Contratos, sin salarios. Solo la ven Dirección y Talento Humano (permiso nuevo `hr.contract.read`).

## Qué debe hacerse para usarla

1. **Calidad** publica en ARZA ONE los 13 Word con campos. Están en las carpetas «Plantillas con campos (ARZA ONE)», junto a cada original. Los originales no se tocaron.
2. **El responsable técnico** carga las cláusulas aprobadas con `pnpm contratos:cargar-oficiales`. El archivo `clausulas-oficiales.json` está en la carpeta «Kit de carga ARZA ONE».

Sin el paso 1, la plataforma avisa que falta el formato y no genera el contrato.

## Cómo lo pruebo yo

Siga los pasos 25 a 30 del guion [M12 Talento humano](../aceptacion/M12-talento-humano.md) y los pasos 8 y 9 del guion [M06 Contratos](../aceptacion/M06-contratos.md), con datos ficticios.

## Cómo se probó

- **Unitarias:** contratos 382, plantillas 42, API 646 y web 1.270, todas aprobadas.
- **Base de datos:** las etapas 4 y 5 se probaron juntas, en 160 archivos. En la pasada completa fallaron algunos por carga del equipo; solos, pasaron. Uno tenía un resultado esperado viejo y se corrigió.
- **Formatos:** los 13 Word se llenaron y salieron en PDF.
- **Navegador:** contratos y firmas, en claro y oscuro, aprobadas con la revisión de accesibilidad.
- `pnpm check` no se corrió completo de una vez: sus partes se corrieron por separado, por la memoria del equipo.

## Al desplegar

- La migración `20261225000000_hr_contract_official_formats` agrega columnas y estados. No cambia contratos existentes.
- La semilla de roles agrega `hr.contract.read` a Dirección y Talento Humano.

## Pendientes

1. **Comodato (CT-ADM-001).** No quedó conectado. El formato exige la firma de la empresa y datos que Activos no guarda. El comodato actual sigue funcionando como antes.
2. **Defectos de los formatos, para Calidad y el abogado:**
   - AN-GTH-001 cita solo el contrato CT-GTH-001, aunque sirve para otros contratos.
   - Varios formatos traen escritas las cifras del salario mínimo de 2026.
   - No hay formato oficial de prórroga.
   - CT-FIN-001 dice que la prórroga está en la cláusula cuarta, y la duración está en la quinta.
   - CT-GTH-001 trae fijos «2 meses» de prueba y el pago mensual.
   - El encabezado de todos dice «Actualización: dd/mm/aaaa», sin llenar.
3. **Valor antes de IVA.** CT-COM-002, CT-GTH-002 y OS-COM-001 dicen «más IVA». El formulario pide el valor sin IVA; si viene de una cotización, réstelo.
4. **CT-COM-001** admite solo dos cláusulas adicionales: ya trae 28 y el límite es 30.
5. **La cuenta bancaria del contratista** (CT-GTH-002) se guarda con el contrato, sin cifrado propio.
