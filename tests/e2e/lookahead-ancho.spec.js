// Ancho del calendario del Lookahead (dic 2026): los días de las semanas elegidas llenan la pantalla; depende de las semanas y del
// espacio, nunca de los datos; ningún día baja del mínimo. El ambiente es una fila de título y Und/Metrado/Saldo solo salen en «Metrado».
import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.js';

const med = page => page.evaluate(() => {
  const gw = document.querySelector('#gw'), D = [...document.querySelectorAll('#grid th.dh')].map(t => t.getBoundingClientRect().width);
  const r = document.querySelector('#grid tr.ar[data-a]'), H = [...document.querySelectorAll('#grid th.dh')], C = [...r.querySelectorAll('td.d')];
  return { gw: gw.clientWidth, sw: gw.scrollWidth, n: D.length, min: Math.min(...D), max: Math.max(...D),
    des: Math.max(...H.map((h, i) => Math.abs(h.getBoundingClientRect().left - C[i].getBoundingClientRect().left))) };
});
const sem = async (page, n) => { await page.evaluate(n => { U.win = n; saveUI(); render(); }, n); await expect.poll(() => page.locator('#grid th.dh').count()).toBe(n * 6); };

test('lookahead: el calendario llena el ancho según las semanas elegidas y no cambia al filtrar', async ({ page }) => {
  await page.setViewportSize({ width: 1960, height: 950 });
  const errors = await openApp(page, { tab: 'look' });
  await page.evaluate(() => { U.piso = ''; render(); });
  const W = {};
  for (const n of [3, 6, 12]) {
    await sem(page, n); const m = await med(page);
    expect(m.min, `${n} semanas: todos los días miden lo mismo`).toBe(m.max);
    expect(m.des, 'encabezado y días alineados').toBeLessThan(0.6);
    expect(m.min).toBeGreaterThanOrEqual(22);
    if (m.min > 22) expect(Math.abs(m.sw - m.gw), `${n} semanas llenan el ancho`).toBeLessThanOrEqual(1);
    W[n] = m.min;
  }
  expect(W[3]).toBeGreaterThan(W[6]); expect(W[6]).toBeGreaterThan(W[12] - 1); expect(W[6]).toBeGreaterThan(35);
  // filtrar no cambia el ancho
  await sem(page, 6); await page.fill('#fq', 'tarrajeo'); await expect(page.locator('#grid tr[data-a="i0"]')).toHaveCount(0);
  expect((await med(page)).min).toBe(W[6]);
  // otra pantalla: se reacomoda sola; en la laptop, el mínimo y desplazamiento de costado
  await page.setViewportSize({ width: 1366, height: 700 });
  await expect.poll(async () => (await med(page)).gw).toBeLessThan(1400);
  await expect.poll(async () => (await med(page)).min).toBe(22);
  await sem(page, 12); const l = await med(page); expect(l.min).toBe(22); expect(l.sw).toBeGreaterThan(l.gw);
  // Und · Metrado · Saldo solo en «Metrado», con días de 38 px como mínimo
  await expect(page.locator('#grid th.cM')).toHaveCount(0);
  await page.click('#fmode [data-m="metrado"]');
  await expect(page.locator('#grid th.cM')).toHaveCount(1);
  expect((await med(page)).min).toBe(38);
  noErrors(errors, 'ancho del calendario');
});

test('lookahead: el ambiente es una fila de título que sigue a la vista al desplazarse y se edita ahí', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 700 });
  const errors = await openApp(page, { tab: 'look' });
  await page.evaluate(() => { U.piso = ''; U.win = 12; render(); });
  const fila = page.locator('#grid tr[data-ambh="a1"]');
  await expect(fila).toHaveCount(1);
  expect(await page.evaluate(() => { const h = document.querySelector('#grid tr[data-ambh="a1"]'); return S.act.get(h.nextElementSibling.dataset.a).ambId; })).toBe('a1');
  await page.evaluate(() => { document.querySelector('#gw').scrollLeft = 400; });
  await expect(fila.locator('[data-f="name"]')).toBeInViewport();
  await fila.locator('[data-f="name"]').fill('Baño renombrado'); await fila.locator('[data-f="name"]').press('Tab');
  await expect.poll(() => page.evaluate(() => __dbGet('ambientes', 'a1').name)).toBe('Baño renombrado');
  noErrors(errors, 'fila del ambiente');
});
