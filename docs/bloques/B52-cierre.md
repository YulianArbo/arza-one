# Cierre del bloque B52 — Ficha del colaborador

- Fecha: 23/12/2026
- Estado: cambios locales, sin commit. Producción no se tocó.
- **Bloque con datos personales y sensibles:** además de su aprobación, necesita revisión externa de seguridad antes de usarlo con personas reales.

## Qué se construyó

- **Búsqueda.** Pantalla «Ficha del colaborador» en Talento y SST. Pide el documento completo, o el nombre y un apellido. Muestra máximo 10 coincidencias con nombre, cargo, sede y cuatro últimos dígitos. Permite 20 búsquedas por minuto a cada persona.
- **Sin lista abierta.** Solo la Dirección ve toda la planta (permiso nuevo `hr.employee.list`). Talento humano ve las vinculaciones pendientes. Ausencias, formación, desempeño, procesos disciplinarios, memorandos, retiros y nómina ahora buscan a la persona.
- **Ficha con encabezado y nueve pestañas.** El encabezado resume los soportes de RE-GTH-002 y dice qué pestañas faltan por diligenciar.
- **Datos personales, estudios, experiencia, referencias, antecedentes y seguridad social.** Se guardan cifrados, por sección, y avisan si otra persona guardó antes.
- **ARL.** La cobertura empieza el día siguiente a la afiliación. No se puede vincular a la persona si empieza después de su ingreso, salvo con justificación.
- **Documentos.** Vencimiento opcional, con aviso 30 días antes. Dos ítems complementarios nuevos: fondo de cesantías elegido y autorización de datos sensibles.
- **Registro de consultas.** Quién abrió la ficha, qué pestaña y cuándo. Sale de la auditoría y nadie lo puede cambiar.

## Qué cambia para quien ya registraba personas

Los dos caminos de ingreso, candidatura y «Personal que ya trabajaba», conservan sus campos y terminan en la ficha. Allí se diligencia el resto por pestañas, en varios momentos. El correo y el teléfono que la persona ya dio aparecen cargados.

- **Antes de que la Dirección firme:** siguen siendo obligatorios los ítems 1 a 8 de RE-GTH-002.
- **Antes de vincular:** ahora también la ARL.

## Fuentes de las listas

| Lista                       | Fuente                                | Corte      |
| --------------------------- | ------------------------------------- | ---------- |
| EPS                         | Ministerio de Salud                   | 05/06/2025 |
| Pensión y cesantías         | Superintendencia Financiera           | 17/12/2026 |
| ARL                         | Fasecolda                             | 28/04/2026 |
| Cajas de compensación       | UGPP                                  | 31/01/2026 |
| Planes voluntarios de salud | El Tiempo, con datos de la Supersalud | 09/07/2025 |
| Departamentos y municipios  | DANE, DIVIPOLA                        | 30/12/2024 |

**Revise las listas cada trimestre.** La de planes voluntarios no viene de una fuente oficial directa. Administración puede agregar o desactivar entidades sin programar; las desactivadas se siguen viendo en las fichas que ya las tenían.

## Cómo se probó

- **Unidad e interfaz:** contratos 372, componentes 63, API 635 y web 1.261 pruebas, todas en verde.
- **Integración, corrida completa:** 283 archivos en 79 minutos; 242 pasaron y 41 fallaron, casi todos
  por conexiones cortadas a la base de datos, con el computador casi sin memoria libre. Esos 41 se
  repitieron uno por uno, sin cambiar código, y pasaron completos (860 de 860 pruebas).
  No hubo una sola corrida completa en verde: la confirma la verificación automática del PR.
- **Recorrido en navegador:** 481 de 483 pruebas; las 2 que fallaron eran errores de las pruebas
  nuevas, se corrigieron y pasaron.
- **Migraciones:** aplicadas desde cero y sobre una copia de la base local. Las 226 tablas
  conservaron sus filas. La base local original no se tocó.

## Cómo lo pruebo yo

Siga los pasos 17 a 24 del guion [M12 Talento humano](../aceptacion/M12-talento-humano.md), en el servidor de pruebas y con datos ficticios. El manual de usuario está en [M12](../manual-usuario/M12-talento-humano.md).

## Al desplegar

- La migración `20261224000000_hr_employee_record_sections` agrega una tabla y dos columnas; no cambia datos.
- La semilla de roles agrega `hr.employee.list` a la Dirección, y la del núcleo carga las listas.

## Pendientes

1. **Revisión externa de seguridad** antes de usar la ficha con personas reales.
2. **Calidad debe actualizar el formato RE-GTH-002.** Cambió el nombre del ítem 8 a «Concepto médico ocupacional de pre-ingreso» y se agregaron dos ítems complementarios.
3. **Menores de 18 años:** la ficha los bloquea. Adjuntar la autorización del inspector del trabajo para aprendices va con los contratos, en la etapa 4.
4. **Salud:** no hay campo para la firma de recibido del concepto médico. La ficha muestra concepto, recomendaciones, IPS y fechas, que es lo que guarda SST.
5. **Decisiones suyas:** motivo de la consulta, vacunas y grupo sanguíneo.
6. La búsqueda compara toda la planta en memoria. Alcanza para la empresa actual; con miles de colaboradores habrá que cambiarla.
