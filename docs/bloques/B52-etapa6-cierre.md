# Cierre de la etapa 6 — Reportes en Excel

- Fecha: 26/12/2026
- Estado: cambios locales, sin commit. Producción no se tocó.

## Qué se construyó

- **Una sola ventana** para exportar, con filtros, en 23 reportes.
- **Excel con el formato de la empresa:** logo, proceso, código, versión, filtros, quién lo generó, totales y firmas. Conserva tildes, eñes y «#».
- **Historial en la misma ventana:** cuántas veces se descargó, quién, cuándo y con qué filtros.
- **Reportes nuevos:** ingresos, gastos, caja menor, costos, presupuesto, conciliaciones, movimientos del mes, personal activo, contratos laborales y otrosíes, nómina, contratos y proyectos.
- **Pasaron de CSV a Excel:** oportunidades, activos, Listado Maestro, acciones de calidad, indicadores, normograma, propiedad intelectual, solicitudes e incidentes de datos, revisión de accesos y auditoría.
- **El CSV sigue** solo para el software de nómina y el contable.

## Códigos de los formatos

| Con código oficial                  | Código     |
| ----------------------------------- | ---------- |
| Libro de caja menor                 | RE-FIN-008 |
| Presupuesto                         | RE-FIN-005 |
| Conciliaciones bancarias            | RE-FIN-007 |
| Novedades de nómina                 | RE-GTH-003 |
| Oportunidades                       | RE-COM-001 |
| Activos fijos                       | RE-ADM-003 |
| Listado Maestro                     | RE-SGC-001 |
| Acciones correctivas                | RE-SGC-002 |
| Indicadores                         | RE-SGC-006 |
| Normograma                          | RE-DG-001  |
| Portafolio de propiedad intelectual | RE-INN-001 |

Los otros 12 dicen «Código por asignar»: ingresos, gastos, costos, movimientos contables, personal activo, contratos laborales, contratos, proyectos, solicitudes de titulares, incidentes de datos, revisión de accesos y auditoría.

La versión sale del Listado Maestro. Si el formato no está publicado allí, dice «por asignar».

## Quién descarga

- Cada reporte pide el mismo permiso que ver la información.
- **Personal activo:** solo Dirección y Talento humano (`hr.staff_report.export`). No lleva salarios ni datos de salud.
- Quien solo ve lo suyo (sus proyectos, activos o contratos) descarga lo suyo y ve solo sus descargas.
- Una descarga de más de 500 filas dispara la alerta de seguridad que ya existía.

## Cómo lo pruebo yo

Siga los pasos 11 a 13 del guion [M10 Finanzas](../aceptacion/M10-finanzas.md), el 31 de [M12 Talento humano](../aceptacion/M12-talento-humano.md) y el 3 de [M19 Auditoría](../aceptacion/M19-auditoria.md).

## Cómo se probó

- **Web:** 1.277 pruebas aprobadas y compilación correcta.
- **Navegador:** 487 pruebas. En la primera pasada fallaron 9: 7 por datos de prueba viejos y 2 por un botón mal nombrado en Parámetros tributarios. Se corrigió y se repitieron esas pantallas y la de exportar, en claro, oscuro y celular: 35 de 35.
- **Base de datos:** 1.110 pruebas. En la pasada larga, 18 fallaron por cortes de conexión con Docker; al repetir sus archivos en grupos pequeños, pasaron.
- **Unitarias:** contratos 379, API 657 y Excel 5, aprobadas.
- **Migración:** aplicada desde cero y sobre una copia de la base.
- `pnpm check` no se corrió completo de una vez, por la memoria del equipo.

## Al desplegar

- La migración `20261227000000_core_report_downloads` crea la tabla del historial. No cambia datos.
- La semilla (`pnpm db:seed`) agrega el permiso `hr.staff_report.export`.

## Límites y pendientes

1. **No hay balance general ni estado de resultados.** La plataforma no lleva la contabilidad por partida doble: salen del software contable.
2. **No hay reporte de cartera por edades.**
3. **Calidad asigna los 12 códigos** que faltan.
4. Un reporte tiene máximo 10.000 filas; con más, pide acotar las fechas.
5. Ingresos no incluye facturas anuladas. En presupuesto solo cuenta el aprobado.
6. Las columnas de los formatos con código las valida el líder de cada proceso.
