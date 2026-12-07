// Casco › geometría del DXF de la planta (casco-dxf.js): la lámina del nivel viene de un plano DXF del módulo Planos y de ahí salen
// los ejes, la escala exacta, columnas y caras para pegarse al trazar vigas, y la alineación entre niveles por los cruces de ejes.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';
import { dxfDemo } from './dxf-demo.js';

/* Casco con la obra de ejemplo; dos planos DXF en Planos (techo 3 y techo 4, el mismo dibujo) y la lámina de cada nivel tomada de ellos */
async function preparar(page) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  const errors = await openApp(page, { as: 'admin' });
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
  await page.evaluate(async txt => {
    window.__ST = new Map(); window.plPut = async (p, b) => { window.__ST.set(p, b); }; window.plGet = async p => { const b = window.__ST.get(p); if (!b) throw new Error('404 ' + p); return b; };
    const S = dxfToPx(dxfSheet(dxfParse(txt))); const G = dxfGeoOf(S); const lay = dxfGuess(dxfLayers(dxfGeoF(G)));
    for (const [id, cod, pid, k] of [['EST_E03', 'E03', 'n3', 2], ['EST_E04', 'E04', 'n4', 4]]) {
      const base = `planos/${id}.t/r1`; const z = await dxfGz(JSON.stringify(G), 'application/json'); window.__ST.set(base + '/geo.json.gz', z.b);
      await fcol('plb').doc(id).set({ cod, disc: 'EST', rev: 1, base, W: S.W, H: S.H, Z: 3, T: 1024, mm: S.mm, tipo: 'Planta', tit: 'Encofrado', revs: [],
        dxf: { v: 1, src: S.src, k: S.k, how: S.how, mpp: S.mpp, lay, gz: 1, oz: 0 }, cal: { mpp: S.mpp, rev: 1, dxf: 1 }, ok: { rev: 1, t: 1, by: 'ot@obra', malla: false } }); /* alistados */
      await fcol('laminas').doc('lam' + cod).set({ pisoId: pid, base: true, esp: 'Estructuras', name: 'Encofrado', w: Math.round(S.W / k), h: Math.round(S.H / k), lw: 500, lh: 400, fmt: 'image/webp', nf: 0, nl: 0, rev: 1,
        T: { a: 1, b: 0, e: 0, f: 0 }, aligned: true, plb: { id, cod, disc: 'EST', rev: 1, mpp: S.mpp * k }, order: 1, ts: 1 });
    }
  }, dxfDemo());
  await expect.poll(() => page.evaluate(() => !!(window.__plano && window.__plano.LAM && window.__plano.LAM.get('lamE03') && window.__plano.LAM.get('lamE04') && PLB.get('EST_E04')))).toBe(true);
  await page.evaluate(() => { U.tab = 'planos'; U.csSzV = 'niv'; CSZ.fg = 'E'; CNV.pid = 'n3'; render(); });
  await expect(page.locator('[data-cnvt="viga"]')).toBeVisible({ timeout: 15000 });
  return errors;
}

test('casco DXF: la lámina de un plano DXF da los ejes, la escala exacta, columnas y caras; alinea los niveles por los ejes', async ({ page }) => {
  const errors = await preparar(page);
  await expect.poll(() => page.evaluate(() => csEjesOf(csRefLam(csSzFr(), 'E')).map(e => e.n).join(','))).toBe('A,B,C,D,E,1,2,3');
  const r = await page.evaluate(() => { const ref = csRefLam(csSzFr(), 'E'); const l4 = window.__plano.LAM.get('lamE04'); const E = csEjesOf(ref); const sc = csScale(ref);
    const ab = (E.find(e => e.n === 'B').p[0] - E.find(e => e.n === 'A').p[0]) * sc.mpp; const T = csMap(ref, l4); const d = csDxf(ref);
    return { ref: ref.id, st: sc.st, ab, T, col: d.cnt.col, chico: d.cnt.chico, ln: d.cnt.ln }; });
  expect(r.ref).toBe('lamE03');
  expect(r.st).toBe('dxf'); expect(r.ab).toBeCloseTo(4, 2); /* coordenadas de la lámina redondeadas a 0,1 px */
  expect(r.col).toBe(5); expect(r.chico).toBe(1); expect(r.ln).toBeGreaterThan(2);
  /* tercio central por luz libre (planos-dig.js): los 4 vanos del eje 2 entre caras de columnas, como franja verde de sugerencia; los tercios de eje a eje siguen */
  const ll = await page.evaluate(() => { const ref = csRefLam(csSzFr(), 'E'); const G = csGuides(ref, ref, true); return { L: csThirdsLL(ref).map(t => t.L), ej: csThirdsLL(ref).map(t => t.eje).join(''), g: G.guides.filter(g => g.c === '#1F9D63').length, apo: csDxf(ref).apo.map(a => a.cls).join(','), snap: G.snap.length, sin: csGuides(ref, ref, false).guides.filter(g => g.c === '#1F9D63').length }; });
  expect(ll.L.length).toBe(4); expect(ll.L[0]).toBeCloseTo(3.35, 1); expect(ll.L[1]).toBeCloseTo(3.6, 1); expect(ll.ej).toBe('2222');
  expect(ll.g).toBe(4); expect(ll.sin).toBe(0); expect(ll.apo).toBe('col,col,col,col,col'); expect(ll.snap).toBeGreaterThan(0);
  /* el techo 4 (otro plano DXF, lámina a la mitad de tamaño) queda alineado solo por los cruces de los ejes */
  expect(r.T).toMatchObject({ dxf: 1, n: 15 }); expect(r.T.a).toBeCloseTo(0.5, 2); expect(r.T.b).toBeCloseTo(0, 3);
  await expect(page.locator('#csszsc')).toContainText('Escala exacta del DXF');
  await expect(page.locator('#csszside')).toContainText('Plano vectorial (DXF)');
  await expect(page.locator('#csszside')).toContainText('8 ejes (A, B, C, D, E, 1, 2, 3) · 5 columnas');
  await expect(page.locator('#csszside')).toContainText('Vienen del DXF de la planta');
  await expect(page.locator('[data-cnvt="ejes"]')).toHaveCount(0); /* los ejes no se trazan a mano */
  await expect(page.locator('#csszmap svg path')).toHaveCount(2);
  await page.locator('[data-csz2="dxf"]').uncheck();
  await expect(page.locator('#csszmap svg path')).toHaveCount(0);
  await page.locator('[data-csz2="dxf"]').check();

  /* viga del eje 2: las caras se tocan 2 cm adentro y se pegan a las de las columnas del DXF */
  const g = await page.evaluate(() => { const ref = csRefLam(csSzFr(), 'E'); const lam = csLamOf('n3', 'E'); const X = kvpCross(csEjesOf(ref)); const d = csDxf(lam);
    const C = d.col.map(q => csUnflat(q.p)).map(P => ({ x0: Math.min(...P.map(p => p.x)), x1: Math.max(...P.map(p => p.x)), y: (Math.min(...P.map(p => p.y)) + Math.max(...P.map(p => p.y))) / 2 })).sort((a, b) => a.x0 - b.x0);
    return { a2: X.find(c => c.v === 'A' && c.h === '2'), e2: X.find(c => c.v === 'E' && c.h === '2'), C, cm: 0.02 / d.mpp }; });
  const scr = (x, y) => page.evaluate(([x, y]) => { const h = document.getElementById('csszmap'); const v = h._v; const r = h.getBoundingClientRect(); return { x: r.left + v.x + x * v.z, y: r.top + v.y + y * v.z }; }, [x, y]);
  const tap = async (x, y) => { const q = await scr(x, y); await page.mouse.click(q.x, q.y); };
  await page.locator('[data-cnvt="viga"]').click();
  await tap(g.a2.x + 3, g.a2.y - 3); await tap(g.e2.x - 3, g.e2.y + 3);
  await expect(page.locator('#csszhint')).toContainText('Apoyo en el eje A');
  for (const c of g.C) { await expect(page.locator('#csszhint')).toContainText('Apoyo en el eje'); await tap(c.x0 + g.cm, c.y); await tap(c.x1 - g.cm, c.y); }
  await expect.poll(() => page.evaluate(() => (kvVigas('n3').find(v => v.pl) || {}).cod)).toBe('V-2');
  const V = await page.evaluate(() => kvVigas('n3').find(v => v.pl));
  expect(V.ejes.map(e => [e.n, e.w, e.d])).toEqual([['A', '0.50', '4.00'], ['B', '0.40', '4.00'], ['C', '0.40', '4.00'], ['D', '0.40', '4.00'], ['E', '0.40', '']]);
  expect(V.ejes[0].o).toBe('0.2');
  /* Casco usa los ejes con las correcciones de Alistar (plb.fix) */
  await page.evaluate(() => fcol('plb').doc('EST_E03').update({ fix: { rev: 1, L: [{ id: 'f1', k: 'ejRen', n: 'A', a: 'A1' }] } }));
  await expect.poll(() => page.evaluate(() => csEjesOf(csRefLam(csSzFr(), 'E')).map(e => e.n).join(','))).toBe('A1,B,C,D,E,1,2,3');
  /* un plano DXF sin alistar no se usa: ni ejes ni columnas ni escala ni alineación, y no se puede vincular */
  await page.evaluate(() => fcol('plb').doc('EST_E04').update({ ok: firebase.firestore.FieldValue.delete() }));
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E04').ok)).toBe(false);
  const s = await page.evaluate(async () => { const l4 = window.__plano.LAM.get('lamE04'); let err = '';
    try { await window.__plano.lamFromPlb('n5', 'EST_E04', { quiet: true }); } catch (e) { err = e.message; }
    return { d: csDxf(l4), T: csMap(csRefLam(csSzFr(), 'E'), l4), st: csScale(l4).st, err }; });
  expect(s.d).toBeNull(); expect(s.T).toBeNull(); expect(s.st).not.toBe('dxf'); expect(s.err).toContain('por alistar');
  expect(errors).toEqual([]);
});

test('casco › frentes: con la planta digitalizada el frente toma el contorno del plano y muestra su concreto y encofrado', async ({ page }) => {
  const errors = await preparar(page);
  await page.evaluate(() => { U.csSzV = 'fr'; render(); });
  await page.locator('[data-csz="frnew"]').first().click();
  await page.evaluate(() => { const f = csSzFr(); csFrSet({ from: 'n3', to: 'n4' }); CSZ.ftool = ''; csSzDraw(); return f.id; });
  await expect(page.locator('#csszside')).toContainText('sin digitalizar', { timeout: 15000 });
  await page.evaluate(() => { const p = PLB.get('EST_E03'); return fcol('plb').doc('EST_E03').update({ dg: { rev: 1, t: 1, hp: 3, losa: [{ h: 0.2 }] }, ctn: { rev: 1, P: [0, 0, p.W, 0, p.W, p.H, 0, p.H], H: [], a: 1 } }); });
  await expect(page.locator('#csszside table.cstab')).toContainText('Columnas y placas', { timeout: 15000 });
  const r = await page.evaluate(() => { const l = window.__plano.LAM.get('lamE03'); const D = csDig(l); const all = csDigMet(D, null); const p = PLB.get('EST_E03'); const W = p.W * D.f, H = p.H * D.f;
    return { all, izq: csDigMet(D, [0, 0, W / 2, 0, W / 2, H, 0, H]), der: csDigMet(D, [W / 2, 0, W, 0, W, H, W / 2, H]), A: D.M.A.filter(a => a.cls !== 'mur').length }; });
  expect(r.all.ver.n).toBe(r.A); expect(r.all.ver.n).toBeGreaterThan(0); expect(r.all.ver.conc).toBeGreaterThan(0);
  /* partir la planta en dos no pierde ni duplica: columnas enteras por su centro, vigas por su largo, losas por sus celdas */
  expect(r.izq.ver.n + r.der.ver.n).toBe(r.all.ver.n);
  expect(r.izq.vig.L + r.der.vig.L).toBeCloseTo(r.all.vig.L, 1); expect(r.izq.los.a + r.der.los.a).toBeCloseTo(r.all.los.a, 0);
  await page.locator('[data-csz="frctn"]').click();
  await expect.poll(() => page.evaluate(() => { const c = csFrC(csSzFr(), 'E'); return c && c.pts ? c.pts.length : 0; })).toBe(8);
  await expect(page.locator('#csszside')).toContainText('cubre toda la planta');
  expect(errors).toEqual([]);
});

test('casco › sectorizar: sobre la planta digitalizada la app crea el frente, propone los sectores y calcula su metrado', async ({ page }) => {
  const errors = await preparar(page);
  await page.evaluate(() => { const p = PLB.get('EST_E03'); return fcol('plb').doc('EST_E03').update({ dg: { rev: 1, t: 1, hp: 3, losa: [{ h: 0.2 }] }, ctn: { rev: 1, P: [0, 0, p.W, 0, p.W, p.H, 0, p.H], H: [], a: 1 } }); });
  await page.evaluate(() => { U.csSzV = ''; render(); });
  await expect(page.locator('#csszn [data-cszv="pl"]')).toHaveClass(/on/);
  await page.locator('[data-csa="start"]').click({ timeout: 15000 });
  await expect.poll(() => page.evaluate(() => csFrs().length)).toBe(1);
  await page.locator('[data-csa="n"]').fill('3'); await page.locator('[data-csa="n"]').blur();
  await expect.poll(() => page.evaluate(() => CSZ.v && (CSZ.v.jun || []).length)).toBe(2);
  const r = await page.evaluate(() => { const f = csSzFr(); const E = csSzEval(CSZ.v, f); const D = csDig(csSzLam(CSZ.v, f)); const all = csDigMet(D, null);
    return { n: E.n, hor: E.dig.map(m => m.hor), tot: all.hor, auto: CSZ.v.auto, vert: CSZ.v.jun.every(j => j[0] === j[2]) }; });
  expect(r.n).toBe(3); expect(r.auto).toMatchObject({ crit: 'n', n: 3 });
  expect(r.hor[0] + r.hor[1] + r.hor[2]).toBeCloseTo(r.tot, 0);
  await expect(page.locator('#csszside')).toContainText('Juntas'); await expect(page.locator('#csszside')).toContainText('del plano');
  /* clic en un sector de la tabla: se queda en Sectorizar */
  await page.locator('#csszside [data-cszs="1"]').click();
  await expect(page.locator('#cssz')).toHaveAttribute('data-v', 'pl'); await expect(page.locator('[data-csa="prop"]')).toBeVisible();
  /* por área en planta y pura: dos franjas con juntas dentro de cada una */
  const ar = await page.evaluate(() => { const f = csSzFr(); const E = csSzEval(CSZ.v, f); return E.dig.reduce((s, m) => s + m.los.a + m.vig.fon, 0); });
  await page.locator('[data-csa="crit:area"]').click();
  await expect(page.locator('[data-csa="am"]')).toHaveValue('200');
  await page.evaluate(a => csaPropose({ crit: 'area', am: a / 2 }), ar);   /* la planta de ejemplo es muy chica para escribirlo en la casilla (mínimo 10 m²) */
  await expect.poll(() => page.evaluate(() => CSZ.v.auto && CSZ.v.auto.crit)).toBe('area');
  expect(await page.evaluate(() => csSzEval(CSZ.v, csSzFr()).n)).toBe(2);
  const b = await page.evaluate(() => { const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const W = 400, H = 200, c = 5; const zc = new Int32Array(W * H).fill(1);
    const M = { mpp: 0.01, e0: 0.2, A: [], T: [], Z: [{ i: 0, st: 'ok', tp: 'los', h: 0.2, a: 200 }], geo: { x0: 0, y0: 0, c, W, H, zc } };
    const R = csaAuto(M, rc(0, 0, W * c, H * c), { dir: 'b', crit: 'n', n: 6, by: 'area' }); const C = csaClip(rc(0, 0, 100, 100), 1, 20, 60);
    return { N: R.N, bc: R.bc.map(Math.round), cuts: R.bands.map(x => x.cuts.map(Math.round)), mainV: R.mainV, clipY: [Math.min(...C.filter((_, i) => i % 2)), Math.max(...C.filter((_, i) => i % 2))] }; });
  /* las juntas de cada franja llegan solo hasta la junta entre franjas: 6 sectores, no 6 tiras partidas de más */
  expect(await page.evaluate(() => csgPieces(csUnflat([0, 0, 2000, 0, 2000, 1000, 0, 1000]), [[-2, 500, 2002, 500], [667, -2, 667, 500], [1400, -2, 1400, 500], [600, 500, 600, 1002], [1333, 500, 1333, 1002]]).length)).toBe(6);
  expect(b.cuts[0]).toEqual(b.cuts[1]); /* misma posición arriba y abajo: la junta sigue de largo */
  expect(b.mainV).toBe(true); expect(b.N).toBe(6); expect(b.bc.length).toBe(1); expect(Math.abs(b.bc[0] - 500)).toBeLessThanOrEqual(10);
  expect(b.cuts.map(c => c.length)).toEqual([2, 2]); expect(Math.abs(b.cuts[0][0] - 667)).toBeLessThanOrEqual(15); expect(b.clipY).toEqual([20, 60]);
  /* E.060 6.4.5: una junta paralela a una viga, a menos de 2 anchos de su cara, se cuenta como «muy cerca» */
  const q = await page.evaluate(() => { const M = { mpp: 0.01, A: [], T: [{ st: 'ok', a: [100, 0], b: [100, 500], sec: { b: 0.3, h: 0.6 } }] }; return [csaQ(M, null, true, 130).cer, csaQ(M, null, true, 200).cer, csaQ(M, null, false, 250).cer]; });
  expect(q).toEqual([1, 0, 0]);
  /* E.060 6.4.4 en losas, placas y voladizos: la maciza se revisa siempre; la aligerada solo si la junta corta las viguetas; sin tipo no se revisa y se cuenta aparte */
  const q2 = await page.evaluate(() => { const zc = new Int32Array(60 * 30).fill(1); const geo = { x0: 0, y0: 0, c: 10, W: 60, H: 30, res: 0.05, zc, Z: [{ i: 0, a: 20, x: 300, y: 150, bb: [0, 0, 600, 300], n: 1 }] };
    const mk = (arm, extra) => ({ mpp: 0.01, A: [], T: [], geo, Z: [{ i: 0, st: 'ok', tp: 'los', bb: [0, 0, 600, 300], arm }], ...(extra || {}) }); const f = (M, v, s) => { const r = csaQ(M, null, v, s, null, true); return [r.lg, r.lb, r.sd, r.apo, r.vol, r.viol, r.F.length].join(); };
    const pla = { cls: 'pla', p: [280, 100, 320, 100, 320, 200, 280, 200] }; const vol = { st: 'ok', vol: 1, a: [0, 150], b: [600, 150], P: [0, 140, 600, 140, 600, 160, 0, 160] };
    const L0 = dxfLosas(JSON.parse(JSON.stringify({ ...geo, zc: [] })) && { ...geo, Z: [{ ...geo.Z[0] }] }, { arm0: 'maciza', fixL: [] }).Z[0].arm; const L1 = dxfLosas({ ...geo, Z: [{ ...geo.Z[0] }] }, { arm0: 'aligerada', fixL: [{ k: 'lsArm', x: 300, y: 150, a: 'av', id: 'f1' }] }).Z[0].arm; const L2 = dxfLosas({ ...geo, Z: [{ ...geo.Z[0] }] }, { fixL: [] }).Z[0].arm;
    return { mc: f(mk('mac'), true, 300), mb: f(mk('mac'), true, 60), ahc: f(mk('ah'), true, 60), ahp: f(mk('ah'), false, 30), avp: f(mk('av'), true, 60), sd: f(mk(''), true, 60), pla: f(mk('mac', { A: [pla] }), true, 300), vol: f(mk('mac', { T: [vol] }), true, 300), L0, L1, L2 }; });
  expect(q2).toEqual({ mc: '1,0,0,0,0,0,0', mb: '0,1,0,0,0,1,1', ahc: '0,1,0,0,0,1,1', ahp: '0,0,0,0,0,0,0', avp: '0,0,0,0,0,0,0', sd: '0,0,1,0,0,0,0', pla: '1,0,0,1,0,1,1', vol: '1,0,0,0,1,1,1', L0: 'mac', L1: 'av', L2: '' });
  /* elegir una junta que incumple pinta en rojo lo que falla, sin romper el plano (las formas rojas llevan su rótulo) */
  expect(await page.evaluate(() => { const X = csaCtx(); const P = X.C.pts.map(v => v / X.D.f); const J = CSZ.v.jun, J0 = J; let i = J.findIndex(j => { const vt = csaVert(j); return csaQ(X.D.M, P, vt, (vt ? j[0] : j[1]) / X.D.f, csaRg(j, X.D.f)).viol > 0; });
    if (i < 0) { const A = X.D.M.A.find(a => a.cls === 'col'); CSZ.v.jun = csaMove(J, 0, (csaVert(J[0]) ? A.p[0] + 1 : A.p[1] + 1) * X.D.f); i = 0; }
    CSZ.sel = { k: 'j', i }; csaDraw(); const n = document.getElementById('csszmap')._o.shapes.filter(s => /^x\d/.test(s.id)).length; CSZ.sel = null; CSZ.v.jun = J0; csaDraw(); return n > 0; })).toBe(true);
  /* partir solo un sector: al elegirlo aparece el botón, queda un sector más y Ctrl+Z lo devuelve */
  const nS = await page.evaluate(() => { CSZ.sel = { k: 's', i: 0 }; csaDraw(); return csSzSectors(CSZ.v, csSzFr()).length; });
  await page.locator('[data-csa="cut:0"]').click();
  await expect.poll(() => page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).length)).toBe(nS + 1);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).length)).toBe(nS);
  await page.evaluate(() => { CSZ.sel = null; csaDraw(); });
  /* unir dos sectores vecinos: Ctrl+clic en la tabla elige el segundo, «Unir» quita la junta entre ellos y Ctrl+Z la devuelve */
  await page.evaluate(() => { CSZ.sel = null; csaDraw(); });
  const jn = await page.evaluate(() => { const f = csSzFr(), L = csSzSectors(CSZ.v, f); const ar = P => { let a = 0; for (let q = 0, j = P.length - 1; q < P.length; j = q++) a += P[j].x * P[q].y - P[q].x * P[j].y; return Math.abs(a) / 2; };
    for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) for (let q = 0; q < CSZ.v.jun.length; q++) { const R = csSzSectors({ ...CSZ.v, jun: CSZ.v.jun.filter((_, z) => z !== q), ord: null }, f); if (R.length === L.length - 1 && R.some(r => Math.abs(ar(r.P) - ar(L[i].P) - ar(L[k].P)) < 3)) return { i, k, n: L.length }; } return null; });
  expect(jn).not.toBeNull();
  await page.locator(`[data-cszs="${jn.i}"] td`).nth(2).click();
  await page.locator(`[data-cszs="${jn.k}"] td`).nth(2).click({ modifiers: ['Control'] });
  await expect(page.locator('[data-csa="join"]')).toContainText('Unir');
  await page.locator('[data-csa="join"]').click();
  await expect.poll(() => page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).length)).toBe(jn.n - 1);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).length)).toBe(jn.n);
  /* «Ver en el plano» cambia el número de cada sector sin tocar la propuesta */
  const jv0 = await page.evaluate(() => JSON.stringify(CSZ.v.jun));
  await page.locator('[data-csa="lbl:e"]').click();
  expect(await page.evaluate(() => document.getElementById('csszmap')._o.shapes.find(s => s.id === 's0').label)).toContain('m² enc.');
  await page.locator('[data-csa="lbl:a"]').click();
  expect(await page.evaluate(() => document.getElementById('csszmap')._o.shapes.find(s => s.id === 's0').label)).toMatch(/m²$/);
  expect(await page.evaluate(() => JSON.stringify(CSZ.v.jun))).toBe(jv0);
  await page.evaluate(() => { CSA.lbl = ''; csaDraw(); });
  /* el semáforo explica: al tocar un indicador se abre qué mide, qué pasa aquí y cómo corregir; sigue abierto al redibujar */
  await page.locator('tr.cssemr[data-sem="I1"]').click();
  await expect(page.locator('tr.cssemr[data-sem="I1"] + tr.cssemx')).toContainText('Qué mide');
  await expect(page.locator('tr.cssemr[data-sem="I1"] + tr.cssemx')).toContainText(await page.evaluate(() => csSzSectors(CSZ.v, csSzFr())[0].n));
  await page.evaluate(() => csaDraw());
  await expect(page.locator('tr.cssemr[data-sem="I1"] + tr.cssemx')).toBeVisible();
  for (const id of ['I2', 'I3', 'I4', 'I5', 'I6']) { await page.locator(`tr.cssemr[data-sem="${id}"]`).click(); await expect(page.locator(`tr.cssemr[data-sem="${id}"] + tr.cssemx`)).toContainText('Aquí'); }
  await expect(page.locator('tr.cssemr[data-sem="I1"] + tr.cssemx')).toBeHidden();
  await page.locator('tr.cssemr[data-sem="I6"]').click();
  /* Exportar: el DXF sale en metros con sus capas, un polígono por sector y una línea por junta */
  await page.locator('[data-csa="exp"]').click();
  await expect(page.locator('#pop button')).toHaveCount(2);
  await page.keyboard.press('Escape');
  const dx = await page.evaluate(() => { const R = csxData(); const d = csxDxfText(R); const F = R.FR.find(q => q.f.id === CSZ.fr);
    return { sec: F.sec.length, jun: F.J.length, fr: R.FR.length, org: d.org, txt: d.txt, n0: F.sec[0].n, ar: F.dig.reduce((a, m) => a + m.los.a + m.vig.fon, 0), tot: F.tot.los.a + F.tot.vig.fon }; });
  expect(dx.sec).toBeGreaterThan(1);
  expect(dx.txt.endsWith('EOF\r\n')).toBe(true);
  expect(/[^\x00-\x7F]/.test(dx.txt)).toBe(false);
  const cnt = re => (dx.txt.match(re) || []).length;
  expect(cnt(/\r\nPOLYLINE\r\n8\r\nCSZ-SECTOR\r\n/g)).toBeGreaterThanOrEqual(dx.sec);
  expect(cnt(/\r\nLINE\r\n8\r\nCSZ-JUNTA\r\n/g)).toBeGreaterThanOrEqual(dx.jun);
  expect(cnt(/\r\nPOLYLINE\r\n8\r\nCSZ-FRENTE\r\n/g)).toBe(dx.fr);
  expect(dx.txt).toContain(dx.n0 + ' - ');
  expect(cnt(/\r\nLAYER\r\n2\r\nPLANO-/g)).toBeGreaterThan(0);   /* el dibujo del plano original va de fondo */
  expect(cnt(/\r\n8\r\nPLANO-/g)).toBeGreaterThan(10);
  expect(Math.abs(dx.ar - dx.tot)).toBeLessThan(0.5);
  /* ya no hay «Equilibrar»: lo da el criterio; y cada frente muestra su área efectiva en su botón */
  await expect(page.locator('[data-csa^="by:"]')).toHaveCount(0);
  expect(await page.evaluate(() => [csaBy('cap'), csaBy('area'), csaBy('n')])).toEqual(['conc', 'area', 'amb']);
  await expect(page.locator('[data-cszf] .csfra').first()).toHaveText(/\d m²$/);
  /* huecos por sector: una zona marcada como escalera dentro del sector se cuenta aparte y no entra en el m² */
  expect(await page.evaluate(() => { const zc = new Int32Array(60 * 30).fill(1); for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) zc[j * 60 + i] = 2; const M = { mpp: 0.01, geo: { x0: 0, y0: 0, c: 10, W: 60, H: 30, zc }, Z: [{ i: 0, st: 'ok', tp: 'los' }, { i: 1, st: 'ok', tp: 'esc' }] }; return [Math.round(csaVoid({ M, f: 1 }, [0, 0, 600, 0, 600, 300, 0, 300]) * 100) / 100, csaVoid({ M, f: 1 }, [300, 0, 600, 0, 600, 300, 300, 300])]; })).toEqual([1, 0]);
  await expect(page.locator('[data-csaj="0"] .csaver')).toHaveText(/Cumple 6\.4\.4 y 6\.4\.5|Consultar al proyectista/);
  /* por vaciado: la capacidad manda el número de sectores */
  await page.locator('[data-csa="crit:cap"]').click();
  const cap = Math.max(0.5, Math.round(r.tot / 2 * 10) / 10 + 0.3);
  await page.locator('[data-csa="vac"]').fill(String(cap)); await page.locator('[data-csa="vac"]').blur();
  await expect.poll(() => page.evaluate(() => CSZ.v.auto && CSZ.v.auto.crit)).toBe('cap');
  const c = await page.evaluate(() => { const f = csSzFr(); const E = csSzEval(CSZ.v, f); return { n: E.n, mx: Math.max(...E.dig.map(m => m.hor)), vac: f.vac }; });
  expect(c.n).toBeGreaterThanOrEqual(2); expect(c.mx).toBeLessThanOrEqual(c.vac * 1.05);
  /* nombre propio de un sector: se guarda en la alternativa y Ctrl+Z lo quita */
  page.once('dialog', d => d.accept('Torre 1'));
  await page.locator('[data-csa="ren:0"]').click();
  await expect.poll(() => page.evaluate(() => csSzSectors(CSZ.v, csSzFr())[0].n)).toBe('Torre 1');
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csSzSectors(CSZ.v, csSzFr())[0].n)).not.toBe('Torre 1');
  /* escribir el nombre de otro sector: los dos intercambian nombre en un solo paso */
  const nn = await page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).slice(0, 2).map(x => x.n));
  page.once('dialog', d => d.accept(nn[1]));
  await page.locator('[data-csa="ren:0"]').click();
  await expect.poll(() => page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).slice(0, 2).map(x => x.n).join())).toBe(nn[1] + ',' + nn[0]);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csSzSectors(CSZ.v, csSzFr()).slice(0, 2).map(x => x.n).join())).toBe(nn.join());
  /* mover una junta arrastrando su barra: una sola manija, queda donde se suelta (sin «Acomodar») y el balance de la alternativa está a la vista */
  await expect(page.locator('#csabal')).toContainText('techo');
  await page.locator('[data-csaj="0"] td').nth(1).click();
  await expect(page.locator('#csszmap .pvh')).toHaveCount(1);
  /* con la junta elegida: guías verdes del tercio central de las vigas que cruza y puntos donde se pega (1/3, 1/2 y 2/3 de cada luz) */
  const tg = await page.evaluate(() => { const o = document.getElementById('csszmap')._o; return { g: (o.guides || []).length, s: (o.snapPts || []).length }; });
  expect(tg.g).toBeGreaterThan(0); expect(tg.s).toBe(tg.g * 3);
  await page.locator('[data-csa="snap"]').uncheck();
  const j0 = await page.evaluate(() => CSZ.v.jun[0].join()); const jb = await page.locator('#csszmap .pvh').boundingBox();
  const jv = await page.evaluate(() => csaVert(CSZ.v.jun[0]));
  await page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2); await page.mouse.down(); await page.mouse.move(jb.x + jb.width / 2 + (jv ? 30 : 0), jb.y + jb.height / 2 + (jv ? 0 : 30), { steps: 5 }); await page.mouse.up();
  await expect.poll(() => page.evaluate(() => CSZ.v.jun[0].join())).not.toBe(j0);
  expect(await page.evaluate(() => { const j = CSZ.v.jun[0]; return csaVert(j) ? j[0] === j[2] : j[1] === j[3]; })).toBe(true);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => CSZ.v.jun[0].join())).toBe(j0);
  await page.evaluate(() => { CSA.snap = true; CSZ.sel = null; csaDraw(); });
  /* ajustar el frente: solo las caras (sin esquinas); al mover una, se guarda el contorno y se vuelve a proponer */
  await page.locator('[data-csa="adj"]').click();
  const h = await page.evaluate(() => { const host = document.getElementById('csszmap'); return { n: host._hL.length, faces: host._hL.every(x => x.face), pts: csFrC(csSzFr(), 'E').pts.slice() }; });
  expect(h.n).toBeGreaterThanOrEqual(4); expect(h.faces).toBe(true);
  await page.evaluate(() => { const host = document.getElementById('csszmap'); const C = csFrC(csSzFr(), 'E'); const P = C.pts.slice(); const mx = Math.max(...P.filter((_, i) => i % 2 === 0)); host._o.onEdit(P.map((v, i) => i % 2 === 0 && v === mx ? v - 20 : v)); });
  const h2 = await page.evaluate(() => ({ pts: csFrC(csSzFr(), 'E').pts, n: csSzEval(CSZ.v, csSzFr()).n }));
  expect(Math.max(...h2.pts.filter((_, i) => i % 2 === 0))).toBe(Math.max(...h.pts.filter((_, i) => i % 2 === 0)) - 20); expect(h2.n).toBeGreaterThanOrEqual(2);
  /* Ctrl+Z devuelve el contorno (y la propuesta que se rehízo con él) */
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csFrC(csSzFr(), 'E').pts.join())).toBe(h.pts.join());
  /* arrastrar de verdad la barra de una cara: se traslada sin torcer la forma (los bordes rectos siguen rectos) */
  const orto = () => page.evaluate(() => { const P = csFrC(csSzFr(), 'E').pts; let n = 0; for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length; if (Math.abs(P[i] - P[j]) < 0.2 || Math.abs(P[i + 1] - P[j + 1]) < 0.2) n++; } return n + '/' + P.length / 2; });
  const o0 = await orto(); const hb = await page.locator('#csszmap .pvh').first().boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2 + 43, hb.y + hb.height / 2 + 43, { steps: 5 }); await page.mouse.up();
  await expect.poll(() => page.evaluate(() => csFrC(csSzFr(), 'E').pts.join())).not.toBe(h.pts.join());
  expect(await orto()).toBe(o0);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csFrC(csSzFr(), 'E').pts.join())).toBe(h.pts.join());
  await expect(page.locator('[data-csa="snap"]')).toBeChecked();
  /* pegado: al soltar la cara cerca de la esquina de una columna o viga, queda exactamente en su coordenada */
  const sn = await page.evaluate(() => { const host = document.getElementById('csszmap'); const SP = host._o.snapPts; const hl = host._hL[0]; const r = host.querySelector('.pvh').getBoundingClientRect(); const ver = /fv/.test(hl.cls); const z = host._v.z;
    const cur = ver ? hl.x : hl.y; const c = [...new Set(SP.map(p => Math.round((ver ? p.x : p.y) * 10) / 10))].filter(v => Math.abs(v - cur) > 20 / z && Math.abs(v - cur) < 700 / z).sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur))[0];
    return { n: SP.length, ver, x: r.x + r.width / 2, y: r.y + r.height / 2, d: (c - cur) * z, c }; });
  expect(sn.n).toBeGreaterThan(4); expect(sn.c).toBeDefined();
  await page.mouse.move(sn.x, sn.y); await page.mouse.down(); await page.mouse.move(sn.x + (sn.ver ? sn.d + 5 : 0), sn.y + (sn.ver ? 0 : sn.d + 5), { steps: 5 }); await page.mouse.up();
  await expect.poll(() => page.evaluate(ver => { const host = document.getElementById('csszmap'); const S = new Set(host._o.snapPts.map(p => Math.round((ver ? p.x : p.y) * 10) / 10)); const hl = host._hL[0]; const v = Math.round((ver ? hl.x : hl.y) * 10) / 10; return v !== 0 && S.has(v); }, sn.ver)).toBe(true);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Escape');
  /* sectores por nivel: en otro nivel del frente no hay nada hasta copiarlo; la copia es propia de ese nivel */
  const lv = await page.evaluate(async () => { const f = csSzFr(); const src = csaCtx().ref; const dst = (csFrLv(f).find(p => p.id !== src && csLamOf(p.id, 'E')) || {}).id; const nj = CSZ.v.jun.length; const srcPts = csFrCL(f, src).pts.join();
    U.piso = dst; render(); await new Promise(r => setTimeout(r, 50)); const X = csaCtx(); const before = { ref: X.ref, c: !!X.C, v: !!csSzCur(csSzFr()) };
    await csaCopy(src); const f2 = csSzFr(); const a = { c: !!csFrCL(f2, dst), lv: CSZ.v && CSZ.v.lv, nj: CSZ.v ? CSZ.v.jun.length : -1 };
    csSzEdit(x => { x.jun = x.jun.slice(0, 1); }); if (CSZ.dirty) csSzSave(true);
    U.piso = src; render(); await new Promise(r => setTimeout(r, 50)); csaCtx(); const v = csSzCur(csSzFr());
    return { dst, src, before, a, nj, back: { lv: v.lv || '', nj: v.jun.length, same: csFrCL(csSzFr(), src).pts.join() === srcPts } }; });
  expect(lv.before).toEqual({ ref: lv.dst, c: false, v: false });
  expect(lv.a).toEqual({ c: true, lv: lv.dst, nj: lv.nj });
  expect(lv.back).toEqual({ lv: '', nj: lv.nj, same: true });
  /* frente nuevo con un rectángulo */
  await page.locator('[data-csa="neu"]').click(); await page.locator('#pop [data-do="r"]').click();
  await expect(page.locator('#csszmap')).toHaveClass(/csadraw/);
  await page.evaluate(() => document.getElementById('csszmap')._o.onDrawn([10, 10, 60, 10, 60, 40, 10, 40]));
  await expect.poll(() => page.evaluate(() => csFrs().length)).toBe(2);
  expect(await page.evaluate(() => { const f = csSzFr(); return f.code + '|' + csFrC(f, 'E').pts.length; })).toBe('B|8');
  /* redibujar el contorno punto a punto (para dejar fuera una esquina) y deshacer */
  await page.locator('[data-csa="redo"]').click();
  await page.evaluate(() => { const o = () => document.getElementById('csszmap')._o; for (const p of [[10, 10], [60, 10], [60, 25], [40, 25], [40, 40], [10, 40]]) o().onPoly({ x: p[0], y: p[1] }); o().onPolyClose(); });
  expect(await page.evaluate(() => csFrC(csSzFr(), 'E').pts.length)).toBe(12);
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(() => csFrC(csSzFr(), 'E').pts.length)).toBe(8);
  expect(errors).toEqual([]);
});

test('casco › sectorizar: «Copiar a los demás niveles» lleva los sectores aplicados a los niveles vacíos del frente, sin tocar los que ya tienen', async ({ page }) => {
  const errors = await preparar(page);
  await page.evaluate(() => { const p = PLB.get('EST_E03'); return fcol('plb').doc('EST_E03').update({ dg: { rev: 1, t: 1, hp: 3, losa: [{ h: 0.2 }] }, ctn: { rev: 1, P: [0, 0, p.W, 0, p.W, p.H, 0, p.H], H: [], a: 1 } }); });
  /* la obra de ejemplo trae sectores en todos los niveles: se dejan solo los del nivel 3 para tener niveles vacíos */
  await page.evaluate(async () => { for (const a of [...S.amb.values()]) { const s = csSecOf(a); if (s && s.pisoId !== 'n3') await fcol('ambientes').doc(a.id).delete(); } });
  await expect.poll(() => page.evaluate(() => [...S.amb.values()].every(a => (csSecOf(a) || {}).pisoId === 'n3'))).toBe(true);
  await page.evaluate(() => { U.csSzV = ''; U.piso = 'n3'; render(); });
  await page.locator('[data-csa="start"]').click({ timeout: 15000 });
  await expect.poll(() => page.evaluate(() => csFrs().length)).toBe(1);
  await page.locator('[data-csa="n"]').fill('3'); await page.locator('[data-csa="n"]').blur();
  await expect.poll(() => page.evaluate(() => CSZ.v && (CSZ.v.jun || []).length)).toBe(2);
  page.on('dialog', d => d.accept());
  await expect(page.locator('[data-csa="many"]')).toHaveCount(0);   /* antes de aplicar no se ofrece */
  await page.locator('[data-csa="apply"]').click();
  const fid = await page.evaluate(() => csSzFr().id);
  await expect(page.locator('[data-csa="many"]')).toBeVisible();
  const antes = await page.evaluate(f => ({ lv: csFrLv(KFR.get(f)).filter(p => !isZG(p)).map(p => p.id), src: ctSecs('n3', 'E', f).map(a => [a.code, JSON.stringify(a.met || {})]), acts: S.act.size }), fid);
  expect(antes.lv.length).toBeGreaterThan(2);
  await page.locator('[data-csa="many"]').click();
  await expect.poll(() => page.evaluate(f => csFrLv(KFR.get(f)).filter(p => !isZG(p)).every(p => ctSecs(p.id, 'E', f).length >= 3), fid), { timeout: 20000 }).toBe(true);
  const r = await page.evaluate(f => { const F = KFR.get(f); const o = csFrLv(F).filter(p => !isZG(p) && p.id !== 'n3')[0]; const A = ctSecs(o.id, 'E', f);
    return { codes: A.map(a => a.code).join(), met: A.some(a => Object.values(a.met || {}).some(v => v > 0)), cl: !!(csFrCL(F, o.id) && csFrCL(F, o.id).pts), src: ctSecs('n3', 'E', f).map(a => [a.code, JSON.stringify(a.met || {})]), acts: S.act.size, piso: U.piso }; }, fid);
  expect(r.codes).toBe(antes.src.slice(0, 3).map(x => x[0]).join());   /* mismos nombres de sector */
  expect(r.met).toBe(true);                                /* con metrado */
  expect(r.cl).toBe(true);                                 /* el nivel tiene su contorno */
  expect(r.src).toEqual(antes.src);                        /* el nivel de origen no cambió */
  expect(r.acts).toBe(antes.acts);                         /* lo programado no cambia */
  expect(r.piso).toBe('n3');                               /* vuelve al nivel donde estabas */
  await expect(page.locator('[data-csa="many"]')).toHaveCount(0);   /* ya no quedan niveles vacíos */
  expect(errors).toEqual([]);
});
