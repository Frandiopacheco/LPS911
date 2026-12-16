// Motor del Tren de Casco (auditoría en Chromium del 16-12-2026): Proyectar. Cada escenario revisa las invariantes del tren (casco-tren-motor-lib.js).
import { test, expect } from '@playwright/test';
import { armar, tipo, dialog, undoSame, chk, txt, setClock, ROWS6, ROWS8 } from './casco-tren-motor-lib.js';

test.use({ viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 });
const log = (n, o) => { if (process.env.AUD) console.log('AUD ' + n + ' ' + JSON.stringify(o)); };   /* AUD=1: detalle de cada escenario */
const offs = (tt) => Object.fromEntries(tt.slice(1).map((r, i) => [r[0], r[1] - tt[i][1]]));
const durs = (tt) => Object.fromEntries(tt.map(r => [r[0], r[2]]));

test('casco: Tren motor › P1 tren tipo 1 día → Proyectar a todo el edificio, otra vez, Deshacer', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 8, rows: ROWS6 });
  const tt = ROWS6.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  const r = await dialog(page, 'frA', 'p', null, { shot: 'P1' });
  const c = await chk(page, 'frA', { off: offs(tt), dur: durs(tt) });
  log('P1', { btn: r.btn, cfgTo: r.cfgTo, gap: r.cfgGap, prevOk: r.prevOk, v: c.v.slice(0, 15), nv: c.v.length, holes: c.info.holes, last: c.info.last, bad: r.bad });
  expect.soft(r.prevOk, 'vista previa = aplicado').toBe(true);
  expect.soft(c.v, 'invariantes tras Proyectar').toEqual([]);
  /* proyectar otra vez: no cambia nada */
  const n2 = await page.evaluate(() => { const P = ctProjPlan('frA', { model: 'n1', to: 'n8', gap: null, until: addD(csTomorrow(), 41) }); return P.ops.length; });   /* el mismo horizonte de la ventana (6 semanas) */
  log('P1b', { opsSegundaVez: n2 });
  expect.soft(n2, 'proyectar dos veces no cambia').toBe(0);
  const u = await undoSame(page, r.before);
  log('P1c', { undo: u.slice(0, 5) });
  expect.soft(u, 'Deshacer deja lo de antes').toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › P2 una fila de 2 días en medio (vaciado de verticales) y días entre niveles = 1', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 6, rows: ROWS6 });
  const tt = [[ROWS6[0], 0, 1], [ROWS6[1], 1, 1], [ROWS6[2], 2, 2], [ROWS6[3], 4, 1], [ROWS6[4], 5, 1], [ROWS6[5], 6, 1]];
  await tipo(page, 'frA', d0, tt);
  const r = await dialog(page, 'frA', 'p', null, { gap: 1, shot: 'P2' });
  const c = await chk(page, 'frA', { gap: 1, dur: durs(tt) });
  log('P2', { btn: r.btn, gap: r.cfgGap, prevOk: r.prevOk, v: c.v.slice(0, 15), nv: c.v.length, holes: c.info.holes, offs: c.info.offs, last: c.info.last, bad: r.bad });
  expect.soft(r.prevOk).toBe(true);
  expect.soft(c.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › P3 Proyectar de nuevo tras cambiar el tren tipo (una fila pasa a 2 días) y solo unas filas', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 6, rows: ROWS6 });
  const tt = ROWS6.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  await dialog(page, 'frA', 'p', null, {});
  const before = await chk(page, 'frA', {});
  /* el tren tipo cambia: Encofrado de verticales dura 2 días (y lo de abajo empieza un día después) */
  await page.evaluate(() => { window.__ttOld = { r: new Map([...ctTtGet('frA').r].map(([k, v]) => [k, { ...v }])), x: new Set() }; });
  const tt2 = [[ROWS6[0], 0, 1], [ROWS6[1], 1, 2], [ROWS6[2], 3, 1], [ROWS6[3], 4, 1], [ROWS6[4], 5, 1], [ROWS6[5], 6, 1]];
  await page.evaluate(([fid, tt]) => { const r = {}; for (const [k, s, d] of tt) r[k] = { s, d }; return ctRowsSave(fid, ctRows(fid), { r, x: [], t: NOW() }); }, ['frA', tt2]);
  await expect.poll(() => page.evaluate(() => ctTtGet('frA').r.get('c:k-EV').d)).toBe(2);
  /* 3a: solo las filas 1 y 2 */
  const r1 = await dialog(page, 'frA', 'p', { rows: [ROWS6[1], ROWS6[2]] }, { shot: 'P3a' });
  const c1 = await chk(page, 'frA', {});
  log('P3a', { badTxt: r1.bad.slice(0, 300), btn: r1.btn, prevOk: r1.prevOk, v: c1.v.slice(0, 12), nv: c1.v.length, holes: c1.info.holes, offs: c1.info.offs, bad: r1.bad, ev: await txt(page, 'frA', ROWS6[1], null, 8), vv: await txt(page, 'frA', ROWS6[2], null, 8) });
  expect.soft(r1.prevOk).toBe(true);
  expect.soft(c1.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|SALTO/.test(x))).toEqual([]);
  /* 3b: todo el tren: cambiar duraciones ya no es de Proyectar (solo alarga) sino de «Aplicar el tren tipo» (lo que abre «✎ Tren tipo» al guardar) */
  const r2 = await dialog(page, 'frA', 't', () => page.evaluate(() => ctRpOpen('frA', 't', { ttOld: window.__ttOld })), { shot: 'P3b' });
  const c2 = await chk(page, 'frA', { dur: durs(tt2) });
  log('P3b', { btn: r2.btn, prevOk: r2.prevOk, v: c2.v.slice(0, 12), nv: c2.v.length, holes: c2.info.holes, offs: c2.info.offs, last: c2.info.last, av: await txt(page, 'frA', ROWS6[0], null, 4), ev: await txt(page, 'frA', ROWS6[1], null, 8), vv: await txt(page, 'frA', ROWS6[2], null, 8) });
  expect.soft(r2.prevOk).toBe(true);
  expect.soft(c2.v).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › P4 Proyectar a medio camino: el reloj avanza, unas filas cumplieron y otra no', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 6, rows: ROWS6 });
  const tt = ROWS6.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  await dialog(page, 'frA', 'p', null, {});
  /* pasan 6 días hábiles: d0 + 5 es ayer; marca cumplido todo lo pasado salvo Concreto de verticales en TS·A3 (no se hizo) */
  const T = await page.evaluate(d0 => wshift(d0, 6), d0);
  await setClock(page, T);
  await page.evaluate(async ([k]) => { const t = todayIso(); for (const x of ctLive()) for (const d of x.days) if (d <= t && !(ctKey(x) === k && ctTag(S.amb.get(x.ambId)) === 'TS·A3')) await __A.ok(x.id, d); }, [ROWS6[2]]);
  await page.waitForTimeout(500);
  const b = await chk(page, 'frA', {});
  const r = await dialog(page, 'frA', 'p', null, { shot: 'P4' });
  const c = await chk(page, 'frA', { off: offs(tt) });
  const d = await page.evaluate(([b, t]) => __A.diff(b, __A.snap(), t), [r.before, T]);
  log('P4', { today: T, btn: r.btn, prevOk: r.prevOk, before: b.v.length, v: c.v.slice(0, 15), nv: c.v.length, holes: c.info.holes, offs: c.info.offs, past: d.past, lost: d.lost, vv: await txt(page, 'frA', ROWS6[2], null, 10), dv: await txt(page, 'frA', ROWS6[3], null, 10), av: await txt(page, 'frA', ROWS6[0], null, 10) });
  expect.soft(r.prevOk).toBe(true);
  expect.soft(d.past, 'nada pasado cambia').toEqual([]);
  expect.soft(d.lost).toEqual([]);
  expect.soft(c.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › P5 Proyectar hasta T3 y luego hasta T8, con domingo y feriado en medio; 8 filas', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 5, rows: ROWS8, hol: ['2026-10-08', '2026-10-20'] });
  expect(await page.evaluate(() => isWork('2026-10-08'))).toBe(false);
  const tt = ROWS8.map((k, i) => [k, i, 1]);
  await tipo(page, 'frA', d0, tt);
  const r1 = await dialog(page, 'frA', 'p', null, { to: 'n3' });
  const c1 = await chk(page, 'frA', { off: offs(tt), dur: durs(tt) });
  const r2 = await dialog(page, 'frA', 'p', null, { to: 'n8', shot: 'P5' });
  const c2 = await chk(page, 'frA', { off: offs(tt), dur: durs(tt) });
  log('P5', { retried: [r1.retried, r2.retried], btn1: r1.btn, btn2: r2.btn, prevOk: [r1.prevOk, r2.prevOk], v1: c1.v.slice(0, 8), v2: c2.v.slice(0, 10), nv2: c2.v.length, holes: c2.info.holes, last: c2.info.last, add: r2.ops.length });
  expect.soft(c1.v).toEqual([]);
  expect.soft(c2.v).toEqual([]);
  expect(errors).toEqual([]);
});

test('casco: Tren motor › P6 tren tipo sin guardar (deducido de lo escrito) con una fila escrita adelantada', async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { d0 } = await armar(page, { nsec: 6, rows: ROWS6 });
  /* el usuario escribe a mano el A1: la fila 3 (Encofrado fondo de viga) la escribe el mismo día que la 2, la 5 dos días */
  const tt = [[ROWS6[0], 0, 1], [ROWS6[1], 1, 1], [ROWS6[2], 2, 1], [ROWS6[3], 2, 1], [ROWS6[4], 4, 1], [ROWS6[5], 5, 2]];
  await tipo(page, 'frA', d0, tt, { save: false });
  const der = await page.evaluate(() => [...ctTtGet('frA').r].map(([k, v]) => [k, v.s, v.d]));
  const r = await dialog(page, 'frA', 'p', null, { shot: 'P6' });
  const c = await chk(page, 'frA', { dur: durs(tt) });
  log('P6', { der, btn: r.btn, prevOk: r.prevOk, v: c.v.slice(0, 12), nv: c.v.length, offs: c.info.offs, holes: c.info.holes });
  expect.soft(c.v.filter(x => !/^DESFASE/.test(x))).toEqual([]);
  expect(errors).toEqual([]);
});
