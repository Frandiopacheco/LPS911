// Motor del Tren de Casco (auditoría del 16-12-2026): armado de escenarios y verificador de invariantes (nada junto, nada duplicado, orden
// de sectores, precedencia entre filas, desfase y duración del tren tipo, nada perdido). Lo usan las pruebas casco-tren-motor-*.spec.js.
import { expect } from '@playwright/test';
import { openApp } from './helpers.js';

/* capturas solo si se pide (SHOT=<carpeta>) */
export const SHOTS = process.env.SHOT || '';

/* filas de estructura del catálogo de ejemplo que se usan en los escenarios (orden del tren) */
export const ROWS6 = ['c:k-AV', 'c:k-EV', 'c:k-VV', 'c:k-EF1', 'c:k-ALO', 'c:k-VL'];
export const ROWS8 = ['c:k-AV', 'c:k-EV', 'c:k-VV', 'c:k-DV', 'c:k-EF1', 'c:k-AVG', 'c:k-ALO', 'c:k-VL'];

/** obra de ejemplo con nada programado; frente A (y B si frentes=2) con nsec sectores por techo, cada uno con su propio sector de estructura;
    feriados opcionales; las filas del frente = `rows` (claves del catálogo) en ese orden. */
export async function armar(page, { nsec = 8, frentes = 1, rows = ROWS6, hol = [] } = {}) {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.ns')) { localStorage.setItem('lps.ns', 'cs'); sessionStorage.setItem('e2e.ns', '1'); } } catch (e) {} });
  await openApp(page, { as: 'admin' });
  await page.evaluate(() => { U.tab = 'cfg'; U.cfgV = 'cas'; render(); });
  page.once('dialog', d => d.accept());
  await page.locator('[data-cs="demo"]').click();
  await expect.poll(() => page.evaluate(() => S.act.size), { timeout: 20000 }).toBeGreaterThan(200);
  await page.evaluate(async ({ nsec, frentes, rows, hol }) => {
    const ops = []; for (const x of S.act.values()) if (!x.arch) ops.push(arc('acts', x.id)); apply(ops, 'limpiar'); undoS.length = 0;
    if (hol.length) { const p = S.meta.get('project') || {}; await fcol('meta').doc('project').set({ ...p, cal: { ...(p.cal || {}), hol: hol.map(d => ({ d, n: 'Feriado de prueba' })) } }); }
    const F = frentes === 2 ? [['frA', 'A'], ['frB', 'B']] : [['frA', 'A']];
    for (let i = 0; i < F.length; i++) await fcol('kfr').doc(F[i][0]).set({ name: 'Frente ' + F[i][1], code: F[i][1], color: i ? '#a52' : '#2a9', order: i, cua: {} });
    for (const s of [...S.sec.values()].filter(s => s.grp === 'E')) {
      await fcol('sectors').doc(s.id).update({ fr: 'frA' });
      const A = [...S.amb.values()].filter(a => a.sectorId === s.id).sort((a, b) => (a.order || 0) - (b.order || 0));
      for (let i = 0; i < A.length; i++) { if (i < nsec) await fcol('ambientes').doc(A[i].id).update({ code: 'A' + (i + 1), name: 'A' + (i + 1) }); else await fcol('ambientes').doc(A[i].id).update({ sectorId: 'x-' + s.id }); }
      for (let i = A.length; i < nsec; i++) { const b = { ...A[0] }; delete b.id; b.code = 'A' + (i + 1); b.name = 'A' + (i + 1); b.order = i; await fcol('ambientes').doc(uid('am')).set(b); }
      if (frentes === 2) { const sb = { ...s }; delete sb.id; sb.fr = 'frB'; sb.name = (s.name || 'E') + ' B'; sb.order = (s.order || 0) + 0.5; const sid = 'sB-' + s.id; await fcol('sectors').doc(sid).set(sb);
        for (let i = 0; i < nsec; i++) { const b = { ...A[0] }; delete b.id; b.sectorId = sid; b.code = 'B' + (i + 1); b.name = 'B' + (i + 1); b.order = i; await fcol('ambientes').doc(uid('am')).set(b); } }
    }
    const cats = new Map(csCats().map(c => ['c:' + c.id, c]));
    for (const [fid] of F) await ctRowsSave(fid, rows.map(k => { const c = cats.get(k); return { k, name: c.name, sc: c.sc || '', cat: c.id }; }));
  }, { nsec, frentes, rows, hol });
  await expect.poll(() => page.evaluate(n => typeof ctSecs === 'function' && ctSecs('n1', 'E', 'frA').length === n && ctRows('frA').length, nsec)).toBe(rows.length);
  if (frentes === 2) await expect.poll(() => page.evaluate(n => ctSecs('n1', 'E', 'frB').length, nsec)).toBe(nsec);
  await installAudit(page);
  const d0 = await page.evaluate(() => wshift(todayIso(), 2));
  await page.evaluate(d => { U.tab = 'look'; U.lkV = 'tren'; U.week = weekOf(d); render(); lkEdit(true); }, d0);
  return { d0 };
}

/** funciones de auditoría dentro de la página (window.__A) */
export async function installAudit(page) {
  await page.evaluate(() => {
    const A = window.__A = {};
    /* captura lo que se manda a apply (para comparar la vista previa con lo aplicado) */
    if (!window.__applyOrig) { window.__applyOrig = window.apply; window.__applied = []; window.apply = function (ops, label, after) { window.__applied.push({ label, ops: (ops || []).filter(Boolean).map(o => JSON.parse(JSON.stringify(o))) }); return window.__applyOrig.apply(this, arguments); }; }
    A.seq = (fid, g = 'E') => { const L = ctSeq(fid); let a = null; for (const p of L) { const s = ctSecs(p.id, g, fid); if (s.length) { a = s[0]; break; } } const out = []; for (let i = 0; a && i < 500; i++, a = ctNextAmb(a, fid)) out.push(a); return out; };
    A.snap = () => { const o = {}; for (const x of S.act.values()) o[x.id] = { k: ctKey(x), fid: ctFrOfAct(x), amb: x.ambId, tag: ctTag(S.amb.get(x.ambId)), days: (x.days || []).slice().sort(), arch: !!x.arch, del: !!x._del }; return o; };
    /* sembrar: cells = [[k, ambId|tag, día], …] directo a la base (sin la confirmación de días pasados) */
    A.put = async (fid, cells) => { const ws = ctWS(), R = ctRows(fid); for (const [k, amb, d] of cells) { const row = R.find(r => r.k === k); wsAdd(ws, fid, row, A.amb(fid, amb), d); } for (const q of wsOps(ws)) await fcol('acts').doc(q.id).set(q.after); };
    A.amb = (fid, x) => { if (S.amb.has(x)) return x; const [t, c] = String(x).split('·'); const a = A.seq(fid).find(a => ctTag(a) === x || (!c && a.code === x)); return a ? a.id : null; };
    A.ok = async (id, d) => { const pid = pisoOfAct(id); await fcol('daily').doc(dayId(d, pid)).set({ date: d, pisoId: pid, recs: { [id]: { status: 'ok', by: 'audit', ts: NOW() } } }, { merge: true }); };
    /* la fila como texto «mm-dd=T1·A3 …» */
    A.txt = (fid, k, from, n = 99) => ctLive().filter(x => ctKey(x) === k && ctFrOfAct(x) === fid).flatMap(x => x.days.map(d => [d, ctTag(S.amb.get(x.ambId))])).filter(z => !from || z[0] >= from).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).slice(0, n).map(z => z[0].slice(5) + '=' + z[1]).join(' ');
    /* verificador de invariantes de un frente. o: {rows (claves en orden del tren), off: Map k→desfase esperado con la de arriba, gap, dur: Map k→días por sector}
       devuelve {v: [violaciones], info: {...}} */
    A.check = (fid, o = {}) => {
      const t = todayIso(), seq = A.seq(fid), idx = new Map(seq.map((a, i) => [a.id, i])), lvOf = a => ctLvIdx(fid, a);
      const rows = (o.rows || ctRows(fid).map(r => r.k)), v = [], info = { holes: {}, offs: {}, last: {}, first: {} };
      const live = ctLive().filter(x => ctFrOfAct(x) === fid);
      const byRow = new Map(rows.map(k => [k, new Map()]));
      for (const x of live) { const k = ctKey(x); if (!byRow.has(k)) continue; const M = byRow.get(k); if (!idx.has(x.ambId)) continue; const e = M.get(x.ambId) || { n: 0, days: [] }; e.n++; e.days.push(...(x.days || [])); M.set(x.ambId, e); }
      const nm = k => (ctRows(fid).find(r => r.k === k) || {}).name || k;
      const F = new Map();
      for (const k of rows) { const M = byRow.get(k);
        for (const [amb, e] of M) { if (e.n > 1) v.push(`DUPLICADO ${nm(k)} ${ctTag(S.amb.get(amb))} (${e.n} actividades)`); e.days = [...new Set(e.days)].sort(); e.fut = e.days.filter(d => d > t); }
        const byDay = new Map(); for (const [amb, e] of M) for (const d of e.fut) byDay.set(d, [...(byDay.get(d) || []), amb]);
        for (const [d, L] of [...byDay].sort()) if (L.length > 1) v.push(`JUNTOS ${nm(k)} ${d}: ${L.map(a => ctTag(S.amb.get(a))).join('+')}`);
        const S2 = [...M].filter(([, e]) => e.fut.length).map(([amb, e]) => ({ amb, i: idx.get(amb), e })).sort((p, q) => p.i - q.i);
        F.set(k, new Map(S2.map(z => [z.amb, z.e.fut[0]])));
        if (S2.length) { info.first[k] = ctTag(S.amb.get(S2[0].amb)) + '@' + S2[0].e.fut[0]; info.last[k] = ctTag(S.amb.get(S2[S2.length - 1].amb)) + '@' + S2[S2.length - 1].e.fut[S2[S2.length - 1].e.fut.length - 1]; }
        let holes = 0;
        for (let j = 0; j + 1 < S2.length; j++) { const p = S2[j], q = S2[j + 1];
          for (let i = p.i + 1; i < q.i; i++) { const e = M.get(seq[i].id); if (!e || !e.days.length) v.push(`SALTO ${nm(k)}: ${ctTag(seq[i])} sin programar entre ${ctTag(seq[p.i])} y ${ctTag(seq[q.i])}`); }
          const pl = p.e.fut[p.e.fut.length - 1], qf = q.e.fut[0];
          if (qf <= pl) v.push(`ORDEN ${nm(k)}: ${ctTag(seq[q.i])} empieza ${qf} antes de terminar ${ctTag(seq[p.i])} ${pl}`);
          else { const lvch = lvOf(seq[q.i]) !== lvOf(seq[p.i]); const w = wdist(pl, qf) - 1 - (lvch && o.gap ? o.gap : 0); if (w > 0) { holes += w; } if (w < 0 && lvch && o.gap) v.push(`SIN-ESPERA-NIVEL ${nm(k)}: ${ctTag(seq[p.i])}→${ctTag(seq[q.i])} (${wdist(pl, qf) - 1} días, se esperaban ${o.gap})`); }
          /* sector partido: días no seguidos dentro de un sector */
        }
        for (const z of S2) { const D = z.e.fut; for (let j = 0; j + 1 < D.length; j++) if (wshift(D[j], 1) !== D[j + 1]) { v.push(`PARTIDO ${nm(k)} ${ctTag(seq[z.i])}: ${D.join(',')}`); break; } if (o.dur && o.dur.has(k) && D.length !== o.dur.get(k) && z.e.days.length === D.length) v.push(`DURACION ${nm(k)} ${ctTag(seq[z.i])}: ${D.length} días (esperado ${o.dur.get(k)})`); }
        /* retroceso: un sector programado adelante que va antes (en el orden) que uno ya cumplido en Campo */
        let mp = -1; for (const [amb, e] of M) for (const x of live) if (ctKey(x) === k && x.ambId === amb) for (const d of x.days || []) if (d <= t) { const rc = recOf(d, x.id); if (rc && rc.status === 'ok') mp = Math.max(mp, idx.get(amb)); }
        /* un sector cumplido (último día pasado con «cumplido») que vuelve a tener días adelante sin seguir de corrido: se repite lo hecho */
        for (const z of S2) { const P = z.e.days.filter(d => d <= t); if (!P.length) continue; const lp = P[P.length - 1]; const okp = live.some(x => ctKey(x) === k && x.ambId === z.amb && (x.days || []).includes(lp) && (recOf(lp, x.id) || {}).status === 'ok'); if (okp && wshift(lp, 1) !== z.e.fut[0] && !(lp === t)) v.push(`REHACE-CUMPLIDO ${nm(k)}: ${ctTag(seq[z.i])} cumplido ${lp} y programado otra vez ${z.e.fut[0]}`); }
        for (const z of S2) if (z.i < mp) v.push(`RETROCESO ${nm(k)}: ${ctTag(seq[z.i])} programado ${z.e.fut[0]} después de cumplir ${ctTag(seq[mp])}`);
        info.holes[k] = holes; }
      for (let r = 1; r < rows.length; r++) { const up = F.get(rows[r - 1]), lo = F.get(rows[r]); if (!up || !lo) continue; const H = {};
        for (const [amb, f] of lo) { const u = up.get(amb); if (!u) continue; const off = u <= f ? wdist(u, f) : -wdist(f, u); H[off] = (H[off] || 0) + 1;
          if (off < 0) v.push(`PRECEDENCIA ${nm(rows[r])} empieza ${ctTag(S.amb.get(amb))} ${f} antes que ${nm(rows[r - 1])} ${u}`);
          else if (o.off && o.off.has(rows[r]) && off !== o.off.get(rows[r]) && !o.offMin) v.push(`DESFASE ${nm(rows[r])} ${ctTag(S.amb.get(amb))}: ${off} (esperado ${o.off.get(rows[r])})`); }
        info.offs[nm(rows[r])] = H; }
      return { v, info };
    };
    /* diferencias entre dos fotos: lo pasado cambiado, lo que desaparece sin archivar */
    A.diff = (b, a, t) => { t = t || todayIso(); const out = { past: [], lost: [], changed: 0, added: 0, archived: 0 };
      for (const [id, x] of Object.entries(b)) { const y = a[id]; if (!y) { if (!x.arch) out.lost.push(x.tag + ' ' + x.k); continue; }
        if (!x.arch && y.arch) out.archived++; const pb = x.arch ? [] : x.days.filter(d => d <= t), pa = y.arch ? [] : y.days.filter(d => d <= t); if (pb.join() !== pa.join()) out.past.push(`${x.k} ${x.tag}: ${pb.join(',')} → ${pa.join(',')}`);
        if (x.days.join() !== y.days.join() || x.arch !== y.arch) out.changed++; }
      for (const id of Object.keys(a)) if (!b[id] && !a[id].arch) out.added++; return out; };
    /* foto «viva» comparable: (fila|sector) → días */
    A.live = fid => { const o = {}; for (const x of ctLive()) { if (fid && ctFrOfAct(x) !== fid) continue; const key = ctKey(x) + '|' + ctTag(S.amb.get(x.ambId)) + '|' + ctFrOfAct(x); o[key] = [...(o[key] || []), ...(x.days || [])].sort(); } return o; };
    /* lo que dejan las ops de la última llamada a apply, sobre la foto anterior (id → días) */
    A.expect = (before, ops) => { const o = {}; for (const [id, x] of Object.entries(before)) if (!x.arch && !x.del) o[id] = x.days.join();
      for (const q of ops) { if (!q.after || q.after.arch) { delete o[q.id]; continue; } o[q.id] = (q.after.days || []).slice().sort().join(); } return o; };
    A.now = () => { const o = {}; for (const x of ctLive()) o[x.id] = (x.days || []).slice().sort().join(); return o; };
  });
}

/** abre la ventana real (Proyectar 'p', Reprogramar 'r', Aplicar 't'), opcionalmente cambia Hasta/Desde/días entre niveles, y aplica con el botón.
    Devuelve {before, ops, prevOk (la vista previa coincide con lo aplicado), btn (texto del botón), bad (aviso de choques), note} */
export async function dialog(page, fid, mode, ctx, { to, from, gap, model, shot } = {}) {
  const before = await page.evaluate(() => __A.snap());
  if (typeof ctx === 'function') await ctx(); else
  await page.evaluate(([fid, mode, ctx]) => { let c = ctx || {}; if (mode === 'r') { const y = S.act.get(c.aid); c = { ...c, a0: S.amb.get(y.ambId) }; } if (mode === 'p' && c.rows) c = { rows: new Set(c.rows) }; ctRpOpen(fid, mode, c); }, [fid, mode, ctx]);
  await expect(page.locator('#ctrm')).toBeVisible();
  if (model) await page.locator('#crp_m').selectOption(model);
  if (from) await page.locator('#crp_f').selectOption(from);
  if (to) await page.locator('#crp_to').selectOption(to);
  if (gap != null) { await page.locator('#crp_g').fill(String(gap)); await page.locator('#crp_g').dispatchEvent('change'); }
  const btn = await page.locator('#crp_ok').textContent();
  const bad = await page.locator('#crp_bad').count() ? await page.locator('#crp_bad').textContent() : '';
  const note = await page.locator('#crp_prev').innerText();
  const cfgTo = await page.locator('#crp_to').inputValue().catch(() => ''), cfgGap = await page.locator('#crp_g').inputValue().catch(() => '');
  if (shot && SHOTS) await page.screenshot({ path: `${SHOTS}/${shot}-previa.png` });
  const disabled = await page.locator('#crp_ok').isDisabled();
  if (disabled) { await page.locator('#ctrm [data-crb="x"]').click(); return { before, ops: [], prevOk: true, btn, bad, note, disabled, cfgTo, cfgGap }; }
  await page.evaluate(() => { window.__applied = []; window.__toasts = []; const t = document.getElementById('toast'); if (!t.__obs) { t.__obs = new MutationObserver(() => { if (!t.hidden) window.__toasts.push(t.textContent); }); t.__obs.observe(t, { childList: true, subtree: true, attributes: true }); } });
  await page.locator('#ctrm [data-crb="ok"]').click();
  let retried = '';
  for (let i = 0; i < 4 && await page.locator('#ctrm').count(); i++) { await page.waitForTimeout(300); if (!(await page.locator('#ctrm').count())) break; retried += ((await page.evaluate(() => window.__toasts.join(' | '))) || 'sin aviso') + ' #'; if (process.env.AUD) console.log('AUD-RETRY ' + retried + ' :: ' + (await page.locator('#crp_ok').textContent())); await page.locator('#ctrm [data-crb="ok"]').click(); }
  await expect(page.locator('#ctrm')).toHaveCount(0);
  const ops = await page.evaluate(() => (window.__applied[0] || {}).ops || []);
  const exp = await page.evaluate(([b, ops]) => __A.expect(b, ops), [before, ops]);
  let prevOk = false;
  for (let i = 0; i < 40 && !prevOk; i++) { const now = await page.evaluate(() => __A.now()); prevOk = sameObj(exp, now); if (!prevOk) await page.waitForTimeout(100); }
  if (shot && SHOTS) { await page.evaluate(() => ctRedraw()); await page.waitForTimeout(300); await page.screenshot({ path: `${SHOTS}/${shot}-despues.png` }); }
  return { before, ops, prevOk, btn, bad, note, disabled, cfgTo, cfgGap, retried };
}
const sameObj = (a, b) => { const ka = Object.keys(a).sort(), kb = Object.keys(b).sort(); if (ka.join() !== kb.join()) return false; return ka.every(k => a[k] === b[k]); };

/** Deshacer y comprobar que todo queda exactamente como `before` (foto __A.snap) */
export async function undoSame(page, before) {
  await page.evaluate(() => undo());
  let ok = false, d = null;
  for (let i = 0; i < 40 && !ok; i++) { d = await page.evaluate(b => { const a = __A.snap(); const bl = {}, al = {}; for (const [id, x] of Object.entries(b)) if (!x.arch) bl[x.k + '|' + x.tag] = [...(bl[x.k + '|' + x.tag] || []), ...x.days].sort().join(); for (const [id, x] of Object.entries(a)) if (!x.arch) al[x.k + '|' + x.tag] = [...(al[x.k + '|' + x.tag] || []), ...x.days].sort().join();
    const diff = []; for (const k of new Set([...Object.keys(bl), ...Object.keys(al)])) if ((bl[k] || '') !== (al[k] || '')) diff.push(`${k}: ${bl[k] || '-'} → ${al[k] || '-'}`); return diff; }, before); ok = !d.length; if (!ok) await page.waitForTimeout(100); }
  return d;
}

/** tren tipo escrito en el T1·A1 (o el sector dado) de cada fila: tt = [[k, s, d]] desde el día d0; y guardado (ttSet) si save */
export async function tipo(page, fid, d0, tt, { amb = null, save = true } = {}) {
  await page.evaluate(async ([fid, d0, tt, amb]) => { const a = amb || __A.seq(fid)[0].id; const cells = []; for (const [k, s, d] of tt) for (let i = 0; i < d; i++) cells.push([k, a, wshift(d0, s + i)]); await __A.put(fid, cells); }, [fid, d0, tt, amb]);
  await expect.poll(() => page.evaluate(([fid, n]) => ctLive().filter(x => ctFrOfAct(x) === fid).length >= n, [fid, tt.length])).toBe(true);
  if (save) { const t = await page.evaluate(([fid, tt]) => { const r = {}; for (const [k, s, d] of tt) r[k] = { s, d }; const t = NOW(); ctRowsSave(fid, ctRows(fid), { r, x: [], t }); return t; }, [fid, tt]);
    await expect.poll(() => page.evaluate(([fid, tt]) => { const T = ctTtGet(fid); return T.saved && tt.every(([k, s, d]) => T.r.get(k) && T.r.get(k).s === s && T.r.get(k).d === d); }, [fid, tt])).toBe(true); }
}

export async function setClock(page, iso) {
  await page.clock.setFixedTime(new Date(iso + 'T09:30:00-05:00'));
  await page.evaluate(() => { requestRender(); });
  await expect.poll(() => page.evaluate(() => todayIso())).toBe(iso);
}

export const chk = (page, fid, o) => page.evaluate(([fid, o]) => __A.check(fid, { ...o, off: o.off ? new Map(Object.entries(o.off)) : null, dur: o.dur ? new Map(Object.entries(o.dur)) : null }), [fid, o || {}]);
export const txt = (page, fid, k, from, n) => page.evaluate(([fid, k, from, n]) => __A.txt(fid, k, from, n), [fid, k, from, n]);

/** escribir en una celda del Tren como el usuario (clic, teclear, Enter): «escribir encima reemplaza» */
export async function write(page, fid, k, d, text) {
  await page.evaluate(d => { if (!CT.days.includes(d)) { U.week = weekOf(d); render(); } }, d);
  const ri = await page.evaluate(([fid, k]) => ctRows(fid).findIndex(r => r.k === k), [fid, k]);
  const c = page.locator(`#ctw tr[data-ctf="${fid}"][data-ri="${ri}"] td.ctc[data-d="${d}"]`);
  for (let i = 0; i < 8; i++) { try { await c.scrollIntoViewIfNeeded({ timeout: 2000 }); await c.click({ timeout: 2000 }); await page.waitForTimeout(150); await page.keyboard.press('F2'); await expect(page.locator('.ctedi')).toBeVisible({ timeout: 1000 }); break; } catch (e) { await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(200); } }
  await page.locator('.ctedi').fill(text); await page.waitForTimeout(50); await page.keyboard.press('Enter');
  await expect(page.locator('.ctedi')).toHaveCount(0);
  await page.waitForTimeout(200);
  return ri;
}
/** abre «⟳ Reprogramar» desde el menú real de la celda (clic derecho), con las filas ris seleccionadas como bloque (de ri0 a ri1) */
export async function rpMenu(page, fid, ri, d, { r0, r1, pick = 0, natural = false, noRp = false, byName = false } = {}) {
  const cell = r => page.locator(`#ctw tr[data-ctf="${fid}"][data-ri="${r}"] td.ctc[data-d="${d}"]`);
  /* natural: true = como lo haría una persona (clic arriba, Mayús+clic abajo, clic derecho en la celda escrita); si no, la celda escrita queda activa */
  if (byName) { await page.evaluate(([fid, r0, r1]) => { const R = ctRows(fid); CT.rows = new Set(R.slice(r0, r1 + 1).map(r => fid + '|' + r.k)); CT.rfr = fid; CT.cur = null; CT.a = null; ctPaint(); }, [fid, r0, r1]); }
  else if (r0 != null) { const far = ri === r0 ? r1 : r0; if (natural) { await cell(r0).click(); await cell(r1).click({ modifiers: ['Shift'] }); } else { await cell(far).click(); await cell(ri).click({ modifiers: ['Shift'] }); } }
  else await cell(ri).click();
  await cell(ri).click({ button: 'right' });
  if (noRp) { await page.waitForTimeout(300); return { pop: await page.locator('#pop').innerText().catch(() => '') }; }
  await expect(page.locator('#pop [data-do="rp"]').first()).toBeVisible();
  const labels = await page.locator('#pop [data-do="rp"]').allTextContents();
  await page.locator('#pop [data-do="rp"]').nth(pick).click();
  await expect(page.locator('#ctrm')).toBeVisible();
  page.__rpLabels = labels; page.__rpTitle = await page.locator('#crp_t').textContent(); page.__rpNote = await page.locator('#ctrm p.note').first().textContent();
  return labels;
}
