import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.js';
/* Lookahead etapa 3: subcontratistas por ambiente y día, y ambientes plegables. Regla: docs/ia/lookahead.md */
const D = ['2026-10-12', '2026-10-13', '2026-10-14'];
const act = (id, k, sc, days) => ['acts', id, { ambId: 'a2', sc, name: 'Etapa ' + id, days, qty: {}, order: 100 + k }];
const extra = [act('v1', 1, 'c1', [D[0], D[1]]), act('v2', 2, 'c1', [D[0]]), act('v3', 3, 'c2', [D[1]]), act('v4', 4, 'c3', [D[1]])];
const num = (page, d) => page.evaluate(d => document.querySelector(`#grid [data-adn="a2|${d}"]`)?.textContent || '', d);

test('el ambiente cuenta subcontratistas distintos por día, a todos aunque se filtre uno', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const errors = await openApp(page, { tab: 'look', extra });
  await page.evaluate(() => { U.piso = ''; render(); });
  const ver = async () => { expect(await num(page, D[0])).toBe('1'); expect(await num(page, D[1])).toBe('3'); expect(await num(page, D[2])).toBe(''); };
  await ver(); // dos actividades del mismo SC cuentan una vez
  await page.evaluate(() => { U.sc = 'c1'; render(); });
  await expect(page.locator('#grid tr[data-a="v3"]')).toHaveCount(0);
  await ver();
  await page.click(`#grid [data-adn="a2|${D[1]}"]`);
  await expect(page.locator('#pop .adl > div')).toHaveCount(3);
  await expect(page.locator('#pop')).toContainText('Etapa v4');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { U.sc = ''; render(); });
  // cambia al reprogramar
  await page.evaluate(d => apply([op('acts', 'v4', { ...S.act.get('v4'), days: [d] })], 'x'), D[2]);
  await expect.poll(() => num(page, D[1])).toBe('2'); await expect.poll(() => num(page, D[2])).toBe('1');
  // los números caen en la columna de su día
  expect(await page.evaluate(d => { const a = document.querySelector(`#grid [data-adn="a2|${d}"]`).closest('td').getBoundingClientRect(), b = document.querySelector(`#grid th[data-dh="${d}"]`).getBoundingClientRect(); return Math.abs(a.left - b.left); }, D[1])).toBeLessThan(1);
  noErrors(errors, 'SC por ambiente');
});

test('plegar un ambiente y todos; al buscar se abren y al crear una actividad también', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const errors = await openApp(page, { tab: 'look', extra });
  await page.evaluate(() => { U.piso = ''; render(); });
  const v1 = page.locator('#grid tr[data-a="v1"]'), a2 = page.locator('#grid tr[data-ambh="a2"]');
  await a2.locator('.tg').click();
  await expect(v1).toHaveCount(0); await expect(a2).toHaveCount(1);
  expect(await num(page, D[1])).toBe('3');
  await expect(page.locator('#grid tr[data-ambh="a1"] + tr[data-a]')).toHaveCount(1);
  // se recuerda
  expect(await page.evaluate(() => U.collapsed.includes('a2'))).toBe(true);
  // buscar abre lo plegado; al limpiar vuelve a estar plegado
  await page.fill('#fq', 'etapa v1'); await expect(v1).toHaveCount(1);
  await page.fill('#fq', ''); await expect(v1).toHaveCount(0);
  await a2.locator('[data-addact]').first().click();
  await expect(v1).toHaveCount(1);
  await page.click('[data-foldamb]');
  await expect(page.locator('#grid tr.ar[data-a]')).toHaveCount(0);
  await expect(page.locator('#grid tr.ambh')).toHaveCount(3);
  await page.evaluate(() => gotoAct('v3')); // «Ver en el lookahead» abre su ambiente
  await expect(page.locator('#grid tr[data-a="v3"]')).toBeInViewport();
  await page.click('[data-foldamb]'); await expect(page.locator('#grid tr.ar[data-a]')).toHaveCount(0);
  await page.click('[data-foldamb]'); await expect(v1).toHaveCount(1);
  // al desplazarse a la derecha, los títulos fijos tapan a los que pasan por debajo
  await page.evaluate(() => { U.win = 12; render(); document.querySelector('#gw').scrollLeft = 160; });
  expect(await page.evaluate(() => { const r = document.querySelector('#grid thead th.s4').getBoundingClientRect(); return document.elementFromPoint(r.right - 20, r.bottom - 10).closest('th').className; })).toContain('s4');
  noErrors(errors, 'plegar');
});
