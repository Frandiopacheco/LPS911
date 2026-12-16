// Motor del Tren de Casco (auditoría en Chromium del 16-12-2026): «✎ Tren tipo» › «Aplicar a lo que viene…». Cada escenario revisa las invariantes del tren (casco-tren-motor-lib.js).
import { test, expect } from '@playwright/test';
import { armar, tipo, dialog, undoSame, chk, txt, write, rpMenu, setClock, ROWS6 } from './casco-tren-motor-lib.js';

test.use({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
const log = (n, o) => { if (process.env.AUD) console.log('AUD ' + n + ' ' + JSON.stringify(o)); };   /* AUD=1: detalle de cada escenario */
const R = ROWS6;
async function base(page, o = {}) {
  const { d0 } = await armar(page, { nsec: 6, rows: R });
  const tt = R.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  await dialog(page, 'frA', 'p', null, {});
  const D = await page.evaluate(d0 => Array.from({ length: 60 }, (_, i) => wshift(d0, i)), d0);
  return { D, tt };
}
async function ttSave(page, tt, x = []) {
  const t = await page.evaluate(([tt, x]) => { const r = {}; for (const [k, s, d] of tt) r[k] = { s, d }; const t = NOW(); ctRowsSave('frA', ctRows('frA'), { r, x, t }); return t; }, [tt, x]);
  await expect.poll(() => page.evaluate(([tt, x]) => { const T = ctTtGet('frA'); return tt.every(([k, s, d]) => T.r.get(k) && T.r.get(k).s === s && T.r.get(k).d === d) && x.every(k => T.x.has(k)) && T.r.size === tt.length; }, [tt, x])).toBe(true);
}
const all = (page, from) => Promise.all(R.map(k => txt(page, 'frA', k, from, 9)));
const durs = tt => Object.fromEntries(tt.map(r => [r[0], r[2]]));

test('casco: Tren motor › T1 una partida pasa a 2 días → Aplicar a lo que viene (Desde por defecto) → otra vez → Deshacer', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await base(page);
  const tt2 = [[R[0], 0, 1], [R[1], 1, 2], [R[2], 3, 1], [R[3], 4, 1], [R[4], 5, 1], [R[5], 6, 1]];
  await ttSave(page, tt2);
  const r = await dialog(page, 'frA', 't', null, { shot: 'T1' });
  const from = await page.evaluate(() => ctTag(S.amb.get(ctTtFrom('frA').def)));
  const c = await chk(page, 'frA', { dur: durs(tt2) });
  log('T1', { from, btn: r.btn, bad: r.bad.slice(0, 200), prevOk: r.prevOk, rows: (await all(page)).map(x => x.split(' ').slice(0, 6).join(' ')), v: c.v.slice(0, 10), nv: c.v.length, holes: c.info.holes, offs: Object.fromEntries(Object.entries(c.info.offs).map(([k, v]) => [k, Object.keys(v).slice(0, 5)])) });
  expect.soft(r.prevOk).toBe(true);
  expect.soft(c.v.filter(x => !/^DURACION .*TS·A1/.test(x))).toEqual([]);
  const r2 = await dialog(page, 'frA', 't', null, {});
  log('T1b', { btn: r2.btn, ops: r2.ops.length, note: r2.note.slice(0, 100) });
  expect.soft(r2.ops.length, 'aplicar dos veces no cambia').toBe(0);
  expect.soft(await undoSame(page, r.before), 'Deshacer').toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › T2 a medio camino (reloj avanzado, lo pasado cumplido) Concreto de verticales pasa a 2 días → Aplicar', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await base(page);
  await setClock(page, D[5]);
  await page.evaluate(async () => { const t = todayIso(); for (const x of ctLive()) for (const d of x.days) if (d < t) await __A.ok(x.id, d); });
  await page.waitForTimeout(400);
  const tt2 = [[R[0], 0, 1], [R[1], 1, 1], [R[2], 2, 2], [R[3], 4, 1], [R[4], 5, 1], [R[5], 6, 1]];
  await ttSave(page, tt2);
  const from = await page.evaluate(() => ctTag(S.amb.get(ctTtFrom('frA').def)));
  const r = await dialog(page, 'frA', 't', null, { shot: 'T2' });
  const c = await chk(page, 'frA', {});
  const d = await page.evaluate(([b, t]) => __A.diff(b, __A.snap(), t), [r.before, D[5]]);
  log('T2', { today: D[5], from, btn: r.btn, bad: r.bad.slice(0, 200), rows: await all(page, D[4]), v: c.v.slice(0, 12), nv: c.v.length, past: d.past, lost: d.lost, holes: c.info.holes });
  expect.soft(d.past).toEqual([]);
  expect.soft(c.v).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › T3 Aplicar desde un sector a mitad (T2·A1) con duraciones nuevas', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await base(page);
  const tt2 = R.map((k, i) => [k, i * 2, 2]);
  await ttSave(page, tt2);
  const T2A1 = await page.evaluate(() => __A.seq('frA').find(a => ctTag(a) === 'T2·A1').id);
  const r = await dialog(page, 'frA', 't', null, { from: T2A1, shot: 'T3' });
  const c = await chk(page, 'frA', {});
  const rows = await page.evaluate(() => ['c:k-AV', 'c:k-VL'].map(k => __A.txt('frA', k).split(' ').filter(z => /T1·A6|T2·A1|T2·A2/.test(z)).join(' ')));
  log('T3', { btn: r.btn, bad: r.bad.slice(0, 200), rows, v: c.v.slice(0, 10), nv: c.v.length, holes: c.info.holes });
  expect.soft(c.v.filter(x => !/^DURACION/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › T4 quitar una actividad del tren tipo (la 3.ª) → Aplicar: las de abajo siguen a la de arriba', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await base(page);
  const tt2 = [[R[0], 0, 1], [R[1], 1, 1], [R[3], 3, 1], [R[4], 4, 1], [R[5], 5, 1]];
  await ttSave(page, tt2, [R[2]]);
  const r = await dialog(page, 'frA', 't', null, { shot: 'T4' });
  const rows = R.filter(k => k !== R[2]);
  const c = await chk(page, 'frA', { rows });
  const vv = await txt(page, 'frA', R[2], null, 9);
  log('T4', { btn: r.btn, bad: r.bad.slice(0, 200), vv, rows: (await all(page)).map(x => x.split(' ').slice(0, 5).join(' ')), v: c.v.slice(0, 10), nv: c.v.length, offs: Object.fromEntries(Object.entries(c.info.offs).map(([k, v]) => [k, Object.keys(v)])) });
  expect.soft(c.v).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › T5 atraso reprogramado y después Aplicar el tren tipo (sin cambios de duración): ¿se pierde el atraso?', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D, tt } = await base(page);
  await ttSave(page, tt);
  await write(page, 'frA', R[0], D[4], 'A3');
  await dialog(page, 'frA', 'r', () => rpMenu(page, 'frA', 0, D[4], { r0: 0, r1: 5, byName: true }), {});
  const before = await all(page);
  const r = await dialog(page, 'frA', 't', null, { shot: 'T5' });
  const after = await all(page);
  const c = await chk(page, 'frA', {});
  log('T5', { btn: r.btn, ops: r.ops.length, from: await page.evaluate(() => ctTag(S.amb.get(ctTtFrom('frA').def))), changed: before.map((b, i) => b === after[i] ? '=' : `${b.split(' ').slice(0, 4).join(' ')} → ${after[i].split(' ').slice(0, 4).join(' ')}`), v: c.v.slice(0, 6) });
  expect.soft(r.ops.length, 'el tren ya sigue el tren tipo: Aplicar no debería cambiar nada').toBe(0);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › T6 «Juntar»: sin cambios en el tren tipo Aplicar no toca el atraso; con «Juntar» lo trae lo más pronto posible', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D, tt } = await base(page);
  await ttSave(page, tt);
  /* un hueco de dos días en la fila 0: A3…A6 corridos 2 días (atraso escrito a mano) */
  await page.evaluate(D => { const ws = ctWS(), k = ctRows('frA').find(r => r.k === 'c:k-AV'), A = __A.seq('frA');
    for (let i = 2; i < 6; i++) { const y = wsRow(ws, 'frA', k.k).find(z => z.ambId === A[i].id); wsDel(ws, 'frA', k.k, y, D[i]); wsAdd(ws, 'frA', k, A[i].id, D[i + 2]); } apply(wsOps(ws), 'atraso'); }, D);
  await expect.poll(() => txt(page, 'frA', R[0], null, 3)).toContain(`${D[4].slice(5)}=TS·A3`);
  /* sin «Juntar»: la fila atrasada se queda como está (solo las de abajo se corren para no adelantársele) */
  expect(await page.evaluate(D => { const P = ctSched('frA', 't', { from: ctTtFrom('frA').def }), A = __A.seq('frA'); const F = P.fin.find(z => z.r.k === 'c:k-AV');
    return [2, 3, 4, 5].map(i => F.X.filter(z => z.x.ambId === A[i].id).flatMap(z => z.e).join()); }, D)).toEqual([D[4], D[5], D[6], D[7]]);
  await page.evaluate(() => ctRpOpen('frA', 't', {}));
  await expect(page.locator('#ctrm')).toBeVisible();
  await page.locator('#crp_j').check();
  await expect(page.locator('#crp_ok')).toBeEnabled();
  await page.locator('#ctrm [data-crb="ok"]').click();
  await expect(page.locator('#ctrm')).toHaveCount(0);
  const J = await page.evaluate(() => [0, 1, 2, 3].map(i => wshift(csTomorrow(), i)));   /* lo más pronto posible: desde mañana, un sector tras otro */
  await expect.poll(() => txt(page, 'frA', R[0], null, 4)).toBe(J.map((d, i) => `${d.slice(5)}=TS·A${i + 1}`).join(' '));
  expect((await chk(page, 'frA', {})).v).toEqual([]);
  expect(errors).toEqual([]);
});

/* revisión del asesor (16-12-2026): «Guardar» y después «Aplicar a lo que viene…» (o volver otro día) aplica igual la diferencia: el tren tipo
   con el que está armado el tren queda guardado (`tt.ap`) y se fija al aplicar */
test('casco: Tren motor › T7 Guardar el tren tipo y aplicarlo después: acortar una partida se aplica; aplicar otra vez no cambia nada', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D, tt } = await base(page);
  await ttSave(page, tt);
  /* ✎ Tren tipo: la fila 1 pasa a 2 días; Guardar y cerrar (sin aplicar) */
  await page.evaluate(k => { cttOpen('frA'); CTT.r.set(k, { s: CTT.r.get(k).s, d: 2 }); cttSave(); }, R[1]);
  await expect.poll(() => page.evaluate(k => ctTtGet('frA').r.get(k).d, R[1])).toBe(2);
  await page.evaluate(() => { CTT.fid = null; document.getElementById('ctt')?.remove(); });
  /* después: Aplicar (sin el tren tipo de antes en la mano) usa el guardado como base y alarga la fila 1 */
  const r = await dialog(page, 'frA', 't', () => page.evaluate(() => ctRpOpen('frA', 't', {})), {});
  expect(r.disabled).toBeFalsy();
  expect((await txt(page, 'frA', R[1], null, 4)).split(' ').map(z => z.split('=')[1])).toEqual(['TS·A1', 'TS·A1', 'TS·A2', 'TS·A2']);
  /* ya quedó aplicado: otra vez no cambia nada */
  await expect.poll(() => page.evaluate(k => ((KTR.get('frA').tt || {}).ap || {})[k]?.d, R[1])).toBe(2);
  expect(await page.evaluate(() => ctSched('frA', 't', { from: ctTtFrom('frA').def, ttOld: ctTtAp('frA') }).ops.length)).toBe(0);
  expect(errors).toEqual([]);
});
