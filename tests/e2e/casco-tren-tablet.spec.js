// Casco › Lookahead › Tren en tablet (09-12-2026, pedido del dueño: docs/ia/casco.md «Tren en tablet»).
// Sin clic derecho, Ctrl, Mayús ni teclado: toque largo = menú, «☐ Seleccionar» (Bloque / Filas sueltas) y la barra de abajo.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });

async function casco(page) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  return openApp(page, { as: 'admin' });
}
/* toque largo de verdad (touchstart … espera … touchend), con el protocolo de Chromium */
async function longPress(page, loc) {
  const b = await loc.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('casco: Tren en tablet: toque largo abre el menú, Seleccionar arma un bloque y la barra corre las filas', async ({ page }) => {
  await casco(page);
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
  await page.evaluate(() => { U.tab = 'look'; U.lkV = 'tren'; lkEdit(true); });
  await expect(page.locator('#ctw td.ctc').first()).toBeVisible();
  expect(await page.evaluate(() => matchMedia('(pointer:coarse)').matches)).toBe(true);

  /* celdas de 40 px y la barra de abajo siempre a la vista con «Seleccionar» */
  const w = await page.locator('#ctw tbody td.ctc').first().evaluate(td => td.getBoundingClientRect().width);
  expect(w).toBeGreaterThanOrEqual(39);
  await expect(page.locator('#ctbar [data-cttm="b"]')).toBeVisible();

  /* una celda programada del futuro */
  const pos = await page.evaluate(() => { const t = todayIso(); const td = [...document.querySelectorAll('#ctw td.ctc')].find(td => { const d = CT.days[+td.dataset.di]; return d > wshift(t, 3) && td.querySelector('.csk'); }); const tr = td.closest('tr'); return { fid: tr.dataset.ctf, ri: +tr.dataset.ri, di: +td.dataset.di }; });
  const cell = page.locator(`#ctw tr[data-ri="${pos.ri}"] td[data-di="${pos.di}"]`).first();

  /* toque largo = menú de la celda (sin seleccionar texto) */
  await longPress(page, cell);
  await expect(page.locator('#pop')).toBeVisible();
  await expect(page.locator('#pop [data-do="sh1"]').first()).toBeVisible();
  await page.locator('#pop [data-do="cc"]').click();
  await expect(page.locator('#pop')).toBeHidden();

  /* un toque elige; «⋯ Más» abre el mismo menú */
  await cell.tap();
  await expect(page.locator('#ctbar [data-ctt="mn"]')).toBeVisible();
  await page.locator('#ctbar [data-ctt="mn"]').tap();
  await expect(page.locator('#pop [data-do="sh1"]').first()).toBeVisible();
  await page.mouse.click(5, 5); // cierra
  await page.evaluate(() => closePop());

  /* Seleccionar › Bloque: primer toque y último */
  await page.locator('#ctbar [data-cttm="b"]').tap();
  await expect(page.locator('#ctbar [data-cttm="m"]')).toBeVisible();
  await cell.tap();
  await page.locator(`#ctw tr[data-ri="${pos.ri + 1}"] td[data-di="${pos.di + 1}"]`).first().tap();
  const R = await page.evaluate(() => ctRect());
  expect(R.r1 - R.r0).toBe(1); expect(R.d1 - R.d0).toBe(1);
  await expect(page.locator('#ctbar [data-cta="copy"]')).toBeVisible();

  /* Filas sueltas: cada toque marca una fila y la barra las corre */
  await page.locator('#ctbar [data-cttm="m"]').tap();
  await cell.tap();
  await page.locator(`#ctw tr[data-ri="${pos.ri + 2}"] td[data-di="${pos.di}"]`).first().tap();
  expect(await page.evaluate(() => CT.mk.size)).toBe(2);
  await expect(page.locator('#ctbar [data-ctmk="1"]')).toBeVisible();
  await page.locator('#ctbar [data-cttm="0"]').tap();
  expect(await page.evaluate(() => CT.tsel)).toBe('');
});
