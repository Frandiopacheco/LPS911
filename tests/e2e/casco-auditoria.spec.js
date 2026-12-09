// Regresiones de la auditoría de Casco del 09-12-2026 (Codex, 4 partes; docs/ia/casco.md «Auditoría del 09-12-2026»).
import { test, expect } from '@playwright/test';
import { openApp } from './helpers.js';

async function casco(page, as = 'admin') {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  return openApp(page, { as });
}
async function cargarEjemplo(page) {
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
}

/* ---------- parte 1: datos, permisos y servidor ---------- */
test('auditoría casco: el respaldo de Casco lleva su módulo y sus colecciones propias, y no se carga en el otro módulo', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  /* la carga por la API REST usa el nombre real de la colección (antes escribía en Last Planner) */
  expect(await page.evaluate(() => [fcolName('acts'), fcolName('meta'), fcolName('members'), fcolName('kmet')])).toEqual(['cs_acts', 'cs_meta', 'members', 'cs_kmet']);
  /* la carga real va por REST (la base falsa no): se llama a restWrites con la red simulada y se miran las rutas */
  const rutas = await page.evaluate(async () => { const f0 = window.fetch, out = [];
    window.fetch = async (u, o) => { JSON.parse(o.body).writes.forEach(w => out.push(w.update.name.split('/documents/')[1])); return { ok: true, status: 200, json: async () => ({ status: [] }) }; };
    window.FIREBASE_CONFIG = { ...(window.FIREBASE_CONFIG || {}), projectId: 'demo' };
    try { await restWrites([['acts', 'x', { a: 1 }], ['members', 'm', { b: 1 }], ['kmet', 'k', { c: 1 }]], () => {}, () => {}); } finally { window.fetch = f0; } return out; });
  expect(rutas).toEqual(['cs_acts/x', 'members/m', 'cs_kmet/k']);
  await page.evaluate(async () => {
    await fcol('kfr').doc('f1').set({ name: 'Frente A' }); await fcol('ktr').doc('f1').set({ rows: [{ k: 'r1', name: 'Fila propia' }] }); await fcol('kmet').doc('p_n1').set({ x: 1 });
    window.__bk = null; window.saveBlob = (n, b) => { b.text().then(t => { window.__bk = JSON.parse(t); }); };
    backupJson(false);
  });
  await expect.poll(() => page.evaluate(() => !!window.__bk), { timeout: 20000 }).toBe(true);
  const bk = await page.evaluate(() => ({ m: window.__bk.modulo, c: ['kfr', 'ksec', 'ktr', 'kmet'].map(c => Object.keys(window.__bk.colecciones[c] || {}).length) }));
  expect(bk.m).toBe('cas'); expect(bk.c[0]).toBe(1); expect(bk.c[1]).toBeGreaterThan(0); expect(bk.c[2]).toBe(1); expect(bk.c[3]).toBe(1);
  /* un respaldo de Last Planner no entra en Casco */
  page.on('dialog', d => d.accept());
  const n0 = await page.evaluate(() => Object.keys(window.__dbAll('cs_acts')).length);
  await page.evaluate(async () => { await importJson(new File([JSON.stringify({ formato: 'lps911-v2', modulo: 'lp', colecciones: { acts: { intruso: { name: 'De Last Planner', ambId: 'x', days: [] } } } })], 'r.json')); });
  expect(await page.evaluate(() => Object.keys(window.__dbAll('cs_acts')).length)).toBe(n0);
  expect(await page.evaluate(() => !!window.__dbGet('acts', 'intruso'))).toBe(false);
  /* uno antiguo (sin módulo) de Last Planner se reconoce por su configuración, que no lleva la marca de Casco */
  await page.evaluate(async () => { await importJson(new File([JSON.stringify({ formato: 'lps911-v2', colecciones: { meta: { project: { name: 'Obra' } }, acts: { intruso2: { name: 'x', ambId: 'x', days: [] } } } })], 'r.json')); });
  expect(await page.evaluate(() => !!window.__dbGet('cs_acts', 'intruso2') || window.__dbGet('cs_meta', 'project').name === 'Obra')).toBe(false);
  /* el de Casco sí, con sus colecciones propias */
  await page.evaluate(async () => { await importJson(new File([JSON.stringify({ formato: 'lps911-v2', modulo: 'cas', colecciones: { kmet: { p_n2: { x: 2 } }, ktr: { f2: { rows: [] } } } })], 'r.json')); });
  await expect.poll(() => page.evaluate(() => !!window.__dbGet('cs_kmet', 'p_n2') && !!window.__dbGet('cs_ktr', 'f2'))).toBe(true);
  expect(errors).toEqual([]);
});

test('auditoría casco: una entrega que se retira en Casco deja de estar vigente en Last Planner, y vuelve si se reprograma', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  await expect.poll(() => page.locator('[data-cs="lp"][data-id="n1"] option').count()).toBeGreaterThan(1);
  await page.locator('[data-cs="lp"][data-id="n1"]').selectOption('p1');
  await expect.poll(() => page.evaluate(() => S.pis.get('n1').lp)).toBe('p1');
  await page.locator('[data-cs="entpub"]').click();
  const vig = () => page.evaluate(() => Object.values(window.__dbAll('hitos')).filter(h => h.cs && !h.arch).length);
  page.on('dialog', d => d.accept());/* retirar pide confirmación con la lista */
  await expect.poll(vig).toBe(3);
  /* se archiva una de las actividades de entrega */
  const id = await page.evaluate(() => { const h = Object.values(window.__dbAll('hitos')).find(x => x.cs); apply([arc('acts', h.csAct)], 'quitar entrega'); return h.csAct; });
  await expect.poll(() => page.evaluate(i => !S.act.has(i), id)).toBe(true);
  await page.locator('[data-cs="entpub"]').click();
  await expect.poll(vig).toBe(2);
  expect(await page.evaluate(i => (window.__dbGet('hitos', 'cs_' + i).arch || {}).cs, id)).toBe(true);
  /* vuelve a programarse: el hito se repone */
  await page.evaluate(() => undo());
  await expect.poll(() => page.evaluate(i => S.act.has(i), id)).toBe(true);
  await page.locator('[data-cs="entpub"]').click();
  await expect.poll(vig).toBe(3);
  expect(errors).toEqual([]);
});

test('auditoría casco: el catálogo típico archivado por «Vaciar Casco» vuelve a estar activo al cargarlo de nuevo', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  await page.evaluate(async () => { for (const c of csCats()) await fcol('mcat').doc(c.id).set({ arch: { t: 1, by: 'x', n: 'Vaciar Casco' } }, { merge: true }); });
  await expect.poll(() => page.evaluate(() => csCats().length)).toBe(0);
  page.once('dialog', d => d.accept());
  await page.evaluate(() => csCatTip());
  await expect.poll(() => page.evaluate(() => csCats().length)).toBe(20);
  expect(errors).toEqual([]);
});
