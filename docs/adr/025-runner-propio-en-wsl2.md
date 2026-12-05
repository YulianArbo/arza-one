# ADR-025: Verificaciones de la integración continua en un runner propio dentro de WSL2

- Estado: aceptada
- Fecha: 24/10/2026
- Aprobó: Director General (aprobación del 24/10/2026, sujeta a las condiciones de seguridad,
  aislamiento y reversibilidad de esta decisión)

## Contexto

Desde el 24/10/2026 GitHub no inicia ninguna tarea de la integración continua: responde «recent
account payments have failed or your spending limit needs to be increased». El PR de B22A y la
fusión del PR #32 a `main` quedaron sin verificar. La ADR-024 redujo el consumo a la mitad, pero no
lo elimina.

La ADR-024 descartó «ejecutar las verificaciones en un equipo propio» por dos razones: el equipo
debe estar encendido, y la tarea 12 endurece la máquina como servidor. Esta ADR revisa esa
alternativa con restricciones que responden a las dos.

Restricciones:

- El equipo disponible es un portátil con Windows 11, 7,3 GB de RAM y Docker Desktop sobre WSL2.
  WSL2 y Docker comparten una sola máquina virtual de unos 3,7 GB.
- Los workflows están escritos para Ubuntu 24.04: bash, binarios Linux y contenedores Linux.
- El repositorio es privado y no permite workflows desde forks. Renovate abre sus propuestas en
  ramas del mismo repositorio.
- GitHub aplazó, sin fecha nueva, un cobro por minuto a los runners propios. Que el bloqueo de
  facturación no afecte al runner propio se comprueba en la práctica, no se da por hecho.

## Decisión

Las tareas 0 a 9 y «Verificaciones» de `ci.yml` pueden correr en un runner propio, registrado solo
para este repositorio. El runner es Linux, corre dentro de una distribución Ubuntu 24.04 de WSL2 y
usa el Docker de Docker Desktop. Lo activa la variable de repositorio `CI_RUNNER=local`. Sin la
variable, todo corre en las máquinas de GitHub, como antes. Qué tareas corren en cada cambio no
cambia: lo sigue decidiendo la ADR-024.

Nunca corren en el runner propio:

- Los ensayos 11 (despliegue y reversión) y 12 (preparación y endurecimiento del servidor).
- El despliegue a pruebas (`despliegue-pruebas.yml`) ni ninguna tarea que use secretos.
- El análisis semanal OWASP ZAP (`zap-semanal.yml`), que no cambia.
- Los pull requests de Renovate (ramas `renovate/…`). El responsable técnico puede lanzarlos a mano
  en el runner propio después de revisar el cambio.

Aislamiento del runner:

- Un usuario de Linux propio, sin `sudo`.
- La distribución no monta los discos de Windows ni ejecuta programas de Windows.
- Un solo runner, que hace una tarea a la vez.

## Alternativas consideradas

- Pagar el saldo o subir el límite de gasto · no cambia nada técnico y mantiene el paralelismo ·
  costo recurrente · sigue siendo el camino para las tareas 11 y 12 y el despliegue; no se descarta.
- Runner Windows nativo · no necesita WSL · habría que reescribir casi todos los pasos (bash,
  binarios Linux, montajes de Docker, Playwright con apt) · descartado.
- Runner en Ubuntu 24.04 de WSL2 sin restricciones (todas las tareas, incluidas 11, 12 y Renovate) ·
  cobertura completa sin GitHub · la tarea 12 endurecería el equipo y Renovate ejecutaría
  dependencias recién publicadas en él · descartado.
- Volver público el repositorio · minutos gratis · expone el código de la empresa · descartado (ya
  descartado en la ADR-024).

## Consecuencias

- Mientras dure el bloqueo, las tareas 0 a 9 vuelven a verificarse sin consumir minutos de GitHub.
- Las tareas corren una tras otra: se estiman de 45 a 70 minutos por ejecución, en lugar de los
  15 a 20 en paralelo de GitHub.
- La integración continua avanza solo con el equipo encendido y Docker Desktop abierto. Si nadie
  toma una tarea en 24 horas, GitHub la cancela.
- Mientras dure el bloqueo, las tareas 11 y 12 no corren. Cuando la ADR-024 las exige (fusiones a
  `main` y PR que tocan infraestructura), «Verificaciones» queda en rojo. Es intencional: una
  verificación que no corrió no se da por buena.
- Las tareas compiten por memoria con el entorno de desarrollo y pueden chocar en puertos. Mientras
  corre la integración continua no se usan `pnpm dev` ni `pnpm infra:up`. No se imponen límites de
  memoria sin autorización del Director General.
- Riesgo aceptado: quien tiene acceso a Docker puede alcanzar archivos del equipo. Por eso solo
  corre en el runner código del propio repositorio, escrito o revisado por el responsable técnico.
- Riesgo aceptado: si GitHub activa el cobro aplazado, el runner propio tendrá costo y se revisará
  esta decisión.
- Reversión sin tocar código: borrar la variable `CI_RUNNER`. Reversión total: revertir el commit
  de esta decisión y retirar el runner en Settings → Actions → Runners.

## Cumplimiento

- En `ci.yml`, las tareas autorizadas eligen su máquina según `vars.CI_RUNNER`. Las tareas 11 y 12
  quedan fijas en `ubuntu-24.04`, y las ramas `renovate/…` nunca van al runner propio.
- La prueba de validación comprueba cuatro cosas: que el runner toma la tarea 0, que las tareas 11
  y 12 se asignan a `ubuntu-24.04`, que al borrar la variable todo vuelve a GitHub, y que el
  usuario del runner no ve `C:\` ni ejecuta programas de Windows.
- Guía de instalación, encendido, apagado y reversión: `docs/runbooks/runner-propio-wsl2.md`.
