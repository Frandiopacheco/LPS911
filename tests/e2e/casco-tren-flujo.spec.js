// Casco › Tren en tablet: el ciclo completo como lo usa el dueño (10-12-2026, «las he probado y no funcionan»): escribir el tren tipo,
// Proyectar, Reprogramar desde aquí (sector escrito tarde; un sector que ahora dura más). docs/ia/casco.md «Tren en tablet».
import { test, expect } from '@playwright/test';
import { openApp, ttSet } from './helpers.js';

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
  await page.waitForTimeout(700);
}
const cell = (page, ri, d) => page.locator(`#ctw tr[data-ctf="frA"][data-ri="${ri}"] td.ctc[data-d="${d}"]`);
async function write(page, ri, d, txt) {
  const c = cell(page, ri, d); await c.tap(); await page.waitForTimeout(150); if (!(await page.locator('.ctedi').count())) await c.tap();   /* si ya era la celda elegida, el primer toque abre el editor */
  await expect(page.locator('.ctedi')).toBeVisible(); await page.keyboard.type(txt); await page.keyboard.press('Enter');
}
/* la fila ri como «mm-dd=T1·A3 …», ordenada por día */
const rowTxt = (page, ri, n) => page.evaluate(([ri, n]) => { const k = ctRows('frA')[ri].k; return ctLive().filter(x => ctKey(x) === k).flatMap(x => x.days.map(d => [d, ctTag(S.amb.get(x.ambId))])).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).slice(0, n).map(z => z[0].slice(5) + '=' + z[1]).join(' '); }, [ri, n]);

/* obra de ejemplo como la del dueño: «Frente A» con sectores A1…A8 en cada techo y nada programado; D[i]: i días hábiles después de pasado mañana */
async function armar(page) {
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
  return { D, d0 };
}

test('casco: Tren en tablet: tren tipo → Proyectar → Reprogramar (sector escrito tarde) → Reprogramar (dura más)', async ({ page }) => {
  test.setTimeout(90000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await armar(page);
  await expect(page.locator('#ctw td.ctc').first()).toBeVisible();

  /* 1. tren tipo: A1 del T1 en diagonal (filas 0 y 1) y Proyectar hasta T2 */
  await write(page, 0, D[0], 'T1 A1'); await write(page, 1, D[1], 'T1 A1');
  await page.locator('[data-ctpj="frA"]').tap();
  await page.locator('#crp_to').selectOption('n1');                          /* el mismo nivel del modelo: completa sus sectores */
  await expect(page.locator('#crp_ok')).toHaveText('Proyectar 2 partidas');
  await page.locator('#crp_to').selectOption('n2');
  await expect(page.locator('#ctrm .ctsg td .ctsk.n')).toHaveCount(30);      /* vista previa dibujada: lo que se programa (2 filas × 15 sectores) */
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/proyectar-grafico.png' });
  await page.locator('#ctrm [data-crv="b"]').tap();
  await expect(page.locator('#ctrm .ctsg td .ctsk')).toHaveCount(2);          /* «Ahora»: solo el tren tipo */
  await page.locator('#ctrm [data-crv="a"]').tap();
  await page.locator('#ctrm [data-crb="ok"]').tap();
  const S0 = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
  const at = L => L.map(x => { const [a, i] = x.split('@'); return `${D[+i].slice(5)}=T1·${a}`; }).join(' ');
  await expect.poll(() => rowTxt(page, 0, 10)).toBe([...S0.map((a, i) => `${D[i].slice(5)}=T1·${a}`), `${D[8].slice(5)}=T2·A1`, `${D[9].slice(5)}=T2·A2`].join(' '));
  expect(await rowTxt(page, 1, 3)).toBe(at(['A1@1', 'A2@2', 'A3@3']));     /* la fila de abajo, un día detrás (su desfase del tren tipo) */

  /* 2. A3 (estaba en D[2]) se hace en D[4], encima de A5: el código corto es el del T1 y escribir encima reemplaza (A5 sale de esa celda y
     queda en cola; A3 deja D[2], 16-12-2026) y avisa con «⟳ Reprogramar lo que sigue» */
  await write(page, 0, D[4], 'A3');
  await expect.poll(() => page.evaluate(d => wsCell(ctWS(), 'frA', ctRows('frA')[0].k, d).map(y => ctTag(S.amb.get(y.ambId))).join(), D[4])).toBe('T1·A3');
  await expect(page.locator('#toast')).toContainText('Reprogramar');
  expect(await rowTxt(page, 0, 4)).toBe(at(['A1@0', 'A2@1', 'A4@3', 'A3@4']));
  await longPress(page, cell(page, 0, D[4]));
  await expect(page.locator('.cspop')).toHaveCount(0);                        /* al soltar el dedo no se abre la Ficha ni otra opción */
  await page.locator('#pop [data-do="rp"]').first().tap();
  await expect(page.locator('#ctrm .ctsg td .ctsk.m')).toHaveCount(1);       /* vista previa dibujada, con el sector escrito */
  await expect(page.locator('#crp_bad')).toHaveCount(0);                     /* la fila de abajo se corre sola (cascada): nada en rojo */
  await page.locator('#ctrm [data-crb="ok"]').tap();
  /* lo que seguía se rehace detrás de A3, con A5 (en cola) de vuelta en su orden; A4 (que estaba en D[3], antes que A3) también va detrás */
  await expect.poll(() => rowTxt(page, 0, 8)).toBe(at(['A1@0', 'A2@1', 'A3@4', 'A4@5', 'A5@6', 'A6@7', 'A7@8', 'A8@9']));
  expect(await rowTxt(page, 1, 4)).toBe(at(['A1@1', 'A2@2', 'A3@5', 'A4@6']));     /* la de abajo, solo lo necesario: un día detrás de la de arriba */

  /* 3. en la fila 1, A5 (D[7]) ahora dura dos días: se escribe también en D[8] (encima de A6, que queda en cola); en «✎ Tren tipo» esa fila
     pasa a 2 días (con el dedo: +); y «Reprogramar» desde D[7] */
  await write(page, 1, D[8], 'A5');
  expect(await rowTxt(page, 1, 6)).toBe(at(['A1@1', 'A2@2', 'A3@5', 'A4@6', 'A5@7', 'A5@8']));
  await page.locator('[data-cttipo="frA"]').tap();
  await expect(page.locator('#ctt [data-ttb]')).toHaveCount(2);
  await page.locator('#ctt [data-ttb]').nth(1).locator('[data-ttd="+"]').tap();
  await expect(page.locator('#ctt [data-ttb]').nth(1).locator('b')).toHaveText('2 días');
  await page.locator('#ctt [data-tta="save"]').tap();
  await page.locator('#ctt [data-tta="x"]').tap();
  await expect(page.locator('#ctw td.ctc').first()).toBeVisible();
  await longPress(page, cell(page, 1, D[7]));
  await page.locator('#pop [data-do="rp"]').first().tap();
  await expect(page.locator('#crp_to')).toHaveValue('n2');
  await page.locator('#ctrm [data-crb="ok"]').tap();
  /* A6 (de la cola) y los siguientes, 2 días cada uno y detrás de la fila de arriba: empieza un día después y termina dos después que ella */
  await expect.poll(() => rowTxt(page, 1, 9)).toBe(at(['A1@1', 'A2@2', 'A3@5', 'A4@6', 'A5@7', 'A5@8', 'A6@9', 'A6@10', 'A7@11']));
  expect(errors).toEqual([]);
});

/* auditoría con el dueño (10-12-2026): el tren tipo quedó en el pasado y el tren se desordenó (un sector suelto más adelante, otros faltan).
   16-12-2026: ⇡ Proyectar solo alarga (sigue desde el último sector programado); para ordenar lo de en medio, «Aplicar el tren tipo» con
   «Juntar»: lo que falta empieza mañana, un sector tras otro; nada se pierde ni se junta */
test('casco: Tren › Proyectar a medio camino con el tren tipo en el pasado y un sector suelto', async ({ page }) => {
  test.setTimeout(90000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await armar(page);
  const o = await page.evaluate(async D => { const t = todayIso(), y2 = wshift(t, -2), k = ctRows('frA')[0].k, A = ctSecs('n1', 'E', 'frA'); const row = ctRows('frA')[0];
    const ws = ctWS(); wsAdd(ws, 'frA', row, A[0].id, y2); wsAdd(ws, 'frA', row, A[4].id, D[6]);
    for (const q of wsOps(ws)) await fcol('acts').doc(q.id).set(q.after);   /* directo a la base: un día pasado pediría confirmar */
    return { k, y2, t, a: A.map(x => x.id) }; }, D);
  await expect.poll(() => page.evaluate(k => ctLive().filter(x => ctKey(x) === k).length, o.k)).toBe(2);
  await page.locator('[data-ctpj="frA"]').tap();
  await page.locator('#crp_to').selectOption('n1');
  await expect(page.locator('#crp_ok')).toHaveText('Proyectar 1 partida');
  await page.locator('#ctrm [data-crb="ok"]').tap();
  const tm = await page.evaluate(() => csTomorrow());
  /* solo alarga: A6…A8 detrás de A5 (D[6]); lo de en medio no se toca */
  await expect.poll(() => rowTxt(page, 0, 5)).toBe([`${o.y2.slice(5)}=T1·A1`, ...['A5', 'A6', 'A7', 'A8'].map((a, i) => `${D[6 + i].slice(5)}=T1·${a}`)].join(' '));
  /* Aplicar el tren tipo desde A2 con «Juntar»: un sector tras otro desde mañana */
  await page.evaluate(o => { const P = ctSched('frA', 't', { from: o.a[1], to: 'n1', gap: 0, junta: true }); apply(P.ops, 'aplicar'); }, o);
  const exp = await page.evaluate(([y2, tm]) => [`${y2.slice(5)}=T1·A1`, ...['A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'].map((a, i) => `${wshift(tm, i).slice(5)}=T1·${a}`)].join(' '), [o.y2, tm]);
  await expect.poll(() => rowTxt(page, 0, 8)).toBe(exp);
  /* otra vez: ya está así, no cambia nada */
  expect(await page.evaluate(() => ctProjPlan('frA', { model: 'n1', to: 'n1', gap: 0 }).ops.length)).toBe(0);
  /* el administrador reprograma desde un día pasado (A1, hace dos días): no se agregan días en hoy ni en el pasado (Codex) */
  expect(await page.evaluate(o => { const P = ctSched('frA', 'r', { k: o.k, a0: S.amb.get(o.a[0]), T: o.y2, to: 'n1', gap: 0 }); const t = todayIso();
    return P.ops.every(z => { const b = ((z.before || {}).days || []).filter(d => d <= t).sort().join(), a = ((z.after || {}).days || []).filter(d => d <= t).sort().join(); return a === b; }); }, o)).toBe(true);
  expect(errors).toEqual([]);
});

/* 10-12-2026, el dueño («mira lo que me sale»): su tren tipo tenía días viejos sueltos (A1 escrito antes en otro día y la proyección de la
   semana pasada que nunca se cumplió). Reprogramar ponía 2 días por sector y la fila de abajo con huecos; un día pasado sin cumplir no cuenta (`ctRep`) */
test('casco: Tren › días viejos sin cumplir no tuercen la receta de Reprogramar ni de Proyectar', async ({ page }) => {
  test.setTimeout(90000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await armar(page);
  page.on('dialog', d => d.accept());   /* hoy tiene el plan cerrado: el administrador escribe igual */
  /* por fila, día (hábiles desde hoy) de A1…A5 del T1; y los días viejos: A1 de la fila 0 también ayer y hace 8 días, A2…A5 hace 12…9 días */
  const o = await page.evaluate(async () => {
    const R = ctRows('frA'), t = todayIso(), A = ctSecs('n1', 'E', 'frA'), off = [0, 0, 1], ws = ctWS();
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) wsAdd(ws, 'frA', R[r], A[i].id, wshift(t, off[r] + i));
    apply(wsOps(ws), 'armar');
    const get = (r, i) => ctLive().find(x => ctKey(x) === R[r].k && x.ambId === A[i].id);
    for (let h = 0; h < 50 && !get(2, 4); h++) await new Promise(z => setTimeout(z, 100));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const y = get(r, i); const old = i ? [wshift(t, -13 + i)] : r ? [] : [wshift(t, -8), wshift(t, -1)]; if (old.length) await fcol('acts').doc(y.id).update({ days: [...old, ...y.days].sort() }); }
    return { t, k: R.slice(0, 3).map(r => r.k), A: A.map(a => a.id), D: Array.from({ length: 12 }, (_, i) => wshift(t, i)) };
  });
  await expect.poll(() => page.evaluate(o => ctLive().find(x => ctKey(x) === o.k[0] && x.ambId === o.A[0]).days.length, o)).toBe(3);
  const r = await page.evaluate(o => {
    const days = (P, ri, i) => { const y = ctLive().find(x => ctKey(x) === o.k[ri] && x.ambId === o.A[i]); const q = P.ops.find(z => z.id === y.id); return ((q ? q.after.days : y.days) || []).filter(d => d > o.t).join(); };
    const P = ctSched('frA', 'r', { k: o.k[0], a0: S.amb.get(o.A[1]), T: o.D[1], to: 'n1', gap: 0 });
    const Q = ctProjPlan('frA', { model: 'n1', to: 'n1', gap: 0, rows: new Set(o.k) });
    const nx = (P, ri) => { const q = P.ops.find(z => z.after && ctKey(z.after) === o.k[ri] && z.after.ambId === o.A[5]); return q ? q.after.days.join() : ''; };
    return { a3: days(P, 0, 2), b2: days(P, 1, 1), c2: days(P, 2, 1), pa3: days(Q, 0, 2), pb2: days(Q, 1, 1), pc2: days(Q, 2, 1), p6: [0, 1, 2].map(ri => nx(Q, ri)) };
  }, o);
  /* un día por sector y la fila de abajo con el desfase del tren tipo (0 y 1), como estaba: nada se mueve */
  expect([r.a3, r.b2, r.c2]).toEqual([o.D[2], o.D[1], o.D[2]]);
  expect([r.pa3, r.pb2, r.pc2]).toEqual([o.D[2], o.D[1], o.D[2]]);
  expect(r.p6).toEqual([o.D[5], o.D[5], o.D[6]]);   /* Proyectar sigue con A6, un día, con el mismo desfase */
  expect(errors).toEqual([]);
});

/* 10-12-2026, el dueño: «mejor una opción de cambiar el tren tipo y ahí modificar gráficamente las duraciones; y añadir o quitar actividades».
   «✎ Tren tipo» dentro del Tren: con el dedo se arrastra una barra (empieza un día después), se quita una actividad, se agrega otra y
   «Aplicar a lo que viene…» rehace el tren con eso; lo quitado se quita desde ese sector y se deshace con un solo Deshacer */
test('casco: Tren › ✎ Tren tipo: arrastrar con el dedo, quitar y agregar actividades, y aplicar a lo que viene', async ({ page }) => {
  test.setTimeout(90000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const { D } = await armar(page);
  /* tren tipo escrito: A1 del T1 en diagonal en las filas 0, 1 y 2, y proyectado en el T1 */
  await page.evaluate(D => { const R = ctRows('frA'), A = ctSecs('n1', 'E', 'frA'), w = ctWS(); [0, 1, 2].forEach(r => wsAdd(w, 'frA', R[r], A[0].id, D[r])); apply(wsOps(w), 'tipo'); }, D);
  await expect.poll(() => page.evaluate(() => ctTtGet('frA').r.size)).toBe(3);
  await page.evaluate(() => { const P = ctProjPlan('frA', { model: 'n1', to: 'n1', gap: 0 }); apply(P.ops, 'proyectar'); });
  await expect.poll(() => rowTxt(page, 2, 2)).toBe(`${D[2].slice(5)}=T1·A1 ${D[3].slice(5)}=T1·A2`);
  const k = await page.evaluate(() => ctRows('frA').slice(0, 3).map(r => r.k));

  await page.locator('[data-cttipo="frA"]').tap();
  await expect(page.locator('#ctt [data-ttb]')).toHaveCount(3);
  /* quitar la fila 2 (☰ › Quitar) */
  await page.locator(`#ctt [data-ttm="${k[2]}"]`).tap();
  await page.locator('#pop [data-do="rm"]').tap();
  await expect(page.locator(`#ctt [data-ttr="${k[2]}"]`)).toHaveClass(/del/);
  /* agregar una actividad nueva (otra, con su nombre) */
  page.once('dialog', d => d.accept('Encofrado de escalera'));
  await page.locator('#ctt [data-tta="add"]').tap();
  await page.locator('#pop [data-do="other"]').tap();
  await expect(page.locator('#ctt [data-ttb]')).toHaveCount(3);
  const kn = await page.evaluate(() => ctRows('frA').find(r => r.name === 'Encofrado de escalera').k);
  /* arrastrar con el dedo la barra de la fila 1 un día a la derecha */
  const bar = page.locator(`#ctt [data-ttb="${k[1]}"]`), b = await bar.boundingBox(), W = await page.locator('#ctt .cttc').first().evaluate(e => e.offsetWidth);
  const cdp = await page.context().newCDPSession(page), x = b.x + b.width - 30, y = b.y + b.height / 2;   /* sobre el «+»: si el dedo se mueve, arrastra */
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + W * i / 6, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(k => CTT.r.get(k).s, k[1])).toBe(2);
  await expect(page.locator('#ctt [data-tta="save"]')).toBeEnabled();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/tren-tipo.png' });
  /* aplicar desde T1·A1 (nadie empezó): la fila 0 se queda donde estaba, la 1 empieza 2 días después, la 2 se quita, la nueva queda en el día 2 (donde se agregó, antes de mover la 1) */
  await page.locator('#ctt [data-tta="go"]').click();
  await expect(page.locator('#ctrm')).toBeVisible();
  await expect(page.locator('#crp_f option:checked')).toHaveText('T1·A1');
  await expect(page.locator('#ctt')).toHaveCount(0);
  await page.locator('#ctrm [data-crb="ok"]').click();
  await expect.poll(() => rowTxt(page, 1, 2)).toBe(`${D[2].slice(5)}=T1·A1 ${D[3].slice(5)}=T1·A2`);
  expect(await rowTxt(page, 0, 2)).toBe(`${D[0].slice(5)}=T1·A1 ${D[1].slice(5)}=T1·A2`);
  expect(await rowTxt(page, 2, 2)).toBe('');
  expect(await page.evaluate(([k, D]) => ctLive().filter(x => ctKey(x) === k).flatMap(x => x.days).sort()[0], [kn, D])).toBe(D[1]);
  /* se guardó en el frente: el tren tipo ya no tiene la fila 2 y sí la nueva */
  expect(await page.evaluate(([a, b]) => { const T = ctTtGet('frA'); return [T.saved, T.r.has(a), T.r.has(b), T.x.has(a)]; }, [k[2], kn])).toEqual([true, false, true, true]);
  /* un solo Deshacer vuelve el tren como estaba */
  await page.evaluate(() => undo());
  await expect.poll(() => rowTxt(page, 2, 2)).toBe(`${D[2].slice(5)}=T1·A1 ${D[3].slice(5)}=T1·A2`);
  expect(errors).toEqual([]);
});
