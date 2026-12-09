# Auditorías externas con otra IA (Argon/Gemini 4, ChatGPT u otra)

Parte de la guía para IA (ver `CLAUDE.md`, sección «Auditorías externas»). Aquí está **cómo se prepara el encargo**; cómo se procesa el informe que vuelve está en `CLAUDE.md`.

## Reglas (decididas con el dueño, oct 2026)

- La IA principal del proyecto es Claude: implementa y aplica solo lo que el dueño aprueba. Las otras IA **solo leen y opinan**.
- **Nunca** se les da acceso de escritura: ni token de GitHub, ni cuenta de Firebase, ni respaldo de datos de la obra. Se les entrega el paquete que arma `scripts/paquete-auditoria.mjs` (un commit fijo).
- Datos de personas (respaldos, máster de personal del Tareo, DNI) no salen a otra IA. Si hace falta probar con datos, se usa la obra falsa de `tests/e2e/fake-firebase.js`.
- Una auditoría = un informe = una conversación con Claude = una rama y un PR.

## 1. Armar el paquete

```
node scripts/paquete-auditoria.mjs                    # perfil «lps» (por defecto)
node scripts/paquete-auditoria.mjs --perfil completo  # los 3 módulos
node scripts/paquete-auditoria.mjs --perfil tareo     # o planos
node scripts/paquete-auditoria.mjs web/js/propuestas.js web/js/campo.js   # solo un tema
```

Opciones: `--commit <sha>` (por defecto el actual), `--con-css`, `--con-pruebas`. Sale en `auditoria/` (no se sube al repo): un `.md` (todo en un archivo, para adjuntar o pegar) y un `.zip` (mismas carpetas, para IA que leen .zip). El script dice cuántos tokens estima.

Tamaños medidos en `acb48a7` (aprox.; ~3,2 caracteres por token):

| Perfil | Archivos | Tokens | Para qué IA |
| --- | --- | --- | --- |
| `lps` | 66 | ~610 mil | Argon/Gemini 4 (1 millón de contexto) |
| `completo` | 86 | ~860 mil | Argon, al límite: preferir `lps` + otro módulo aparte |
| `tareo` | 25 | ~285 mil | Argon o IA con contexto grande |
| `planos` | 35 | ~200 mil | Argon o IA con contexto grande |
| archivos sueltos | — | 20–100 mil | ChatGPT y cualquier otra |

Con IA de contexto menor: un tema por encargo, listando sus archivos (el tema → archivos está en la tabla de `CLAUDE.md` y en cada `docs/ia/<tema>.md`).

## 2. Pedido para pegar (auditoría de código)

Adjunta el paquete y pega esto, cambiando lo que está entre ‹ ›:

> Eres auditor de software. Adjunto el código de LPS 911 (app web del Last Planner System para una obra en Lima; JavaScript sin framework + Firebase). Lee primero `CLAUDE.md` y los `docs/ia/` del paquete: explican roles, reglas que no se rompen y decisiones ya tomadas por el dueño. **No propongas cambiar decisiones que esos documentos dan como tomadas**, y no repitas lo que ya está en `docs/ia/pendientes.md` (puedes decir si se agravó).
>
> Enfoque de esta auditoría: ‹p. ej. «coherencia entre módulos: Plan semanal ↔ PPC cliente ↔ Indicadores», «reglas de Firestore frente a lo que la app escribe», «pérdida de datos con varios usuarios a la vez», «rendimiento en tablet con obras grandes»›.
>
> Formato del informe, obligatorio:
> 1. Primera línea: `Commit auditado: <sha del paquete>`.
> 2. Tabla de hallazgos: n.º · gravedad (crítica/alta/media/baja) · módulo · resumen en una línea.
> 3. Por cada hallazgo: archivo y función, **un fragmento corto del código citado** (2–5 líneas, para ubicarlo aunque cambien los números de línea), qué pasa, cómo reproducirlo paso a paso en la app (rol, pestaña, acciones) y la corrección que propones. Indica si lo **reprodujiste** o si es **solo lectura de código**.
> 4. No inventes: si algo no se puede afirmar con el código adjunto, dilo como duda, no como hallazgo.
> 5. Escribe en español. No reescribas archivos completos; solo el cambio mínimo propuesto.

## 3. Revisión visual desde video (tablet/celular)

Graba la pantalla en la tablet o el celular haciendo un flujo real (p. ej. SC propone → ingeniero revisa → publicar → marcar cumplimiento) y adjunta el video con:

> Este video muestra a ‹rol› usando LPS 911 en ‹tablet/celular› para ‹flujo›. Señala, con el segundo del video: dónde duda o se traba el usuario, botones difíciles de encontrar o de tocar (menos de 40 px), textos que confunden, pasos que sobran y esperas largas. Prioriza lo que más tiempo hace perder en obra. No propongas rediseños completos: cambios concretos y pequeños, en español.

El informe vuelve a Claude como cualquier otro (opinión → el dueño aprueba → un PR).

## 4. Planos: vínculos y rótulos (tarea de preparación)

Para los vínculos entre láminas (`docs/ia/planos.md`): adjunta los PDF de un grupo (p. ej. arquitectura de un piso) y pide:

> Para cada lámina: código, título, especialidad, piso y revisión del rótulo. Luego lista los vínculos: en qué lámina aparece cada llamada de corte, elevación, sección o detalle, su texto exacto (p. ej. «3/A-301») y a qué lámina remite. Entrega una tabla CSV con columnas: lamina_origen, llamada, lamina_destino, nota. Si una llamada remite a una lámina que no está entre las adjuntas, márcala como «falta».

El CSV se le pasa a Claude, que lo cruza con lo cargado en la app y propone los vínculos para que el dueño los revise antes de crearlos. Nada se crea solo.

## 5. Codex (ChatGPT) dentro de Claude Code: segunda revisión sin copiar y pegar (28-11-2026, decidido con el dueño)

El plugin oficial `openai/codex-plugin-cc` deja que Claude Code le pida a Codex (el agente de código de ChatGPT) revisar un cambio o investigar algo, con el código real delante. Usa **el plan de ChatGPT del dueño, no la API** (decisión suya: no se paga uso aparte). No reemplaza las auditorías por tema de las secciones 1 a 4: sirve para la revisión de cada cambio antes del PR.

- **Qué está instalado:** el plugin se declara en `.claude/settings.json` (`extraKnownMarketplaces` + `enabledPlugins`). Codex (`npm install -g @openai/codex`) lo instala `scripts/entorno-nube.sh` (paso 4). El entorno de nube **«LPS911»** (personal del dueño, solo para este repo) corre ese script y además permite la salida de red a `auth.openai.com` y `chatgpt.com` (con eso basta; `api.openai.com` no hace falta con el plan de ChatGPT). El entorno «Default» no tiene esos permisos: la sesión debe crearse con «LPS911».
- **Iniciar sesión (una vez por conversación en la nube):** el contenedor nace limpio, así que la sesión de ChatGPT no se conserva. Claude corre `codex login --device-auth` en segundo plano y le pasa al dueño el enlace `https://auth.openai.com/codex/device` y el código (vence en 15 min); se sabe que entró cuando existe `~/.codex/auth.json` (`codex login status` → «Logged in using ChatGPT»). Ojo: «Not logged in» también contiene «logged in»; no lo busques con `grep`. No se guarda la sesión en variables del entorno (quedaría en texto plano).
- **Si la página dice «algo salió mal»:** pedir un código nuevo y abrir el enlace en una pestaña normal (no privada); si sigue, activar en ChatGPT › Configuración › Seguridad la autorización por código de dispositivo para Codex.
- **Uso:** `/codex:review` (revisión del cambio, solo lectura; `--base main` para toda la rama), `/codex:adversarial-review` (cuestiona el enfoque; acepta un foco en texto), `/codex:rescue` (delegar una tarea), `/codex:status`, `/codex:result`, `/codex:cancel`, `/codex:setup`. Sin los comandos a mano, Claude puede llamar al mismo programa: `node ~/.claude/plugins/cache/openai-codex/codex/<versión>/scripts/codex-companion.mjs review --wait --base main`.
- **Cuándo usarlo:** en tareas delicadas (reglas, PPC, cierre del plan, servidor) como segunda opinión junto a la revisión final del `asesor`, o cuando el dueño lo pida. Lo que encuentre se trata como un informe externo: se contrasta y **solo se corrige lo confirmado**. No actives la «review gate» (`--enable-review-gate`): revisa después de cada respuesta y agota el cupo del plan.
- **Privacidad:** el código del repo viaja a OpenAI, igual que en las auditorías externas. Nunca datos de la obra.
- **Evitar el código en cada conversación (investigado el 28 y 29-11-2026, sin solución con el plan Plus):** Codex acepta un token de acceso personal de larga duración (`at-…`, `codex login --with-access-token` o la variable `CODEX_ACCESS_TOKEN`), que se podría guardar como secreto de red del entorno. Pero en la cuenta del dueño (ChatGPT Plus) no hay dónde crearlo: ni en ChatGPT › Configuración › Seguridad (ahí solo hay *passkeys*, que son otra cosa) ni en la configuración de Codex de la app (solo «Emparejar un dispositivo» y «SSH»). Todo indica que es de planes de empresa. Se queda el código por conversación, y solo en las conversaciones donde haga falta Codex. No guardar `~/.codex/auth.json` en el entorno ni en el repo. Volver a mirarlo solo si OpenAI lo abre al plan personal.
- **Guardar `auth.json` y restaurarlo en cada contenedor (pedido del dueño, revisado el 29-11-2026: no se implementa).** Es el flujo avanzado de la guía oficial de OpenAI (`learn.chatgpt.com/docs/auth/ci-cd-auth`: sembrar una vez, restaurar, correr y volver a guardar), pero la misma guía dice «Do not use this workflow for public or open-source repositories» y exige un runner privado y de confianza; **este repositorio es público**. Además, en el contenedor de Claude Code no hay dónde guardarlo: las variables del entorno quedan en texto plano, los secretos de red solo inyectan un encabezado fijo (no guardan un archivo ni se actualizan cuando Codex rota el token, cada ~8 días) y por un conector (Drive) el token pasaría por el chat. Para hacerlo bien haría falta volver privado el repositorio o un runner propio siempre encendido; el dueño decide si vale la pena frente a un código por conversación. Red: con `auth.openai.com` y `chatgpt.com` Codex funciona por HTTPS y el saludo WebSocket a `chatgpt.com` llega al servidor.

## 6. Prueba de uso con un agente que navega (ChatGPT, 09-12-2026, decidido con el dueño)

Además de leer código, otra IA puede **usar la copia de prueba** como un usuario y opinar de interfaz y experiencia de uso. Se hizo un piloto en Casco › Lookahead › Tren (4 minutos, 6 hallazgos: 1 error real de mensaje, 2 de claridad, el resto decisiones ya tomadas) y el dueño decidió seguir por etapas.

- **Solo la copia de prueba** (`lps911-pruebas-49641.web.app`), nunca la obra. Cuenta creada para eso, de **editor** (no llega a Vaciar Casco ni a Limpieza); al terminar se le cambia la contraseña o se borra. Para probar permisos hacen falta cuentas reales por rol: «Ver como» guarda como administrador.
- Sin datos de personas en la copia de prueba mientras dure la prueba (misma regla que arriba).
- **Una etapa = una pantalla o un flujo concreto = un informe = una conversación con Claude = un PR.** Encargos amplios («prueba todo Casco») dan informes genéricos.
- El encargo lleva: contexto en 5 líneas, tareas numeradas, qué no tocar, tiempo mínimo (1 hora), que repita cada tarea en dos frentes o filas, y el formato del informe (impresión general, tabla tipo EXPERIENCIA / INTERFAZ / ERROR con gravedad, pasos para repetir, recomendación concreta, 3 cambios prioritarios).
- **Sirve para:** textos y botones que confunden, pasos que sobran, mensajes de error, flujos de tabla y formulario. **No sirve para:** dibujar o arrastrar sobre planos (mejor el video de la sección 3), varios usuarios a la vez (lo cubre `auditoria-ciclo.spec.js`), permisos.
- El informe se procesa como cualquier otro (`CLAUDE.md` «Auditorías externas»): muchas «mejoras» chocan con decisiones ya tomadas; solo se implementa lo que el dueño aprueba.

