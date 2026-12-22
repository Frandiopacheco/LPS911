import { test, expect } from '@playwright/test';
import { openApp, noErrors, HOY } from './helpers.js';
/* Lookahead etapa 2: días en riesgo (rayados), conteo por semana y «Sin fecha». Regla: docs/ia/lookahead.md */
const D = ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08'];
const act = (id, k, days) => ['acts', id, { ambId: 'a2', sc: 'c1', name: 'Riesgo ' + id, days, qty: {}, order: 100 + k }];
const res = (id, actId, comp, status = 'pend') => ['restr', id, { actId, pisoId: 'p1', type: 'Materiales', desc: 'Falta ' + id, resp: 'X', need: D[0], comp, freed: '', status, sc: 'c1', by: 'x' }];

test('se rayan solo los días hasta el último compromiso; sin compromiso o vencido, todos', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const errors = await openApp(page, { tab: 'look', extra: [
    act('n0', 0, D), act('n1', 1, D), act('n2', 2, D), act('n3', 3, D), act('n4', 4, D), act('n5', 5, D), act('n6', 6, []), act('n7', 7, ['2026-09-29', '2026-09-30', D[0]]),
    res('q1', 'n1', '2026-10-03'), res('q2', 'n2', D[1]), res('q3', 'n3', ''), res('q4a', 'n4', D[0]), res('q4b', 'n4', D[2]), res('q5a', 'n5', D[0], 'lib'), res('q5b', 'n5', '2026-09-30'), res('q7', 'n7', '')] });
  expect(HOY).toBe('2026-10-01');
  await page.evaluate(() => { U.piso = ''; render(); });
  const ray = id => page.evaluate(i => [...document.querySelectorAll(`#grid tr[data-a="${i}"] td.risk`)].map(t => t.dataset.d), id);
  expect(await ray('n0')).toEqual([]); // libre
  expect(await ray('n1')).toEqual([]); // el compromiso llega antes
  expect(await ray('n2')).toEqual(D.slice(0, 2)); // el día del compromiso todavía cuenta
  expect(await ray('n3')).toEqual(D); // sin compromiso
  expect(await ray('n4')).toEqual(D.slice(0, 3)); // manda el último
  expect(await ray('n5')).toEqual(D); // la levantada no cuenta; la otra venció
  expect(await ray('n7')).toEqual([D[0]]); // lo pasado no se raya
  await expect(page.locator('#grid tr[data-a="n2"] td.risk').first()).toHaveAttribute('title', /En riesgo: Falta q2 \(compromiso/);
  // conteo de la semana 59: igual a contarlo sobre las filas a la vista
  const w = await page.evaluate(ds => { const wk = weekDays(U.week + 1); const L = [...document.querySelectorAll('#grid tr.ar[data-a]')];
    const c = s => L.filter(tr => [...tr.querySelectorAll(s)].some(t => wk.includes(t.dataset.d))).length; return { n: c('td.d.on'), r: c('td.risk') }; }, D);
  expect(w.r).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#grid th.wkh small').nth(1)).toHaveText(`${w.n} act. · ${w.r} en riesgo`);
  // al levantar la restricción se llena y el conteo baja solo, sin rehacer el encabezado
  await page.evaluate(() => { window.__th = document.querySelector('#grid thead'); apply([op('restr', 'q3', { ...S.res.get('q3'), status: 'lib', freed: todayIso() })], 'x'); });
  await expect.poll(() => ray('n3')).toEqual([]);
  await expect(page.locator('#grid th.wkh small').nth(1)).toHaveText(`${w.n} act. · ${w.r - 1} en riesgo`);
  expect(await page.evaluate(() => window.__th === document.querySelector('#grid thead'))).toBe(true);
  // Sin fecha: solo las que no tienen ningún día; al ponerle uno, la fila no desaparece
  await expect(page.locator('#fnod')).toContainText(/^Sin fecha \d+$/);
  const n0 = +(await page.locator('#fnod').textContent()).match(/\d+/)[0];
  await page.click('#fnod');
  await expect(page.locator('#grid tr[data-a="n0"]')).toHaveCount(0);
  await expect(page.locator('#grid tr[data-a="n6"]')).toHaveCount(1);
  await page.locator(`#grid tr[data-a="n6"] td.d[data-d="${D[1]}"]`).click();
  await expect.poll(() => page.evaluate(() => __dbGet('acts', 'n6').days.join())).toBe(D[1]);
  await expect(page.locator('#grid tr[data-a="n6"]')).toHaveCount(1);
  await expect(page.locator('#fnod')).toHaveText(`Sin fecha ${n0 - 1}`);
  await page.click('#fnod');
  await expect(page.locator('#grid tr[data-a="n0"]')).toHaveCount(1);
  noErrors(errors, 'riesgo');
});
