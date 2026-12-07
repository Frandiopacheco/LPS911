// Casco › Lookahead › Tren tipo (casco-tipo.js, docs/ia/casco.md «Lookahead de Casco nuevo»): armar el tren tipo de un frente como en el
// lookahead clásico (partida + días pintados con clic) y llevarlo a los sectores de un nivel con el metrado de cada sector.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

async function casco(page) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  return openApp(page, { as: 'admin' });
}

test('casco › tren tipo: se arma con clics, filas libres, y continúa a los sectores del nivel con su metrado', async ({ page }) => {
  const errors = await casco(page);
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
  /* un frente con todos los niveles; se parte de un nivel sin nada programado */
  const lv = await page.evaluate(async () => {
    const L = niveles(); await fcol('kfr').doc('frA').set({ name: 'Frente A', code: 'A', color: '#1D9E75', from: L[0].id, to: L[L.length - 1].id, order: 0, cua: {}, vac: 1 });
    const p = L[L.length - 1]; const A = csAmbs(p.id, 'E'); const ids = new Set(A.map(a => a.id));
    const b = db.batch(); for (const x of S.act.values()) if (ids.has(x.ambId)) b.delete(fcol('acts').doc(x.id)); await b.commit();
    U.tab = 'look'; U.lkV = 'tipo'; U.piso = p.id; lkEdit(true); render(); return { id: p.id, n: A.length, codes: A.map(a => a.code) };
  });
  await expect(page.locator('#fview button[data-v="tipo"]')).toHaveClass(/on/);
  await expect.poll(() => page.evaluate(i => [...S.act.values()].filter(x => csAmbs(i, 'E').some(a => a.id === x.ambId)).length, lv.id)).toBe(0);
  /* secuencia típica del catálogo → filas con sus días */
  await page.locator('[data-ktt="tip"]').click();
  await expect.poll(() => page.evaluate(() => kttRows('frA').length)).toBeGreaterThan(5);
  const n0 = await page.evaluate(() => kttRows('frA').length);
  expect(await page.evaluate(() => window.__dbGet('cs_ktr', 'tt_frA').tt)).toBe(true);
  /* fila libre: se escribe y se pintan dos días arrastrando; un clic quita uno */
  await page.locator('#ttw [data-kttf="new"]').fill('Curado de losa');
  await page.locator('#ttw [data-kttf="new"]').press('Enter');
  await expect.poll(() => page.evaluate(() => kttRows('frA').length)).toBe(n0 + 1);
  const row = page.locator(`#ttw tr[data-kttr="${n0}"]`);
  const a = await row.locator('td[data-kttc="9"]').boundingBox(), b = await row.locator('td[data-kttc="10"]').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await page.mouse.up();
  await expect.poll(() => page.evaluate(i => kttRows('frA')[i].d.join(), n0)).toBe('9,10');
  await row.locator('td[data-kttc="10"]').click();
  await expect.poll(() => page.evaluate(i => kttRows('frA')[i].d.join(), n0)).toBe('9');
  /* menú de la fila: duplicar y quitar; Ctrl+Z deshace el cambio del tren tipo */
  await row.locator('[data-ktt^="menu"]').click(); await page.locator('#pop button[data-do="du"]').click();
  await expect.poll(() => page.evaluate(() => kttRows('frA').length)).toBe(n0 + 2);
  await page.locator(`#ttw tr[data-kttr="${n0 + 1}"] [data-ktt^="menu"]`).click(); await page.locator('#pop button[data-do="de"]').click();
  await expect.poll(() => page.evaluate(() => kttRows('frA').length)).toBe(n0 + 1);
  await page.locator('[data-ktt="undo"]').click();
  await expect.poll(() => page.evaluate(() => kttRows('frA').length)).toBe(n0 + 2);
  await page.locator('[data-ktt="undo"]').click();
  await expect.poll(() => page.evaluate(() => kttRows('frA').length)).toBe(n0 + 1);
  /* continuar: una actividad por partida y sector; el sector i empieza i días hábiles después; el metrado viene del sector */
  const plan = await page.evaluate(() => { const f = kttFr(), p = kttLv(f); const P = kttPlan(f, p, kttRows(f.id), 1, kttIni()); return { add: P.add, upd: P.upd, secs: P.secs.map(s => [s.a.code, s.ini]), warn: P.warn.length, ini: kttIni(), rows: kttRows(f.id).filter(r => r.d.length).length }; });
  expect(plan.secs.length).toBe(lv.n);
  expect(plan.add).toBe(lv.n * plan.rows);
  expect(plan.warn).toBeGreaterThan(0);   /* el frente vacía 1 m³/día: avisa, no bloquea */
  page.once('dialog', d => d.accept());
  await page.locator('[data-ktt="go"]').click();
  await expect.poll(() => page.evaluate(i => [...S.act.values()].filter(x => !x.arch && csAmbs(i, 'E').some(a => a.id === x.ambId)).length, lv.id)).toBe(plan.add);
  const chk = await page.evaluate(i => { const A = ctSecs(i, 'E', 'frA'); const R = kttRows('frA'); const t = kttIni(); const of = (a, r) => [...S.act.values()].find(x => x.ambId === a.id && ctKey(x) === r.k);
    const r0 = R[0], rl = R[R.length - 1]; const x0 = of(A[0], r0), x1 = of(A[1], r0), xl = of(A[0], rl); const c = MX.cat.get(r0.cat);
    return { d0: x0.days[0], want0: wshift(t, r0.d[0]) === x0.days[0] || (r0.d[0] === 0 && x0.days[0] === t), d1: x1.days[0] === wshift(x0.days[0], 1), free: xl.trw === rl.k && xl.days[0] === wshift(t, 9), met: x0.metrado || 0, amet: (A[0].met || {})[c.id] || 0, qty: Object.keys(x0.qty || {}).join() === x0.days.join() }; }, lv.id);
  expect(chk.want0).toBe(true); expect(chk.d1).toBe(true); expect(chk.free).toBe(true);
  expect(chk.met).toBe(chk.amet); if (chk.amet) expect(chk.qty).toBe(true);
  /* volver a continuar no cambia nada; Ctrl+Z deshace lo programado */
  await expect(page.locator('[data-ktt="go"]')).toBeDisabled();
  await page.keyboard.press('Control+z');
  await expect.poll(() => page.evaluate(i => [...S.act.values()].filter(x => !x.arch && !x._del && csAmbs(i, 'E').some(a => a.id === x.ambId)).length, lv.id)).toBe(0);
  /* quien solo consulta ve el tren tipo sin poder cambiarlo */
  await page.evaluate(() => { lkEdit(false); });
  await expect(page.locator('#ttw [data-ktt="go"]')).toHaveCount(0);
  await expect(page.locator('#ttw [data-kttf="new"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
