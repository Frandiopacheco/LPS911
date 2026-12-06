// Planos › Digitalizar la planta (planos-dig.js, etapa 1): datos generales leídos del plano, apoyos con clase y luces libres;
// la pantalla por pasos sobre una planta de estructuras en DXF. Storage se simula en memoria, como en planos-dxf.spec.js.
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';
import { dxfDemo } from './dxf-demo.js';

const memStorage = () => {
  window.__ST = new Map();
  window.plPut = async (p, blob) => { window.__ST.set(p, blob); };
  window.plGet = async p => { const b = window.__ST.get(p); if (!b) throw new Error('404 ' + p); return b; };
};

test('digitalizar (puras): datos del membrete y del título, clase de cada apoyo y luz libre entre caras', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    const t = (s, x, y, h) => [s, x, y, h || 2, 0];
    const G = { L: [{ n: 'MEMBRETE', l: [], p: [], c: [], t: [t('LÁMINA:', 900, 900), t('E-19', 905, 910, 6), t('PLANO:', 700, 900), t('ENCOFRADO 1º PISO, CORTES Y DETALLES', 705, 912), t('ESPECIALIDAD:', 700, 860), t('ESTRUCTURAS', 705, 870),
      t('ESC: 1/100 - 1/25', 900, 930), t('FECHA: 04/12/23', 950, 930), t('NOMBRE DEL ARCHIVO: OBRA-E19-ENCOFRADO.DWG.', 700, 940), t('ING. FULANO DE TAL - C.I.P. 1', 500, 900)] },
      { n: 'TITULOS', l: [], p: [], c: [], t: [t('ENCOFRADO 1º PISO (NFP.+4.25 y NFP.+3.95)', 300, 600, 8), t('CORTE 1-1', 100, 700, 5), t('DETALLE TÍPICO DE DINTEL', 400, 700, 9)] },
      { n: 'TEXTOS', l: [], p: [], c: [], t: [t('LOSA MACIZA h=.20', 300, 300), t('S/C=500 Kg/m2', 300, 320), t('NFP.+4.25', 200, 200), t('LA LOSA MACIZA DE h=.20m LLEVARÁ UNA MALLA', 100, 800)] }] };
    const D = dxfDatos(G);
    /* 1 px = 1 cm. Ejes 1 (y = 1000) y A, B, C (x = 1000, 1800, 2600). Columnas de 0.40 en A-1 y C-1, una placa de 1.60 × 0.25 en B-1,
       una columna fuera de los ejes y un muro: dos rectángulos anidados de 30 × 12 m y 29.5 × 11.5 m */
    const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const mpp = 0.01;
    const R = { ej: [{ n: '1', p: [500, 1000, 3000, 1000] }, { n: 'A', p: [1000, 500, 1000, 1500] }, { n: 'B', p: [1800, 500, 1800, 1500] }, { n: 'C', p: [2600, 500, 2600, 1500] }],
      col: [{ p: rc(980, 980, 1020, 1020) }, { p: rc(1720, 988, 1880, 1012) }, { p: rc(2580, 980, 2620, 1020) }, { p: rc(1380, 1300, 1420, 1340) }, { p: rc(300, 400, 3300, 1600) }, { p: rc(325, 425, 3275, 1575) }] };
    const A = dxfApoyos(R, mpp); const LL = dxfLuzLibre(R.ej, A, mpp);
    return { D, A: A.map(a => [a.cls, a.b, a.h, a.eje]), LL: LL.map(v => [v.eje, v.L, v.de, v.a2]), ter: dxfTercio(LL.find(v => v.eje === '1' && v.de === 'col')).map(Math.round) };
  });
  expect(r.D).toMatchObject({ cod: 'E-19', tit: 'ENCOFRADO 1º PISO, CORTES Y DETALLES', disc: 'ESTRUCTURAS', esc: '1/100 - 1/25', fecha: '04/12/23', arch: 'OBRA-E19-ENCOFRADO.DWG',
    titp: 'ENCOFRADO 1º PISO (NFP.+4.25 y NFP.+3.95)', nfp: ['+4.25', '+3.95'], sc: '500 Kg/m2' });
  expect(r.D.losa).toEqual([{ tipo: 'maciza', h: 0.2 }]);
  expect(r.A).toEqual([['col', 0.4, 0.4, '1-A'], ['pla', 0.24, 1.6, '1-B'], ['col', 0.4, 0.4, '1-C'], ['col', 0.4, 0.4, ''], ['mur', 12, 30, ''], ['mur', 11.5, 29.5, '']]);
  /* eje 1: muro → A (6.55 m, desde la cara interior), A → placa (7.00), placa → C (7.00), C → muro (6.55); en los ejes A, B y C, del apoyo a cada cara del muro */
  const e1 = r.LL.filter(v => v[0] === '1');
  expect(e1).toEqual([['1', 6.55, 'mur', 'col'], ['1', 7, 'col', 'pla'], ['1', 7, 'pla', 'col'], ['1', 6.55, 'col', 'mur']]);
  expect(r.LL.filter(v => v[0] === 'A').map(v => v[1])).toEqual([5.55, 5.55]);
  expect(r.ter).toEqual([1253, 1000, 1487, 1000]);   /* tercio central del vano A–placa: de 10.20 + 7/3 a 10.20 + 14/3 m */
  expect(errors).toEqual([]);
});

test('digitalizar: pantalla por pasos sobre una planta EST en DXF; confirma datos y apoyos sin desalistar el plano', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await openApp(page, { as: 'admin', editar: false });
  await page.evaluate(memStorage);
  await page.evaluate(() => goMod('pla'));
  await page.click('#tabs [data-tab="pcar"]');
  await page.setInputFiles('#plfile', { name: '2459243-PTSA-XXX-P03-P2D-EST-E05-E03_ENCOFRADO TERCER PISO.dxf', mimeType: 'application/dxf', buffer: Buffer.from(dxfDemo()) });
  await page.click('#plqbar [data-q="go"]');
  await expect(page.locator('#plst0')).toContainText('Listo', { timeout: 90_000 });
  await page.evaluate(async () => { const pid = [...S.pis.values()][0].id; await fcol('plb').doc('EST_E03').update({ pisoId: pid }); });
  await page.click('#tabs [data-tab="pbib"]');
  await page.click('.plc[data-pl="EST_E03"]');
  await page.click('#plv [data-pv="dig"]');
  const box = page.locator('#pdg');
  await expect(box.locator('.pdgst')).toHaveCount(6);
  await expect(page.locator('#plv')).toHaveCount(0);   /* el visor se cierra: un solo plano en memoria */
  /* sin alistar: el paso 3 está cerrado y los 4–6 son de etapas siguientes */
  await expect(box.locator('.pdgst[data-pdg="st:3"]')).toBeDisabled();
  await expect(box.locator('.pdgst[data-pdg="st:4"]')).toBeDisabled();
  await expect(box.locator('.pdgtb')).toContainText('E03');
  /* paso 1: confirmar guarda `dg` y marca «Datos del plano» de Alistar */
  await box.locator('[data-pdg="ok1"]').click();
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E03').dg)).toBe(true);
  let d = await page.evaluate(() => window.__dbGet('plb', 'EST_E03'));
  expect(d.dg).toMatchObject({ rev: 1 }); expect(d.dg.by).toBeTruthy(); expect(d.alc.chk.datos).toBeTruthy();
  await expect(box.locator('.pdgst[data-pdg="st:1"]')).toHaveClass(/ok/);
  await box.locator('.pdgst[data-pdg="st:2"]').click();
  /* paso 2: todo se corrige aquí, sin salir a Alistar (06-12-2026). Tocar un eje lo elige y renombrarlo guarda la corrección */
  await expect(box.locator('.pdgs [data-pdg="alis"]')).toHaveCount(0);
  await expect(box.locator('.pdgs .plall .palit').first()).toBeVisible();
  await page.evaluate(() => { const e = PDG.R.ej[0]; const v = PDG.tv, r = v.cv.getBoundingClientRect(), q = v.toScreen((e.p[0] + e.p[2]) / 2, (e.p[1] + e.p[3]) / 2); pdgTap(r.left + q.x, r.top + q.y); });
  await expect(box.locator('.palsel')).toContainText('Eje');
  const ej0 = await page.evaluate(() => PAL.sel.n);
  page.once('dialog', dl => dl.accept('ZZ'));
  await box.locator('.palsel [data-pal="sel:ren"]').click();
  await expect.poll(() => page.evaluate(() => ((PLB.get('EST_E03').fix || {}).L || []).length)).toBe(1);
  d = await page.evaluate(() => window.__dbGet('plb', 'EST_E03'));
  expect(d.fix.L[0]).toMatchObject({ k: 'ejRen', n: ej0, a: 'ZZ' });
  await expect.poll(() => page.evaluate(() => PDG.R.ej.some(e => e.n === 'ZZ'))).toBe(true);
  /* deshacerla desde «Correcciones» */
  await box.locator('.palfx summary').click();
  await box.locator('.palfx [data-pal^="fxdel:"]').click();
  await expect.poll(() => page.evaluate(() => PLB.get('EST_E03').fix.L.length)).toBe(0);
  /* «+ Agregar eje» traza con Medir sobre este mismo visor y Esc lo cierra sin salir de la pantalla */
  await box.locator('.pdgs [data-pal="ejAdd"]').first().click();
  await expect(box.locator('.plmbar [data-pm="ctnok"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box.locator('.plmbar')).toHaveCount(0);
  await expect(page.locator('#pdg')).toBeVisible();
  expect(await page.evaluate(() => PDG.tv.onTap === pdgTap)).toBe(true);
  /* el contorno se traza aquí mismo, con Medir sobre el visor de Digitalizar */
  await box.locator('.pdgs [data-pal="ctn"]').click();
  await page.evaluate(() => { const v = PDG.tv; PLM.L.area = [[.2, .2], [.8, .2], [.8, .8], [.2, .8]].map(([a, b]) => ({ x: v.W * a, y: v.H * b })); plmBar(); });
  await box.locator('.plmbar [data-pm="ctnok"]').click();
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E03').ctn)).toBe(true);
  /* «Revisado» de un punto: la casilla guarda en `alc.chk` (como en Alistar) */
  await box.locator('.pdgs [data-palc="ejes"]').check();
  await expect.poll(() => page.evaluate(() => !!((PLB.get('EST_E03').alc || {}).chk || {}).ejes)).toBe(true);
  /* confirmar lo pendiente y marcar listo, todo desde Digitalizar */
  await page.evaluate(async () => { const p = PLB.get('EST_E03'); const S = palState(PAL.C.it, palAlc(p).chk); const chk = { ...palAlc(p).chk }; for (const x of S.L) if (x.ef === 'warn') chk[x.id] = { n: '', t: NOW(), by: me.email }; await fcol('plb').doc('EST_E03').update({ alc: { rev: 1, chk } }); });
  await expect(box.locator('.pdgs [data-pal="ok"]')).toBeEnabled();
  await box.locator('.pdgs [data-pal="ok"]').click();
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E03').ok)).toBe(true);
  await expect(box.locator('.pdgs')).toContainText('Plano listo');
  await expect(box.locator('.pdgst[data-pdg="st:3"]')).toBeEnabled();
  await box.locator('.pdgst[data-pdg="st:3"]').click();
  await expect(box.locator('.pdggr')).toHaveCount(2);   /* 4 columnas de 0.40 y la de 0.50 (otra sección) */
  await expect(box.locator('.pdgs')).toContainText('5 apoyos reconocidos');
  await expect(box.locator('.pdgs')).toContainText('4 vanos');
  /* tocar una columna muestra su ficha */
  await page.evaluate(() => { const a = PDG.A[1]; const v = PDG.tv, r = v.cv.getBoundingClientRect(), q = v.toScreen(a.x, a.y); pdgTap(r.left + q.x, r.top + q.y); });
  await expect(box.locator('.pdgcard')).toContainText('Columna 2-B');
  await expect(box.locator('.pdgcard')).toContainText('0.40 × 0.40');
  /* «Apoyos revisados» no devuelve el plano a «Por alistar» */
  await box.locator('[data-pdg="ok3"]').click();
  await expect.poll(() => page.evaluate(() => !!(PLB.get('EST_E03').dg || {}).apo)).toBe(true);
  d = await page.evaluate(() => window.__dbGet('plb', 'EST_E03'));
  expect(d.dg.apo.n).toEqual({ col: 5 }); expect(d.dg.apo.v).toBe(4); expect(d.ok).toBeTruthy(); expect(d.dg.cod !== undefined).toBe(true);
  /* «No es columna» desde la ficha: guarda la corrección y el plano SIGUE listo (la verificación sigue pasando: `ok` se rehace en la misma escritura) */
  await box.locator('.pdgcard [data-pal="sel:cdel"]').click();
  await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).map(f => f.k).join())).toBe('colDel');
  d = await page.evaluate(() => window.__dbGet('plb', 'EST_E03'));
  expect(d.ok).toBeTruthy(); expect(d.ok.sum).toMatchObject({ fix: 1, col: 4 });
  await expect.poll(() => page.evaluate(() => PDG.A.length)).toBe(4);
  expect(await page.evaluate(() => PDG.step)).toBe(3);
  /* si tras el cambio quedara algo por confirmar, `ok` no se rehace (el plano pasa a «por verificar») */
  const r2 = await page.evaluate(async () => { const p = PLB.get('EST_E03'); const q = { ...p, alc: { rev: 1, chk: {} } }; delete q.ok; return !!palOkDoc(q, palCheckFull(q, PAL.G)); });
  expect(r2).toBe(false);   /* sin los «Revisado», la misma verificación no deja rehacer `ok` */
  /* cerrar a mitad de un trazo no deja Medir prendido */
  await box.locator('.pdgs [data-pal="colAdd"]').click();
  await expect(box.locator('.plmbar')).toBeVisible();
  /* salir vuelve al visor del mismo plano y en el mismo encuadre */
  const v0 = await page.evaluate(() => { const v = PDG.tv.getView(); PDG.tv.setView({ ...v, k: v.k * 2 }); return PDG.tv.getView(); });
  await box.locator('.pdgh [data-pdg="x"]').first().click();
  await expect(page.locator('#pdg')).toHaveCount(0);
  await expect(page.locator('#plv')).toBeVisible();
  expect(await page.evaluate(() => PLV.id)).toBe('EST_E03');
  expect(await page.evaluate(() => PLM.on)).toBe(false);
  await expect(page.locator('.plmbar')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => PLV.tv.getView().k)).toBeCloseTo(v0.k, 2);
  expect(errors).toEqual([]);
});
