// Regresiones de la auditoría de Casco del 09-12-2026 (Codex, parte 4 · Metrados; docs/ia/casco.md «Auditoría del 09-12-2026»).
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

test('auditoría casco: Metrados: coma decimal, viga que vuelve al mismo sector, banda sin sector, apoyos montados y dos editores en filas distintas', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  await page.evaluate(() => { U.tab = 'met'; render(); });
  await expect.poll(() => page.evaluate(() => typeof KM !== 'undefined' && KM.ok)).toBe(true);
  const r = await page.evaluate(() => {
    const out = {}; const P = kmP();
    /* altura con coma = con punto */
    const T = { cl: 'col', b: '0.30', h: '0.60', hv: '0.50' }; const f = al => { const o = { err: [], vv: 0 }; try { kmVert(o, T, { al, sec: 's', n: '4' }, P, 4); } catch (e) { o.err.push(String(e)); } return o.err.join('|'); };
    out.coma = f('2,80') === f('2.80') && !/altura/.test(f('2,80'));
    /* S1–S2–S1: el concreto por sector suma el total de la viga, una sola vez */
    const base = { id: 'v1', cod: 'V-1', b: '0.30', h: '0.60', losa: '0.20', rec: '0.04', lmax: '', ejes: [{ n: 'A', w: '0.30', d: '10.30' }, { n: 'B', w: '0.30', d: '' }], tramos: [{ est: '' }], corr: [], bas: [], jun: [{ ref: 'A', dx: '3.15' }, { ref: 'A', dx: '7.15' }], sec: ['S1', 'S2', 'S1'] };
    const R = kvCalc(base, P, null); out.secs = R.secs.join(); const tot = R.secs.reduce((s, n) => s + R.S[n].conc, 0); out.conc = Math.round(tot * 100) / 100;
    /* trazada en el plano con una banda sin sector: no se llama S2 */
    const R2 = kvCalc({ ...base, pl: { ref: 'x' }, sec: ['S1', '', 'S3'] }, P, null); out.nosec = R2.names[1];
    /* apoyos montados: aviso y nada negativo */
    const R3 = kvCalc({ ...base, jun: [], sec: ['S1'], ejes: [{ n: 'A', w: '0.50', d: '0.40' }, { n: 'B', w: '0.50', d: '' }] }, P, null); out.neg = R3.S.S1.conc < 0 || R3.S.S1.ef1 < 0; out.warn = R3.warn.some(w => /superponen/.test(w));
    /* dos editores: yo cambié la fila 1; el otro, la 2, y agregó la 3 */
    const b = [{ id: 'r1', lu: '4' }, { id: 'r2', lu: '5' }];
    out.merge = kmMerge([{ id: 'r1', lu: '6' }, { id: 'r2', lu: '5' }], [{ id: 'r1', lu: '4' }, { id: 'r2', lu: '7' }, { id: 'r3', lu: '9' }], b).map(x => x.id + ':' + x.lu).join();
    return out;
  });
  expect(r.coma).toBe(true);
  expect(r.secs).toBe('S1,S2'); expect(r.conc).toBe(1.2);
  expect(r.nosec).toBe('(sin sector)');
  expect(r.neg).toBe(false); expect(r.warn).toBe(true);
  expect(r.merge).toBe('r1:6,r2:7,r3:9');
  expect(errors).toEqual([]);
});
