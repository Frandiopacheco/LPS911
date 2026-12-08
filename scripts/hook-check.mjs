// Gancho de Claude Code (.claude/settings.json, PostToolUse de Edit/Write): después de que la IA edita un archivo que
// revisa check.mjs (web/, las reglas de Firestore o ci.yml), corre la revisión y, si falla, le devuelve los errores en
// ese mismo momento (salida 2 = Claude Code se los muestra a la IA). Si todo está bien no dice nada.
// Un error del propio gancho nunca frena el trabajo: sale con 0.
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let dato = '';
try { for await (const c of process.stdin) dato += c; } catch { process.exit(0); }
let f = '';
try { const j = JSON.parse(dato); f = (j.tool_input && j.tool_input.file_path) || (j.tool_response && j.tool_response.filePath) || ''; } catch { process.exit(0); }
if (!f) process.exit(0);
const rel = path.relative(raiz, path.resolve(raiz, f)).split(path.sep).join('/');
if (!/^(web\/|firebase\/firestore\.rules$|\.github\/workflows\/ci\.yml$)/.test(rel)) process.exit(0);

const r = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'check.mjs')], { cwd: raiz, encoding: 'utf8', timeout: 20000 });
if (r.status === 1) {
  console.error(`scripts/check.mjs falla después de editar ${rel}:\n${(r.stderr || r.stdout || '').trim()}\nCorrígelo antes de seguir (si es un paso intermedio, p. ej. un archivo nuevo que aún no carga index.html, termina ese paso).`);
  process.exit(2);
}
process.exit(0);
