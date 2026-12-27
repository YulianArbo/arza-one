# Ajustes de 12/2026 — Etapa 1: menús y arreglos visibles

Plan de siete etapas aprobado por el propietario el 22/12/2026. Esta es la primera. Solo cambia la web: sin cambios de API, contratos, base de datos, permisos ni dependencias.

## Qué cambió

- **Menú lateral único.** Se retiraron las filas de pestañas de Comercial, Servicio y Auditoría, los bloques «También en…» y «Partes de…», y los botones o tarjetas que repetían una opción del menú en Comercial, Documentos, Finanzas, Compras, Contratos, Proyectos y Mis tareas.
- **Opciones que faltaban en el menú:**
  - Calidad (9) e Innovación (4);
  - Seguridad y salud (7), que se despliegan al entrar a ese submódulo;
  - Privacidad: solicitudes de titulares, incidentes y cookies;
  - Contratos: biblioteca de cláusulas; Proyectos: mis horas; Mis tareas: tablero de tareas.
- **Tableta y menú plegado.** Los submódulos se ven como iconos y muestran su nombre al enfocarlos. Antes no aparecían.
- **Privacidad en el menú** también para quien solo atiende solicitudes de titulares o incidentes.
- **Dirección.** Conserva sus botones horizontales, fijos arriba de los cuatro tableros. La portada abre el primer tablero permitido. Hay gráficas en el tablero gerencial, el de cumplimiento, el cuadro de mando y el normograma, con los mismos datos y permisos de antes.
- **Compras.** El borde azul de una etapa solo aparece con el cursor o el teclado.
- **Carga de archivos.** Barra con porcentaje en Archivos, documentos, fotos y logos, imágenes de formularios y soportes de Talento Humano y SST. El porcentaje mide el envío; después sigue la revisión del antivirus.
- **Auditoría.** Los filtros quedan en una sola línea y la ayuda de «Acción» pasa debajo.

## Lo que se conserva

- Las pestañas dentro de un registro (contrato, proyecto, tiquete, tercero, documento).
- Las portadas de Administración, Privacidad y Sitio web, que son el índice de esos módulos. El propietario decide si también se retiran.

## Pruebas

- Tipos, analizador, formato y compilación de la web: sin errores.
- Recorridos en navegador: 480 pasaron y 4 fallaron en la corrida completa; corregidos, esos 4 y 2 nuevos pasaron.
