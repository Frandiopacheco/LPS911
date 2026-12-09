// Regresiones de la auditoría de Casco del 09-12-2026 (Codex, parte 3 · Sectorización; docs/ia/casco.md «Auditoría del 09-12-2026»).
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

test('auditoría casco: Sectorización: frentes con la misma letra, cantidades al juntar o eliminar, franja de losa sin doble cuenta y veredicto incompleto', async ({ page }) => {
  const errors = await casco(page);
  await cargarEjemplo(page);
  const r = await page.evaluate(() => {
    const out = {};
    /* dos frentes con la misma letra: el segundo no se queda con el grupo del primero */
    S.sec.set('n1-e-a', { id: 'n1-e-a', pisoId: 'n1', grp: 'E', fr: 'f1' }); out.sid = csSecSid('n1', 'E', 'f2', 'A'); out.sid0 = csSecSid('n2', 'E', 'f2', 'A'); S.sec.delete('n1-e-a');
    /* juntar / eliminar: los días que pasan llevan su cantidad y su metrado */
    const z = [...S.act.values()].find(x => !x.arch && (x.days || []).length && +x.metrado > 0);
    const y = { ...z, id: 'tmp-y', ambId: 'otro', days: ['2099-01-05', '2099-01-06'], qty: { '2099-01-05': 8, '2099-01-06': 4 }, metrado: 12 };
    const ops = []; cnvActsMove([y], z.ambId, () => true, ops); const oz = ops.find(o => o.id === z.id).after;
    out.met = Math.round((oz.metrado - z.metrado) * 100) / 100; out.q = [oz.qty['2099-01-05'], oz.qty['2099-01-06']]; out.dias = oz.days.includes('2099-01-06');
    /* la junta pasa por el centro de una columna de celdas: esa franja se cuenta una sola vez */
    const geo = { x0: 0, y0: 0, c: 1, W: 4, H: 1, zc: [1, 1, 1, 1] }; const rect = (a, b) => [a, -1, b, -1, b, 2, a, 2];
    out.cel = (dxfCellsIn(geo, rect(0, 1.5)).get(0) || 0) + (dxfCellsIn(geo, rect(1.5, 4)).get(0) || 0);
    out.ver = [csaVer({ viol: 0, sd: 1 }).t, csaVer({ viol: 1, sd: 1 }).t, csaVer({ viol: 0, sd: 0 }).t];
    return out;
  });
  expect(r.sid).toBe('n1-e-f2'); expect(r.sid0).toBe('n2-e-a');
  expect(r.met).toBe(12); expect(r.q).toEqual([8, 4]); expect(r.dias).toBe(true);
  expect(r.cel).toBe(4);
  expect(r.ver).toEqual(['Revisión incompleta', 'Consultar al proyectista', 'Cumple 6.4.4 y 6.4.5']);
  expect(errors).toEqual([]);
});
