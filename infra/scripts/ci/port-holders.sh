#!/usr/bin/env bash
# Dice qué ocupa los puertos 80 y 443 del equipo. Lo usan los ensayos de despliegue (tareas 11 y 13):
# a veces Caddy no puede abrir el 443 en los equipos de GitHub y el registro no decía por qué.
# Solo informa: nunca hace fallar el ensayo. De cada programa muestra el nombre y el número, no sus
# argumentos, que podrían traer datos reservados.
#
# Uso: bash infra/scripts/ci/port-holders.sh "<momento>"
set -uo pipefail

printf '\n==> Puertos 80 y 443: %s (%s)\n' "${1:-ahora}" "$(date -u +%H:%M:%S)"
echo 'Conexiones y programas:'
sudo -n ss --all --numeric --processes --tcp --udp '( sport = :80 or sport = :443 )' 2>&1 || true
echo 'Contenedores que publican puertos:'
docker ps --all --format '{{.Names}} | {{.Status}} | {{.Ports}}' 2>&1 | grep -E ':(80|443)->' ||
  echo 'ninguno'
exit 0
