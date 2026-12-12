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

## Pasos

| N.º | Paso                                                                                                             | Resultado esperado                                                                                                | ¿Cumple? (Sí/No) | Observación |
| --- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------- | ----------- |
| 1   | Vincule al candidato.                                                                                            | Se crean la cuenta, las tareas de inducción, la evaluación médica y la asignación de equipo.                      |                  |             |
| 2   | Como colaborador, solicite vacaciones en Mi espacio; como jefe, apruébelas.                                      | La novedad llega al periodo de nómina.                                                                            |                  |             |
| 3   | Compare la matriz de novedades con RE-GTH-003.                                                                   | Coinciden.                                                                                                        |                  |             |
| 4   | Con una cuenta que no sea de Talento humano, busque un proceso disciplinario.                                    | No tiene acceso.                                                                                                  |                  |             |
| 5   | Revise el salario de un colaborador con una cuenta de jefe.                                                      | Ve la banda, nunca el valor exacto.                                                                               |                  |             |
| 6   | Registre el retiro de un colaborador de prueba.                                                                  | Al terminar su último día, la cuenta queda inactiva.                                                              |                  |             |
| 7   | Como colaborador, pida en Mi perfil un certificado laboral; como Talento humano, expídalo.                       | El colaborador recibe el aviso y solo su cuenta lo descarga. Requiere la plantilla FT-GTH-096 publicada.          |                  |             |
| 8   | Registre a una persona que ya trabaja, sin candidatura, con su contrato en PDF.                                  | Se crea la ficha con el contrato «Registrado» y la cuenta queda vinculada o invitada.                             |                  |             |
| 9   | Asígnele un cargo adicional y cambie su cargo principal.                                                         | El historial muestra fechas y motivo; Usuarios muestra el cargo principal sin poder cambiarlo.                    |                  |             |
| 10  | Como colaborador, suba un soporte en Mi perfil; como Talento humano, recházelo con motivo y después reemplácelo. | El colaborador ve el motivo; el reemplazo conserva la versión anterior.                                           |                  |             |
| 11  | Prepare un otrosí de cargo y salario; fírmelo como colaborador y como Dirección.                                 | Al quedar firmado y llegar su fecha, cambian el cargo y el salario; el otrosí queda en el historial del contrato. |                  |             |
| 12  | Expida un certificado a una persona retirada que tenga correo personal.                                          | El texto va en pasado y llega al correo un enlace que vence a los 30 días.                                        |                  |             |
| 13  | Como colaborador, pida el cambio de su cuenta de nómina con soporte; como Talento humano, apruébelo.             | La cuenta nueva queda pendiente de revisión en Terceros; solo se ven sus cuatro últimos dígitos.                  |                  |             |
| 14  | Abra un proceso disciplinario y cite a descargos a menos de 5 días hábiles.                                      | La plataforma rechaza la fecha e indica la más próxima permitida.                                                 |                  |             |
| 15  | Decida una suspensión, impúgnela como colaborador e intente resolverla con quien decidió.                        | La sanción queda en espera; solo otra persona de la Dirección resuelve y no puede agravarla.                      |                  |             |
| 16  | Complete la inducción institucional sin soporte y después con un PDF.                                            | Sin soporte la rechaza; con él la completa y ofrece «Abrir soporte».                                              |                  |             |

## Resultado

- [ ] **Aprobado:** todos los pasos cumplen.
- [ ] **Aprobado con observaciones:** no impiden usar el módulo y tienen fecha de arreglo.
- [ ] **No aprobado:** se repite el guion cuando se corrija.

| Rol               | Nombre | Firma | Fecha |
| ----------------- | ------ | ----- | ----- |
| Líder del proceso |        |       |       |
| Director General  |        |       |       |
