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

test('vigas (puras): dos tramos casi encimados (líneas dobles) tienen clave propia y «No es viga» cae en el elegido, no en el primero', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    /* 1 px = 1 cm. Cuatro caras verticales: dos líneas dobles a 1,5 cm → dos tramos con el mismo centro, de 0.825 y 0.855 m */
    const mpp = 0.01; const R = { ej: [], col: [], tx: [], ln: [3000, 2000, 3000, 2140, 3001.5, 2000, 3001.5, 2140, 3084, 2000, 3084, 2140, 3085.5, 2000, 3085.5, 2140] };
    const V = dxfVigas(R, [], mpp, []); const T = V.T.filter(t => t.d === 'v'); const b = T[1];
    const V2 = dxfVigas(R, [], mpp, [{ k: 'vgNo', d: 'v', x: b.x, y: b.y, w: b.an, id: 'a' }]);
    const V3 = dxfVigas(R, [], mpp, [{ k: 'vgNo', d: 'v', x: b.x, y: b.y, id: 'a' }]);   /* corrección de antes, sin ancho: como siempre, al primero */
    return { n: T.length, same: T[0].x === T[1].x && T[0].y === T[1].y, keys: T.map(t => t.k), st2: V2.T.map(t => [t.an, t.st]), st3: V3.T.map(t => t.st) };
  });
  expect(r.n).toBe(2); expect(r.same).toBe(true);
  expect(new Set(r.keys).size).toBe(2);
  expect(r.st2.find(x => x[1] === 'no')[0]).toBe(r.st2[1][0]);   /* el segundo, por su ancho */
  expect(r.st2.filter(x => x[1] === 'no').length).toBe(1);
  expect(r.st3[0]).toBe('no');
  expect(errors).toEqual([]);
});

test('vigas (puras): un tramo que quedó corto se alarga hasta el apoyo (vgExt) y las demás decisiones siguen cayendo en él', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    /* 1 px = 1 cm. Columnas en x = 1000 y 1800; la cara de abajo de la viga se corta en x = 1400 (una línea de ducto): el tramo queda de 3.80 m */
    const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const mpp = 0.01;
    const R = { ej: [], tx: [], col: [{ p: rc(980, 980, 1020, 1020) }, { p: rc(1780, 980, 1820, 1020) }], ln: [1020, 985, 1780, 985, 1020, 1015, 1400, 1015] };
    const A = dxfApoyos(R, mpp); const row = V => V.T.map(t => [t.L, t.ap.join('>'), t.st, !!t.ext]);
    const V = dxfVigas(R, A, mpp, []); const t = V.T[0]; const ext = { k: 'vgExt', d: 'h', x: t.x, y: t.y, w: t.an, p: [1020, 1000, 1780, 1000], id: 'a' };
    const V2 = dxfVigas(R, A, mpp, [ext]);
    /* acortada hasta dejar el ancla fuera: «No es viga» (con el ancla del tramo leído) sigue cayendo en ella */
    const V3 = dxfVigas(R, A, mpp, [{ ...ext, p: [1020, 1000, 1100, 1000] }, { k: 'vgNo', d: 'h', x: t.x, y: t.y, w: t.an, id: 'b' }]);
    const V4 = dxfVigas(R, A, mpp, [{ ...ext, p: [1020, 1000, 1030, 1000] }]);   /* menos de 0.30 m: no se aplica */
    return { a: row(V), b: row(V2), c: row(V3), d: row(V4), key: V.T[0].k === V2.T[0].k };
  });
  expect(r.a).toEqual([[3.8, 'col>', 'rev', false]]);
  expect(r.b).toEqual([[7.6, 'col>col', 'rev', true]]);
  expect(r.c).toEqual([[0.8, 'col>', 'no', true]]);
  expect(r.d).toEqual(r.a); expect(r.key).toBe(true);
  expect(errors).toEqual([]);
});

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

test('vigas (puras): un voladizo corto con rótulo va al grupo «Voladizos» y no a «Un extremo sin apoyo»; «Es voladizo» y «No es voladizo» a mano', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    /* 1 px = 1 cm. Dos columnas de 0.40; de la primera sale un voladizo de 1.20 m con rótulo, de la segunda una viga de 4 m con un extremo libre */
    const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const mpp = 0.01;
    const R = { ej: [], col: [{ p: rc(980, 980, 1020, 1020) }, { p: rc(980, 1980, 1020, 2020) }],
      ln: [1020, 985, 1140, 985, 1020, 1015, 1140, 1015, 1020, 1985, 1420, 1985, 1020, 2015, 1420, 2015],
      tx: [{ t: '(.30x.60)', x: 1080, y: 960, r: 0 }, { t: '(.30x.60)', x: 1200, y: 1960, r: 0 }] };
    const A = dxfApoyos(R, mpp); const row = t => [t.L, t.ap.join('>'), t.st, t.g, t.vol];
    const V = dxfVigas(R, A, mpp, []); const c = V.T.find(t => t.L < 2), l = V.T.find(t => t.L > 2);
    const V2 = dxfVigas(R, A, mpp, [{ k: 'vgVol', d: 'h', x: c.x, y: c.y, w: c.an, v: 0, id: 'a' }, { k: 'vgVol', d: 'h', x: l.x, y: l.y, w: l.an, v: 1, id: 'b' }]);
    const V3 = dxfVigas(R, A, mpp, [{ k: 'vgSi', d: 'h', x: c.x, y: c.y, w: c.an, id: 'a' }]);
    return { T: V.T.map(row), T2: V2.T.map(row), T3: V3.T.map(row) };
  });
  expect(r.T).toEqual([[1.2, 'col>', 'rev', 'vol', 1], [4, 'col>', 'rev', 'ext', 0]]);
  expect(r.T2).toEqual([[1.2, 'col>', 'rev', 'ext', 0], [4, 'col>', 'ok', 'man', 1]]);
  expect(r.T3[0]).toEqual([1.2, 'col>', 'ok', 'man', 1]);   /* aceptado: sigue sabiéndose que es voladizo */
  expect(errors).toEqual([]);
});

test('losas (puras): el paño entre cuatro vigas, un ducto chico y los pasos de una escalera; tipo, espesor y nivel a mano', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    /* 1 px = 1 cm. Cuatro columnas de 0.40 y cuatro vigas de 0.30 entre sus caras: un paño de 5.70 × 3.70 m. Adentro, un ducto de 0.60 × 0.60
       y una escalera de 1.20 × 1.20 partida en 4 pasos */
    const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const mpp = 0.01; const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y0, x1, y1, x1, y1, x0, y1, x0, y1, x0, y0];
    const R = { ej: [], col: [[1000, 1000], [1600, 1000], [1000, 1400], [1600, 1400]].map(([x, y]) => ({ p: rc(x - 20, y - 20, x + 20, y + 20) })),
      ln: [1020, 985, 1580, 985, 1020, 1015, 1580, 1015, 1020, 1385, 1580, 1385, 1020, 1415, 1580, 1415, 985, 1020, 985, 1380, 1015, 1020, 1015, 1380, 1585, 1020, 1585, 1380, 1615, 1020, 1615, 1380,
        ...box(1200, 1200, 1260, 1260), ...box(1400, 1100, 1520, 1220), 1430, 1100, 1430, 1220, 1460, 1100, 1460, 1220, 1490, 1100, 1490, 1220], tx: [] };
    const A = dxfApoyos(R, mpp); const V = dxfVigas(R, A, mpp, []); const geo = dxfLosaGeo(R, A, V.T, mpp);
    const row = z => [z.g, z.tp, z.st, z.n, Math.round(z.a * 10) / 10, z.h, z.nfp];
    const L = dxfLosas(geo, { h0: 0.2, nfp0: '+4.25', tx: [{ s: 'NFP. +3.95', x: 1100, y: 1300 }] }); const by = g => L.Z.find(z => z.g === g);
    const fx = [{ k: 'lsTp', x: by('chica').x, y: by('chica').y, tp: 'duc', id: 'a' }, { k: 'lsTp', x: by('esc').x, y: by('esc').y, tp: 'esc', id: 'b' }, { k: 'lsH', x: by('ok').x, y: by('ok').y, h: 0.25, id: 'c' }];
    const L2 = dxfLosas(geo, { h0: 0.2, nfp0: '+4.25', fixL: fx });
    /* borde ajustado a mano: la escalera se estira hasta cubrir el ducto, que desaparece; el paño pierde esa franja */
    const e0 = by('esc'); const geoB = dxfLosaGeo(R, A, V.T, mpp, [{ k: 'lsBox', x: e0.x, y: e0.y, b: [1200, 1100, 1520, 1260] }]); const LB = dxfLosas(geoB, { h0: 0.2 });
    const bx = { n: LB.Z.length, e: LB.Z.find(z => z.box), los: LB.Z.find(z => z.tp === 'los').a, same: dxfLosaAt(geoB, e0.x, e0.y) === dxfLosaAt(geoB, 1230, 1230) };
    /* zona trazada a mano: un vacío de 1 × 1 m dentro del paño */
    const geoA = dxfLosaGeo(R, A, V.T, mpp, [{ k: 'lsAdd', id: 'm1', tp: 'vac', p: [1050, 1050, 1150, 1050, 1150, 1150, 1050, 1150] }]); const LA = dxfLosas(geoA, { h0: 0.2 }); const za = LA.Z.find(z => z.add);
    bx.add = za ? [za.tp, za.g, za.a, za.fid] : null; bx.addLos = LA.Z.find(z => z.tp === 'los').a;
    return { box: bx, vig: V.T.map(t => t.st).join(), Z: L.Z.map(row).sort(), Z2: L2.Z.map(row).sort(), tot: pdgLsTot(L2.Z), at: dxfLosaAt(geo, 1000, 1000), out: dxfLosaAt(geo, 900, 900) };
  });
  expect(r.vig.split(',').filter(x => x === 'rev').length).toBe(4);   /* sin rótulo: por revisar, pero igual cierran el paño (los pasos salen descartados) */
  expect(r.Z).toEqual([['chica', '', 'rev', 1, 0.4, 0.2, '+4.25'], ['esc', '', 'rev', 4, 1.4, 0.2, '+4.25'], ['ok', 'los', 'ok', 1, 19.1, 0.2, '+3.95']]);
  expect(r.Z2).toEqual([['man', 'duc', 'ok', 1, 0.4, 0.2, '+4.25'], ['man', 'esc', 'ok', 4, 1.4, 0.2, '+4.25'], ['ok', 'los', 'ok', 1, 19.1, 0.25, '+4.25']]);
  expect(r.tot.n).toBe(1); expect(r.tot.vol).toBeCloseTo(r.tot.a * 0.25, 5); expect(r.tot.esc).toBeGreaterThan(1); expect(r.tot.duc).toBeGreaterThan(0.2);
  expect(r.box.n).toBe(2); expect(r.box.same).toBe(true); expect(r.box.e.a).toBeGreaterThan(4.5); expect(r.box.e.a).toBeLessThan(5.2); expect(r.box.los).toBeLessThan(16.5); expect(r.box.los).toBeGreaterThan(15);
  expect(r.box.add).toEqual(['vac', 'man', 1, 'm1']); expect(r.box.addLos).toBeCloseTo(18.05, 1);
  expect(r.at).toBe(-1); expect(r.out).toBe(-1);   /* una columna y el exterior no son zona */
  expect(errors).toEqual([]);
});

test('metrado (puras): columnas piso a piso, vigas de cara a cara con costados sin la losa y losas entre caras', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const mpp = 0.01;
    const A = [{ cls: 'col', b: 0.4, h: 0.4, p: rc(0, 0, 40, 40) }, { cls: 'col', b: 0.4, h: 0.4, p: rc(600, 0, 640, 40) }, { cls: 'mur', b: 0.2, h: 30, p: rc(0, 900, 3000, 920) }];
    const T = [{ st: 'ok', L: 5.6, sec: { b: 0.3, h: 0.6 } }, { st: 'ok', L: 2, sec: null }, { st: 'rev', L: 3, sec: { b: 0.3, h: 0.6 } }, { st: 'no', L: 9, sec: { b: 0.3, h: 0.6 } }];
    const Z = [{ st: 'ok', tp: 'los', a: 20, h: 0.2, nfp: '+4.25' }, { st: 'ok', tp: 'los', a: 5, h: 0, nfp: '' }, { st: 'ok', tp: 'esc', a: 4 }, { st: 'rev', tp: '', a: 1 }, { st: 'ok', tp: 'no', a: 50 }];
    return { sin: dxfMetrado(A, T, Z, mpp, { e0: 0.2 }), con: dxfMetrado(A, T, Z, mpp, { hp: 3, e0: 0.2 }) };
  });
  /* sin altura: las columnas no suman; viga 0.30×0.60×5.60 = 1.008 m³ y (0.30 + 2×0.40)×5.60 = 6.16 m²; losa 20×0.20 = 4 m³ y 25 m² de fondo */
  expect(r.sin.tot).toEqual({ conc: 5.01, enc: 31.16 });
  expect(r.sin.av.length).toBe(6);   /* falta altura, muro, viga sin sección, viga por revisar, losa sin espesor, zona por revisar */
  /* con 3 m: 2 columnas × 0.16 m² × 3 = 0.96 m³ y 2 × 1.60 m × 3 = 9.6 m² */
  expect(r.con.sub.ver).toEqual({ conc: 0.96, enc: 9.6 }); expect(r.con.tot).toEqual({ conc: 5.97, enc: 40.76 });
  expect(r.con.hue).toEqual({ esc: 4, duc: 0, vac: 0 }); expect(r.con.rows.map(x => x.g)).toEqual(['Columnas y placas', 'Vigas', 'Vigas', 'Losas', 'Losas']);
  expect(errors).toEqual([]);
});

test('digitalizar (puras): tramos de viga de apoyo a apoyo, rótulos, motivos por revisar y decisiones del usuario', async ({ page }) => {
  const errors = await openApp(page, { as: 'admin', editar: false });
  const r = await page.evaluate(() => {
    /* 1 px = 1 cm. Eje 1 (y = 1000) con columnas de 0.40 en A, B y C. Viga de 0.30 sobre el eje 1 (A–B con su cara inferior cortada por una
       viga secundaria de 0.25 que baja en x = 1400 y termina en el aire; B–C con un rótulo de otro ancho), tres peldaños de 1.20 y un trazo inclinado */
    const rc = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1]; const mpp = 0.01;
    const R = { ej: [{ n: '1', p: [500, 1000, 3000, 1000] }, { n: 'A', p: [1000, 500, 1000, 1500] }, { n: 'B', p: [1800, 500, 1800, 1500] }, { n: 'C', p: [2600, 500, 2600, 1500] }],
      col: [{ p: rc(980, 980, 1020, 1020) }, { p: rc(1780, 980, 1820, 1020) }, { p: rc(2580, 980, 2620, 1020) }],
      ln: [1020, 985, 1780, 985, 1020, 1015, 1387.5, 1015, 1412.5, 1015, 1780, 1015, 1820, 985, 2200, 985, 2200, 985, 2580, 985, 1820, 1015, 2580, 1015,
        1387.5, 1015, 1387.5, 1500, 1412.5, 1015, 1412.5, 1500, 2000, 1700, 2120, 1700, 2000, 1725, 2120, 1725, 2000, 1750, 2120, 1750, 100, 100, 300, 250],
      tx: [{ t: 'VA-01 (.30x.60)', x: 1400, y: 960, r: 0 }, { t: '(.25x.60)', x: 2200, y: 960, r: 0 }, { t: '(.25x.50)', x: 2900, y: 2900, r: 0 }] };
    const A = dxfApoyos(R, mpp); const row = t => [t.d, t.L, t.an, t.ap.join('>'), t.sec ? t.sec.b + 'x' + t.sec.h : '', t.st, t.g, t.eje, t.nom];
    const V = dxfVigas(R, A, mpp, []); const by = g => V.T.find(t => t.g === g);
    const fx = [{ k: 'vgNo', d: 'v', x: by('ext').x, y: by('ext').y, id: 'a' }, { k: 'vgSi', d: 'h', x: by('desc').x, y: by('desc').y, id: 'b' }, { k: 'vgSec', d: 'h', x: by('ancho').x, y: by('ancho').y, b: 0.3, h: 0.6, id: 'c' },
      { k: 'vgAdd', p: [1000, 1300, 1800, 1300], w: 0.25, b: 0.25, h: 0.5, id: 'd' }];
    const V2 = dxfVigas(R, A, mpp, fx);
    return { T: V.T.map(row), inc: V.inc, rot: V.rot, T2: V2.T.map(row), tot: pdgVgTot(V2.T) };
  });
  expect(r.T).toEqual([['h', 7.6, 0.3, 'col>col', '0.3x0.6', 'ok', 'ok', '1', 'VA-01'], ['h', 7.6, 0.3, 'col>col', '0.25x0.6', 'rev', 'ancho', '1', ''],
    ['v', 4.85, 0.25, 'vig>', '', 'rev', 'ext', '', ''], ['h', 1.2, 0.25, '>', '', 'desc', 'desc', '', '']]);
  expect(r.inc).toBe(1); expect(r.rot).toEqual({ n: 3, sin: 1 });   /* el tercer rótulo queda lejos de toda viga */
  /* decisiones: la secundaria no es viga, el peldaño sí, la sección de B–C a mano y una viga trazada por 4 puntos */
  expect(r.T2).toEqual([['h', 7.6, 0.3, 'col>col', '0.3x0.6', 'ok', 'ok', '1', 'VA-01'], ['h', 7.6, 0.3, 'col>col', '0.3x0.6', 'ok', 'ok', '1', ''],
    ['v', 4.85, 0.25, 'vig>', '', 'no', 'no', '', ''], ['h', 8, 0.25, '>', '0.25x0.5', 'ok', 'man', '', ''], ['h', 1.2, 0.25, '>', '', 'ok', 'man', '', '']]);
  expect(r.tot.m).toBeCloseTo(24.4, 2); expect(r.tot.sin).toBeCloseTo(1.2, 2); expect(r.tot.vol).toBeCloseTo(2 * 7.6 * 0.18 + 8 * 0.125, 3);
  expect(errors).toEqual([]);
});

test('digitalizar › vigas: la app genera los tramos; Enter acepta, Supr descarta, sección a mano y viga por 4 puntos sin desalistar', async ({ page }) => {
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
  await box.locator('[data-pdg="ok1"]').click();
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E03').dg)).toBe(true);
  await box.locator('.pdgst[data-pdg="st:2"]').click();
  await expect(box.locator('.pdgst[data-pdg="st:4"]')).toBeDisabled();   /* sin ejes ni escala verificados no hay vigas */
  await box.locator('.pdgs [data-pal="ctn"]').click();
  await page.evaluate(() => { const v = PDG.tv; PLM.L.area = [[.2, .2], [.8, .2], [.8, .8], [.2, .8]].map(([a, b]) => ({ x: v.W * a, y: v.H * b })); plmBar(); });
  await box.locator('.plmbar [data-pm="ctnok"]').click();
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E03').ctn)).toBe(true);
  await page.evaluate(async () => { const p = PLB.get('EST_E03'); const S = palState(PAL.C.it, palAlc(p).chk); const chk = { ...palAlc(p).chk }; for (const x of S.L) if (x.ef === 'warn') chk[x.id] = { n: '', t: NOW(), by: me.email }; await fcol('plb').doc('EST_E03').update({ alc: { rev: 1, chk } }); });
  await box.locator('.pdgs [data-pal="ok"]').click();
  await expect.poll(() => page.evaluate(() => !!PLB.get('EST_E03').ok)).toBe(true);
  await box.locator('.pdgst[data-pdg="st:4"]').click();
  /* la viga del eje 2 dibujada de corrido sale cortada en sus 4 tramos de columna a columna; solo el primero trae rótulo */
  await expect(box.locator('.pdgs')).toContainText('4 tramos de viga');
  expect(await page.evaluate(() => PDG.VG.T.map(t => [t.L, t.ap.join('>'), t.st, t.g, t.eje]))).toEqual([[3.35, 'col>col', 'ok', 'ok', '2'], [3.6, 'col>col', 'rev', 'rot', '2'], [3.6, 'col>col', 'rev', 'rot', '2'], [3.6, 'col>col', 'rev', 'rot', '2']]);
  await expect(box.locator('[data-pdg="ok4"]')).toBeDisabled();
  /* «Siguiente dudosa» elige la primera; Enter la acepta y pasa a la siguiente; Supr la descarta */
  await box.locator('[data-pdg="vg:next"]').click();
  await expect(box.locator('.pdgcard')).toContainText('por revisar');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => ((PLB.get('EST_E03').fix || {}).L || []).map(f => f.k).join())).toBe('vgSi');
  await expect.poll(() => page.evaluate(() => PDG.VG.T.filter(t => t.st === 'rev').length)).toBe(2);
  await expect(box.locator('.pdgcard')).toContainText('por revisar');
  await page.keyboard.press('Delete');
  await expect.poll(() => page.evaluate(() => ((PLB.get('EST_E03').fix || {}).L || []).map(f => f.k).join())).toBe('vgSi,vgNo');
  await expect.poll(() => page.evaluate(() => PDG.VG.T.map(t => t.st).join())).toBe('ok,ok,no,rev');
  /* la última: sección escrita a mano → queda lista */
  page.once('dialog', dl => dl.accept('.30x.60'));
  await box.locator('.pdgcard [data-pdg="vg:sec"]').click();
  await expect.poll(() => page.evaluate(() => PDG.VG.T.map(t => t.g).join())).toBe('ok,man,no,ok');
  let d = await page.evaluate(() => window.__dbGet('plb', 'EST_E03'));
  expect(d.ok).toBeTruthy();   /* las decisiones de vigas no devuelven el plano a «Por alistar» */
  expect(d.fix.L[2]).toMatchObject({ k: 'vgSec', d: 'h', b: 0.3, h: 0.6 });
  /* «Vigas revisadas» */
  await box.locator('[data-pdg="ok4"]').click();
  await expect.poll(() => page.evaluate(() => !!(PLB.get('EST_E03').dg || {}).vig)).toBe(true);
  await expect(box.locator('.pdgst[data-pdg="st:4"]')).toHaveClass(/ok/);
  d = await page.evaluate(() => window.__dbGet('plb', 'EST_E03'));
  expect(d.dg.vig.n).toEqual({ ok: 2, man: 1, no: 1 }); expect(d.dg.vig.m).toBeCloseTo(10.55, 2);
  /* viga por 4 puntos: se traza con Medir aquí mismo; después la revisión pide repetirse */
  await box.locator('[data-pdg="vg:add"]').click();
  await expect(box.locator('.plmbar [data-pm="ctnok"]')).toBeVisible();
  await page.evaluate(() => { const t = PDG.VG.T[0], h = 4 / PLB.get('EST_E03').dxf.mpp, w = t.w / 2; PLM.L.area = [[t.a[0], t.a[1] + h - w], [t.b[0], t.a[1] + h - w], [t.b[0], t.a[1] + h + w], [t.a[0], t.a[1] + h + w]].map(([x, y]) => ({ x, y })); plmBar(); });
  page.once('dialog', dl => dl.accept(''));
  await box.locator('.plmbar [data-pm="ctnok"]').click();
  await expect.poll(() => page.evaluate(() => ((PLB.get('EST_E03').fix || {}).L || []).map(f => f.k).join())).toBe('vgSi,vgNo,vgSec,vgAdd');
  await expect.poll(() => page.evaluate(() => PDG.VG.T.filter(t => t.man === 'add').map(t => [t.L, t.an, t.st]))).toEqual([[3.35, 0.3, 'ok']]);
  await expect(box.locator('.pdgs')).toContainText('cambiaron desde la revisión');
  expect(await page.evaluate(() => !!PLB.get('EST_E03').ok)).toBe(true);
  /* elegir varias con Ctrl+clic y descartarlas de un golpe con Supr; luego se deshace una por una */
  const ms = await page.evaluate(() => { const L = PDG.VG.T.filter(t => t.st === 'ok' && !t.fid && !t.man).slice(0, 2); const v = PDG.tv, r = v.cv.getBoundingClientRect(); PDG.vs = '';
    for (const t of L) { PDG.vmod = true; const q = v.toScreen(t.x, t.y); pdgTap(r.left + q.x, r.top + q.y); } PDG.vmod = false; return { ks: L.map(t => t.k), n: PDG.vm.size, nf: (PLB.get('EST_E03').fix.L || []).length }; });
  expect(ms.n).toBe(2);
  await expect(box.locator('.pdgmulti')).toContainText('2 vigas elegidas');
  await page.keyboard.press('Delete');
  await expect.poll(() => page.evaluate(ks => ks.map(k => (PDG.VG.T.find(t => t.k === k) || {}).st).join(), ms.ks)).toBe('no,no');
  expect(await page.evaluate(() => PDG.vm.size)).toBe(0);
  await page.evaluate(async ks => { const ts = PDG.VG.T.filter(t => ks.includes(t.k)); await pdgVgPut(PLB.get('EST_E03'), ts, '', null, ''); }, ms.ks);
  await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).length)).toBe(ms.nf);
  /* alargar una viga arrastrando el control de un extremo: se guarda como corrección `vgExt` y «↶ Largo original» la quita */
  const ex = await page.evaluate(async () => { const t = PDG.VG.T.find(t => t.d !== 'x' && !t.fid && t.st !== 'no' && t.st !== 'desc'); PDG.vs = t.k; await pdgRender();
    const v = PDG.tv, r = v.cv.getBoundingClientRect(), h = t.d === 'h'; const q = v.toScreen(t.b[0], t.b[1]); const down = pdgVgDown(r.left + q.x, r.top + q.y);
    const m = v.toScreen(t.b[0] + (h ? 37 : 0), t.b[1] + (h ? 0 : 37)); pdgVgMove(r.left + m.x, r.top + m.y, { altKey: true }); await pdgVgUp(); return { down, L: t.L, k: t.k }; });
  expect(ex.down).toBe(true);
  await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).filter(f => f.k === 'vgExt').length)).toBe(1);
  await expect.poll(() => page.evaluate(k => { const t = PDG.VG.T.find(t => t.k === k); return !!(t && t.ext && t.L > 0); }, ex.k)).toBe(true);
  expect(await page.evaluate(k => PDG.VG.T.find(t => t.k === k).L, ex.k)).toBeGreaterThan(ex.L);
  expect(await page.evaluate(() => !!PLB.get('EST_E03').ok)).toBe(true);   /* el plano sigue listo */
  await page.evaluate(k => { PDG.vs = k; return pdgRender(); }, ex.k);
  await box.locator('.pdgcard [data-pdg="vg:xrst"]').click();
  await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).filter(f => f.k === 'vgExt').length)).toBe(0);
  /* paso 5 · Losas y huecos: la app arma las zonas; tocar una y decir qué es se guarda como corrección `lsTp` sin desalistar ni invalidar las vigas */
  await box.locator('.pdgst[data-pdg="st:5"]').click();
  await expect(box.locator('.pdgs')).toContainText('5 · Losas y huecos');
  const ls = await page.evaluate(() => ({ n: PDG.LS.Z.length, cells: PDG.LG.W * PDG.LG.H, vig: pdgFxAll(PLB.get('EST_E03')) }));
  expect(ls.cells).toBeGreaterThan(0);
  const lz = await page.evaluate(async () => { const z = PDG.LS.Z[0]; if (!z) return null; const v = PDG.tv, r = v.cv.getBoundingClientRect(), q = v.toScreen(z.x, z.y); pdgTap(r.left + q.x, r.top + q.y); return { k: z.k, sel: PDG.lsel }; });
  if (lz) {
    expect(lz.sel).toBe(lz.k);
    const dr = await page.evaluate(async k => { const z = PDG.LS.Z.find(z => z.k === k); const v = PDG.tv, r = v.cv.getBoundingClientRect(); const q = v.toScreen(z.bb[2], (z.bb[1] + z.bb[3]) / 2); const down = pdgLsDown(r.left + q.x, r.top + q.y);
      const m = v.toScreen(z.bb[2] - 3 * PDG.LG.c, (z.bb[1] + z.bb[3]) / 2); pdgLsMove(r.left + m.x, r.top + m.y, { altKey: true }); await pdgLsUp(); return { down, a: z.a }; }, lz.k);
    expect(dr.down).toBe(true);
    await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).filter(f => f.k === 'lsBox').length)).toBe(1);
    await expect.poll(() => page.evaluate(() => { const z = PDG.LS.Z.find(z => z.k === PDG.lsel); return z && z.box ? z.a : 0; })).toBeGreaterThan(0);
    expect(await page.evaluate(() => PDG.LS.Z.find(z => z.k === PDG.lsel).a)).toBeLessThan(dr.a);
    lz.k = await page.evaluate(() => PDG.lsel);
    await box.locator('.pdgcard [data-pdg="ls:t:vac"]').click();
    await expect.poll(() => page.evaluate(k => (PDG.LS.Z.find(z => z.k === k) || {}).tp, lz.k)).toBe('vac');
    /* Ctrl+Z deshace la última corrección y Ctrl+Y la rehace */
    await page.keyboard.press('Control+z');
    await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).filter(f => f.k === 'lsTp').length)).toBe(0);
    await page.keyboard.press('Control+y');
    await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').fix.L || []).filter(f => f.k === 'lsTp').length)).toBe(1);
    /* una zona trazada a mano y «Quitar esta zona» */
    await page.evaluate(() => { const z = PDG.LS.Z[0]; PDG.ladd = 'duc'; const m = (z.bb[0] + z.bb[2]) / 2, c = PDG.LG.c; return pdgLsAdd(PLB.get('EST_E03'), [z.bb[0], z.bb[1], m, z.bb[1], m, z.bb[1] + 4 * c, z.bb[0], z.bb[1] + 4 * c]); });
    await expect.poll(() => page.evaluate(() => { const z = PDG.LS.Z.find(z => z.add); return z ? z.tp : ''; })).toBe('duc');
    await expect(box.locator('.pdgcard [data-pdg="ls:del"]')).toBeVisible();
    await box.locator('.pdgcard [data-pdg="ls:del"]').click();
    await expect.poll(() => page.evaluate(() => PDG.LS.Z.filter(z => z.add).length)).toBe(0);
    expect(await page.evaluate(() => pdgFxAll(PLB.get('EST_E03')))).toBe(ls.vig);
    await page.evaluate(() => pdgLsPut(PLB.get('EST_E03'), PDG.LS.Z.filter(z => z.st === 'rev'), 'lsTp', { tp: 'no' }, ''));
    await expect(box.locator('[data-pdg="ok5"]')).toBeEnabled();
    await box.locator('[data-pdg="ok5"]').click();
    await expect.poll(() => page.evaluate(() => !!(PLB.get('EST_E03').dg || {}).los)).toBe(true);
  }
  /* paso 6 · Resumen y metrado: la altura de entrepiso hace sumar las columnas; «Metrado confirmado» deja la constancia */
  await box.locator('.pdgst[data-pdg="st:6"]').click();
  await expect(box.locator('.pdgs')).toContainText('6 · Resumen y metrado');
  const m0 = await page.evaluate(() => PDG.M.tot.conc);
  page.once('dialog', d => d.accept('3'));
  await box.locator('[data-pdg="rs:hp"]').click();
  await expect.poll(() => page.evaluate(() => (PLB.get('EST_E03').dg || {}).hp)).toBe(3);
  await expect.poll(() => page.evaluate(() => PDG.M.tot.conc)).toBeGreaterThan(m0);
  if (await box.locator('[data-pdg="ok6"]').isEnabled()) { await box.locator('[data-pdg="ok6"]').click(); await expect.poll(() => page.evaluate(() => !!(PLB.get('EST_E03').dg || {}).res)).toBe(true); }
  expect(await page.evaluate(() => !!PLB.get('EST_E03').ok)).toBe(true);
  expect(errors).toEqual([]);
});
