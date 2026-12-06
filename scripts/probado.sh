#!/usr/bin/env bash
# Candado antes de pasar algo a la obra: ¿el commit de main pasó las pruebas de la interfaz?
# Desde dic 2026 la copia de prueba se publica sin esperarlas (corren en el pull request, en paralelo), así que hay que comprobarlo
# antes del cherry-pick a produccion. Da OK solo si «Marcar código probado» está en verde en ese commit o en la punta de su pull request.
# Uso: scripts/probado.sh <sha de main>   (sale con 1 si no está probado)
set -u
R=Frandiopacheco/LPS911
SHA=$(gh api "repos/$R/commits/$1" --jq .sha) || { echo "No encuentro el commit $1"; exit 1; }
ok(){ [ "$(gh api "repos/$R/commits/$1/check-runs?per_page=100" --jq '[.check_runs[]|select(.name=="Marcar código probado" and .conclusion=="success")]|length')" != "0" ]; }
if ok "$SHA"; then echo "✓ Probado: ${SHA::7} pasó las pruebas de la interfaz en main."; exit 0; fi
for H in $(gh api "repos/$R/commits/$SHA/pulls" --jq '.[]|select(.merged_at!=null)|.head.sha'); do
  if ok "$H"; then echo "✓ Probado: ${SHA::7} pasó las pruebas de la interfaz en su pull request (${H::7})."; exit 0; fi
done
echo "✗ ${SHA::7} NO tiene las pruebas de la interfaz en verde (siguen corriendo o fallaron). No lo pases a la obra todavía."
gh api "repos/$R/issues?labels=pruebas-rojas&state=open" --jq '.[]|"  issue abierto: #\(.number) \(.title)"'
exit 1
