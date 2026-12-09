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
  /* «Tren tipo» ya no es una vista (quien la tenía guardada cae en el Tren): se abre en una ventana desde la franja del frente */
  await expect(page.locator('#fview button[data-v="tipo"]')).toHaveCount(0);
  await expect(page.locator('#fview button[data-v="tren"]')).toHaveClass(/on/);
  await page.locator('#trw [data-cttt="frA"]').click();
  await expect(page.locator('#kttov #ttw')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#kttov')).toHaveCount(0);
  await page.locator('#trw [data-cttt="frA"]').click();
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
  const plan = await page.evaluate(() => { const f = kttFr(), p = kttLv(f); const P = kttPlan(f, [p], kttRows(f.id), 1, kttIni(), 0); return { add: P.add, upd: P.upd, secs: P.secs.map(s => [s.a.code, s.ini]), warn: P.warn.length, ini: kttIni(), rows: kttRows(f.id).filter(r => r.d.length).length }; });
  expect(plan.secs.length).toBe(lv.n);
  expect(plan.add).toBe(lv.n * plan.rows);
  expect(plan.warn).toBeGreaterThan(0);   /* el frente vacía 1 m³/día: avisa, no bloquea */
  page.once('dialog', d => d.accept());
  await page.locator('[data-ktt="go"]').click();
  await expect(page.locator('#kttov')).toHaveCount(0);   /* al continuar la ventana se cierra: el resultado queda a la vista en el Tren */
  await page.evaluate(() => kttOpen('frA'));
  await expect.poll(() => page.evaluate(i => [...S.act.values()].filter(x => !x.arch && csAmbs(i, 'E').some(a => a.id === x.ambId)).length, lv.id)).toBe(plan.add);
  const chk = await page.evaluate(i => { const A = ctSecs(i, 'E', 'frA'); const R = kttRows('frA'); const t = kttIni(); const of = (a, r) => [...S.act.values()].find(x => x.ambId === a.id && ctKey(x) === r.k);
    const r0 = R[0], rl = R[R.length - 1]; const x0 = of(A[0], r0), x1 = of(A[1], r0), xl = of(A[0], rl); const c = MX.cat.get(r0.cat);
    return { d0: x0.days[0], want0: wshift(t, r0.d[0]) === x0.days[0] || (r0.d[0] === 0 && x0.days[0] === t), d1: x1.days[0] === wshift(x0.days[0], 1), free: xl.trw === rl.k && xl.days[0] === wshift(t, 9), met: x0.metrado || 0, amet: (A[0].met || {})[c.id] || 0, qty: Object.keys(x0.qty || {}).join() === x0.days.join() }; }, lv.id);
  expect(chk.want0).toBe(true); expect(chk.d1).toBe(true); expect(chk.free).toBe(true);
  expect(chk.met).toBe(chk.amet); if (chk.amet) expect(chk.qty).toBe(true);
  /* metrado: nace con el del plano (mp); si se cambia a mano, la ficha lo dice y «volver al del plano» lo repone; continuar de nuevo no lo pisa */
  const mm = await page.evaluate(async i => { const A = ctSecs(i, 'E', 'frA'); const x = [...S.act.values()].find(y => y.ambId === A[0].id && y.mp > 0); if (!x) return null;
    const o = { ...x, metrado: x.mp + 5 }; delete o.id; apply([op('acts', x.id, o)], 'Metrado a mano'); return { id: x.id, mp: x.mp }; }, lv.id);
  if (mm) {
    await expect.poll(() => page.evaluate(m => S.act.get(m.id).metrado, mm)).toBe(mm.mp + 5);
    expect(await page.evaluate(() => { const f = kttFr(); return kttPlan(f, [kttLv(f)], kttRows(f.id), 1, kttIni(), 0).ops.length; })).toBe(0);
    await page.evaluate(m => ctMetPlano(m.id), mm);
    await expect.poll(() => page.evaluate(m => S.act.get(m.id).metrado, mm)).toBe(mm.mp);
  }
  /* varios niveles: tren continuo; el nivel de arriba sigue al último sector del de abajo, más los días entre niveles */
  const two = await page.evaluate(() => { const f = kttFr(); const L = csFrLv(f); const LV = L.slice(-2).reverse().slice(0, 1).concat(L.slice(-1)).length ? [L[L.length - 2], L[L.length - 1]] : []; const R = kttRows(f.id); const t = kttIni();
    const P0 = kttPlan(f, LV, R, 1, t, 0), P2 = kttPlan(f, LV, R, 1, t, 2); const n1 = ctSecs(LV[0].id, 'E', f.id).length;
    return { lv: P0.lvs.length, secs: P0.secs.length, n1, ok0: P0.lvs[1].ini === wshift(t, n1), ok2: P2.lvs[1].ini === wshift(t, n1 + 2) }; });
  expect(two.lv).toBe(2); expect(two.secs).toBeGreaterThan(two.n1); expect(two.ok0).toBe(true); expect(two.ok2).toBe(true);
  await page.locator('#ttw [data-kttf="lv"]').selectOption({ index: await page.evaluate(() => csFrLv(kttFr()).length - 2) });
  await page.locator('#ttw [data-kttf="to"]').selectOption({ index: 1 });
  await expect(page.locator('[data-ktt="go"]')).toContainText('A 2 niveles');
  await expect(page.locator('#ttw [data-kttf="gap"]')).toBeVisible();
  await page.evaluate(i => { KTT.lv = i; KTT.to = ''; kttRedraw(); }, lv.id);
  /* volver a continuar no cambia nada; Ctrl+Z deshace lo programado */
  await expect(page.locator('[data-ktt="go"]')).toBeDisabled();
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('Control+z');   /* el metrado repuesto */
  await page.keyboard.press('Control+z');   /* el metrado a mano */
  await page.keyboard.press('Control+z');   /* lo programado */
  await expect.poll(() => page.evaluate(i => [...S.act.values()].filter(x => !x.arch && !x._del && csAmbs(i, 'E').some(a => a.id === x.ambId)).length, lv.id)).toBe(0);
  /* quien solo consulta ve el tren tipo sin poder cambiarlo */
  await page.evaluate(() => { lkEdit(false); });
  await expect(page.locator('#kttov #ttw .kttt')).toBeVisible();
  await expect(page.locator('#ttw [data-ktt="go"]')).toHaveCount(0);
  await expect(page.locator('#ttw [data-kttf="new"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
