// Motor del Tren de Casco (auditoría en Chromium del 16-12-2026): «⟳ Reprogramar … desde aquí». Cada escenario revisa las invariantes del tren (casco-tren-motor-lib.js).
import { test, expect } from '@playwright/test';
import { armar, tipo, dialog, undoSame, chk, txt, write, rpMenu, setClock, ROWS6 } from './casco-tren-motor-lib.js';

test.use({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
const log = (n, o) => { if (process.env.AUD) console.log('AUD ' + n + ' ' + JSON.stringify(o)); };   /* AUD=1: detalle de cada escenario */
const R = ROWS6;

/* tren proyectado: 6 filas, 6 sectores por techo, 1 día por sector, desfase 1 (fila r, sector i del TS: D[r+i]) */
async function base(page, o = {}) {
  const { d0 } = await armar(page, { nsec: 6, rows: R, ...o });
  const tt = o.tt || R.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  await dialog(page, 'frA', 'p', null, { gap: o.gap });
  const D = await page.evaluate(d0 => Array.from({ length: 60 }, (_, i) => wshift(d0, i)), d0);
  /* espera a que lleguen todas las escrituras de Proyectar (con la máquina cargada, una revisión inmediata veía el tren a medias) */
  await expect.poll(async () => (await chk(page, 'frA', { gap: o.gap })).v, { message: 'el tren proyectado de partida está bien', timeout: 10000 }).toEqual([]);
  return { D, tt };
}
const all = (page, from) => Promise.all(R.map(k => txt(page, 'frA', k, from, 9)));

test('casco: Tren motor › R1 atraso en una fila: A3 escrito 2 días tarde (encima de A5) → Reprogramar solo esa fila', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  await write(page, 'frA', R[0], D[4], 'A3');
  const afterWrite = await txt(page, 'frA', R[0], null, 9);
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[4]), { shot: 'R1' });
  const c = await chk(page, 'frA', {});
  const rows = await all(page);
  log('R1', { afterWrite, btn: r.btn, bad: r.bad.slice(0, 200), to: r.cfgTo, prevOk: r.prevOk, retried: r.retried, row0: rows[0], row1: rows[1], v: c.v.filter(x => !/^PRECEDENCIA/.test(x)).slice(0, 10), prec: c.v.filter(x => /^PRECEDENCIA/.test(x)).length });
  expect.soft(rows[0]).toBe([0, 1].map(i => `${D[i].slice(5)}=TS·A${i + 1}`).concat([`${D[4].slice(5)}=TS·A3`, `${D[5].slice(5)}=TS·A4`, `${D[6].slice(5)}=TS·A5`, `${D[7].slice(5)}=TS·A6`, `${D[8].slice(5)}=T1·A1`, `${D[9].slice(5)}=T1·A2`, `${D[10].slice(5)}=T1·A3`]).join(' '));
  expect.soft(c.v.filter(x => !/^PRECEDENCIA/.test(x))).toEqual([]);
  expect.soft(r.prevOk).toBe(true);
  const u = await undoSame(page, r.before);
  expect.soft(u, 'Deshacer').toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R2 atraso: A3 escrito 2 días tarde → Reprogramar las 6 filas (bloque) → otra vez → Deshacer → Proyectar', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  await write(page, 'frA', R[0], D[4], 'A3');
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[4], { r0: 0, r1: 5 }), { shot: 'R2' });
  const c = await chk(page, 'frA', { off: Object.fromEntries(R.slice(1).map(k => [k, 1])) });
  const rows = await all(page);
  log('R2', { title: page.__rpTitle, btn: r.btn, bad: r.bad.slice(0, 200), prevOk: r.prevOk, rows, v: c.v.slice(0, 12), nv: c.v.length, holes: c.info.holes });
  expect.soft(r.btn).toContain('6 partidas');
  expect.soft(c.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect.soft(rows[1].split(' ').slice(0, 3).join(' '), 'fila 1: A3 un día después que la fila 0').toBe(`${D[1].slice(5)}=TS·A1 ${D[2].slice(5)}=TS·A2 ${D[5].slice(5)}=TS·A3`);
  /* otra vez: nada que cambiar */
  const r2 = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[4], { r0: 0, r1: 5 }), {});
  log('R2b', { btn: r2.btn, disabled: r2.disabled, ops: r2.ops.length, note: r2.note.slice(0, 120) });
  expect.soft(r2.ops.length, 'Reprogramar dos veces no cambia nada').toBe(0);
  /* Proyectar después de reprogramar: ¿se respeta el atraso? */
  const p = await dialog(page, 'frA', 'p', null, { shot: 'R2-proyectar' });
  const rowsP = await all(page);
  const cp = await chk(page, 'frA', {});
  log('R2c', { btn: p.btn, ops: p.ops.length, rowsP, v: cp.v.slice(0, 6) });
  expect.soft(p.ops.length, 'Proyectar tras Reprogramar no deshace el atraso').toBe(0);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R3 un sector dura un día más: A3 de Concreto de verticales también al día siguiente → Reprogramar desde el 1.er o el 2.º día', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* fila 2 (VV): TS·A3 en D[4]; se escribe A3 también en D[5] (encima de A4) */
  await write(page, 'frA', R[2], D[5], 'A3');
  const w = await txt(page, 'frA', R[2], null, 6);
  /* a) desde el primer día (D4): dura 2 */
  const a = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 2, D[4], { r0: 2, r1: 5 }), { shot: 'R3a' });
  const ca = await chk(page, 'frA', {});
  const ra = await all(page);
  log('R3a', { w, btn: a.btn, bad: a.bad.slice(0, 200), rows: ra.slice(2), v: ca.v.slice(0, 8), nv: ca.v.length, holes: ca.info.holes });
  expect.soft(ra[2].split(' ').slice(0, 5).join(' ')).toBe([`${D[2].slice(5)}=TS·A1`, `${D[3].slice(5)}=TS·A2`, `${D[4].slice(5)}=TS·A3`, `${D[5].slice(5)}=TS·A3`, `${D[6].slice(5)}=TS·A4`].join(' '));
  expect.soft(ca.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect.soft(await undoSame(page, a.before)).toEqual([]);
  /* b) el usuario mantiene pulsado el 2.º día (D5): ¿se pierde el primer día de A3? */
  const b = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 2, D[5], { r0: 2, r1: 5 }), { shot: 'R3b' });
  const cb = await chk(page, 'frA', {});
  const rb = await all(page);
  log('R3b', { btn: b.btn, bad: b.bad.slice(0, 200), rows: rb.slice(2), v: cb.v.slice(0, 8), nv: cb.v.length });
  expect.soft(rb[2].split(' ').slice(0, 4).join(' '), 'desde el 2.º día: A3 conserva sus dos días').toBe([`${D[2].slice(5)}=TS·A1`, `${D[3].slice(5)}=TS·A2`, `${D[4].slice(5)}=TS·A3`, `${D[5].slice(5)}=TS·A3`].join(' '));
  expect.soft(cb.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R4 adelanto / sector saltado: A4 escrito encima de A3 (se hizo antes) → Reprogramar', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* fila 0: A3 estaba en D2; la cuadrilla hace A4 en D2 (A3 se deja para después) */
  await write(page, 'frA', R[0], D[2], 'A4');
  const w = await txt(page, 'frA', R[0], null, 8);
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[2], { r0: 0, r1: 5 }), { shot: 'R4' });
  const c = await chk(page, 'frA', {});
  const rows = await all(page);
  const a3 = await page.evaluate(() => [...S.act.values(), ...ARCH.act.values()].filter(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'TS·A3').map(x => ({ arch: !!x.arch, days: x.days })));
  log('R4', { w, btn: r.btn, bad: r.bad.slice(0, 200), rows: rows.slice(0, 3), a3, v: c.v.slice(0, 10), nv: c.v.length });
  /* 18-12-2026 (el dueño: «sin importar lo que pase antes»): A4 va primero y al día siguiente A5; A3, que salió de esa celda, queda en cola
     (archivada con cola, la misma actividad: vuelve si se escribe y se reprograma desde ella). Antes (16-12) volvía justo detrás. */
  expect.soft(rows[0].split(' ').slice(2, 5).join(' ')).toBe(`${D[2].slice(5)}=TS·A4 ${D[3].slice(5)}=TS·A5 ${D[4].slice(5)}=TS·A6`);
  expect.soft(a3.filter(x => !x.arch).length, 'A3 sale del tren').toBe(0);
  expect.soft(a3.length, 'A3 no se borra: queda archivada en cola').toBe(1);
  expect.soft(c.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|PRECEDENCIA/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R5 Reprogramar desde una fila de abajo con las de arriba también elegidas, y con el reloj avanzado', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* pasan 3 días hábiles (hoy = D[3]); todo lo pasado cumplido */
  await setClock(page, D[3]);
  await page.evaluate(async () => { const t = todayIso(); for (const x of ctLive()) for (const d of x.days) if (d < t) await __A.ok(x.id, d); });
  await page.waitForTimeout(400);
  /* fila 3 (EF1, TS·A3 en D[5]) se atrasa a D[7]: se escribe A3 en D7 y Reprogramar con las 6 filas elegidas desde ahí */
  await write(page, 'frA', R[3], D[7], 'A3');
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 3, D[7], { r0: 0, r1: 5, byName: true }), { shot: 'R5' });
  const c = await chk(page, 'frA', {});
  const rows = await all(page);
  const d = await page.evaluate(([b, t]) => __A.diff(b, __A.snap(), t), [r.before, D[3]]);
  log('R5', { title: page.__rpTitle, btn: r.btn, bad: r.bad.slice(0, 250), rows, v: c.v.slice(0, 12), nv: c.v.length, past: d.past, lost: d.lost, holes: c.info.holes, offs: c.info.offs });
  expect.soft(d.past).toEqual([]);
  expect.soft(c.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R6 tren con 1 día entre niveles: Reprogramar en el 2.º nivel conserva la espera en todas las filas', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  /* tren tipo con duraciones distintas: la fila 2 dura 2 días */
  const tt = [[R[0], 0, 1], [R[1], 1, 1], [R[2], 2, 2], [R[3], 4, 1], [R[4], 5, 1], [R[5], 6, 1]];
  const { D } = await base(page, { gap: 1, tt });
  /* atraso de la fila 0 en T1·A2: estaba en D[8] (6 sectores + 1 espera + 1); se escribe en D[10] */
  const t0 = await txt(page, 'frA', R[0], null, 10);
  const dT1A2 = await page.evaluate(() => ctLive().find(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'T1·A2').days[0]);
  const dNew = await page.evaluate(d => wshift(d, 2), dT1A2);
  await write(page, 'frA', R[0], dNew, 'T1 A2');
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, dNew, { r0: 0, r1: 5 }), { shot: 'R6' });
  const c = await chk(page, 'frA', { gap: 1, dur: Object.fromEntries(tt.map(z => [z[0], z[2]])) });
  log('R6', { t0, btn: r.btn, gapUI: r.cfgGap, bad: r.bad.slice(0, 200), v: c.v.slice(0, 12), nv: c.v.length, holes: c.info.holes, rows: await all(page, dNew) });
  expect.soft(r.cfgGap).toBe('1');
  /* 18-12-2026 (algoritmo del dueño): las filas de abajo se reemplazan por el tren tipo; lo que tenían en esos días sale del tren (queda en cola),
     así que puede quedar un salto (SALTO / SIN-ESPERA-NIVEL) respecto de lo que ya hicieron. Nada junto, duplicado, fuera de orden ni antes que la de arriba. */
  expect.soft(c.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|PRECEDENCIA|DURACION/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R7 dos frentes: Reprogramar y Proyectar en el frente A no tocan el B', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 4, rows: R, frentes: 2 });
  const tt = R.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  const d0b = await page.evaluate(d => wshift(d, 2), d0);
  await tipo(page, 'frB', d0b, tt);
  await dialog(page, 'frA', 'p', null, {});
  await dialog(page, 'frB', 'p', null, {});
  const B0 = await page.evaluate(() => __A.live('frB'));
  const D = await page.evaluate(d0 => Array.from({ length: 30 }, (_, i) => wshift(d0, i)), d0);
  const cA = await chk(page, 'frA', {}), cB = await chk(page, 'frB', {});
  await write(page, 'frA', R[0], D[4], 'A3');
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[4], { r0: 0, r1: 5 }), {});
  const p = await dialog(page, 'frA', 'p', null, {});
  const B1 = await page.evaluate(() => __A.live('frB'));
  const same = JSON.stringify(B0) === JSON.stringify(B1);
  const cA2 = await chk(page, 'frA', {});
  log('R7', { v0: [cA.v.length, cB.v.length], rp: r.btn, pj: p.btn, sameB: same, vA: cA2.v.slice(0, 6) });
  expect.soft(same, 'el frente B no cambia').toBe(true);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R8 bloque elegido como lo haría una persona (clic arriba, Mayús+clic abajo, clic derecho en la celda escrita): ¿desde qué celda reprograma?', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  await write(page, 'frA', R[0], D[4], 'A3');
  /* a) escrito arriba (fila 0), bloque de 0 a 5: la celda activa queda en la fila 5 */
  const a = await rpMenu(page, 'frA', 0, D[4], { r0: 0, r1: 5, natural: true, noRp: true });
  await page.keyboard.press('Escape');
  /* b) escrito en la fila 2 a D[5] (A3 un día tarde), bloque de 0 a 5, clic derecho en la fila 2 */
  await write(page, 'frA', R[2], D[5], 'A3');
  const b = await rpMenu(page, 'frA', 2, D[5], { r0: 0, r1: 5, natural: true, noRp: true });
  const cur = await page.evaluate(() => CT.cur);
  log('R8', { a: a.pop.split('\n').filter(x => /Reprogramar/.test(x)), b: b.pop.split('\n').filter(x => /Reprogramar/.test(x)), cur });
  expect.soft(a.pop, 'a) el menú ofrece Reprogramar desde TS·A3 (la celda escrita)').toContain('desde TS·A3');
  expect.soft(b.pop, 'b) el menú reprograma desde la celda tocada (la fila 2), no desde la celda activa del bloque').toContain('desde TS·A3');
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R9 el daño de la celda equivocada: bloque natural (fila 2 escrita, bloque 0–5) → aplicar el Reprogramar que ofrece el menú', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  await write(page, 'frA', R[2], D[5], 'A3');
  const r = await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 2, D[5], { r0: 0, r1: 5, natural: true }), { shot: 'R9' });
  const c = await chk(page, 'frA', {});
  log('R9', { title: page.__rpTitle, btn: r.btn, bad: r.bad.slice(0, 200), rows: await all(page), v: c.v.slice(0, 12), nv: c.v.length });
  expect.soft(c.v).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R10 escribir encima de otro sector: el reemplazado se archiva y Reprogramar crea uno nuevo (¿se pierde su metrado / registro?)', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  const a5 = await page.evaluate(() => { const x = ctLive().find(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'TS·A5'); return { id: x.id, metrado: x.metrado ?? null, qty: x.qty || null }; });
  /* el A5 tiene una restricción y una nota del usuario (campos de la actividad) */
  await page.evaluate(id => fcol('acts').doc(id).update({ note: 'nota del ingeniero', metrado: 25 }), a5.id);
  await page.waitForTimeout(300);
  await write(page, 'frA', R[0], D[4], 'A3');
  const mid = await page.evaluate(id => { const x = S.act.get(id) || ARCH.act.get(id); return x ? { arch: !!x.arch, days: x.days } : null; }, a5.id);
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[4]), {});
  const now = await page.evaluate(id => { const L = ctLive().filter(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'TS·A5'); return L.map(x => ({ same: x.id === id, note: x.note || '', metrado: x.metrado ?? null, days: x.days })); }, a5.id);
  log('R10', { a5, mid, now });
  expect.soft(now.some(x => x.same), 'el A5 reprogramado es la misma actividad (conserva nota, metrado, vínculos)').toBe(true);
  expect(errors).toEqual([]);
});

/* revisión del asesor (16-12-2026): un sector en cola cuyo día ya pasó se repone sin chocar con el candado de días cerrados */
test('casco: Tren motor › R11 la cola se repone aunque el día en que estaba ya pasó (sin tocar días cerrados)', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  const id = await page.evaluate(() => ctLive().find(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'TS·A5').id);
  await write(page, 'frA', R[0], D[4], 'A3');
  await expect.poll(() => page.evaluate(id => !!(ARCH.act.get(id) || {}).arch?.cola, id)).toBe(true);
  await setClock(page, D[5]);   /* el día en que estaba A5 (D[4]) ya pasó */
  const r = await page.evaluate(([id, d]) => { const x = ctLive().find(y => ctKey(y) === 'c:k-AV' && ctTag(S.amb.get(y.ambId)) === 'TS·A3'); const P = ctSched('frA', 'r', { k: 'c:k-AV', a0: S.amb.get(x.ambId), T: d });
    const o = P.ops.find(z => z.id === id); return { back: !!o && !o.after.arch, hits: lockHits(P.ops, true).filter(h => h.id === id).length, fut: o ? o.after.days.every(d => d > todayIso()) : false }; }, [id, D[4]]);
  expect(r.back).toBe(true); expect(r.fut).toBe(true);
  expect(r.hits).toBe(0);       /* para un editor no es «tocar un día cerrado» */
  expect(errors).toEqual([]);
});

/* revisión del asesor (16-12-2026): el sector reemplazado que conserva un día de hoy (constancia) también queda en cola y vuelve al reprogramar */
test('casco: Tren motor › R12 reemplazado con un día de hoy: queda en cola y Reprogramar le da sus días que faltan', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* A3 de la fila 0 dura dos días: D[2] y D[3] (A4 pasa a D[4] y lo demás se corre con Reprogramar) */
  await write(page, 'frA', R[0], D[3], 'A3');
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[3]), {});
  await expect.poll(() => txt(page, 'frA', R[0], null, 5)).toBe(`${D[0].slice(5)}=TS·A1 ${D[1].slice(5)}=TS·A2 ${D[2].slice(5)}=TS·A3 ${D[3].slice(5)}=TS·A3 ${D[4].slice(5)}=TS·A4`);
  await setClock(page, D[2]);   /* hoy es el primer día de A3 */
  await write(page, 'frA', R[0], D[3], 'A4');   /* mañana se hace A4: A3 se queda con hoy y queda pendiente */
  const id = await page.evaluate(() => ctLive().find(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'TS·A3').id);
  await expect.poll(() => page.evaluate(id => [S.act.get(id).days.join(), !!S.act.get(id).cola], id)).toEqual([D[2], true]);
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[3]), {});
  const a3 = await page.evaluate(id => ({ days: S.act.get(id).days, cola: !!S.act.get(id).cola }), id);
  expect(a3.days[0]).toBe(D[2]);                          /* hoy se queda (constancia) */
  /* 18-12-2026: desde A4 la fila sigue con A5 (lo de antes no se repone solo); A3 sigue en cola con su día de hoy */
  expect(a3.days.some(d => d > D[3])).toBe(false);
  expect(a3.cola).toBe(true);
  await expect.poll(() => txt(page, 'frA', R[0], D[3], 2)).toBe(`${D[3].slice(5)}=TS·A4 ${D[4].slice(5)}=TS·A5`);
  expect(errors).toEqual([]);
});

/* el dueño (16-12-2026, captura): escribió TP1·A1 (hecho en noviembre) en el día de TP1·A7 y en su fila faltaban sectores; Reprogramar dejaba el hueco */
test('casco: Tren motor › R13 escribir un sector ya hecho propone el del nivel siguiente; Reprogramar rellena los que faltan en medio', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* fila 0: TS·A1…A6 en D0…D5, T1·A1… en D6…: hoy = TS·A6 (D5); se archivan (sin cola) T1·A2 y T1·A4, como quedaron con el motor de antes */
  await page.evaluate(() => { const L = ctLive().filter(x => ctKey(x) === 'c:k-AV' && /^T1·A[24]$/.test(ctTag(S.amb.get(x.ambId)))); apply(L.map(x => arc('acts', x.id)), 'huecos'); });
  await setClock(page, D[5]);
  const msgs = []; let ans = true; page.on('dialog', d => { msgs.push(d.message()); ans ? d.accept() : d.dismiss(); });
  /* 0. alargar el sector de hoy (TS·A6) a mañana no pregunta */
  await write(page, 'frA', R[0], D[6], 'TS A6');
  await expect.poll(() => txt(page, 'frA', R[0], D[6], 1)).toBe(`${D[6].slice(5)}=TS·A6`);
  expect(msgs).toEqual([]);
  await page.evaluate(() => undo());
  await expect.poll(() => txt(page, 'frA', R[0], D[6], 1)).toBe(`${D[6].slice(5)}=T1·A1`);
  /* 1. escribir TS·A1 (ya hecho) en D[8] (donde está T1·A3): pregunta; «Dejar» lo escribe tal cual */
  ans = false;
  await write(page, 'frA', R[0], D[8], 'TS A1');
  await expect.poll(() => msgs.join(' ')).toContain('pasado');
  await expect.poll(() => txt(page, 'frA', R[0], D[8], 1)).toBe(`${D[8].slice(5)}=TS·A1`);
  await page.evaluate(() => undo());
  await expect.poll(() => txt(page, 'frA', R[0], D[8], 1)).not.toBe(`${D[8].slice(5)}=TS·A1`);
  /* aceptar: queda T1·A1, que estaba en D[6] y pasa a D[8] (T1·A3 queda en cola) */
  ans = true; msgs.length = 0;
  await write(page, 'frA', R[0], D[8], 'TS A1');
  await expect.poll(() => msgs.join(' ')).toContain('pasa a este día');
  await expect.poll(() => txt(page, 'frA', R[0], D[6], 3)).toBe(`${D[8].slice(5)}=T1·A1 ${D[10].slice(5)}=T1·A5 ${D[11].slice(5)}=T1·A6`);
  expect((await txt(page, 'frA', R[0], null, 1))).toBe(`${D[0].slice(5)}=TS·A1`);   /* el TS·A1 de antes no se tocó */
  /* 2. Reprogramar desde T1·A1: T1·A2 y T1·A4 (que faltaban) y T1·A3 (en cola) vuelven en su orden, un sector tras otro */
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[8]), {});
  await expect.poll(() => txt(page, 'frA', R[0], D[6], 6)).toBe(['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].map((a, i) => `${D[8 + i].slice(5)}=T1·${a}`).join(' '));
  const c = await chk(page, 'frA', {});
  expect(c.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|SALTO/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

/* el dueño (18-12-2026, video): «si en el lunes pongo T1·A1 en una fila y Reprogramar desde aquí, el martes debe estar T1·A2 y en la fila
   siguiente según el tren tipo, sin importar el tren que haya atrás» */
test('casco: Tren motor › R14 sin importar lo de atrás: T1·A1 escrito adelantado → al día siguiente T1·A2; la de abajo por el tren tipo; la de arriba atrasada no frena', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* la fila de arriba (VV) va atrasada 2 días */
  await write(page, 'frA', R[2], D[4], 'TS A1');
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 2, D[4]), {});
  /* en EF1 (TS·A3 en D[5], le faltan TS·A4…A6) se escribe T1·A1 en D[5] */
  await write(page, 'frA', R[3], D[5], 'T1 A1');
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 3, D[5]), {});
  await expect.poll(() => txt(page, 'frA', R[5], D[5], 1)).toBe(`${D[7].slice(5)}=T1·A1`);
  const rows = await all(page, D[5]);
  log('R14', rows);
  expect.soft(rows[3].split(' ').slice(0, 4).join(' ')).toBe(['A1', 'A2', 'A3', 'A4'].map((a, i) => `${D[5 + i].slice(5)}=T1·${a}`).join(' '));
  expect.soft(rows[4].split(' ').slice(0, 3).join(' '), 'la de abajo: un día después (tren tipo)').toBe(['A1', 'A2', 'A3'].map((a, i) => `${D[6 + i].slice(5)}=T1·${a}`).join(' '));
  expect.soft(rows[5].split(' ').slice(0, 2).join(' ')).toBe(['A1', 'A2'].map((a, i) => `${D[7 + i].slice(5)}=T1·${a}`).join(' '));
  const c = await chk(page, 'frA', { rows: R.slice(3) });
  expect.soft(c.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|PRECEDENCIA/.test(x))).toEqual([]);
  /* lo que EF1 dejó (TS·A1…A6, corridos por el atraso de la de arriba) no se borra: queda archivado en cola */
  await expect.poll(() => page.evaluate(() => [...ARCH.act.values()].filter(x => ctKey(x) === 'c:k-EF1' && x.arch && x.arch.cola).map(x => ctTag(S.amb.get(x.ambId))).sort())).toEqual(['TS·A1', 'TS·A2', 'TS·A3', 'TS·A4', 'TS·A5', 'TS·A6']);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › R15 el caso del video: T1 ya pasó (hecho y sin hacer) y se escribe T1·A1 más adelante → T1·A2, A3… uno tras otro', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  /* hoy = D[9]: la fila 0 ya pasó T1·A1…A3 (D6…D8); A1 cumplido en Campo, A2 y A3 sin registro */
  await setClock(page, D[9]);
  const id = await page.evaluate(() => ctLive().find(x => ctKey(x) === 'c:k-AV' && ctTag(S.amb.get(x.ambId)) === 'T1·A1').id);
  await page.evaluate(([id, d]) => __A.ok(id, d), [id, D[6]]);
  await page.waitForTimeout(300);
  await write(page, 'frA', R[0], D[11], 'T1 A1');
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[11]), {});
  const rows = await all(page, D[10]);
  log('R15', rows);
  expect.soft(rows[0].split(' ').slice(0, 4).join(' ')).toBe(['A1', 'A2', 'A3', 'A4'].map((a, i) => `${D[11 + i].slice(5)}=T1·${a}`).join(' '));
  expect.soft(rows[1].split(' ').slice(0, 2).join(' '), 'la de abajo: un día después').toBe(['A1', 'A2'].map((a, i) => `${D[12 + i].slice(5)}=T1·${a}`).join(' '));
  /* lo pasado no se toca */
  expect.soft(await txt(page, 'frA', R[0], D[6], 3)).toContain(`${D[6].slice(5)}=T1·A1 ${D[7].slice(5)}=T1·A2 ${D[8].slice(5)}=T1·A3`);
  expect(errors).toEqual([]);
});

/* el dueño (18-12-2026, captura): la fila de arriba hizo su A2 en días pasados, hoy hace A1 y mañana A4 (escrito); la de abajo conservaba su A2
   pendiente y su A4 se iba un día más tarde. Un sector anterior de la de abajo se queda solo si la de arriba todavía lo tiene de hoy en adelante */
test('casco: Tren motor › R16 la de abajo sigue a la de arriba aunque esta tenga el sector anterior en el pasado', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 6, rows: R });
  await tipo(page, 'frA', d0, R.map((k, i) => [k, i, 1]));
  const D = await page.evaluate(d0 => Array.from({ length: 20 }, (_, i) => wshift(d0, i)), d0);
  await page.evaluate(() => { apply(ctLive().map(x => arc('acts', x.id)), 'limpiar'); });
  await page.evaluate(async ([R, D]) => { await __A.put('frA', [[R[0], 'TS·A2', D[0]], [R[0], 'TS·A1', D[2]], [R[0], 'TS·A4', D[3]], [R[1], 'TS·A1', D[3]], [R[1], 'TS·A2', D[4]], [R[1], 'TS·A4', D[5]]]); }, [R, D]);
  await expect.poll(() => txt(page, 'frA', R[1], null, 9)).toBe(`${D[3].slice(5)}=TS·A1 ${D[4].slice(5)}=TS·A2 ${D[5].slice(5)}=TS·A4`);
  await setClock(page, D[2]);
  /* la vista previa muestra arriba la fila escrita (aunque no cambie), con el sector escrito marcado en su día */
  await rpMenu(page, 'frA', 0, D[3]);
  const nm0 = await page.evaluate(k => ctRows('frA').find(r => r.k === k).name, R[0]);
  await expect(page.locator('#ctrm .ctsg tbody th').first()).toHaveText(nm0);
  await expect(page.locator('#ctrm .ctsg td.ctyT .ctsk.m')).toHaveText('A4');
  await page.locator('#ctrm [data-crb="x"]').click();
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[3]), {});
  await expect.poll(() => txt(page, 'frA', R[1], D[3], 2)).toBe(`${D[3].slice(5)}=TS·A1 ${D[4].slice(5)}=TS·A4`);
  expect(errors).toEqual([]);
});

/* el algoritmo del dueño (18-12-2026, hoja escrita): desde el sector escrito, la fila sigue uno tras otro y las de abajo se reemplazan según el tren
   tipo, proyectando todo hasta el nivel elegido en la ventana, aunque las filas no tuvieran nada programado más adelante */
test('casco: Tren motor › R17 Reprogramar proyecta todas las filas hasta el nivel elegido según el tren tipo', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 6, rows: R });
  await tipo(page, 'frA', d0, R.map((k, i) => [k, i, 1]));
  const D = await page.evaluate(d0 => Array.from({ length: 40 }, (_, i) => wshift(d0, i)), d0);
  /* solo el nivel TS programado (fila r, sector i en D[r+i]) */
  await page.evaluate(async ([R, D]) => { const c = []; for (let r = 0; r < R.length; r++) for (let i = 1; i < 6; i++) c.push([R[r], 'TS·A' + (i + 1), D[r + i]]); await __A.put('frA', c); }, [R, D]);
  await expect.poll(() => txt(page, 'frA', R[5], null, 9)).toBe([1, 2, 3, 4, 5, 6].map(i => `${D[4 + i].slice(5)}=TS·A${i}`).join(' '));
  /* en la fila 0 se escribe T1·A1 el día siguiente a TS·A6 y se reprograma hasta T2 */
  await write(page, 'frA', R[0], D[6], 'T1 A1');
  const to = await page.evaluate(() => ctLevels('frA')[2].id);
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[6]), { to });
  for (let r = 0; r < R.length; r++) {
    const exp = []; for (let i = 0; i < 12; i++) exp.push(`${D[6 + r + i].slice(5)}=T${i < 6 ? 1 : 2}·A${(i % 6) + 1}`);
    await expect.poll(() => txt(page, 'frA', R[r], D[6 + r], 12), { message: 'fila ' + r }).toBe(exp.join(' '));
  }
  const c = await chk(page, 'frA', {});
  expect(c.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|PRECEDENCIA|SALTO/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});
