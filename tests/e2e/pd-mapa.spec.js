// Reunión › Plan e interferencias › «Mapa mental»: cada ambiente saca una línea al costado con el nombre de sus actividades.
import { test, expect } from '@playwright/test';
import { openApp, noErrors, MANANA } from './helpers.js';
import { LAMINA } from './lamina.js';

const AMB = [
  ['ambientes', 'a1', { sectorId: 's1', code: 'A-1', name: 'Dpto 101', order: 0, geo: { L1: [100, 100, 300, 100, 300, 300, 100, 300] } }],
  ['ambientes', 'a2', { sectorId: 's1', code: 'A-2', name: 'Dpto 102', order: 1, geo: { L1: [600, 100, 900, 100, 900, 300, 600, 300] } }],
];
const acts = (n, amb, days = [MANANA]) => Array.from({ length: n }, (_, i) => ['acts', `mm${amb}${i}`, { ambId: amb, sc: 'c' + (1 + i % 3), name: `Actividad larga de prueba número ${i} en el ambiente`, und: 'm2', metrado: 10, days, order: 10 + i }]);
const entrar = async page => { await page.click('#mmeetb'); await page.click('#mmbar [data-mmode="plan"]'); await expect(page.locator('#mmbar [data-msplit]')).toBeVisible(); if (await page.locator('#mmbar [data-msplit][aria-pressed="true"]').count()) await page.click('#mmbar [data-msplit]'); /* las pruebas abren los paneles; en la obra arrancan plegados */ await expect(page.locator('#mstage .pdm')).toBeVisible(); };

test('mapa mental: nombres a los costados, resaltar un ambiente, abrir una actividad y volver a los números', async ({ page }) => {
  const errors = await openApp(page, { tab: 'mapa', extra: [...LAMINA, ...AMB, ...acts(3, 'a1')] });
  await entrar(page);
  await expect(page.locator('#mstage .pvl.nb')).toHaveCount(0);
  await expect(page.locator('#mleg')).toBeHidden();
  const a1 = page.locator('.pdmb[data-b="a1"]');
  await expect(a1).toContainText('A-1 · Dpto 101');
  await expect(a1.locator('.pdmr')).toHaveCount(await page.evaluate(d => [...S.act.values()].filter(x => x.ambId === 'a1' && schedOn(x, d)).length, MANANA));
  await expect(page.locator('.pdmc.R .pdmb[data-b="a2"]')).toHaveCount(1); // al costado más cercano
  // tocar el ambiente lo resalta y atenúa el resto; otra vez, vuelve
  await a1.locator('.pdma>span').click();
  await expect(page.locator('.pdmb[data-b="a2"]')).toHaveClass(/dim/);
  await page.locator('.pdmb[data-b="a1"] .pdma>span').click();
  await expect(page.locator('.pdmb[data-b="a2"]')).not.toHaveClass(/dim/);
  // el resaltado no se arrastra al volver a entrar a la reunión
  await page.locator('.pdmb[data-b="a1"] .pdma>span').click();
  await expect(page.locator('.pdmb[data-b="a2"]')).toHaveClass(/dim/);
  await page.click('#mmx');
  await entrar(page);
  await expect(page.locator('.pdmb[data-b="a2"]')).not.toHaveClass(/dim/);
  // tocar una actividad abre su ficha de siempre
  await page.locator('.pdmb[data-b="a1"] .pdmr').first().click();
  await expect(page.locator('#mzc.pl [data-dv^="no"]').first()).toBeVisible();
  await page.keyboard.press('Escape');
  // elegir una partida deja solo lo suyo
  await page.click('#mmbar .mmsc[data-msc="c1"]');
  await expect.poll(() => page.locator('.pdmr').evaluateAll(L => L.every(r => r.title.includes(conOf('c1').name)))).toBe(true);
  await page.click('#mmbar .mmall');
  await page.click('#mmbar [data-mmm]');
  await expect(page.locator('#mstage .pdm')).toHaveCount(0);
  await expect(page.locator('#mstage .pvl.nb').first()).toBeVisible();
  noErrors(errors, 'mapa mental');
});

test('mapa mental: si no cabe, pliega ambientes con su contador y nada se pierde ni se encima', async ({ page }) => {
  const errors = await openApp(page, { tab: 'mapa', extra: [...LAMINA, ...AMB, ...acts(30, 'a1'), ...acts(12, 'a2')] });
  await entrar(page);
  const r = await page.evaluate(() => { const L = window.__plano.M.view._mm.L; return { more: L.more, H: L.H, B: L.B.map(b => ({ id: b.id, side: b.side, y: b.y, h: b.h, fold: b.fold })) }; });
  expect(r.more).toBe(0);
  expect(r.B.map(b => b.id).sort()).toEqual(['a1', 'a2']);
  const f = r.B.find(b => b.fold);
  expect(f).toBeTruthy();
  await expect(page.locator('.pdmb.fold').first()).toContainText('actividades');
  for (const s of ['L', 'R']) { let y = 0; for (const b of r.B.filter(b => b.side === s).sort((p, q) => p.y - q.y)) { expect(b.y).toBeGreaterThanOrEqual(y); y = b.y + b.h; } expect(y).toBeLessThanOrEqual(r.H); }
  noErrors(errors, 'mapa mental lleno');
});
