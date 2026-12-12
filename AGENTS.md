# ARZA ONE — Instrucciones compartidas para agentes

Este archivo es la fuente común de instrucciones del repositorio para Codex CLI y OpenCode. Claude Code también lo carga mediante la importación incluida en `CLAUDE.md`.

## 1. Contexto y autoridad documental

- Proyecto: ARZA ONE, plataforma empresarial de ARZA TECH S.A.S., Colombia.
- El Manual Maestro `MN-TEC-002` y sus capítulos en `docs/manual/` son la especificación oficial del producto.
- Los bloques de `docs/bloques/` definen el alcance de trabajo. Trabaje un solo bloque a la vez y no adelante bloques posteriores.
- Las ADR aceptadas en `docs/adr/` contienen decisiones arquitectónicas y técnicas aprobadas. No cambie una decisión aceptada sin una nueva ADR y la aprobación requerida.
- Si hay contradicciones entre documentos, código y configuración, no elija silenciosamente una interpretación: documente la discrepancia y solicite decisión al propietario.
- No invente requisitos ni dé por iniciado un bloque solo porque exista su archivo.

## 2. Flujo obligatorio antes de modificar

1. Lea `docs/ESTADO-PROYECTO.md`, `docs/ENTREGA-AGENTES.md` y `git status`.
2. Identifique el bloque activo confirmado por el propietario. Si no está claro, pregunte; no lo deduzca.
3. Lea el archivo del bloque, su cierre si existe, los capítulos del Manual Maestro referenciados y las ADR pertinentes.
4. Inspeccione el código y las pruebas existentes relacionadas con la tarea.
5. Presente en español un plan breve: alcance, archivos que prevé tocar, riesgos y verificaciones.
6. Espere aprobación explícita antes de escribir código o modificar archivos. La autorización para una tarea concreta no autoriza cambios ajenos a su alcance.
7. Trabaje de forma incremental y limitada al bloque aprobado.

## 3. Seguridad, Git y límites de autorización

- Nunca lea, muestre, copie ni registre el contenido de `.env` ni de otros archivos con secretos. Use `.env.example` como referencia segura.
- No use datos personales o productivos reales; use datos ficticios.
- No despliegue a producción ni altere infraestructura, dominios, DNS, facturación, credenciales o secretos.
- No ejecute `git reset`, `git clean`, `git checkout`/`switch`, `git restore`, rebase, force-push ni comandos destructivos sin autorización específica.
- No descarte, sobrescriba, reformatee ni incorpore al commit cambios preexistentes del propietario.
- Antes de trabajar, registre mentalmente o en el handoff el estado de Git. Al terminar, informe con claridad qué cambios ya existían y cuáles produjo usted.
- No haga `git add`, commit, push, merge ni cambio de rama sin autorización explícita.
- No cambie ni active/desactive `CI_RUNNER`, workflows, runner propio, GitHub Actions o reglas de protección sin autorización explícita.
- No modifique archivos fuera del alcance aprobado. Si un cambio colateral parece necesario, explique por qué y solicite autorización.

## 4. Arquitectura no negociable

- Mantenga el enfoque de monolito modular.
- Backend: `apps/api/src/modules/<modulo>` con capas `interface → application → domain → infrastructure`; las dependencias apuntan hacia adentro/abajo según el diseño documentado.
- Los módulos se consumen mediante `index.ts` o eventos; no consulte directamente tablas internas de otros módulos.
- Las escrituras deben respetar transacciones, auditoría y outbox según el Manual Maestro y las ADR.
- Contratos, esquemas Zod, tipos y permisos compartidos pertenecen a `packages/contracts` según la arquitectura existente.
- El frontend nunca accede directamente a la base de datos y no constituye una barrera de seguridad.
- No introduzca una arquitectura alternativa ni dependencias nuevas sin justificarlo y obtener aprobación.

## 5. Seguridad y calidad

- Cada endpoint debe declarar autenticación, autorización/permisos y validación.
- Respete `tenant_id`, RLS y aislamiento entre tenants en todas las operaciones aplicables.
- Incluya pruebas de permiso denegado y aislamiento cuando corresponda.
- Dinero: `numeric(18,2)` en base de datos y `decimal.js` para cálculos; no use `number` para aritmética monetaria.
- Fechas: UTC en base de datos y `America/Bogota` para presentación, conforme al manual.
- Use UUID v7 y el servicio de consecutivos para códigos de negocio, según la especificación.
- No registre contraseñas, tokens ni datos personales sensibles.
- Use consultas parametrizadas. No introduzca `any`, ni desactive analizadores, controles, validaciones o pruebas para conseguir que pase una verificación.
- No elimine ni debilite pruebas existentes para ocultar fallos.
- Respete licencias permisivas y mantenimiento activo antes de proponer dependencias.

## 6. Convenciones de producto y código

- Código, nombres de tablas/columnas y commits: inglés.
- Interfaz y documentación funcional: español de Colombia, trato de usted.
- Fechas visibles: `dd/mm/aaaa`; moneda: pesos colombianos con formato coherente con el producto.
- Mantenga funciones y cambios acotados; siga los patrones existentes antes de introducir abstracciones.
- Use Conventional Commits si el propietario autoriza crear un commit.

## 7. Comandos y verificaciones

Use los scripts existentes del repositorio y confirme sus definiciones antes de ejecutar operaciones con efectos secundarios.

Comandos conocidos:

- `pnpm install`
- `pnpm dev`
- `pnpm infra:up`
- `pnpm infra:reset` — potencialmente destructivo; no ejecutarlo sin autorización específica.
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm test:int`
- `pnpm test:e2e`
- `pnpm db:migrate`
- `pnpm db:seed`
- `pnpm check`

No afirme que una prueba pasó si no la ejecutó. Informe comandos exactos, resultado y limitaciones. No ejecute migraciones, resets, seeds o pruebas que puedan borrar datos sin confirmar primero su impacto.

## 8. Documentación y cierre

Al completar una tarea aprobada:

- Actualice `docs/ESTADO-PROYECTO.md` con hechos verificados, no suposiciones.
- Actualice `docs/ENTREGA-AGENTES.md` para que el siguiente agente pueda continuar sin reconstruir el contexto.
- Actualice documentos del bloque y genere su cierre `docs/bloques/Bnn-cierre.md` cuando los criterios del bloque estén satisfechos.
- Registre decisiones nuevas en ADR cuando corresponda; no reescriba una ADR aceptada para cambiar su decisión.
- Informe archivos modificados, pruebas ejecutadas, resultados, riesgos y pendientes.

## 9. Trabajo secuencial entre agentes

- Claude Code, Codex CLI y OpenCode comparten el repositorio, no sus conversaciones privadas.
- Solo un agente debe modificar el árbol de trabajo a la vez. No trabaje en paralelo con otro agente sobre el mismo checkout.
- Antes de ceder el turno, deje actualizados el estado y el handoff, y asegúrese de que el propietario conoce los cambios locales sin commit.
- El agente entrante debe leer estas instrucciones, el estado, el handoff y `git status` antes de actuar.
- No suponga que el agente anterior terminó, probó o guardó algo si no está documentado y verificado.

## 10. Fuentes de referencia principales

Consulte, según la tarea:

- `CLAUDE.md` — instrucciones y flujo específico ya establecido para Claude Code.
- `docs/manual/08-arquitectura-del-sistema.md`
- `docs/manual/11-repositorio-y-estandares-de-codigo.md`
- `docs/manual/12-base-de-datos.md`
- `docs/manual/13-diseno-del-backend.md`
- `docs/manual/14-interfaz-de-programacion-api.md`
- `docs/manual/15-seguridad-de-la-informacion.md`
- `docs/manual/16-diseno-de-la-interfaz-de-usuario.md`
- `docs/manual/17-especificacion-funcional-por-modulo.md`
- `docs/adr/`
- `docs/bloques/`

La lista no sustituye la lectura de los documentos específicos que el bloque o la tarea referencien.
