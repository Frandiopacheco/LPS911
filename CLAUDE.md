# CLAUDE.md: guía del repositorio para asistentes de IA

Léela antes de tocar el código. Sirve para cualquier IA (Claude, Copilot, Codex, Cursor, Gemini…).

## Qué es

**LPS 911**: app web del *Last Planner System* para una obra de construcción en Lima (Perú). Incluye lookahead, plan semanal, restricciones, registro de campo, capataces en celular, tablero en vivo, plan diario (sectorización en planos), liberaciones de calidad e indicadores (PPC).
- Usuarios: ingenieros de producción y de campo, subcontratistas (SC), capataces, áreas de apoyo (Oficina Técnica, Calidad) y administrador.
- Pestañas (`data-tab`): `hoy` Hoy (inicio de cada rol), `dash` Tablero, `look` Lookahead, `pull` Sesión pull (pull planning con pósits, admin y editores, `pull.md`), `mat` Matriz de ambientes, `campo` Campo, `mapa` Plan diario, `cap` En obra, `plan` Plan semanal, `restr` Restricciones, `lib` Liberaciones, `ind` Indicadores, `prod` Productividad (partidas críticas de los SC, `productividad.md`), `cli` Cliente (solo admin: es el Lookahead con la capa del cliente, ver `cliente-excel.md`), `planos` Sectorización, `met` Metrados (solo en Casco, `docs/ia/casco.md` «Metrados»), `cfg` Configuración, `team` Equipo. Los nombres visibles cambiaron ("Plano diario" → "Plan diario", "Planos" → "Sectorización", "Plan semanal" → "PPC semanal" → otra vez "Plan semanal"); los ids no.
- **Módulos** (selector de la barra superior): Last Planner (arquitectura, por ambientes), **Casco** (estructura, albañilería, tabiques y tarrajeo por sectores: el mismo motor con colecciones `cs_`, ver `docs/ia/casco.md`), Tareo, Planos y **Avance** (avance físico de partidas de acabados por ambiente, pestañas `areg` Registro y `ares` Resumen; `docs/ia/avance.md`).
- **Toda la interfaz y los mensajes van en español** (Perú), con trato de "tú".

## Reglas que no se rompen

1. **Nunca perder datos de la obra.** No borres colecciones ni documentos sin pedirlo. "Eliminar" en la app **archiva** (`arch:{t,by,n}`); el borrado real solo existe en Equipo › Limpieza y en Planos › Eliminar (solo el administrador; ambos piden escribir BORRAR).
2. **Nunca escribas en la rama `produccion`.** Los cambios van a `main` o en un *pull request* hacia `main`. La obra solo se actualiza cuando el dueño aprueba `main → produccion` (ver `PUBLICAR.md`).
3. No edites `web/firebase-config.js`: no está en el repo, lo genera `scripts/build.mjs` desde `config/`.
   Tampoco la sección `CASCO` de `firebase/firestore.rules`: la genera `node scripts/reglas-casco.mjs` (córrelo después de cambiar las reglas; `check.mjs` falla si quedó desactualizada).
4. Cambios de reglas (`firebase/firestore.rules`): agrega o ajusta pruebas en `tests/rules/firestore.test.mjs`.
5. Mensajes de commit en español, explicando *qué cambia para el usuario*.
6. **El módulo Casco todavía NO va a producción** (decisión del dueño, vigente hasta que él diga lo contrario). Se sigue desarrollando y probando en `main`, pero **nunca hagas el pase completo `main → produccion`**: a la obra solo pasan, una por una y con su aprobación, las correcciones que no son de Casco (ver «Casco en prueba» abajo).

## Estructura

| Ruta | Contenido |
| --- | --- |
| `web/index.html` | Solo el esqueleto HTML (~6 KB): carga `css/app.css` y luego los archivos de `js/` **en orden**. Sin framework ni empaquetador. |
| `web/css/app.css` | Todos los estilos de la app. |
| `web/js/*.js` | El código de la app, por temas (en el orden de carga): `base` (utilidades, estado, escritura, conexión, sesión, menús, `render`), `lookahead`, `campo`, `en-obra-tablero`, `jornada` (estado de la jornada por SC: inicio y cierre, imagen para WhatsApp), `propuestas`, `auditoria` (papelera, calendario, hora del servidor, responsables de piso…), `liberaciones`, `mover` (mover en bloque), `presentacion` (modo presentación), `cliente` (versión cliente), `no-programado` (trabajo no programado visto en obra), `sectorizacion` (mapa de ambientes y sectores), `historial`, `excel`, `ayuda` (flujogramas por rol), `matriz` (matriz de ambientes), `matriz-cat` (su catálogo y tipos de ambiente), `matriz-look` (catálogo ↔ lookahead: unificar nombres, exigir catálogo, alertas), `matriz-rec` (recorrido en campo), `matriz-sc` (los SC llenan su partida; revisión del ingeniero), `especialidades` (lista única de especialidades), `matriz-des` (desglosar actividades genéricas), `matriz-obs` (observaciones / punch list en la Matriz: punto en el plano, número por ambiente, fila fantasma «N obs.», `matriz.md`), `matriz-obt` (tipos de observación: lista configurable con código, lista preliminar, filtro y resumen por tipo, `matriz.md`), `productividad` (pestaña Productividad), `pull` (Sesión pull), `avisos` (avisos de detenciones al celular y la computadora, `avisos.md`), `grupos` (grupos de especialidades: ver un grupo a la vez en el Lookahead, `lookahead.md`), `sz-plano` (Sectorización: traer los ambientes de la planta alistada y agruparlos en sectores, `plan-diario.md`), `pd-capas` (Plan diario › Capas: las plantas del piso tomadas del módulo Planos encima de la base, `plan-diario.md`), `pd-mapa` (Reunión › Mapa mental: nombres de las actividades a los costados del plano, unidos a su ambiente, `plan-diario.md`), `avance-calc` (módulo Avance: cálculo puro del avance ponderado), `avance` (módulo Avance: planilla única de registro diario, etapas por fila, `avance.md`), `avance-imp` (Avance: importar filas con cuadro de equivalencias), `avance-res` (Avance › Resumen: avance por partida, piso y semana, curva, Excel y PDF), `avance-xls` (Avance: exportar la planilla a Excel, editarla e importarla con resumen de cambios), `avance-mat` (Avance: material llegado a obra por tipo de fila y marca «sin material»), `look-ubica` (Lookahead: ruta «dónde estoy», lista de lugares, filtro de sector y elegir varias filas con Ctrl+clic y clic derecho, `lookahead.md`), `restr-reunion` (Restricciones › Reunión: recorrido por subcontratista, evaluar con un toque, historial del compromiso y acuerdos del día, `restricciones.md`), `restr-resp` (Restricciones › Por responsable: pendientes agrupadas por responsable o SC, PDF y copiar para WhatsApp, `restricciones.md`), `hoy` (pantalla Hoy), `interfaz` (navegación por rol, barra superior, selector de fecha, `pageHead`/`helpBox`), `plan-restricciones`, `indicadores`, `config-equipo` (Sectorización, Configuración, Equipo), `exportes` (PDF/Excel), `planos` (módulo Planos, `docs/ia/planos.md`), `planos-medir` (medir distancias y áreas sobre los planos), `planos-vinculos` (vincular láminas: tocar un corte o detalle y abrir su lámina), `planos-texto` (buscar el texto dentro de las láminas: índice, interruptor Nombre/Contenido, resaltado), `planos-dxf` (láminas en DXF: lector, dibujo en mosaicos, escala exacta, geometría por capa, Medir que se pega), `planos-forma` (reconocer columnas y vigas por su forma aunque compartan capa: sugerencias de Alistar que se guardan como corrección por regla), `planos-alistar` (verificar la planta DXF antes de usarla: escala por cotas, ejes, malla de ejes del proyecto, contorno; puerta para vincular), `planos-rev` (revisiones de una planta digitalizada: historial `plh`, correcciones que pasan solas por los ejes, ambientes con id y sus diferencias), `planos-dig` (Digitalizar la planta de estructuras: pantalla por pasos, datos generales leídos del plano, apoyos con clase y luz libre para los tercios, `planos.md`), `planos-vig` (Digitalizar › paso 4 Vigas: tramos de viga generados de las caras del DXF, revisión de las dudosas y viga por 4 puntos, `planos.md`), `planos-los` (Digitalizar › paso 5 Losas y huecos: paños entre vigas y apoyos en una cuadrícula de 5 cm, escaleras, ductos y vacíos, `planos.md`), `planos-res` (Digitalizar › paso 6 Resumen y metrado: concreto y encofrado de la planta, Excel, `planos.md`), `casco` (módulo Casco: catálogo, obra de ejemplo, vista Tren, generador, entregas y asistente de sectorización, `docs/ia/casco.md`), `casco-sz` (Sectorización de Casco: frentes y asistente), `casco-tren` (Lookahead › Tren tipo Excel; ahí mismo se arma el tren tipo: secuencia típica en el primer sector y ⇡ Proyectar), `casco-tt` (Tren › «✎ Tren tipo»: editar el tren tipo con barras, arrastrando con el dedo, y aplicarlo a lo que viene, `docs/ia/casco.md`), `casco-tl` (Tren › «＋ Tren libre»: tren de trabajo sin sectorización en planos, creado y editado desde el Tren, con el mismo motor, `docs/ia/casco.md`), `casco-niv` (Sectorización › Niveles: ajustar, partir, juntar y copiar sectores por nivel), `casco-met-calc` (motor del metrado de casco: despiece de acero, concreto y encofrado; funciones puras), `casco-met` (pestaña Metrados de Casco), `casco-met-viga` (Metrados › Vigas: viga editable sobre su elevación), `casco-met-plano` (vigas trazadas sobre el plano de Sectorización, vinculadas a los sectores), `casco-dxf` (Casco toma del plano DXF de Planos los ejes, la escala, columnas y caras para pegarse, y alinea niveles por los ejes; y la planta digitalizada en Sectorización), `casco-auto` (Sectorización › Sectorizar: frente y sectores propuestos solos sobre la planta digitalizada, con su metrado real), `casco-exp` (Sectorizar › Exportar: la sectorización del nivel en PDF y en DXF) e `inicio` (arranque de Firebase; **siempre el último**). Son *scripts* clásicos, no módulos: comparten las mismas variables globales, como si fueran un solo archivo. Cada uno empieza con `"use strict";`. |
| `web/plano.js` | Módulo del plan diario (~190 KB, una IIFE): láminas, zonas, modo reunión (piso/día, cruces, tarjeta de cumplimiento), exportes PDF/Excel, plano del capataz. Se carga tarde (`PLANO_SRC`). Lo que usa el resto de la app se exporta en `window.__plano` (`capPlan`, `capDraw`, `zoneFor`, `nums`, `crossOf`, `zcClose`…): una función interna **no** es global, expórtala ahí. |
| `web/sw.js` | Service worker: modo sin internet y aviso de "versión nueva". `VER` lo pone el build. |
| `config/produccion.js`, `config/pruebas.js` | `window.FIREBASE_CONFIG` de cada proyecto (no son secretos). |
| `firebase/firestore.rules` | Reglas de seguridad (roles, ver abajo). |
| `firebase/database.rules.json` | Realtime Database: solo `presence` ("conectados"). |
| `functions/` | Cloud Functions (Node.js 22): `versionDominical` (dom 12:05 Lima), `aceptarCierres` (cada 15 min; a la hora del Cierre del ingeniero `engCutHH`, por defecto 21:00, registra los cierres del SC tal como los marcó y el «Sin cierre», y el día queda cerrado para todos en las reglas: `ppc-campo.md` «Jornada»), `congelarSemana` (cada 15 min; congela en el corte semanal) y `cerrarPlan` (cada 15 min; pasada la hora de Configuración › Proyecto `planCutHH`, por defecto 21:00, máx. 23:30, una vez por día con constancia en `pcl/<fecha>`; **publica** el plan del día hábil siguiente donde nadie lo publicó: aplica los borradores de la reunión, rechaza las propuestas del SC sin revisar y guarda la foto). `emitirCliente` (sábado 23:00 Lima): emite la versión cliente de la semana siguiente si el administrador no la emitió. `avisoDetenido` (onCall, la página la llama al guardarse un «Detenido»): avisa por push a los responsables del piso (`avisos.md`). La lógica pura está en `lib.js`, con pruebas en `test/`. |
| `tests/rules/` | Pruebas de reglas con `@firebase/rules-unit-testing` (corren en GitHub con el emulador). |
| `scripts/build.mjs` | Lo usa la publicación: elige config por rama, pone la versión (commit) en `sw.js`, en las URLs `?v=` de `css/`, `js/`, `plano.js` y `firebase-config.js` pone la **huella de su contenido** (tras publicar, cada equipo solo baja lo que cambió), publica `app.css` sin comentarios y llena `ASSETS` del service worker para que funcione sin internet (ver `interfaz.md`). |
| `scripts/paquete-auditoria.mjs` | Arma el paquete de solo lectura (commit fijo, `.md` + `.zip` en `auditoria/`, sin vendor ni datos) para auditorías externas: `docs/ia/auditoria-externa.md`. |
| `scripts/reglas-casco.mjs` | Genera las reglas de Casco (`cs_`) copiando las de Last Planner (`--check` solo revisa; lo usa `check.mjs`). |
| `scripts/check.mjs` | Revisión de `web/`: sintaxis de cada archivo, que todo lo que carga `index.html` exista (y que no sobre nada en `js/`), `"use strict"` al inicio y `inicio.js` al final: `node scripts/check.mjs`. |
| `tests/e2e/` | Pruebas de la interfaz con Playwright y un Firebase falso en memoria (ver "Cómo probar"). `mundo-compartido.js` + `auditoria-ciclo.spec.js`: el ciclo diario con 16 usuarios a la vez sobre una misma base (corre aparte con `CICLO=1`). |
| `.github/workflows/ci.yml` | Revisa (sintaxis, functions, reglas) y prueba la interfaz (Playwright en 3 partes + ciclo diario, a la vez, sin frenar la copia de prueba: «Flujo de trabajo con GitHub») → instala en Firebase → publica la página en Firebase Hosting. |

## Entornos

| Rama | Firebase | Página (Firebase Hosting) |
| --- | --- | --- |
| `main` | `lps911-pruebas-49641` (sin Realtime Database) | `https://lps911-pruebas-49641.web.app` (cinta roja PRUEBAS) |
| `produccion` | `lps911` | `https://lps911.web.app` |

**Oct 2026: la página pasó de Netlify a Firebase Hosting** (Netlify cobra 15 créditos por publicación a producción y se agotó el plan gratuito). Las direcciones antiguas `lps911-central.netlify.app` y `main--lps911-central.netlify.app` quedaron con la última versión publicada allí y ya no se actualizan. Para probar roles y celular usa, en la copia de prueba, Equipo › **👁 Ver como…** y **📱 Vista celular** (solo el administrador real; ver abajo).

Secretos de GitHub: `FIREBASE_SA_PRUEBAS` y `FIREBASE_SA_PRODUCCION` (instalan reglas, tareas y la página; la cuenta de servicio necesita el rol **Administrador de Firebase Hosting**). `NETLIFY_AUTH_TOKEN` ya no se usa.

## Roles (reglas y app)

- `admin`: todo; el dueño `frandiopacheco@gmail.com` siempre es admin.
- `editor`: ingeniero de producción; edita el lookahead. Resuelve las propuestas de SC **solo en los pisos a su cargo** (`pisos`); piso sin responsable: cualquier editor (`canDecide`, `respOf`; decidido con el dueño, auditoría oct 2026, PER-10).
- `campo`: ingeniero de campo; registro diario.
- `sc`: subcontratista; propone en el lookahead, solo su partida. Inicia/detiene sus actividades en "En obra" y, como el capataz, **marca el cierre del día** (antes de la hora de corte, `live.close`; cuenta al instante, el ingeniero puede corregirlo hasta el Cierre del ingeniero), crea restricciones de su partida y solicita liberaciones.
- `capataz`: celular, solo su partida, reportes en vivo.
- `area`: área de apoyo (OT, Calidad…): ve todo y resuelve las restricciones de su área. Si el área contiene "Calidad", además programa/libera, marca crítica/supervisión y edita los inspectores (`isCal()`, `canLibCfg()`). Si el área contiene "Planificación" o "Control de proyecto" (el planner; en la obra se llama «Control de proyecto»), crea y edita los **hitos** (`isPlanArea()`, reglas `isPlan()`, `docs/ia/lookahead.md` «Hitos») y deja **comentarios** en el lookahead (`js/comentarios.js`, «Comentarios del planner»); no edita el lookahead.
- `veedor`: recorre la obra y registra el trabajo no programado (Campo › Plano); el resto solo lo consulta.
- `planner`: rol del plan maestro, **retirado (oct 2026)**: quien lo tenga entra como `lector`.
- `lector`: solo lectura.

En el código: `canWrite` (admin/editor), `canDaily` (+campo), `PM()` (subcontratista en modo propuesta), `ENG()` (ingeniero en Campo), `SCK()` (subcontratista), `AREA()` (área de apoyo), `isCal()`, `canNP()` (registra no programado: campo/editor/admin, Calidad y veedor) y `VEED()` (lo registra pero no verifica el avance).

**Módulos por rol** (Equipo › Módulos, solo el administrador): qué roles ven Avance, Casco y Planos (`meta/mods`, `modRole()` en la app y `modOn()` en las reglas; Avance y Casco nacen apagados y bloqueados también en reglas; en Planos es solo visibilidad). Detalle en `docs/ia/interfaz.md` «Módulos por rol».

**Ver como** (solo copia de prueba, `LPS_ENV==='pruebas'`): el admin simula otro rol; se guarda en `sessionStorage` `lps.va` y lo aplica `vaApply()`. Solo cambia la interfaz: las escrituras van con el usuario real y las reglas reales. **📱 Vista celular** (`phonePreview`) abre la app en un `iframe` con medidas de teléfono; dentro del marco `html.in-frame` oculta esos controles.

## Guía por tema (`docs/ia/`): lee solo la que toca tu tarea

Este archivo tiene lo esencial. El detalle de cada módulo está aparte para no cargarlo entero en cada conversación:

| Archivo | Cuándo leerlo |
| --- | --- |
| `docs/ia/00-contexto.md` | Cómo trabaja la obra (horarios, ciclo semanal y diario), principios del dueño y forma de trabajo con la IA. Léelo al conversar del proyecto o cuando una decisión dependa de cómo se usa la app en obra. |
| `docs/ia/datos.md` | Cualquier cambio que lea o escriba Firestore (colecciones, campos, reglas). |
| `docs/ia/interfaz.md` | Pestañas, navegación por rol, selector de fecha, páginas, modo presentación, Ayuda. |
| `docs/ia/lookahead.md` | Grilla del lookahead, terminadas/reabrir, orden, modo consulta, vencidas, mover en bloque, historial. |
| `docs/ia/propuestas.md` | Propuestas de los SC, revisión, tardías, historial de decisiones. |
| `docs/ia/plan-diario.md` | `plano.js`: plan diario, reunión, cruces, cuadrillas, publicar/cerrar el plan, Sectorización, no programado. |
| `docs/ia/ppc-campo.md` | Campo, PPC semanal y diario, causas, «No va», congelado, plan cerrado, Indicadores. |
| `docs/ia/matriz.md` | Matriz de ambientes: catálogo de actividades, tipos de ambiente, estado por ambiente, fotos semanales. |
| `docs/ia/restricciones.md` | Pantalla de Restricciones. |
| `docs/ia/cliente-excel.md` | Versión cliente y exportes a Excel con el formato de la empresa. |
| `docs/ia/seguridad.md` | Reglas de `live`, `fotos`, `dplan` (auditoría 02e575c). |
| `docs/ia/seg05-paso2.md` | Lectura por partida del SC (SEG-05): qué colecciones pide filtradas y el borrador de reglas del paso 2. |
| `docs/ia/tareo.md` | Módulo Tareo (personal obrero): selector de módulo, roles `tcap`/`tasis`/`tcos`, máster, partidas de control, jornada. |
| `docs/ia/pull.md` | Sesión pull: tablero de pósits, hitos de ingreso/entrega, sincronización laptop/tablet, aplicar al lookahead. |
| `docs/ia/productividad.md` | Pestaña Productividad: partidas críticas de los SC (`pcrit`, `pav`), ritmo y proyección; plan del IP de casa. |
| `docs/ia/planos.md` | Módulo Planos (biblioteca de planos): selector de 3 módulos, `plb`, Firebase Storage (mosaicos), carga masiva, visor, medir y vínculos entre láminas. |
| `docs/ia/casco.md` | Módulo Casco: prefijo `cs_`, reglas generadas, tareas del servidor en ambos espacios, vista Tren, generador, entregas a Arquitectura y asistente de sectorización. |
| `docs/ia/avance.md` | Módulo Avance: planilla única por partida (filas por piso › sector › ambiente con unidad y metrado, etapas por fila, registro diario en cantidad o %), importación con equivalencias; colecciones `avp`, `avm`, `ava`. |
| `docs/ia/avisos.md` | Avisos de detenciones al celular y la computadora (push): `avisos.js`, `sw.js`, `avisoDetenido`. |
| `docs/ia/pendientes.md` | Pendientes conocidos de las auditorías: revísalo antes de una auditoría nueva. |
| `docs/ia/auditoria-externa.md` | Preparar un encargo para otra IA (Argon/Gemini 4, ChatGPT): paquete `scripts/paquete-auditoria.mjs`, pedido para pegar, revisión por video, vínculos de planos; Codex dentro de Claude Code (sección 5). |

**Fuente única del proyecto (decidido con el dueño, 10-11-2026):** `CLAUDE.md` y `docs/ia/` son el único lugar donde vive el contexto de LPS 911; no se usa la memoria de la cuenta de Claude. Si algo de afuera (memoria, chat, informe) contradice al repo, **manda el repo** salvo que el dueño diga lo contrario.
- Cada cambio o decisión se anota en **el archivo del tema** (no en este, salvo que sea algo general) **en el mismo commit** que lo implementa.
- Una decisión tomada solo conversando, sin código, también se anota (en su tema, o en `pendientes.md` si queda por hacer), en un commit de solo documentación. El dueño no actualiza archivos de contexto a mano.

## Patrones generales del código (`web/js/`)

- **Datos:**
  - Todo acceso pasa por `fcol('coleccion')`; no uses `db.collection` directo. En Casco antepone `cs_` (salvo las compartidas `DSHARED`); `fcolLp` lee Last Planner desde Casco. También servirá para separar obras/empresas.
  - Hora: usa `NOW()`, `todayIso()` y `ldt(t)`, nunca `Date.now()` ni `new Date()`. `NOW()` corrige el reloj del equipo con la hora del servidor (`SKEW`).
- **Escritura del lookahead:**
  - `apply([op(col,id,despues)], 'mensaje')` registra para deshacer y llama a `put()`, que guarda **solo los campos que cambian** (`fsDiff`).
  - Para eliminar usa `arc(col,id)` (archiva), nunca `op(col,id,null)` salvo en modo propuesta.
- **Registro diario:**
  - `writeDaily(fecha, pisoId, {recs:{...}})` con `baseRec(...)`.
  - `liveWrite(...)` para los reportes en vivo.
  - Lectura con `recOf(fecha, actId)`; ojo, incluye propuestas del capataz (`_prop`).
- **Estado:**
  - `S.<col>`: Maps con los datos activos.
  - `ARCH.<col>`: lo archivado.
  - `U`: estado de la interfaz; se guarda con `saveUI()`, que tiene una **lista explícita de claves**, así que agrega allí las nuevas.
  - `P()`: configuración del proyecto, con valores por defecto.
- **Dibujo:** `render()` → `views[U.tab](main)`. Usa `requestRender()` en vez de `render()` directo. `requestRender` espera (`uiBusy`) mientras hay una lista desplegable abierta o se arrastra sobre un plano (`.pv`): redibujar ahí cerraba la lista o borraba el rectángulo en curso cuando llegaban cambios de otros usuarios. Si una vista lanza un error, `render()` muestra "No se pudo mostrar…" con botón de recarga (no queda en blanco, pero el error sigue siendo un error: revísalo). Vistas con plano (Liberaciones › Plano) se arman **una vez** y luego solo actualizan sus partes; redibujarlas enteras descuadra el visor. El **Lookahead** no se destruye al cambiar de pestaña: `leaveView()`/`enterView()` apartan su `<main>` (id `mainLook`, clase `.lkeep` con `content-visibility:hidden`) y lo reponen al volver; a `.lkeep` no le pongas nada heredable (`visibility`, `pointer-events`, `color`…), porque obligaría a recalcular el estilo de miles de filas (se midió: de ~30 ms a ~1,5 s). El HTML se arma con template strings y `esc()` para todo texto del usuario.
- **Escrituras en cola:** `put` encadena las escrituras por documento; mientras una espera a la anterior, `QK` la marca y `keepQueued` evita que la foto que llega de la base pise la versión local (eso hacía parpadear las barras al mover).
- **Filtro de subcontratistas:** `U.sc` guarda uno o varios ids separados por coma; usa `scOk(sc)`/`scSel()`, nunca `U.sc===x.sc`. Ctrl+clic en la leyenda suma o quita.
- **Calendario:** `isWork(d)`, `nwReason(d)` (domingo, feriado, sábado no laborable), `wshift` y `wdist` (días hábiles).
- **Dónde va el código nuevo:** en el archivo de `js/` de su tema. Una funcionalidad grande nueva va en un archivo nuevo de `js/` (con `"use strict";` y su comentario de encabezado), agregado en `index.html` **antes de `js/hoy.js`**; `check.mjs` avisa si olvidas cargarlo.
- **Orden de carga:** el código suelto (fuera de funciones) de un archivo solo puede usar lo definido en archivos anteriores; dentro de funciones se puede usar todo. Por eso el arranque (`inicio.js`) va al final. Los nombres son globales y únicos entre todos los archivos.
- **CSS** (`css/app.css`):
  - **Sistema de componentes** (al final del archivo): variables `--r-ctl` (8 px, botones y campos), `--r-card`, `--r-dlg`, `--r-sheet`, `--h-ctl`, `--sh-1`/`--sh-2`, `--backdrop`, `--ease`/`--t-fast`/`--t`/`--t-slow`, `--ring`. Para algo nuevo usa las clases que ya existen (`.ib`, `.ib.pri`, `.seg`, `.tin`, `.chip`, `.kx`, `.card`, `.tile`, `.callout`, `.pop`, `.lqm`+`.lqc`, `.ksheet`+`.ksc`) y estas variables; no inventes otra medida ni otra sombra.
  - **Transiciones:** ventanas, hojas, menús y avisos entran con `lps-fade`/`lps-pop`/`lps-up`/`lps-rise`; al cambiar de pestaña, `viewIn(main)` agrega `.vin` (solo opacidad, para no mover lo fijo). No animes contenido que se redibuja con cada dato que llega (se vería parpadear). Con "reducir movimiento" en el equipo, todo se apaga.
  - **Revisa que un nombre de clase nuevo no exista ya**: `.ppc`, `.wrap`, `.mleg` y `.dsv` ya chocaron antes.
  - Cada color nuevo necesita su versión en modo oscuro (`@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) …}` y `:root[data-theme="dark"]`).
- **Confirmaciones y motivos:** nunca `confirm()`/`prompt()`/`alert()` del navegador (`check.mjs` lo rechaza): usa `await uiAsk({title, text|html, list, note, ok, cancel, tone:'info'|'warn'|'danger'|'ok', input:{label, required}})` (base.js) → `true/false` o el texto. En las pruebas pasa por `confirm`/`prompt` (`window.__uiAskNative` del Firebase falso), así que `page.on('dialog')` sigue sirviendo; la ventana real se prueba en `uiask.spec.js` con `window.__uiAskReal=true`. `apply(ops, label, after)`: `after` corre cuando el cambio se aplica de verdad (también si el admin confirma un día cerrado después).
- **Piso:** el selector principal `U.piso` filtra todas las pestañas; no agregues un selector de piso propio que compita con él.
- **Celular:** el diseño cambia a `max-width:760px` (barra inferior `#bnav`). Los botones táctiles deben medir ≥ 40 px.

## Cómo probar

- **Sintaxis:** `node scripts/check.mjs`. En Claude Code corre solo: un gancho (`.claude/settings.json` → `scripts/hook-check.mjs`) lo lanza después de cada edición de `web/`, de `firebase/firestore.rules` o de `ci.yml` y, si falla, le devuelve los errores a la IA al instante; si pasa, no dice nada. Igual córrelo a mano antes del commit.
- **Interfaz (Playwright):** `cd tests/e2e && npm install && npx playwright install chromium && npx playwright test`. El ciclo con 16 usuarios a la vez va aparte: `CICLO=1 npx playwright test auditoria-ciclo` (en GitHub es un paso propio). Abre la app en Chromium con un Firebase falso en memoria (`fake-firebase.js`: obra de prueba con pisos, actividades, restricciones, liberaciones y un usuario por rol) y recorre todas las pestañas con cada rol, en PC, celular y modo oscuro, más los flujos principales. `window.__dbGet(col,id)` y `window.__dbAll(col)` leen la base falsa desde la prueba. Los Excel se prueban sirviendo `xlsx-js-style` local (ver `cliente.spec.js`). Agrega una prueba cuando hagas una pestaña o flujo nuevo. Corre en GitHub antes de publicar.
- **Tareas del servidor:** `cd functions && npm install && npm test`.
- **Reglas:** se prueban en GitHub. En local:

  ```
  firebase emulators:exec --only firestore --project demo-lps "cd tests/rules && npm test"
  ```

  Requiere Java.
- **De punta a punta:** sube a `main` y revisa la copia de prueba. Para probar con datos reales: en la obra, Equipo › Descargar respaldo de datos; en la copia de prueba, Equipo › Cargar datos desde archivo.

## Flujo de trabajo con GitHub

- **La copia de prueba se publica sin esperar las pruebas de la interfaz** (decidido con el dueño, 06-12-2026; antes tardaba ~10 min y cualquier prueba inestable la frenaba). Rama nueva → *pull request* a `main` con etiqueta `auto-unir` → apenas pasa «Revisar» (sintaxis, servidor, reglas; ~1 min) GitHub une (squash) y lanza en `main` instalar + publicar (~5 min en total). **La etiqueta va puesta al crear el PR**, antes de que termine «Revisar».
- Las pruebas de la interfaz (3 partes y, si el cambio toca el ciclo diario, la de 16 usuarios: `plano.js`, `base`/`propuestas`/`campo`/`en-obra-tablero`/`auditoria`/`lookahead`/`plan-restricciones.js`, `functions/`, `firebase/`, `.github/` o sus pruebas) **siguen corriendo en la corrida del PR** después de unir. Si pasan, queda el check «Marcar código probado». Si fallan con el cambio ya unido, el trabajo `aviso` abre un issue con etiqueta **`pruebas-rojas`**: quien hizo el cambio lo corrige en un PR nuevo y cierra el issue. Al empezar a trabajar y antes de cualquier pase a la obra: `gh api 'repos/Frandiopacheco/LPS911/issues?labels=pruebas-rojas&state=open'`.
- **Candado de la obra:** a `produccion` solo pasa un commit de `main` con las pruebas en verde: `scripts/probado.sh <sha de main>` (mira «Marcar código probado» en el commit o en su PR). Lo comprueba solo el check **«Candado»** en cada *pull request* hacia `produccion` (`.github/workflows/candado.yml` → `scripts/candado.sh <n.º del PR>`, que también se puede correr en local): por cada commit toma el `(#N)` del **final** del título, exige que el PR N esté unido a `main` y que `probado.sh` dé OK; falla también con commits de unión (merge), con más de 100 commits y si el PR trae archivos de Casco (regla 6).
  - **El título del commit copiado debe terminar en `(#N)`**: haz el cherry-pick del commit que quedó en `main` (el del squash), no del de la rama del PR.
  - `candado.yml` es un flujo `pull_request` normal y **tiene que existir también en `produccion`** (es lo único del Candado que vive allá; si cambia en `main`, se lleva por cherry-pick). Los guiones se toman siempre **de `main`**, no se copian. Se probó `pull_request_target` (tomaría también el flujo de `main`), pero GitHub lo restringe en repositorios públicos. Cambios a `candado.yml`, `candado.sh` o `probado.sh`: PR **sin** `auto-unir`, con visto bueno del dueño.
  - **Excepción** (pase en bloque, urgencia, revert, commit sin `(#N)`): **solo el dueño**, poniendo él mismo en GitHub la etiqueta **`excepcion-obra`** en el PR después de ver el Candado en rojo. Con ella pasa y deja anotado lo que no se verificó; vale solo para la punta que el dueño vio en rojo: si se suben commits nuevos (o el PR nace con la etiqueta), se quita sola. No cubre Casco. **La IA nunca pone esa etiqueta ni toca la protección de la rama**: explica por qué está en rojo y espera.
  - Rojo por «las pruebas siguen corriendo» o por un error de consulta: nada lo reevalúa solo; cuando terminen, relanza el trabajo «Candado». No uses «Update branch» en un PR a `produccion` (mete un commit de unión y el Candado lo rechaza).
  - Límite: comprueba que el cambio N se probó en `main`, no que el commit copiado sea idéntico (un conflicto resuelto a mano no se ve).
  - **La rama `produccion` está protegida** (06-12-2026): GitHub no deja unir sin «Revisar» y «Candado» en verde, ni siquiera al dueño, y no acepta push directo. Detalle en `docs/ia/pendientes.md` «Candado automático en la obra».
- **Cambios delicados** (reglas, `functions/`, ciclo diario/PPC): PR **sin** etiqueta; se une a mano cuando todas las pruebas estén en verde.
- En `main` las pruebas de la interfaz no se repiten si el código es idéntico al del PR (`unir` pasa el árbol de archivos al flujo de `main`, entrada `arbol`; para un push directo, la constancia `e2e-ok-<árbol>`). Si `main` cambió entre medio (otra conversación unió algo), corren también en `main`, sin frenar la publicación.
- En un PR, un push nuevo **corta** la corrida anterior (`cancel-in-progress` solo en PR). No subas nada a un PR con `auto-unir` en marcha: un pedido nuevo va en otro PR.
- En `main`, cuando «Unir solo» acaba de unir un PR, **no se repite «Revisar»** (ya pasó en el PR con el mismo árbol de archivos; `previo.rev`) y, si desde la última corrida buena de `main` no cambió `firebase/`, `functions/`, `firebase.json`, `.firebaserc` ni `.github/`, **no se reinstala Firebase** («Instalar» pasa en segundos). Se compara con la última corrida que terminó bien, no con el commit anterior: si una corrida intermedia falló o se cortó en la cola, sus reglas se instalan en la siguiente. Una corrida manual (sin `arbol`) siempre revisa y reinstala. En `produccion` siempre corre «Revisar» y siempre se instala.
- «Instalar en Firebase» y «Publicar» reintentan solos (hasta 3 veces, a los 30 y 60 s) cuando Google responde con un error pasajero (HTTP 409/429/5xx, «currently unavailable», cortes de conexión); cualquier otro error corta al primer intento. El 409 «Release …/cloud.firestore already exists» con las reglas «already up to date» no es pasajero (se repite): ahí las reglas ya están instaladas y se sigue solo con las tareas del servidor. Antes, un 503 o un 409 de Google dejaba la copia de prueba sin publicar sin que nadie lo notara (10 y 11-11-2026). Si aun así falla en `main`, no hace falta relanzar: el siguiente cambio (o una corrida manual del flujo en `main`, sin `arbol`) instala lo pendiente; no relances una corrida vieja de `main` si ya hay una más nueva en verde (reinstalaría lo viejo). En `produccion`, relanzar el trabajo fallido.
- Solo con aprobación explícita del dueño: *pull request* `main → produccion` y unir con *merge* (no squash). En `produccion` no corren las pruebas de la interfaz: antes del pase hay que comprobar que pasaron en `main` (lo exige el check «Candado»); corre «Revisar» → instalar → publicar (~5 min).
- Las máquinas de GitHub van fijas en `ubuntu-24.04` (`ci.yml`): el 17-11-2026 `ubuntu-latest` pasó a 26.04, Playwright 1.56 no instala Chromium ahí y fallaban todas las pruebas de la interfaz en segundos («does not support chromium on ubuntu26.04»). Subir de Ubuntu solo junto con una versión de Playwright que lo soporte.
- Si `gh pr create` falla por GraphQL, usa la API REST: `gh api repos/Frandiopacheco/LPS911/pulls` (POST) y `.../pulls/N/merge` (PUT).

## Casco en prueba: correcciones a producción una por una (desde el 26-10-2026, decidido con el dueño; reconfirmado el 28-10-2026)

`main` tiene el módulo Casco (#466 y lo que siguió: metrados, niveles, vigas…) y las láminas desde el módulo Planos (#467), que **todavía no van a la obra**. El dueño sigue trabajando en Casco y lo prueba en la copia de prueba; mientras tanto prueba otras cosas (Last Planner, Tareo, Planos) y pasa **solo esas** a producción cuando las aprueba. Mientras el dueño no apruebe Casco:
- **No se hace el pase completo `main → produccion`** (arrastraría Casco).
- Una corrección de Last Planner, Tareo o Planos sigue el flujo normal hacia `main` (PR con `auto-unir`) y el dueño la **prueba en la copia de prueba**.
- Cuando el dueño la apruebe para la obra: primero `scripts/probado.sh <commit de main>` (las pruebas de la interfaz ya no frenan la copia de prueba: hay que ver que pasaron); luego rama nueva **desde `produccion`** (`git fetch origin produccion && git checkout -b fix-… origin/produccion`), `git cherry-pick` del commit que se unió a `main` (resolver conflictos sin traer nada de Casco), PR **a `produccion`** y unir con *merge* cuando pase «Revisar». Nunca se escribe directo en `produccion`.
- Si la corrección toca reglas: en `produccion` no existe la sección CASCO ni `scripts/reglas-casco.mjs`; no los agregues allí.
- **Avance ya está en producción** (26-11-2026, PR #580: rama hecha desde `produccion` con el módulo Avance y «Módulos por rol», sin nada de Casco; allí nace apagado). Sus correcciones siguen este mismo camino; detalle y diferencias con `main` en `docs/ia/pendientes.md` «Avance ya está en la obra».
- Cuando el dueño apruebe Casco, se borra esta sección y vuelve el pase normal.

## Obra en curso y proyecto nuevo (decidido con el dueño, 11-11-2026)

Mucho de lo que se hace ahora (Casco, Planos con DXF y Alistar, ambientes desde el plano) piensa en un **proyecto nuevo que empieza de cero**, pero hay una **obra en curso** usando Last Planner en `produccion`. Lo nuevo no debe afectar su uso:
- **Aditivo y opcional:** una función nueva no cambia lo que ya existe hasta que alguien la usa (p. ej. zonas generales: nada cambia hasta marcar un piso; «Traer ambientes del plano»: solo aparece con una planta DXF alistada). Datos nuevos = campos nuevos opcionales; nunca reinterpretar los existentes ni borrar.
- **Sin migraciones a escondidas:** lo ya cargado (láminas, planos, ambientes, PPC) queda como está; si algo nuevo necesita rehacerse, lo hace el usuario a propósito (p. ej. «Cargar de nuevo» un DXF).
- **Reglas:** si un campo nuevo lo exigen o lo restringen las reglas, revisar que la obra en curso siga escribiendo igual.
- **Dependencias:** lo que podría pasar a la obra no debe depender de archivos de Casco (`casco*.js`), porque Casco no va a producción. Ej.: la geometría DXF de una lámina (`plDxfLam`) estaba en `casco-dxf.js` como `csDxf` y se movió a `planos-dxf.js` (17-11-2026) para que `sz-plano.js` no dependa de Casco.
- **Qué de lo hecho sirve hoy a la obra** (para pasar con su aprobación, por cherry-pick): ver `docs/ia/pendientes.md` «Candidatos a producción».

## Trabajar desde Claude Code (nube, escritorio o celular)

El proyecto se trabaja también desde Claude Code (claude.ai/code, app de Claude › Code, app de escritorio). Este archivo y `docs/ia/` se leen solos al entrar; no hace falta el historial del chat.
- **Entorno de nube:** el script de instalación del entorno es `scripts/entorno-nube.sh` (Java + Firebase CLI con el emulador de Firestore + Chromium de Playwright, misma versión que `tests/e2e`). En la configuración del entorno, en «Setup script», va `curl -fsSL https://raw.githubusercontent.com/Frandiopacheco/LPS911/main/scripts/entorno-nube.sh | bash`. Si al subir de versión Playwright cambias `tests/e2e/package.json`, cambia también `PW_VER` en el script.
- Con el entorno listo, en la sesión: `cd tests/e2e && npm install` y `cd tests/rules && npm install`; las reglas se pueden probar en local con el comando de «Cómo probar».
- Si el entorno no tiene alguna herramienta (el script avisa con ⚠), sigue igual: la batería completa corre en GitHub en el PR.
- Flujo de GitHub, «Modo rápido» y la regla 6 (Casco no va a producción) valen igual en cualquier superficie.
- **Codex (ChatGPT) como segunda revisión:** con el entorno de nube «LPS911» (no el «Default») Claude puede pedirle a Codex revisar un cambio usando el plan de ChatGPT del dueño; hay que iniciar sesión con un código una vez por conversación. Detalle en `docs/ia/auditoria-externa.md` sección 5.

## Modelo, esfuerzo y subagentes (decidido con el dueño, 11-11-2026; asesor solo al final desde el 06-12-2026, con Opus 5.6 alto desde el 22-12-2026)

El dueño trabaja con un modelo principal fijo (Opus 5.6 desde el 22-12-2026; antes Fable 5.2), que decide el enfoque y ejecuta directo; cada pedido se clasifica al empezar (básica / delicada) y solo en las delicadas (reglas, `functions/`, ciclo diario/PPC, pases a producción) el subagente `asesor` (Opus 5.6, esfuerzo alto) revisa el cambio terminado, al final. Ya no se consulta al asesor antes de empezar (decidido con el dueño, 06-12-2026: era el mismo modelo releyendo el repo y alargaba cada tarea). Las búsquedas y verificaciones van al `buscador` (es el «subagente de modelo económico» de las auditorías). Las instrucciones son genéricas y están en `.claude/modelos.md` (subagentes en `.claude/agents/`):

@.claude/modelos.md

## Algoritmo primero (decidido con el dueño, 18-12-2026)

Antes de programar una lógica nueva o un cambio de lógica, **sobre todo lo que tiene sentido físico en la obra** (trenes, secuencias, fechas, metrados, precedencias), presenta el algoritmo como **diagrama de flujo** (pasos numerados y decisiones sí/no, legible en la tablet) y revísalo con el dueño; implementa cuando lo apruebe. Se omite solo si el dueño dice que no quiere revisarlo o si explicas que la tarea es muy básica (texto, estilo, un error puntual) y él no se opone. Detalle y origen en `docs/ia/00-contexto.md` «Forma de trabajo con la IA».

## Modo rápido (por defecto, decidido con el dueño, oct 2026)

El dueño prioriza ver los cambios pronto en la copia de prueba. Salvo que pida lo contrario o el cambio sea delicado:

- **No correr la batería completa en local.** Solo `node scripts/check.mjs` y los archivos de prueba del tema tocado (`npx playwright test <archivo>.spec.js`). La batería completa la corre GitHub en el PR (en 3 partes a la vez, ~3 min).
- **Pruebas nuevas solo para lógica delicada:** PPC, transacciones, permisos/reglas, cierre/publicación del plan, datos que se puedan perder. Ajustes de texto, estilo o diseño van sin prueba nueva. No hace falta demostrar que la prueba falla con el código anterior salvo en correcciones de auditoría.
- **Juntar** los cambios pedidos en la misma conversación en **una rama y un PR**.
- **No esperar a GitHub (unir solo):** crear el PR a `main` y ponerle en seguida la etiqueta **`auto-unir`** (`gh api repos/Frandiopacheco/LPS911/issues/N/labels -X POST -f 'labels[]=auto-unir'`) y **responder al dueño en ese momento**: al pasar «Revisar» GitHub lo une y publica la copia de prueba (~5 min en total), sin esperar las pruebas de la interfaz. Después, revisar que esas pruebas pasaron (`scripts/esperar-ci.sh <sha del PR>` o el issue `pruebas-rojas`); si una falló y es ajena al cambio, relanzarla (`gh api -X POST repos/Frandiopacheco/LPS911/actions/runs/<id>/rerun-failed-jobs`). Sin etiqueta: unir a mano.
- **A producción**, cuando el dueño lo apruebe: PR `main → produccion` y unir en cuanto pase «Revisar» (~4–5 min en total); allí no corren las pruebas de la interfaz, así que antes se comprueba con `scripts/probado.sh <sha>` que pasaron en `main`.
- **Conversaciones cortas:** una conversación por tema; todo lo necesario está en este archivo y en `docs/ia/` (lee solo el tema que tocas).
- **Flujo completo** (batería entera en local, prueba que falla antes) solo para cambios grandes en reglas, servidor (`functions/`) o el ciclo diario/PPC.

## Auditorías externas (ChatGPT u otra IA)

El dueño encarga auditorías por tema a otra IA y trae el informe (cómo se prepara el encargo: `docs/ia/auditoria-externa.md`). Así se trabaja con ellos:

1. **Una conversación nueva por informe.** Todo lo necesario está en este archivo y en `docs/ia/`; no hace falta el historial.
2. **Comprobar la versión:** el informe dice qué commit auditó. Si no es el de `main`, revisa con `git diff <commit> main -- <archivos citados>` si las líneas siguen valiendo.
3. **No repetir lo ya probado:** lo que el informe marca como **reproducido en Chromium** (con su evidencia) se da por confirmado y pasa directo a corregir. Lo que es solo lectura de código se contrasta leyendo **solo las líneas citadas** (si son muchas, con el subagente `buscador`). Lo de gravedad baja lleva un veredicto de una línea.
4. **Opinión antes de tocar nada:** tabla corta por n.º (confirmado / en parte / no, y si cambia la gravedad), puntos que repiten pendientes ya conocidos y decisiones que necesita el dueño. **Solo se implementa lo que él aprueba.**
5. **Una sola rama y un solo *pull request* por informe** (salvo que algo sea riesgoso y convenga separarlo). Cada punto de lógica delicada lleva su prueba de regresión. En local solo corren los archivos de prueba tocados; la batería completa la corre GitHub en el PR (ver «Modo rápido»).
6. Al terminar: actualizar el archivo del tema en `docs/ia/` (patrones nuevos) y `docs/ia/pendientes.md` y entregar un resumen corto. `produccion` nunca se toca sin aprobación.
