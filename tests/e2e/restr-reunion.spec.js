// Restricciones › Reunión: recorrido por subcontratista; evaluar (sigue pendiente, delegar, se levantó), «Cambiar»,
// historial del compromiso (clog) y Acuerdos del día.
import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.js';
import { png } from './lamina.js';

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

test('Reunión de restricciones: a la derecha se ve el plano del piso con el ambiente de la actividad', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const B = png(40, 24).toString('base64');
  const extra = [['laminas', 'L1', { pisoId: 'p1', esp: 'ARQ', name: 'Planta p1', base: true, w: 1000, h: 600, lw: 1000, lh: 600, fmt: 'image/png', nf: 1, nl: 1, rev: 1, order: 1 }],
    ['lamimg', 'L1_1_f_0', { d: B }], ['lamimg', 'L1_1_l_0', { d: B }]];
  const errors = await openApp(page, { tab: 'restr', extra });
  // sin forma del ambiente: se ve el piso completo con el aviso
  await page.click('#rrun');
  await expect(page.locator('#rrupl .pv')).toBeVisible();
  await expect(page.locator('#rrupn')).toContainText('todavía no está ubicado');
  // con la forma del ambiente en Sectorización: se resalta
  await page.evaluate(() => { const a = S.amb.get(S.act.get('t0').ambId); apply([op('ambientes', a.id, { ...a, geo: { L1: [100, 100, 400, 100, 400, 300, 100, 300] } })]); });
  await expect(page.locator('#rrupl polygon[data-z]')).toHaveCount(1);
  await expect(page.locator('.rrk.foc')).toHaveCount(1);
  // «▦ Plano» lo oculta
  await page.click('[data-rplan]');
  await expect(page.locator('#rrupl')).toHaveCount(0);
  noErrors(errors, 'reunión con plano');
});

// Notas de la restricción (12-12-2026): hilo en `rnota`, la última se ve en la tarjeta y en la lista; se quitan sin borrarse
test('Notas de la restricción: se agregan desde la reunión y la lista, se ve la última y se quitan sin borrarse', async ({ page }) => {
  const errors = await openApp(page, { tab: 'restr' });
  const notas = () => page.evaluate(() => Object.entries(window.__dbAll('rnota')).map(([id, d]) => ({ id, ...d })).sort((a, b) => a.t - b.t));
  await page.click('#rrun');
  // sin notas: «Agregar nota»
  await expect(page.locator('.rrk .rnl0')).toBeVisible();
  await page.click('.rrk [data-rnota]');
  await page.fill('#rnin', 'Llamé al proveedor, confirma el jueves');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await notas()).length).toBe(1);
  let L = await notas();
  expect(L[0]).toMatchObject({ rid: 'r1', txt: 'Llamé al proveedor, confirma el jueves', by: 'frandiopacheco@gmail.com' });
  expect(typeof L[0].t).toBe('number');
  await expect(page.locator('.rrk .rnl .rnlt')).toContainText('confirma el jueves');

  // la segunda nota es la que se ve, con el total; el hilo muestra las dos
  // la ventanita se vuelve a abrir sola con la nota guardada: esperar a que esté lista antes de escribir
  await expect(page.locator('.rnw .rnn')).toHaveCount(1);
  await expect(page.locator('#rnin')).toBeVisible();
  await page.fill('#rnin', 'Llega el viernes temprano');
  await page.click('.rnw [data-do="add"]');
  await expect.poll(async () => (await notas()).length).toBe(2);
  await expect(page.locator('.rrk .rnl .rnlt')).toContainText('viernes temprano');
  await expect(page.locator('.rrk .rnl small')).toContainText('2 notas');
  await page.click('.rrk [data-rnota]');
  await expect(page.locator('.rnw .rnn')).toHaveCount(2);

  // quitar la última: queda guardada con arch y vuelve a verse la anterior
  page.once('dialog', d => d.accept());
  await page.locator('.rnw .rnn').nth(1).locator('[data-do^="ar_"]').click();
  await expect.poll(async () => !!(await notas())[1].arch).toBe(true);
  expect((await notas()).length).toBe(2);
  await expect(page.locator('.rrk .rnl .rnlt')).toContainText('confirma el jueves');
  await page.keyboard.press('Escape');

  // en la lista también se ve y se abre el hilo
  await page.click('#rrux');
  await expect(page.locator('.rtab .rnl .rnlt, .rcard .rnl .rnlt').first()).toContainText('confirma el jueves');
  await page.locator('[data-rnota="r1"]').first().click();
  await expect(page.locator('.rnw .rnn')).toHaveCount(1);
  noErrors(errors, 'notas de restricciones');
});

test('Notas de la restricción: el lector las ve pero no agrega', async ({ page }) => {
  const extra = [['rnota', 'n1', { rid: 'r1', txt: 'Proveedor confirma el jueves', by: 'frandiopacheco@gmail.com', n: 'Dueño', t: 1 }]];
  const errors = await openApp(page, { as: 'lector', tab: 'restr', extra });
  await expect(page.locator('[data-rnota="r1"] .rnlt').first()).toContainText('confirma el jueves');
  await page.locator('[data-rnota="r1"]').first().click();
  await expect(page.locator('.rnw .rnn')).toHaveCount(1);
  await expect(page.locator('#rnin')).toHaveCount(0);
  noErrors(errors, 'notas lector');
});
