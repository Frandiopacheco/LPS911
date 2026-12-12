// Pruebas de las reglas de Firestore (se ejecutan en GitHub con el emulador oficial).
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, getDocs, collection, updateDoc, deleteDoc, query, where, arrayUnion, deleteField, writeBatch } from 'firebase/firestore';

const OWNER = 'frandiopacheco@gmail.com';
/* tanda 1: el registro diario (daily) y los reportes en vivo (live) de un día se cierran a la hora del Cierre del ingeniero
   (request.time). Las pruebas que escriben en un día abierto usan fechas futuras; las del cierre, fechas de hoy y pasadas. */
const DV = '2099-10-01', DV2 = '2099-10-02';
let env;
const user = (email, uid = email.replace(/\W/g, '_')) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
const unverified = email => env.authenticatedContext('nv_' + email.replace(/\W/g, '_'), { email, email_verified: false }).firestore();
const cap = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();

test.before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-lps', firestore: { rules: fs.readFileSync('../../firebase/firestore.rules', 'utf8') } });
});
test.after(async () => { await env.cleanup(); });
test.beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    const S = (p, d) => setDoc(doc(db, p), d);
    await S('members/editor@obra.pe', { role: 'editor', name: 'Editor' });
    await S('meta/propwin', { closeAt: Date.now() + 864e5 }); // ventana de propuestas habilitada (sin ella el SC no propone)
    // módulos por rol: en la obra de prueba Avance y Casco están encendidos para todos (las pruebas del apagado lo cambian)
    await S('meta/mods', { ava: ['editor', 'campo', 'sc', 'area', 'veedor', 'lector'], cas: ['editor', 'campo', 'sc', 'area', 'veedor', 'lector'] });
    await S('members/campo@obra.pe', { role: 'campo', name: 'Jefe de campo' });
    await S('members/sc@obra.pe', { role: 'sc', name: 'SC Gabel', sc: 'c-gabel', scs: ['c-gabel'] });
    await S('members/lector@obra.pe', { role: 'lector', name: 'Lector' });
    await S('members/ot@obra.pe', { role: 'area', name: 'Jefe OT', area: 'OT' });
    await S('members/veedor@obra.pe', { role: 'veedor', name: 'Veedor' });
    await S('members/editor2@obra.pe', { role: 'editor', name: 'Editor designado', cli: true });
    await S('members/campo2@obra.pe', { role: 'campo', name: 'Campo designado', cli: true });
    await S('members/sc2@obra.pe', { role: 'sc', name: 'SC con marca', sc: 'c-gabel', scs: ['c-gabel'], cli: true });
    await S('members/calidad@obra.pe', { role: 'area', name: 'Ing. Calidad', area: 'Calidad' });
    await S('members/planner@obra.pe', { role: 'planner', name: 'Planner' });
    await S('members/plan@obra.pe', { role: 'area', name: 'Planner de obra', area: 'Planificación' });
    await S('members/cproy@obra.pe', { role: 'area', name: 'Control de proyecto', area: 'Control de Proyecto' });
    await S('mp/n1', { tipo: 'part', name: 'Tabiquería', ini: '2026-10-05', fin: '2026-11-20' });
    await S('mpver/1', { n: 1, st: 'pend', by: 'planner@obra.pe', items: {} });
    await S('lib/l-sol', { actId: 'x1', sc: 'c-gabel', st: 'sol', by: 'sc@obra.pe' });
    await S('lib/l-obs', { actId: 'x1', sc: 'c-gabel', st: 'obs', by: 'sc@obra.pe' });
    await S('lib/l-lib', { actId: 'x1', sc: 'c-gabel', st: 'lib', by: 'sc@obra.pe' });
    await S('lib/l-otro', { actId: 'x9', sc: 'c-otro', st: 'sol', by: 'editor@obra.pe' });
    await S('restr/r-ot', { actId: 'x1', grp: 'area', area: 'OT', by: 'editor@obra.pe', status: 'pend', freed: '', desc: 'Falta plano de detalle' });
    await S('restr/r-cal', { actId: 'x1', grp: 'area', area: 'Calidad', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await S('restr/r-campo', { actId: 'x1', grp: 'campo', area: '', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await S('members/u_cap1', { role: 'capataz', name: 'Juan', sc: 'c-gabel', scs: ['c-gabel'] });
    await S('inv/abc', { active: true, exp: Date.now() + 864e5, scs: ['c-gabel'] });
    await S('inv/old', { active: true, exp: Date.now() - 1000, scs: ['c-gabel'] });
    await S('acts/x1', { name: 'Pintura', sc: 'c-gabel', ambId: 'a1' });
    await S('acts/x9', { name: 'Drywall', sc: 'c-otro', ambId: 'a1' });
    await S('acts/x4', { name: 'Empaste', sc: 'c-gabel', ambId: 'a1' });
    await S('acts/xe', { name: 'Tablero eléctrico', sc: 'c-elec', ambId: 'a2' });
    await S('ambientes/a2', { name: 'Cuarto eléctrico', sectorId: 's2' });
    await S('sectors/s2', { name: 'Sector 2', pisoId: 'p2' });
    await S('restr/r-ed', { actId: 'x1', sc: 'c-gabel', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await S('restr/r-sc', { actId: 'x1', sc: 'c-gabel', by: 'sc@obra.pe', status: 'pend', freed: '' });
    await S('pzon/x1', { pisoId: 'p1', sc: 'c-gabel', pts: [] });
    await S('pzon/x2', { pisoId: 'p1', sc: 'c-otro', pts: [] });
    await S(`live/${DV}_x1`, { date: DV, actId: 'x1', sc: 'c-gabel' });
    await S(`live/${DV}_x9`, { date: DV, actId: 'x9', sc: 'c-otro' });
    // Tareo
    await S('members/tasis@obra.pe', { role: 'tasis', name: 'Asistente de tareo' });
    await S('members/tcos@obra.pe', { role: 'tcos', name: 'Costos' });
    await S('members/tcapm@obra.pe', { role: 'tcap', name: 'Capataz consorcio' });
    await S('members/u_tcap1', { role: 'tcap', name: 'Pedro' });
    await S('members/jefe@obra.pe', { role: 'editor', name: 'Jefe de producción', tpub: true });
    await S('members/campotar@obra.pe', { role: 'campo', name: 'Campo y asistente de tareo', tasis: true });
    await S('members/trh@obra.pe', { role: 'trh', name: 'RR.HH.' });
    await S('tper/03684337', { dni: '03684337', ape: 'QUISPE MAMANI', nom: 'JUAN', pue: 'OPERARIO ALBAÑIL', cat: 'OP', cua: 'ALBAÑILES', cap: '', act: true });
    await S('tpc/10.05', { cod: '10.05', grp: '10', grpN: 'ESTRUCTURAS', nom: 'Encofrado de muros', und: 'm2', act: true });
    await S('tcfg/main', { refIni: '12:00', limEnv: '18:00', tolGar: 15 });
    await S('meta/main', { name: 'Obra' });
    await S('pisos/p1', { code: 'P1', name: 'Piso 1' });
    await S(`daily/${DV}_p1`, { recs: {} });
  });
});

test('quien no está en el equipo no lee nada', async () => {
  await assertFails(getDoc(doc(user('extrano@x.pe'), 'acts/x1')));
  await assertFails(getDoc(doc(unverified('editor@obra.pe'), 'acts/x1')));
});
test('dueño y editor editan el lookahead; SC y lector no', async () => {
  await assertSucceeds(setDoc(doc(user(OWNER), 'acts/x2'), { name: 'a' }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'acts/x1'), { name: 'b' }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'acts/x1'), { name: 'c' }));
  await assertFails(updateDoc(doc(user('lector@obra.pe'), 'acts/x1'), { name: 'c' }));
  await assertFails(updateDoc(doc(user('campo@obra.pe'), 'acts/x1'), { name: 'c' }));
});
test('subcontratistas (C-28): el editor los archiva (arch) y los restaura; SC, campo y lector no', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'contractors/c-gabel'), { name: 'GABEL', color: '#336699' }));
  const arch = { t: Date.now(), by: 'editor@obra.pe', n: 'Editor' };
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'contractors/c-gabel'), { arch }));
  await assertFails(updateDoc(doc(user('campo@obra.pe'), 'contractors/c-gabel'), { arch }));
  await assertFails(updateDoc(doc(user('lector@obra.pe'), 'contractors/c-gabel'), { arch }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'contractors/c-gabel'), { arch }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'contractors/c-gabel'), { arch: deleteField() }));
  // restricciones con el id de la empresa responsable (respSc, C-30): el SC las registra como antes
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'restr/r-resp'), { actId: 'x1', sc: 'c-gabel', by: 'sc@obra.pe', status: 'pend', freed: '', resp: 'GABEL', respSc: 'c-gabel' }));
});
test('lista del equipo: personal interno sí; SC, lector y capataz solo su propio registro', async () => {
  await assertSucceeds(getDocs(collection(user('editor@obra.pe'), 'members')));
  await assertSucceeds(getDocs(collection(user('campo@obra.pe'), 'members')));
  await assertFails(getDocs(collection(user('sc@obra.pe'), 'members')));
  await assertFails(getDocs(collection(user('lector@obra.pe'), 'members')));
  await assertFails(getDocs(collection(cap('cap1'), 'members')));
  await assertSucceeds(getDoc(doc(user('sc@obra.pe'), 'members/sc@obra.pe')));
  await assertFails(getDoc(doc(user('sc@obra.pe'), 'members/editor@obra.pe')));
  await assertSucceeds(getDoc(doc(cap('cap1'), 'members/u_cap1')));
});
test('solo el administrador cambia roles', async () => {
  await assertSucceeds(setDoc(doc(user(OWNER), 'members/nuevo@obra.pe'), { role: 'editor' }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'members/nuevo2@obra.pe'), { role: 'admin' }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'members/sc@obra.pe'), { role: 'admin' }));
});
test('capataz: se registra solo con enlace vigente y para la partida del enlace', async () => {
  await assertSucceeds(setDoc(doc(cap('cap2'), 'members/u_cap2'), { role: 'capataz', name: 'Ana', scs: ['c-gabel'], sc: 'c-gabel', inv: 'abc', added: 1 }));
  await assertFails(setDoc(doc(cap('cap3'), 'members/u_cap3'), { role: 'capataz', name: 'Ana', scs: ['c-gabel'], sc: 'c-gabel', inv: 'old', added: 1 }));
  await assertFails(setDoc(doc(cap('cap4'), 'members/u_cap4'), { role: 'capataz', name: 'Ana', scs: ['c-otro'], sc: 'c-otro', inv: 'abc', added: 1 }));
  await assertFails(setDoc(doc(cap('cap5'), 'members/u_cap5'), { role: 'editor', name: 'Ana', scs: ['c-gabel'], sc: 'c-gabel', inv: 'abc', added: 1 }));
  await assertSucceeds(updateDoc(doc(cap('cap1'), 'members/u_cap1'), { name: 'Juan P.' }));
  await assertFails(updateDoc(doc(cap('cap1'), 'members/u_cap1'), { scs: ['c-otro'] }));
});
test('capataz: reporta en vivo solo su partida y no toca el lookahead ni el registro', async () => {
  await assertSucceeds(updateDoc(doc(cap('cap1'), `live/${DV}_x1`), { st: 'run', sc: 'c-gabel' }));
  await assertFails(updateDoc(doc(cap('cap1'), `live/${DV}_x9`), { st: 'run' }));
  await assertFails(setDoc(doc(cap('cap1'), `live/${DV}_x3`), { sc: 'c-otro', st: 'run' }));
  await assertFails(updateDoc(doc(cap('cap1'), 'acts/x1'), { name: 'x' }));
  await assertFails(setDoc(doc(cap('cap1'), `daily/${DV}_p1`), { recs: {} }));
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), `daily/${DV}_p1`), { recs: {} }));
});
test('subcontratista: inicia y detiene sus actividades y propone el cierre del día (no escribe el registro)', async () => {
  await assertSucceeds(updateDoc(doc(user('sc@obra.pe'), `live/${DV}_x1`), { st: 'run', sc: 'c-gabel' }));
  await assertSucceeds(updateDoc(doc(user('sc@obra.pe'), `live/${DV}_x1`), { st: 'stop', mot: 'Falta material', sc: 'c-gabel' }));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), `live/${DV}_x4`), { date: DV, actId: 'x4', sc: 'c-gabel', st: 'run' }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), `live/${DV}_x9`), { st: 'run' }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), `live/${DV}_x5`), { sc: 'c-otro', st: 'run' }));
  await assertSucceeds(updateDoc(doc(user('sc@obra.pe'), `live/${DV}_x1`), { close: { status: 'ok', done: true } }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), `live/${DV}_x6`), { sc: 'c-gabel', close: { status: 'ok' } })); // sin actividad real
  await assertFails(setDoc(doc(user('sc@obra.pe'), `daily/${DV}_p1`), { recs: {} }));
  await assertFails(deleteDoc(doc(user('sc@obra.pe'), `live/${DV}_x1`)));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'fotos/fsc'), { data: 'x'.repeat(1000), by: 'sc@obra.pe' }));
  await assertFails(setDoc(doc(user('lector@obra.pe'), `live/${DV}_x7`), { sc: 'c-gabel', st: 'run' }));
});
test('veedor: en vivo solo marca o quita «en secuencia»', async () => {
  const v = user('veedor@obra.pe');
  await assertSucceeds(updateDoc(doc(v, `live/${DV}_x1`), { seq: { on: true, after: 'x4' } }));
  await assertSucceeds(setDoc(doc(v, `live/${DV}_x4`), { date: DV, actId: 'x4', sc: 'c-gabel', seq: { on: true, after: '' } }));
  await assertFails(updateDoc(doc(v, `live/${DV}_x1`), { st: 'run' }));
  await assertFails(updateDoc(doc(v, `live/${DV}_x1`), { close: { status: 'ok' } }));
  await assertFails(setDoc(doc(v, `live/${DV}_x5`), { date: DV, actId: 'x5', sc: 'c-gabel', st: 'run' }));
  await assertFails(updateDoc(doc(v, `live/${DV}_x9`), { sc: 'c-gabel', seq: { on: true } })); // no cambia la partida
  await assertFails(deleteDoc(doc(v, `live/${DV}_x1`)));
  await assertFails(updateDoc(doc(user('lector@obra.pe'), `live/${DV}_x1`), { seq: { on: true } }));
});
test('restricciones: el SC registra las de su partida y edita solo las suyas pendientes', async () => {
  const sc = user('sc@obra.pe');
  const base = { actId: 'x1', sc: 'c-gabel', by: 'sc@obra.pe', status: 'pend', freed: '', desc: 'Falta andamio' };
  await assertSucceeds(setDoc(doc(sc, 'restr/n1'), base));
  await assertFails(setDoc(doc(sc, 'restr/n2'), { ...base, actId: 'x9', sc: 'c-otro' }));
  await assertFails(setDoc(doc(sc, 'restr/n3'), { ...base, sc: 'c-otro' }));
  await assertFails(setDoc(doc(sc, 'restr/n4'), { ...base, actId: 'x9' }));
  await assertFails(setDoc(doc(sc, 'restr/n5'), { ...base, by: 'otro@obra.pe' }));
  await assertFails(setDoc(doc(sc, 'restr/n6'), { ...base, status: 'lib' }));
  await assertFails(setDoc(doc(sc, 'restr/n7'), { ...base, actId: '' }));
  await assertSucceeds(updateDoc(doc(sc, 'restr/r-sc'), { desc: 'Falta andamio en fachada' }));
  await assertFails(updateDoc(doc(sc, 'restr/r-sc'), { status: 'lib' }));
  await assertFails(updateDoc(doc(sc, 'restr/r-ed'), { desc: 'x' }));
  await assertFails(deleteDoc(doc(sc, 'restr/r-ed')));
  await assertSucceeds(deleteDoc(doc(sc, 'restr/r-sc')));
  await assertFails(setDoc(doc(user('lector@obra.pe'), 'restr/n8'), { ...base, by: 'lector@obra.pe' }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'restr/r-ed'), { status: 'lib', freed: '2026-10-01' }));
});
test('áreas de apoyo (OT, Calidad): ven todo y gestionan solo las restricciones de su área', async () => {
  const ot = user('ot@obra.pe');
  await assertSucceeds(getDoc(doc(ot, 'acts/x1')));
  await assertSucceeds(getDoc(doc(ot, `live/${DV}_x1`)));
  await assertFails(updateDoc(doc(ot, 'acts/x1'), { name: 'x' }));
  await assertFails(setDoc(doc(ot, `daily/${DV}_p1`), { recs: {} }));
  await assertFails(getDocs(collection(ot, 'members')));
  await assertSucceeds(updateDoc(doc(ot, 'restr/r-ot'), { status: 'lib', freed: '2026-10-01', desc: 'Plano entregado' }));
  await assertFails(updateDoc(doc(ot, 'restr/r-cal'), { status: 'lib' }));
  await assertFails(updateDoc(doc(ot, 'restr/r-campo'), { status: 'lib' }));
  await assertFails(updateDoc(doc(ot, 'restr/r-ot'), { area: 'Calidad' }));
  await assertSucceeds(setDoc(doc(ot, 'restr/n-ot'), { actId: 'x1', grp: 'area', area: 'OT', status: 'pend', desc: 'RFI pendiente' }));
  await assertFails(setDoc(doc(ot, 'restr/n-ot2'), { actId: 'x1', grp: 'area', area: 'Calidad', status: 'pend' }));
  await assertFails(deleteDoc(doc(ot, 'restr/r-ot')));
  await assertSucceeds(updateDoc(doc(user('calidad@obra.pe'), 'restr/r-cal'), { status: 'lib', freed: '2026-10-01' }));
  await assertSucceeds(setDoc(doc(ot, 'fotos/f-ot'), { data: 'x'.repeat(1000), by: 'ot@obra.pe' }));
});
test('liberaciones: el SC pide y levanta; Calidad programa y libera', async () => {
  const sc = user('sc@obra.pe'), cal = user('calidad@obra.pe'), ot = user('ot@obra.pe');
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'lib/l-sol')));
  await assertSucceeds(setDoc(doc(sc, 'lib/n1'), { actId: 'x1', sc: 'c-gabel', st: 'sol', by: 'sc@obra.pe' }));
  await assertFails(setDoc(doc(sc, 'lib/n2'), { actId: 'x9', sc: 'c-otro', st: 'sol', by: 'sc@obra.pe' }));
  await assertFails(setDoc(doc(sc, 'lib/n3'), { actId: 'x1', sc: 'c-gabel', st: 'lib', by: 'sc@obra.pe' }));
  await assertSucceeds(updateDoc(doc(sc, 'lib/l-obs'), { st: 'lev' }));
  await assertFails(updateDoc(doc(sc, 'lib/l-sol'), { st: 'lib' }));
  await assertFails(updateDoc(doc(sc, 'lib/l-lib'), { st: 'lev' }));
  await assertFails(updateDoc(doc(sc, 'lib/l-otro'), { st: 'anu' }));
  await assertSucceeds(updateDoc(doc(cal, 'lib/l-sol'), { st: 'pro', prog: { d: '2026-10-02', h: '09:00' } }));
  await assertSucceeds(updateDoc(doc(cal, 'lib/l-otro'), { st: 'lib' }));
  await assertSucceeds(setDoc(doc(cal, 'lib/n4'), { actId: 'x9', sc: 'c-otro', st: 'sol', by: 'calidad@obra.pe' }));
  await assertFails(updateDoc(doc(ot, 'lib/l-sol'), { st: 'lib' }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'lib/l-sol'), { st: 'pro' }));
  await assertFails(updateDoc(doc(user('campo@obra.pe'), 'lib/l-sol'), { st: 'lib' }));
  await assertFails(deleteDoc(doc(cal, 'lib/l-sol')));
});
test('inspectores de liberaciones (libm): los editan Calidad y el administrador', async () => {
  await assertSucceeds(setDoc(doc(user('calidad@obra.pe'), 'libm/main'), { rules: [] }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'libm/main'), { rules: [{ id: 'r1' }] }));
  await assertSucceeds(getDoc(doc(user('sc@obra.pe'), 'libm/main')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'libm/main'), { rules: [] }));
  await assertFails(setDoc(doc(user('ot@obra.pe'), 'libm/main'), { rules: [] }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'libm/main'), { rules: [] }));
});
test('versión cliente: solo el administrador; lo emitido no se modifica ni se borra', async () => {
  await assertSucceeds(setDoc(doc(user(OWNER), 'cli/buf'), { all: 1 }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'clia/x1'), { f: { name: 'Otra' } }));
  await assertSucceeds(getDoc(doc(user(OWNER), 'clia/x1')));
  // nadie más, aunque tenga la marca antigua members.cli (editor2, campo2)
  for (const who of ['editor2@obra.pe', 'campo2@obra.pe', 'editor@obra.pe', 'sc@obra.pe', 'sc2@obra.pe', 'campo@obra.pe', 'lector@obra.pe', 'calidad@obra.pe', 'ot@obra.pe']) {
    await assertFails(getDoc(doc(user(who), 'cli/buf')));
    await assertFails(setDoc(doc(user(who), 'cli/buf'), { all: 0 }));
    await assertFails(getDoc(doc(user(who), 'clia/x1')));
    await assertFails(setDoc(doc(user(who), 'clia/x2'), { hide: true }));
    await assertFails(getDoc(doc(user(who), 'clidx/c1')));
    await assertFails(getDoc(doc(user(who), 'cliver/c1__p1')));
    await assertFails(setDoc(doc(user(who), 'clidx/c9'), { label: 'x', forW: 60 }));
  }
  await assertFails(getDoc(doc(cap('cap1'), 'cli/buf')));
  await assertFails(getDoc(doc(cap('cap1'), 'clia/x1')));
  await assertSucceeds(setDoc(doc(user(OWNER), 'clidx/c1'), { label: 'Semana 58', forW: 58 }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'cliver/c1__p1'), { verId: 'c1', json: '{}' }));
  // emitida: no se cambia ni se borra (ni el administrador)
  await assertFails(updateDoc(doc(user(OWNER), 'clidx/c1'), { forW: 57 }));
  await assertFails(setDoc(doc(user(OWNER), 'cliver/c1__p1'), { verId: 'c1', json: '{"acts":{}}' }));
  await assertFails(deleteDoc(doc(user(OWNER), 'clidx/c1')));
  await assertFails(deleteDoc(doc(user(OWNER), 'cliver/c1__p1')));
});
test('trabajo no programado: lo registran campo, Calidad y veedores; cada uno corrige lo suyo', async () => {
  const np = (by, o = {}) => ({ date: '2026-10-01', pisoId: 'p1', ambId: 'a1', sc: 'c-gabel', desc: 'Tarrajeo', by, ...o });
  for (const who of ['veedor@obra.pe', 'calidad@obra.pe', 'campo@obra.pe', 'editor@obra.pe']) {
    await assertSucceeds(setDoc(doc(user(who), 'nprog/n-' + who), np(who)));
  }
  await assertSucceeds(setDoc(doc(user(OWNER), 'nprog/n-own'), np(OWNER)));
  // no se registra a nombre de otro, ni lo hacen SC, capataz, OT o lector
  await assertFails(setDoc(doc(user('veedor@obra.pe'), 'nprog/n-x'), np('campo@obra.pe')));
  for (const who of ['sc@obra.pe', 'ot@obra.pe', 'lector@obra.pe']) await assertFails(setDoc(doc(user(who), 'nprog/n-y'), np(who)));
  await assertFails(setDoc(doc(cap('cap1'), 'nprog/n-z'), np('u_cap1')));
  // el veedor corrige lo suyo, no lo de otro; campo corrige todo
  await assertSucceeds(updateDoc(doc(user('veedor@obra.pe'), 'nprog/n-veedor@obra.pe'), { desc: 'Tarrajeo de muros' }));
  await assertFails(updateDoc(doc(user('veedor@obra.pe'), 'nprog/n-calidad@obra.pe'), { desc: 'x' }));
  await assertSucceeds(updateDoc(doc(user('campo@obra.pe'), 'nprog/n-veedor@obra.pe'), { del: true }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'nprog/n-veedor@obra.pe')));
  await assertFails(deleteDoc(doc(user('campo@obra.pe'), 'nprog/n-veedor@obra.pe')));
  // el veedor sube fotos pero no escribe el registro diario
  await assertSucceeds(setDoc(doc(user('veedor@obra.pe'), 'fotos/f-v'), { data: 'abc', date: '2026-10-01', by: 'veedor@obra.pe' }));
  await assertFails(setDoc(doc(user('veedor@obra.pe'), `daily/${DV}_p1`), { date: DV, pisoId: 'p1', recs: {} }));
});
test('no programado: el SC registra lo de su partida, por verificar; no se verifica solo', async () => {
  const sc = user('sc@obra.pe');
  const base = { date: '2026-10-01', pisoId: 'p1', sc: 'c-gabel', desc: 'Resane', by: 'sc@obra.pe', scProp: true };
  await assertSucceeds(setDoc(doc(sc, 'nprog/n-sc1'), base));
  await assertFails(setDoc(doc(sc, 'nprog/n-sc2'), { ...base, sc: 'c-otro' })); // otra partida
  await assertFails(setDoc(doc(sc, 'nprog/n-sc3'), { ...base, scProp: false })); // tiene que quedar por verificar
  await assertFails(setDoc(doc(sc, 'nprog/n-sc1'), { ...base, ver: { by: 'sc@obra.pe' } })); // no se verifica solo
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'nprog/n-sc1'), { ...base, ver: { by: 'campo@obra.pe' } }));
});
test('propuestas: el SC solo escribe la de su partida', async () => {
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'lhprop/c-gabel'), { sc: 'c-gabel', items: {} }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'lhprop/c-otro'), { sc: 'c-otro', items: {} }));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'lhprop/c-otro'), { sc: 'c-otro', items: {} }));
});
test('propuestas: pasado el corte el SC queda en solo lectura hasta que el ingeniero habilite', async () => {
  const sc = user('sc@obra.pe');
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'meta/propwin'), { closeAt: Date.now() - 60_000 }); });
  await assertFails(setDoc(doc(sc, 'lhprop/c-gabel'), { sc: 'c-gabel', items: {} }));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'lhprop/c-gabel'), { sc: 'c-gabel', items: {} })); // el ingeniero sí revisa
  await assertFails(setDoc(doc(sc, 'meta/propwin'), { closeAt: Date.now() + 864e5 })); // el SC no se habilita solo
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'meta/propwin'), { closeAt: Date.now() + 864e5 }));
  // meta/mods (qué roles ven cada módulo): solo el administrador; el editor no
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'meta/mods'), { ava: ['editor'] }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'meta/mods'), { ava: ['editor', 'campo'], cas: [] }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'meta/mods'), { ava: ['editor', 'sc'] }, { merge: true }));
  await assertSucceeds(setDoc(doc(sc, 'lhprop/c-gabel'), { sc: 'c-gabel', items: { x9: { sent: false } } }, { merge: true }));
  // bloquear a mano antes del corte: el ingeniero pone closeAt = ahora y el SC queda en solo lectura
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'meta/propwin'), { closeAt: Date.now() - 1000, man: true }));
  await assertFails(setDoc(doc(sc, 'lhprop/c-gabel'), { sc: 'c-gabel', items: { x7: { sent: false } } }, { merge: true }));
  await env.withSecurityRulesDisabled(async c => { await deleteDoc(doc(c.firestore(), 'meta/propwin')); });
  await assertFails(setDoc(doc(sc, 'lhprop/c-gabel'), { sc: 'c-gabel', items: { x8: { sent: false } } }, { merge: true })); // nunca habilitada: cerrada
});
test('propuestas: el SC no altera las respuestas del ingeniero (hist)', async () => {
  const h = { id: 'x1', st: 'rej', by: 'editor@obra.pe', n: 'Elena', t: 1 };
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'lhprop/c-gabel'), { sc: 'c-gabel', items: { x1: null }, hist: { k1: h } }); });
  const sc = user('sc@obra.pe');
  await assertSucceeds(updateDoc(doc(sc, 'lhprop/c-gabel'), { 'items.x1': { after: { days: ['2026-10-05'] }, sent: false } })); // su borrador sí
  await assertSucceeds(setDoc(doc(sc, 'lhprop/c-gabel'), { sc: 'c-gabel', items: { x2: { sent: true } } }, { merge: true })); // y enviarlo
  await assertFails(updateDoc(doc(sc, 'lhprop/c-gabel'), { 'hist.k1.st': 'ok' }));
  await assertFails(updateDoc(doc(sc, 'lhprop/c-gabel'), { 'hist.k2': { ...h, st: 'ok' } }));
  await assertFails(setDoc(doc(sc, 'lhprop/c-gabel'), { sc: 'c-gabel', items: {} })); // reemplazar el documento borra hist
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'lhprop/c-gabel'), { 'items.x1': null, 'hist.k3': { ...h, st: 'ok' } }));
});
test('propuestas: la advertencia del SC rechazada (adv) solo la escribe quien decide', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'lhprop/c-gabel'), { sc: 'c-gabel', items: { x1: null }, adv: { x1: { k: 'fre', g: 'o', t: 'Frente no entregado' } } }); });
  const sc = user('sc@obra.pe');
  await assertSucceeds(updateDoc(doc(sc, 'lhprop/c-gabel'), { 'items.x1': { after: { days: ['2026-10-05'] }, sent: false, why: { k: 'fre', g: 'o', t: 'Frente no entregado' } } })); // su motivo va en su elemento
  await assertFails(updateDoc(doc(sc, 'lhprop/c-gabel'), { 'adv.x2': { k: 'mat', g: 'o' } }));
  await assertFails(updateDoc(doc(sc, 'lhprop/c-gabel'), { 'adv.x1.g': 'p' }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'lhprop/c-gabel'), { 'adv.x3': { k: 'per', g: 'p' } }));
});
test('propuestas: historial de decisiones (lhphist) solo lo escribe quien decide y no se borra', async () => {
  const h = { sc: 'c-gabel', actId: 'x1', st: 'ok', by: 'editor@obra.pe', n: 'Elena', t: 1, sk: 'c-gabel|000000000000001', late: { w: 59, cut: 0 }, lateNote: 'Acordado en la reunión' };
  const ed = user('editor@obra.pe'), sc = user('sc@obra.pe');
  await assertFails(setDoc(doc(sc, 'lhphist/c-gabel_x1_1'), h)); // el SC no se aprueba a sí mismo
  await assertSucceeds(setDoc(doc(ed, 'lhphist/c-gabel_x1_1'), h));
  await assertSucceeds(getDoc(doc(sc, 'lhphist/c-gabel_x1_1')));
  await assertSucceeds(updateDoc(doc(ed, 'lhphist/c-gabel_x1_1'), { undone: { t: 2, by: 'editor@obra.pe', n: 'Elena' } })); // deshacer lo marca
  await assertFails(updateDoc(doc(ed, 'lhphist/c-gabel_x1_1'), { lateNote: 'otro motivo' })); // lo registrado no se reescribe
  await assertFails(updateDoc(doc(sc, 'lhphist/c-gabel_x1_1'), { undone: null }));
  await assertFails(deleteDoc(doc(ed, 'lhphist/c-gabel_x1_1')));
});
test('plan del día cerrado (dplan): publica el editor; reabrir es solo del administrador', async () => {
  const ed = user('editor@obra.pe'), sc = user('sc@obra.pe');
  await assertSucceeds(setDoc(doc(ed, 'dplan/2026-10-02_p1'), { date: '2026-10-02', pisoId: 'p1', ids: { x1: null }, reo: null }));
  await assertSucceeds(getDoc(doc(sc, 'dplan/2026-10-02_p1')));
  await assertFails(setDoc(doc(sc, 'dplan/2026-10-03_p1'), { date: '2026-10-03', pisoId: 'p1', ids: {} }));
  await assertFails(updateDoc(doc(ed, 'dplan/2026-10-02_p1'), { reo: { by: 'editor@obra.pe', why: 'quiero cambiarlo' } }));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'dplan/2026-10-02_p1'), { reo: { by: OWNER, why: 'corrección' } }));
  await assertSucceeds(updateDoc(doc(ed, 'dplan/2026-10-02_p1'), { reo: null, ids: { x1: 3 } })); // al volver a publicar queda cerrado
  await assertFails(setDoc(doc(ed, 'dplan/2026-10-04_p1'), { date: '2026-10-04', pisoId: 'p1', reo: { why: 'x' } }));
  await assertFails(deleteDoc(doc(sc, 'dplan/2026-10-02_p1')));
  await assertFails(deleteDoc(doc(ed, 'dplan/2026-10-02_p1'))); // día ya pasado: solo el administrador
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'dplan/2026-10-02_p1')));
  const fut = new Date(Date.now() + 3 * 864e5 - 5 * 36e5).toISOString().slice(0, 10);
  await assertSucceeds(setDoc(doc(ed, `dplan/${fut}_p1`), { date: fut, pisoId: 'p1', ids: { x1: 2 }, reo: null }));
  await assertSucceeds(deleteDoc(doc(ed, `dplan/${fut}_p1`))); // deshacer la publicación de un día futuro
});
test('historial del lookahead (lhlog): lo escribe quien edita, con su correo; no se cambia ni se borra', async () => {
  const ed = user('editor@obra.pe');
  await assertSucceeds(setDoc(doc(ed, 'lhlog/1_a'), { t: 1, by: 'editor@obra.pe', items: [] }));
  await assertFails(setDoc(doc(ed, 'lhlog/1_b'), { t: 1, by: 'otro@obra.pe', items: [] }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'lhlog/1_c'), { t: 1, by: 'sc@obra.pe', items: [] }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'lhlog/1_a')));
  await assertFails(updateDoc(doc(ed, 'lhlog/1_a'), { label: 'x' }));
  await assertFails(deleteDoc(doc(user(OWNER), 'lhlog/1_a')));
});
test('congelado automático (frz): todos lo leen y nadie lo escribe desde la app', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'frz/60'), { n: 60, k: 2 }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'frz/60')));
  await assertFails(setDoc(doc(user(OWNER), 'frz/61'), { n: 61 }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'frz/60'), { n: 60, k: 0 }));
  await assertFails(deleteDoc(doc(user(OWNER), 'frz/60')));
});
test('foto del lookahead al congelar (wsnap): la lee LPS; la escriben solo admin y editores (como weeks)', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'wsnap/60_p1'), { snap: { x1: ['2026-10-05'] }, n: 60, pisoId: 'p1' }));
  for (const m of ['lector@obra.pe', 'campo@obra.pe', 'sc@obra.pe', 'ot@obra.pe', 'veedor@obra.pe']) await assertSucceeds(getDoc(doc(user(m), 'wsnap/60_p1')));
  await assertSucceeds(getDoc(doc(cap('cap1'), 'wsnap/60_p1')));
  await assertFails(getDoc(doc(user('nadie@x.pe'), 'wsnap/60_p1')));
  await assertFails(getDoc(doc(user('tasis@obra.pe'), 'wsnap/60_p1')));
  // congelar desde la página: weeks + wsnap en la misma transacción (editor/admin)
  for (const m of ['editor@obra.pe', OWNER]) {
    const db = user(m); const b = writeBatch(db);
    b.set(doc(db, 'weeks/61_p1'), { n: 61, pisoId: 'p1', frozenAt: 'x', items: {}, res: {} });
    b.set(doc(db, 'wsnap/61_p1'), { snap: {}, n: 61, pisoId: 'p1', t: 'x' });
    await assertSucceeds(b.commit());
  }
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'wsnap/60_p1__h1'), { snap: {}, n: 60, pisoId: 'p1', histOf: '60_p1' }));
  for (const m of ['lector@obra.pe', 'campo@obra.pe', 'sc@obra.pe', 'ot@obra.pe', 'veedor@obra.pe']) {
    await assertFails(setDoc(doc(user(m), 'wsnap/60_p1'), { snap: {} }));
    await assertFails(deleteDoc(doc(user(m), 'wsnap/60_p1')));
  }
  await assertFails(setDoc(doc(cap('cap1'), 'wsnap/60_p1'), { snap: {} }));
});
test('última zona (pzon): el SC solo la de sus actividades', async () => {
  await assertSucceeds(updateDoc(doc(user('sc@obra.pe'), 'pzon/x1'), { sc: 'c-gabel', pts: [1] }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'pzon/x2'), { sc: 'c-gabel', pts: [1] }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pzon/x5'), { sc: 'c-otro', pts: [1] }));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'pzon/x6'), { sc: 'c-gabel', pts: [1] }));
});
test('agregar al plan (padd): el SC solo propone, de su partida', async () => {
  const sc = user('sc@obra.pe');
  const B = { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'padd', draft: true, by: 'sc@obra.pe' };
  await assertSucceeds(setDoc(doc(sc, 'pdz/pa1'), { ...B, t: 'new', name: 'Resane', st: 'pend' }));
  await assertSucceeds(setDoc(doc(sc, 'pdz/pa2'), { ...B, t: 'rep', actId: 'x1', st: 'pend' }));
  await assertFails(setDoc(doc(sc, 'pdz/pa3'), { ...B, t: 'new', name: 'Resane', st: 'ok' })); // no se acepta solo
  await assertFails(setDoc(doc(sc, 'pdz/pa4'), { ...B, sc: 'c-otro', t: 'new', st: 'pend' }));
  await assertFails(updateDoc(doc(sc, 'pdz/pa1'), { st: 'ok' }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'pdz/pa1'), { st: 'ok', decBy: 'editor@obra.pe' }));
});
test('plan del día: el SC dibuja y propone, pero no toca las decisiones del ingeniero', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'pdz/nv1'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'nova', actId: 'x1', k: 'per', repTo: '2026-10-03', draft: true, ids: ['x1'], shift: 1 });
    await setDoc(doc(db, 'pdz/xk1'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'xok', keys: ['a:x1', 'a:x9'] });
    await setDoc(doc(db, 'pdz/dp1'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId: 'x1', k: 'per', st: 'rej' });
  });
  const sc = user('sc@obra.pe');
  await assertSucceeds(setDoc(doc(sc, 'pdz/z1'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'zona', actId: 'x1', pts: [] }));
  await assertSucceeds(setDoc(doc(sc, 'pdz/dp_2026-10-02_x1'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId: 'x1', k: 'res', desc: 'falta', st: 'pend' }));
  await assertFails(setDoc(doc(sc, 'pdz/dp3'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId: 'x1', k: 'res', st: 'ok' }));
  await assertSucceeds(deleteDoc(doc(sc, 'pdz/dp1'))); // vuelve a proponer después de un rechazo
  await assertFails(setDoc(doc(sc, 'pdz/z2'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-otro', kind: 'zona', pts: [] }));
  await assertFails(deleteDoc(doc(sc, 'pdz/nv1')));
  await assertFails(updateDoc(doc(sc, 'pdz/nv1'), { shift: 9 }));
  await assertFails(setDoc(doc(sc, 'pdz/nv2'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'nova', actId: 'x1', k: 'per', ids: ['x9'] }));
  await assertFails(deleteDoc(doc(sc, 'pdz/xk1')));
  await assertFails(setDoc(doc(sc, 'pdz/pub_2026-10-02_p1'), { date: '2026-10-02', pisoId: 'p1', sc: 'c-gabel', kind: 'pub' }));
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'pdz/nvh'), { date: '2026-10-01', pisoId: 'p1', sc: 'c-gabel', kind: 'nova', actId: 'x1', motivo: 'Clima', eng: true }); });
  await assertFails(deleteDoc(doc(sc, 'pdz/nvh'))); // «no va hoy» que decidió el ingeniero
  await assertSucceeds(setDoc(doc(sc, 'pdz/nvs'), { date: '2026-10-01', pisoId: 'p1', sc: 'c-gabel', kind: 'nova', actId: 'x1', motivo: 'Clima' }));
  await assertSucceeds(deleteDoc(doc(sc, 'pdz/nvs'))); // el suyo sí
  await assertSucceeds(deleteDoc(doc(user('editor@obra.pe'), 'pdz/nv1')));
});
test('reloj e índice de terminadas', async () => {
  await assertSucceeds(setDoc(doc(cap('cap1'), 'clock/cap1'), { t: 1 }));
  await assertFails(setDoc(doc(cap('cap1'), 'clock/otro'), { t: 1 }));
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'doneidx/p1'), { d: { x1: '2026-10-01' } }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'doneidx/p1'), { d: {} }));
});
// SEG-02: registro diario, reportes en vivo e índice de terminadas: la app nunca los borra; solo el administrador (Limpieza)
test('SEG-02: daily, live y doneidx solo los borra el administrador; campo y editores siguen escribiendo', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'doneidx/p1'), { d: { x1: '2026-10-01' } }); });
  for (const db of [user('campo@obra.pe'), user('editor@obra.pe'), user('sc@obra.pe'), cap('cap1')]) {
    await assertFails(deleteDoc(doc(db, `daily/${DV}_p1`)));
    await assertFails(deleteDoc(doc(db, `live/${DV}_x1`)));
    await assertFails(deleteDoc(doc(db, 'doneidx/p1')));
  }
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), `daily/${DV}_p1`), { recs: { x1: { status: 'ok' } } }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), `daily/${DV}_p1`), { 'recs.x1.status': 'partial' }));
  await assertSucceeds(updateDoc(doc(user('campo@obra.pe'), `live/${DV}_x1`), { close: { status: 'ok' } }));
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'doneidx/p1'), { d: { x4: '2026-10-01' } }, { merge: true }));
  const adm = user(OWNER);
  await assertSucceeds(deleteDoc(doc(adm, `daily/${DV}_p1`)));
  await assertSucceeds(deleteDoc(doc(adm, `live/${DV}_x1`)));
  await assertSucceeds(deleteDoc(doc(adm, 'doneidx/p1')));
});

// SEG-01: Configuración › Proyecto (numeración de semanas, cortes, publicación automática, fin de obra): solo el administrador
test('SEG-01: el editor no cambia semanas ni cortes de meta/project; sí lo demás (calendario, especialidades, respaldo, propuestas)', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'meta/project'), { name: 'Obra', refWeek: 58, refDate: '2026-09-28', propCutDow: 6, propCutHH: '13:00', planCutHH: '21:00', cal: { sat: true }, esps: [] });
  });
  const ed = user('editor@obra.pe');
  for (const ch of [{ refWeek: 1 }, { refDate: '2026-01-05' }, { propCutDow: 5 }, { propCutHH: '18:00' }, { planCutHH: '23:30' }, { closeCutHH: '18:00' },
    { frzCutDow: 6 }, { frzCutHH: '20:00' }, { finObra: '2027-06-30' }, { refWeek: 58, frzCutDow: null }, { engCutHH: '22:00' }, { rstHasta: Date.now() + 6e5 }])
    await assertFails(updateDoc(doc(ed, 'meta/project'), ch));
  await assertFails(setDoc(doc(ed, 'meta/project'), { name: 'Obra', cal: { sat: false } })); // reemplazar entero borra refWeek…
  await assertSucceeds(updateDoc(doc(ed, 'meta/project'), { cal: { sat: false } }));
  await assertSucceeds(updateDoc(doc(ed, 'meta/project'), { esps: [{ id: 'arq', n: 'Arquitectura' }] }));
  await assertSucceeds(setDoc(doc(ed, 'meta/project'), { lastBk: { t: 1, by: 'editor@obra.pe', img: false } }, { merge: true }));
  await assertSucceeds(setDoc(doc(ed, 'meta/project'), { doneIdx: 1 }, { merge: true }));
  await assertSucceeds(updateDoc(doc(ed, 'meta/project'), { refWeek: 58, cal: { sat: true } })); // mismo valor: no cambia
  // tanda 2, C-21: el editor marca desde el Lookahead «Trabajar este día» (cal.work), un feriado (cal.hol) y la opción de pintar (cal.pskip)
  await assertSucceeds(updateDoc(doc(ed, 'meta/project'), { cal: { sat: true, work: [{ d: '2026-12-08', n: 'Se trabaja' }], hol: [{ d: '2026-10-09', n: 'Paro' }], pskip: false } }));
  await assertSucceeds(setDoc(doc(ed, 'meta/propwin'), { closeAt: Date.now() + 864e5 }));
  await assertSucceeds(setDoc(doc(ed, 'meta/otro'), { x: 1 }));
  for (const db of [user('campo@obra.pe'), user('sc@obra.pe'), user('lector@obra.pe')]) {
    await assertFails(updateDoc(doc(db, 'meta/project'), { cal: { sat: false } }));
    await assertFails(updateDoc(doc(db, 'meta/project'), { cal: { sat: true, work: [{ d: '2026-12-08', n: 'Se trabaja' }] } }));
  }
  const adm = user(OWNER);
  await assertSucceeds(updateDoc(doc(adm, 'meta/project'), { refWeek: 60, refDate: '2026-10-12', planCutHH: '22:00', closeCutHH: '17:30', engCutHH: '22:00', frzCutDow: 6, frzCutHH: '20:00', finObra: '2027-06-30' }));
  await assertFails(deleteDoc(doc(ed, 'meta/project')));
});

// Imágenes de sectorización anteriores (decisión del dueño, oct 2026): solo el administrador las elimina, y se archivan
test('planos (sectorización anterior): el editor edita título y piso; solo el admin archiva y nadie más borra', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'planos/pa1'), { title: 'Antigua', pisoId: '', order: 1, data: 'x' }); });
  const ed = user('editor@obra.pe');
  await assertSucceeds(updateDoc(doc(ed, 'planos/pa1'), { title: 'Antigua 2' }));
  await assertFails(updateDoc(doc(ed, 'planos/pa1'), { arch: { t: 1, by: 'editor@obra.pe', n: 'Editor' } }));
  await assertFails(deleteDoc(doc(ed, 'planos/pa1')));
  const adm = user(OWNER);
  await assertSucceeds(updateDoc(doc(adm, 'planos/pa1'), { arch: { t: 1, by: OWNER, n: 'Admin' } }));
  await assertSucceeds(deleteDoc(doc(adm, 'planos/pa1'))); // Equipo › Limpieza
});

test('invitaciones: se lee una por su código; solo el admin lista o crea', async () => {
  await assertSucceeds(getDoc(doc(cap('cap9'), 'inv/abc')));
  await assertFails(getDocs(collection(cap('cap9'), 'inv')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'inv/zz'), { active: true }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'inv/zz'), { active: true }));
});
test('fotos: límite de tamaño', async () => {
  await assertSucceeds(setDoc(doc(cap('cap1'), 'fotos/f1'), { data: 'x'.repeat(1000), by: 'u_cap1' }));
  await assertFails(setDoc(doc(cap('cap1'), 'fotos/f2'), { data: 'x'.repeat(400001), by: 'u_cap1' }));
  await assertFails(deleteDoc(doc(cap('cap1'), 'fotos/f1')));
});

// ── Auditoría 02e575c ──
test('auditoría N01: el SC o capataz no cierra ni reporta una actividad de otra partida declarando la suya', async () => {
  const c = cap('cap1');
  // la actividad xe es de Eléctricas: el documento dice c-gabel, pero la actividad no
  await assertFails(setDoc(doc(c, `live/${DV}_xe`), { date: DV, actId: 'xe', pisoId: 'p2', sc: 'c-gabel', close: { status: 'ok', done: true } }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), `live/${DV}_xe`), { date: DV, actId: 'xe', pisoId: 'p2', sc: 'c-gabel', st: 'run' }));
  // id que no corresponde a la actividad declarada
  await assertFails(setDoc(doc(c, `live/${DV}_xe`), { date: DV, actId: 'x1', sc: 'c-gabel', st: 'run' }));
  // actividad que no existe
  await assertFails(setDoc(doc(c, `live/${DV}_zz`), { date: DV, actId: 'zz', sc: 'c-gabel', st: 'run' }));
  // la suya sí
  await assertSucceeds(setDoc(doc(c, `live/${DV2}_x1`), { date: DV2, actId: 'x1', sc: 'c-gabel', close: { status: 'ok' } }));
});
test('auditoría N01: el piso del reporte debe ser el de la actividad (si su sector lo indica)', async () => {
  await env.withSecurityRulesDisabled(async x => { await setDoc(doc(x.firestore(), 'acts/xg'), { name: 'Pintura 2', sc: 'c-gabel', ambId: 'a2' }); });
  await assertFails(setDoc(doc(cap('cap1'), `live/${DV}_xg`), { date: DV, actId: 'xg', pisoId: 'p1', sc: 'c-gabel', st: 'run' }));
  await assertSucceeds(setDoc(doc(cap('cap1'), `live/${DV}_xg`), { date: DV, actId: 'xg', pisoId: 'p2', sc: 'c-gabel', st: 'run' }));
});
test('auditoría N02: una foto guardada no la reemplaza otro usuario; queda a nombre de quien la sube', async () => {
  await env.withSecurityRulesDisabled(async x => { await setDoc(doc(x.firestore(), 'fotos/fe'), { data: 'original', by: 'campo@obra.pe' }); });
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'fotos/fe'), { data: 'otra', by: 'sc@obra.pe' }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'fotos/fe'), { data: 'otra' }));
  await assertFails(updateDoc(doc(user('campo@obra.pe'), 'fotos/fe'), { data: 'otra' }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'fotos/fn'), { data: 'x', by: 'campo@obra.pe' })); // a nombre de otro
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'fotos/fn2'), { data: 'x' })); // sin autor
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'fotos/fn3'), { data: 'x', by: 'sc@obra.pe' }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'fotos/fr'), { data: 'x', by: 'campo@obra.pe' })); // cargar un respaldo
});
test('auditoría N03: con el plan cerrado el editor no cambia lo comprometido ni el registro', async () => {
  const ed = user('editor@obra.pe');
  await env.withSecurityRulesDisabled(async x => { await setDoc(doc(x.firestore(), 'dplan/2026-10-01_p1'), { date: '2026-10-01', pisoId: 'p1', ids: { x1: 10 }, reo: null, log: [] }); });
  await assertFails(updateDoc(doc(ed, 'dplan/2026-10-01_p1'), { ids: { x1: 1 } }));
  await assertFails(updateDoc(doc(ed, 'dplan/2026-10-01_p1'), { log: [] , ids: { x1: 1 }, at: 1 }));
  await assertFails(setDoc(doc(ed, 'dplan/2026-10-01_p1'), { date: '2026-10-01', pisoId: 'p1', ids: {}, reo: null }));
  await assertFails(deleteDoc(doc(ed, 'dplan/2026-10-01_p1')));
  await assertSucceeds(updateDoc(doc(ed, 'dplan/2026-10-01_p1'), { at: 5 })); // republicar igual (mismos ids) no falla
  // el administrador reabre con motivo; recién ahí el editor vuelve a publicar
  await assertSucceeds(updateDoc(doc(user(OWNER), 'dplan/2026-10-01_p1'), { reo: { by: OWNER, why: 'corrección' } }));
  await assertSucceeds(updateDoc(doc(ed, 'dplan/2026-10-01_p1'), { ids: { x1: 8 }, reo: null }));
});

// ── Liberaciones sin matriz ──
test('liberaciones: el SC pide (también fuera del lookahead) pero no marca crítica ni supervisión; Calidad sí', async () => {
  const sc = user('sc@obra.pe'), cal = user('calidad@obra.pe');
  const base = { actId: '', ambId: 'a1', pisoId: 'p1', sc: 'c-gabel', nm: 'Prueba hidráulica de montantes', st: 'sol', by: 'sc@obra.pe', crit: false, sup: false, rest: '' };
  await assertSucceeds(setDoc(doc(sc, 'lib/l-free'), base));
  await assertFails(setDoc(doc(sc, 'lib/l-crit'), { ...base, crit: true }));
  await assertFails(setDoc(doc(sc, 'lib/l-sup'), { ...base, sup: true }));
  await assertFails(updateDoc(doc(sc, 'lib/l-free'), { crit: true }));
  await assertFails(updateDoc(doc(sc, 'lib/l-sol'), { sup: true, rest: 'Tarrajeo' }));
  await assertSucceeds(updateDoc(doc(sc, 'lib/l-free'), { note: 'lista desde las 8' }));
  await assertSucceeds(updateDoc(doc(cal, 'lib/l-free'), { st: 'pro', crit: true, rest: 'Tarrajeo', sup: true }));
});
test('plan maestro: solo el administrador y el planner lo leen y editan', async () => {
  const pl = user('planner@obra.pe');
  await assertSucceeds(getDoc(doc(pl, 'mp/n1')));
  await assertSucceeds(setDoc(doc(pl, 'mp/n2'), { tipo: 'pp', name: 'Tabiquería', pisoId: 'p1', parent: 'n1' }));
  await assertSucceeds(setDoc(doc(pl, 'mpav/2026-10-31'), { pct: { n2: 10 } }));
  await assertSucceeds(setDoc(doc(pl, 'mpl/x1'), { mp: 'n2' }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'mp/n3'), { tipo: 'hito', name: 'Fin de obra' }));
  for (const em of ['editor@obra.pe', 'sc@obra.pe', 'lector@obra.pe', 'campo@obra.pe', 'ot@obra.pe', 'veedor@obra.pe']) {
    await assertFails(getDoc(doc(user(em), 'mp/n1')));
    await assertFails(getDocs(collection(user(em), 'mp')));
    await assertFails(setDoc(doc(user(em), 'mp/n9'), { name: 'x' }));
    await assertFails(getDoc(doc(user(em), 'mpver/1')));
    await assertFails(setDoc(doc(user(em), 'mpl/x1'), { mp: 'n1' }));
  }
  await assertFails(getDoc(doc(cap('cap1'), 'mp/n1')));
});
test('plan maestro: el planner no toca el lookahead ni nada fuera del maestro', async () => {
  const pl = user('planner@obra.pe');
  await assertSucceeds(getDoc(doc(pl, 'acts/x1')));
  await assertFails(updateDoc(doc(pl, 'acts/x1'), { name: 'otro' }));
  await assertFails(setDoc(doc(pl, 'restr/r9'), { actId: 'x1', status: 'pend' }));
  await assertFails(setDoc(doc(pl, `daily/${DV}_p1`), { recs: {} }));
  await assertFails(setDoc(doc(pl, 'members/otro@obra.pe'), { role: 'admin' }));
  await assertFails(getDocs(collection(pl, 'members')));
});
test('plan maestro: el planner envía versiones a aprobación; solo el administrador aprueba', async () => {
  const pl = user('planner@obra.pe');
  await assertSucceeds(setDoc(doc(pl, 'mpver/2'), { n: 2, st: 'pend', items: {} }));
  await assertFails(setDoc(doc(pl, 'mpver/3'), { n: 3, st: 'ok', items: {} }));
  await assertFails(updateDoc(doc(pl, 'mpver/1'), { st: 'ok' }));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'mpver/1'), { st: 'ok' }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'mpver/4'), { n: 4, st: 'ok', items: {} }));
  await assertFails(deleteDoc(doc(user(OWNER), 'mpver/4')));
});

// ── Ciclo diario (correcciones de la auditoría) ──
test('ciclo diario: la propuesta del SC tiene id fijo, es de su partida y no toca la decisión', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'pdz/dp_2026-10-05_x4'), { date: '2026-10-05', pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId: 'x4', k: 'per', st: 'ok', dec: 'Reprogramada', decBy: 'editor@obra.pe' });
    await setDoc(doc(db, 'pdz/dp_2026-10-06_x4'), { date: '2026-10-06', pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId: 'x4', k: 'per', st: 'rej', dec: '', decBy: 'editor@obra.pe' });
    await setDoc(doc(db, 'pdz/dp_2026-10-07_x4'), { date: '2026-10-07', pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId: 'x4', k: 'per', st: 'pend' });
  });
  const sc = user('sc@obra.pe');
  const P = (date, actId, x) => ({ date, pisoId: 'p1', sc: 'c-gabel', kind: 'dprop', actId, k: 'per', desc: '', st: 'pend', ...x });
  await assertFails(setDoc(doc(sc, 'pdz/cualquiera'), P('2026-10-08', 'x1'))); // id libre
  await assertFails(setDoc(doc(sc, 'pdz/dp_2026-10-09_x1'), P('2026-10-08', 'x1'))); // id de otra fecha
  await assertFails(setDoc(doc(sc, 'pdz/dp_2026-10-08_x9'), P('2026-10-08', 'x9'))); // actividad de otra partida (declara la suya)
  await assertFails(setDoc(doc(sc, 'pdz/dp_2026-10-08_zz'), P('2026-10-08', 'zz'))); // actividad que no existe
  await assertFails(setDoc(doc(sc, 'pdz/dp_2026-10-08_x1'), P('2026-10-08', 'x1', { dec: 'yo decido', decBy: 'sc@obra.pe' })));
  await assertSucceeds(setDoc(doc(sc, 'pdz/dp_2026-10-08_x1'), P('2026-10-08', 'x1')));
  // aceptada: el SC ya no la cambia ni la borra
  await assertFails(updateDoc(doc(sc, 'pdz/dp_2026-10-05_x4'), { st: 'pend' }));
  await assertFails(updateDoc(doc(sc, 'pdz/dp_2026-10-05_x4'), { desc: 'otra cosa' }));
  await assertFails(deleteDoc(doc(sc, 'pdz/dp_2026-10-05_x4')));
  // rechazada: solo vuelve a pendiente, como lo hace la página (reemplaza el documento entero, sin la decisión anterior)
  await assertFails(updateDoc(doc(sc, 'pdz/dp_2026-10-06_x4'), { st: 'ok' }));
  await assertFails(updateDoc(doc(sc, 'pdz/dp_2026-10-06_x4'), { st: 'pend', decBy: 'sc@obra.pe' }));
  await assertFails(setDoc(doc(sc, 'pdz/dp_2026-10-06_x4'), P('2026-10-06', 'x4', { dec: 'yo', decBy: 'sc@obra.pe' })));
  await assertSucceeds(setDoc(doc(sc, 'pdz/dp_2026-10-06_x4'), P('2026-10-06', 'x4', { desc: 'de nuevo' })));
  // pendiente: la cambia o la retira
  await assertSucceeds(updateDoc(doc(sc, 'pdz/dp_2026-10-07_x4'), { k: 'fin' }));
  await assertFails(updateDoc(doc(sc, 'pdz/dp_2026-10-07_x4'), { dec: 'x' }));
  await assertSucceeds(deleteDoc(doc(sc, 'pdz/dp_2026-10-07_x4')));
});
test('ciclo diario: equipo del SC (fza/fzl) con id fijo y de su partida; «no se hará hoy» solo de lo suyo y no a futuro', async () => {
  const sc = user('sc@obra.pe');
  const F = { date: '2026-10-08', sc: 'c-gabel', kind: 'fza', items: [], cuad: [], asg: {} };
  await assertSucceeds(setDoc(doc(sc, 'pdz/fz_2026-10-08_c-gabel'), F));
  await assertFails(setDoc(doc(sc, 'pdz/fz_2026-10-09_c-gabel'), F));
  await assertFails(setDoc(doc(sc, 'pdz/otro'), F));
  await assertFails(setDoc(doc(sc, 'pdz/fz_2026-10-08_c-otro'), { ...F, sc: 'c-otro' }));
  await assertSucceeds(setDoc(doc(sc, 'pdz/fzl_c-gabel'), { date: '_last', kind: 'fzl', sc: 'c-gabel', items: [] }));
  await assertFails(setDoc(doc(sc, 'pdz/fzl_x'), { date: '_last', kind: 'fzl', sc: 'c-gabel', items: [] }));
  const N = { date: '2026-10-01', pisoId: 'p1', sc: 'c-gabel', kind: 'nova', actId: 'x1', motivo: 'Clima', repTo: '' };
  await assertSucceeds(setDoc(doc(sc, 'pdz/nvA'), N));
  await assertFails(setDoc(doc(sc, 'pdz/nvB'), { ...N, actId: 'x9' })); // actividad de otra partida
  await assertFails(setDoc(doc(sc, 'pdz/nvC'), { ...N, date: '2099-01-01' })); // a futuro: el SC propone (dprop), no decide
  await assertFails(setDoc(doc(sc, 'pdz/nvD'), { ...N, mv: { x1: {} } }));
  await assertFails(setDoc(doc(sc, 'pdz/nvE'), { ...N, pub: 'pub_2026-10-01_p1' }));
});
test('ciclo diario: el editor escribe el plan diario y su foto solo en los pisos a su cargo', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'pisos/p1'), { code: 'P1', name: 'Piso 1', resp: ['editor2@obra.pe'] });
    await setDoc(doc(db, 'pisos/p2'), { code: 'P2', name: 'Piso 2', resp: [] });
    await setDoc(doc(db, 'pdz/z-p1'), { date: '2026-10-08', pisoId: 'p1', sc: 'c-gabel', kind: 'zona', actId: 'x1', pts: [] });
    await setDoc(doc(db, 'dplan/2099-01-02_p1'), { date: '2099-01-02', pisoId: 'p1', ids: { x1: null }, reo: null });
  });
  const ed = user('editor@obra.pe'), ed2 = user('editor2@obra.pe'), adm = user(OWNER);
  const Z = pid => ({ date: '2026-10-08', pisoId: pid, sc: 'c-gabel', kind: 'zona', actId: 'x1', pts: [] });
  await assertFails(setDoc(doc(ed, 'pdz/za'), Z('p1')));
  await assertSucceeds(setDoc(doc(ed2, 'pdz/zb'), Z('p1')));
  await assertSucceeds(setDoc(doc(ed, 'pdz/zc'), Z('p2'))); // piso sin responsable: cualquier editor
  await assertSucceeds(setDoc(doc(ed, 'pdz/zd'), Z('p9'))); // piso sin documento
  await assertSucceeds(setDoc(doc(adm, 'pdz/ze'), Z('p1')));
  await assertFails(updateDoc(doc(ed, 'pdz/z-p1'), { pts: [1] }));
  await assertFails(deleteDoc(doc(ed, 'pdz/z-p1')));
  await assertFails(updateDoc(doc(ed, 'pdz/zc'), { pisoId: 'p1' })); // no lo pasa a un piso ajeno
  await assertSucceeds(updateDoc(doc(ed2, 'pdz/z-p1'), { pts: [1] }));
  await assertSucceeds(setDoc(doc(ed, 'pdz/fz_2026-10-08_c-gabel'), { date: '2026-10-08', sc: 'c-gabel', kind: 'fza', items: [] })); // sin piso
  // foto del plan
  await assertFails(setDoc(doc(ed, 'dplan/2099-01-03_p1'), { date: '2099-01-03', pisoId: 'p1', ids: {}, reo: null }));
  await assertSucceeds(setDoc(doc(ed2, 'dplan/2099-01-03_p1'), { date: '2099-01-03', pisoId: 'p1', ids: {}, reo: null }));
  await assertSucceeds(setDoc(doc(ed, 'dplan/2099-01-03_p2'), { date: '2099-01-03', pisoId: 'p2', ids: {}, reo: null }));
  await assertFails(deleteDoc(doc(ed, 'dplan/2099-01-02_p1')));
  await assertSucceeds(deleteDoc(doc(ed2, 'dplan/2099-01-02_p1')));
  // responsables del piso: solo el administrador
  await assertFails(updateDoc(doc(ed, 'pisos/p2'), { resp: ['editor@obra.pe'] }));
  await assertFails(updateDoc(doc(ed2, 'pisos/p1'), { resp: [] }));
  await assertSucceeds(updateDoc(doc(ed, 'pisos/p1'), { name: 'Piso 1 (losa)' }));
  await assertFails(setDoc(doc(ed, 'pisos/p3'), { code: 'P3', resp: ['editor@obra.pe'] }));
  await assertSucceeds(setDoc(doc(ed, 'pisos/p3'), { code: 'P3' }));
  await assertFails(deleteDoc(doc(ed, 'pisos/p1')));
  await assertSucceeds(updateDoc(doc(adm, 'pisos/p2'), { resp: ['editor@obra.pe'] }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'pisos/p2'), { name: 'x' }));
});
test('ciclo diario: el SC propone el cierre del día solo de las actividades de su partida', async () => {
  const sc = user('sc@obra.pe');
  await assertSucceeds(setDoc(doc(sc, `live/${DV2}_x4`), { date: DV2, actId: 'x4', sc: 'c-gabel', close: { status: 'no', cnc: 'Materiales' } }));
  await assertFails(setDoc(doc(sc, `live/${DV2}_xe`), { date: DV2, actId: 'xe', pisoId: 'p2', sc: 'c-gabel', close: { status: 'ok', done: true } }));
  await assertFails(updateDoc(doc(sc, `live/${DV}_x9`), { close: { status: 'ok' } }));
});

// ── Tareo (fase 0, docs/ia/tareo.md) ──
const PER = (dni, x) => ({ dni, ape: 'PEREZ', nom: 'ANA', pue: 'PEON', cat: 'PE', cua: 'ALBAÑILES', cap: '', act: true, ...x });
const PC = (cod, x) => ({ cod, grp: cod.split('.')[0], grpN: 'ESTRUCTURAS', nom: 'Partida ' + cod, und: 'm2', act: true, ...x });
test('tareo: el asistente y el administrador editan el máster; costos y el administrador las partidas; nadie las borra', async () => {
  for (const db of [user('tasis@obra.pe'), user(OWNER)]) {
    await assertSucceeds(getDoc(doc(db, 'tper/03684337')));
    await assertSucceeds(getDocs(collection(db, 'tper')));
    await assertSucceeds(setDoc(doc(db, 'tper/12345678'), PER('12345678')));
    await assertSucceeds(updateDoc(doc(db, 'tper/03684337'), { cap: 'u_tcap1', arch: { t: 1, by: 'x', n: 'x' } }));
    await assertSucceeds(setDoc(doc(db, 'tper/CE0012345AB'), PER('CE0012345AB'))); // carné de extranjería
    await assertFails(deleteDoc(doc(db, 'tper/03684337')));
  }
  for (const db of [user('tcos@obra.pe'), user(OWNER)]) {
    await assertSucceeds(setDoc(doc(db, 'tpc/20.01'), PC('20.01')));
    await assertSucceeds(updateDoc(doc(db, 'tpc/10.05'), { act: false }));
    await assertFails(deleteDoc(doc(db, 'tpc/10.05')));
  }
  // el asistente de tareo ya no edita partidas (25-10-2026)
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tpc/20.03'), PC('20.03')));
  await assertFails(updateDoc(doc(user('tasis@obra.pe'), 'tpc/10.05'), { nom: 'x' }));
});
test('tareo: forma mínima del máster (id = DNI) y de las partidas (cod y nom texto)', async () => {
  const t = user('tasis@obra.pe');
  await assertFails(setDoc(doc(t, 'tper/11111111'), PER('22222222'))); // id distinto del DNI
  await assertFails(setDoc(doc(t, 'tper/3684337'), PER('3684337'))); // 7 caracteres (sin el cero)
  await assertFails(setDoc(doc(t, 'tper/1234567890123'), PER('1234567890123'))); // más de 12
  await assertFails(setDoc(doc(t, 'tper/43241048 II'), PER('43241048 II'))); // basura
  await assertFails(setDoc(doc(t, 'tper/43241048'), PER(43241048))); // número, no texto
  await assertFails(setDoc(doc(t, 'tper/43241049'), { ape: 'X', nom: 'Y' })); // sin DNI
  await assertFails(updateDoc(doc(t, 'tper/03684337'), { dni: '03684338' })); // no cambia el DNI de la ficha
  const c = user('tcos@obra.pe');
  await assertFails(setDoc(doc(c, 'tpc/x1'), PC('10.06', { nom: null })));
  await assertFails(setDoc(doc(c, 'tpc/x2'), { ...PC('10.07'), cod: 10.07 }));
  await assertFails(setDoc(doc(c, 'tpc/x3'), { grp: '10', und: 'm2' }));
});
test('tareo: capataz, costos y jefe de producción leen; no editan (costos sí las partidas)', async () => {
  for (const db of [user('tcapm@obra.pe'), cap('tcap1'), user('tcos@obra.pe'), user('jefe@obra.pe')]) {
    await assertSucceeds(getDoc(doc(db, 'tper/03684337')));
    await assertSucceeds(getDocs(collection(db, 'tpc')));
    await assertSucceeds(getDoc(doc(db, 'tcfg/main')));
    await assertFails(setDoc(doc(db, 'tper/12345678'), PER('12345678')));
    await assertFails(setDoc(doc(db, 'tcfg/main'), { tolGar: 5 }));
    await assertFails(deleteDoc(doc(db, 'tper/03684337')));
  }
  for (const db of [user('tcapm@obra.pe'), cap('tcap1'), user('jefe@obra.pe')]) await assertFails(updateDoc(doc(db, 'tpc/10.05'), { nom: 'x' }));
});
test('tareo: solo costos y el administrador mantienen las partidas (bloquear incluido); los demás lectores no', async () => {
  const c = user('tcos@obra.pe');
  await assertSucceeds(updateDoc(doc(c, 'tpc/10.05'), { bloq: true, bloqBy: 'tcos@obra.pe', bloqAt: 1 }));
  await assertSucceeds(updateDoc(doc(c, 'tpc/10.05'), { nom: 'Encofrado de muros y placas', act: true }));
  await assertSucceeds(setDoc(doc(c, 'tpc/20.02'), PC('20.02')));
  await assertFails(deleteDoc(doc(c, 'tpc/10.05')));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'tpc/10.05'), { bloq: false, bloqBy: 'x@obra.pe', bloqAt: 4 }));
  for (const db of [user('tasis@obra.pe'), user('tcapm@obra.pe'), cap('tcap1'), user('jefe@obra.pe'), user('editor@obra.pe')]) {
    await assertFails(updateDoc(doc(db, 'tpc/10.05'), { bloq: false, bloqBy: 'x@obra.pe', bloqAt: 5 }));
    await assertFails(updateDoc(doc(db, 'tpc/10.05'), { nom: 'x' }));
  }
});
test('tareo: foto de la importación de personal (tperbk): asistente/admin la crean y la marcan deshecha; nadie la cambia ni la borra', async () => {
  const a = user('tasis@obra.pe');
  const BK = { t: 1, by: 'tasis@obra.pe', nuevos: ['12345678'], prev: { '03684337': { cua: 'ALBAÑILES', ts: 0 } } };
  await assertSucceeds(setDoc(doc(a, 'tperbk/b1'), BK));
  await assertSucceeds(getDoc(doc(a, 'tperbk/b1')));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'tperbk/b1'), { undo: { t: 2, by: OWNER } }));
  await assertFails(updateDoc(doc(a, 'tperbk/b1'), { prev: {} }));
  await assertFails(deleteDoc(doc(a, 'tperbk/b1')));
  await assertFails(setDoc(doc(a, 'tperbk/b2'), { t: 1 }));
  for (const db of [user('tcos@obra.pe'), user('jefe@obra.pe'), user('editor@obra.pe'), cap('tcap1')]) {
    await assertFails(getDoc(doc(db, 'tperbk/b1')));
    await assertFails(setDoc(doc(db, 'tperbk/b3'), BK));
  }
});
test('tareo: foto de la importación de partidas (tpcbk): costos/admin la crean y la marcan deshecha; nadie la cambia ni la borra', async () => {
  const c = user('tcos@obra.pe');
  const BK = { t: 1, by: 'tcos@obra.pe', nuevas: ['p20_01'], prev: { p10_05: { nom: 'Encofrado', ts: 0 } } };
  await assertSucceeds(setDoc(doc(c, 'tpcbk/b1'), BK));
  await assertSucceeds(getDoc(doc(c, 'tpcbk/b1')));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'tpcbk/b1'), { undo: { t: 2, by: OWNER } }));
  await assertFails(updateDoc(doc(c, 'tpcbk/b1'), { prev: {} })); // no se reescribe la foto
  await assertFails(deleteDoc(doc(c, 'tpcbk/b1')));
  await assertFails(setDoc(doc(c, 'tpcbk/b2'), { t: 1 })); // sin prev ni nuevas
  for (const db of [user('tasis@obra.pe'), user('jefe@obra.pe'), user('editor@obra.pe'), cap('tcap1')]) {
    await assertFails(getDoc(doc(db, 'tpcbk/b1')));
    await assertFails(setDoc(doc(db, 'tpcbk/b3'), BK));
  }
});
test('tareo: editor sin «Publica tareo», lector, SC, capataz de SC y campo no ven el tareo (salvo las partidas, los ingenieros)', async () => {
  for (const db of [user('editor@obra.pe'), user('lector@obra.pe'), user('sc@obra.pe'), cap('cap1'), user('campo@obra.pe'), user('veedor@obra.pe'), user('extrano@x.pe')]) {
    await assertFails(getDoc(doc(db, 'tper/03684337')));
    await assertFails(getDocs(collection(db, 'tper')));
    await assertFails(getDoc(doc(db, 'tcfg/main')));
    await assertFails(setDoc(doc(db, 'tper/12345678'), PER('12345678')));
    await assertFails(setDoc(doc(db, 'tpc/20.01'), PC('20.01')));
  }
  // las partidas de control (sin datos de personas) sí las leen los ingenieros: Productividad › Casa (IP)
  for (const db of [user('editor@obra.pe'), user('campo@obra.pe')]) await assertSucceeds(getDoc(doc(db, 'tpc/10.05')));
  for (const db of [user('lector@obra.pe'), user('sc@obra.pe'), cap('cap1'), user('veedor@obra.pe'), user('extrano@x.pe')]) await assertFails(getDoc(doc(db, 'tpc/10.05')));
});
test('tareo: la configuración la cambian el administrador y el asistente de tareo', async () => {
  await assertSucceeds(setDoc(doc(user(OWNER), 'tcfg/main'), { refIni: '12:30', limEnv: '18:00', tolGar: 10 }));
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), 'tcfg/main'), { tolGar: 5 }, { merge: true }));
  await assertFails(setDoc(doc(user('tcos@obra.pe'), 'tcfg/main'), { tolGar: 5 }));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), 'tcfg/main'), { tolGar: 5 }));
});
test('tareo: los roles de solo tareo no leen ni escriben nada de LPS', async () => {
  const lps = ['acts/x1', 'meta/main', 'pisos/p1', `daily/${DV}_p1`, 'restr/r-ot', `live/${DV}_x1`, 'lib/l-sol', 'pzon/x1', 'lhlog/1', 'dplan/2026-10-01_p1', 'fotos/f1', 'nprog/n1', 'pdz/z1', 'doneidx/p1', 'libm/main', 'lhprop/c-gabel', 'lhphist/h1', 'frz/60', 'wsnap/60_p1', 'mp/n1', 'cli/buf'];
  for (const db of [user('tasis@obra.pe'), user('tcos@obra.pe'), user('tcapm@obra.pe'), cap('tcap1')]) {
    for (const p of lps) await assertFails(getDoc(doc(db, p)));
    for (const c of ['acts', 'restr', 'daily', 'live']) await assertFails(getDocs(collection(db, c)));
    await assertFails(updateDoc(doc(db, 'acts/x1'), { name: 'x' }));
    await assertFails(setDoc(doc(db, `daily/${DV2}_p1`), { recs: {} }));
    await assertFails(updateDoc(doc(db, `live/${DV}_x1`), { st: 'run' }));
    await assertFails(setDoc(doc(db, 'restr/rt'), { actId: 'x1', status: 'pend' }));
    await assertFails(setDoc(doc(db, 'fotos/ft'), { data: 'x', by: 'tasis@obra.pe' }));
    await assertFails(setDoc(doc(db, 'nprog/nt'), { date: '2026-10-01', by: 'tasis@obra.pe' }));
    await assertFails(setDoc(doc(db, 'lib/lt'), { actId: 'x1', sc: 'c-gabel', st: 'sol', by: 'tasis@obra.pe' }));
    await assertFails(setDoc(doc(db, 'members/otro@obra.pe'), { role: 'admin' }));
  }
  for (const db of [user('tcos@obra.pe'), user('tcapm@obra.pe'), cap('tcap1')]) await assertFails(getDoc(doc(db, 'members/editor@obra.pe')));
  // cada uno lee su propio registro; la lista solo el asistente (y el administrador)
  await assertSucceeds(getDoc(doc(user('tcos@obra.pe'), 'members/tcos@obra.pe')));
  await assertSucceeds(getDoc(doc(cap('tcap1'), 'members/u_tcap1')));
  await assertSucceeds(getDocs(collection(user('tasis@obra.pe'), 'members')));
  await assertSucceeds(getDocs(collection(user(OWNER), 'members')));
  await assertFails(getDocs(collection(user('tcos@obra.pe'), 'members')));
  await assertFails(getDocs(collection(cap('tcap1'), 'members')));
  await assertFails(getDocs(collection(user('tcapm@obra.pe'), 'members')));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'members/u_tcap1'), { role: 'tcap', name: 'Pedro', x: 1 })); // lee, no cambia
});
test('tareo: el jefe de producción (editor con tpub) sigue siendo editor en LPS', async () => {
  const j = user('jefe@obra.pe');
  await assertSucceeds(getDoc(doc(j, 'acts/x1')));
  await assertSucceeds(updateDoc(doc(j, 'acts/x1'), { name: 'b' }));
  await assertSucceeds(getDocs(collection(j, 'members')));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'acts/x1'))); // los demás roles no cambian
  await assertSucceeds(getDoc(doc(user('sc@obra.pe'), `daily/${DV}_p1`)));
});

// ── Tareo F1: tareo del capataz (tcap) e invitaciones del tareo ──
const limaDay = off => new Date(Date.now() - 5 * 36e5 + off * 864e5).toISOString().slice(0, 10);
const tSeed = async (path, data) => env.withSecurityRulesDisabled(async c => setDoc(doc(c.firestore(), path), data));
test('tareo: el capataz del tareo crea, guarda y envía solo el suyo', async () => {
  const h = limaDay(0), p = cap('tcap1'), me = 'u_tcap1';
  await assertSucceeds(getDoc(doc(p, `tareo/${h}_${me}`))); // abre su día aunque aún no exista
  await assertFails(getDoc(doc(p, `tareo/${h}_u_otro`)));
  await assertSucceeds(setDoc(doc(p, `tareo/${h}_${me}`), { date: h, cap: me, capN: 'Pedro', st: 'bor', rows: {}, blq: [] }));
  await assertSucceeds(updateDoc(doc(p, `tareo/${h}_${me}`), { blq: [{ id: 'b1', pc: '10.05', ini: '07:30', fin: '12:00', dnis: [] }] }));
  await assertSucceeds(updateDoc(doc(p, `tareo/${h}_${me}`), { st: 'env', envAt: 1 }));
  await assertFails(updateDoc(doc(p, `tareo/${h}_${me}`), { st: 'bor' })); // ya enviado: no lo cambia
  await assertSucceeds(getDoc(doc(p, `tareo/${h}_${me}`)));
  // ajeno: ni crearlo a nombre de otro, ni con id que no corresponde, ni cambiar la fecha
  await assertFails(setDoc(doc(p, `tareo/${h}_u_otro`), { date: h, cap: 'u_otro', st: 'bor' }));
  await assertFails(setDoc(doc(p, `tareo/${h}_u_otro`), { date: h, cap: me, st: 'bor' }));
  await assertFails(setDoc(doc(p, `tareo/${limaDay(-1)}_${me}`), { date: h, cap: me, st: 'bor' }));
  // estados que no le tocan al crear
  await assertFails(setDoc(doc(p, `tareo/${limaDay(-1)}_${me}`), { date: limaDay(-1), cap: me, st: 'reab' }));
  await assertFails(setDoc(doc(p, `tareo/${limaDay(-1)}_${me}`), { date: limaDay(-1), cap: me, st: 'rev' }));
  await assertFails(setDoc(doc(p, `tareo/${limaDay(-1)}_${me}`), { date: limaDay(-1), cap: me, st: 'bor', reab: { t: 1 } }));
  // fechas: hasta 3 días atrás sí; más atrás o en el futuro no
  await assertSucceeds(setDoc(doc(p, `tareo/${limaDay(-3)}_${me}`), { date: limaDay(-3), cap: me, st: 'bor' }));
  await assertFails(setDoc(doc(p, `tareo/${limaDay(-6)}_${me}`), { date: limaDay(-6), cap: me, st: 'bor' }));
  await assertFails(setDoc(doc(p, `tareo/${limaDay(3)}_${me}`), { date: limaDay(3), cap: me, st: 'bor' }));
  // otro capataz del tareo (con correo) no lo ve ni lo cambia
  const o = user('tcapm@obra.pe');
  await assertFails(getDoc(doc(o, `tareo/${h}_${me}`)));
  await assertFails(updateDoc(doc(o, `tareo/${h}_${me}`), { st: 'bor' }));
  await assertSucceeds(setDoc(doc(o, `tareo/${h}_tcapm@obra.pe`), { date: h, cap: 'tcapm@obra.pe', st: 'bor' }));
});
test('tareo: consultas; el tcap solo filtra los suyos, tcos nada, la oficina todo', async () => {
  const h = limaDay(0);
  await tSeed(`tareo/${h}_u_tcap1`, { date: h, cap: 'u_tcap1', st: 'bor' });
  await tSeed(`tareo/${h}_tcapm@obra.pe`, { date: h, cap: 'tcapm@obra.pe', st: 'env' });
  await assertSucceeds(getDocs(query(collection(cap('tcap1'), 'tareo'), where('cap', '==', 'u_tcap1'))));
  await assertFails(getDocs(collection(cap('tcap1'), 'tareo')));
  for (const db of [user('tasis@obra.pe'), user(OWNER), user('jefe@obra.pe')]) await assertSucceeds(getDocs(collection(db, 'tareo')));
  await assertFails(getDocs(collection(user('tcos@obra.pe'), 'tareo')));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), `tareo/${h}_u_tcap1`)));
  for (const db of [user('editor@obra.pe'), user('campo@obra.pe'), user('lector@obra.pe'), cap('cap1')]) await assertFails(getDoc(doc(db, `tareo/${h}_u_tcap1`)));
});
test('tareo: el asistente reabre; el capataz corrige y reenvía; nadie borra; el jefe con tpub no crea tareos', async () => {
  const h = limaDay(-1), id = `tareo/${h}_u_tcap1`, p = cap('tcap1');
  await tSeed(id, { date: h, cap: 'u_tcap1', st: 'env', rows: {} });
  await assertFails(updateDoc(doc(p, id), { st: 'reab' })); // no se reabre solo
  await assertSucceeds(updateDoc(doc(user('tasis@obra.pe'), id), { st: 'reab', reab: { t: 1, by: 'tasis@obra.pe', mot: 'Falta foto' } }));
  await assertSucceeds(updateDoc(doc(p, id), { rows: { '03684337': { as: true } } })); // sigue 'reab'
  await assertFails(updateDoc(doc(p, id), { reab: null })); // no toca el motivo
  await assertFails(updateDoc(doc(p, id), { st: 'bor' }));
  await assertFails(updateDoc(doc(p, id), { pub: true }));
  await assertSucceeds(updateDoc(doc(p, id), { st: 'env' }));
  await assertSucceeds(updateDoc(doc(user(OWNER), id), { st: 'rev' }));
  await assertFails(updateDoc(doc(p, id), { st: 'env' }));
  for (const db of [p, user('tasis@obra.pe'), user(OWNER)]) await assertFails(deleteDoc(doc(db, id)));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), `tareo/${h}_x`), { date: h, cap: 'x', st: 'bor' }));
  await assertFails(setDoc(doc(user('tcos@obra.pe'), `tareo/${h}_x`), { date: h, cap: 'x', st: 'bor' }));
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), `tareo/${h}_x`), { date: h, cap: 'x', st: 'bor' }));
});
// ── Tareo F2: revisión del asistente (cotejo de firmas, garita, corrección, revisado) ──
test('tareo F2: el asistente revisa; el capataz no pasa a revisado, no edita un revisado ni reescribe el historial', async () => {
  const h = limaDay(-1), id = `tareo/${h}_u_tcap1`, p = cap('tcap1'), a = user('tasis@obra.pe');
  const H0 = [{ t: 1, by: 'u_tcap1', a: 'env' }];
  await tSeed(id, { date: h, cap: 'u_tcap1', st: 'env', rows: { '11111111': { as: true } }, hist: H0 });
  // el capataz no marca revisado ni toca un enviado (cotejo, garita, historial)
  await assertFails(updateDoc(doc(p, id), { st: 'rev' }));
  await assertFails(updateDoc(doc(p, id), { 'rows.11111111.fir': true }));
  // el asistente coteja firmas y garita, corrige y marca revisado
  await assertSucceeds(updateDoc(doc(a, id), { 'rows.11111111.fir': true, 'rows.11111111.gar': '17:05', hist: arrayUnion({ t: 2, by: 'tasis@obra.pe', a: 'fir' }) }));
  await assertSucceeds(updateDoc(doc(a, id), { blq: [], hist: arrayUnion({ t: 3, by: 'tasis@obra.pe', a: 'cor', mot: 'Hora mal', cam: 'x' }) }));
  await assertSucceeds(updateDoc(doc(a, id), { st: 'rev', revAt: 4, revBy: 'tasis@obra.pe', hist: arrayUnion({ t: 4, by: 'tasis@obra.pe', a: 'rev' }) }));
  // revisado: el capataz no lo cambia (ni lo vuelve a enviar)
  await assertFails(updateDoc(doc(p, id), { st: 'env' }));
  await assertFails(updateDoc(doc(p, id), { blq: [{ id: 'b1' }] }));
  await assertFails(updateDoc(doc(p, id), { st: 'rev', blq: [] }));
  // quitar revisado (rev → env) y reabrir desde revisado: el asistente sí
  await assertSucceeds(updateDoc(doc(a, id), { st: 'env', hist: arrayUnion({ t: 5, by: 'tasis@obra.pe', a: 'qrev', mot: 'm' }) }));
  await assertSucceeds(updateDoc(doc(user(OWNER), id), { st: 'rev' }));
  await assertSucceeds(updateDoc(doc(a, id), { st: 'reab', reab: { t: 6, by: 'tasis@obra.pe', mot: 'm' }, hist: arrayUnion({ t: 6, by: 'tasis@obra.pe', a: 'reab' }) }));
  await assertFails(deleteDoc(doc(a, id)));
  // reabierto: el capataz solo agrega al final del historial (no borra ni cambia lo de la oficina)
  let cur = null;
  await env.withSecurityRulesDisabled(async c => { cur = (await getDoc(doc(c.firestore(), id))).data().hist; });
  await assertFails(updateDoc(doc(p, id), { hist: [] }));
  await assertFails(updateDoc(doc(p, id), { hist: [...cur.slice(0, -1), { ...cur[cur.length - 1], mot: 'otro' }] }));
  await assertFails(updateDoc(doc(p, id), { hist: [...cur, { t: 7, a: 'env' }, { t: 8, a: 'rev' }] }));
  await assertFails(updateDoc(doc(p, id), { revBy: 'u_tcap1' }));
  await assertFails(updateDoc(doc(p, id), { st: 'rev' }));
  await assertSucceeds(updateDoc(doc(p, id), { st: 'env', hist: [...cur, { t: 7, by: 'u_tcap1', a: 'env' }] }));
});
// ── Auditoría F2 (hallazgos 10 y 12): el cotejo (cot, cotFot) es del asistente; el capataz no se lo atribuye ──
test('tareo F2 auditoría: el capataz no crea ni cambia cot/cotFot ni agrega entradas de la oficina al historial', async () => {
  const h = limaDay(0), me = 'u_tcap1', id = `tareo/${h}_${me}`, p = cap('tcap1'), a = user('tasis@obra.pe');
  // al crear
  await assertFails(setDoc(doc(p, id), { date: h, cap: me, st: 'bor', rows: {}, cot: { '11111111': { fir: true } } }));
  await assertFails(setDoc(doc(p, id), { date: h, cap: me, st: 'bor', rows: {}, cotFot: ['f1'] }));
  await assertSucceeds(setDoc(doc(p, id), { date: h, cap: me, st: 'bor', rows: { '11111111': { as: true } }, foto: ['f1'], hist: [] }));
  // en borrador: no escribe el cotejo ni se pone entradas de la oficina en el historial
  await assertFails(updateDoc(doc(p, id), { 'cot.11111111.fir': true }));
  await assertFails(updateDoc(doc(p, id), { cotFot: ['f1'] }));
  await assertFails(updateDoc(doc(p, id), { hist: [{ t: 1, by: 'tasis@obra.pe', a: 'fir' }] }));
  await assertFails(updateDoc(doc(p, id), { hist: [{ t: 1, by: 'tasis@obra.pe', a: 'rev' }] }));
  await assertSucceeds(updateDoc(doc(p, id), { st: 'env', hist: [{ t: 1, by: me, a: 'env' }] }));
  // el asistente coteja por rutas (solo lo que cambió) y luego reabre conservando la garita
  await assertSucceeds(updateDoc(doc(a, id), { 'cot.11111111.fir': true, 'cot.11111111.gar': '17:05', 'cot.11111111.by': 'tasis@obra.pe', 'cot.11111111.t': 2, cotFot: ['f1'] }));
  await assertSucceeds(updateDoc(doc(a, id), { st: 'reab', reab: { t: 3, by: 'tasis@obra.pe', mot: 'm' }, cot: { '11111111': { gar: '17:05' } }, cotFot: deleteField(), hist: arrayUnion({ t: 3, by: 'tasis@obra.pe', a: 'reab' }) }));
  // reabierto: su guardado completo copia cot igual (sí); cambiarlo o quitarlo (no)
  let cur = null;
  await env.withSecurityRulesDisabled(async c => { cur = (await getDoc(doc(c.firestore(), id))).data(); });
  await assertSucceeds(setDoc(doc(p, id), { ...cur, blq: [{ id: 'b1', pc: 'p10_05', ini: '07:30', fin: '12:00', dnis: ['11111111'] }] }));
  await assertFails(setDoc(doc(p, id), { ...cur, cot: { '11111111': { gar: '17:05', fir: true } } }));
  const { cot, ...sinCot } = cur;
  await assertFails(setDoc(doc(p, id), sinCot));
  await assertFails(updateDoc(doc(p, id), { cotFot: ['f1'] }));
  await assertSucceeds(updateDoc(doc(p, id), { st: 'env', hist: [...cur.hist, { t: 4, by: me, a: 'env' }] }));
});
// ── Segunda auditoría (A4): al CREAR, el capataz no trae nada de la oficina (historial ajeno, cotejo, revisado, reapertura) ──
test('tareo segunda auditoría A4: crear manipulado (borrador o enviado) falla; su «Enviado» propio sí', async () => {
  const h = limaDay(0), me = 'u_tcap1', id = `tareo/${h}_${me}`, p = cap('tcap1');
  const base = { date: h, cap: me, rows: { '11111111': { as: true } }, foto: ['f1'] };
  for (const st of ['bor', 'env']) {
    // historial con acciones de la oficina (aunque diga «by» de la oficina o el suyo)
    await assertFails(setDoc(doc(p, id), { ...base, st, hist: [{ a: 'fir', by: 'tasis@obra.pe', t: 1 }] }));
    await assertFails(setDoc(doc(p, id), { ...base, st, hist: [{ a: 'rev', by: me, t: 1 }] }));
    await assertFails(setDoc(doc(p, id), { ...base, st, hist: [{ a: 'cor', by: me, t: 1 }] }));
    // un «Enviado» a nombre de otro, o más de una entrada
    await assertFails(setDoc(doc(p, id), { ...base, st, hist: [{ a: 'env', by: 'tasis@obra.pe', t: 1 }] }));
    await assertFails(setDoc(doc(p, id), { ...base, st, hist: [{ a: 'env', by: me, t: 1 }, { a: 'env', by: me, t: 2 }] }));
    await assertFails(setDoc(doc(p, id), { ...base, st, hist: 'x' }));
    // campos de la oficina
    for (const k of ['cot', 'cotFot', 'revAt', 'revBy', 'reab', 'pub']) await assertFails(setDoc(doc(p, id), { ...base, st, hist: [], [k]: k === 'cotFot' ? ['f1'] : k === 'cot' ? { '11111111': { fir: true } } : 1 }));
  }
  // lo normal: borrador sin historial, o enviado directo (sin señal) con su propio «Enviado» y envN
  await assertSucceeds(setDoc(doc(p, id), { ...base, st: 'bor', hist: [] }));
  const id2 = `tareo/${limaDay(-1)}_${me}`;
  await assertSucceeds(setDoc(doc(p, id2), { ...base, date: limaDay(-1), st: 'env', envN: 1, envAt: 1, hist: [{ a: 'env', by: me, t: 1 }] }));
  // al actualizar, su entrada nueva del historial debe ser suya
  await tSeed(`tareo/${limaDay(-2)}_${me}`, { ...base, date: limaDay(-2), st: 'reab', hist: [{ a: 'reab', by: 'tasis@obra.pe', t: 1 }] });
  await assertFails(updateDoc(doc(p, `tareo/${limaDay(-2)}_${me}`), { st: 'env', hist: [{ a: 'reab', by: 'tasis@obra.pe', t: 1 }, { a: 'env', by: 'tasis@obra.pe', t: 2 }] }));
  await assertSucceeds(updateDoc(doc(p, `tareo/${limaDay(-2)}_${me}`), { st: 'env', envN: 2, hist: [{ a: 'reab', by: 'tasis@obra.pe', t: 1 }, { a: 'env', by: me, t: 2 }] }));
});
test('tfot: restaurar un respaldo (misma foto, mismo id) lo puede hacer la oficina; cambiarla no', async () => {
  const h = limaDay(0), id = `tfot/${h}_u_tcap1_9`, D = { date: h, cap: 'u_tcap1', n: 1, d: 'data:image/jpeg;base64,xx', by: 'u_tcap1', ts: 1 };
  await tSeed(id, D);
  await assertSucceeds(setDoc(doc(user(OWNER), id), D));
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), id), D));
  await assertFails(setDoc(doc(user(OWNER), id), { ...D, d: 'otra' }));
  await assertFails(setDoc(doc(cap('tcap1'), id), D));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), id), D));
});
test('tareo F2 (auditoría, hallazgo 9): un reabierto de cualquier fecha lo corrige y reenvía su capataz; la ventana corta sigue para crear y para borradores', async () => {
  const v = limaDay(-8), id = `tareo/${v}_u_tcap1`, p = cap('tcap1'), me = 'u_tcap1';
  await tSeed(id, { date: v, cap: me, st: 'reab', rows: {}, hist: [{ t: 1, by: 'tasis@obra.pe', a: 'reab' }], reab: { t: 1, by: 'tasis@obra.pe', mot: 'Foto' } });
  // lo lista con su consulta (cap + st) y lo corrige
  await assertSucceeds(getDocs(query(collection(p, 'tareo'), where('cap', '==', me), where('st', '==', 'reab'))));
  await assertFails(getDocs(query(collection(p, 'tareo'), where('st', '==', 'reab'))));
  await assertSucceeds(updateDoc(doc(p, id), { rows: { '11111111': { as: true } } }));
  await assertFails(updateDoc(doc(p, id), { date: limaDay(0) }));
  await assertFails(updateDoc(doc(p, id), { st: 'bor' }));
  // foto nueva para ese reabierto
  await assertSucceeds(setDoc(doc(p, `tfot/${v}_${me}_1`), { date: v, cap: me, n: 1, d: 'x' }));
  // otro capataz no
  await assertFails(updateDoc(doc(user('tcapm@obra.pe'), id), { rows: {} }));
  await assertFails(setDoc(doc(user('tcapm@obra.pe'), `tfot/${v}_tcapm@obra.pe_1`), { date: v, cap: 'tcapm@obra.pe', n: 1, d: 'x' }));
  // reenvía; ya enviado (fuera de la ventana) no lo cambia ni sube fotos
  await assertSucceeds(updateDoc(doc(p, id), { st: 'env', hist: [{ t: 1, by: 'tasis@obra.pe', a: 'reab' }, { t: 2, by: me, a: 'env' }] }));
  await assertFails(updateDoc(doc(p, id), { rows: {} }));
  await assertFails(setDoc(doc(p, `tfot/${v}_${me}_2`), { date: v, cap: me, n: 2, d: 'x' }));
  // borrador viejo: ni lo crea ni lo actualiza
  const b = limaDay(-7);
  await assertFails(setDoc(doc(p, `tareo/${b}_${me}`), { date: b, cap: me, st: 'bor' }));
  await tSeed(`tareo/${b}_${me}`, { date: b, cap: me, st: 'bor' });
  await assertFails(updateDoc(doc(p, `tareo/${b}_${me}`), { rows: {} }));
  await assertFails(setDoc(doc(p, `tfot/${b}_${me}_1`), { date: b, cap: me, n: 1, d: 'x' }));
});
test('tfot: el capataz sube las fotos de su tareo; nadie las cambia ni borra', async () => {
  const h = limaDay(0), p = cap('tcap1'), me = 'u_tcap1', id = `tfot/${h}_${me}_1`;
  await assertSucceeds(setDoc(doc(p, id), { date: h, cap: me, n: 1, d: 'data:image/jpeg;base64,xx', by: me, ts: 1 }));
  await assertSucceeds(getDoc(doc(p, id)));
  await assertFails(updateDoc(doc(p, id), { d: 'y' }));
  await assertFails(deleteDoc(doc(p, id)));
  await assertFails(setDoc(doc(p, `tfot/${h}_u_otro_1`), { date: h, cap: me, n: 1, d: 'x' }));
  await assertFails(setDoc(doc(p, `tfot/${h}_${me}_2`), { date: h, cap: 'u_otro', n: 1, d: 'x' }));
  await assertFails(setDoc(doc(p, `tfot/${h}_${me}_3`), { date: h, cap: me, n: 1, d: 'x'.repeat(1000001) }));
  await assertFails(setDoc(doc(p, `tfot/${h}_${me}_4`), { date: h, cap: me, n: 1 }));
  await assertFails(getDoc(doc(user('tcapm@obra.pe'), id)));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), id)));
  await assertFails(getDoc(doc(user('editor@obra.pe'), id)));
  for (const db of [user('tasis@obra.pe'), user(OWNER), user('jefe@obra.pe')]) await assertSucceeds(getDoc(doc(db, id)));
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), `tfot/${h}_x_1`), { date: h, cap: 'x', n: 1, d: 'x' }));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), `tfot/${h}_x_2`), { date: h, cap: 'x', n: 1, d: 'x' }));
  await assertFails(updateDoc(doc(user(OWNER), id), { d: 'z' }));
});
test('invitación del tareo: registra tcap sin partida; no se cruza con la de capataz de SC', async () => {
  await assertSucceeds(setDoc(doc(user(OWNER), 'inv/tc1'), { active: true, exp: Date.now() + 864e5, role: 'tcap', by: OWNER }));
  await tSeed('inv/tcold', { active: true, exp: Date.now() - 1000, role: 'tcap' });
  await assertSucceeds(setDoc(doc(cap('nt1'), 'members/u_nt1'), { role: 'tcap', name: 'Luis', inv: 'tc1', added: 1 }));
  await assertSucceeds(getDoc(doc(cap('nt1'), 'members/u_nt1')));
  await assertFails(setDoc(doc(cap('nt2'), 'members/u_nt2'), { role: 'tcap', name: 'Luis', inv: 'tcold', added: 1 }));
  await assertFails(setDoc(doc(cap('nt3'), 'members/u_nt3'), { role: 'tcap', name: 'Luis', inv: 'tc1', added: 1, scs: ['c-gabel'] }));
  await assertFails(setDoc(doc(cap('nt4'), 'members/u_nt4'), { role: 'tasis', name: 'Luis', inv: 'tc1', added: 1 }));
  // la invitación del tareo no sirve para entrar como capataz de un SC (aunque traiga scs) ni al revés
  await tSeed('inv/tc2', { active: true, exp: Date.now() + 864e5, role: 'tcap', scs: ['c-gabel'] });
  await assertFails(setDoc(doc(cap('nt5'), 'members/u_nt5'), { role: 'capataz', name: 'Ana', scs: ['c-gabel'], sc: 'c-gabel', inv: 'tc2', added: 1 }));
  await assertFails(setDoc(doc(cap('nt6'), 'members/u_nt6'), { role: 'tcap', name: 'Ana', inv: 'abc', added: 1 }));
  await tSeed('inv/cx', { active: true, exp: Date.now() + 864e5, role: 'capataz', scs: ['c-gabel'] });
  await assertSucceeds(setDoc(doc(cap('nt7'), 'members/u_nt7'), { role: 'capataz', name: 'Ana', scs: ['c-gabel'], sc: 'c-gabel', inv: 'cx', added: 1 }));
  // el tcap recién registrado puede cambiar solo su nombre
  await assertSucceeds(updateDoc(doc(cap('nt1'), 'members/u_nt1'), { name: 'Luis P.' }));
  await assertFails(updateDoc(doc(cap('nt1'), 'members/u_nt1'), { role: 'tasis' }));
});

// ── Cuentas de capataz del tareo (DNI + contraseña, docs/ia/tareo.md) ──
test('cuentas de capataz: solo la función crea <dni>@tareo.lps911.pe; la cuenta entra como tcap; desactivada (off) ya no entra al tareo', async () => {
  const M = '12345678@tareo.lps911.pe';
  // ni el administrador crea a mano un usuario con el dominio sintético (lo hace la función con el Admin SDK)
  await assertFails(setDoc(doc(user(OWNER), `members/${M}`), { role: 'tcap', name: 'Juan' }));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), `members/${M}`), { role: 'tcap', name: 'Juan' }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'members/nuevo@obra.pe'), { role: 'lector', name: 'Nuevo' }));
  // creada por la función: entra con su correo confirmado y es tcap (escribe su tareo, no lee LPS)
  await tSeed(`members/${M}`, { role: 'tcap', name: 'Juan Quispe', dni: '12345678', added: 1, by: OWNER });
  const c = user(M);
  const h = limaDay(0);
  await assertSucceeds(getDoc(doc(c, `members/${M}`)));
  await assertSucceeds(setDoc(doc(c, `tareo/${h}_${M}`), { date: h, cap: M, st: 'bor' }));
  await assertFails(getDoc(doc(c, 'acts/x1')));
  // el administrador puede cambiarla o quitarla desde Equipo
  await assertSucceeds(updateDoc(doc(user(OWNER), `members/${M}`), { name: 'Juan Q.' }));
  // desactivada: lee su propio registro (para el aviso) pero ya no lee ni escribe el tareo
  await tSeed(`members/${M}`, { role: 'tcap', name: 'Juan Quispe', dni: '12345678', off: true });
  await assertSucceeds(getDoc(doc(c, `members/${M}`)));
  await assertFails(getDoc(doc(c, `tareo/${h}_${M}`)));
  await assertFails(setDoc(doc(c, `tareo/${h}_${M}`), { date: h, cap: M, st: 'bor' }));
  // el enlace anónimo pasado a la cuenta (off + movTo) tampoco
  await tSeed('members/u_tcap1', { role: 'tcap', name: 'Pedro', off: true, movTo: M });
  await assertFails(getDoc(doc(cap('tcap1'), `tareo/${h}_u_tcap1`)));
  await assertSucceeds(getDoc(doc(cap('tcap1'), 'members/u_tcap1')));
});

// ── Tareo F3: publicación (tpub, tpubidx) solo la escribe la función publicarTareo; nadie deja un tareo «pub» desde la app ──
test('tareo F3: tpub y tpubidx los lee el módulo Tareo (también costos) y nadie los escribe desde la app', async () => {
  const f = limaDay(-1);
  await tSeed(`tpub/${f}_v1`, { fecha: f, v: 1, rows: [], tot: { hh: 0 } });
  await tSeed(`tpubidx/${f}`, { fecha: f, v: 1, vers: [{ v: 1, at: 1, by: OWNER, motivo: '' }], abierto: null });
  for (const db of [user('tcos@obra.pe'), user('tasis@obra.pe'), user('jefe@obra.pe'), user(OWNER), user('tcapm@obra.pe')]) {
    await assertSucceeds(getDoc(doc(db, `tpubidx/${f}`)));
    await assertSucceeds(getDocs(collection(db, 'tpubidx')));
  }
  for (const db of [user('tcos@obra.pe'), user('tasis@obra.pe'), user('jefe@obra.pe'), user(OWNER)]) await assertSucceeds(getDoc(doc(db, `tpub/${f}_v1`)));
  // auditoría 21-10-2026: el capataz del tareo no lee las publicaciones (filas de todas las cuadrillas)
  await assertFails(getDoc(doc(user('tcapm@obra.pe'), `tpub/${f}_v1`)));
  for (const db of [user('editor@obra.pe'), user('lector@obra.pe'), user('campo@obra.pe'), cap('cap1'), user('extrano@x.pe')]) {
    await assertFails(getDoc(doc(db, `tpub/${f}_v1`)));
    await assertFails(getDoc(doc(db, `tpubidx/${f}`)));
  }
  for (const db of [user(OWNER), user('jefe@obra.pe'), user('tasis@obra.pe'), user('tcos@obra.pe')]) {
    await assertFails(setDoc(doc(db, `tpub/${f}_v2`), { fecha: f, v: 2 }));
    await assertFails(updateDoc(doc(db, `tpub/${f}_v1`), { v: 5 }));
    await assertFails(deleteDoc(doc(db, `tpub/${f}_v1`)));
    await assertFails(setDoc(doc(db, `tpubidx/${f}`), { fecha: f, v: 2 }));
    await assertFails(updateDoc(doc(db, `tpubidx/${f}`), { abierto: { t: 1 } }));
  }
  // un editor con tpub desactivado (off) ya no lee
  await tSeed('members/jefe@obra.pe', { role: 'editor', name: 'Jefe', tpub: true, off: true });
  await assertFails(getDoc(doc(user('jefe@obra.pe'), `tpub/${f}_v1`)));
});
test('tareo publicación (20-10-2026): tpexc lo escriben admin, asistente y jefe con tpub; tpauto solo la función', async () => {
  const f = limaDay(0);
  for (const [em, ok] of [[OWNER, true], ['jefe@obra.pe', true], ['tasis@obra.pe', true], ['tcos@obra.pe', false], ['editor@obra.pe', false], ['tcapm@obra.pe', false]]) {
    const db = user(em); const w = setDoc(doc(db, `tpexc/${f}`), { exc: { '11111111': 'Vacaciones' }, by: em, ts: 1 }, { merge: true });
    await (ok ? assertSucceeds(w) : assertFails(w));
  }
  // por otro (by distinto), campos de más o fecha mal: no
  await assertFails(setDoc(doc(user('jefe@obra.pe'), `tpexc/${f}`), { exc: {}, by: OWNER, ts: 1 }));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), `tpexc/${f}`), { exc: {}, by: 'jefe@obra.pe', ts: 1, v: 9 }));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), 'tpexc/hoy'), { exc: {}, by: 'jefe@obra.pe', ts: 1 }));
  await assertFails(deleteDoc(doc(user(OWNER), `tpexc/${f}`)));
  // lectura: la oficina sí, el capataz y costos no
  await assertSucceeds(getDoc(doc(user('tasis@obra.pe'), `tpexc/${f}`)));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), `tpexc/${f}`)));
  await assertFails(getDoc(doc(user('tcapm@obra.pe'), `tpexc/${f}`)));
  await tSeed(`tpauto/${f}`, { t: 1, ok: false, n: 2, msgs: [] });
  await assertSucceeds(getDoc(doc(user('jefe@obra.pe'), `tpauto/${f}`)));
  await assertFails(setDoc(doc(user(OWNER), `tpauto/${f}`), { t: 2, ok: true }));
});
test('tareo F3: la oficina no publica (st pub / pubV) ni cambia un tareo publicado; el capataz tampoco', async () => {
  const h = limaDay(-1), id = `tareo/${h}_u_tcap1`, p = cap('tcap1'), a = user('tasis@obra.pe'), o = user(OWNER);
  await tSeed(id, { date: h, cap: 'u_tcap1', st: 'rev', rows: { '11111111': { as: true } }, hist: [] });
  // revisado → publicado: solo la función
  for (const db of [a, o]) {
    await assertFails(updateDoc(doc(db, id), { st: 'pub' }));
    await assertFails(updateDoc(doc(db, id), { st: 'pub', pubV: 1 }));
    await assertFails(updateDoc(doc(db, id), { pubV: 1 }));
    await assertFails(setDoc(doc(db, `tareo/${h}_x`), { date: h, cap: 'x', st: 'pub' }));
    await assertFails(setDoc(doc(db, `tareo/${h}_y`), { date: h, cap: 'y', st: 'rev', pubV: 1 }));
  }
  await assertSucceeds(updateDoc(doc(a, id), { st: 'env' })); // lo demás sigue igual
  // publicado (lo dejó la función): la oficina no lo toca, ni para reabrir ni para devolverlo a revisado
  await tSeed(id, { date: h, cap: 'u_tcap1', st: 'pub', pubV: 1, rows: { '11111111': { as: true } }, hist: [{ t: 1, by: OWNER, a: 'pub', v: 1 }] });
  for (const db of [a, o]) {
    await assertFails(updateDoc(doc(db, id), { st: 'rev' }));
    await assertFails(updateDoc(doc(db, id), { st: 'reab', reab: { t: 1, by: 'x', mot: 'm' } }));
    await assertFails(updateDoc(doc(db, id), { 'rows.11111111.as': false }));
    await assertFails(updateDoc(doc(db, id), { hist: arrayUnion({ t: 2, by: 'x', a: 'cor' }) }));
    await assertFails(deleteDoc(doc(db, id)));
  }
  // restaurar el mismo dato (respaldo sobre la misma obra) sí
  let cur = null;
  await env.withSecurityRulesDisabled(async c => { cur = (await getDoc(doc(c.firestore(), id))).data(); });
  await assertSucceeds(setDoc(doc(o, id), cur));
  await assertFails(updateDoc(doc(p, id), { st: 'env' }));
  // rectificado por la función (pub → rev, conserva pubV): la oficina vuelve a corregir, sin tocar pubV
  await tSeed(id, { date: h, cap: 'u_tcap1', st: 'rev', pubV: 1, rows: { '11111111': { as: true } }, hist: [] });
  await assertSucceeds(updateDoc(doc(a, id), { st: 'env', 'rows.11111111.as': false }));
  await assertFails(updateDoc(doc(a, id), { pubV: 2 }));
  await assertSucceeds(updateDoc(doc(a, id), { st: 'reab', reab: { t: 3, by: 'tasis@obra.pe', mot: 'm' } }));
  // el capataz corrige su reabierto sin tocar pubV ni ponerse 'pub' ni entradas «rect» en el historial
  await assertFails(updateDoc(doc(p, id), { pubV: 3 }));
  await assertFails(updateDoc(doc(p, id), { st: 'pub' }));
  await assertFails(updateDoc(doc(p, id), { hist: [{ t: 4, by: 'u_tcap1', a: 'rect' }] }));
  await assertSucceeds(updateDoc(doc(p, id), { st: 'env', hist: [{ t: 4, by: 'u_tcap1', a: 'env' }] }));
  // al crear, el capataz no trae pubV
  const h0 = limaDay(0);
  await assertFails(setDoc(doc(p, `tareo/${h0}_u_tcap1`), { date: h0, cap: 'u_tcap1', st: 'bor', pubV: 1 }));
  await assertSucceeds(setDoc(doc(p, `tareo/${h0}_u_tcap1`), { date: h0, cap: 'u_tcap1', st: 'bor' }));
});
// ── Jefe con edición completa (06-10-2026, tarde): el jefe con tpub edita los tareos como la oficina; no publica, no crea ──
test('tareo jefe: el editor con tpub coteja, corrige, marca y quita revisado, reabre y marca «prod»; no publica ni toca un publicado', async () => {
  const h = limaDay(-1), id = `tareo/${h}_u_tcap1`, j = user('jefe@obra.pe'), p = cap('tcap1'), J = 'jefe@obra.pe';
  const R0 = { '11111111': { as: true, h: { p10_05: 8.5 } } }, R1 = { '11111111': { as: true, h: { p10_05: 4.5, p10_10: 4 } }, '22222222': { as: true, h: { p10_05: 8.5 }, ajeno: true, capOrig: '' } };
  const H0 = [{ t: 1, by: 'u_tcap1', a: 'env' }];
  const seed = (st, x) => tSeed(id, { date: h, cap: 'u_tcap1', st, modo: 'hrs', pcs: ['p10_05'], rows: R0, foto: ['f1'], hist: H0, ...x });
  await seed('env');
  // cotejo de firmas y garita, corrección (agrega un obrero y mueve horas), revisado, quitar revisado, reabrir
  await assertSucceeds(updateDoc(doc(j, id), { cot: { '11111111': { fir: true, by: J, t: 2 } }, cotFot: ['f1'], hist: arrayUnion({ t: 2, by: J, a: 'fir' }) }));
  await assertSucceeds(updateDoc(doc(j, id), { rows: R1, pcs: ['p10_05', 'p10_10'], prod: { t: 3, by: J }, hist: arrayUnion({ t: 3, by: J, a: 'cor', mot: 'm' }) }));
  await assertSucceeds(updateDoc(doc(j, id), { st: 'rev', revAt: 4, revBy: J, hist: arrayUnion({ t: 4, by: J, a: 'rev' }) }));
  await assertSucceeds(updateDoc(doc(j, id), { rows: R0, prod: { t: 5, by: J }, hist: arrayUnion({ t: 5, by: J, a: 'prod', tot: true }) })); // producción: el estado no cambia
  await assertSucceeds(updateDoc(doc(j, id), { st: 'env', revAt: deleteField(), revBy: deleteField(), hist: arrayUnion({ t: 6, by: J, a: 'qrev', mot: 'm' }) }));
  await assertSucceeds(updateDoc(doc(j, id), { st: 'reab', reab: { t: 7, by: J, mot: 'm' }, prod: deleteField(), cot: deleteField(), cotFot: deleteField(), hist: arrayUnion({ t: 7, by: J, a: 'reab' }) }));
  // no publica: ni 'pub' ni pubV; un publicado no lo toca (para corregirlo: «Rectificar» en Publicación)
  await seed('rev');
  await assertFails(updateDoc(doc(j, id), { st: 'pub' }));
  await assertFails(updateDoc(doc(j, id), { st: 'pub', pubV: 1 }));
  await assertFails(updateDoc(doc(j, id), { pubV: 1 }));
  await seed('pub', { pubV: 1 });
  await assertFails(updateDoc(doc(j, id), { st: 'rev' }));
  await assertFails(updateDoc(doc(j, id), { rows: R1 }));
  // no crea tareos ni borra; no edita el máster, las partidas ni las fotos
  await assertFails(setDoc(doc(j, `tareo/${h}_u_otro`), { date: h, cap: 'u_otro', st: 'env' }));
  await assertFails(deleteDoc(doc(j, id)));
  await assertFails(setDoc(doc(j, 'tper/12345678'), PER('12345678')));
  await assertFails(updateDoc(doc(j, 'tpc/10.05'), { nom: 'x' }));
  // un editor sin tpub, o con tpub desactivado, no edita
  await seed('env');
  await assertFails(updateDoc(doc(user('editor@obra.pe'), id), { rows: R1 }));
  await tSeed('members/jefe@obra.pe', { role: 'editor', name: 'Jefe', tpub: true, off: true });
  await assertFails(updateDoc(doc(j, id), { rows: R1 }));
  await tSeed('members/jefe@obra.pe', { role: 'editor', name: 'Jefe de producción', tpub: true });
  // el capataz sigue sin poder ponerse «prod» ni entradas de producción (en su reabierto)
  await seed('reab');
  await assertFails(updateDoc(doc(p, id), { prod: { t: 8, by: 'u_tcap1' } }));
  await assertFails(updateDoc(doc(p, id), { hist: [...H0, { t: 8, by: 'u_tcap1', a: 'prod' }] }));
  await assertSucceeds(updateDoc(doc(p, id), { hist: [...H0, { t: 8, by: 'u_tcap1', a: 'env' }], st: 'env' }));
});

test('matriz de ambientes: la lee LPS; editan admin, editores (y el campo solo estados) con su correo; no se borra; la foto semanal no cambia', async () => {
  const ed = user('editor@obra.pe'), ow = user(OWNER), sc = user('sc@obra.pe'), lec = user('lector@obra.pe');
  await assertSucceeds(setDoc(doc(ow, 'mcat/k001'), { name: 'Espejos', sc: 'c-gabel', cl: 't', al: ['espejos'], ord: 10 }));
  await assertSucceeds(setDoc(doc(ed, 'mtipo/tp01'), { name: 'SS.HH.', acts: ['k001'], order: 10 }));
  await assertFails(setDoc(doc(sc, 'mcat/k002'), { name: 'Otra', sc: 'c-gabel', cl: 't' }));
  await assertSucceeds(getDoc(doc(lec, 'mcat/k001')));
  await assertSucceeds(getDoc(doc(sc, 'mtipo/tp01')));
  await assertFails(deleteDoc(doc(ow, 'mcat/k001')));
  await assertFails(deleteDoc(doc(ow, 'mtipo/tp01')));
  // estado por ambiente: con el correo de quien escribe
  await assertSucceeds(setDoc(doc(ed, 'mamb/a1'), { tipo: 'tp01', c: { k001: 't' }, by: 'editor@obra.pe', t: 1 }, { merge: true }));
  await assertFails(setDoc(doc(ed, 'mamb/a1'), { c: { k001: 'p' }, by: 'otro@obra.pe', t: 2 }, { merge: true }));
  // ingeniero de campo (nov 2026): cambia estados a su nombre, pero no el tipo ni la revisión
  const ca = user('campo@obra.pe');
  await assertSucceeds(setDoc(doc(ca, 'mamb/a1'), { c: { k001: 'p' }, m: { k001: { by: 'campo@obra.pe', t: 2 } }, by: 'campo@obra.pe', n: 'Campo', t: 2 }, { merge: true }));
  await assertSucceeds(setDoc(doc(ca, 'mamb/a9'), { c: { k001: 'p' }, by: 'campo@obra.pe', n: 'Campo', t: 2 }));
  await assertFails(setDoc(doc(ca, 'mamb/a1'), { c: { k001: 't' }, by: 'editor@obra.pe', t: 3 }, { merge: true }));
  await assertFails(setDoc(doc(ca, 'mamb/a1'), { tipo: 'otro', by: 'campo@obra.pe', t: 3 }, { merge: true }));
  await assertFails(setDoc(doc(ca, 'mamb/a1'), { rv: { d: '2026-10-08' }, by: 'campo@obra.pe', t: 3 }, { merge: true }));
  await assertFails(setDoc(doc(ca, 'mamb/a8'), { tipo: 'tp01', c: {}, by: 'campo@obra.pe', t: 3 }));
  await assertFails(setDoc(doc(user('veedor@obra.pe'), 'mamb/a1'), { c: { k001: 'p' }, by: 'veedor@obra.pe', t: 2 }, { merge: true }));
  await assertFails(setDoc(doc(sc, 'mamb/a2'), { c: { k001: 'p' }, by: 'sc@obra.pe', t: 2 }));
  await assertSucceeds(getDoc(doc(lec, 'mamb/a1')));
  await assertFails(deleteDoc(doc(ow, 'mamb/a1')));
  // foto semanal
  await assertSucceeds(setDoc(doc(ed, 'mver/f1'), { t: 1, d: '2026-10-08', by: 'editor@obra.pe', a: { a1: 'k001:t' } }));
  await assertFails(setDoc(doc(ed, 'mver/f2'), { t: 1, by: 'otro@obra.pe', a: {} }));
  await assertFails(updateDoc(doc(ed, 'mver/f1'), { a: {} }));
  await assertFails(deleteDoc(doc(ow, 'mver/f1')));
  await assertSucceeds(getDoc(doc(sc, 'mver/f1')));
});

test('propuestas al catálogo (mcatp): el SC propone de su partida; decide quien edita; no se borran', async () => {
  const sc = user('sc@obra.pe'), ed = user('editor@obra.pe');
  await assertSucceeds(setDoc(doc(sc, 'mcatp/p1'), { name: 'Espejos', sc: 'c-gabel', st: 'pend', by: 'sc@obra.pe', t: 1 }));
  await assertFails(setDoc(doc(sc, 'mcatp/p2'), { name: 'Otra', sc: 'c-otro', st: 'pend', by: 'sc@obra.pe', t: 1 }));
  await assertFails(setDoc(doc(sc, 'mcatp/p3'), { name: 'Otra', sc: 'c-gabel', st: 'ok', by: 'sc@obra.pe', t: 1 }));
  await assertFails(setDoc(doc(sc, 'mcatp/p4'), { name: 'Otra', sc: 'c-gabel', st: 'pend', by: 'otro@obra.pe', t: 1 }));
  await assertFails(updateDoc(doc(sc, 'mcatp/p1'), { st: 'ok' }));
  await assertSucceeds(updateDoc(doc(ed, 'mcatp/p1'), { st: 'ok', decBy: 'editor@obra.pe' }));
  await assertFails(deleteDoc(doc(user(OWNER), 'mcatp/p1')));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'mcatp/p1')));
  await assertFails(setDoc(doc(user('lector@obra.pe'), 'mcatp/p5'), { name: 'x', sc: 'c-gabel', st: 'pend', by: 'lector@obra.pe', t: 1 }));
});

test('catálogo: el SC agrega actividades de su partida marcadas «por revisar»; no edita ni revisa', async () => {
  const sc = user('sc@obra.pe');
  await assertSucceeds(setDoc(doc(sc, 'mcat/k50'), { name: 'Pruebas', sc: 'c-gabel', cl: 't', al: ['pruebas'], by: 'sc@obra.pe', rev: { by: 'sc@obra.pe', t: 1, amb: 'a1', tipo: null } }));
  await assertFails(setDoc(doc(sc, 'mcat/k51'), { name: 'Sin revisar', sc: 'c-gabel', cl: 't', by: 'sc@obra.pe' }));
  await assertFails(setDoc(doc(sc, 'mcat/k52'), { name: 'Otra partida', sc: 'c-otro', cl: 't', by: 'sc@obra.pe', rev: { by: 'sc@obra.pe' } }));
  await assertFails(setDoc(doc(sc, 'mcat/k53'), { name: 'Otro autor', sc: 'c-gabel', cl: 't', by: 'otro@obra.pe', rev: { by: 'otro@obra.pe' } }));
  await assertFails(updateDoc(doc(sc, 'mcat/k50'), { name: 'Cambiada' }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'mcat/k50'), { name: 'Pruebas de presión', revOk: { by: 'editor@obra.pe' } }));
});

test('matriz: el SC cambia una celda de su partida por vez (con k) junto con su constancia; no toca otras partidas', async () => {
  const sc = user('sc@obra.pe'), ed = user('editor@obra.pe');
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'mcat/kg'), { name: 'Pintura', sc: 'c-gabel', cl: 't' });
    await setDoc(doc(db, 'mcat/ko'), { name: 'Otra', sc: 'c-otro', cl: 't' });
    await setDoc(doc(db, 'mamb/a1'), { tipo: 'tp1', c: { ko: 'p' }, by: 'editor@obra.pe', t: 1 });
  });
  const meta = { by: 'sc@obra.pe', n: 'SC', t: 2 };
  const cm = { ...meta, sc: true };
  const log = (amb, cat, to, x = {}) => ({ amb, cat, sc: 'c-gabel', from: null, to, st: 'pend', ...meta, ...x });
  // celda + constancia en el mismo lote
  const ok = writeBatch(sc);
  ok.set(doc(sc, 'mamb/a1'), { c: { kg: 't' }, m: { kg: cm }, k: 'kg', l: 'l1', ...meta }, { merge: true });
  ok.set(doc(sc, 'mlog/l1'), log('a1', 'kg', 't'));
  await assertSucceeds(ok.commit());
  // auditoría 08/10 (M06): sin constancia, con una constancia vieja, de otro valor o firmando como ingeniero: no
  await assertFails(setDoc(doc(sc, 'mamb/a1'), { c: { kg: 'c' }, m: { kg: cm }, k: 'kg', ...meta }, { merge: true }));
  await assertFails(setDoc(doc(sc, 'mamb/a1'), { c: { kg: 'c' }, m: { kg: cm }, k: 'kg', l: 'l1', ...meta }, { merge: true }));
  const otroVal = writeBatch(sc);
  otroVal.set(doc(sc, 'mamb/a1'), { c: { kg: 'c' }, m: { kg: cm }, k: 'kg', l: 'l2', ...meta }, { merge: true });
  otroVal.set(doc(sc, 'mlog/l2'), log('a1', 'kg', 'p'));
  await assertFails(otroVal.commit());
  const firma = writeBatch(sc);
  firma.set(doc(sc, 'mamb/a1'), { c: { kg: 'c' }, m: { kg: { by: 'editor@obra.pe', n: 'Elena', t: 2 } }, k: 'kg', l: 'l3', ...meta }, { merge: true });
  firma.set(doc(sc, 'mlog/l3'), log('a1', 'kg', 'c'));
  await assertFails(firma.commit());
  const autoVisto = writeBatch(sc);
  autoVisto.set(doc(sc, 'mamb/a1'), { c: { kg: 'c' }, m: { kg: { ...cm, ok: { by: 'sc@obra.pe' } } }, k: 'kg', l: 'l4', ...meta }, { merge: true });
  autoVisto.set(doc(sc, 'mlog/l4'), log('a1', 'kg', 'c'));
  await assertFails(autoVisto.commit());
  // otra partida, dos celdas a la vez, valor raro o tocar el tipo: no
  const lote = (d, lid, to, cat = 'kg') => { const b = writeBatch(sc); b.set(doc(sc, 'mamb/a1'), { ...d, l: lid, ...meta }, { merge: true }); b.set(doc(sc, 'mlog/' + lid), log('a1', cat, to)); return b.commit(); };
  await assertFails(lote({ c: { ko: 't' }, m: { ko: cm }, k: 'ko' }, 'l5', 't', 'ko'));
  await assertFails(lote({ c: { kg: 'p', ko: 't' }, m: { kg: cm }, k: 'kg' }, 'l6', 'p'));
  await assertFails(lote({ c: { kg: 'x' }, m: { kg: cm }, k: 'kg' }, 'l7', 'x'));
  await assertFails(lote({ tipo: 'tp2', c: { kg: 'p' }, m: { kg: cm }, k: 'kg' }, 'l8', 'p'));
  // Deshacer: la celda vuelve y su constancia pasa a undo en el mismo lote (bk solo aquí)
  const un = writeBatch(sc);
  un.set(doc(sc, 'mamb/a1'), { c: { kg: deleteField() }, m: { kg: { ...cm, bk: true } }, k: 'kg', l: 'l1', ...meta }, { merge: true });
  un.update(doc(sc, 'mlog/l1'), { st: 'undo' });
  await assertSucceeds(un.commit());
  // ambiente nuevo
  const nuevo = writeBatch(sc);
  nuevo.set(doc(sc, 'mamb/a9'), { c: { kg: 'p' }, m: { kg: cm }, k: 'kg', l: 'l9', ...meta });
  nuevo.set(doc(sc, 'mlog/l9'), log('a9', 'kg', 'p'));
  await assertSucceeds(nuevo.commit());
  // constancia
  await assertFails(setDoc(doc(sc, 'mlog/m2'), { amb: 'a1', cat: 'ko', sc: 'c-otro', to: 't', st: 'pend', ...meta }));
  await assertFails(setDoc(doc(sc, 'mlog/m3'), { amb: 'a1', cat: 'kg', sc: 'c-gabel', to: 't', st: 'ok', ...meta }));
  await assertFails(updateDoc(doc(sc, 'mlog/l9'), { st: 'ok' }));
  await assertSucceeds(updateDoc(doc(ed, 'mlog/l9'), { st: 'ok', ok: { by: 'editor@obra.pe' } }));
  // el «Visto» del ingeniero queda en la celda
  await assertSucceeds(setDoc(doc(ed, 'mamb/a9'), { m: { kg: { ok: { by: 'editor@obra.pe' } } }, by: 'editor@obra.pe', t: 3 }, { merge: true }));
  await assertFails(deleteDoc(doc(user(OWNER), 'mlog/l9')));
});

test('matriz: una actividad de varios SC (scs) la llena también el SC sumado; el SC no se suma solo al crear', async () => {
  const sc = user('sc@obra.pe');
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'mcat/kx'), { name: 'Flashing', sc: 'c-otro', scs: ['c-gabel'], cl: 't' });
    await setDoc(doc(db, 'mcat/ky'), { name: 'Solo otro', sc: 'c-otro', cl: 't' });
  });
  const meta = { by: 'sc@obra.pe', n: 'SC', t: 2 };const cm = { ...meta, sc: true };
  const lote = (cat, lid) => { const b = writeBatch(sc); b.set(doc(sc, 'mamb/a5'), { c: { [cat]: 'c' }, m: { [cat]: cm }, k: cat, l: lid, ...meta }, { merge: true });
    b.set(doc(sc, 'mlog/' + lid), { amb: 'a5', cat, sc: 'c-gabel', from: null, to: 'c', st: 'pend', ...meta }); return b.commit(); };
  await assertSucceeds(lote('kx', 'x1'));
  await assertFails(lote('ky', 'x2'));
  await assertFails(setDoc(doc(sc, 'mcat/k60'), { name: 'Nueva', sc: 'c-gabel', scs: ['c-otro'], cl: 't', by: 'sc@obra.pe', rev: { by: 'sc@obra.pe' } }));
});
test('observaciones de la matriz (mobs): registran ingenieros y el SC en su partida; el SC levanta las de su partida y solo anula las suyas; nadie borra', async () => {
  const ob = (by, sc, x = {}) => ({ amb: 'a1', cat: 'k001', sc, pid: 'p1', num: 1, desc: 'Corregir sello en ventana', pt: { x: 10, y: 20, v: 'l1' }, ph: [], st: 'ab', by, n: 'x', t: 1, ...x });
  const campo = user('campo@obra.pe'), sc = user('sc@obra.pe'), lec = user('lector@obra.pe'), ot = user('ot@obra.pe'), ed = user('editor@obra.pe');
  /* crear: ingeniero de campo y editor (cualquier partida), SC solo la suya y a su nombre; lector, área y capataz no */
  await assertSucceeds(setDoc(doc(campo, 'mobs/o1'), ob('campo@obra.pe', 'c-otro')));
  await assertSucceeds(setDoc(doc(ed, 'mobs/o2'), ob('editor@obra.pe', 'c-gabel')));
  await assertSucceeds(setDoc(doc(sc, 'mobs/o3'), ob('sc@obra.pe', 'c-gabel')));
  await assertFails(setDoc(doc(sc, 'mobs/o4'), ob('sc@obra.pe', 'c-otro')));
  await assertFails(setDoc(doc(sc, 'mobs/o5'), ob('campo@obra.pe', 'c-gabel')));
  await assertFails(setDoc(doc(campo, 'mobs/o6'), ob('campo@obra.pe', 'c-otro', { st: 'lev' })));
  await assertFails(setDoc(doc(campo, 'mobs/o7'), ob('campo@obra.pe', 'c-otro', { amb: '' })));
  await assertFails(setDoc(doc(lec, 'mobs/o8'), ob('lector@obra.pe', 'c-gabel')));
  await assertFails(setDoc(doc(ot, 'mobs/o9'), ob('ot@obra.pe', 'c-gabel')));
  await assertFails(setDoc(doc(cap('cap1'), 'mobs/o10'), ob('u_cap1', 'c-gabel')));
  await assertSucceeds(getDoc(doc(lec, 'mobs/o1')));
  /* levantar: el SC las de su partida (aunque las registre el ingeniero), no las de otra; no cambia la actividad ni el texto ajeno */
  const lev = { st: 'lev', lev: { by: 'sc@obra.pe', n: 'SC', t: 2, sc: true } };
  await assertSucceeds(updateDoc(doc(sc, 'mobs/o2'), lev));
  await assertFails(updateDoc(doc(sc, 'mobs/o1'), lev));
  await assertFails(updateDoc(doc(sc, 'mobs/o2'), { cat: 'k002' }));
  await assertFails(updateDoc(doc(sc, 'mobs/o2'), { desc: 'Otro texto' }));
  await assertSucceeds(updateDoc(doc(sc, 'mobs/o3'), { desc: 'Corregir sello en ventana (lado izquierdo)' }));
  /* reabrir: el ingeniero y el SC de la partida */
  await assertSucceeds(updateDoc(doc(campo, 'mobs/o2'), { st: 'ab', reab: { by: 'campo@obra.pe', n: 'x', t: 3 } }));
  /* anular: el SC solo las suyas; el ingeniero cualquiera */
  await assertFails(updateDoc(doc(sc, 'mobs/o2'), { st: 'anu', anu: { by: 'sc@obra.pe', t: 4 } }));
  await assertSucceeds(updateDoc(doc(sc, 'mobs/o3'), { st: 'anu', anu: { by: 'sc@obra.pe', t: 4 } }));
  await assertSucceeds(updateDoc(doc(campo, 'mobs/o1'), { st: 'anu', anu: { by: 'campo@obra.pe', t: 4 } }));
  /* lo que anuló el ingeniero no lo reabre el SC */
  await assertSucceeds(updateDoc(doc(campo, 'mobs/o2'), { st: 'anu', anu: { by: 'campo@obra.pe', t: 5 } }));
  await assertFails(updateDoc(doc(sc, 'mobs/o2'), { st: 'ab', reab: { by: 'sc@obra.pe', t: 6 } }));
  /* nadie cambia el autor; lector no actualiza; borrar solo el administrador */
  await assertFails(updateDoc(doc(campo, 'mobs/o2'), { by: 'campo@obra.pe' }));
  await assertFails(updateDoc(doc(lec, 'mobs/o2'), lev));
  await assertFails(deleteDoc(doc(campo, 'mobs/o1')));
  await assertFails(deleteDoc(doc(sc, 'mobs/o3')));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'mobs/o1')));
});
test('tipos de observación (mobt): los editan editor y admin, nadie borra; una observación sin actividad lleva tipo y SC, y el SC no cambia el tipo', async () => {
  const ed = user('editor@obra.pe'), campo = user('campo@obra.pe'), sc = user('sc@obra.pe'), lec = user('lector@obra.pe');
  const t = { code: 'PT-01', name: 'Desmanche de pintura', esp: 'Pintura', cat: '', sc: 'c-gabel', ord: 1, by: 'x', n: 'x', t: 1 };
  await assertSucceeds(setDoc(doc(ed, 'mobt/ot-PT-01'), t));
  await assertSucceeds(setDoc(doc(user(OWNER), 'mobt/ot-PT-02'), { ...t, code: 'PT-02' }));
  await assertFails(setDoc(doc(campo, 'mobt/ot-x1'), t));
  await assertFails(setDoc(doc(sc, 'mobt/ot-x2'), t));
  await assertFails(setDoc(doc(ed, 'mobt/ot-x3'), { ...t, name: '' }));
  await assertSucceeds(updateDoc(doc(ed, 'mobt/ot-PT-01'), { name: 'Desmanche' }));
  await assertSucceeds(getDoc(doc(lec, 'mobt/ot-PT-01')));
  await assertFails(deleteDoc(doc(ed, 'mobt/ot-PT-01')));
  const ob = (by, x = {}) => ({ amb: 'a1', cat: '', ot: 'ot-PT-01', sc: 'c-gabel', pid: 'p1', num: 1, desc: 'Desmanche de pintura', pt: null, ph: [], st: 'ab', by, n: 'x', t: 1, ...x });
  /* sin actividad: vale con tipo y SC; sin tipo o sin SC, no */
  await assertSucceeds(setDoc(doc(campo, 'mobs/t1'), ob('campo@obra.pe')));
  await assertSucceeds(setDoc(doc(sc, 'mobs/t2'), ob('sc@obra.pe')));
  await assertFails(setDoc(doc(campo, 'mobs/t3'), ob('campo@obra.pe', { ot: '' })));
  await assertFails(setDoc(doc(campo, 'mobs/t4'), ob('campo@obra.pe', { sc: '' })));
  await assertFails(setDoc(doc(campo, 'mobs/t5'), ob('campo@obra.pe', { ot: 'x'.repeat(41) })));
  await assertFails(setDoc(doc(sc, 'mobs/t6'), ob('sc@obra.pe', { sc: 'c-otro' })));
  /* con actividad y tipo (el ambiente puede no tenerla) */
  await assertSucceeds(setDoc(doc(campo, 'mobs/t7'), ob('campo@obra.pe', { cat: 'k001', sc: 'c-otro' })));
  /* el SC levanta, pero no cambia el tipo (ni en las suyas) */
  await assertSucceeds(updateDoc(doc(sc, 'mobs/t1'), { st: 'lev', lev: { by: 'sc@obra.pe', n: 'SC', t: 2, sc: true } }));
  await assertFails(updateDoc(doc(sc, 'mobs/t2'), { ot: 'ot-PT-02' }));
  await assertSucceeds(updateDoc(doc(campo, 'mobs/t2'), { ot: 'ot-PT-02' }));
});
test('auditoría 09/10: semanas, fotos y configuración solo las borra el admin; el editor sí deshace lo que crea', async () => {
  await env.withSecurityRulesDisabled(async c => { const db = c.firestore();
    await setDoc(doc(db, 'weeks/90_p1'), { n: 90, pisoId: 'p1', frozenAt: 'x', items: {}, res: {} });
    await setDoc(doc(db, 'wsnap/90_p1'), { snap: {} }); await setDoc(doc(db, 'acts/a-nueva'), { name: 'x' }); });
  const ed = user('editor@obra.pe');
  await assertFails(deleteDoc(doc(ed, 'weeks/90_p1')));
  await assertFails(deleteDoc(doc(ed, 'wsnap/90_p1')));
  await assertFails(deleteDoc(doc(ed, 'meta/project')));
  await assertSucceeds(deleteDoc(doc(ed, 'acts/a-nueva')));
  await assertSucceeds(updateDoc(doc(ed, 'weeks/90_p1'), { 'res.x1.ok': true }));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'weeks/90_p1')));
});
test('auditoría 09/10: en liberaciones el SC no programa ni borra observaciones o historial', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'lib/l-obs2'), { actId: 'x1', sc: 'c-gabel', st: 'obs', by: 'sc@obra.pe', obs: [{ t: 'Fisura', ok: false }], hist: [{ st: 'sol' }, { st: 'obs' }] }); });
  const sc = user('sc@obra.pe');
  await assertFails(updateDoc(doc(sc, 'lib/l-obs2'), { obs: [] }));
  await assertFails(updateDoc(doc(sc, 'lib/l-obs2'), { hist: [] }));
  await assertFails(updateDoc(doc(sc, 'lib/l-obs2'), { prog: { d: '2026-10-02', h: '09:00', insp: 'yo' } }));
  await assertFails(updateDoc(doc(sc, 'lib/l-obs2'), { by: 'otro@obra.pe' }));
  // levantar: marca las observaciones y agrega al historial
  await assertSucceeds(updateDoc(doc(sc, 'lib/l-obs2'), { st: 'lev', obs: [{ t: 'Fisura', ok: true }], hist: [{ st: 'sol' }, { st: 'obs' }, { st: 'lev' }] }));
});
test('plan semanal: la evaluación la cambia el responsable del piso o el admin; congelar cualquier editor', async () => {
  await env.withSecurityRulesDisabled(async c => { const db = c.firestore();
    await setDoc(doc(db, 'pisos/pr1'), { code: 'PR1', resp: ['editor2@obra.pe'] }); await setDoc(doc(db, 'pisos/pr2'), { code: 'PR2', resp: [] });
    await setDoc(doc(db, 'weeks/91_pr1'), { n: 91, pisoId: 'pr1', frozenAt: 'x', items: {}, res: {} });
    await setDoc(doc(db, 'weeks/91_pr2'), { n: 91, pisoId: 'pr2', frozenAt: 'x', items: {}, res: {} }); });
  const ed = user('editor@obra.pe'), ed2 = user('editor2@obra.pe');
  await assertFails(updateDoc(doc(ed, 'weeks/91_pr1'), { 'res.x1.ok': true }));
  await assertSucceeds(updateDoc(doc(ed2, 'weeks/91_pr1'), { 'res.x1.ok': true }));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'weeks/91_pr1'), { 'res.x1.ok': false }));
  await assertSucceeds(updateDoc(doc(ed, 'weeks/91_pr2'), { 'res.x1.ok': true })); // piso sin responsable
  await assertSucceeds(setDoc(doc(ed, 'weeks/92_pr1'), { n: 92, pisoId: 'pr1', frozenAt: 'y', items: {}, res: {} })); // congelar
  await assertSucceeds(updateDoc(doc(ed, 'weeks/91_pr1'), { frozenAt: 'z' }));
  await assertFails(updateDoc(doc(user('campo@obra.pe'), 'weeks/91_pr1'), { 'res.x1.ok': true }));
});
test('plan semanal: congelar desde una versión (fromVer) solo el admin; el editor evalúa y descongela igual', async () => {
  await env.withSecurityRulesDisabled(async c => { const db = c.firestore();
    await setDoc(doc(db, 'pisos/pv1'), { code: 'PV1', resp: ['editor@obra.pe'] });
    await setDoc(doc(db, 'weeks/93_pv1'), { n: 93, pisoId: 'pv1', unfrozenAt: 'u' });
    await setDoc(doc(db, 'weeks/94_pv1'), { n: 94, pisoId: 'pv1', frozenAt: 'x', items: {}, res: {}, fromVer: { id: 'auto-1', label: 'A' } }); });
  const ed = user('editor@obra.pe');
  const FV = { n: 93, pisoId: 'pv1', frozenAt: 'y', items: {}, res: {}, fromVer: { id: 'auto-1', label: 'A' } };
  await assertFails(setDoc(doc(ed, 'weeks/93_pv1'), FV)); // update de un borrador
  await assertFails(setDoc(doc(ed, 'weeks/95_pv1'), { ...FV, n: 95 })); // create
  await assertSucceeds(setDoc(doc(user(OWNER), 'weeks/93_pv1'), FV));
  await assertSucceeds(updateDoc(doc(ed, 'weeks/94_pv1'), { 'res.x1.ok': true })); // evaluar una semana congelada desde versión
  await assertFails(updateDoc(doc(ed, 'weeks/94_pv1'), { fromVer: { id: 'otra', label: 'B' } }));
  await assertSucceeds(updateDoc(doc(ed, 'weeks/94_pv1'), { frozenAt: deleteField(), items: deleteField(), res: deleteField(), fromVer: deleteField(), unfrozenAt: 'z' })); // descongelar
});

test('plan semanal: la evaluación del cliente (cres) solo la marca el admin; el editor descongela igual', async () => {
  await env.withSecurityRulesDisabled(async c => { const db = c.firestore();
    await setDoc(doc(db, 'pisos/pc1'), { code: 'PC1', resp: ['editor@obra.pe'] });
    await setDoc(doc(db, 'weeks/96_pc1'), { n: 96, pisoId: 'pc1', frozenAt: 'x', items: {}, res: {}, cres: { a1: { ok: true } } }); });
  const ed = user('editor@obra.pe');
  await assertFails(updateDoc(doc(ed, 'weeks/96_pc1'), { 'cres.a1.ok': false }));
  await assertFails(updateDoc(doc(ed, 'weeks/96_pc1'), { 'cres.a2': { ok: true } }));
  await assertSucceeds(updateDoc(doc(ed, 'weeks/96_pc1'), { 'res.x1.ok': true })); // el editor sigue evaluando lo interno
  await assertSucceeds(updateDoc(doc(user(OWNER), 'weeks/96_pc1'), { 'cres.a1.ok': false }));
  await assertSucceeds(updateDoc(doc(ed, 'weeks/96_pc1'), { frozenAt: deleteField(), items: deleteField(), res: deleteField(), cres: deleteField(), unfrozenAt: 'z' })); // descongelar
  await assertSucceeds(setDoc(doc(ed, 'weeks/96_pc1'), { frozenAt: 'x', items: {}, res: {}, cres: { a1: { ok: false } } }, { merge: true })); // recuperar
});

// ── Módulo Planos (docs/ia/planos.md) ──
const PLB = (x) => ({ cod: 'AG03', disc: 'ARQ', rev: 1, base: 'planos/ARQ_AG03/r1', W: 14175, H: 10630, Z: 5, tit: 'PLANTA PRIMER PISO', ...x });
test('planos: el equipo de LPS lee, también el capataz de un SC (11-11-2026); los roles de tareo no', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'plb/ARQ_AG03'), PLB()); });
  for (const db of [user('editor@obra.pe'), user('lector@obra.pe'), user('sc@obra.pe'), user('ot@obra.pe'), user('campo@obra.pe'), user(OWNER), cap('cap1')])
    await assertSucceeds(getDoc(doc(db, 'plb/ARQ_AG03')));
  await assertFails(setDoc(doc(cap('cap1'), 'plb/ARQ_AG05'), PLB({ cod: 'AG05', base: 'planos/ARQ_AG05/r1' })));   /* solo consulta */
  for (const db of [user('tasis@obra.pe'), user('tcos@obra.pe'), unverified('editor@obra.pe')])
    await assertFails(getDoc(doc(db, 'plb/ARQ_AG03')));
});
test('planos: cargan administrador, editores y Oficina Técnica; forma mínima; solo el administrador borra', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'members/oftec@obra.pe'), { role: 'area', name: 'OT 2', area: 'Oficina Técnica' }); });
  for (const db of [user('editor@obra.pe'), user(OWNER), user('ot@obra.pe'), user('oftec@obra.pe')]) {
    await assertSucceeds(setDoc(doc(db, 'plb/ARQ_AG04'), PLB({ cod: 'AG04', base: 'planos/ARQ_AG04/r1' })));
    await assertSucceeds(updateDoc(doc(db, 'plb/ARQ_AG04'), { rev: 2, base: 'planos/ARQ_AG04/r2' }));
  }
  for (const db of [user('editor@obra.pe'), user('ot@obra.pe'), user('lector@obra.pe'), user('sc@obra.pe')]) await assertFails(deleteDoc(doc(db, 'plb/ARQ_AG04')));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'plb/ARQ_AG04')));
  for (const db of [user('lector@obra.pe'), user('sc@obra.pe'), user('calidad@obra.pe'), user('campo@obra.pe')])
    await assertFails(setDoc(doc(db, 'plb/ARQ_AG05'), PLB({ cod: 'AG05', base: 'planos/ARQ_AG05/r1' })));
  const ed = user('editor@obra.pe');
  await assertFails(setDoc(doc(ed, 'plb/x1'), PLB({ cod: '' })));
  await assertFails(setDoc(doc(ed, 'plb/x2'), PLB({ rev: 0 })));
  await assertFails(setDoc(doc(ed, 'plb/x3'), PLB({ base: 'otra/carpeta' })));
  await assertFails(setDoc(doc(ed, 'plb/x4'), PLB({ W: '100' })));
});

test('planos: la malla de ejes ya fijada solo la cambia o borra el administrador; los demás la agregan y la llevan a otra revisión (17-11-2026)', async () => {
  const EJ = [{ n: 'A', p: [0, 0, 0, 10] }, { n: '1', p: [0, 0, 10, 0] }];
  const M = (x) => ({ ej: EJ, rev: 1, base: 'planos/EST_E19/r1', t: 1, mt: 1, by: 'ot@obra.pe', ...x });
  const E19 = (x) => PLB({ cod: 'E19', disc: 'EST', base: 'planos/EST_E19/r1', ...x });
  for (const db of [user('editor@obra.pe'), user('ot@obra.pe')]) {
    await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'plb/EST_E19'), E19()); });
    await assertSucceeds(updateDoc(doc(db, 'plb/EST_E19'), { malla: M(), ok: { rev: 1, malla: true } }));   /* primer plano alistado: la fija */
    await assertSucceeds(updateDoc(doc(db, 'plb/EST_E19'), { ok: deleteField() }));                       /* «Volver a revisar» no la toca */
    await assertSucceeds(setDoc(doc(db, 'plb/EST_E19'), E19({ rev: 2, base: 'planos/EST_E19/r2', malla: M() })));   /* revisión nueva: la arrastra */
    await assertSucceeds(updateDoc(doc(db, 'plb/EST_E19'), { malla: M({ rev: 3, base: 'planos/EST_E19/r3', mt: 5 }) }));   /* unir con el PDF: otra revisión, mismos ejes */
    await assertFails(updateDoc(doc(db, 'plb/EST_E19'), { malla: M({ ej: [{ n: 'A', p: [1, 0, 1, 10] }] }) }));   /* cambiar los ejes */
    await assertFails(updateDoc(doc(db, 'plb/EST_E19'), { malla: deleteField() }));                       /* borrarla */
    await assertFails(setDoc(doc(db, 'plb/EST_E19'), E19({ rev: 4, base: 'planos/EST_E19/r4' })));       /* una versión vieja de la app que no la arrastra */
  }
  const adm = user(OWNER);
  await assertSucceeds(updateDoc(doc(adm, 'plb/EST_E19'), { malla: M({ ej: [{ n: 'A', p: [1, 0, 1, 10] }], rev: 4 }) }));   /* «Actualizar la malla» */
  await assertSucceeds(updateDoc(doc(adm, 'plb/EST_E19'), { malla: deleteField() }));                    /* «Usar como malla» otro plano */
});

test('planos: historial de Alistar (plh): lo crean quienes cargan planos, lo lee el equipo y solo el administrador lo cambia o borra (17-11-2026)', async () => {
  const H = (x) => ({ plb: 'ARQ_AG03', rev: 1, base: 'planos/ARQ_AG03/r1', fix: { rev: 1, L: [] }, t: 1, by: 'ot@obra.pe', ...x });
  for (const [db, id] of [[user('editor@obra.pe'), 'h1'], [user('ot@obra.pe'), 'h2'], [user(OWNER), 'h3']]) await assertSucceeds(setDoc(doc(db, 'plh/' + id), H()));
  for (const db of [user('lector@obra.pe'), user('sc@obra.pe'), user('campo@obra.pe'), cap('cap1')]) await assertFails(setDoc(doc(db, 'plh/h9'), H()));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'plh/h8'), H({ rev: '1' })));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'plh/h7'), H({ plb: null })));
  for (const db of [user('editor@obra.pe'), user('lector@obra.pe'), cap('cap1')]) await assertSucceeds(getDoc(doc(db, 'plh/h1')));
  for (const db of [user('editor@obra.pe'), user('ot@obra.pe')]) {
    await assertFails(updateDoc(doc(db, 'plh/h1'), { fix: { rev: 1, L: [{ k: 'x' }] } }));
    await assertFails(deleteDoc(doc(db, 'plh/h1')));
  }
  await assertSucceeds(updateDoc(doc(user(OWNER), 'plh/h1'), { t: 2 }));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'plh/h1')));
});

// ── ETO de subcontratistas (docs/ia/planos.md › ETO) ──
const ETO = (x) => ({ sc: 'c-gabel', cod: 'M02', disc: 'ETO', rev: 1, base: 'etos/c-gabel/ETO_c-gabel_M02.k1/r1', W: 9000, H: 6400, Z: 4, tit: 'MAMPARAS', ...x });
test('ETO: el SC solo lee los de su partida; el resto del equipo, todos; carga y borra solo el administrador', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'eto/ETO_c-gabel_M02'), ETO());
    await setDoc(doc(db, 'eto/ETO_c-otro_A1'), ETO({ sc: 'c-otro', cod: 'A1', base: 'etos/c-otro/ETO_c-otro_A1.k1/r1' }));
  });
  for (const db of [user('editor@obra.pe'), user('lector@obra.pe'), user('ot@obra.pe'), user('campo@obra.pe'), user(OWNER)]) {
    await assertSucceeds(getDoc(doc(db, 'eto/ETO_c-otro_A1')));
    await assertSucceeds(getDocs(collection(db, 'eto')));
  }
  const sc = user('sc@obra.pe');
  await assertSucceeds(getDoc(doc(sc, 'eto/ETO_c-gabel_M02')));
});
test('ETO: el SC consulta los de su partida', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'eto/ETO_c-gabel_M02'), ETO()); });
  const sc = user('sc@obra.pe');
  await assertSucceeds(getDocs(query(collection(sc, 'eto'), where('sc', '==', 'c-gabel'))));
});
test('ETO: el SC no ve los de otro SC; solo el administrador escribe', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'eto/ETO_c-gabel_M02'), ETO());
    await setDoc(doc(db, 'eto/ETO_c-otro_A1'), ETO({ sc: 'c-otro', cod: 'A1', base: 'etos/c-otro/ETO_c-otro_A1.k1/r1' }));
  });
  const sc = user('sc@obra.pe');
  await assertFails(getDoc(doc(sc, 'eto/ETO_c-otro_A1')));
  await assertFails(getDocs(collection(sc, 'eto')));
  /* el capataz del SC (11-11-2026): igual que su SC, solo los de su partida */
  const cp = cap('cap1');
  await assertSucceeds(getDoc(doc(cp, 'eto/ETO_c-gabel_M02')));
  await assertSucceeds(getDocs(query(collection(cp, 'eto'), where('sc', '==', 'c-gabel'))));
  await assertFails(getDoc(doc(cp, 'eto/ETO_c-otro_A1')));
  await assertFails(getDocs(collection(cp, 'eto')));
  await assertFails(getDoc(doc(user('tasis@obra.pe'), 'eto/ETO_c-gabel_M02')));
  await assertFails(setDoc(doc(cp, 'eto/ETO_c-gabel_M03'), ETO({ cod: 'M03' })));
  for (const db of [user('editor@obra.pe'), user('ot@obra.pe'), sc, user('lector@obra.pe')]) {
    await assertFails(setDoc(doc(db, 'eto/ETO_c-gabel_M03'), ETO({ cod: 'M03' })));
    await assertFails(updateDoc(doc(db, 'eto/ETO_c-gabel_M02'), { tit: 'otro' }));
    await assertFails(deleteDoc(doc(db, 'eto/ETO_c-gabel_M02')));
  }
  const ad = user(OWNER);
  await assertSucceeds(setDoc(doc(ad, 'eto/ETO_c-gabel_M03'), ETO({ cod: 'M03' })));
  await assertSucceeds(setDoc(doc(ad, 'eto/ETO_c-gabel_S1'), ETO({ cod: '' })));
  await assertFails(setDoc(doc(ad, 'eto/x1'), ETO({ sc: '' })));
  await assertFails(setDoc(doc(ad, 'eto/x2'), ETO({ base: 'planos/ARQ_AG03/r1' })));
  await assertSucceeds(deleteDoc(doc(ad, 'eto/ETO_c-gabel_M03')));
});

// ── Modelo 3D (beta) ──
test('modelo 3D: lee el equipo de LPS; cargan admin, editores y OT; forma mínima', async () => {
  const D = x => ({ disc: 'ARQ', rev: 1, path: 'modelos/ARQ/r1.frag', ...x });
  for (const db of [user('editor@obra.pe'), user(OWNER), user('ot@obra.pe')]) await assertSucceeds(setDoc(doc(db, 'p3d/ARQ'), D()));
  for (const db of [user('lector@obra.pe'), user('sc@obra.pe'), user('campo@obra.pe'), cap('cap1')]) {
    await assertSucceeds(getDoc(doc(db, 'p3d/ARQ'))); await assertFails(setDoc(doc(db, 'p3d/ARQ'), D({ rev: 2, path: 'modelos/ARQ/r2.frag' })));
  }
  await assertFails(getDoc(doc(user('tasis@obra.pe'), 'p3d/ARQ')));
  const ed = user('editor@obra.pe');
  await assertFails(setDoc(doc(ed, 'p3d/EST'), D()));                                  // id distinto de disc
  await assertFails(setDoc(doc(ed, 'p3d/ARQ'), D({ path: 'planos/x/r1/th.webp' })));
  await assertFails(deleteDoc(doc(ed, 'p3d/ARQ')));
  // «Eliminar»: registro con `del` (guarda la numeración), solo el administrador; luego se puede volver a cargar
  const DEL = D({ del: { t: 1, by: 'x', n: 'x' } });
  await assertFails(setDoc(doc(ed, 'p3d/ARQ'), DEL));
  await assertFails(setDoc(doc(user('ot@obra.pe'), 'p3d/ARQ'), DEL));
  await assertSucceeds(setDoc(doc(user(OWNER), 'p3d/ARQ'), DEL));
  await assertSucceeds(setDoc(doc(ed, 'p3d/ARQ'), D({ rev: 2, path: 'modelos/ARQ/r2.frag' })));
  // especialidad con origen (dos juegos de IFC con el mismo código): «CAS-DC»
  await assertSucceeds(setDoc(doc(ed, 'p3d/CAS-DC'), D({ disc: 'CAS-DC', path: 'modelos/CAS-DC/r1.frag' })));
});

// Sesión pull: borrador de pull planning (admin e ingenieros de producción)
test('sesión pull: solo admin y editores la crean y editan', async () => {
  const ses = { nom: 'Salas', piso: 'p1', ambs: ['a1'], ps: {}, ln: {}, h: {}, base: {}, st: 'abierta' };
  for (const who of [OWNER, 'editor@obra.pe']) await assertSucceeds(setDoc(doc(user(who), 'pull/s-' + who.replace(/\W/g, '')), ses));
  for (const who of ['campo@obra.pe', 'sc@obra.pe', 'lector@obra.pe', 'ot@obra.pe']) await assertFails(setDoc(doc(user(who), 'pull/s-x'), ses));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'pull/s-editorobrape'), { 'ps.x1': { n: 'Engrillado', sc: 'c1', amb: 'a1', d0: '2026-11-02', dur: 2 } }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'pull/s-mal'), { nom: 'x', piso: 'p1' }));
  await assertFails(deleteDoc(doc(user('editor@obra.pe'), 'pull/s-editorobrape')));
  for (const who of ['sc@obra.pe', 'lector@obra.pe']) await assertSucceeds(getDoc(doc(user(who), 'pull/s-editorobrape')));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), 'pull/s-editorobrape')));
});

// Productividad F1: partidas críticas (admin e ingenieros) y avance diario (el SC el de su partida; los ingenieros cualquiera)
test('productividad: partidas críticas y avance diario del SC', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'pcrit/pc-gabel'), { sc: 'c-gabel', nom: 'Enchape', und: 'm²', met: 4200, fin: '2026-11-21' });
    await setDoc(doc(db, 'pcrit/pc-otro'), { sc: 'c-otro', nom: 'Drywall', und: 'm²', met: 3600, fin: '' });
  });
  const pc = { sc: 'c-gabel', nom: 'Pintura', und: 'm²', met: 100, fin: '' };
  for (const who of [OWNER, 'editor@obra.pe', 'campo@obra.pe']) await assertSucceeds(setDoc(doc(user(who), 'pcrit/n-' + who.replace(/\W/g, '')), pc));
  for (const who of ['sc@obra.pe', 'lector@obra.pe', 'ot@obra.pe', 'veedor@obra.pe']) await assertFails(setDoc(doc(user(who), 'pcrit/n-x'), pc));
  await assertFails(deleteDoc(doc(user('editor@obra.pe'), 'pcrit/pc-gabel')));
  for (const who of ['sc@obra.pe', 'lector@obra.pe']) await assertSucceeds(getDoc(doc(user(who), 'pcrit/pc-gabel')));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), 'pcrit/pc-gabel')));

  const av = (by, o = {}) => ({ pc: 'pc-gabel', sc: 'c-gabel', d: '2026-10-16', piso: 'p1', zona: '', q: 85, hh: null, nota: '', by, ts: 1, ...o });
  // el SC reporta lo suyo y lo corrige
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'pav/a1'), av('sc@obra.pe')));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'pav/a1'), av('sc@obra.pe', { q: 90, hh: 48 })));
  // pero no lo de otra partida, ni a nombre de otro, ni sin piso, ni negativo, ni cambiando la partida crítica
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/a2'), av('sc@obra.pe', { pc: 'pc-otro', sc: 'c-otro' })));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/a3'), av('sc@obra.pe', { pc: 'pc-otro' })));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/a4'), av('editor@obra.pe')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/a5'), av('sc@obra.pe', { piso: '' })));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/a6'), av('sc@obra.pe', { q: -5 })));
  // el ingeniero corrige el reporte del SC y reporta cualquier partida
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'pav/a1'), av('campo@obra.pe', { q: 80 })));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'pav/a7'), av('editor@obra.pe', { pc: 'pc-otro', sc: 'c-otro' })));
  // el SC no toca el reporte de otra partida (aunque lo cambie a la suya)
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/a7'), av('sc@obra.pe')));
  // lector y veedor no escriben; solo el administrador borra de verdad
  for (const who of ['lector@obra.pe', 'veedor@obra.pe', 'ot@obra.pe']) await assertFails(setDoc(doc(user(who), 'pav/a8'), av(who)));
  await assertFails(deleteDoc(doc(user('editor@obra.pe'), 'pav/a1')));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'pav/a1')));
});

// Productividad F2: IP de casa (partidas de control, resumen de HH publicado y metrado ejecutado)
test('productividad casa: los ingenieros leen partidas y HH; registran metrado; nadie más escribe el resumen de HH', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'hhpc/2026-10-16'), { fecha: '2026-10-16', v: 1, hh: 80, pcs: { '10.05': { hh: 80 } } }); });
  for (const who of ['editor@obra.pe', 'campo@obra.pe', OWNER, 'tasis@obra.pe']) {
    await assertSucceeds(getDoc(doc(user(who), 'tpc/10.05')));
    await assertSucceeds(getDoc(doc(user(who), 'hhpc/2026-10-16')));
  }
  for (const who of ['sc@obra.pe', 'lector@obra.pe', 'veedor@obra.pe']) {
    await assertFails(getDoc(doc(user(who), 'tpc/10.05')));
    await assertFails(getDoc(doc(user(who), 'hhpc/2026-10-16')));
  }
  // el resumen de HH lo escribe la función (o el administrador al rearmarlo)
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'hhpc/2026-10-17'), { hh: 1 }));
  await assertFails(setDoc(doc(user('jefe@obra.pe'), 'hhpc/2026-10-17'), { hh: 1 }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'hhpc/2026-10-17'), { hh: 1 }));
  // metrado ejecutado: admin e ingenieros; piso obligatorio y número no negativo
  const m = (o = {}) => ({ pc: '10.05', d: '2026-10-16', piso: 'p1', zona: '', q: 102, by: 'x', ts: 1, ...o });
  for (const who of ['editor@obra.pe', 'campo@obra.pe', OWNER]) await assertSucceeds(setDoc(doc(user(who), 'pmet/m-' + who.replace(/\W/g, '')), m()));
  for (const who of ['sc@obra.pe', 'lector@obra.pe', 'tasis@obra.pe', 'jefe@obra.pe'].filter(w => w !== 'jefe@obra.pe')) await assertFails(setDoc(doc(user(who), 'pmet/m-x'), m()));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'pmet/m-y'), m({ piso: '' })));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'pmet/m-z'), m({ q: -1 })));
  await assertFails(deleteDoc(doc(user('editor@obra.pe'), 'pmet/m-editorobrape')));
  await assertFails(getDoc(doc(user('sc@obra.pe'), 'pmet/m-editorobrape')));
});

// Productividad: saldo inicial (avance previo) solo lo ponen los ingenieros y el administrador
test('productividad: el SC no pone ni cambia el saldo inicial de su partida', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'pcrit/pc-gabel'), { sc: 'c-gabel', nom: 'Enchape', und: 'm²', met: 4200, fin: '' });
    await setDoc(doc(db, 'pav/ini_pc-gabel_p1'), { pc: 'pc-gabel', sc: 'c-gabel', d: '2026-10-10', piso: 'p1', zona: '', q: 500, ini: true, nota: 'medido', by: 'editor@obra.pe', ts: 1 });
  });
  const ini = (by, o = {}) => ({ pc: 'pc-gabel', sc: 'c-gabel', d: '2026-10-10', piso: 'p2', zona: '', q: 300, ini: true, nota: 'x', by, ts: 1, ...o });
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/ini_pc-gabel_p2'), ini('sc@obra.pe')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/ini_pc-gabel_p1'), ini('sc@obra.pe', { piso: 'p1', q: 900 })));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'pav/ini_pc-gabel_p1'), { ...ini('sc@obra.pe', { piso: 'p1', q: 900 }), ini: false }));
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'pav/ini_pc-gabel_p2'), ini('campo@obra.pe')));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'pmet/ini_10.05_p1'), { pc: '10.05', d: '2026-10-10', piso: 'p1', zona: '', q: 800, ini: true, nota: 'x', by: 'editor@obra.pe', ts: 1 }));
});

test('tareo (20-10-2026): el ingeniero de campo con tasis edita el tareo como el asistente y sigue registrando en Campo', async () => {
  const a = user('campotar@obra.pe');
  await assertSucceeds(setDoc(doc(a, 'tper/12345678'), PER('12345678')));
  await assertSucceeds(setDoc(doc(a, 'tcfg/main'), { tolGar: 5 }, { merge: true }));
  await assertSucceeds(getDocs(collection(a, 'tareo')));
  await assertSucceeds(setDoc(doc(a, `tpexc/${limaDay(0)}`), { exc: {}, by: 'campotar@obra.pe', ts: 1 }, { merge: true }));
  await assertSucceeds(getDoc(doc(a, 'acts/x1')));                       // sigue leyendo Last Planner
  // el campo sin la casilla no
  const c = user('campo@obra.pe');
  await assertFails(setDoc(doc(c, 'tper/12345679'), PER('12345679')));
  await assertFails(setDoc(doc(c, 'tcfg/main'), { tolGar: 5 }, { merge: true }));
  // nadie se pone la casilla a sí mismo
  await assertFails(updateDoc(doc(c, 'members/campo@obra.pe'), { tasis: true }));
});

test('tareo (20-10-2026): RR.HH. (trh) lee como costos y no escribe; parámetros tcfg/pla los cambian admin y asistente', async () => {
  const r = user('trh@obra.pe');
  await assertSucceeds(getDoc(doc(r, 'tper/03684337')));
  await assertSucceeds(getDoc(doc(r, 'tcfg/main')));
  await assertSucceeds(getDocs(collection(r, 'tpubidx')));
  await assertFails(setDoc(doc(r, 'tcfg/pla'), { alt: 9 }));
  await assertFails(setDoc(doc(r, 'tper/12345678'), PER('12345678')));
  await assertFails(getDocs(collection(r, 'tareo')));       // como costos: no ve los tareos sin publicar
  await assertFails(getDoc(doc(r, 'acts/x1')));             // no ve Last Planner
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { alt: 8, vig: [] }));
  // auditoría 21-10-2026: solo main y pla, y parámetros con números razonables
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tcfg/otro'), { x: 1 }));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { alt: 8, sob1: -5 }));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { he60h: 99 }));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { mov: 'mucho' }));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { feA: 500 }));
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { alt: 8, sob1: 60, sob2: 100, he60h: 2, leyes: null, soles: 'cos', vig: [{ desde: '2026-01-01' }] }));
  // tarifas de descuento a SC (24-10-2026): lista de vigencias
  await assertSucceeds(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { alt: 8, vig: [{ desde: '2026-01-01' }], dtar: [{ desde: '2026-10-01', t: { OP: 30, OF: null, PE: 20 } }] }));
  await assertFails(setDoc(doc(user('tasis@obra.pe'), 'tcfg/pla'), { alt: 8, dtar: 'mucho' }));
});

test('tareo (auditoría 21-10-2026): AFP e hijos en tperp, que no lee el capataz; tper ya no acepta esos datos nuevos', async () => {
  const t = user('tasis@obra.pe');
  await assertSucceeds(setDoc(doc(t, 'tperp/12345678'), { afp: 'AFP Prima', hij: 2, by: 'tasis@obra.pe', ts: 1 }));
  await assertFails(setDoc(doc(t, 'tperp/12345678'), { hij: 50 }));
  await assertFails(setDoc(doc(t, 'tperp/12345678'), { afp: 'Banco X' }));
  await assertSucceeds(setDoc(doc(t, 'tperp/12345678'), { aeY: '2026' }, { merge: true }));
  await assertFails(setDoc(doc(t, 'tperp/12345678'), { aeY: 'sí' }, { merge: true }));
  for (const db of [user(OWNER), t, user('trh@obra.pe')]) await assertSucceeds(getDoc(doc(db, 'tperp/12345678')));
  for (const db of [user('tcapm@obra.pe'), cap('tcap1'), user('tcos@obra.pe'), user('jefe@obra.pe'), user('campo@obra.pe')]) await assertFails(getDoc(doc(db, 'tperp/12345678')));
  await assertFails(setDoc(doc(user('trh@obra.pe'), 'tperp/12345678'), { hij: 1 }));
  // el asistente ya no pone AFP ni hijos en tper (el administrador sí, para restaurar respaldos antiguos)
  await assertFails(setDoc(doc(t, 'tper/87654321'), { ...PER('87654321'), afp: 'ONP' }));
  await assertSucceeds(setDoc(doc(t, 'tper/87654321'), PER('87654321')));
});

test('avisos de detenciones (oct 2026): cada responsable registra y quita solo sus equipos; los pisos de aviso solo el administrador', async () => {
  const ed = user('editor@obra.pe'), ow = user(OWNER);
  const T = em => ({ em, tok: 'tok-' + em, dev: 'Android · Chrome', t: 1 });
  await assertSucceeds(setDoc(doc(ed, 'push/h1'), T('editor@obra.pe')));
  await assertSucceeds(getDoc(doc(ed, 'push/h1')));
  await assertFails(setDoc(doc(ed, 'push/h2'), T('editor2@obra.pe')));            // a nombre de otro
  await assertFails(setDoc(doc(ed, 'push/h3'), { ...T('editor@obra.pe'), x: 1 })); // campos de más
  await assertFails(getDoc(doc(user('editor2@obra.pe'), 'push/h1')));               // no ve los equipos de otro
  await assertFails(setDoc(doc(user('editor2@obra.pe'), 'push/h1'), T('editor2@obra.pe'))); // ni se los apropia
  await assertFails(deleteDoc(doc(user('editor2@obra.pe'), 'push/h1')));
  for (const db of [user('sc@obra.pe'), user('campo@obra.pe'), user('lector@obra.pe')]) await assertFails(setDoc(doc(db, 'push/z'), T('x@obra.pe')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'push/z'), T('sc@obra.pe')));
  await assertSucceeds(deleteDoc(doc(ed, 'push/h1')));
  // pisos de aviso: el administrador, solo los suyos
  await assertSucceeds(setDoc(doc(ow, 'pushp/' + OWNER), { pisos: ['p1'], t: 1 }));
  await assertFails(setDoc(doc(ow, 'pushp/editor@obra.pe'), { pisos: [], t: 1 }));
  await assertFails(setDoc(doc(ed, 'pushp/editor@obra.pe'), { pisos: [], t: 1 }));
  // horario de avisos: solo el administrador
  await assertFails(setDoc(doc(ed, 'meta/project'), { pushIni: '06:00' }, { merge: true }));
  await assertSucceeds(setDoc(doc(ow, 'meta/project'), { pushIni: '06:00', pushFin: '18:00' }, { merge: true }));
});

// ── Tanda 1 (23/10/2026): Cierre del ingeniero — el registro diario de un día cerrado no lo cambia nadie ──
test('tanda 1: pasado el Cierre del ingeniero, daily y live de ese día se rechazan para todos (también el administrador)', async () => {
  const AY = limaDay(-1), PAS = '2026-10-01';
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'meta/project'), { name: 'Obra', closeCutHH: '17:00', engCutHH: '21:00' });
    await setDoc(doc(db, `daily/${AY}_p1`), { date: AY, pisoId: 'p1', recs: {} });
    await setDoc(doc(db, `live/${AY}_x1`), { date: AY, actId: 'x1', sc: 'c-gabel' });
  });
  for (const em of [OWNER, 'editor@obra.pe', 'campo@obra.pe']) {
    const db = user(em);
    await assertFails(updateDoc(doc(db, `daily/${AY}_p1`), { 'recs.x1': { status: 'ok' } }));
    await assertFails(setDoc(doc(db, `daily/${PAS}_p1`), { date: PAS, pisoId: 'p1', recs: { x1: { status: 'no' } } }, { merge: true }));
    await assertFails(updateDoc(doc(db, `live/${AY}_x1`), { st: 'stop', sc: 'c-gabel' }));
    // un día que aún no cierra sí
    await assertSucceeds(setDoc(doc(db, `daily/${DV}_p1`), { date: DV, pisoId: 'p1', recs: { x1: { status: 'ok' } } }, { merge: true }));
  }
  // el SC, el capataz y el veedor tampoco escriben en vivo un día cerrado
  await assertFails(updateDoc(doc(user('sc@obra.pe'), `live/${AY}_x1`), { st: 'stop', sc: 'c-gabel' }));
  await assertFails(updateDoc(doc(cap('cap1'), `live/${AY}_x1`), { st: 'stop', sc: 'c-gabel' }));
  await assertFails(updateDoc(doc(user('veedor@obra.pe'), `live/${AY}_x1`), { seq: { on: true } }));
  // el plan semanal (weeks.res) no es registro diario: sigue editable a mano
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'weeks/60_p1'), { n: 60, pisoId: 'p1', frozenAt: '2026-10-10', items: { x1: {} }, res: {} }); });
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'weeks/60_p1'), { 'res.x1': { ok: true } }));
  // borrar sigue siendo solo del administrador (Equipo › Limpieza), sin cambio
  await assertSucceeds(deleteDoc(doc(user(OWNER), `daily/${AY}_p1`)));
});
test('tanda 1: el Cierre del ingeniero se lee de meta/project (por defecto 21:00) y nunca antes del corte del SC', async () => {
  // con el cierre configurado a las 23:00, el día de ayer igual está cerrado (todos los días pasados lo están)
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'meta/project'), { engCutHH: '23:00' }); });
  await assertFails(setDoc(doc(user('campo@obra.pe'), `daily/${limaDay(-1)}_p1`), { recs: {} }, { merge: true }));
  // sin meta/project: valores por defecto (no falla la regla)
  await env.withSecurityRulesDisabled(async c => { await deleteDoc(doc(c.firestore(), 'meta/project')); });
  await assertFails(setDoc(doc(user('campo@obra.pe'), `daily/${limaDay(-2)}_p1`), { recs: {} }, { merge: true }));
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), `daily/${DV2}_p1`), { recs: {} }, { merge: true }));
});
test('tanda 1: restaurar un respaldo — el administrador abre una ventana corta (rstHasta) y solo él escribe días pasados', async () => {
  const PAS = '2026-10-01';
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'meta/project'), { rstHasta: Date.now() + 10 * 60e3 }); });
  await assertSucceeds(setDoc(doc(user(OWNER), `daily/${PAS}_p1`), { date: PAS, pisoId: 'p1', recs: { x1: { status: 'ok' } } }));
  await assertSucceeds(setDoc(doc(user(OWNER), `live/${PAS}_x1`), { date: PAS, actId: 'x1', sc: 'c-gabel' }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), `daily/${PAS}_p1`), { date: PAS, pisoId: 'p1', recs: {} }));
  // ventana vencida: cerrado otra vez
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'meta/project'), { rstHasta: Date.now() - 1000 }); });
  await assertFails(setDoc(doc(user(OWNER), `daily/${PAS}_p1`), { date: PAS, pisoId: 'p1', recs: {} }));
});
test('PER-1: el SC y el capataz escriben su cierre (live.close) solo hasta su hora de corte de ese día', async () => {
  const AY = limaDay(-1);
  // ayer: aunque el registro estuviera abierto (ventana de restauración no aplica al SC), el corte del SC ya pasó
  await assertFails(setDoc(doc(user('sc@obra.pe'), `live/${AY}_x4`), { date: AY, actId: 'x4', sc: 'c-gabel', close: { status: 'ok', t: 1 } }));
  await assertFails(setDoc(doc(cap('cap1'), `live/${AY}_x4`), { date: AY, actId: 'x4', sc: 'c-gabel', close: { status: 'no', cnc: 'Clima' } }));
  // un día que no llega a su corte: sí (y sin tocar el cierre, el SC sigue reportando «Detenido» hasta el Cierre del ingeniero)
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), `live/${DV}_x4`), { date: DV, actId: 'x4', sc: 'c-gabel', close: { status: 'ok' } }));
  await assertSucceeds(updateDoc(doc(user('sc@obra.pe'), `live/${DV}_x4`), { st: 'stop', mot: 'Materiales', sc: 'c-gabel' }));
});

// Hitos de inicio y fin (oct 2026): admin, editores y el área Planificación los crean y editan; todos los de LPS los ven
test('hitos: admin, editores y Planificación los gestionan; el resto solo los ve', async () => {
  const H = { n: 'Llegan las UMA', tipo: 'ini', d: '2099-11-12', d0: '2099-11-12', piso: '', h: [], st: 'open' };
  for (const who of [OWNER, 'editor@obra.pe', 'plan@obra.pe', 'cproy@obra.pe']) await assertSucceeds(setDoc(doc(user(who), 'hitos/h-' + who.replace(/\W/g, '')), H)); // «Control de proyecto» = Planificación (25-10-2026)
  for (const who of ['campo@obra.pe', 'sc@obra.pe', 'lector@obra.pe', 'ot@obra.pe', 'calidad@obra.pe', 'planner@obra.pe']) await assertFails(setDoc(doc(user(who), 'hitos/h-x'), H));
  await assertSucceeds(updateDoc(doc(user('plan@obra.pe'), 'hitos/h-editorobrape'), { d: '2099-11-19' }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'hitos/h-mal'), { ...H, tipo: 'otro' }));
  await assertFails(deleteDoc(doc(user('plan@obra.pe'), 'hitos/h-planobrape')));
  for (const who of ['sc@obra.pe', 'lector@obra.pe', 'ot@obra.pe']) await assertSucceeds(getDoc(doc(user(who), 'hitos/h-planobrape')));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), 'hitos/h-planobrape')));
  // el área Planificación no edita el lookahead
  await assertFails(setDoc(doc(user('plan@obra.pe'), 'acts/x-plan'), { name: 'x', ambId: 'a1', sc: 'c1', days: [] }));
});

// Comentarios del planner en el Lookahead (oct 2026): conversación interna de Control de proyecto, editores y administrador
test('lkcom: Control de proyecto, editores y admin comentan; nadie más los lee ni escribe', async () => {
  const C = (by) => ({ k: 'act', ref: 'x1', piso: 'p1', an: 'A-1 · Pintura', d: '', txt: 'Termina después del hito', by, bn: by, t: 1, st: 'open', r: [] });
  await assertSucceeds(setDoc(doc(user('cproy@obra.pe'), 'lkcom/c1'), C('cproy@obra.pe')));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'lkcom/c2'), C('editor@obra.pe')));
  await assertSucceeds(setDoc(doc(user(OWNER), 'lkcom/c3'), C(OWNER)));
  // a nombre de otro, ya resuelto, con respuestas o con destino inválido: no
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'lkcom/m1'), C('cproy@obra.pe')));
  await assertFails(setDoc(doc(user('cproy@obra.pe'), 'lkcom/m2'), { ...C('cproy@obra.pe'), st: 'done' }));
  await assertFails(setDoc(doc(user('cproy@obra.pe'), 'lkcom/m3'), { ...C('cproy@obra.pe'), k: 'otro' }));
  await assertFails(setDoc(doc(user('cproy@obra.pe'), 'lkcom/m4'), { ...C('cproy@obra.pe'), txt: '' }));
  // los demás roles no crean ni leen
  for (const who of ['campo@obra.pe', 'sc@obra.pe', 'lector@obra.pe', 'ot@obra.pe', 'calidad@obra.pe', 'tcos@obra.pe']) {
    await assertFails(setDoc(doc(user(who), 'lkcom/x-' + who.replace(/\W/g, '')), C(who)));
    await assertFails(getDoc(doc(user(who), 'lkcom/c1')));
  }
  for (const who of [OWNER, 'editor@obra.pe', 'plan@obra.pe', 'cproy@obra.pe']) await assertSucceeds(getDoc(doc(user(who), 'lkcom/c1')));
  // responder, resolver y reabrir
  const R1 = [{ by: 'editor@obra.pe', n: 'Editor', txt: 'Lo adelanto un día', t: 2 }];
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'lkcom/c1'), { r: R1 }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'lkcom/c1'), { st: 'done', rs: { by: 'editor@obra.pe', n: 'Editor', t: 3 } }));
  await assertSucceeds(updateDoc(doc(user('cproy@obra.pe'), 'lkcom/c1'), { st: 'open', rs: null }));
  // no se quitan respuestas, no cambia el destino ni el autor, y solo el autor corrige su texto
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'lkcom/c1'), { r: [] }));
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'lkcom/c1'), { ref: 'x2' }));
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'lkcom/c1'), { by: 'editor@obra.pe' }));
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'lkcom/c1'), { txt: 'Otro texto' }));
  await assertSucceeds(updateDoc(doc(user('cproy@obra.pe'), 'lkcom/c1'), { txt: 'Termina después del hito de la sala' }));
  await assertFails(updateDoc(doc(user('sc@obra.pe'), 'lkcom/c1'), { st: 'done' }));
  // archivar sí; borrar, solo el administrador
  await assertSucceeds(updateDoc(doc(user('cproy@obra.pe'), 'lkcom/c1'), { arch: { t: 4, by: 'cproy@obra.pe', n: 'CP' } }));
  await assertFails(deleteDoc(doc(user('cproy@obra.pe'), 'lkcom/c2')));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'lkcom/c3')));
});

// Notas de una restricción (12-12-2026): cada nota es un documento; no se editan, el autor las quita (arch); el SC solo en lo suyo
test('rnota: notas de restricciones por rol; no se editan, se quitan; el SC solo en lo de su partida', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, 'restr/r-otro'), { actId: 'x9', sc: 'c-otro', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await setDoc(doc(db, 'restr/r-resp'), { actId: 'x9', sc: 'c-otro', respSc: 'c-gabel', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await setDoc(doc(db, 'restr/r-libre'), { actId: '', grp: 'area', area: 'OT', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await setDoc(doc(db, 'members/scx@obra.pe'), { role: 'sc', name: 'SC sin partida' });
    await setDoc(doc(db, 'cs_acts/cx1'), { name: 'Vaciado', sc: 'c-gabel', ambId: 'a1' });
    await setDoc(doc(db, 'cs_restr/cr1'), { actId: 'cx1', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await setDoc(doc(db, 'cs_restr/cr2'), { actId: '', sc: 'c-gabel', by: 'editor@obra.pe', status: 'pend', freed: '' });
    await setDoc(doc(db, 'cs_restr/cr3'), { actId: 'x9', sc: 'c-otro', by: 'editor@obra.pe', status: 'pend', freed: '' });
  });
  const N = (by, rid = 'r-ed') => ({ rid, txt: 'Llamé al proveedor, confirma el jueves', by, n: by, t: 1 });
  // admin, editor, campo y las áreas anotan en cualquiera
  await assertSucceeds(setDoc(doc(user(OWNER), 'rnota/n1'), N(OWNER)));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'rnota/n2'), N('editor@obra.pe', 'r-otro')));
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'rnota/n3'), N('campo@obra.pe', 'r-libre')));
  await assertSucceeds(setDoc(doc(user('ot@obra.pe'), 'rnota/n4'), N('ot@obra.pe', 'r-cal')));
  // el SC: de su partida (sc, actividad suya, a su cargo o registrada por él), no en otras
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'rnota/s1'), N('sc@obra.pe', 'r-ed')));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'rnota/s2'), N('sc@obra.pe', 'r-ot')));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'rnota/s3'), N('sc@obra.pe', 'r-resp')));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'rnota/s4'), N('sc@obra.pe', 'r-sc')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'rnota/s5'), N('sc@obra.pe', 'r-otro')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'rnota/s6'), N('sc@obra.pe', 'r-libre')));
  // un SC sin partida asignada no anota en ninguna (antes '' coincidía con toda restricción sin respSc)
  await assertFails(setDoc(doc(user('scx@obra.pe'), 'rnota/x1'), N('scx@obra.pe', 'r-otro')));
  await assertFails(setDoc(doc(user('scx@obra.pe'), 'rnota/x2'), N('scx@obra.pe', 'r-libre')));
  // en Casco el SC también anota en lo suyo (las reglas están cerca del límite de expresiones) y no en lo ajeno
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'cs_rnota/c1'), N('sc@obra.pe', 'cr1')));
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'cs_rnota/c2'), N('sc@obra.pe', 'cr2')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'cs_rnota/c3'), N('sc@obra.pe', 'cr3')));
  await assertSucceeds(setDoc(doc(user('ot@obra.pe'), 'cs_rnota/c4'), N('ot@obra.pe', 'cr3')));
  // fecha en el futuro (quedaría «última» para siempre) o nombre larguísimo: no
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/m5'), { ...N('editor@obra.pe'), t: Date.now() + 864e5 }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/m6'), { ...N('editor@obra.pe'), n: 'x'.repeat(81) }));
  // lector, veedor, capataz y tareo no anotan; a nombre de otro, vacía, de una restricción que no existe o con campos extra: no
  for (const who of ['lector@obra.pe', 'veedor@obra.pe', 'tcos@obra.pe']) await assertFails(setDoc(doc(user(who), 'rnota/x-' + who.replace(/\W/g, '')), N(who)));
  await assertFails(setDoc(doc(cap('u_cap1'), 'rnota/x-cap'), N('u_u_cap1')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/m1'), N('campo@obra.pe')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/m2'), { ...N('editor@obra.pe'), txt: '' }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/m3'), N('editor@obra.pe', 'no-existe')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/m4'), { ...N('editor@obra.pe'), arch: { t: 1 } }));
  // las leen todos los de LPS; no quien solo es de tareo
  for (const who of ['lector@obra.pe', 'sc@obra.pe', 'veedor@obra.pe', 'ot@obra.pe']) await assertSucceeds(getDoc(doc(user(who), 'rnota/n1')));
  await assertFails(getDoc(doc(user('tcos@obra.pe'), 'rnota/n1')));
  // no se editan; el autor (o el administrador) la quita con arch; borrar, solo el administrador
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'rnota/n2'), { txt: 'Otro texto' }));
  await assertFails(updateDoc(doc(user('campo@obra.pe'), 'rnota/n2'), { arch: { t: 2, by: 'campo@obra.pe', n: 'Campo' } }));
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'rnota/n2'), { arch: { t: 2, by: 'campo@obra.pe', n: 'Editor' } }));
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'rnota/n2'), { arch: { t: 2, by: 'editor@obra.pe', n: 'Editor', x: 'y' } }));
  await assertSucceeds(updateDoc(doc(user('editor@obra.pe'), 'rnota/n2'), { arch: { t: 2, by: 'editor@obra.pe', n: 'Editor' } }));
  // ya quitada: el autor no vuelve a escribir arch (no pisa al administrador)
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'rnota/n2'), { arch: { t: 3, by: 'editor@obra.pe', n: 'Editor' } }));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'rnota/n3'), { arch: { t: 2, by: OWNER, n: 'Dueño' } }));
  // el administrador carga notas de otros (respaldo), también ya quitadas; nadie más
  await assertSucceeds(setDoc(doc(user(OWNER), 'rnota/b1'), { ...N('campo@obra.pe'), arch: { t: 3, by: 'campo@obra.pe', n: 'Campo' } }));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'rnota/b2'), { ...N('editor@obra.pe'), arch: { t: 3 } }));
  await assertFails(deleteDoc(doc(user('editor@obra.pe'), 'rnota/n4')));
  await assertSucceeds(deleteDoc(doc(user(OWNER), 'rnota/n4')));
});

// Revisión de flujos por ambiente (oct 2026): la escriben el SC (de su partida) y los ingenieros; todos la ven
test('revisión de flujos: el SC solo la de su partida; ingenieros todas; no se borra', async () => {
  const R = sc => ({ n: 59, amb: 'a1', sc, pid: 'p1', f: { mat: 'ok' }, st: 'ok', by: 'x', t: 1 });
  await assertSucceeds(setDoc(doc(user('sc@obra.pe'), 'frev/59_a1_c-gabel'), R('c-gabel')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'frev/59_a1_c-otro'), R('c-otro')));
  for (const who of ['editor@obra.pe', 'campo@obra.pe', OWNER]) await assertSucceeds(setDoc(doc(user(who), 'frev/59_a2_c-otro'), R('c-otro')));
  for (const who of ['lector@obra.pe', 'ot@obra.pe']) await assertFails(setDoc(doc(user(who), 'frev/59_a3_c-otro'), R('c-otro')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'frev/59_a4_c-otro'), { ...R('c-otro'), f: 'mal' }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'frev/59_a1_c-gabel')));
  await assertFails(deleteDoc(doc(user('editor@obra.pe'), 'frev/59_a1_c-gabel')));
});

/* Módulos por rol (meta/mods, Equipo › Módulos): las reglas exigen el módulo encendido para el rol, no solo la interfaz */
test('módulos por rol: Avance apagado no se lee ni se escribe; el administrador siempre; se enciende por rol', async () => {
  const seed = async mods => env.withSecurityRulesDisabled(async c => { const db = c.firestore();
    if (mods === null) await deleteDoc(doc(db, 'meta/mods')); else await setDoc(doc(db, 'meta/mods'), mods);
    await setDoc(doc(db, 'avp/p1'), { v: 2, nom: 'Mobiliario' }); await setDoc(doc(db, 'avm/p1_n1'), { p: 'p1', piso: 'n1', r: {} });
    await setDoc(doc(db, 'ava/p1_n1_2099-01-05'), { p: 'p1', piso: 'n1', w: '2099-01-05', c: {}, log: [] }); });
  const ed = user('editor@obra.pe'), ca = user('campo@obra.pe'), le = user('lector@obra.pe');
  const cel = { p: 'p1', piso: 'n1', w: '2099-01-05', c: { '2099-01-05': { r1: { _: 1 } } }, log: [{ d: '2099-01-05', r: 'r1', e: '_', q: 1 }] };
  // sin el documento (como una obra que aún no decide): apagado para todos menos el administrador
  for (const mods of [null, {}, { ava: [] }, { cas: ['editor'] }]) {
    await seed(mods);
    await assertFails(getDoc(doc(ed, 'avp/p1'))); await assertFails(getDocs(collection(ed, 'avp'))); await assertFails(getDoc(doc(le, 'avm/p1_n1'))); await assertFails(getDoc(doc(ca, 'ava/p1_n1_2099-01-05')));
    await assertFails(setDoc(doc(ed, 'avp/p2'), { v: 2, nom: 'Pintura' })); await assertFails(setDoc(doc(ed, 'avm/p1_n1'), { p: 'p1', piso: 'n1', r: { r1: { desc: 'x' } } }));
    await assertFails(setDoc(doc(ca, 'ava/p1_n1_2099-01-05'), cel));
    await assertSucceeds(getDoc(doc(user(OWNER), 'avp/p1'))); await assertSucceeds(setDoc(doc(user(OWNER), 'avp/p3'), { v: 2, nom: 'Enchape' }));
  }
  // encendido para editor y campo: cada uno hace lo de su rol; el lector sigue sin verlo
  await seed({ ava: ['editor', 'campo'] });
  await assertSucceeds(getDoc(doc(ed, 'avp/p1'))); await assertSucceeds(getDocs(collection(ed, 'avp'))); await assertSucceeds(setDoc(doc(ed, 'avp/p2'), { v: 2, nom: 'Pintura' }));
  await assertSucceeds(getDoc(doc(ca, 'avm/p1_n1'))); await assertSucceeds(setDoc(doc(ca, 'ava/p1_n1_2099-01-05'), cel));
  await assertFails(setDoc(doc(ca, 'avp/p4'), { v: 2, nom: 'x' }));          // campo sigue sin crear partidas
  await assertFails(getDoc(doc(le, 'avp/p1'))); await assertFails(getDoc(doc(le, 'ava/p1_n1_2099-01-05')));
  // un lote grande como el de «Importar» (1 partida + una hoja por piso) no choca con el límite de consultas por regla
  await seed({ ava: ['editor'] });
  { const b = writeBatch(ed); b.set(doc(ed, 'avp/p9'), { v: 2, nom: 'Lote' }); for (let i = 0; i < 15; i++) b.set(doc(ed, 'avm/p9_n' + i), { p: 'p9', piso: 'n' + i, r: { r1: { desc: 'x', q: 1 } } }, { merge: true }); await assertSucceeds(b.commit()); }
  // el capataz y un rol sin casilla (área) no entran; planner (retirado) cuenta como lector
  await assertFails(getDoc(doc(user('ot@obra.pe'), 'avp/p1')));
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'members/pl@obra.pe'), { role: 'planner', name: 'Planner' }); });
  await assertFails(getDoc(doc(user('pl@obra.pe'), 'avp/p1'))); await seed({ ava: ['lector'] }); await assertSucceeds(getDoc(doc(user('pl@obra.pe'), 'avp/p1'))); await assertSucceeds(getDoc(doc(le, 'avp/p1')));
  // Last Planner no depende de esto
  await seed(null); await assertSucceeds(getDoc(doc(le, 'meta/project'))); await assertSucceeds(getDocs(collection(ed, 'pisos')));
});
test('módulos por rol: Casco apagado no se puede leer; encendido para un rol, ese rol sí', async () => {
  const seed = async mods => env.withSecurityRulesDisabled(async c => { const db = c.firestore();
    if (mods === null) await deleteDoc(doc(db, 'meta/mods')); else await setDoc(doc(db, 'meta/mods'), mods);
    await setDoc(doc(db, 'cs_meta/project'), { name: 'Casco' }); await setDoc(doc(db, 'cs_acts/k1'), { name: 'Encofrado', sc: 'c-casa', ambId: 'n1-e1', days: [] }); });
  const ed = user('editor@obra.pe'), le = user('lector@obra.pe');
  for (const mods of [null, {}, { ava: ['editor'] }]) {
    await seed(mods);
    await assertFails(getDoc(doc(ed, 'cs_meta/project'))); await assertFails(getDocs(collection(ed, 'cs_acts'))); await assertFails(getDoc(doc(le, 'cs_acts/k1')));
    await assertSucceeds(getDoc(doc(user(OWNER), 'cs_meta/project'))); await assertSucceeds(getDocs(collection(user(OWNER), 'cs_acts')));
  }
  await seed({ cas: ['editor'] });
  await assertSucceeds(getDoc(doc(ed, 'cs_meta/project'))); await assertSucceeds(getDocs(collection(ed, 'cs_acts'))); await assertFails(getDoc(doc(le, 'cs_acts/k1')));
  // los nombres de los niveles (cs_pisos) sí se leen sin Casco: el módulo Planos clasifica con ellos; nada más de Casco
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'cs_pisos/n1'), { name: 'Nivel 1', order: 1 }); });
  await seed(null); await assertSucceeds(getDocs(collection(le, 'cs_pisos'))); await assertFails(getDocs(collection(le, 'cs_acts'))); await assertFails(getDoc(doc(le, 'cs_sectors/s1')));
  // Last Planner no cambia con Casco apagado
  await seed(null); await assertSucceeds(getDocs(collection(ed, 'acts'))); await assertSucceeds(getDoc(doc(le, 'meta/project')));
});

/* Módulo Casco (docs/ia/casco.md): las reglas de cs_ son la copia generada de las de Last Planner (scripts/reglas-casco.mjs) */
test('casco: el editor edita cs_acts y cs_mcat; SC y lector no; quien no está en el equipo no lee', async () => {
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), 'cs_acts/k1'), { name: 'Encofrado de losa', sc: 'c-casa', ambId: 'n1-e1', days: ['2099-10-01'] }); });
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'cs_acts/k2'), { name: 'Acero de losa', sc: 'c-sc', ambId: 'n1-e1', days: [] }));
  await assertSucceeds(updateDoc(doc(user(OWNER), 'cs_acts/k1'), { days: ['2099-10-02'] }));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'cs_mcat/k-AV'), { name: 'Acero de verticales', grp: 'E', tr: 1 }));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'cs_ksec/v1'), { n: 'Versión 1', grp: 'E', k: 4 }));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'cs_kfr/fr1'), { name: 'Frente A', code: 'A', cua: { 'k-AV': 6 } }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'cs_kfr/fr2'), { name: 'Frente B' }));
  /* Metrados (casco-met.js): planilla, tipos y parámetros en cs_kmet; editan admin y editores */
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'cs_kmet/tipos'), { L: [{ id: 'kt1', cl: 'vig', cod: 'V-101' }] }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'cs_kmet/n_n1'), { rows: [{ id: 'kr1', sec: 'n1-e1', t: 'kt1', lu: '5.35' }] }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'cs_kmet/tipos')));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'cs_kmet/par'), { lv: 9 }));
  await assertFails(setDoc(doc(user('lector@obra.pe'), 'cs_kmet/par'), { lv: 9 }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'cs_acts/k3'), { name: 'x', sc: 'c-gabel', ambId: 'n1-e1' }));
  await assertFails(setDoc(doc(user('lector@obra.pe'), 'cs_acts/k3'), { name: 'x' }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'cs_acts/k1')));
  await assertFails(getDoc(doc(user('nadie@obra.pe'), 'cs_acts/k1')));
  await assertFails(setDoc(doc(user('editor@obra.pe'), 'cs_cualquiera/x'), { a: 1 }));
});
test('casco: cs_meta/project y cs_pisos los crea el administrador; el editor no cambia las horas de corte', async () => {
  await assertSucceeds(setDoc(doc(user(OWNER), 'cs_meta/project'), { name: 'Obra · Casco', casco: true, closeCutHH: '17:00' }));
  await assertSucceeds(setDoc(doc(user(OWNER), 'cs_pisos/n1'), { name: 'Nivel 1', code: 'N1', tc: 'T1', pc: 'P1', order: 1 }));
  await assertFails(updateDoc(doc(user('editor@obra.pe'), 'cs_meta/project'), { closeCutHH: '18:00' }));
  await assertSucceeds(getDoc(doc(user('editor@obra.pe'), 'cs_meta/project')));
});
test('casco: el registro diario y los reportes en vivo de Casco siguen las reglas de Last Planner', async () => {
  await env.withSecurityRulesDisabled(async c => { const d = c.firestore(); await setDoc(doc(d, 'cs_acts/k1'), { name: 'Encofrado de losa', sc: 'c-gabel', ambId: 'n1-e1' }); });
  await assertSucceeds(setDoc(doc(user('campo@obra.pe'), 'cs_daily/' + DV + '_n1'), { date: DV, pisoId: 'n1', recs: {}, extra: {} }));
  await assertFails(setDoc(doc(user('lector@obra.pe'), 'cs_daily/' + DV + '_n1'), { date: DV, pisoId: 'n1', recs: {}, extra: {} }));
  await assertSucceeds(getDoc(doc(user('lector@obra.pe'), 'cs_daily/' + DV + '_n1')));
});
test('casco: la entrega de un sector se publica como hito de Last Planner (colección compartida de hitos sin prefijo)', async () => {
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'hitos/cs_k1'), { n: 'Entrega de Casco · P1 A1', tipo: 'ini', d: '2099-11-02', piso: 'p1', cs: true }));
  await assertSucceeds(setDoc(doc(user('editor@obra.pe'), 'cs_hitos/h1'), { n: 'Hito de casco', tipo: 'fin', d: '2099-11-02' }));
  await assertFails(setDoc(doc(user('sc@obra.pe'), 'hitos/cs_k2'), { n: 'x', tipo: 'ini', d: '2099-11-02' }));
});

test('avance: partidas y metrado los escriben admin y editores; campo solo «Llegó» y el avance diario; nadie borra', async () => {
  const P = { nom: 'Pintura', und: 'm²', et: [{ id: 'e1', nom: 'Empaste', peso: 100 }], items: {} };
  const ed = user('editor@obra.pe'), ca = user('campo@obra.pe'), sc = user('sc@obra.pe'), le = user('lector@obra.pe');
  await assertSucceeds(setDoc(doc(ed, 'avp/a1'), P));
  await assertFails(setDoc(doc(ca, 'avp/a2'), P));
  await assertFails(setDoc(doc(ed, 'avp/a3'), { v: 2, nom: '' }));
  await assertSucceeds(setDoc(doc(ed, 'avp/a4'), { v: 2, nom: 'Enchape', d0: '2099-10-01', d1: '2099-12-01' }));
  await assertFails(deleteDoc(doc(ed, 'avp/a1')));
  await assertSucceeds(getDoc(doc(le, 'avp/a1')));
  await assertSucceeds(getDocs(query(collection(sc, 'avm'), where('p', '==', 'a1'))));
  // metrado
  const M = { p: 'a1', piso: 'p1', r: { r1: { it: 'i1', amb: 'x', ub: '', q: 100 } } };
  await assertFails(setDoc(doc(ca, 'avm/a1_p1'), M));
  await assertFails(setDoc(doc(ed, 'avm/otro'), M));                       // el id debe calzar con partida y piso
  await assertSucceeds(setDoc(doc(ed, 'avm/a1_p1'), M));
  await assertSucceeds(setDoc(doc(ca, 'avm/a1_p1'), { p: 'a1', piso: 'p1', ll: { r1: 40 }, by: 'campo@obra.pe', t: 1 }, { merge: true }));
  await assertFails(setDoc(doc(ca, 'avm/a1_p1'), { r: { r1: { q: 5 } } }, { merge: true }));   // campo no cambia el metrado
  await assertFails(setDoc(doc(sc, 'avm/a1_p1'), { ll: { r1: 1 } }, { merge: true }));
  await assertSucceeds(setDoc(doc(ed, 'avm/a1_p1'), { r: { r1: { q: 120 } } }, { merge: true }));
  await assertFails(deleteDoc(doc(ed, 'avm/a1_p1')));
  // avance diario: cada celda con su entrada de historial
  const cell = (d, q, by) => ({ p: 'a1', piso: 'p1', w: '2099-10-05', c: { [d]: { r1: { e1: q } } }, log: arrayUnion({ d, r: 'r1', e: 'e1', q, a: 0, by, t: q }), by, t: 1 });
  await assertSucceeds(setDoc(doc(ca, 'ava/a1_p1_2099-10-05'), cell('2099-10-05', 10, 'campo@obra.pe'), { merge: true }));
  await assertSucceeds(setDoc(doc(ed, 'ava/a1_p1_2099-10-05'), cell('2099-10-06', 20, 'editor@obra.pe'), { merge: true }));
  const got = (await getDoc(doc(ed, 'ava/a1_p1_2099-10-05'))).data();
  assert.deepStrictEqual(got.c, { '2099-10-05': { r1: { e1: 10 } }, '2099-10-06': { r1: { e1: 20 } } });   // dos personas, celdas distintas: no se pisan
  assert.strictEqual(got.log.length, 2);
  await assertFails(updateDoc(doc(ca, 'ava/a1_p1_2099-10-05'), { log: [] }));          // el historial no se acorta
  await assertFails(setDoc(doc(ca, 'ava/a1_p1_2099-10-12'), cell('2099-10-12', 1, 'x')));   // el id debe calzar con la semana
  await assertFails(setDoc(doc(sc, 'ava/a1_p1_2099-10-05'), cell('2099-10-07', 5, 'sc@obra.pe'), { merge: true }));
  await assertFails(setDoc(doc(le, 'ava/a1_p1_2099-10-05'), cell('2099-10-07', 5, 'lector@obra.pe'), { merge: true }));
  await assertFails(deleteDoc(doc(ed, 'ava/a1_p1_2099-10-05')));
});
