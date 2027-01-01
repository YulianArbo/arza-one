# Cierre del bloque B53 — Pausas activas, bienestar y formación, y capacitaciones internas

- Fecha: 01/01/2027
- Estado: los ocho pasos están construidos, fusionados en `main` el 01/01/2027 (solicitudes 204 a 210 y 212, `c71631e4`). Nada se ha desplegado.
- **Bloque con datos personales:** los movimientos que alguien evita pueden revelar una condición de salud. Necesita revisión externa de seguridad antes de usarlo con personas reales.

## Qué cambió

**Para cada colaborador, en Mi perfil › Para usted**

- **Pausas activas:** una rutina guiada con figura y reloj, «Ya la hice» y «Pedir otra rutina».
- **Bienestar y formación:** cartelera con cupos, cursos con entidades y sus certificados en «Lo mío».
- **Mis capacitaciones:** abre el material, responde el cuestionario y ve su nota de inmediato. Lo que responde se guarda solo, aunque se vaya la señal.

**Para quien dirige**

- **Jefes:** cargan capacitaciones a su gente, según el organigrama. Calidad, SST, Talento Humano y Dirección pueden cargar a toda la compañía.
- **Cuestionario:** seis clases de pregunta, mínimo cinco. Lo califica la plataforma.
- **Seguimiento:** estado y nota de cada persona, lo que respondió, recordatorio diario y otro intento para quien los agotó.
- **Informe:** provisional mientras está abierta, definitivo al cerrarla. Sale en Excel y en PDF.
- **Talento Humano:** administra cartelera, cursos, inscripciones, entidades y ve todas las capacitaciones.
- **SST:** rutinas, programa, control mensual, Excel y evidencia en el plan anual.

## Cómo lo pruebo yo

En el servidor de pruebas, con datos ficticios. Necesita un jefe con dos personas a cargo y otra persona de un área distinta.

1. Entre como el jefe. En Mi espacio › Mi equipo pulse «Ir a Capacitaciones internas» y «Cargar capacitación», llene los datos y guarde el borrador.
2. Agregue un material. Agregue cuatro preguntas: la pantalla dice que falta completar el cuestionario.
3. Agregue la quinta y publique. Antes, la pantalla dice a cuántas personas les llega.
4. Entre como la persona de la otra área: en Mi perfil › Mis capacitaciones no le aparece.
5. Entre como alguien del equipo, mejor desde el celular. Abra el material y responda mal. Verá que no aprobó, sin las respuestas correctas.
6. Responda otra vez, ahora bien. Verá su nota y cuáles eran las correctas.
7. Vuelva como el jefe, abra «Ver informe» y descargue el Excel. Escriba una observación.
8. Cierre la capacitación. El informe pasa a «Definitivo» y en unos segundos aparece «Descargar PDF».

Las pausas activas están en los pasos 9 a 12 de [M13](../aceptacion/M13-sst.md); bienestar y capacitaciones, en los pasos 32 a 39 de [M12](../aceptacion/M12-talento-humano.md). Los manuales de usuario son [M12](../manual-usuario/M12-talento-humano.md) y [M13](../manual-usuario/M13-sst.md).

## Cómo se probó

- **Cada paso** se verificó en GitHub; el detalle está en [B53.md](B53.md). Las solicitudes 204, 205, 209, 210 y 212 pasaron completas. Las 206, 207 y 208 quedaron en rojo: corrieron el 31/12/2026 después de las 7 p. m. y fallaron solo por el cambio de año (pendiente 7). Esas mismas pruebas pasaron después en la 212, que contiene todo el bloque.
- **`main`**, ya fusionado, quedó en verde, con los ensayos de despliegue, de servidor y de copias. Su contenido es idéntico al de la 212.
- **Paso 8, recorrido completo en navegador con la API real y datos ficticios:** el jefe carga con las seis clases de pregunta (con cuatro no aparece «Publicar»); a su gente le llega y a otra área no; una persona responde desde una pantalla de celular, pierde la señal, recarga a mitad, no aprueba, repite y aprueba; el jefe abre el informe, baja el Excel, cierra y baja el PDF; copia la capacitación; Talento Humano la ve. En este recorrido el PDF era simulado; la conversión real se revisó en el paso 7.
- **Pantallas:** Chromium en claro y oscuro, a 1440 y 390 px, con movimiento reducido y revisión de accesibilidad. También en WebKit, el motor de Safari.
- **Pruebas con base de datos:** cuestionario, preguntas, informe y capacitaciones, 33 de 33.
- **Falta** probarlo en un celular real.

## Pendientes

**Suyos**

1. Encargar la revisión externa de seguridad del bloque. Hasta entonces, solo datos ficticios.
2. Crear en gestión documental el formato «Informe de capacitación». Mientras tanto, el informe dice «Por asignar» en código y versión.
3. Decidir si Compras se separa de Finanzas y a quién reporta el Asistente Administrativo y Contable. Luego, cargar los cargos de Finanzas en el organigrama: a quien quede sin jefe no le llega la capacitación.
4. Calidad debe confirmar si RE-SST-002 cubre las pausas activas o asignar otro código.
5. Probar en un celular real.
6. Decidir si se corrigen los mensajes en inglés de otros formularios. Cuando falta un campo, algunos responden en inglés porque la web no tiene configurado el idioma del validador. En capacitaciones ya quedó corregido.
7. Decidir el arreglo de las pruebas que fallan en el cambio de año: conocimiento del tercero (`due-diligence.int.test.ts`) y año del pie del sitio público. No son de este bloque y volverán a fallar cada 31 de diciembre, entre las 7 p. m. y la medianoche.

**Con SST o el asesor legal**

- Número y duración de las pausas, y si las capacitaciones obligatorias van dentro de la jornada.
- Normas citadas en el encargo: Resolución 1843 de 2025, Ley 1355 de 2009, sentencia T-073 de 2025, Decreto 1072 de 2015 y Ley 1581 de 2012. No las validó un abogado.
- El aviso de privacidad a colaboradores debería mencionar las pausas, los ajustes pedidos y las notas.

**Al desplegar**

- Las migraciones del bloque solo agregan. La semilla de roles trae tres permisos nuevos: `sst.break.manage`, `hr.wellbeing.manage` y `hr.training.company`.
- No hay programa de pausas, rutinas, entidades ni cursos cargados: los carga cada área.

**Límites conocidos**

- Al relacionar y ordenar se escoge de una lista; no se arrastra.
- Las capacitaciones internas no generan certificado.
