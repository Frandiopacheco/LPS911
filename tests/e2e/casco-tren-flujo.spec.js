// Casco › Tren en tablet: el ciclo completo como lo usa el dueño (10-12-2026, «las he probado y no funcionan»): escribir el tren tipo,
// Proyectar, Actualizar desde aquí (sector escrito tarde) y Sincerar (un sector que ahora dura más). docs/ia/casco.md «Tren en tablet».
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true });

/* toque largo de verdad (touchstart … touchend) con el protocolo de Chromium; como una persona, mantiene el dedo hasta ver el menú (máx. 1,5 s):
   si la página está ocupada redibujando, el toque le llega tarde y una espera fija quedaba corta */
async function longPress(page, loc) {
  await expect(loc).toBeVisible(); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  let b = null; for (let i = 0; i < 20 && !b; i++) { b = await loc.boundingBox().catch(() => null); if (!b) await page.waitForTimeout(100); }   /* la celda puede redibujarse justo entonces */
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForFunction(() => !document.getElementById('pop').hidden, null, { timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(100);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const cell = (page, ri, d) => page.locator(`#ctw tr[data-ctf="frA"][data-ri="${ri}"] td.ctc[data-d="${d}"]`);
async function write(page, ri, d, txt) {
  const c = cell(page, ri, d); await c.tap(); await page.waitForTimeout(150); if (!(await page.locator('.ctedi').count())) await c.tap();   /* si ya era la celda elegida, el primer toque abre el editor */
  await expect(page.locator('.ctedi')).toBeVisible(); await page.keyboard.type(txt); await page.keyboard.press('Enter');
}
/* la fila ri como «mm-dd=T1·A3 …», ordenada por día */
const rowTxt = (page, ri, n) => page.evaluate(([ri, n]) => { const k = ctRows('frA')[ri].k; return ctLive().filter(x => ctKey(x) === k).flatMap(x => x.days.map(d => [d, ctTag(S.amb.get(x.ambId))])).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).slice(0, n).map(z => z[0].slice(5) + '=' + z[1]).join(' '); }, [ri, n]);

test('casco: Tren en tablet: tren tipo → Proyectar → Actualizar (sector escrito tarde) → Sincerar (dura más)', async ({ page }) => {
  test.setTimeout(90000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  await openApp(page, { as: 'admin' });
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
  /* como la obra del dueño: «Frente A» con sectores A1…A8 en cada techo y nada programado */
  await page.evaluate(async () => {
    const ops = []; for (const x of S.act.values()) if (!x.arch) ops.push(arc('acts', x.id)); apply(ops, 'limpiar');
    await fcol('kfr').doc('frA').set({ name: 'Frente A', code: 'A', color: '#2a9', order: 0, cua: {} });
    for (const s of [...S.sec.values()].filter(s => s.grp === 'E')) { await fcol('sectors').doc(s.id).update({ fr: 'frA' });
      const A = [...S.amb.values()].filter(a => a.sectorId === s.id).sort((a, b) => (a.order || 0) - (b.order || 0));
      for (let i = 0; i < A.length; i++) await fcol('ambientes').doc(A[i].id).update({ code: 'A' + (i + 1), name: 'A' + (i + 1) });
      for (let i = A.length; i < 8; i++) { const b = { ...A[0] }; delete b.id; b.code = 'A' + (i + 1); b.name = 'A' + (i + 1); b.order = i; await fcol('ambientes').doc(uid('am')).set(b); } }
  });
  await expect.poll(() => page.evaluate(() => typeof ctSecs === 'function' && ctSecs('n1', 'E', 'frA').map(a => a.code).join())).toBe('A1,A2,A3,A4,A5,A6,A7,A8');
  const d0 = await page.evaluate(() => wshift(todayIso(), 2));
  const D = await page.evaluate(d0 => Array.from({ length: 30 }, (_, i) => wshift(d0, i)), d0);   /* D[i]: i días hábiles después de d0 */
  await page.evaluate(d => { U.tab = 'look'; U.lkV = 'tren'; U.week = weekOf(d); render(); lkEdit(true); }, d0);
  await expect(page.locator('#ctw td.ctc').first()).toBeVisible();

  /* 1. tren tipo: A1 del T1 en diagonal (filas 0 y 1) y Proyectar hasta T2 */
  await write(page, 0, D[0], 'T1 A1'); await write(page, 1, D[1], 'T1 A1');
  await page.locator('[data-ctpj="frA"]').tap();
  await page.locator('#ctp_to').selectOption('n1');                          /* el mismo nivel del modelo: completa sus sectores (antes se negaba) */
  await expect(page.locator('#ctp_prev')).toContainText('Abarca 2 filas');
  await page.locator('#ctp_to').selectOption('n2');
  await expect(page.locator('#ctpm .ctsg td .ctsk.m')).toHaveCount(2);        /* vista previa dibujada: el tren tipo con borde… */
  expect(await page.locator('#ctpm .ctsg td .ctsk.n').count()).toBe(30);      /* …y lo que se programa (2 filas × 15 sectores) */
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/proyectar-grafico.png' });
  await page.locator('#ctpm [data-ctpv="b"]').tap();
  await expect(page.locator('#ctpm .ctsg td .ctsk')).toHaveCount(2);          /* «Ahora»: solo el tren tipo */
  await page.locator('#ctpm [data-ctpv="a"]').tap();
  await page.locator('#ctpm [data-ctp2="ok"]').tap();
  const S0 = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
  await expect.poll(() => rowTxt(page, 0, 10)).toBe([...S0.map((a, i) => `${D[i].slice(5)}=T1·${a}`), `${D[8].slice(5)}=T2·A1`, `${D[9].slice(5)}=T2·A2`].join(' '));

  /* 2. A3 (estaba en D[2]) se hace en D[4], encima de A5: el código corto es el del T1 (antes T2), A5 no se borra y el atraso es 2 */
  await write(page, 0, D[4], 'A3');
  await expect.poll(() => page.evaluate(d => wsCell(ctWS(), 'frA', ctRows('frA')[0].k, d).map(y => ctTag(S.amb.get(y.ambId))).join(), D[4])).toBe('T1·A3,T1·A5');
  await longPress(page, cell(page, 0, D[4]));
  await expect(page.locator('#pop')).toContainText('atraso de 2 días');
  await expect(page.locator('.cspop')).toHaveCount(0);                        /* al soltar el dedo no se abre la Ficha ni otra opción */
  await page.locator('#pop [data-do="sy"]').first().tap();
  await expect(page.locator('#ctym .ctsg td .ctsk.m')).toHaveCount(1);       /* vista previa dibujada */
  await expect(page.locator('#cty_t')).toContainText('atraso de 2');
  await page.locator('#ctym [data-cty="ok"]').tap();
  const S1 = ['A1@0', 'A2@1', 'A3@4', 'A4@5', 'A5@6', 'A6@7', 'A7@8', 'A8@9'].map(x => { const [a, i] = x.split('@'); return `${D[+i].slice(5)}=T1·${a}`; });
  await expect.poll(() => rowTxt(page, 0, 8)).toBe(S1.join(' '));
  expect(await rowTxt(page, 1, 3)).toBe([`${D[1].slice(5)}=T1·A1`, `${D[2].slice(5)}=T1·A2`, `${D[3].slice(5)}=T1·A3`].join(' '));   /* la otra fila no se toca */

  /* 3. en la fila 1, A5 (D[5]) ahora dura dos días: Sincerar «como estaba» los pone uno tras otro, hasta el último nivel programado (T2) */
  await write(page, 1, D[6], 'A5');
  await longPress(page, cell(page, 1, D[6]));
  await page.locator('#pop [data-do="sz"]').first().tap();
  await expect(page.locator('#cts_to')).toHaveValue('n2');
  await page.locator('#cts_f').selectOption('sel');
  await page.locator('#ctsm [data-cts="ok"]').tap();
  await expect.poll(() => rowTxt(page, 1, 9)).toBe(['A1@1', 'A2@2', 'A3@3', 'A4@4', 'A5@5', 'A5@6', 'A6@7', 'A6@8', 'A7@9'].map(x => { const [a, i] = x.split('@'); return `${D[+i].slice(5)}=T1·${a}`; }).join(' '));
  expect(errors).toEqual([]);
});
