// Regresiones de la auditoría de Casco del 09-12-2026 (Codex, parte 2 · Tren; docs/ia/casco.md «Auditoría del 09-12-2026»).
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

async function casco(page, as = 'admin') {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  return openApp(page, { as });
}
async function cargarEjemplo(page) {
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
}

/* ---------- parte 2: Tren ---------- */
test('auditoría casco: Tren: el nivel escrito manda, lo oculto por el filtro no se borra y archivar un día publicado pasa por el control de cierre', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  await page.evaluate(() => { U.tab = 'look'; U.lkV = 'tren'; render(); });
  const r = await page.evaluate(() => {
    const fid = ctBlocks()[0], rows = ctRows(fid); const out = {};
    /* una fila con sectores en dos niveles el mismo día futuro */
    const row = rows.find(r => ctCands(fid, r).length > 3); const C = ctCands(fid, row);
    const a1 = C[0], lv1 = csSecOf(a1).pisoId, a2 = C.find(a => csSecOf(a).pisoId !== lv1 && a.code === a1.code);
    const tg = ctLvTags(a2)[0];
    /* «T? S9»: sector que no existe en ese nivel → no cae en otro nivel; un nivel solo no vacía la celda */
    out.bad = !!ctParse(tg + ' ZZ9', fid, row, 0, 0).bad; out.solo = !!ctParse(tg, fid, row, 0, 0).bad; out.ok = (ctParse(tg + ' ' + a2.code, fid, row, 0, 0).out || []).map(a => a.id).join() === a2.id;
    let d = wshift(todayIso(), 40); while (!isWork(d)) d = addD(d, 1);
    const ws = ctWS(); wsAdd(ws, fid, row, a1.id, d); wsAdd(ws, fid, row, a2.id, d); apply(wsOps(ws), 'prep');
    out.d = d; out.fid = fid; out.k = row.k; out.lv1 = lv1; out.a1 = a1.id; out.a2 = a2.id; return out;
  });
  expect(r.bad).toBe(true); expect(r.solo).toBe(true); expect(r.ok).toBe(true);
  /* con el nivel 1 elegido arriba, la celda solo «ve» su sector: borrar no toca el del otro nivel */
  const vis = await page.evaluate(o => { U.piso = o.lv1; const ws = ctWS(); const L = wsCell(ws, o.fid, o.k, o.d); L.forEach(y => wsDel(ws, o.fid, o.k, y, o.d)); apply(wsOps(ws), 'borrar'); U.piso = '';
    const has = id => ctLive().some(y => y.ambId === id && (y.days || []).includes(o.d) && ctKey(y) === o.k); return { n: L.length, a1: has(o.a1), a2: has(o.a2) }; }, r);
  expect(vis).toEqual({ n: 1, a1: false, a2: true });
  /* archivar: con el día publicado cuenta como quitarlo (control de cierre); sin publicar, pasa */
  const lk = await page.evaluate(o => { const x = ctLive().find(y => y.ambId === o.a2 && (y.days || []).includes(o.d) && ctKey(y) === o.k); const ops = [arc('acts', x.id)];
    const antes = lockHits(ops, false).length; const pid = pisoOfAmb(x.ambId); DPL.set(o.d + '_' + pid, { date: o.d, pisoId: pid, ids: { [x.id]: null } }); const pub = lockHits(ops, false).length; DPL.delete(o.d + '_' + pid); return { antes, pub }; }, r);
  expect(lk.antes).toBe(0); expect(lk.pub).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('auditoría casco: Tren: cortar y pegar solo saca del origen lo que entra en el destino y lleva la cantidad del día', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  await page.evaluate(() => { U.tab = 'look'; U.lkV = 'tren'; render(); });
  await expect.poll(() => page.evaluate(() => (CT.days || []).length)).toBeGreaterThan(10);
  const r = await page.evaluate(() => {
    const fid = ctBlocks()[0], R = ctRows(fid); const fut = CT.days.filter(d => d > todayIso() && isWork(d)); const dA = fut[3], dB = fut[6], dC = fut[8];
    const r0 = R.findIndex(r => ctCands(fid, r).length > 1), a = ctCands(fid, R[r0])[0], b = ctCands(fid, R[r0 + 1])[0];
    let ws = ctWS(); const x0 = wsAdd(ws, fid, R[r0], a.id, dA), x1 = wsAdd(ws, fid, R[r0 + 1], b.id, dA); apply(wsOps(ws), 'prep');
    const find = (ri, amb) => ctLive().find(y => ctKey(y) === R[ri].k && y.ambId === amb && ctFrOfAct(y) === fid);
    const A = find(r0, a.id), B = find(r0 + 1, b.id);
    /* dos celdas cortadas, pegadas desde la ÚLTIMA fila: la segunda no cabe */
    CT.clip = { fid, cut: true, cells: [{ dr: 0, off: 0, ambId: a.id, src: { k: R[r0].k, d: dA, id: A.id } }, { dr: 1, off: 0, ambId: b.id, src: { k: R[r0 + 1].k, d: dA, id: B.id } }] };
    CT.cur = { fid, ri: R.length - 1, di: CT.days.indexOf(dB) }; ctPaste(0);
    const out = { aSale: !(S.act.get(A.id) || { days: [dA] }).days.includes(dA) || !!(S.act.get(A.id) || {}).arch || !S.act.has(A.id), bQueda: (S.act.get(B.id).days || []).includes(dA) };
    /* misma fila, misma actividad: la cantidad del día viaja con la celda */
    const q0 = { ...(S.act.get(B.id).qty || {}) }; apply([op('acts', B.id, { ...S.act.get(B.id), id: undefined, qty: { ...q0, [dA]: 7 } })], 'qty');
    CT.clip = { fid, cut: true, cells: [{ dr: 0, off: 0, ambId: b.id, src: { k: R[r0 + 1].k, d: dA, id: B.id } }] }; CT.cur = { fid, ri: r0 + 1, di: CT.days.indexOf(dC) }; ctPaste(0);
    const Bn = S.act.get(B.id); out.qty = (Bn.qty || {})[dC]; out.movido = Bn.days.includes(dC) && !Bn.days.includes(dA);
    return out;
  });
  expect(r).toEqual({ aSale: true, bQueda: true, qty: 7, movido: true });
  expect(errors).toEqual([]);
});
