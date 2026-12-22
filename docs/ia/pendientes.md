# Pendientes conocidos de las auditorías

Parte de la guía para IA (ver `CLAUDE.md`). Léela solo si tu tarea toca este tema.

## Pendientes conocidos (ver auditorías)

- Informe Lookahead/propuestas: **10** (que las reglas exijan ser responsable del piso para decidir una propuesta) quedó para después; hoy lo controla la interfaz (`canDecide`).
- Informe «propuestas tardías»: la hora de envío (`sentAt`) la pone el equipo del SC con `NOW()` (corregido con la hora del servidor); las reglas no la validan. La **revisión formal de la base congelada** (reemplazar un compromiso ya congelado por uno acordado después, con motivo y versión anterior) quedó para después; hoy: descongelar → recuperar.

- Auditoría 02e575c: las reglas de `fotos` exigen el autor, pero aún no comprueban que la foto pertenezca a un registro (daily, live, restricción, liberación, no programado) que esa persona pueda escribir. La **revisión formal** de un compromiso ya cerrado (versión, motivo y autor más allá de reabrir) sigue pendiente, igual que la de la semana congelada. El piso de un reporte en vivo solo se comprueba si el sector de la actividad tiene `pisoId`.

- Auditoría del ciclo diario (oct 2026), quedó para después: las reglas aún no exigen ser responsable del piso para escribir `acts` (las actividades no guardan su piso; es el pendiente 10); al detener una actividad en En obra no se ofrece crear la restricción (N09 de ChatGPT); bajas: la marca ↷ más reciente se usa sin límite de antigüedad (`rplFor`), un día reabierto (`reo`) no se vuelve a cerrar solo y el redibujo en cascada con muchos reportes en vivo (medir antes). Con varios usuarios, una ventanita abierta (Revisar) a veces se cierra cuando llegan datos de otros (lo anota `auditoria-ciclo`).
- Planos (11-11-2026): en una captura del dueño (iPhone, ETO de subcontratistas) el contador decía «0 planos» con 7 láminas de A&M a la vista. No se pudo reproducir en el entorno de pruebas; si vuelve a pasar, anotar cómo se llegó (pestaña, filtros, si venía de Contenido). Quedan para después en el celular: «girar vista» para quien tiene bloqueada la rotación y bajar la memoria del visor en Android de gama media (hoy hasta `PL_CAP` 56 mosaicos ≈ 220 MB, igual que en PC; medir en un equipo real antes de tocarlo).
- Tanda B: avisos al celular (FCM), Lookahead que dibuje solo las filas visibles.
- Tanda C: proyecto nuevo guiado, ayuda táctil, fotos a Cloud Storage, App Check.
- Liberaciones: zonas como polígono (hoy rectángulo).
- Auditoría Matriz 08/10: los clientes con la versión anterior en caché no pueden guardar cambios del SC en la matriz hasta recargar (las reglas ahora exigen `l`). Los cambios de SC anteriores a esta versión no tienen `m.ok`: su «Terminado» queda «✓?» en el Lookahead hasta que un ingeniero lo confirme. Restablecer una foto (`mxFotoRestore`) sigue reemplazando lo marcado después (es la intención; solo el administrador).

## Módulo de casco: ya existe (ver `casco.md`)

- Se planteó para una próxima obra (esta ya está en acabados); desde el 26-10-2026 se desarrolla en `main` como módulo **Casco** con datos de ejemplo y **no va a producción** hasta que el dueño lo apruebe (regla 6 de `CLAUDE.md`). La vista principal es el tren (partidas en filas, sector en la celda).

## Candidatos a producción (11-11-2026; solo con aprobación del dueño, uno por uno, por cherry-pick: `CLAUDE.md` «Casco en prueba»)

- **Publicación que reintenta y no se corta por el 409 de las reglas** (`.github/workflows/ci.yml`, #522 y parte de #523): sin riesgo para la app.
- **Zonas generales, solo la parte de Last Planner** (`base.js` `isZG`/`niveles`/`pisoOptsZG`, menú del piso en `lookahead.js`, selectores): va en #523 junto con su parte de Casco y de Planos; hay que separarla. Útil ya para FA · Fachadas y EX · Exteriores de la obra.
- **Módulo Planos completo, sin Casco (aprobado por el dueño, 11-11-2026):** PR [#539](https://github.com/Frandiopacheco/LPS911/pull/539) a `produccion`: `planos*.js` de `main` (DXF, Alistar, PDF + DXF, calce por el dibujo, Medir, celular) y el capataz en Planos. En `produccion`, `base.js` define `CS=()=>false`, `fcolLp` e `isZG` (aquí son de Casco y de las zonas generales): **al pasar Casco o las zonas generales, quitarlas allí** (chocan con las de `main`). Los cambios de Planos que se hagan después en `main` pasan igual, por cherry-pick, mientras no dependan de Casco.
- **Capas del Plan diario desde Planos** (`js/pd-capas.js`, 13-11-2026): pensado para la obra y sin Casco, pero el `plano.js` de `produccion` no tiene nada de `plb`: los enganches (`pdcBar`, `pdcNote`, `pdcLayer`, exportar `alignDialog`, filtro de especialidades) se adaptan a mano; el archivo nuevo y el `pd` de `planos.js` pasan tal cual. Al pasar, las especialidades cargadas a mano dejan de verse: antes hay que alinear en la obra las capas que se usan en la reunión.
- **Reunión › Mapa mental (`plan-diario.md`): YA EN PRODUCCIÓN (22-12-2026, aprobado por el dueño, PR #712 con el #711 por cherry-pick, sin Casco).** Allí la barra conserva «◫ Dividir» (no «◫ Planos»). Los ajustes de la revisión del asesor (el resaltado se limpia al salir o cambiar de día; toques en la columna de textos) pasaron también (PR #714 con el #713). Quedan dos detalles menores en ambas ramas: el clic derecho no pasa por `mmTap` (en un hueco de la columna puede abrir la zona de atrás) y `M.mmPin` no se limpia si el día cambia por fuera de los botones de la reunión. **Falta:** un ambiente resaltado con más de ~27 actividades no se pliega y se corta por arriba; Cumplimiento y PDF (segunda etapa).
- **Lookahead, etapas 1 a 3 (`lookahead.md`): YA EN PRODUCCIÓN (22-12-2026, aprobado por el dueño, PR #721 con #716, #717, #718, #720 y #722 por cherry-pick, sin Casco).** Allí no se llevó `tests/e2e/casco.spec.js`. Quedan menores: filas elegidas dentro de un ambiente plegado siguen elegidas; los números por día miden 26 px de alto en tablet.
- **Prueba `propuestas-vivo.spec.js` «dos ingenieros pulsan Aceptar todo a la vez» falla a ratos** (en `main` y en la obra, desde antes de las etapas del Lookahead): el programa queda bien, pero `lhphist` sale con 0 decisiones en vez de 6. Falta ver si es de la prueba o si de verdad se pierde el historial en ese caso.
- **Observaciones de la Matriz (punch list, 19-11-2026; `matriz.md` «Observaciones»): YA EN PRODUCCIÓN (19-11-2026, aprobado por el dueño, PR #559 con #555–#558 por cherry-pick, sin Casco).** Pensadas para la obra en curso (decisión del dueño). Sin Casco: `matriz-obs.js` nuevo + enganches en `matriz.js`, `matriz-look.js`, `matriz-plano.js`, `lookahead.js` (insignia), `plano.js` (`ambMap` `o.pins`), `interfaz.js`, `base.js`, `auditoria.js`, CSS, reglas `mobs` (sin la sección CASCO en `produccion`) y `storage.rules`. Pasan cuando el dueño las apruebe en la copia de prueba.
- **No van todavía:** «Traer ambientes del plano» (ya no depende de Casco desde el 17-11-2026: `plDxfLam` en `planos-dxf.js`; falta la aprobación del dueño), las láminas del plan diario desde Planos (#467) y todo Casco.

## Punch list del Data Center en la Matriz (11-12-2026, conversado con el dueño; lo retoma él)

El dueño trajo el Excel «PUNCH LIST - DATA CENTER» (zona crítica: 127 ítems, 12 salas, columnas Item, Sala, Sistema, Descripción, Responsable, Fecha de cierre, Estado, Observación) y preguntó si el sistema está listo. Respuesta: en lo esencial sí (observaciones de la Matriz, `matriz.md` «Observaciones», ya en producción), pero falta, **para hacer cuando el dueño lo pida** (dijo «todavía no»):
- **Importar observaciones desde Excel** con cuadro de equivalencias (sala → ambiente, responsable → SC, sistema → tipo/actividad); hoy solo se cargan una por una.
- Campos opcionales en `mobs` (aditivos, la obra sigue igual): **fecha de compromiso**, estado **«En proceso»** (hoy solo `ab`/`lev`/`anu`) y **nota de bloqueo** (p. ej. «pendiente aprobar formato de rótulo»; hoy iría como restricción aparte). Revisar `mobShape` en las reglas y el `hasOnly` del SC.
- Responsable doble («ILLAPAY/GECODEM»): `mobs.sc` es uno solo; decidir con el dueño (partir en dos o un SC principal).
- Pasar a producción los **Tipos de observación** (`matriz-obt.js`, solo en `main`): el punch se repite por sala (pintado, limpieza fina, face plate, sello cortafuego, rotulado).
- Exporte PDF/Excel por SC (ya estaba en la fase 2 de `matriz.md`).
- En la obra (lo revisa el dueño): las 12 salas como ambientes de la Matriz, los SC dados de alta (GECODEM, ILLAPAY, CPP 911, FRAMSA, ATIS, KUNKEL, MWF, ICR) y actividades de instalaciones especiales en el catálogo (rotulado, cableado estructurado, CCTV, aterramiento, sello cortafuego).
- El Excel trae errores a limpiar antes de importar: «Arquietectura», «Sistema electrico» sin tilde, «CPP 912», 3 filas sin responsable, falta el ítem 11, nota del rótulo en el ítem 24 (sello cortafuego).

## Avance ya está en la obra; Casco no pasa hasta terminarlo (decidido con el dueño, 25/26-11-2026)

Tras ver el análisis de abajo, el dueño decidió **no** hacer el pase completo: «Casco todavía está en proceso de implementación, a diferencia de Avance; antes de que pase a producción me gustaría primero terminarlo por completo. Solo quisiera que pase Avance».
- **Hecho (26-11-2026, PR #580 a `produccion`, unido con *merge*):** módulo Avance completo + «Módulos por rol» (Equipo › Módulos con Avance y Planos, `meta/mods`, `modOn` en reglas). Rama hecha desde `produccion`; los seis `web/js/avance*.js` son los de `main` tal cual y lo demás se adaptó a mano. Batería completa en local sobre esa rama (788 de interfaz, 105 de reglas) y revisión del diff: nada de Casco. Se instaló y publicó bien.
- **En la obra Avance nace apagado:** solo los administradores lo ven y leen hasta que el dueño marque roles en Equipo › Módulos.
- **Diferencias de `produccion` respecto de `main` en esto (a propósito):** `MOD_ROWS` sin Casco; `modSub` sin la salida de Casco; `pisoOptsZG` en versión simple (la obra aún no tiene «zonas generales»); reglas sin sección CASCO. Al hacer algún día el pase completo, todo se resuelve a favor de `main`.
- **Correcciones futuras de Avance:** como siempre, a `main` primero y luego por *cherry-pick* a `produccion` con aprobación del dueño. Los `avance*.js` deberían entrar limpios; lo que toque `base.js`, `interfaz.js`, `config-equipo.js`, estilos o reglas hay que adaptarlo.
- **Sigue vigente la regla 6 de `CLAUDE.md`** (Casco no va a producción). El análisis de abajo queda como referencia para cuando Casco esté terminado.

## Pase completo `main → produccion` con Casco y Avance apagados (análisis del 25-11-2026; el dueño decidió no hacerlo por ahora)

Con «Módulos por rol» (`interfaz.md`) Casco y Avance pueden ir a la obra apagados, en vez de pasar corrección por corrección. Se comparó el contenido de `origin/produccion` (b32e36a) con `origin/main` (d9b9ccb): 87 archivos, ~9 300 líneas; mucho de `main` ya está en producción por cherry-pick. **Hasta que el dueño lo apruebe sigue vigente la regla 6 de `CLAUDE.md`.**
- **Conclusión:** razonablemente seguro. Sin `meta/mods`, Casco y Avance solo los ve el administrador; las tareas del servidor solo trabajan en Casco si existe `cs_meta/project` (en la obra no existe); no hay migraciones masivas ni campos nuevos obligatorios.
- **Lo que la obra sí notaría (no es opcional):**
  - Reunión del Plan diario: desaparece «◫ Dividir» (lista del plan junto al plano) y pasa a ser «◫ Planos» (visor del módulo Planos; #506). **El dueño debe aprobarlo o pedir que se conserve antes del pase.**
  - Planos (admin, editores, OT): al subir una revisión de un DXF alistado sus correcciones pasan solas; la historia de Alistar va a `plh`; la malla de ejes queda protegida (solo el administrador la cambia). La malla antigua (`ok.malla` + `ok.ej`) se convierte sola a `plb.malla` la primera vez que se toca el plano: si después se volviera atrás, el código viejo no la lee.
  - En toda la app: la pantalla no se redibuja mientras se mantiene apretado un botón, y un clic que empieza dentro de una ventana ya no la cierra al soltar afuera.
  - Sectorización: «Traer ambientes del plano» aparece resaltado en todo piso con lámina base; en la obra (bases subidas a mano) responde que la base no viene de Planos. Conviene ocultarlo ahí antes del pase.
  - La app pesa ~20 % más (Casco 368 KB, Avance 137 KB): se baja una vez por equipo.
- **Reglas:** fuera de CASCO solo se cierra la malla protegida y `meta/mods`; se abre `mobs` sin actividad (con tipo y SC) y `dataCol` suma colecciones de Casco. La sección CASCO solo toca rutas `cs_`. Un editor podría crear `cs_meta/project` sin la app (encendería las tareas de Casco): revisar.
- **Servidor:** las 4 tareas periódicas leen 1 documento más por pasada (~290 lecturas/día); sin Casco, corren igual que hoy.
- **Antes del pase:** (1) decisión sobre «◫ Dividir»; (2) probar en la copia de prueba con un respaldo real de la obra: Alistar/malla, revisión de un DXF, Capas del Plan diario, recorrido por rol con «Ver como», ciclo diario completo (cierre de las 21:00 y congelado) y carga en un celular de capataz; (3) la unión tendrá muchos choques (~100 bloques en 26 archivos): resolver todo a favor de `main` y comprobar que el resultado sea idéntico a `main`; (4) actualizar la regla 6 y «Casco en prueba» de `CLAUDE.md` en el mismo pase; (5) no pulsar «Crear Casco…» en la obra hasta decidirlo.
- **No verificado:** tiempos de carga reales, la parte de Realtime Database (la copia de prueba no la tiene) y cuántos planos de la obra tienen malla antigua.

## Ambientes desde el plano alistado (aprobado con el dueño, 11-11-2026; primera parte hecha: `plan-diario.md` «Ambientes desde el plano»)

**Hecho:** traer los ambientes en Sectorización (nuevos, por ubicación, por nombre) y «Agrupar en este sector». **Falta:** avisar los cambios cuando llega una revisión nueva del plano (vínculo `pl` por posición calibrada con `plb.ok.fit`), usar los m² de cada ambiente en los metrados del lookahead, sugerir el tipo de ambiente por el nombre.


Hoy los ambientes se escriben en el lookahead y luego se dibujan en Sectorización; lo correcto es al revés: **nacen del plano**. Proceso del dueño: niveles → cargar planos → frentes → sectorización → tren → lookahead → metrados → histograma de personal → balanceo de cuadrillas.
- **Dónde:** en **Sectorización**, por piso: «Traer ambientes del plano» (planta ARQ alistada; sus ambientes ya salen de `dxfRolesFix` + `plb.fix` con nombre y polígono). Tabla en tres grupos: nuevos (se crean en `ambientes` con su forma en `geo`), coinciden (se vinculan y toman la forma del plano, sin dibujar), solo en el lookahead (se quedan; nunca se borran solos). Los nombres se corrigen en la tabla y después en el lookahead sin perder el vínculo.
- **Sectores de las dos maneras, sincronizadas** (decisión del dueño): dibujar el sector sobre el plano (los ambientes cuyo centro cae adentro pasan a ese sector) o elegir el sector de cada ambiente en la tabla. Las dos cambian el mismo dato (`ambientes.sectorId`); la forma del sector se calcula del contorno de sus ambientes (no se guarda aparte), así nunca se contradicen.
- **Sin otra lista:** los ambientes siguen siendo los de Last Planner (`ambientes`); el plano es la fuente. Vínculo por **posición** calibrada con la malla de ejes (`plb.ok.fit`), no por nombre: con una revisión nueva del plano se muestran los cambios (área distinta, nuevos, ya no están) y el usuario decide; lo programado no se toca.
- **Área de cada ambiente** (m² del polígono): para metrar pisos, contrazócalos y pintura y alimentar el histograma de personal.
- Después: sugerir el tipo de ambiente por el nombre («SH…» → baño) para la Matriz.

## Planta digitalizada (17-11-2026, decidido con el dueño; va antes que lo demás)
Decisiones y etapas en `planos.md`, «Planta digitalizada: la base de todo». Etapa 1 hecha el 17-11-2026: malla protegida y `plDxfLam` fuera de Casco. Sacar `fix` y `revs` de la ficha pasó a la etapa 3. Etapa 2 hecha el mismo día (`plPxMalla`, `plLamT`; la capa del Plan diario y Casco se alinean solos por la malla). Etapa 3 hecha el 17-11-2026 (`planos-rev.js`): historial `plh` fuera de la ficha, las correcciones pasan solas a la revisión nueva por los ejes, ambientes con id estable y lista de diferencias; Sectorización empareja por id. Lo siguiente es la etapa 4 (muros y vanos).

**Digitalizar estructuras (`planos.md` «Estructuras: hasta dónde digitalizar la planta»):** etapas 1 (datos, ejes, apoyos) y 2 (vigas, `planos-vig.js`, 06-12-2026) hechas. Falta: que el dueño compare las vigas generadas de la E-19 y la E-15 en la copia de prueba con las cifras del experimento; «tocar una cara», Partir y Unir; etapa 3 (paños de losa y huecos con tipo) **hecha el 06-12-2026** (`planos-los.js`; falta que el dueño la compare con los planos reales,  el voladizo de viga `t.vol` aún no lo usa Metrados); etapa 4: el resumen y metrado de toda la planta está **hecho (06-12-2026, `planos-res.js`)**; faltan el metrado **por sector** y «Generar las vigas del nivel» (del lado de Casco), los muros, y que el dueño confirme los criterios del metrado (columna piso a piso, costados de viga sin la losa).

**Casco › Sectorización sobre la planta digitalizada (06-12-2026):** hecho el paso 1, **frentes** (`casco.md` «Frentes sobre la planta digitalizada»: contorno de la planta, apoyos y vigas encima, concreto y encofrado del frente). El mismo día el dueño pidió reformularlo: vista **Sectorizar** (`casco-auto.js`, `casco.md` «Sectorizar sobre la planta digitalizada») que propone los sectores sola y reemplaza a Frentes y Sectores a mano; falta que la pruebe con la E-19. Lo que seguía antes de eso: **sectores** con su metrado real (`dxfMetIn` por sector en el asistente y en Niveles, juntas en los tercios de las vigas digitalizadas), «Generar las vigas del nivel» en Metrados leyendo los tramos, y luego tren → lookahead → histograma → balanceo.
- **Producción:** Planos está en `produccion` pero esta etapa no: si pasa, hay que agregar allí el bloque `plh` de las reglas (sin la sección CASCO) y `plh` en `DSHARED`. Mientras tanto, los cherry-pick de otras correcciones de Planos pueden chocar en `planos.js`, `planos-dxf.js` y `planos-alistar.js`.
- **3b (por hacer):** al llegar una revisión nueva, pasar la lámina base del Plan diario/Sectorización a esa revisión con alineación automática (`palRevFit`), para que los ids de ambientes sirvan sin «Reemplazar» a mano.

## Ideas del dueño para más adelante (de su memoria del chat, oct 2026)

- **Valor ganado:** módulo aparte en una etapa siguiente, vinculando el catálogo de actividades con el catálogo de costos. No mezclarlo con el Last Planner (programar, liberar restricciones y medir la confiabilidad).
- **Avance del SC contra el lookahead** en la presentación del plan diario: gráfico de cuánto avanzó un SC en un piso frente a lo programado, eligiendo la ventana (semana, 3, 4 o 6 semanas, fin de proyecto).
- **Agenda de la reunión diaria** con tiempo por bloque.
- **Interruptor por partida / por ambiente** en el lookahead (lo único que le gustó del plan maestro retirado).
- **Matriz › Gráfico:** marcar estados desde el plano (segunda etapa; hoy solo se ve).
- **Celular del SC:** los borradores de sus propuestas se ven como oficiales; se dejó para después.
- **Modelo 3D:** sigue en beta (`planos.md`); la meta final es conectarlo al Last Planner.
- Evaluar una app nativa (iPhone/Android) solo si los avisos push de la web no bastan (`avisos.md`).

## Auditoría con datos reales (09/10/2026, respaldo de la obra)
Corregido en el PR «Auditoría con datos reales»:
- Eliminar restricción = archivar (`arc('restr')`, `ARCH.res`, Papelera en Configuración la muestra y restaura). Pide confirmación a todos.
- Rendimiento: `requestRemoteRender` (base.js) agrupa los redibujos que llegan de otros usuarios en vistas que tardan >120 ms (Plan semanal / Matriz con todos los pisos). Plan semanal: `actNum` memorizado por `DV`, `fieldSug` una vez por fila (`SUG`), `.plsecv` con `content-visibility:auto`. Medido con los datos reales: 1,0 s → 0,18 s por redibujo.
- PPC del SC con una sola fórmula: Tablero (`dashWeek`) y Excel del PPC usan `ppcOf`/`wkScStats`.
- Volver a publicar no reescribe una restricción `res-<borrador>` ya liberada (página `RLIB` y servidor `closePlanPiso`).
- «Aplicar registros de campo» ignora los cierres del capataz/SC sin confirmar (`_prop`): `fieldSug().prop` los muestra como «N por confirmar» y no concluye «No» (decisión del dueño: opción B).
Pendiente (no se tocó por decisión del dueño): la semana 58 quedó casi sin evaluar (PPC oficial 1 %).
Pendiente: Matriz con todos los pisos tarda ~0,5 s por dibujo (solo se agrupan los cambios ajenos; desde la auditoría núcleo REN-02 también los de `mcat`/`mamb`/`mver`/catálogo, `lib`, `nprog`, `lhprop`, `members`, cliente y `pdz`/`pzon`).
- Publicación de la página: desde oct 2026 va a Firebase Hosting (ya no Netlify); cada publicación cambia `VER` en `sw.js`, y eso dispara el aviso de «versión nueva» en los equipos abiertos.

## Auditoría SC ↔ ingeniero en propuestas (oct 2026), quedó para después
- Agregar un día con clic en una fila con cantidades por día lo deja sin cantidad (igual que en el lookahead normal).
- Reglas de `lhprop`: no revisan el contenido de `items` (un SC podría, desde la consola, proponer sobre actividades de otra partida o fijar `sentAt`). `lhphist` lo puede leer todo miembro, incluido el motivo `why` que el SC no ve en la app (SEG-05 paso 2).
- `dayLocked` depende de `ensureDplan` (asíncrono): recién abierto el Lookahead, un día publicado podría verse abierto por un momento.
- `lhprop/{sc}` acumula claves `id:null` de cada decisión; vigilar el límite de 1 MB en obras largas.
- Dos usuarios SC de la misma partida comparten `lhprop/{sc}`: «Enviar» de uno envía también los borradores del otro (¿por diseño?).
- Duda del informe externo: confirmar que al entrar a la revisión se limpie la selección en bloque (`SELA`, mover.js).

## Pruebas suspendidas (06-12-2026, pedido del dueño)

Frenaban la publicación de la copia de prueba fallando al azar:
- **`modelo3d.spec.js`** (entera): el modelo 3D es un prototipo que no se usa y el dueño piensa retirarlo. No corre en la batería (`testIgnore` en `playwright.config.js`); a pedido: `M3D=1 npx playwright test modelo3d`. Fallaba en «medir pegándose a una esquina» (`.p3snap.v` no aparecía). Si se toca el visor 3D, correrla a mano.
- **`rendimiento.spec.js` › «cambios ajenos en Liberaciones y Matriz se agrupan…»** (`test.fixme`): no es del 3D; cuida la auditoría REN-02 (los cambios de otros usuarios no redibujan de más una vista pesada). Inestable también en `main`: en local falla ~1 de cada 4 (la Matriz cuenta 2 redibujos en vez de 1). Esperar 500 ms tras abrir la Matriz no lo arregló. **Pendiente:** encontrar la causa y reactivarla. Las otras pruebas de rendimiento siguen activas.
- **Otras dos pruebas inestables** (medido en ~100 corridas de GitHub, 06-12-2026): `lookahead-arrastre.spec.js:33` (la que más reintenta, 11 veces) y `planos.spec.js:772`. Ya no frenan la copia de prueba, pero pueden abrir avisos `pruebas-rojas` falsos. El dueño aprobó revisarlas en otra conversación (encontrar la causa, no suspenderlas).
- **Candado automático en la obra** (aprobado por el dueño, 06-12-2026). **Hecho el check** «Candado» (`.github/workflows/candado.yml`, `scripts/candado.sh`; CLAUDE.md «Flujo de trabajo con GitHub»): es un flujo `pull_request` aparte; a `produccion` se lleva solo `candado.yml` (los guiones se leen de `main`). El primer intento, con `pull_request_target`, no arrancó: GitHub lo restringe en repositorios públicos (ensayo #597, 06-12-2026). Probado contra pases anteriores: #586 pasa; #559 y #580 habrían necesitado excepción (un commit sin `(#N)`). `probado.sh` ahora también dice «no» mientras las pruebas siguen corriendo en el commit de `main`.
  - **Rama `produccion` protegida (la configuró el dueño, 06-12-2026; comprobado leyendo la protección):** protección clásica que exige los checks `Revisar (sintaxis, tareas del servidor, reglas)` y `Candado` (ambos de GitHub Actions), PR obligatorio sin exigir revisión, tampoco los administradores la saltan, sin «rama al día» (*strict*), sin *force-push* ni borrado. Ni el dueño une en rojo: la única salida es la etiqueta `excepcion-obra` (ya creada). `candado.yml` llegó a `produccion` con el PR #597. La IA no puede cambiar la protección (su acceso no lo permite); si hay que ajustarla, lo hace el dueño en Settings › Branches. En GitHub solo se vio el caso en verde (#597); el rojo y la etiqueta están probados solo en local.
  - La IA actúa en GitHub con la cuenta del dueño, así que GitHub no distingue quién pone la etiqueta: es regla escrita (la IA nunca la pone). Separación real, si algún día se quiere: que las sesiones de la IA usen una cuenta o un token sin administración.
  - Cuando se apruebe Casco: quitar de `candado.sh` el bloqueo de archivos de Casco; el pase completo `main → produccion` supera los 100 commits y va con `excepcion-obra` (o cambiar el Candado para aceptar un PR cuya punta sea un commit de `main` probado).

## Retirar Alistar como pantalla aparte (06-12-2026)

El dueño pidió que Alistar deje de existir y todo se haga en «Digitalizar la planta». Hecho para las plantas de estructuras en PC (`planos.md` «Todo se corrige en Digitalizar»), incluido que corregir un plano listo no lo desalista. Decidido con el dueño (06-12-2026): (1) arquitectura y celular siguen con el botón «⚠ Alistar» del visor **hasta que se vea arquitectura**; ahí Digitalizar la cubre y se quitan el botón y los textos que mandan a Alistar; (2) **calce manual por dos puntos: aprobado**, se hace si «Recalcular el calce» no corrige el desfase de la E-19 (falta que el dueño lo pruebe en la copia de prueba).

- **Restricciones: aviso al responsable** (idea aprobada en la conversación del 07-12-2026, sin hacer): push al delegarle una restricción y el día antes de su fecha de compromiso, con el mecanismo de `avisos.md`. La reunión (`restricciones.md` «Reunión de restricciones») ya guarda el responsable y el historial.

## Protección de lo recién escrito (`QK`) por tiempo, no por escritura (07-12-2026, revisión del asesor)

`qkMark` protege un documento 1,5 s desde el `put`. Con 150 a 450 actividades a la vez (correr el tren de Casco, mover en bloque), la cola local del SDK puede tardar más: lo que procesa después llega sin protección. Desde que mover días va en un lote, esa foto tardía ya trae el estado final y no se nota. Queda un caso, deducido leyendo el código y no reproducido: correr el tren otra vez (Alt+Mayús+→ repetido) mientras la tanda anterior sigue en cola; la foto de la primera tanda puede dejar un instante `S.act` en el estado anterior y, si se vuelve a pulsar justo ahí, esas actividades se correrían un día menos. Idea: mantener la protección mientras exista `WLAST[key]` o hasta que llegue una foto igual a lo local. Antes, medir en la copia de prueba cuánto tarda la cola con el tren real.

## Auditoría de Casco del 09-12-2026 (Codex): lo que quedó por decidir o para después

Detalle de lo corregido en `casco.md` «Auditoría del 09-12-2026».
- **Respaldo de Casco con lo compartido (revisión del asesor, falta decisión del dueño):** el respaldo hecho desde Casco incluye las colecciones compartidas (`members`, `inv`, Tareo, Avance) y cargarlo las devuelve a la fecha del archivo, igual que el de Last Planner. Opciones: dejarlas fuera al cargar desde Casco, o confirmarlo aparte.
- **Tren · dos altas a la vez (hallazgo 4 de la parte 2, no corregido):** dos editores que escriben el mismo sector en una fila que aún no lo tenía crean dos actividades (ids distintos) y, al congelar, dos compromisos. La solución de fondo es un identificador fijo por fila y sector para las actividades nuevas (cambio de modelo: hay que ver la Papelera, el historial y las ya creadas). Mientras tanto se nota en la Grilla (dos filas iguales) y se archiva una.
- **Deshacer conserva la protección del Lookahead (`ops.strict`, base.js):** vale también para Last Planner, pero el commit va junto con archivos de Casco y el Candado no lo deja pasar por cherry-pick. Si el dueño lo quiere en la obra, hace falta un PR aparte solo con `base.js` y su prueba.
- **Tren · actividad partida por cambio de ejecutor:** el tramo nuevo guarda `spl` (la actividad de origen), pero «Aplicar registros de campo» del Plan semanal todavía no lo usa: si la semana estaba congelada, el compromiso sigue apuntando a la actividad original.
