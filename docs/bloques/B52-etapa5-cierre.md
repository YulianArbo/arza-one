# Cierre de la etapa 5 — Parámetros tributarios y laborales

- Fecha: 26/12/2026
- Estado: cambios locales, sin commit. Producción no se tocó.
- **Antes de usarlos:** el Contador revisa cada valor contra la norma.

## Qué se construyó

- **Una pantalla por grupos** en Finanzas: IVA, retenciones, renta, ICA, otros impuestos, UVT, salarios, jornada, recargos, seguridad social y prestaciones.
- **Carga y autorización por personas distintas.** Nada rige hasta que otra persona de Finanzas lo autoriza. El rechazo pide un motivo.
- **Historial** con el valor, las fechas, la norma, quién lo cargó y quién decidió.
- **Parámetros nuevos**: Finanzas puede agregar los que falten.
- **Recordatorio** cada lunes, del 15 de diciembre al 31 de enero, si falta un valor del año nuevo.

## Valores cargados

Todos entran por autorizar, menos el IVA del 19 % y del 0 %, que ya regían.

| Valor de 2027         | Cifra       | Fuente                                             | Estado        |
| --------------------- | ----------- | -------------------------------------------------- | ------------- |
| Salario mínimo        | $ 1.927.746 | Decreto 1985 de 2026 (leído en prensa)             | Por autorizar |
| Auxilio de transporte | $ 294.254   | Decreto 1986 de 2026 (leído en prensa)             | Por autorizar |
| UVT                   | $ 55.673    | Proyecto de resolución de la DIAN, 25/11/2026      | Por confirmar |
| ICA de Bogotá         | 10 por mil  | Acuerdo Distrital 1084 de 2026 (fuente secundaria) | Por confirmar |
| Sobretasa de renta    | 5 %         | Ley 2646 de 2026 (texto por verificar)             | Por confirmar |

También quedan por confirmar el ICA de Bogotá de 2026 y avisos y tableros.

El plan decía que el salario mínimo y el auxilio de 2027 entraran «por confirmar». Como los decretos ya salieron, quedaron «por autorizar».

**Leídos en el texto de la norma:** retenciones, ReteIVA, GMF, IVA, renta, autorretención, recargos, jornada, salario integral, cesantías, prima, vacaciones y ARL.

**Tomados de fuentes secundarias:** porcentajes de salud, pensión, caja, ICBF y SENA, tope de horas extras y base mínima de compras.

## Cómo lo pruebo yo

Siga los pasos 6 y 8 a 10 del guion [M10 Finanzas](../aceptacion/M10-finanzas.md). Necesita dos usuarios de Finanzas.

## Cómo se probó

- **Unitarias:** contratos completas, plantillas 5 de 5, API 654, cola del worker 20 y finanzas en la web 21, todas aprobadas.
- **Base de datos:** junto con la etapa 4 (vea ese cierre). La migración se probó sobre una copia de la base.
- **Navegador:** Parámetros tributarios, en claro y oscuro. Encontró un botón cuyo nombre para lectores de pantalla no coincidía con el texto visible; se corrigió y pasó.
- `pnpm check` no se corrió completo de una vez: sus partes se corrieron por separado, por la memoria del equipo.

## Al desplegar

- La migración `20261226000000_fin_labor_and_tax_parameters` agrega columnas. Los valores que ya existen quedan autorizados.
- La semilla (`pnpm db:seed`) agrega los valores nuevos y el permiso `finance.tax_parameter.approve` al Contador y al Administrativo y financiero.

- **Excepción en la verificación de migraciones, aceptada por el propietario el 27/12/2026.** La migración amplía la columna de los valores y lleva la marca `-- arza:contract` con su motivo. No borra ni redondea datos.
- **Si hay que volver a la versión anterior** con los valores nuevos ya cargados, no cree cotizaciones ni cambie tarifas mientras tanto. Esa versión muestra todos los valores como impuestos y no distingue los que están por autorizar.

## Pendientes

1. **Estos valores todavía no calculan nada**, salvo el IVA en las cotizaciones. La nómina la liquida el software contable.
2. **No se cargó** la retención por arrendamiento de bienes muebles: no se pudo verificar.
3. **Reforma pensional** (Ley 2381 de 2024): rige desde el 01/04/2027 y puede cambiar los aportes.
4. **Ley 2646 de 2026:** el Contador debe revisar su efecto en el IVA del software desde 2028 y en los descuentos de ICA y GMF.
