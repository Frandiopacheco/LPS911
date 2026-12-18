// Casco › Tren › Tren libre (18-12-2026, con el dueño): un tren sin sectorización en planos, creado desde el Tren mismo.
import { test, expect } from '@playwright/test';
import { armar, write, dialog, txt, chk } from './casco-tren-motor-lib.js';

test('tren libre: se crea desde el Tren con nombres sugeridos, sus actividades van al catálogo y se programa con el mismo motor', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const { d0 } = await armar(page);
  /* crear: 6 sectores con nombres T1…T6 */
  await page.locator('[data-cttl]').click();
  await page.locator('#tlnm').fill('Sardineles');
  await page.locator('[data-tln="6"]').click();
  await page.locator('[data-tlp="T"]').click();
  await expect(page.locator('.tlpv .chip')).toHaveCount(6);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/tl-new.png' });
  await page.locator('#tlok').click();
  await expect.poll(() => page.evaluate(() => pisos().filter(p => p.tl).length)).toBe(1);
  const z = await page.evaluate(() => { const z = pisos().find(p => p.tl); return { id: z.id, zg: z.zg, codes: ctSecs(z.id, 'E', 'z:' + z.id).map(a => a.code), seq: ctSeq('z:' + z.id).length, rows: ctRows('z:' + z.id).length }; });
  expect(z.zg).toBe(true);
  expect(z.codes).toEqual(['T1', 'T2', 'T3', 'T4', 'T5', 'T6']);/* sin grupos: lo encuentra aunque se pida otro grupo */
  expect(z.seq).toBe(1);
  expect(z.rows).toBe(0);/* nace vacío, sin el catálogo entero */
  const fid = 'z:' + z.id;
  await expect(page.locator(`tr.cttlh[data-ctf="${fid}"] .cttlb`)).toHaveText('Tren libre · sin plano');
  /* «+ Actividad» al final del bloque, como en arquitectura: la fila aparece y se escribe ahí mismo; nombre nuevo → «¿Agregar al catálogo?» */
  const ans = [true, false];
  page.on('dialog', d => { const a = ans.shift(); if (a === false) d.dismiss(); else d.accept(); });
  const addAct = async (name, key = 'Enter') => {
    await page.locator(`[data-ctadd="${fid}"]`).click();
    await expect(page.locator('.ctnmi')).toBeFocused();
    if (name) await page.keyboard.type(name);
    if (process.env.SHOT && name) await page.screenshot({ path: process.env.SHOT + '/tl-add.png' });
    await page.keyboard.press(key);
    await expect(page.locator('.ctnmi')).toHaveCount(0);
  };
  await addAct('Encofrado sardinel');
  await expect.poll(() => page.evaluate(f => ctRows(f).map(r => r.name).join(), fid)).toBe('Encofrado sardinel');
  const cat = await page.evaluate(f => { const r = ctRows(f)[0]; const c = MX.cat.get(r.cat); return { k: r.k, tl: c && c.tl, grp: c && c.grp, frA: ctRows('frA').some(x => x.cat === r.cat) }; }, fid);
  expect(cat.tl).toBe(true);
  expect(cat.grp).toBe('S');
  expect(cat.frA).toBe(false);/* no aparece sola en los frentes con plano */
  /* segunda actividad: «Solo en esta fila» (sin catálogo) */
  await addAct('Vaciado sardinel');
  await expect.poll(() => page.evaluate(f => ctRows(f).map(r => r.name).join(), fid)).toBe('Encofrado sardinel,Vaciado sardinel');
  const k2 = await page.evaluate(f => { const r = ctRows(f)[1]; return r.cat ? 'CAT' : r.k; }, fid);
  expect(k2).not.toBe('CAT');
  /* Esc (o dejarla vacía) no deja una fila vacía */
  await addAct('', 'Escape');
  await expect.poll(() => page.evaluate(f => ctRows(f).length, fid)).toBe(2);
  /* la sugerencia sale en otro tren libre */
  const sug = await page.evaluate(() => csCats().filter(c => c.tl).map(c => c.name));
  expect(sug).toEqual(['Encofrado sardinel']);
  /* programar: escribir T1 en ambas filas, tren tipo (1 día, la de abajo 1 día después) y Reprogramar desde T1 de la primera */
  await page.evaluate(() => ctRedraw());
  await write(page, fid, cat.k, d0, 'T1');
  await expect.poll(() => txt(page, fid, cat.k)).toContain('T1');
  const d1 = await page.evaluate(d => wshift(d, 1), d0);
  await write(page, fid, k2, d1, 'T1');
  await expect.poll(() => txt(page, fid, k2)).toContain('T1');
  await page.evaluate(([f, k1, k2]) => ctRowsSave(f, ctRows(f), { r: { [k1]: { s: 0, d: 1 }, [k2]: { s: 1, d: 1 } }, x: [], t: NOW() }), [fid, cat.k, k2]);
  await expect.poll(() => page.evaluate(f => ctTtGet(f).r.size, fid)).toBe(2);
  const aid = await page.evaluate(([f, k]) => ctLive().find(x => ctFrOfAct(x) === f && ctKey(x) === k).id, [fid, cat.k]);
  const r = await dialog(page, fid, 'r', { k: cat.k, aid, T: d0, ri0: 0 });
  expect(r.prevOk).toBe(true);
  const t1 = await txt(page, fid, cat.k), t2 = await txt(page, fid, k2);
  for (const c of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']) { expect(t1).toContain(c); expect(t2).toContain(c); }
  const v = await chk(page, fid, { rows: [cat.k, k2] });
  expect(v.v.filter(x => /JUNTOS|DUPLICADO|ORDEN|PRECEDENCIA/.test(x))).toEqual([]);
  /* nada se metió en el frente con plano */
  expect(await page.evaluate(() => ctLive().filter(x => ctFrOfAct(x) === 'frA').length)).toBe(0);
  /* editar sectores: agregar 2 (siguen la numeración) y quitar T6, que se archiva con lo programado */
  await page.locator(`[data-ctfm="${fid}"]`).click();
  await page.locator('#pop [data-do="tls"]').click();
  await page.locator('[data-tla="2"]').click();
  await expect(page.locator('[data-tle]')).toHaveCount(8);
  await expect(page.locator('[data-tle="7"]')).toHaveValue('T8');
  await page.locator('[data-tlx="5"]').click();
  ans.push(true);
  await page.locator('#tleok').click();
  await expect.poll(() => page.evaluate(id => ctSecs(id, '', 'z:' + id).map(a => a.code).join(), z.id)).toBe('T1,T2,T3,T4,T5,T7,T8');
  expect(await page.evaluate(([f, k]) => ctLive().filter(x => ctFrOfAct(x) === f && ctKey(x) === k && S.amb.get(x.ambId).code === 'T6').length, [fid, cat.k])).toBe(0);
  expect(await page.evaluate(() => [...ARCH.act.values()].some(x => (ARCH.amb.get(x.ambId) || {}).code === 'T6'))).toBe(true);
  /* ✎ Tren tipo y ⇡ Proyectar también abren en el tren libre */
  await page.evaluate(() => ctRedraw());
  if (process.env.SHOT) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOT + '/tl-tren.png' }); }
  await page.locator(`[data-ctpj="${fid}"]`).click();
  await expect(page.locator('#ctrm')).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/tl-proy.png' });
  await page.locator('#ctrm [data-crb="x"]').click();
  await page.locator(`[data-cttipo="${fid}"]`).click();
  await expect(page.locator('.ctt').first()).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/tl-tt.png' });
  expect(errors).toEqual([]);
});
