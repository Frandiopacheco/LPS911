// Restricciones › «Por responsable»: pendientes agrupadas por quien las levanta o por SC, ver uno solo y exportar a PDF.
import { test, expect } from '@playwright/test';
import { openApp, noErrors } from './helpers.js';

/* jsPDF falso: anota los textos y las filas de las tablas */
const FAKE_PDF = `window.__pdf={text:[],rows:[]};window.jspdf={jsPDF:function(){let pg=1;const d={lastAutoTable:{finalY:40},setTextColor(){},setFont(){},setFontSize(){},
  text(t){window.__pdf.text.push([].concat(t).join(' '))},splitTextToSize(t){return[t]},setFillColor(){},rect(){},setDrawColor(){},line(){},addPage(){pg++},
  getNumberOfPages(){return pg},setPage(){},autoTable(o){window.__pdf.rows.push(...o.body.map(r=>r.join(' | ')));d.lastAutoTable={finalY:80}},output(){return new Blob(['%PDF'])}};return d}};
  window.jspdf.jsPDF.API={autoTable:true};`;

test('Restricciones por responsable: agrupa las pendientes, filtra uno y exporta el PDF', async ({ page }) => {
  const errors = await openApp(page, { tab: 'restr' });
  await page.route(/cdn\.jsdelivr\.net\/npm\/jspdf/, r => r.fulfill({ status: 200, contentType: 'text/javascript', body: r.request().url().includes('autotable') ? '' : FAKE_PDF }));
  // una segunda pendiente a cargo de otra persona y una liberada (no sale)
  await page.evaluate(() => {
    const r = S.res.get('r1');
    apply([op('restr', 'r2', { ...r, desc: 'Falta plano de detalle', resp: 'Oficina Técnica', need: wshift(todayIso(), -2), created: todayIso() }),
      op('restr', 'r3', { ...r, desc: 'Ya liberada', status: 'lib', freed: todayIso() })]);
    window.saveBlob = (name) => { window.__saved = name; };
  });
  await page.click('#rvw [data-v="resp"]');
  await expect(page.locator('.rprg')).toHaveCount(2);
  await expect(page.locator('.rprg[data-rprg="oficina tecnica"]')).toContainText('1 vencida');
  await expect(page.locator('.rprg[data-rprg="sc tarrajeo"]')).toContainText('Falta arena fina');
  await expect(page.locator('.rprr', { hasText: 'Ya liberada' })).toHaveCount(0);

  // por subcontratista: las dos afectan al mismo SC
  await page.click('#rprby [data-b="sc"]');
  await expect(page.locator('.rprg')).toHaveCount(1);
  await expect(page.locator('.rprr')).toHaveCount(2);
  await page.click('#rprby [data-b="resp"]');

  // ver uno solo y su PDF
  const ot = await page.locator('#rprsel option', { hasText: 'Oficina Técnica' }).getAttribute('value');
  await page.selectOption('#rprsel', ot);
  await expect(page.locator('.rprg')).toHaveCount(1);
  await page.click('#rprpdf');
  await expect.poll(() => page.evaluate(() => window.__saved || '')).toMatch(/Restricciones_Oficina_Tecnica_.*\.pdf$/);
  const pdf = await page.evaluate(() => window.__pdf);
  expect(pdf.text.join(' ')).toContain('Restricciones pendientes · Oficina Técnica');
  expect(pdf.rows).toHaveLength(1);
  expect(pdf.rows[0]).toContain('Falta plano de detalle');

  // «Ver en la lista» abre la lista filtrada por «La libera», sin el filtro de actividad que hubiera, y sin distinguir
  // mayúsculas ni tildes (una con «OFICINA TECNICA» escrito a mano sale en el mismo grupo y en la lista)
  await page.evaluate(() => { const r = S.res.get('r2'); apply([op('restr', 'r4', { ...r, desc: 'Falta memoria', resp: 'OFICINA TECNICA', actId: '' })]); U.rAct = 't0'; });
  await page.locator('.rprg[data-rprg="oficina tecnica"] [data-rprls]').click();
  await expect(page.locator('#rvw [data-v=""]')).toHaveClass(/on/);
  expect(await page.evaluate(() => [U.rF.who, U.rAct])).toEqual(['Oficina Técnica', null]);
  await expect(page.locator('.rtab .ci[data-f="desc"]')).toHaveCount(2);

  // una nota con una fecha imposible (escrita a mano en la base) no rompe la pantalla
  expect(await page.evaluate(() => rnWhen(-9e15))).toBe('');

  // crear una restricción desde una actividad con «Por responsable» puesto vuelve a la lista y deja escribir la fila nueva
  await page.click('#rvw [data-v="resp"]');
  await page.evaluate(() => { U.rF = {}; newRestr('t0'); });
  await expect(page.locator('#rvw [data-v=""]')).toHaveClass(/on/);
  await expect(page.locator('.ci[data-f="desc"]:focus')).toHaveCount(1);
  noErrors(errors);
});

test('Por responsable: se edita y se libera desde la vista; la Reunión filtra por quien la levanta', async ({ page }) => {
  const errors = await openApp(page, { tab: 'restr' });
  await page.evaluate(() => { const r = S.res.get('r1'); apply([op('restr', 'r2', { ...r, desc: 'Falta plano de detalle', resp: 'Oficina Técnica' })]); });
  await page.click('#rvw [data-v="resp"]');
  // editar: compromiso y responsable se guardan (con su historial) y la fila pasa al otro grupo
  await page.locator('.rprg[data-rprg="sc tarrajeo"] [data-rpred]').click();
  const comp = await page.evaluate(() => wshift(todayIso(), 3));
  await page.locator('.rpref [data-f="comp"]').fill(comp);
  await page.locator('.rpref [data-f="comp"]').dispatchEvent('change');
  await expect.poll(() => page.evaluate(() => window.__dbGet('restr', 'r1').comp)).toBe(comp);
  const to = await page.evaluate(() => { const s = document.querySelector('.rpref [data-f="resp"]'); return [...s.options].map(o => o.value).find(v => v && v !== s.value); });
  await page.selectOption('.rpref [data-f="resp"]', to);
  await expect.poll(() => page.evaluate(() => window.__dbGet('restr', 'r1').resp)).toBe(to);
  expect((await page.evaluate(() => window.__dbGet('restr', 'r1').clog)).some(e => e.k === 'resp' && e.a === to)).toBe(true);
  await page.evaluate(to => { const r = S.res.get('r1'); apply([op('restr', 'r1', { ...r, resp: 'Oficina Técnica' })]); }, to);
  await expect(page.locator('.rprg')).toHaveCount(1);
  // liberar hoy
  await page.locator('[data-rtog="r2"]').click();
  await expect.poll(() => page.evaluate(() => window.__dbGet('restr', 'r2').status)).toBe('lib');
  await expect(page.locator('.rprr')).toHaveCount(1);

  // Reunión: «La levanta» deja solo las de ese responsable
  await page.evaluate(() => { const r = S.res.get('r1'); apply([op('restr', 'r3', { ...r, desc: 'Falta andamio', resp: 'SC TARRAJEO', comp: '' })]); });
  await page.click('#rvw [data-v=""]');
  await page.click('#rrun');
  await expect(page.locator('.rrk')).toHaveCount(2);
  const ot = await page.locator('#rruwho option', { hasText: 'Oficina Técnica' }).getAttribute('value');
  await page.selectOption('#rruwho', ot);
  await expect(page.locator('.rrk')).toHaveCount(1);
  await expect(page.locator('.rrk')).toContainText('Falta arena fina');
  // delegar con el filtro puesto: la tarjeta sigue a la vista («Delegada a…» y «Cambiar») y Acuerdos dice el filtro
  await page.click('[data-rask="del"]');
  const to2 = await page.evaluate(() => { const s = document.querySelector('[data-rto]'); return [...s.options].map(o => o.value).find(v => v && v !== s.value); });
  await page.selectOption('[data-rto]', to2);
  await page.locator('.rrkq [data-rdate]').first().click();
  await expect(page.locator('.rrkr.del')).toBeVisible();
  await page.click('#rruv [data-v="acu"]');
  await expect(page.locator('.rruch h3')).toContainText('La levanta: Oficina Técnica');
  await page.click('#rruv [data-v="sc"]');
  await page.selectOption('#rruwho', '');
  await expect(page.locator('.rrk')).toHaveCount(2);
  noErrors(errors);
});
