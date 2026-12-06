#!/usr/bin/env bash
# Candado de la obra: ¿todo lo que trae un pull request hacia produccion ya pasó las pruebas de la interfaz en main?
# Lo corre .github/workflows/candado.yml (check «Candado», exigido por la protección de la rama produccion). Solo consulta, no cambia nada.
# Por cada commit del pull request toma el (#N) del final de su título, exige que el pull request N esté unido a main y que
# scripts/probado.sh dé OK para su commit de main. También corta el paso si el pull request trae archivos de Casco (regla 6 de CLAUDE.md).
# Excepción (pases en bloque, urgencias): solo el dueño pone la etiqueta «excepcion-obra» en el pull request DESPUÉS de ver el rojo;
# con ella el Candado pasa dejando anotado lo que no se verificó. La etiqueta no cubre lo de Casco. Ante cualquier error de consulta NO da OK.
# Límite conocido: comprueba que el cambio N fue probado en main, no que el commit copiado sea idéntico (un conflicto resuelto a mano no se ve).
# Uso: scripts/candado.sh <n.º del pull request a produccion>   (sale con 1 si no pasa)
set -u
R=Frandiopacheco/LPS911
ETQ=excepcion-obra
MAXC=100
N=${1:-}
[[ "$N" =~ ^[0-9]+$ ]] || { echo "Uso: scripts/candado.sh <n.º del pull request>"; exit 1; }
DIR=$(cd "$(dirname "$0")" && pwd)
falla(){ echo "✗ $1"; exit 1; }
INFO=$(gh api "repos/$R/pulls/$N" --jq '[.base.ref,(.commits|tostring),(.changed_files|tostring)]|@tsv') || falla "No pude consultar el pull request #$N"
IFS=$'\t' read -r BASE NC NF <<<"$INFO"
[[ "$NC" =~ ^[0-9]+$ && "$NF" =~ ^[0-9]+$ ]] || falla "Respuesta inesperada de GitHub"
[ "$BASE" = "produccion" ] || echo "(aviso: el pull request #$N va hacia «$BASE», no hacia produccion)"

# 1. Casco no va a la obra (regla 6): ningún archivo de Casco, con o sin etiqueta
[ "$NF" -lt 3000 ] || falla "El pull request cambia $NF archivos o más: GitHub no los lista todos y no puedo revisar que no venga Casco"
F=$(gh api --paginate "repos/$R/pulls/$N/files?per_page=100" --jq '.[]|select(.status!="removed")|.filename') || falla "No pude consultar los archivos del pull request #$N"
CASCO=$(grep -E '(^|/)casco[^/]*\.(js|md)$|^scripts/reglas-casco\.mjs$' <<<"$F")

# 2. cada commit: (#N) al final del título, unido a main y probado
MAL=()
if [ "$NC" -gt "$MAXC" ]; then
  MAL+=("el pull request trae $NC commits (más de $MAXC): es un pase en bloque y no se verifica commit por commit")
else
  CS=$(gh api "repos/$R/pulls/$N/commits?per_page=100" --jq '.[]|[.sha,(.parents|length|tostring),(.commit.message|split("\n")[0])]|@tsv') || falla "No pude consultar los commits del pull request #$N"
  [ -n "$CS" ] || falla "El pull request #$N no tiene commits"
  [ "$(wc -l <<<"$CS")" -eq "$NC" ] || falla "GitHub devolvió menos commits de los que tiene el pull request #$N"
  while IFS=$'\t' read -r SHA NP TIT; do
    [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || falla "Respuesta inesperada de GitHub"
    C="${SHA::7} «$TIT»"
    if [ "$NP" != "1" ]; then MAL+=("$C: es un commit de unión (merge); a la obra se llevan los cambios uno por uno con cherry-pick"); continue; fi
    if ! [[ "$TIT" =~ \(#([0-9]+)\)$ ]]; then MAL+=("$C: el título no termina en (#N), no sé qué cambio de main es"); continue; fi
    M=${BASH_REMATCH[1]}
    PI=$(gh api "repos/$R/pulls/$M" --jq '[(.merged|tostring),.base.ref,(.merge_commit_sha//"")]|@tsv' 2>/dev/null) || { MAL+=("$C: no pude consultar el pull request #$M"); continue; }
    IFS=$'\t' read -r UNIDO MB MS <<<"$PI"
    if [ "$UNIDO" != "true" ] || [ "$MB" != "main" ] || ! [[ "$MS" =~ ^[0-9a-f]{40}$ ]]; then MAL+=("$C: #$M no es un pull request unido a main"); continue; fi
    if OUT=$("$DIR/probado.sh" "$MS" 2>&1); then echo "✓ $C: #$M probado en main (${MS::7})"; else MAL+=("$C: $(head -1 <<<"$OUT")"); fi
  done <<<"$CS"
fi

SUM=${GITHUB_STEP_SUMMARY:-/dev/null}
if [ -n "$CASCO" ]; then
  echo "✗ El pull request trae archivos de Casco, que todavía no va a la obra (regla 6):"; sed 's/^/    /' <<<"$CASCO"
  { echo "### ✗ Candado: trae archivos de Casco"; sed 's/^/- /' <<<"$CASCO"; } >> "$SUM"
  exit 1
fi
if [ ${#MAL[@]} -eq 0 ]; then echo "✓ Candado: los $NC commits del pull request #$N están probados en main."; echo "### ✓ Candado: todo probado en main" >> "$SUM"; exit 0; fi
echo "Sin verificar:"; printf '  ✗ %s\n' "${MAL[@]}"
ET=$(gh api "repos/$R/issues/$N/labels" --jq '.[].name') || falla "No pude consultar las etiquetas del pull request #$N"
if grep -qx "$ETQ" <<<"$ET"; then
  echo "⚠ Pasa por EXCEPCIÓN: el pull request tiene la etiqueta «$ETQ» (visto bueno del dueño)."
  [ -n "${GITHUB_ACTIONS:-}" ] && echo "::warning::Candado pasado por excepción («$ETQ»): ${#MAL[@]} commit(s) sin verificar."
  { echo "### ⚠ Candado pasado por excepción («$ETQ»)"; printf -- '- %s\n' "${MAL[@]}"; } >> "$SUM"
  exit 0
fi
{ echo "### ✗ Candado: hay commits sin probar"; printf -- '- %s\n' "${MAL[@]}"; echo; echo "Excepción: solo el dueño, con la etiqueta \`$ETQ\` en este pull request."; } >> "$SUM"
echo "✗ Candado: no se puede unir a produccion. Excepción: solo el dueño, con la etiqueta «$ETQ» en el pull request."
exit 1
