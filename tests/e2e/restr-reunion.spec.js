// Restricciones › Reunión: recorrido por subcontratista; evaluar (sigue pendiente, delegar, se levantó), «Cambiar»,
// historial del compromiso (clog) y Acuerdos del día.
import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.js';

test('Reunión de restricciones: evaluar por SC guarda compromiso, delegación, liberación e historial', async ({ page }) => {
  const errors = await openApp(page, { tab: 'restr' });
  const R = () => page.evaluate(() => window.__dbGet('restr', 'r1'));
  await page.click('#rrun');
  await expect(page.locator('.rru')).toBeVisible();
  await expect(page.locator('.rrusc')).toHaveCount(1);
  await expect(page.locator('.rrk')).toHaveCount(1);

  // sigue pendiente con fecha: guarda el compromiso y la evaluación de hoy; el primer compromiso no cuenta como «movido»
  await page.click('[data-rask="pend"]');
  const d1 = await page.locator('.rrkq [data-rdate]').first().getAttribute('data-rdate');
  await page.locator('.rrkq [data-rdate]').first().click();
  await expect(page.locator('.rrkr.pend')).toBeVisible();
  let r = await R();
  expect(r.comp).toBe(d1); expect(r.rev.k).toBe('pend'); expect(r.status).toBe('pend');
  expect(await page.evaluate(() => rCompMoves(S.res.get('r1')))).toBe(0);

  // «Cambiar» la deja como estaba (sin compromiso, sin evaluación, sin historial)
  await page.click('[data-rundo]');
  await expect(page.locator('[data-rask="pend"]')).toBeVisible();
  r = await R();
  expect(r.comp || '').toBe(''); expect(r.rev).toBeFalsy(); expect(r.clog || []).toHaveLength(0);

  // un compromiso que ya existía y se cambia sí cuenta como movido (también desde la lista)
  await page.evaluate(() => { const r = S.res.get('r1'); apply([op('restr', 'r1', rLogged(r, { ...r, comp: wshift(todayIso(), 1) }))]); });
  await page.evaluate(() => { const r = S.res.get('r1'); apply([op('restr', 'r1', rLogged(r, { ...r, comp: wshift(todayIso(), 2) }))]); });
  await expect(page.locator('.rrk1')).toContainText('Compromiso movido 1 vez');

  // delegar: pide a quién y para cuándo; sin elegir a otra persona no guarda
  await page.click('[data-rask="del"]');
  await page.locator('.rrkq [data-rdate]').nth(2).click();
  expect((await R()).rev).toBeFalsy();
  const to = await page.evaluate(() => { const s = document.querySelector('[data-rto]'); return [...s.options].map(o => o.value).find(v => v && v !== s.value); });
  await page.selectOption('[data-rto]', to);
  await page.locator('.rrkq [data-rdate]').nth(2).click();
  await expect(page.locator('.rrkr.del')).toBeVisible();
  r = await R();
  expect(r.resp).toBe(to); expect(r.rev.k).toBe('del'); expect(r.rev.prev.resp).toBe('SC TARRAJEO');
  expect(r.clog.some(e => e.k === 'resp' && e.a === to)).toBe(true);

  expect(r.comp).not.toBe('');
  // Acuerdos junta lo evaluado hoy
  await page.click('#rruv [data-v="acu"]');
  await expect(page.locator('.rrar')).toHaveCount(1);
  await expect(page.locator('.rrar')).toContainText('Delegada');
  await page.click('#rruv [data-v="sc"]');

  // «Cambiar» devuelve el responsable; «Se levantó» la libera hoy y sigue a la vista en la reunión
  await page.click('[data-rundo]');
  await expect(page.locator('[data-rlib]')).toBeVisible();
  expect((await R()).resp).toBe('SC TARRAJEO');
  await page.click('[data-rlib]');
  await expect(page.locator('.rrkr.lib')).toBeVisible();
  r = await R();
  expect(r.status).toBe('lib'); expect(r.freed).toBe(await page.evaluate(() => todayIso())); expect(r.rev.k).toBe('lib');
  await expect(page.locator('.rrk')).toHaveCount(1);

  // salir vuelve a la lista
  await page.click('#rrux');
  await expect(page.locator('#rxls')).toBeVisible();
  noErrors(errors, 'reunión de restricciones');
});

test('Reunión de restricciones: el SC no la ve', async ({ page }) => {
  const errors = await openApp(page, { as: 'sc', tab: 'restr' });
  await expect(page.locator('#rrun')).toHaveCount(0);
  noErrors(errors, 'reunión sc');
});
