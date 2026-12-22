import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.js';
/* Lookahead: ruta «dónde estoy», lista de lugares y elegir varias filas (look-ubica.js) */
const dias = (p, id) => p.evaluate(i => [...__dbGet('acts', i).days].sort(), id);

test('la ruta dice piso, sector y ambiente al bajar, y salta a otro lugar', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 460 });
  const extra = [];
  for (let s = 1; s <= 9; s++) { extra.push(['sectors', 'zs' + s, { pisoId: 'p2', code: 'S' + (s + 20), name: 'Sector ' + (s + 20), order: s + 20 }]);
    for (let a = 1; a <= 3; a++) { extra.push(['ambientes', `z${s}_${a}`, { sectorId: 'zs' + s, code: `S${s + 20}-${a}`, name: `Óficina ${s}${a}`, order: a }]);
      for (let k = 1; k <= 20; k++) extra.push(['acts', `z${s}_${a}_${k}`, { ambId: `z${s}_${a}`, sc: 'c1', name: 'Act ' + k, days: [], qty: {}, order: k }]); } }
  const errors = await openApp(page, { tab: 'look', extra });
  await page.evaluate(() => { U.piso = ''; U.sector = ''; render(); });
  await expect(page.locator('#lkub')).toContainText('P1');
  await page.click('#lkub');
  await page.fill('#lkuq', 'oficina 72'); // sin tilde también encuentra
  await page.keyboard.press('Enter');
  await expect(page.locator('#lkub')).toContainText('Óficina 72');
  await expect(page.locator('#lkub')).toContainText('S27');
  // la fila queda justo bajo el encabezado
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('tr[data-ambh="z7_2"]').getBoundingClientRect().top - document.querySelector('#grid thead th').getBoundingClientRect().bottom) < 4)).toBe(true);
  // filtro de sector: lista por piso con sus ambientes
  await page.click('#fsec');
  await expect(page.locator('#pop [data-k="s:zs3"]')).toContainText('Óficina 31');
  await page.click('#pop [data-k="s:zs3"]');
  await expect(page.locator('#fsec')).toContainText('S23');
  await expect(page.locator('#grid tr[data-sec-row]')).toHaveCount(1);
  await page.click('#fsec'); await page.click('#pop [data-do="all"]');
  await expect(page.locator('#fsec')).toContainText('Todos los sectores');
  // con todo plegado, saltar a un ambiente abre su piso y su sector
  await page.evaluate(() => { U.collapsed = [...S.pis.keys(), ...S.sec.keys()]; render(); });
  await expect(page.locator('#grid tr[data-ambh]')).toHaveCount(0);
  await page.click('#lkub'); await page.fill('#lkuq', 'oficina 52'); await page.keyboard.press('Enter');
  await expect(page.locator('#grid tr[data-ambh="z5_2"]')).toBeInViewport();
  await expect(page.locator('#lkub')).toContainText('Óficina 52');
  noErrors(errors, 'ruta');
});

test('elegir filas: clic, Ctrl+clic y clic derecho para moverlas juntas', async ({ page }) => {
  const errors = await openApp(page, { tab: 'look' });
  await page.evaluate(() => { U.piso = ''; render(); });
  const row = id => page.locator(`#grid tr[data-a="${id}"]`);
  const e0 = await dias(page, 'e0'), t1 = await dias(page, 't1');
  const sh = L => page.evaluate(d => d.map(x => x > todayIso() ? wshift(x, 1) : x).sort(), L);
  const E = await sh(e0), T = await sh(t1);
  await row('e0').locator('.anum').click();
  await row('t1').locator('td.s4').click({ modifiers: ['Control'] });
  await expect(page.locator('#grid tr.asel')).toHaveCount(2);
  // Ctrl+clic en un día no lo programa
  const i0 = await dias(page, 'i0');
  await row('i0').locator('td.d').last().click({ modifiers: ['Control'] });
  await expect(page.locator('#grid tr.asel')).toHaveCount(3);
  await row('i0').locator('td.d').last().click({ modifiers: ['Control'] });
  await expect(page.locator('#grid tr.asel')).toHaveCount(2);
  expect(await dias(page, 'i0')).toEqual(i0);
  await row('t1').locator('td.s4').click({ button: 'right' });
  await expect(page.locator('#pop')).toContainText('2 actividades elegidas');
  await page.click('#pop [data-do="p1"]');
  await expect.poll(() => dias(page, 'e0')).toEqual(E);
  await expect.poll(() => dias(page, 't1')).toEqual(T);
  // en la revisión de propuestas no se eligen filas en grupo
  expect(await page.evaluate(() => { const a = lkSelOk(); U.rev = true; const b = lkSelOk(); U.rev = false; return [a, b]; })).toEqual([true, false]);
  // clic derecho en otra fila: sus propias acciones
  await row('i0').locator('td.s4').click({ button: 'right' });
  await expect(page.locator('#grid tr.asel')).toHaveCount(0);
  await expect(page.locator('#pop')).toContainText('Eliminar actividad');
  noErrors(errors, 'elegir filas');
});

test('Mayús+clic toma el tramo y subir mueve el grupo en su ambiente', async ({ page }) => {
  const extra = [1, 2, 3, 4, 5].map(k => ['acts', 'g' + k, { ambId: 'a2', sc: 'c1', name: 'Grupo ' + k, days: [], qty: {}, order: 100 + k }]);
  const errors = await openApp(page, { tab: 'look', extra });
  await page.evaluate(() => { U.piso = ''; render(); });
  const ord = () => page.evaluate(() => ['g1', 'g2', 'g3', 'g4', 'g5'].sort((a, b) => __dbGet('acts', a).order - __dbGet('acts', b).order).join(' '));
  await page.click('#grid tr[data-a="g3"] .anum');
  await page.locator('#grid tr[data-a="g4"] td.s4').click({ modifiers: ['Shift'] });
  await expect(page.locator('#grid tr.asel')).toHaveCount(2);
  await page.locator('#grid tr[data-a="g4"] td.s4').click({ button: 'right' });
  await page.click('#pop [data-do="up"]');
  await expect.poll(ord).toBe('g1 g3 g4 g2 g5');
  await page.locator('#grid tr[data-a="g3"] td.s4').click({ button: 'right' });
  await page.click('#pop [data-do="dn"]');
  await expect.poll(ord).toBe('g1 g2 g3 g4 g5');
  noErrors(errors, 'grupo');
});
