#!/usr/bin/env bash
# Candado antes de pasar algo a la obra: ¿el commit de main pasó las pruebas de la interfaz?
# Desde dic 2026 la copia de prueba se publica sin esperarlas (corren en el pull request, en paralelo), así que hay que comprobarlo
# antes del cherry-pick a produccion. Da OK solo si «Marcar código probado» está en verde en ese commit o en la punta de su pull request,
# y las pruebas no fallaron en el propio commit de main. Ante cualquier error de consulta NO da OK.
# Uso: scripts/probado.sh <sha de main>   (sale con 1 si no está probado)
set -u
R=Frandiopacheco/LPS911
SHA=$(gh api "repos/$R/commits/$1" --jq .sha) && [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "No encuentro el commit $1"; exit 1; }
# cuenta los checks de un commit que cumplen un filtro de jq; falla (sin número) si la consulta falla
cuenta(){ local n; n=$(gh api "repos/$R/commits/$1/check-runs?per_page=100" --jq "[.check_runs[]|select($2)]|length") && [[ "$n" =~ ^[0-9]+$ ]] || { echo "No pude consultar los checks de ${1::7}" >&2; exit 1; }; echo "$n"; }
OKQ='.name=="Marcar código probado" and .conclusion=="success"'
MALQ='(.name|test("^(Probar la interfaz|Ciclo diario)")) and (.conclusion=="failure" or .conclusion=="cancelled" or .conclusion=="timed_out")'
rojos(){ gh api "repos/$R/issues?labels=pruebas-rojas&state=open" --jq '.[]|"  aviso abierto: #\(.number) \(.title)"'; }
n=$(cuenta "$SHA" "$MALQ") || exit 1
if [ "$n" != "0" ]; then echo "✗ ${SHA::7}: las pruebas de la interfaz FALLARON en main. No lo pases a la obra."; rojos; exit 1; fi
# si main cambió entre medio, las pruebas se repiten en el commit de main: mientras corren, todavía no está probado
n=$(cuenta "$SHA" '(.name|test("^(Probar la interfaz|Ciclo diario)")) and .status!="completed"') || exit 1
if [ "$n" != "0" ]; then echo "✗ ${SHA::7}: las pruebas de la interfaz siguen corriendo en main. Espera a que terminen."; exit 1; fi
n=$(cuenta "$SHA" "$OKQ") || exit 1
if [ "$n" != "0" ]; then echo "✓ Probado: ${SHA::7} pasó las pruebas de la interfaz en main."; rojos; exit 0; fi
PRS=$(gh api "repos/$R/commits/$SHA/pulls" --jq '.[]|select(.merged_at!=null)|.head.sha') || { echo "No pude consultar el pull request de ${SHA::7}"; exit 1; }
for H in $PRS; do
  [[ "$H" =~ ^[0-9a-f]{40}$ ]] || { echo "Respuesta inesperada de GitHub"; exit 1; }
  n=$(cuenta "$H" "$OKQ") || exit 1
  if [ "$n" != "0" ]; then echo "✓ Probado: ${SHA::7} pasó las pruebas de la interfaz en su pull request (${H::7})."; rojos; exit 0; fi
done
echo "✗ ${SHA::7} NO tiene las pruebas de la interfaz en verde (siguen corriendo o fallaron). No lo pases a la obra todavía."
rojos
exit 1
