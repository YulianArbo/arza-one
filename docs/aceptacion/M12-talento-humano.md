# Guion de aceptación — M12 Talento humano

Prueba de aceptación de usuario del numeral 21.1: el líder del proceso comprueba que el módulo sirve
al proceso. Se hace en el **servidor de pruebas**, con datos **ficticios**, nunca en producción.
Los pasos siguen los criterios de la ficha 17.13 del Manual Maestro.

| Campo                 | Valor                         |
| --------------------- | ----------------------------- |
| Aprueba               | Coordinador de Talento Humano |
| Cuenta para la prueba | TALENTO_HUMANO                |
| Fecha de la prueba    | dd/mm/aaaa                    |
| Versión probada       | vX.Y.Z                        |
| Probó                 |                               |

## Antes de empezar

- Cuentas de prueba con los roles indicados y segundo factor activo.
- Un candidato ficticio seleccionado.
- Pasos 8 a 16 (B51): una persona ficticia que ya trabaja, un PDF ficticio, el catálogo de faltas
  cargado, la plantilla FT-GTH-096 publicada y dos cuentas de la Dirección.
- Pasos 32 a 39 (B53): un jefe con dos personas a cargo en el organigrama, otra persona de un área
  distinta y un PDF ficticio como material.

## Pasos

| N.º | Paso                                                                                                                                    | Resultado esperado                                                                                                | ¿Cumple? (Sí/No) | Observación |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------- | ----------- |
| 1   | Vincule al candidato.                                                                                                                   | Se crean la cuenta, las tareas de inducción, la evaluación médica y la asignación de equipo.                      |                  |             |
| 2   | Como colaborador, solicite vacaciones en Mi espacio; como jefe, apruébelas.                                                             | La novedad llega al periodo de nómina.                                                                            |                  |             |
| 3   | Compare la matriz de novedades con RE-GTH-003.                                                                                          | Coinciden.                                                                                                        |                  |             |
| 4   | Con una cuenta que no sea de Talento humano, busque un proceso disciplinario.                                                           | No tiene acceso.                                                                                                  |                  |             |
| 5   | Revise el salario de un colaborador con una cuenta de jefe.                                                                             | Ve la banda, nunca el valor exacto.                                                                               |                  |             |
| 6   | Registre el retiro de un colaborador de prueba.                                                                                         | Al terminar su último día, la cuenta queda inactiva.                                                              |                  |             |
| 7   | Como colaborador, pida en Mi perfil un certificado laboral; como Talento humano, expídalo.                                              | El colaborador recibe el aviso y solo su cuenta lo descarga. Requiere la plantilla FT-GTH-096 publicada.          |                  |             |
| 8   | Registre a una persona que ya trabaja, sin candidatura, con su contrato en PDF.                                                         | Se crea la ficha con el contrato «Registrado» y la cuenta queda vinculada o invitada.                             |                  |             |
| 9   | Asígnele un cargo adicional y cambie su cargo principal.                                                                                | El historial muestra fechas y motivo; Usuarios muestra el cargo principal sin poder cambiarlo.                    |                  |             |
| 10  | Como colaborador, suba un soporte en Mi perfil; como Talento humano, recházelo con motivo y después reemplácelo.                        | El colaborador ve el motivo; el reemplazo conserva la versión anterior.                                           |                  |             |
| 11  | Prepare un otrosí de cargo y salario; fírmelo como colaborador y como Dirección.                                                        | Al quedar firmado y llegar su fecha, cambian el cargo y el salario; el otrosí queda en el historial del contrato. |                  |             |
| 12  | Expida un certificado a una persona retirada que tenga correo personal.                                                                 | El texto va en pasado y llega al correo un enlace que vence a los 30 días.                                        |                  |             |
| 13  | Como colaborador, pida el cambio de su cuenta de nómina con soporte; como Talento humano, apruébelo.                                    | La cuenta nueva queda pendiente de revisión en Terceros; solo se ven sus cuatro últimos dígitos.                  |                  |             |
| 14  | Abra un proceso disciplinario y cite a descargos a menos de 5 días hábiles.                                                             | La plataforma rechaza la fecha e indica la más próxima permitida.                                                 |                  |             |
| 15  | Decida una suspensión, impúgnela como colaborador e intente resolverla con quien decidió.                                               | La sanción queda en espera; solo otra persona de la Dirección resuelve y no puede agravarla.                      |                  |             |
| 16  | Complete la inducción institucional sin soporte y después con un PDF.                                                                   | Sin soporte la rechaza; con él la completa y ofrece «Abrir soporte».                                              |                  |             |
| 17  | Como Talento humano, busque a un colaborador solo por el nombre; después, por nombre y apellido.                                        | Lo primero no busca y explica qué escribir; lo segundo abre la ficha o muestra las coincidencias.                 |                  |             |
| 18  | Abra la portada de Talento y SST como Talento humano y como Dirección.                                                                  | Ninguno ve un listado de colaboradores: aparece el buscador.                                                      |                  |             |
| 19  | Guarde los datos personales con municipio y barrio, y agregue un beneficiario.                                                          | Quedan en la ficha; el aviso de pestañas por diligenciar se acorta.                                               |                  |             |
| 20  | Agregue un estudio con soporte, verifíquelo y luego cambie el título.                                                                   | Muestra quién lo verificó y cuándo; al cambiarlo vuelve a «Por revisar».                                          |                  |             |
| 21  | Registre la ARL con fecha del mismo día del ingreso e intente vincular.                                                                 | La plataforma no deja vincular y explica por qué; con la justificación sí deja.                                   |                  |             |
| 22  | Adjunte un soporte con vencimiento en 20 días.                                                                                          | El documento aparece «Por vencer» y el encabezado lo cuenta.                                                      |                  |             |
| 23  | Abra la pestaña Salud sin el permiso de SST.                                                                                            | Muestra «Información restringida» y el motivo.                                                                    |                  |             |
| 24  | Abra «Registro de consultas».                                                                                                           | Aparecen las consultas anteriores con persona, pestaña, fecha y hora.                                             |                  |             |
| 25  | Vincule a una persona ficticia con contrato indefinido y sin adjuntar PDF.                                                              | No pide fecha de terminación. El contrato queda en preparación.                                                   |                  |             |
| 26  | Llene las condiciones y genere el PDF.                                                                                                  | Sale CT-GTH-001 con logo, código y los datos de la ficha. El inicio es la fecha de ingreso.                       |                  |             |
| 27  | Cambie una condición después de generar e intente enviar a firma.                                                                       | La plataforma pide generar el PDF otra vez.                                                                       |                  |             |
| 28  | Envíe a firma y firme como colaborador y como empresa.                                                                                  | El contrato queda firmado y se puede pulsar «Vincular colaborador».                                               |                  |             |
| 29  | Intente vincular a un aprendiz de 17 años sin la autorización del Inspector.                                                            | No deja. Con la autorización adjunta sí continúa y pide al representante legal.                                   |                  |             |
| 30  | Prepare un otrosí de cargo y salario.                                                                                                   | Sale AN-GTH-002 con las condiciones anteriores y las nuevas.                                                      |                  |             |
| 31  | Descargue el personal activo como Talento humano. Luego entre como Finanzas.                                                            | Lo descarga sin salarios. Finanzas no ve el botón.                                                                |                  |             |
| 32  | Como Talento humano, publique en la cartelera una actividad ficticia con un cupo. Como dos colaboradores, pulse «Asistiré».             | El primero queda inscrito; al segundo le dice que no hay cupos.                                                   |                  |             |
| 33  | Como colaborador, pida inscripción a un curso ficticio. Como Talento humano, confírmela y luego apruebe el certificado.                 | El colaborador recibe el aviso y ve el estado en «Lo mío».                                                        |                  |             |
| 34  | Como jefe con equipo, cargue una capacitación con material y cuatro preguntas.                                                          | No deja publicar: dice que faltan preguntas.                                                                      |                  |             |
| 35  | Agregue la quinta pregunta, con clases distintas, y publique.                                                                           | Le llega solo a su equipo. Una persona de otra área no la ve.                                                     |                  |             |
| 36  | Como persona del equipo, abra el material y responda desde el celular. Quite la conexión a mitad del cuestionario y vuelva a activarla. | Nada se pierde. Al enviar ve su nota de inmediato.                                                                |                  |             |
| 37  | Responda mal hasta agotar los intentos. Como jefe, habilite otro intento.                                                               | La persona puede responder una vez más. Mientras no apruebe, no ve cuáles eran las correctas.                     |                  |             |
| 38  | Abra el informe antes y después de cerrar la capacitación.                                                                              | Antes dice «Provisional» y baja en Excel. Después dice «Definitivo», sus cifras no cambian y baja también en PDF. |                  |             |
| 39  | Entre como alguien sin personas a cargo y abra la dirección de cargar capacitaciones.                                                   | Explica que no tiene a quién cargarle; no muestra datos de nadie.                                                 |                  |             |

## Resultado

- [ ] **Aprobado:** todos los pasos cumplen.
- [ ] **Aprobado con observaciones:** no impiden usar el módulo y tienen fecha de arreglo.
- [ ] **No aprobado:** se repite el guion cuando se corrija.

| Rol               | Nombre | Firma | Fecha |
| ----------------- | ------ | ----- | ----- |
| Líder del proceso |        |       |       |
| Director General  |        |       |       |
