"use strict";
/* LPS 911 · Restricciones › Reunión: las mismas restricciones recorridas por subcontratista (él expone las suyas) para evaluar
   cada una con un toque: se levantó, sigue pendiente (con compromiso) o se delega. Guarda en la restricción el historial del
   compromiso (`clog`) y la evaluación del día (`rev`); «Acuerdos» junta lo evaluado hoy y lo comparte como imagen.
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales.
   Detalle en docs/ia/restricciones.md «Reunión». */

let RRU=null;
const RRU_K={lib:'Se levantó',pend:'Sigue pendiente',del:'Delegada'},RRU_O={lib:0,pend:1,del:2};
const rruCan=()=>!!me&&!SCK()&&me.role!=='capataz';
function rruStart(){if(!rruCan())return;RRU={sc:null,scope:'sem',view:'sc',ask:null,zoom:1,foc:null,plan:innerWidth>=1100,ph:null,who:null};requestRender()}
function rruStop(){RRU=null;requestRender()}

/* ---------- historial del compromiso (también lo llena la lista de Restricciones) ---------- */
/* veces que se cambió una fecha de compromiso que ya estaba puesta */
const rCompMoves=r=>((r&&r.clog)||[]).filter(e=>e&&e.k==='comp'&&e.de&&e.a).length;
const rMovTxt=n=>'Compromiso movido '+(n===1?'1 vez':n+' veces');
/* anota en `n.clog` lo que cambia entre r y n: fecha de compromiso y responsable (se guardan las últimas 30) */
function rLogged(r,n,t){const L=[];const w={t:t||NOW(),by:me.email,n:me.name||me.email};
  if((r.comp||'')!==(n.comp||''))L.push({...w,k:'comp',de:r.comp||'',a:n.comp||''});
  const a=rRespN(r),b=rRespN(n);if(fold(a)!==fold(b))L.push({...w,k:'resp',de:a,a:b});
  if(L.length)n.clog=[...(r.clog||[]),...L].slice(-30);return n}

/* ---------- notas de la restricción (12-12-2026, pedido del dueño) ----------
   Hilo de notas libres con fecha y autor («llamé al proveedor, confirma el jueves»). Colección propia `rnota/{id}`
   {rid, txt, by, n, t, arch?}: cada nota es un documento, así dos notas a la vez no se pisan (clog se guarda entero) y Deshacer un
   cambio de la restricción no las toca. No se editan; el autor o el administrador la quitan (arch, no se borra). Las agregan admin,
   editor, campo y las áreas; el SC en lo de su partida (las reglas dicen lo mismo). La última se ve debajo de la restricción
   (reunión, lista, Acuerdos, imagen y Excel); tocarla abre el hilo. */
const RNOTA=new Map();let rnotaUn=null,RNV=0,RNX={k:-1,m:null},RN_ANCH=null,RN_RID='';
function ensureRnota(){if(typeof db==='undefined'||!db||rnotaUn||!me||(typeof TAR_ONLY==='function'&&TAR_ONLY()))return;
  rnotaUn=fcol('rnota').onSnapshot(sn=>{RNOTA.clear();sn.docs.forEach(d=>RNOTA.set(d.id,{...d.data(),id:d.id}));RNV++;if(U.tab==='restr')requestRender()},
    e=>{console.warn('rnota',e&&e.code);rnotaUn=null})}
const rnMe=()=>String(me&&me.email||'').toLowerCase();
/** notas vigentes de una restricción, de la más antigua a la más reciente (índice rehecho solo si cambian las notas) */
function rnOf(rid){if(RNX.k!==RNV){const m=new Map();for(const n of RNOTA.values()){if(n.arch||!n.rid)continue;const L=m.get(n.rid);if(L)L.push(n);else m.set(n.rid,[n])}
    for(const L of m.values())L.sort((a,b)=>(a.t||0)-(b.t||0));RNX={k:RNV,m}}return RNX.m.get(rid)||[]}
const rnLast=rid=>{const L=rnOf(rid);return L[L.length-1]||null};
/* una fecha imposible (escrita a mano en la base) no debe romper la pantalla: ldt lanzaría RangeError */
const rnWhen=t=>{const v=+t;return v>0&&v<8.64e15?fmtD(ldt(v))+' '+hhmm(v):''};
/** texto de la última nota para los exportes: «dd/mm hh:mm · Autor: texto» */
const rnLastTxt=rid=>{const n=rnLast(rid);return n?rnWhen(n.t)+' · '+(n.n||n.by||'')+': '+n.txt:''};
/** ¿puede agregar notas a esta restricción? (lo mismo que las reglas) */
function rnCan(r){if(!me||!r)return false;if(canDaily||AREA())return true;if(!SCK())return false;const M=myScsI();const x=S.act.get(r.actId);
  return M.includes(r.sc)||M.includes(r.respSc)||r.by===me.email||(!!x&&M.includes(x.sc))}
const rnCanArch=n=>!!me&&(isAdmin||n.by===rnMe());
/** línea bajo la restricción: la última nota (o «Agregar nota»); tocarla abre el hilo */
function rnLine(r){const L=rnOf(r.id);const n=L[L.length-1];
  if(!n)return rnCan(r)?`<button type="button" class="rnl rnl0" data-rnota="${esc(r.id)}" title="Agregar una nota a esta restricción">💬 Agregar nota</button>`:'';
  return`<button type="button" class="rnl" data-rnota="${esc(r.id)}" title="Ver todas las notas${rnCan(r)?' y agregar otra':''}"><span class="rnlt">💬 ${esc(n.txt)}</span><small>${esc(n.n||n.by||'')} · ${rnWhen(n.t)}${L.length>1?' · '+L.length+' notas':''}</small></button>`}
function rnOpen(anchor,rid){const r=S.res.get(rid);if(!r)return;ensureRnota();RN_ANCH=anchor;RN_RID=rid;const L=rnOf(rid);const can=rnCan(r);const x=S.act.get(r.actId);
  const H={add:()=>rnAdd(rid)};L.forEach(n=>{H['ar_'+n.id]=()=>rnArch(n.id)});
  openPop(anchor,`<div class="rnw"><div class="rnh">💬 Notas · ${esc(x?x.name:r.desc||'Restricción')}</div>
    ${L.length?`<div class="rnls">${L.map(n=>`<div class="rnn"><div class="rnm"><b>${esc(n.n||n.by||'')}</b><span>${rnWhen(n.t)}</span>${rnCanArch(n)?`<button type="button" class="rnx" data-do="ar_${esc(n.id)}" title="Quitar la nota (queda guardada, no se borra)" aria-label="Quitar nota">×</button>`:''}</div><div class="rntx">${esc(n.txt)}</div></div>`).join('')}</div>`:'<div class="rne">Todavía no hay notas.</div>'}
    ${can?`<div class="rnf"><textarea id="rnin" rows="2" maxlength="1000" placeholder="Escribe una nota (p. ej. llamé al proveedor, confirma el jueves)…" aria-label="Nueva nota"></textarea><button type="button" class="ib pri rnadd" data-do="add">Agregar nota</button></div>`:''}</div>`,H);
  const ls=pop.querySelector('.rnls');if(ls)ls.scrollTop=ls.scrollHeight;
  const ta=$('#rnin');if(ta){ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();const b=pop.querySelector('[data-do="add"]');if(b)b.click()}});setTimeout(()=>ta.focus(),0)}}
const rnReopen=rid=>setTimeout(()=>{const a=RN_ANCH&&RN_ANCH.isConnected?RN_ANCH:$(`[data-rnota="${rid}"]`);if(a&&U.tab==='restr')rnOpen(a,rid)},80);
function rnErr(e){toast('No se pudo guardar la nota: '+(e&&e.code==='permission-denied'?'no tienes permiso (o faltan publicar las reglas nuevas)':(e&&(e.code||e.message))||'error'))}
function rnAdd(rid){const r=S.res.get(rid);if(!r||!rnCan(r))return;const txt=(($('#rnin')||{}).value||'').trim().slice(0,1000);
  if(!txt){toast('Escribe la nota.');rnReopen(rid);return}
  const ref=fcol('rnota').doc();const d={rid,txt,by:rnMe(),n:String(me.name||me.email||'').slice(0,80),t:NOW()};
  RNOTA.set(ref.id,{...d,id:ref.id});RNV++;requestRender();
  ref.set(d).then(()=>toast('Nota guardada')).catch(e=>{RNOTA.delete(ref.id);RNV++;requestRender();rnErr(e)});rnReopen(rid)}
async function rnArch(id){const n=RNOTA.get(id);if(!n||!rnCanArch(n))return;
  if(!await uiAsk({title:'¿Quitar esta nota?',text:'Deja de verse en la restricción. Queda guardada en la base (no se borra).',ok:'Quitar',tone:'warn'})){rnReopen(n.rid);return}
  const a={t:NOW(),by:rnMe(),n:String(me.name||me.email||'').slice(0,80)};RNOTA.set(id,{...n,arch:a});RNV++;requestRender();
  fcol('rnota').doc(id).update({arch:a}).then(()=>toast('Nota quitada')).catch(e=>{RNOTA.set(id,n);RNV++;requestRender();rnErr(e)});rnReopen(n.rid)}

/* ---------- qué se ve en la reunión ---------- */
const rruSc=r=>r.sc||((S.act.get(r.actId)||{}).sc)||'';
const rruScN=k=>k?conOf(k).name:'Sin subcontratista';
const rruEv=r=>r&&r.rev&&r.rev.d===todayIso()?r.rev:null;
/* responsable antes de una delegación de hoy (o null) */
const rruPrevN=r=>{const e=rruEv(r);if(!e||e.k!=='del'||!e.prev)return null;const p=e.prev;return(p.respSc&&conHas(p.respSc)?conOf(p.respSc).name:p.resp)||''};
/* con el filtro «La levanta» puesto, Acuerdos y su imagen lo dicen (no parezca el acta completa) */
const rruWhoTxt=()=>{if(!RRU||RRU.who==null)return'';let n='';for(const x of rruList()){if(fold(rRespN(x)||'')===RRU.who){n=rRespN(x);break}const p=rruPrevN(x);if(p!=null&&fold(p)===RRU.who)n=p}return' · La levanta: '+(n||'sin responsable')};
/* pendientes a la vista (mismo alcance que la lista: rol y piso) más las que se evaluaron hoy, aunque ya estén liberadas */
function rruList(){return restrInScope().filter(r=>!rArch(r)&&(r.status!=='lib'||rruEv(r)))}
const rruDd=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const rruDn=n=>n===1?'1 día':n+' días';
/* urgencia: 0 vencida · 1 frena esta semana · 2 el compromiso llega tarde · 3 con holgura */
function rruUrg(r,today,wkEnd){const x=S.act.get(r.actId);const ds=x?(x.days||[]).slice().sort():[];const ini=ds[0]||'';const next=ds.find(d=>d>=today)||'';const need=r.need||'';
  if(need&&need<today)return{u:0,t:'Vencida hace '+rruDn(rruDd(need,today))+(ini&&ini<=today?' · actividad programada desde el '+fmtD(ini):'')};
  if(actVenc(r.actId))return{u:0,t:'Actividad no ejecutada · sus días ya pasaron'};
  if(next&&next<=wkEnd){const n=rruDd(today,next);return{u:1,t:(ini<today?'Programada ':'Arranca ')+(n===0?'hoy':n===1?'mañana':'en '+rruDn(n))+' · '+fmtD(next)}}
  if(need&&need<=wkEnd){const n=rruDd(today,need);return{u:1,t:'Requerida '+(n===0?'hoy':n===1?'mañana':'en '+rruDn(n))+' · '+fmtD(need)}}
  if(rCompLate(r))return{u:2,t:'El compromiso llega '+rruDn(rruDd(need,r.comp))+' después de lo requerido'};
  return{u:3,t:next?'Con holgura · arranca el '+fmtD(next):need?'Con holgura · requerida el '+fmtD(need):'Sin fecha requerida'}}
const rruDay=d=>DOW_N[pd(d).getUTCDay()].slice(0,3)+' '+fmtD(d);
function rruResTxt(r,e){const c=r.comp?' se compromete para el '+rruDay(r.comp):' queda sin fecha de compromiso';
  return e.k==='lib'?'Se levantó · liberada hoy en la reunión':e.k==='pend'?'Sigue pendiente · '+(rRespN(r)||'el responsable')+c:'Delegada a '+rRespN(r)+' ·'+c}

/* ---------- evaluar ---------- */
function rruMark(id,k,o){const r=S.res.get(id);if(!r||!RRU)return;o=o||{};const t=NOW();
  const prev={comp:r.comp||'',resp:r.resp||'',respSc:r.respSc||''};let n={...r};
  if(k==='lib'){if(!rCanLib(r))return;n.status='lib';n.freed=todayIso();n.libBy=me.email;n.libN=me.name||me.email}
  else{if(!rCanEd(r))return;
    if(o.comp&&o.comp<todayIso()){toast('El compromiso no puede ser una fecha pasada.');return}
    if(k==='del'){if(!o.to||fold(o.to)===fold(rRespN(r))){toast('Elige a otra persona, empresa o área para delegar.');return}
      if(!respOk(o.to)){toast('Elige al responsable de la lista del equipo.');return}
      n.resp=o.to;const rs=respScOf(o.to);if(rs)n.respSc=rs;else delete n.respSc}
    if(o.comp)n.comp=o.comp;else if(k==='del')n.comp=''} /* delegada «sin fecha aún»: no hereda el compromiso del responsable anterior */
  n=rLogged(r,n,t);n.rev={d:todayIso(),k,t,by:me.email,n:me.name||me.email,prev};
  RRU.ask=null;apply([op('restr',id,n)],k==='lib'?'Restricción liberada':k==='del'?'Restricción delegada':'Compromiso registrado')}
/* «Cambiar»: deja la restricción como estaba antes de evaluarla hoy (y quita del historial lo que anotó esa evaluación) */
function rruUndo(id){const r=S.res.get(id);const e=rruEv(r);if(!e)return;if(e.k==='lib'?!rCanLib(r):!rCanEd(r))return;const p=e.prev||{};const n={...r};
  if(e.k==='lib'){n.status='pend';n.freed='';n.libBy='';n.libN=''}
  else{/* solo repone lo que cambió esa evaluación y nadie tocó después (p. ej. desde la lista) */
    const lc=(r.clog||[]).find(x=>x.t===e.t&&x.k==='comp'),lr=(r.clog||[]).find(x=>x.t===e.t&&x.k==='resp');
    if(lc&&(r.comp||'')===(lc.a||''))n.comp=p.comp||'';
    if(lr&&fold(rRespN(r))===fold(lr.a)){n.resp=p.resp||'';if(p.respSc)n.respSc=p.respSc;else delete n.respSc}}
  const L=(r.clog||[]).filter(x=>x.t!==e.t);if(L.length)n.clog=L;else delete n.clog;delete n.rev;
  apply([op('restr',id,n)],'Evaluación quitada')}

/* ---------- pantalla ---------- */
function rruAskHtml(r){const a=RRU.ask;const today=todayIso();const ds=[1,2,3,4,5].map(i=>wshift(today,i));const del=a.k==='del';
  return`<div class="rrkq">${del?`<label><b>1. ¿Quién se encarga de levantarla?</b><select class="ci rresp" data-rto aria-label="Nuevo responsable">${respOpts(a.to||rRespN(r),r)}</select></label>`:''}
    <b>${del?'2. ¿Para cuándo se compromete?':'¿Para cuándo se compromete '+esc(rRespN(r)||'el responsable')+'?'}</b>
    <div class="rrka">${ds.map(d=>`<button type="button" class="ib" data-rdate="${d}">${esc(rruDay(d))}</button>`).join('')}
      <label class="rrkdi">Otra fecha <input class="ci" type="date" data-rdatein min="${today}" aria-label="Otra fecha de compromiso"></label>
      <button type="button" class="ib" data-rdate="=">${del?'Sin fecha aún':r.comp?'Mantener el '+esc(rruDay(r.comp)):'Sin fecha aún'}</button>
      <button type="button" class="lnkb" data-rcancel>Cancelar</button></div></div>`}
function rruCard(o){const r=o.r,e=o.ev,x=S.act.get(r.actId);const lib=r.status==='lib';const mv=rCompMoves(r);const asking=RRU.ask&&RRU.ask.id===r.id;
  const pill=lib?'<span class="pill ok">Liberada'+(r.freed?' el '+fmtD(r.freed):'')+'</span>':`<span class="pill ${o.g.u===0?'rrp0':o.g.u===3?'neu':'warn'+(o.g.u===2?' rrp2':'')}">${esc(o.g.t)}</span>`;
  let foot='';
  if(e)foot=`<div class="rrkr ${e.k}"><span>${esc(rruResTxt(r,e))}</span>${(e.k==='lib'?rCanLib(r):rCanEd(r))?`<button type="button" class="ib" data-rundo="${r.id}" title="Deja la restricción como estaba antes de evaluarla hoy">Cambiar</button>`:''}</div>`;
  else if(asking)foot=rruAskHtml(r);
  else{const b=(rCanLib(r)?`<button type="button" class="ib okb" data-rlib="${r.id}">✓ Se levantó</button>`:'')+(rCanEd(r)?`<button type="button" class="ib rrpb" data-rask="pend" data-id="${r.id}">Sigue pendiente</button><button type="button" class="ib" data-rask="del" data-id="${r.id}">Delegar a otro…</button>`:'');if(b)foot=`<div class="rrka">${b}</div>`}
  return`<article class="card rrk${RRU.plan&&RRU.foc===r.id?' foc':''}" data-rrk="${r.id}"><div class="rrk1">${pill}${r.type?`<span class="pill neu">${esc(r.type)}</span>`:''}<span class="rgtag ${grpOf(r)}">${grpOf(r)==='area'?('Otras áreas'+(r.area?' · '+esc(r.area):'')):'Campo'}</span>${mv?`<span class="pill bad" title="Veces que se cambió una fecha de compromiso ya acordada">${rMovTxt(mv)}</span>`:''}</div>
    <div><h4>${x?esc(x.name):'<span class="mu">Sin actividad</span>'}</h4>${x?`<div class="rloc">${esc(actLoc(x.id))} <button type="button" class="lnkb" data-rgo="${x.id}">Ver en el lookahead ↗</button> <button type="button" class="lnkb" data-rmap="${x.id}">Ver en el plano ↗</button></div>`:''}</div>
    <p class="rrkd"><span class="mu">Qué falta: </span>${esc(r.desc||'(sin descripción)')}</p>${r.obsAs?`<p class="rrkd rrko"><span class="mu">Obs. del área: </span>${esc(r.obsAs)}</p>`:''}${rnLine(r)}
    <div class="rrkm"><span>La levanta <b>${esc(rRespN(r)||'—')}</b></span><span>Requerida <b>${r.need?esc(rruDay(r.need)):'—'}</b></span><span>Compromiso <b>${r.comp?esc(rruDay(r.comp)):'sin fecha'}</b></span></div>${(r.photos||[]).length?`<div class="rph">${r.photos.map(id=>{loadFoto(id);const src=FOTO.get(id)||'';return`<div class="th"><img data-ph="${id}" src="${src}" alt="Foto de la restricción"${src?'':' style="opacity:.3"'}></div>`}).join('')}</div>`:''}
    ${foot}</article>`}

function rruRender(main){const R=RRU;const today=todayIso();const wkEnd=weekDays(curWeek())[5];
  /* filtro «La levanta» (14-12-2026, pedido del dueño): solo lo de un responsable (fold del nombre; '' = sin responsable) */
  /* una delegada hoy sigue a la vista del responsable anterior (para ver «Delegada a…» y poder «Cambiar») */
  const L0=rruList();const WH=new Map();const wk=r=>{const k=[fold(rRespN(r)||'')];const p=rruPrevN(r);if(p!=null&&!k.includes(fold(p)))k.push(fold(p));return k};
  for(const r of L0){const p=rruPrevN(r);for(const k of wk(r)){const o=WH.get(k);if(o)o.n++;else WH.set(k,{k,name:(k===fold(rRespN(r)||'')?rRespN(r):p)||'Sin responsable',n:1})}}
  if(R.who!=null&&!WH.has(R.who))R.who=null;
  const whos=[...WH.values()].sort((a,b)=>(a.k?0:1)-(b.k?0:1)||a.name.localeCompare(b.name,'es'));
  const full=L0.filter(r=>R.who==null||wk(r).includes(R.who)).map(r=>({r,g:rruUrg(r,today,wkEnd),ev:rruEv(r)}));
  const all=full.filter(o=>R.scope==='sem'||o.g.u<=1);
  const by=new Map();for(const o of all){const k=rruSc(o.r);if(!by.has(k))by.set(k,[]);by.get(k).push(o)}
  const scs=[...by.keys()].sort((a,b)=>(a?0:1)-(b?0:1)||rruScN(a).localeCompare(rruScN(b),'es'));
  if(R.sc==null||!by.has(R.sc))R.sc=scs.length?scs[0]:null;
  if(R.ask&&!all.some(o=>o.r.id===R.ask.id&&!o.ev&&rruSc(o.r)===R.sc))R.ask=null;
  const pl=(n,a,b)=>n+' '+(n===1?a:b);
  const pend=all.filter(o=>o.r.status!=='lib');const nV=pend.filter(o=>o.g.u===0).length,nF=pend.filter(o=>o.g.u<=1).length;const evd=all.filter(o=>o.ev);
  const vset=U.piso?new Set([U.piso]):new Set(pisos().map(p=>p.id));const T=typeof asRelData==='function'?asRelData(curWeek()-1,vset).T:{n:0};
  const acu=full.filter(o=>o.ev).sort((a,b)=>RRU_O[a.ev.k]-RRU_O[b.ev.k]||rruScN(rruSc(a.r)).localeCompare(rruScN(rruSc(b.r)),'es'));
  let focO=null,focL=[];
  let h=`<div class="scroll"><div class="wrap rru${R.plan&&R.view==='sc'?' wpl':''}" style="--rz:${R.zoom}">
   <header class="rruh"><div class="rruht"><h2>Restricciones · Reunión</h2><span>Semana ${curWeek()} · ${esc(rruDay(today))} · ${pisoLabel()}</span></div>
    <span class="seg" id="rruv"><button data-v="sc" class="${R.view==='sc'?'on':''}">Por subcontratista</button><button data-v="acu" class="${R.view==='acu'?'on':''}">Acuerdos (${acu.length})</button></span>
    <span class="seg" id="rrus" title="Semanal: todas las pendientes. Diaria: solo las vencidas y las que frenan esta semana."><button data-s="sem" class="${R.scope==='sem'?'on':''}">Semanal</button><button data-s="dia" class="${R.scope==='dia'?'on':''}">Diaria</button></span>
    <label class="rfl rruw">La levanta<select id="rruwho" aria-label="Filtrar por responsable"><option value="">Todos</option>${whos.map(w=>`<option value="w:${esc(w.k)}"${w.k===R.who?' selected':''}>${esc(w.name)} (${w.n})</option>`).join('')}</select></label>
    <button type="button" class="ib${R.plan?' on':''}" data-rplan aria-pressed="${!!R.plan}" title="Muestra a la derecha el plano del piso con la ubicación de la actividad de la restricción elegida">▦ Plano</button><span class="rruz"><button type="button" class="ib" data-rz="-1" aria-label="Letra más chica">A−</button><button type="button" class="ib" data-rz="1" aria-label="Letra más grande">A+</button></span>
    <button type="button" class="ib pri" id="rrux" title="Volver a la lista de restricciones">Salir ✕</button></header>
   <div class="tiles">
    <div class="tile"><span class="k">Semana pasada</span><span class="v">${T.n?T.ok+' de '+T.n:'—'}</span><small>${T.n?`compromisos a tiempo · ${T.late} tarde · ${T.pend} sin levantar`:'sin compromisos con fecha en esa semana'}</small></div>
    <div class="tile"><span class="k">Pendientes</span><span class="v">${pend.length}</span><small>en ${pl(new Set(pend.map(o=>rruSc(o.r))).size,'subcontratista','subcontratistas')}</small></div>
    <div class="tile"><span class="k">Vencidas</span><span class="v" style="color:${nV?'var(--bad)':'inherit'}">${nV}</span><small>la fecha requerida ya pasó</small></div>
    <div class="tile"><span class="k">Frenan esta semana</span><span class="v">${nF}</span><small>vencidas o con inicio hasta el sábado</small></div>
    <div class="tile"><span class="k">Evaluadas hoy</span><span class="v" style="color:var(--accent)">${evd.length} de ${all.length}</span><small>${all.length&&evd.length===all.length?'reunión completa':pl(all.length-evd.length,'falta','faltan')}</small></div></div>`;
  if(R.view==='acu'){const nk=k=>acu.filter(o=>o.ev.k===k).length;const left=all.length-evd.length;
    h+=`<div class="card rruch"><div class="rrucn"><h3>Acuerdos de la reunión${esc(rruWhoTxt())}</h3><span class="s">${pl(nk('lib'),'levantada','levantadas')} · ${pl(nk('pend'),'sigue pendiente','siguen pendientes')} · ${pl(nk('del'),'delegada','delegadas')}</span></div>${acu.length?'<button type="button" class="ib pri" id="rrush" title="En el celular y la tablet abre WhatsApp; en la computadora copia la imagen para pegarla">Compartir imagen</button>':''}</div>`;
    if(!acu.length)h+='<div class="empty">Todavía no se evaluó ninguna restricción hoy. Vuelve a «Por subcontratista» y marca cada una.</div>';
    for(const o of acu){const r=o.r,x=S.act.get(r.actId);h+=`<div class="card rrar"><span class="pill ${o.ev.k==='lib'?'ok':o.ev.k==='pend'?'warn':'neu'}">${RRU_K[o.ev.k]}</span><div class="rrarn"><b>${esc(x?x.name:r.desc||'Sin actividad')}</b><small>${esc(x?actLoc(x.id):rruScN(rruSc(r)))}${x&&r.desc?' · '+esc(r.desc):''}</small>${rnLine(r)}</div><span class="rrart">${esc(rruResTxt(r,o.ev))}</span></div>`}
    if(left)h+=`<div class="callout warnc">${pl(left,'restricción quedó sin evaluar','restricciones quedaron sin evaluar')} en esta reunión.</div>`}
  else{h+='<div class="rrug"><aside class="card rrul"><h3>Expone el subcontratista</h3>';
    if(!scs.length)h+=`<div class="empty">${R.scope==='dia'?'Nada frena esta semana.':'No hay restricciones pendientes.'}</div>`;
    for(const k of scs){const L=by.get(k);const ne=L.filter(o=>o.ev).length;const nv=L.filter(o=>o.g.u===0&&o.r.status!=='lib').length;
      h+=`<button type="button" class="rrusc${k===R.sc?' on':''}" data-rsc="${esc(k)}" aria-pressed="${k===R.sc}"><i style="background:${esc(k?conOf(k).color:'#9AA0A6')}"></i><span class="n"><b>${esc(rruScN(k))}</b><small>${ne} de ${L.length} evaluadas</small></span>${nv?`<span class="pill rrp0">${pl(nv,'vencida','vencidas')}</span>`:''}${ne===L.length?'<span class="okm" title="Todo evaluado">✓</span>':''}</button>`}
    if(scs.length>1)h+='<div class="rrunv"><button type="button" class="ib" data-rnav="-1">‹ Anterior</button><button type="button" class="ib pri" data-rnav="1">Siguiente ›</button></div>';
    h+='</aside><section class="rruc">';
    if(R.sc!=null){const L=by.get(R.sc).slice().sort((a,b)=>a.g.u-b.g.u||(a.r.need||'9').localeCompare(b.r.need||'9')||String(a.r.created).localeCompare(String(b.r.created)));
      const cv=L.filter(o=>o.g.u===0&&o.r.status!=='lib').length,cw=L.filter(o=>o.g.u===1&&o.r.status!=='lib').length;
      h+=`<div class="card rruch"><i style="background:${esc(R.sc?conOf(R.sc).color:'#9AA0A6')}"></i><div class="rrucn"><h3>${esc(rruScN(R.sc))}</h3><span class="s">${[pl(L.length,'restricción','restricciones'),cv?pl(cv,'vencida','vencidas'):'',cw?cw+(cw===1?' frena':' frenan')+' esta semana':''].filter(Boolean).join(' · ')}</span></div><span class="p">Evaluadas ${L.filter(o=>o.ev).length} de ${L.length}</span></div>`;
      if(!L.some(o=>o.r.id===R.foc))R.foc=L[0]?L[0].r.id:null;focO=L.find(o=>o.r.id===R.foc)||null;focL=L;
      h+=L.map(rruCard).join('')}
    h+='</section>';
    if(R.plan){const fx=focO&&S.act.get(focO.r.actId);
      h+=`<aside class="rrupw"><div class="rruph"><b>${fx?esc(fx.name):focO?'Sin actividad':'Plano'}</b><small>${fx?esc(actLoc(fx.id)):''}</small></div><div class="kplanw" id="rrupl"></div><div class="rrupn" id="rrupn"></div></aside>`}
    h+='</div>'}
  h+='</div></div>';main.innerHTML=h;if(R.plan&&R.view==='sc')rruPlan(main,focO,focL);
  main.onclick=e=>{const q=s=>e.target.closest(s);let b;
    if(q('#rrux')){rruStop();return}
    if((b=q('#rruv button'))){R.view=b.dataset.v;R.ask=null;render();return}
    if((b=q('#rrus button'))){R.scope=b.dataset.s;R.ask=null;render();return}
    if(q('[data-rplan]')){R.plan=!R.plan;render();return}
    if((b=q('[data-rz]'))){R.zoom=Math.max(.9,Math.min(1.5,+(R.zoom+.1*+b.dataset.rz).toFixed(2)));render();return}
    if((b=q('[data-rsc]'))){R.sc=b.dataset.rsc;R.ask=null;render();return}
    if((b=q('[data-rnav]'))){const i=scs.indexOf(R.sc);R.sc=scs[(Math.max(0,i)+(+b.dataset.rnav)+scs.length)%scs.length];R.ask=null;render();const sc=main.querySelector('.scroll');if(sc)sc.scrollTop=0;return}
    if((b=q('[data-rlib]'))){rruMark(b.dataset.rlib,'lib');return}
    if((b=q('[data-rask]'))){R.ask={id:b.dataset.id,k:b.dataset.rask,to:''};render();return}
    if(q('[data-rcancel]')){R.ask=null;render();return}
    if((b=q('[data-rdate]'))&&R.ask){const v=b.dataset.rdate;const sel=main.querySelector('[data-rto]');rruMark(R.ask.id,R.ask.k,{comp:v==='='?'':v,to:sel?sel.value:R.ask.to});return}
    if((b=q('[data-rundo]'))){rruUndo(b.dataset.rundo);return}
    if((b=q('[data-rnota]'))){rnOpen(b,b.dataset.rnota);return}
    if(q('#rrush')){rruShare(acu,all.length-evd.length);return}
    if((b=q('[data-rgo]'))){gotoAct(b.dataset.rgo);return}
    if((b=q('[data-rmap]'))){gotoPlano(b.dataset.rmap);return}
    const im=q('.rph img[data-ph]');if(im&&im.src&&im.src.startsWith('data:')){lightbox(im.src);return}
    /* tocar una tarjeta (fuera de sus botones) la ubica en el plano */
    if(R.plan&&(b=q('[data-rrk]'))&&!q('button,a,select,input,label')&&R.foc!==b.dataset.rrk){R.foc=b.dataset.rrk;render()}};
  main.onchange=e=>{const t=e.target;
    if(t.id==='rruwho'){const v=t.value;R.who=v.startsWith('w:')?v.slice(2):null;R.ask=null;R.sc=null;render();return}
    if(!R.ask)return;
    if(t.dataset.rto!=null){R.ask.to=t.value;return}
    if(t.dataset.rdatein!=null&&t.value){const sel=main.querySelector('[data-rto]');rruMark(R.ask.id,R.ask.k,{comp:t.value,to:sel?sel.value:R.ask.to})}};
}

/* ---------- plano a la derecha: el piso de la restricción elegida con el ambiente de su actividad resaltado ---------- */
/* El visor (capPlan de plano.js) se arma una vez y se vuelve a colgar en cada redibujo: así no pierde el acercamiento. Las zonas
   salen de la forma del ambiente en Sectorización (`ambientes.geo`); las demás restricciones del SC en ese piso van en gris. */
const RRU_PC=['#B83A2E','#C77700','#C77700','#1F5F7A'];
function rruPlan(main,o,L){const box=$('#rrupl',main),note=$('#rrupn',main);if(!box)return;const R=RRU;
  const API=window.__plano&&window.__plano.capPlan?window.__plano:null;
  if(!API){box.innerHTML='<div class="kemp">Cargando plano…</div>';loadPlanoMod().then(()=>{if(RRU&&U.tab==='restr')requestRender()}).catch(()=>{});return}
  API.ensureLam();const pid=o?restrPiso(o.r):'';
  if(!pid){box.innerHTML=`<div class="kemp">${o?'Esta restricción no tiene piso ni actividad: no se puede ubicar en el plano.':'Elige una restricción para verla en el plano.'}</div>`;if(note)note.textContent='';return}
  if(!R.ph){R.ph=document.createElement('div');R.ph.className='kplan'}box.appendChild(R.ph);
  const zs=[];const zOf=q=>{const x=S.act.get(q.r.actId),a=x&&S.amb.get(x.ambId);if(!a||restrPiso(q.r)!==pid)return 0;let n=0;
    for(const[v,pts]of Object.entries(a.geo||{}))if(Array.isArray(pts)&&pts.length>=6){n++;if(!zs.some(z=>z.id==='rz_'+x.id+'_'+v))zs.push({id:'rz_'+x.id+'_'+v,kind:'zona',actId:x.id,pts,vista:v,pisoId:pid})}return n};
  const has=zOf(o);for(const q of L)if(q!==o&&q.r.actId!==o.r.actId)zOf(q);
  const c=o.r.status==='lib'?'#2E7D4F':RRU_PC[o.g.u];
  API.capPlan(R.ph,{pid,zones:zs,colors:new Map(has?[[o.r.actId,c]]:[]),nums:new Map(),bs:34,lab:()=>'!',empty:'',onPick:()=>{}});
  if(note)note.textContent=!API.basesOf(pid).length?'':has?'En color, el ambiente de la actividad restringida; en gris, las demás restricciones de este subcontratista en el piso. Toca otra tarjeta para ubicarla.':'El ambiente de esta actividad todavía no está ubicado en el plano (Sectorización): se muestra el piso completo.'}

/* ---------- imagen de los acuerdos para WhatsApp (fondo blanco y colores claros, se vea como se vea la app) ---------- */
function rruCanvas(acu,left){const W=1080,M=44,SCL=2,RH=64,HD=168;const rh=o=>RH+(rnLast(o.r.id)?22:0);const H=HD+acu.reduce((t,o)=>t+rh(o),0)+(left?44:0)+56;
  const C={lib:'#2E7D4F',pend:'#9A6A12',del:'#1F5F7A',ink:'#1B211E',mu:'#646D67',line:'#E4E7E2'};
  const cv=document.createElement('canvas');cv.width=W*SCL;cv.height=H*SCL;const g=cv.getContext('2d');g.scale(SCL,SCL);
  const FF='system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';const f=(w,s)=>{g.font=w+' '+s+'px '+FF};
  const cut=(s,w)=>{s=String(s||'');if(g.measureText(s).width<=w)return s;while(s.length>1&&g.measureText(s+'…').width>w)s=s.slice(0,-1);return s+'…'};
  g.fillStyle='#FFFFFF';g.fillRect(0,0,W,H);g.textBaseline='alphabetic';
  g.fillStyle=C.mu;f(600,17);g.fillText(cut(P().name||'LPS 911',W-2*M),M,50);
  g.fillStyle=C.ink;f(700,30);g.fillText('Acuerdos de la reunión de restricciones',M,88);
  g.fillStyle=C.mu;f(400,18);g.fillText(cut(rruDay(todayIso())+' · '+(U.piso?(S.pis.get(U.piso)||{}).name||'':'Todos los pisos')+rruWhoTxt(),W-2*M),M,116);
  const nk=k=>acu.filter(o=>o.ev.k===k).length;g.fillStyle=C.ink;f(600,18);g.fillText(nk('lib')+' levantadas · '+nk('pend')+' siguen pendientes · '+nk('del')+' delegadas',M,146);
  g.fillStyle=C.line;g.fillRect(M,HD-10,W-2*M,2);let y=HD;const TX=M+170;
  for(const o of acu){const r=o.r,x=S.act.get(r.actId);g.fillStyle=C[o.ev.k];f(700,16);g.fillText(RRU_K[o.ev.k],M,y+26);
    g.fillStyle=C.ink;f(700,18);g.fillText(cut(rruScN(rruSc(r))+' · '+(x?x.name:r.desc||'Sin actividad'),W-M-TX),TX,y+24);
    g.fillStyle=C.mu;f(400,15);g.fillText(cut((x&&r.desc?r.desc+' — ':'')+rruResTxt(r,o.ev),W-M-TX),TX,y+46);
    const nt=rnLast(r.id);if(nt){g.fillStyle=C.ink;f(400,14);g.fillText(cut('Nota: '+nt.txt+' ('+(nt.n||nt.by||'')+', '+fmtD(ldt(nt.t))+')',W-M-TX),TX,y+68)}
    const h=rh(o);g.fillStyle=C.line;g.fillRect(M,y+h-6,W-2*M,1);y+=h}
  if(left){g.fillStyle=C.pend;f(600,17);g.fillText(left+(left===1?' restricción quedó sin evaluar':' restricciones quedaron sin evaluar')+' en esta reunión.',M,y+26);y+=44}
  g.fillStyle=C.mu;f(400,14);g.fillText('LPS 911 · '+fmtD(todayIso())+' '+hhmm(NOW()),M,H-22);return cv}
/* compartir: hoja de compartir del equipo (celular/tablet → WhatsApp); si no hay, copia la imagen; si tampoco, la descarga */
async function rruShare(acu,left){let blob=null;try{blob=await new Promise(ok=>rruCanvas(acu,left).toBlob(ok,'image/png'))}catch(err){console.error('rruShare',err)}
  if(!blob){toast('No se pudo crear la imagen');return}const name='acuerdos_restricciones_'+todayIso()+'.png';
  try{const fl=new File([blob],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[fl]})){await navigator.share({files:[fl],title:'Acuerdos de restricciones '+fmtD(todayIso())});return}}catch(err){if(err&&err.name==='AbortError')return}
  try{if(navigator.clipboard&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);toast('Imagen copiada: pégala en WhatsApp (Ctrl+V)');return}}catch(err){}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Imagen descargada: adjúntala en WhatsApp')}
