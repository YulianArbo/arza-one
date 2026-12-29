# Cierre de la etapa 7 — Administración

- Fecha: 27/12/2026
- Estado: en su propia solicitud de revisión, que depende de la de las etapas 1 a 6. Producción no se tocó.

## Qué se construyó

Se comparó Administración con las fichas 17.1 y 17.2 del Manual Maestro. Faltaban tres cosas:

- **Cerrar todas las sesiones de la empresa.** Un botón con confirmación en Administración › Usuarios. Sirve ante un ingreso sospechoso: todos vuelven a iniciar sesión, también los clientes del portal, menos quien lo pulsa. Pide el permiso `iam.session.revoke` y queda en la auditoría.
- **Administrar las listas nuevas.** Bancos, EPS, ARL, fondos y cajas se editan en Administración › Catálogos con su NIT, código oficial y régimen. Las listas de 12 o más opciones tienen buscador.
- **Ajustes tras la prueba del propietario.** El NIT, el código y el régimen se piden siempre en las listas de entidades, tenga o no la empresa la carga oficial. Talento y SST tiene el buscador de colaboradores en la portada, con «Agregar colaborador» al lado.
- **Listas para elegir en la ficha del colaborador.** El lugar de expedición sale de los municipios del DANE y queda con su departamento. La institución, el título, el cargo y la relación con la referencia se buscan en una lista; lo que no aparezca se escribe. Las listas viajan con la plataforma, así que las tienen todas las empresas.
- **Manual de funciones en el cargo.** Procesos y cargos muestra los documentos vigentes vinculados a cada cargo con la relación «Aplica a». Cada persona ve solo los que ya podía ver.

## Cómo lo pruebo yo

Siga los pasos 8 y 9 del guion [M00 Núcleo](../aceptacion/M00-nucleo.md) y el 11 de [M01 Identidad](../aceptacion/M01-identidad.md).

## Cómo se probó

- **Base de datos:** 714 pruebas de permisos, auditoría, aislamiento y rutas, y 17 de listas y documentos, aprobadas.
- **Unitarias de la API:** 657 aprobadas.
- **Web:** 150 pruebas de Administración, Organización y Documentos, y compilación correcta.
- **Navegador:** 70 pruebas de Administración y accesibilidad. Fallaron 2 porque a la prueba le faltaba la consulta nueva; se completó y ese archivo pasó entero (22 de 22).
- El recorrido completo de la web y del navegador lo hace GitHub en la solicitud.

## Al desplegar

No hay migraciones, permisos ni dependencias nuevas.

## Límites y pendientes

1. El vínculo entre un documento y un cargo se crea en Documentos, no en Procesos y cargos.
2. Los departamentos, municipios y barrios no se editan aquí: vienen de la lista oficial cargada en la plataforma.
3. **Resuelto el 28/12/2026, por decisión del propietario.** `pnpm db:seed`, que corre en cada despliegue, lleva las listas y los permisos nuevos a todas las empresas, también a las suspendidas; no a las cerradas. No toca lo que cada empresa haya cambiado. Los roles de fábrica no se editan por empresa: siempre quedan como dice la matriz. Se atienden tres empresas a la vez; en el equipo local, 168 empresas de prueba tomaron menos de dos minutos.
4. La fuente oficial de los bancos no trae NIT ni régimen: se escriben a mano.
5. Las listas de estudio y cargos tienen fecha de corte: colegios 2025, universidades 2022, programas 2021, institutos para el trabajo 2020 y ocupaciones 2026. Son las publicadas en datos.gov.co y por el DANE; conviene actualizarlas cada año. Unos 200 nombres llegaron con letras dañadas y se omitieron.
6. Los datos del Ministerio de Educación tienen licencia CC BY-SA 4.0. Permite usarlos citando la fuente, que va en cada archivo (`apps/api/src/modules/core/infrastructure/reference-lists/`); si se publica una versión modificada, lleva la misma licencia.
