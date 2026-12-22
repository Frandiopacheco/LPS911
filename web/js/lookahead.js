"use strict";
/* LPS 911 · Lookahead (grilla, edición, versiones, plantillas).
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales. */
/* ================= LOOKAHEAD ================= */
/** ficha corta de las restricciones pendientes de una actividad (al pasar el mouse por la «R» del lookahead) */
function restrTip(aid){const L=typeof restrPend==='function'?restrPend(aid):[];const t=todayIso();if(!L.length)return'Restricción pendiente';
  return L.map((r,i)=>`${L.length>1?(i+1)+'. ':''}⛔ ${r.desc||r.type||'Restricción'}${r.cnc?' · causa '+(cncCode(r.cnc)||r.cnc):r.type?' · '+r.type:''}\n   La libera: ${r.resp||(grpOf(r)==='area'&&r.area?r.area:'—')}${r.need?` · requerida ${fmtD(r.need)}${r.need<t?' (VENCIDA)':''}`:''}${r.comp?` · compromiso ${fmtD(r.comp)}${r.comp<t?' (VENCIDO)':''}`:' · sin compromiso'}${r.byName?' · registró '+r.byName:''}`).join('\n')+'\n\nToca para verlas en Restricciones'}
function tree(){
  const secBy={},ambBy={},actBy={};
  for(const s of S.sec.values()){const p=pisoOfSecObj(s);(secBy[p]=secBy[p]||[]).push(s)}
  for(const a of S.amb.values())(ambBy[a.sectorId]=ambBy[a.sectorId]||[]).push(a);
  for(const a of S.act.values())(actBy[a.ambId]=actBy[a.ambId]||[]).push(a);
  return pisos().map(p=>({p,secs:(secBy[p.id]||[]).sort(byOrder).map(s=>({s,ambs:(ambBy[s.id]||[]).sort(byOrder).map(a=>({a,acts:(actBy[a.id]||[]).sort(byOrder)}))}))}));
}
function visTree(){return tree().filter(t=>!U.piso||t.p.id===U.piso)}
const an=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
/* filtro de subcontratistas: U.sc guarda uno o varios ids separados por coma (Ctrl+clic en la leyenda suma o quita) */
const scSel=()=>U.sc?U.sc.split(',').filter(Boolean):[];
/* con un grupo de especialidades elegido (grupos.js), solo los SC de ese grupo */
const scOk=sc=>grpOk(sc)&&(!U.sc||scSel().includes(sc));
function actNames(){ // actividades distintas visibles (respeta piso, sector y SC)
  const m=new Map();for(const{secs}of visTree())for(const{s,ambs}of secs){if(U.sector&&U.sector!==s.id)continue;for(const{acts}of ambs)for(const x of acts){if(!scOk(x.sc))continue;const k=an(x.name);if(!k)continue;const e=m.get(k)||{k,name:String(x.name).trim(),n:0};e.n++;m.set(k,e)}}
  for(const k of U.acts)if(!m.has(k))m.set(k,{k,name:k,n:0});
  return [...m.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'))}
function actPop(btn){
  const draw=()=>{const q=an(($('#apq')||{}).value||'');const L=actNames().filter(e=>!q||e.k.includes(q));
    return L.length?L.map(e=>`<label class="apr"><input type="checkbox" data-ak="${esc(e.k)}"${U.acts.includes(e.k)?' checked':''}><span>${esc(e.name)}</span><small>${e.n}</small></label>`).join(''):'<div class="ptx">Sin coincidencias</div>'};
  openPop(btn,`<div class="ph">Filtrar por actividad</div><div class="qrow" style="padding:0 10px 6px"><input id="apq" type="search" placeholder="Buscar actividad…" aria-label="Buscar actividad" style="width:260px;text-align:left"></div><div id="apl" class="apl">${draw()}</div><div class="apf"><button data-do="clr" class="ib">Quitar selección</button></div>`,{clr:()=>{U.acts=[];saveUI();requestRender()}});
  const upd=()=>{$('#apl').innerHTML=draw()};
  $('#apq').oninput=upd;$('#apq').focus();
  $('#apl').onchange=e=>{const c=e.target.closest('[data-ak]');if(!c)return;const k=c.dataset.ak;U.acts=c.checked?[...new Set([...U.acts,k])]:U.acts.filter(x=>x!==k);saveUI();requestRender()}}
function actBtnLabel(){return U.acts.length?`Actividades · ${U.acts.length}`:'Actividades'}
function baselines(){ // por piso: última semana congelada <= semana visible
  const m=new Map();for(const w of S.wk.values()){if(!w.frozenAt||!w.pisoId||w.n>U.week)continue;const b=m.get(w.pisoId);if(!b||w.n>b.n)m.set(w.pisoId,w)}
  /* su foto del lookahead: weeks.snap (datos antiguos) o wsnap/<id> (wsnapOf, plan-restricciones.js). Mientras se lee, ese piso va
     como si no tuviera congelado (al llegar se redibuja); sin foto guardada, como antes (snap vacío) */
  for(const[pid,w]of[...m]){if(w.snap)continue;const sn=wsnapOf(w);if(sn===undefined)m.delete(pid);else if(sn)m.set(pid,{...w,snap:sn})}
  return m;
}
function buildLookShell(main){
  /* oct 2026: los menús de la barra abren cerrados; «Modo reunión» ya no está en la barra (solo lo usa ▶ Presentar en otras pantallas) */
  U.lbMore=false;U.lbDots=false;if(!(typeof LKP!=='undefined'&&LKP))U.meeting=false;
  gridRows=null;gridHead='';
  main.innerHTML=`<div class="view">
  <div class="bar lkbar">
    <span class="lkz lkz1"><input type="search" id="fq" placeholder="Buscar ambiente, actividad o SC (varios: separa con coma)" aria-label="Buscar"><button class="ib" id="fsec" aria-haspopup="true" aria-label="Sector"></button><span id="fgrp"></span><span id="fday"></span><button class="ib fclr" id="fclr" hidden title="Quitar búsqueda, sector, subcontratistas y filtros">✕ Quitar filtros</button></span>
    <button class="ib" id="fmore" aria-expanded="false" aria-haspopup="true" title="Grilla o flujo, semanas visibles, lo oculto, filtros y plegar">Vista <span class="fmn" id="fmn" hidden></span> ▾</button>
    <span class="lkz lkprog" id="lkprog" hidden aria-label="Herramientas para programar"></span>
    <span class="sp" style="flex:1"></span>
    <button class="ib" id="fdots" aria-expanded="false" aria-haspopup="true" title="Versiones, historial, cambios e hitos">Control <span class="fmn" id="fdn" hidden>●</span> ▾</button>
    <button class="ib" id="fnod" hidden></button><button class="ib" id="fcat" hidden></button>
    <span id="fcom"></span>
    ${typeof canPla==='function'&&canPla()&&!isMob()?'<button class="ib lkic" id="fplano" title="Ver el plano del piso al lado del lookahead (se puede agrandar a pantalla completa)" aria-label="Plano">▦</button>':''}
    <button class="ib lkic" id="ffs" title="Pantalla completa: oculta la barra superior y las pestañas para ver más filas (otra vez para salir)" aria-label="Pantalla completa">⛶</button>
    <button class="ib pri" id="fedit" hidden>✎ Programar</button>
    <div class="bmore lkpop" id="bmore" hidden role="dialog" aria-label="Vista">
      <div class="lkph">Vista</div>
      <div class="lkprow"><span class="seg" id="fview" aria-label="Vista" title="Grilla: programar. Flujo: ver por dónde va cada subcontratista en todos los pisos (solo lectura).">${CS()?'<button data-v="tren" title="Todo el frente por partidas; el tren tipo de cada frente se abre desde su franja">Tren</button>':''}<button data-v="grid">Grilla</button><button data-v="flujo">Flujo</button></span><select id="fwin" aria-label="Semanas visibles" title="Semanas visibles"><option value="3">3 sem</option><option value="6">6 sem</option><option value="12">12 sem</option></select><button class="ib" id="fcoll">Plegar todo</button></div>
      <div class="lkprow" id="lkhome"><span class="mu lkhl">Mostrar en</span></div>
      <label class="chk"><input type="checkbox" id="fleg"> Mostrar subcontratistas</label>
      <div class="lkph">Mostrar</div>
      <div class="lkprow"><span id="fpast"></span><span id="fdone"></span><span class="mu lkpnone" id="fshn">No hay nada oculto en esta vista.</span></div>
      <div class="lkph">Filtrar</div>
      <button class="ib" id="fact" title="Elegir una o varias actividades específicas (p. ej. Gabel y Pintura de 2da mano)">Actividades</button>
      <label class="chk"><input type="checkbox" id="fonly"> Solo con días en la ventana</label>
      <label class="chk"><input type="checkbox" id="frestr"> Con restricciones</label>
      <label class="chk" id="lobs" hidden title="Actividades marcadas al importar el Excel para revisar el subcontratista"><input type="checkbox" id="fobs"> Con observaciones <b id="nobs"></b></label>
      <input type="checkbox" id="fpastc" hidden>
    </div>
    <div class="lkpop lkmenu" id="bdots" hidden role="menu" aria-label="Control">
      <div class="lkph" id="fvh">Versiones</div>
      <select id="fver" aria-label="Versión del lookahead" title="Versiones guardadas del lookahead"><option value="">Lookahead actual</option></select>
      <span class="seg" id="fvm" hidden><button data-v="ver">Ver versión</button><button data-v="cmp">Comparar con actual</button></span>
      <button class="ib" id="fvsave" hidden>Guardar versión…</button><button class="ib" id="fvdel" hidden>Eliminar versión</button>
      <div class="lkph">Revisar</div>
      <button class="ib" id="fhist" title="Quién cambió qué y cuándo: cambios del lookahead y decisiones sobre propuestas, por fecha">🕑 Historial</button>
      <label class="chk" title="Marca en la grilla lo que cambió respecto del último plan congelado"><input type="checkbox" id="fchg"> Ver cambios frente al congelado</label>
      <div class="lkprow" id="lkhomeh"></div>
    </div>
    <span class="seg" id="fmode" aria-label="Forma de programar" title="Por días: pinta celdas. Por metrado: escribe la cantidad de cada día. Por personal: personas necesarias por día (metrado del día ÷ rendimiento, o la cuadrilla fija)."><button data-m="dias" title="Por días: pinta celdas">Días</button><button data-m="metrado" title="Por metrado: escribe la cantidad de cada día">Metrado</button><button data-m="personal" title="Por personal: personas necesarias por día">Personal</button></span>
    <span id="fmxp"></span>
    <span id="fhit"></span>
  </div>
  <div id="verban"></div><div id="cliban"></div>
  <div class="legend" id="legend"></div>
  <div class="gridwrap" id="gw"><table class="g" id="grid"></table></div><div class="flwrap" id="flw" hidden></div></div>`;
  /* (auditoría de código 08/10, L12) la búsqueda redibuja la grilla cuando dejas de escribir (~180 ms), no con cada tecla */
  $('#fq').oninput=e=>{U.q=e.target.value;clearTimeout(lkQTimer);lkQTimer=setTimeout(()=>{lkQTimer=0;requestRender()},180)};$('#ffs').onclick=()=>lkFs(!LKFS);{const fp=$('#fplano');if(fp)fp.onclick=()=>lkPlano()}$('#fedit').onclick=()=>lkEdit(!LKED);{const fc=$('#fcom');if(fc)fc.onclick=e=>{const b=e.target.closest('[data-lkclist]');if(b)lkcOpen(b,'all')}}{const fh=$('#fhit');if(fh)fh.onclick=e=>{const b=e.target.closest('[data-hitlist]');if(b)hitListPop(b)}}
  $('#fview').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.v==='flujo'&&!lkFlowOk()){toast('Durante la revisión de propuestas se usa la grilla.');return}U.lkV=b.dataset.v;closePop();saveUI();requestRender()};
  $('#fmore').onclick=()=>{U.lbMore=!U.lbMore;U.lbDots=false;moreSync()};
  $('#fdots').onclick=()=>{U.lbDots=!U.lbDots;U.lbMore=false;moreSync()};
  $('#bdots').addEventListener('click',e=>{if(e.target.closest('button')){U.lbDots=false;moreSync()}});
  lkPopWire();
  $('#fclr').onclick=()=>{clearTimeout(lkQTimer);lkQTimer=0;U.q='';U.sector='';U.sc='';U.grp='';LKOGX.clear();U.onlyWin=false;U.onlyRestr=false;U.onlyObs=false;U.onlyCat=false;U.onlyNod=false;U.changes=false;U.acts=[];const q=$('#fq');if(q)q.value='';gridRows=null;saveUI();requestRender();moreSync();toast('Filtros quitados')};
  $('#fleg').onchange=e=>{U.legOff=!e.target.checked;saveUI();moreSync()};moreSync();
  $('#fsec').onclick=e=>lkuOpen(e.currentTarget,'filtro');
  $('#fgrp').onclick=e=>{const b=e.target.closest('[data-grp]');if(b)lkGrpSet(b.dataset.grp)};
  $('#fact').onclick=e=>{if(!pop.hidden&&popFor===e.currentTarget){closePop();return}actPop(e.currentTarget)};
  $('#fmode').onclick=e=>{const b=e.target.closest('button');if(!b)return;U.qmode=b.dataset.m;saveUI();closeQEditor(true);requestRender();if(U.qmode==='metrado')requestAnimationFrame(()=>requestAnimationFrame(lkQModeTip))};
  $('#fwin').onchange=e=>{U.win=+e.target.value;saveUI();requestRender()};
  $('#fonly').onchange=e=>{U.onlyWin=e.target.checked;saveUI();requestRender()};
  $('#fpastc').onchange=e=>{U.showPast=e.target.checked;saveUI();requestRender()};
  $('#fmxp').onclick=e=>{const b=e.target.closest('button');if(!b)return;U.lkGh=!U.lkGh;U.lbMore=false;GHT.clear();saveUI();requestRender();
    /* con búsqueda o filtros se enciende igual (la revisión de flujos se ve), pero las filas fantasma no: se avisa */
    if(U.lkGh&&!LK_GHOK)toast('Asistente encendido. Las filas que faltan programar no se ven con búsqueda o filtros de semana, día, actividades, restricciones u observaciones: quítalos para verlas.')};
  $('#fpast').onclick=e=>{if(e.target.closest('button')){U.showPast=!U.showPast;U.lbMore=false;saveUI();requestRender()}};
  $('#fdone').onclick=e=>{if(e.target.closest('button')){U.showDone=!U.showDone;U.lbMore=false;saveUI();requestRender()}};
  $('#frestr').onchange=e=>{U.onlyRestr=e.target.checked;saveUI();requestRender()};
  $('#fnod').onclick=()=>{U.onlyNod=!U.onlyNod;LK_KEEP.clear();requestRender()};
  $('#fcat').onclick=()=>{U.onlyCat=!U.onlyCat;requestRender()};
  $('#fobs').onchange=e=>{U.onlyObs=e.target.checked;saveUI();requestRender()};
  $('#fchg').onchange=e=>{U.changes=e.target.checked;saveUI();requestRender();if(U.changes&&!baselines().size)toast('Aún no hay un plan congelado para comparar. Congela el plan en la pestaña Plan semanal.')};
  $('#fcoll').onclick=()=>{const vs=new Set(visPisos().map(p=>p.id));const all=[...vs,...[...S.sec.values()].filter(s=>vs.has(pisoOfSecObj(s))).map(s=>s.id)];const allC=all.every(id=>U.collapsed.includes(id));U.collapsed=allC?U.collapsed.filter(id=>!all.includes(id)):[...new Set([...U.collapsed,...all.filter(id=>!vs.has(id))])];saveUI();requestRender()};
  $('#fver').onchange=e=>{U.ver=e.target.value;if(U.ver)U.cliv=false;if(U.ver&&!U.verMode)U.verMode='ver';if(U.ver)loadVer(U.ver);gridRows=null;closePop();requestRender()};
  $('#fvm').onclick=e=>{const b=e.target.closest('button');if(!b)return;U.verMode=b.dataset.v;gridRows=null;requestRender()};
  $('#fvsave').onclick=e=>saveVerMenu(e.currentTarget);
  $('#fhist').onclick=()=>histOpen();
  $('#fvdel').onclick=async()=>{const v=LHI.get(U.ver);if(!v||!isAdmin)return;if(!await uiAsk({title:'¿Eliminar esta versión?',html:`<b>${esc(v.label)}</b>`,note:'No se puede recuperar.',ok:'Eliminar',tone:'danger'}))return;
    try{const b=db.batch();Object.keys(v.pisos||{}).forEach(pid=>b.delete(fcol('lhver').doc(U.ver+'__'+pid)));b.delete(fcol('lhidx').doc(U.ver));await b.commit();VERD.delete(U.ver);U.ver='';toast('Versión eliminada');requestRender()}catch(err){toast('No se pudo eliminar: '+(err.code||err.message))}};
  $('#legend').onclick=e=>{const c=e.target.closest('.chip');if(!c)return;const id=c.dataset.id;let L=scSel();
    if(e.ctrlKey||e.metaKey||e.shiftKey)L=L.includes(id)?L.filter(z=>z!==id):[...L,id];else L=L.length===1&&L[0]===id?[]:[id];
    U.sc=L.join(',');saveUI();requestRender()};
  wireGrid($('#grid'));$('#gw').addEventListener('scroll',()=>{closeQEditor(true);virtScroll();lkuSoon()},{passive:true});
  main.dataset.built='1';
}
let gridRows=null,gridHead='',lkQTimer=0;
function renderLook(main){if(typeof ensureMx==='function')ensureMx();if(typeof ensureHitos==='function')ensureHitos();if(typeof ensureLkc==='function')ensureLkc();if(typeof ensureFrev==='function')ensureFrev();
  /* la pestaña Cliente siempre con la tabla (la vista de celular no tiene la capa del cliente) */
  if(isMob()&&!U.lookFull&&!U.cliv){main.dataset.built='';renderLookMob(main);return}
  ensureDaily(addD(weekStart(U.week),-7));ensureVers();
  if(!main.dataset.built)buildLookShell(main);if(typeof plDockFollow==='function')plDockFollow();
  renderVerBar();ensureCli();
  if(U.cliv&&!canCli())U.cliv=false;
  if(U.cliv){$('#gw').hidden=false;$('#flw').hidden=true;cliRenderLook(main);selBar();presBar();presZoom();return}else cliBanner();
  const vd=U.ver&&U.verMode==='ver'?VERD.get(U.ver):null;
  if(vd&&vd.ready){const un=swapVer(vd);const cw=canWrite;canWrite=false;try{renderLookInner(main)}finally{canWrite=cw;un()}return}
  LK_CAN=!!canWrite;lkEditSync();
  if(revOn()){const un=revSwap();try{renderLookInner(main)}finally{un()}}else if(lkLockOn()){const cw=canWrite;canWrite=false;try{renderLookInner(main)}finally{canWrite=cw}}else renderLookInner(main);renderPropBar();revWire();selBar();presBar();presZoom();
  if(isMob()&&U.lookFull&&!main.querySelector('.lmback')){const bk=document.createElement('div');bk.className='lmback';bk.innerHTML='<span>Tabla completa del lookahead (mejor en PC)</span><button class="ib pri" id="lmlist">Vista de celular</button>';main.prepend(bk);bk.querySelector('#lmlist').onclick=()=>{U.lookFull=false;main.dataset.built='';render()}}}
let lmKeep=true;
function renderLookMob(main){ensureDaily(addD(weekStart(U.week),-7));
  const wd=weekDays(U.week);const today=todayIso();if(!U.lmDay||!wd.includes(U.lmDay))U.lmDay=wd.includes(today)?today:wd[0];const d=U.lmDay;
  const vt=visTree();const pend={};for(const r of S.res.values())if(r.status!=='lib'&&r.actId)pend[r.actId]=(pend[r.actId]||0)+1;
  const secs=[];vt.forEach(({p,secs:ss})=>ss.forEach(({s})=>secs.push({p,s})));if(U.sector&&!secs.some(x=>x.s.id===U.sector))U.sector='';
  const cntD={};wd.forEach(x=>cntD[x]=0);const groups=[];const scIn=new Set();let n=0;
  for(const{p,secs:ss}of vt)for(const{s,ambs}of ss){if(U.sector&&U.sector!==s.id)continue;for(const{a,acts}of ambs){
    for(const x of acts){if(U.acts.length&&!U.acts.includes(an(x.name)))continue;if(scOk(x.sc))for(const dd of x.days||[])if(dd in cntD)cntD[dd]++;if((x.days||[]).includes(d))scIn.add(x.sc)}
    const L=acts.filter(x=>schedOn(x,d)&&scOk(x.sc)&&(!U.acts.length||U.acts.includes(an(x.name))));if(L.length){groups.push({p,s,a,L});n+=L.length}}}
  const cons=[...S.con.values()].filter(c=>(scIn.has(c.id)||scSel().includes(c.id))&&grpOk(c.id)).sort((a,b)=>a.name.localeCompare(b.name));
  let h=`<div class="scroll lmob"><div class="lmd">${wd.map((x,i)=>`<button data-lmd="${x}" class="${x===d?'on':''}${x===today?' td':''}" aria-label="${DOWN[i]} ${fmtD(x)}"><span>${DL[i]}</span><b>${x.slice(8)}</b><small>${cntD[x]||''}</small></button>`).join('')}</div>
   <div class="lmf">${(()=>{const G=grpPresent([...S.con.keys()]);const cur=egrpOk(U.grp);return G.length>1||cur?`<select id="lmgrp" aria-label="Grupo de especialidades"><option value="">Todos los grupos</option>${G.map(g=>`<option value="${esc(g.id)}"${cur===g.id?' selected':''}>${esc(g.n)}</option>`).join('')}</select>`:''})()}<select id="lmsec" aria-label="Sector"><option value="">Todos los sectores</option>${secs.map(({p,s})=>`<option value="${s.id}"${U.sector===s.id?' selected':''}>${U.piso?'':esc(p.code)+' · '}${esc(s.code)} · ${esc(s.name)}</option>`).join('')}</select>
   <select id="lmsc" aria-label="Subcontratista"><option value="">Todos los SC</option>${scSel().length>1?`<option value="${esc(U.sc)}" selected>${scSel().length} SC elegidos</option>`:''}${cons.map(c=>`<option value="${c.id}"${U.sc===c.id?' selected':''}>${esc(c.name)}</option>`).join('')}</select>
   <select id="lmact" aria-label="Actividad"><option value="">Todas las actividades</option>${actNames().map(e=>`<option value="${esc(e.k)}"${U.acts.length===1&&U.acts[0]===e.k?' selected':''}>${esc(e.name)}</option>`).join('')}</select></div>
   <div class="lmh"><b>${DOWN[(pd(d).getUTCDay()+6)%7]} ${fmtD(d)}</b> · ${n} actividad${n===1?'':'es'} programada${n===1?'':'s'}${U.piso?'':' · todos los pisos'}</div>`;
  if(!n)h+=`<div class="empty">No hay actividades programadas este día${U.sc||U.sector||grpOn()?' con estos filtros':''}.</div>`;
  for(const{p,a,L}of groups){h+=`<div class="camb"><span class="mono">${U.piso?'':esc(p.code)+' · '}${esc(a.code)}</span>${esc(a.name)}</div>`;
    for(const x of L){const c=conOf(x.sc);const rc=d<=today?recOf(d,x.id):null;const q=hasM(x)?(x.qty||{})[d]:null;const ds=new Set(x.days||[]);
      h+=`<article class="lmc" data-a="${x.id}" style="--c:${c.color}"><div class="t"><b>${esc(x.name||'(sin nombre)')}</b>${rc?(()=>{const so=ST[rc.status]||ST.no;return`<span class="stt ${so.c}">${so.i} ${so.t}</span>`})():''}</div>
        <div class="s">${esc(c.name)}${q!=null?` · ${fq(q)} ${esc(x.und||'')}`:''}${pend[x.id]?` · <span class="rw">⚠ ${pend[x.id]} restricción${pend[x.id]>1?'es':''}</span>`:''}${x.obs?' · <span class="rw">con observación</span>':''}</div>
        <span class="mini" style="--c:${c.color}">${wd.map((y,i)=>`<i class="${ds.has(y)?'on':''}">${DL[i]}</i>`).join('')}</span></article>`}}
  h+=`<div class="lmfoot"><button class="ib" id="lmfull">Ver tabla completa del lookahead</button><span class="note">Para editar el lookahead usa una PC. Cambia de semana con las flechas de arriba.</span></div></div>`;
  const sc0=main.querySelector('.lmob');const st=sc0&&lmKeep?sc0.scrollTop:0;lmKeep=true;
  main.innerHTML=h;const sc1=main.querySelector('.lmob');if(sc1)sc1.scrollTop=st;
  main.onclick=e=>{const t=e.target;const db_=t.closest('[data-lmd]');if(db_){U.lmDay=db_.dataset.lmd;lmKeep=false;render();return}
    if(t.id==='lmfull'){U.lookFull=true;main.dataset.built='';render();return}
    const art=t.closest('article[data-a]');if(art){const rc=recOf(U.lmDay,art.dataset.a);if(rc&&U.lmDay<=todayIso())recPop(art,art.dataset.a,U.lmDay)}};
  main.onchange=e=>{if(e.target.id==='lmgrp'){U.grp=e.target.value;U.sc='';lmKeep=false;saveUI();render()}if(e.target.id==='lmsec'){U.sector=e.target.value;lmKeep=false;saveUI();render()}if(e.target.id==='lmsc'){U.sc=e.target.value;lmKeep=false;saveUI();render()}if(e.target.id==='lmact'){U.acts=e.target.value?[e.target.value]:[];lmKeep=false;saveUI();render()}}}
function renderLookInner(main){
  const vset=new Set(visPisos().map(p=>p.id));const pOrd=id=>(S.pis.get(id)||{}).order||0;
  const secs=[...S.sec.values()].filter(s=>vset.has(pisoOfSecObj(s))).sort((a,b)=>pOrd(pisoOfSecObj(a))-pOrd(pisoOfSecObj(b))||byOrder(a,b));
  if(U.sector&&!secs.some(s=>s.id===U.sector))U.sector='';
  {const fa=$('#fact');if(fa){fa.textContent=actBtnLabel();fa.classList.toggle('on',U.acts.length>0)}}
  lkuSecBtn();
  {const fw=$('#fwin');if(fw.value!==String(U.win)){if(![...fw.options].some(o=>o.value===String(U.win)))fw.insertAdjacentHTML('beforeend',`<option value="${U.win}">${U.win} sem</option>`);fw.value=String(U.win)}}
  $$('#fmode button').forEach(b=>b.classList.toggle('on',b.dataset.m===U.qmode));$('#gw').classList.toggle('qm',U.qmode==='metrado');$('#gw').classList.toggle('qp',U.qmode==='personal');
  $('#fonly').checked=U.onlyWin;$('#fpastc').checked=!!U.showPast;$('#frestr').checked=U.onlyRestr;
  {let no=0;for(const a of S.act.values())if(a.obs&&vset.has(pisoOfAmb(a.ambId)))no++;if(!no&&U.onlyObs)U.onlyObs=false;$('#lobs').hidden=!no;$('#nobs').textContent=no||'';$('#fobs').checked=U.onlyObs}$('#fchg').checked=U.changes;
  $('#gw').classList.toggle('meet',U.meeting);$('#gw').classList.toggle('ro-mode',!canWrite);
  const days=winDays();const dset=new Set(days.map(x=>x.d));
  {const fc=$('#fcom');if(fc&&typeof lkcPillHtml==='function'){const hh=lkcPillHtml();if(fc.dataset.h!==hh){fc.innerHTML=hh;fc.dataset.h=hh}}}
  {const fh=$('#fhit');if(fh&&typeof hitPillHtml==='function'){const hh=U.cliv?'':hitPillHtml();if(fh.dataset.h!==hh){fh.innerHTML=hh;fh.dataset.h=hh}}}
  {const fd=$('#fday');const wIn=U.wkF&&U.wkF>=U.week&&U.wkF<U.week+U.win;const hv=U.day&&days.some(x=>x.d===U.day)?`<span class="dpill">Solo ${DOWN[(pd(U.day).getUTCDay()+6)%7].toLowerCase()} ${fmtD(U.day)}<button id="fdayx" aria-label="Ver todos los días" title="Ver todos los días">&times;</button></span>`:wIn?`<span class="dpill">Solo semana ${U.wkF} (${fmtD(weekDays(U.wkF)[0])} – ${fmtD(weekDays(U.wkF)[5])})<button id="fdayx" aria-label="Ver todas las semanas" title="Ver todas las semanas">&times;</button></span>`:'';if(fd.innerHTML!==hv){fd.innerHTML=hv;const bx=$('#fdayx');if(bx)bx.onclick=()=>{U.day='';U.wkF=0;requestRender()}}}
  /* (auditoría de código 08/10, L5) los días de «Solo semana N» se calculan una vez, no por día de cada actividad */
  const cnt={};{const wkS=U.wkF?new Set(weekDays(U.wkF)):null;for(const a of S.act.values()){const ad=Array.isArray(a.days)?a.days:[];if(vset.has(pisoOfAmb(a.ambId))&&(U.day?ad.includes(U.day):wkS?ad.some(d=>wkS.has(d)):ad.some(d=>dset.has(d))))cnt[a.sc]=(cnt[a.sc]||0)+1}}
  const present=new Set();for(const a of S.act.values()){const am=S.amb.get(a.ambId);if(!am||!vset.has(pisoOfAmb(a.ambId)))continue;if(U.sector&&am.sectorId!==U.sector)continue;present.add(a.sc)}
  {const fg=$('#fgrp');const hg=lkGrpHtml(present);if(fg.dataset.h!==hg){fg.innerHTML=hg;fg.dataset.h=hg}}
  const sl=scSel();const cons=[...S.con.values()].filter(c=>(present.has(c.id)||sl.includes(c.id))&&grpOk(c.id)).sort((a,b)=>a.name.localeCompare(b.name));
  const lg=cons.map(c=>`<button class="chip${sl.includes(c.id)?' on':''}${sl.length&&!sl.includes(c.id)?' dim':''}" data-id="${c.id}" style="--c:${c.color}" title="${esc((c.partida?c.partida+' · ':'')+'Clic: solo este · Ctrl+clic: sumar o quitar varios')}"><i></i>${esc(c.name)}${cnt[c.id]?` <b>${cnt[c.id]}</b>`:''}</button>`).join('');
  const lge=$('#legend');if(lge.dataset.h!==lg){lge.innerHTML=lg;lge.dataset.h=lg}
  const allIds=[...visPisos().map(p=>p.id),...secs.map(s=>s.id)];
  $('#fcoll').textContent=allIds.length&&allIds.every(id=>U.collapsed.includes(id))?'Desplegar todo':'Plegar todo';moreSync();
  /* Casco (casco.js): vista Tren (partidas en filas, la celda dice techo/piso y sector); durante la revisión de propuestas, la grilla */
  {if(U.lkV==='tipo')U.lkV='tren';/* «Tren tipo» ya no es una vista: se arma en el Tren mismo (casco-tren.js) */
   const tr=CS()&&U.lkV==='tren'&&lkFlowOk()&&typeof csTrenRender==='function';const fl=!tr&&U.lkV==='flujo'&&lkFlowOk();let tw=$('#trw');if(tr&&!tw){tw=document.createElement('div');tw.id='trw';tw.className='trw';$('#flw').after(tw)}
    $('#gw').hidden=fl||tr;$('#flw').hidden=!fl;if(tw)tw.hidden=!tr;$$('#fview button').forEach(b=>b.classList.toggle('on',b.dataset.v===(tr?'tren':fl?'flujo':'grid')));
    if(tr){gridRows=null;LK_PAST=0;LK_DONE=0;LK_GHN=0;LK_MXT=0;csTrenRender(tw,days)}else if(fl){gridRows=null;LK_PAST=0;LK_DONE=0;LK_GHN=0;LK_MXT=0;flowRender($('#flw'),days)}else renderGrid($('#grid'),days,dset)}
  {const fm=$('#fmxp');if(fm){const n=LK_GHN;/* «Asistente de programación» (25-10-2026, antes «Faltan programar»): encendido muestra las filas fantasma de la Matriz y la revisión de flujos; apagado, nada */
    const hv=!(U.cliv&&U.tab==='look')?`<button class="ib lkasis${U.lkGh?' on':''}" role="switch" aria-checked="${!!U.lkGh}" title="Asistente de programación: ${U.lkGh?'encendido. Se ven las actividades que faltan programar (filas fantasma de la Matriz) y la revisión de flujos de cada ambiente. Clic para apagarlo.':'apagado. Clic para ver dentro de cada ambiente lo que falta programar según la Matriz y la revisión de flujos.'}${n?`\n${n} por programar.`:''}${LK_GHOK?'':'\nCon búsqueda o filtros de semana, día, actividades, restricciones u observaciones no se ven las filas fantasma.'}"><span class="lkasw" aria-hidden="true"></span>Asistente${n?`<b class="lkasn" title="${n} por programar">${n}</b>`:''}${U.lkGh&&LK_MXT?`<span class="lkast">${LK_MXT} ✓ en Matriz</span>`:''}</button>`:'';if(fm.innerHTML!==hv)fm.innerHTML=hv}}
  {const fn=$('#fnod');if(fn){const show=(LK_NOD>0||!!U.onlyNod)&&!U.cliv&&U.lkV!=='flujo'&&U.lkV!=='tren';fn.hidden=!show;fn.classList.toggle('on',!!U.onlyNod);fn.setAttribute('aria-pressed',!!U.onlyNod);const tx=`Sin fecha ${LK_NOD}`;if(fn.textContent!==tx)fn.textContent=tx;
    fn.title=U.onlyNod?'Clic: volver a ver todas las filas':`${LK_NOD} actividad${LK_NOD===1?'':'es'} sin terminar no tiene${LK_NOD===1?'':'n'} ningún día programado. Clic: ver solo esas filas para ponerles fecha`}}
  {const fc=$('#fcat');if(fc){const show=(LK_OFF>0||!!U.onlyCat)&&!U.cliv&&U.lkV!=='flujo'&&U.lkV!=='tren';fc.hidden=!show;fc.classList.toggle('on',!!U.onlyCat);fc.setAttribute('aria-pressed',!!U.onlyCat);const tx=`∉ ${LK_OFF}`;if(fc.textContent!==tx)fc.textContent=tx;
    fc.title=U.onlyCat?'Clic: volver a ver todas las filas':`${LK_OFF} actividad${LK_OFF===1?' no está':'es no están'} en el catálogo y no sale${LK_OFF===1?'':'n'} en la Matriz. Clic: ver solo esas filas para asignarlas (toca ∉ en la fila)`}}
  {const fp=$('#fpast');const hv=LK_PAST?`<button class="dpill pastp" title="Sus días ya pasaron y no tienen nada programado desde el ${fmtD(days[0].d)}. No se borran: vuelven a verse al programarles un día.">${LK_PAST} vencida${LK_PAST>1?'s':''} oculta${LK_PAST>1?'s':''} · Ver</button>`:U.showPast?'<button class="dpill pastp">Ocultar vencidas</button>':'';if(fp.innerHTML!==hv)fp.innerHTML=hv}
  {const fd=$('#fdone');const hv=LK_DONE?`<button class="dpill pastp" title="La Matriz las tiene confirmadas como Terminado o No aplica y no tienen días de hoy en adelante. No se borran: siguen en el historial y el PPC.">${LK_DONE} terminada${LK_DONE>1?'s':''} oculta${LK_DONE>1?'s':''} · Ver</button>`:U.showDone?'<button class="dpill pastp">Ocultar terminadas</button>':'';if(fd&&fd.innerHTML!==hv)fd.innerHTML=hv}
  moreSync();
}
/* (auditoría de código 08/10, L6) aviso en la consola, una sola vez por actividad, de la fila que no se pudo dibujar */
const LKBADW=new Set();function lkBadRow(x,err){const id=x&&x.id;if(LKBADW.has(id))return;LKBADW.add(id);console.warn('Lookahead: fila con dato inválido',id,err)}
/* (auditoría de código 08/10, L12) caché del texto de búsqueda por fila (se vacía cuando cambia DV) */
const LKQT={v:-1,m:new WeakMap()};
let LK_NOD=0,LK_OFF=0,LK_PAST=0,LK_DONE=0,LK_GHN=0,LK_GHOK=true,LK_MXT=0,MXT_ON=false;let RVVIS=null; /* en revisión: propuestas que la grilla muestra con los filtros (aunque estén fuera de pantalla) */
/* ---------- P10 · Personal necesario y metrado repartido solo (oct 2026, decidido con el dueño) ----------
   Rendimiento por persona-día: el de la fila (acts.rend) o, si no tiene, el del catálogo (mcat.rend). Filas sin metrado: cuadrilla
   fija opcional (acts.cuad). Personas del día = metrado del día ÷ rendimiento, redondeado hacia arriba (o la cuadrilla fija). */
function persCatRend(x){if(typeof mxCatOfN!=='function'||typeof MX==='undefined')return null;const c=MX.cat.get(mxCatOfN(x));return c&&c.rend>0?+c.rend:null}
const persRend=x=>x&&x.rend>0?+x.rend:persCatRend(x);
function persOf(x,d,rd){if(!x||!(x.days||[]).includes(d))return 0;if(hasM(x)){const q=+(x.qty||{})[d];return q>0&&rd>0?Math.ceil(q/rd-1e-9):0}return x.cuad>0?Math.round(+x.cuad):0}
/* histograma teórico: fila fija al pie de la grilla (tfoot), solo en «Por personal» y con un SC elegido */
let LKHIST='';
function lkHistHtml(days,H1,HIS,HNR){if(!H1)return`<tr class="lkhist"><td class="fx hcap" colspan="9">Elige un subcontratista en la leyenda para ver su histograma de personal.</td><td colspan="${days.length}"></td></tr>`;
  const vals=days.map(x=>HIS.get(x.d)||0);const mx=Math.max(0,...vals);const iM=vals.indexOf(mx);
  return`<tr class="lkhist"><td class="fx hcap" colspan="9"><b>Personal necesario · ${esc(conOf(H1).name)}</b><span>${mx?`pico ${mx} persona${mx===1?'':'s'} el ${fmtD(days[iM].d)}`:'sin personas calculadas'}${HNR?` · ${HNR} fila${HNR===1?'':'s'} sin rendimiento`:''}</span></td>${days.map((x,i)=>{const v=vals[i];return`<td class="hcol${isWork(x.d)?'':' hol'}${i===iM&&mx?' hmax':''}" title="${fmtD(x.d)}: ${v} persona${v===1?'':'s'}"><span style="--h:${mx?Math.round(v/mx*100):0}%"></span><b>${v||''}</b></td>`}).join('')}</tr>`}
/** pone (o quita) el pie del histograma en la tabla; se llama después de cada pintado (también al desplazarse en la grilla grande) */
function lkHistSync(tbl){if(!tbl)return;let f=tbl.tFoot;if(!LKHIST){if(f)f.remove();return}if(!f){f=tbl.createTFoot()}if(f.dataset.h!==LKHIST){f.innerHTML=LKHIST;f.dataset.h=LKHIST}}
/* reparto automático: Configuración › Calendario «Repartir el metrado solo en los días programados» (cal.qauto, activado por defecto).
   Una fila con metrado está en reparto automático si qa===true, o si nunca tuvo cantidades (qa sin definir y sin qty). Editar la cantidad
   de un día la pasa a manual (qa:false). Solo se reparte el saldo en los días desde mañana que no estén cerrados (publicados): lo pasado,
   hoy y lo publicado conservan su cantidad. No corre en modo propuesta del SC ni en la versión cliente. */
const qAutoOn=()=>(P().cal||{}).qauto!==false;
function qAutoElig(x){return qAutoOn()&&!PM()&&!cliOn()&&!!x&&hasM(x)&&(x.qa===true||(x.qa==null&&!Object.values(x.qty||{}).some(v=>v!=null&&+v>0)))}
function qAutoFill(x){const pid=pisoOfAct(x.id);const t=todayIso();const ds=[...new Set(x.days||[])].sort();const open=ds.filter(d=>d>t&&!dayLocked(d,pid));const os=new Set(open);
  const q={};for(const d of ds){if(os.has(d))continue;const v=(x.qty||{})[d];if(v!=null)q[d]=v}
  const sal=r2(x.metrado-Object.values(q).reduce((a,v)=>a+(+v||0),0));
  if(open.length&&sal>0){const each=Math.floor(sal/open.length*100)/100;open.forEach((d,i)=>{const v=i===open.length-1?r2(sal-each*(open.length-1)):each;if(v>0)q[d]=v})}
  return{...x,qty:q,qa:true}}
/* ---------- Ancho del calendario (dic 2026, decidido con el dueño) ----------
   Los días de las semanas elegidas en Vista (3, 6, 12) se reparten todo el ancho de la pantalla: depende de cuántas semanas se ven y del
   espacio, nunca de los datos. Todos miden lo mismo y ninguno baja del mínimo de siempre (22 px; 38 en «Metrado»): si no
   entran, la grilla se desplaza de costado. El sobrante de la división va a la columna Actividad. Los anchos fijos se ponen aquí y en
   app.css se usan como variables (--lw3, --lwa, --dw). El ancho lo avisa un ResizeObserver: leerlo en cada dibujo obligaría a recalcular el diseño. */
const LKFIT={w:0,nd:0,mc:false,k:'',gw:null,ro:null};
function lkFit(nd,mc){if(nd!=null){LKFIT.nd=nd;LKFIT.mc=!!mc}const gw=$('#gw');if(!gw||!LKFIT.nd)return;
  if(LKFIT.gw!==gw){if(LKFIT.ro)LKFIT.ro.disconnect();LKFIT.gw=gw;LKFIT.k='';LKFIT.w=gw.clientWidth;
    LKFIT.ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const w=gw.clientWidth;if(w&&w!==LKFIT.w){LKFIT.w=w;lkFit()}}):null;if(LKFIT.ro)LKFIT.ro.observe(gw)}
  const W=LKFIT.w;if(!W)return;const n=LKFIT.nd,mt=gw.classList.contains('meet'),min=U.qmode==='metrado'?(mt?44:38):mt?26:22;
  const w3=W<1000?96:108,act=W<1000?210:W<1500?250:300;const fix=46+w3+act+40+54+54+(LKFIT.mc?172:0);
  const dw=Math.max(min,Math.floor((W-fix)/n)),rest=Math.max(0,W-fix-dw*n);const k=[W,w3,act+rest,dw].join('|');if(LKFIT.k===k)return;LKFIT.k=k;
  const s=gw.style;s.setProperty('--lkw',W+'px');s.setProperty('--lw3',w3+'px');s.setProperty('--lwa',act+rest+'px');s.setProperty('--dw',dw+'px')}
/* fila cuyo nombre no es de ninguna actividad del catálogo (contador «∉ N» de la barra); se guarda mientras no cambien los datos ni el catálogo */
const LKOC={k:'',m:new WeakMap()};
function lkOffCat(x){const k=DV+'|'+MX.v+'|'+MX.cat.size+'|'+!!MX.ld.cat;if(LKOC.k!==k){LKOC.k=k;LKOC.m=new WeakMap()}let v=LKOC.m.get(x);if(v===undefined){v=mxRowCat(x)==='off';LKOC.m.set(x,v)}return v}
/* ---------- días en riesgo y conteo por semana (etapa 2, dic 2026, regla aprobada por el dueño: docs/ia/lookahead.md) ----------
   Hasta qué día (incluido) no se puede asegurar una actividad con restricciones pendientes: '' = libre; '9999-99-99' = alguna sin
   fecha de compromiso o con el compromiso vencido; si no, el último compromiso (lo que se levanta ese día recién libera el siguiente). */
function lkRiskTo(aid){let m='';const t=todayIso();for(const r of restrPend(aid)){if(r.arch)continue;if(!r.comp||r.comp<t)return'9999-99-99';if(r.comp>m)m=r.comp}return m}
/** ¿el día d (programado) está en riesgo? Lo pasado, lo ya registrado hoy y lo terminado no se marcan */
const lkRiskDay=(x,d,to,t)=>!!to&&d>=t&&d<=to&&!(d===t&&recOf(d,x.id))&&!libDay(x,d);
/** los conteos van aparte del HTML del encabezado: si fueran parte de él, cada cambio rehacería toda la tabla */
let LKWK=null;
function lkWkSync(tbl){if(!tbl||!tbl.tHead)return;tbl.tHead.querySelectorAll('th.wkh small').forEach(e=>{const c=LKWK&&LKWK.get(+e.parentElement.dataset.wkh);const k=c?c.n+'|'+c.r:'';if(e.dataset.k===k)return;e.dataset.k=k;
  e.innerHTML=c?`${c.n} act.${c.r?` · <b>${c.r} en riesgo</b>`:''}`:'';e.title=c?`${c.n} actividad${c.n===1?'':'es'} con días en la semana (de lo que se ve con los filtros)${c.r?`; ${c.r} con algún día en riesgo: su restricción no tiene compromiso, está vencida o se levanta ese día o después`:''}`:''})}
/* ---------- subcontratistas por ambiente y día (etapa 3, dic 2026, regla aprobada por el dueño: docs/ia/lookahead.md) ----------
   Cuenta SC distintos con ese día programado en el ambiente: TODOS, aunque haya filtros (filtrar un SC no debe esconder con quién
   se cruza). No cuenta lo que sigue después de darse por terminada ni lo que una propuesta quita. */
function lkAmbScs(acts,d){const M=new Map();for(const x of acts){if(x._rv&&x._rv.del||!Array.isArray(x.days)||!x.days.includes(d)||libDay(x,d))continue;const L=M.get(x.sc);if(L)L.push(x);else M.set(x.sc,[x])}return M}
const gridActs=new Map();
function lkAmbDays(a,acts,days,DI){gridActs.set(a.id,acts);return days.map((x2,k)=>{const n=lkAmbScs(acts,x2.d).size;return`<td class="ad${DI[k].post}">${n?`<button type="button" class="adn n${Math.min(n,3)}" data-adn="${a.id}|${x2.d}" title="${DI[k].f}: ${n} subcontratista${n===1?'':'s'} en el ambiente · toca para ver quiénes">${n}</button>`:''}</td>`}).join('')}
function lkAmbRiskHtml(vis,dset,t){let n=0;for(const x of vis){const to=lkRiskTo(x.id);if(to&&Array.isArray(x.days)&&x.days.some(d=>dset.has(d)&&lkRiskDay(x,d,to,t)))n++}return n?` · <b title="Actividades con algún día en riesgo en las semanas a la vista">${n} en riesgo</b>`:''}
function lkAmbPop(btn){const[id,d]=btn.dataset.adn.split('|');const a=S.amb.get(id);if(!a)return;
  /* las mismas filas con que se dibujó el número (en una versión guardada no son las de hoy) */
  const M=lkAmbScs(gridActs.get(id)||actsOfAmb(id),d);
  openPop(btn,`<div class="ph">${esc(a.name||a.code)} · ${fmtD(d)}</div><div class="adl">${[...M].map(([sc,L])=>{const c=conOf(sc);return`<div style="--c:${c.color}"><i></i><span><b>${esc(c.name)}</b>${L.map(x=>esc(x.name||'Sin nombre')).join(', ')}</span></div>`}).join('')}</div>${M.size>1?`<div class="ptx">${M.size} subcontratistas el mismo día: coordina el orden o quién entra primero.</div>`:''}`,{})}
/** ids de los ambientes a la vista (piso y sector elegidos), para «Plegar ambientes» */
const lkAmbIds=()=>{const L=[];for(const{secs}of visTree())for(const{s,ambs}of secs)if(!U.sector||U.sector===s.id)for(const{a}of ambs)L.push(a.id);return L};
const lkAmbAll=()=>{const L=lkAmbIds();return L.length>0&&L.every(id=>U.collapsed.includes(id))};
function lkFoldAmbs(){const L=lkAmbIds(),all=lkAmbAll(),s=new Set(L);
  U.collapsed=all?U.collapsed.filter(x=>!s.has(x)):[...new Set([...U.collapsed,...L])];saveUI();requestRender()}
/** abre el ambiente si estaba plegado (antes de mostrar o crear algo adentro) */
function lkOpenAmb(id){if(U.collapsed.includes(id)){U.collapsed=U.collapsed.filter(x=>x!==id);saveUI();return true}return false}
function renderGrid(tbl,days,dset){LK_PAST=0;LK_OFF=0;LK_NOD=0;LK_DONE=0;LK_GHN=0;LK_MXT=0;const hideDone=!U.showDone&&!(U.ver&&U.verMode==='ver')&&typeof mxDoneSt==='function';const w0=days.length?days[0].d:'';const hidePast=!U.showPast&&!!w0&&!(U.ver&&U.verMode==='ver');
  const CV=!!(U.cliv&&U.tab==='look');const CI=CV?CLI_INT:null;const LATE=null;
  const today=todayIso();const pr=pendRestr();const bases=CV?null:pmBases()||(U.ver&&U.verMode==='cmp'&&VERD.get(U.ver)?.ready?verBases(VERD.get(U.ver)):U.changes?baselines():null);const RV=!CV&&revOn();RVVIS=RV?new Set():null;const RVF=RV&&!U.revCtx;const PPV=RV||CV?null:propOverlay();const pmM=PM()?new Set(myScsI()):null;
  const q=U.q.trim().toLowerCase();if(U.day&&!dset.has(U.day))U.day='';if(U.wkF&&(U.wkF<U.week||U.wkF>=U.week+U.win))U.wkF=0;const wkSet=U.wkF?new Set(weekDays(U.wkF)):null;const aset=U.acts.length?new Set(U.acts):null;const qs=q?q.split(/[,;]/).map(t=>t.trim()).filter(Boolean):[];const filt=!!((revOn()&&!U.revCtx)||q||aset||U.sc||grpOn()||U.onlyWin||U.onlyRestr||U.onlyObs||U.onlyCat||U.onlyNod||U.day||U.wkF);
  /* grupo de especialidades (grupos.js): las filas de los otros grupos van a una fila resumen por ambiente */
  const GRP=!CV&&!RV&&grpOn();
  const CATN=!CV&&!(U.ver&&U.verMode==='ver')&&typeof mxRowCat==='function';
  const conOpts=[...S.con.values()].sort((a,b)=>a.name.localeCompare(b.name));
  /* (auditoría de código 08/10, L6) días que no son una lista (dato dañado) se leen como «sin días» en vez de romper la grilla */
  const DY=x=>Array.isArray(x.days)?x.days:[];
  /* (auditoría de código 08/10, L12) texto de búsqueda de cada fila: se arma una vez por versión de los datos (DV) */
  if(LKQT.v!==DV){LKQT.m=new WeakMap();LKQT.v=DV}
  /* (auditoría de código 08/10, L3) lo de cada día que no depende de la fila (clases, fecha, si ya pasó) se calcula una vez por dibujo */
  const DI=days.map(x2=>({pre:'d'+(isWork(x2.d)?'':' hol'),post:(x2.i===0?' wk0':'')+(x2.d===today?' tdy':'')+(x2.d===U.day?' dsel':'')+(typeof hitDayCls==='function'?hitDayCls(x2.d):''),f:fmtD(x2.d),past:x2.d<=today}));
  /* Und · Metrado · Saldo solo donde se usan: «Metrado», «Personal» y la revisión de propuestas (el SC puede cambiar el metrado) */
  const nd=days.length;const MC=U.qmode==='metrado'||(U.qmode==='personal'&&!CV)||RV,fx=MC?9:6;lkFit(nd,MC);const LKCO=!CV&&typeof lkcOn==='function'&&lkcOn();/* Control de proyecto no edita: su ⋯ solo abre los comentarios (los ingenieros comentan desde el ⋯ al programar) */const LKCP=LKCO&&typeof isPlanArea==='function'&&isPlanArea();const ro=canWrite&&!PM()?'':' readonly';const roS=CV?' readonly':ro;const QM=U.qmode==='metrado';/* la tira de flujos solo con el «Asistente de programación» encendido (25-10-2026) */const FSTRIP=U.lkGh&&!CV&&!(U.ver&&U.verMode==='ver')&&typeof frevStripMap==='function'?frevStripMap():null;const PERS=U.qmode==='personal'&&!CV;const H1=PERS&&scSel().length===1?scSel()[0]:'';const HIS=H1?new Map(days.map(x=>[x.d,0])):null;let HNR=0;
  /* (auditoría de código 08/10, L2) el HTML de cada fila se arma recién cuando se pinta (LkRow): en el Lookahead grande, solo
     las filas visibles. Lo que la fila lee de afuera se fija aquí (o lo repone lkCtx al armarla después, al desplazarse). */
  const ctx=lkCtx();lkuSet(ctx);
  let head='<colgroup><col class="s0"><col class="s3"><col class="s4">'+(MC?'<col class="cU"><col class="cM"><col class="cS">':'')+'<col class="cN"><col class="cI"><col class="cF">'+'<col>'.repeat(nd)+'</colgroup>';
  head+='<thead><tr><th class="fx s0" rowspan="2">Ítem</th><th class="fx s3" rowspan="2">Subcontratista</th><th class="fx s4" rowspan="2">Actividad</th>'+(!MC?'':'<th class="fx cU" rowspan="2">Und</th><th class="fx cM" rowspan="2">Metrado</th>'+(PERS?'<th class="fx cS" rowspan="2" title="Con metrado: rendimiento por persona al día (vacío = el del catálogo). Sin metrado: cuadrilla fija (personas)">Rend.</th>':'<th class="fx cS" rowspan="2" title="Metrado total menos lo programado">Saldo</th>'))+'<th class="fx cN" rowspan="2" title="Días programados">Días</th><th class="fx cI" rowspan="2">Inicio</th><th class="fx cF" rowspan="2"><button type="button" class="ib foldamb" data-foldamb="1" title="Una línea por ambiente, con cuántos subcontratistas hay cada día">'+(lkAmbAll()?'▸ Abrir ambientes':'▾ Plegar ambientes')+'</button>Fin</th>';
  for(let w=U.week;w<U.week+U.win;w++){const wd=weekDays(w);head+=`<th class="wkh${U.wkF===w?' wsel':''}" colspan="6" data-wkh="${w}" title="${U.wkF===w?'Clic para ver todas las semanas':'Clic para ver solo las actividades de la semana '+w}"><b>Sem ${w}</b><span>${fmtD(wd[0])} – ${fmtD(wd[5])}</span><small></small></th>`}
  head+='</tr><tr>';
  days.forEach(x=>{const nw=nwReason(x.d);head+=`<th class="dh${x.i===0?' wk0':''}${x.d===today?' tdy':''}${x.d===U.day?' dsel':''}${nw?' hol':''}" data-dh="${x.d}" title="${nw?esc(nw)+' · ':''}${x.d===U.day?'Clic para ver todas las actividades':'Clic para ver solo las actividades del '+fmtD(x.d)}"><b>${DL[x.i]}</b>${x.d.slice(8)}${typeof hitMark==='function'?hitMark(x.d):''}</th>`});
  head+='</tr></thead>';
  const rows=[];let shown=0;
  /* al buscar o filtrar filas sueltas, los ambientes se abren: un resultado no puede quedar escondido en uno plegado */
  const FOPEN=!!(RV||qs.length||aset||U.onlyWin||U.onlyRestr||U.onlyObs||U.onlyCat||U.onlyNod||U.day||wkSet);
  const LIVE=!CV&&!(U.ver&&U.verMode==='ver');const wkOf=new Map();LKWK=null;
  if(LIVE){LKWK=new Map();for(let w=U.week;w<U.week+U.win;w++){LKWK.set(w,{n:0,r:0});for(const d of weekDays(w))wkOf.set(d,w)}}
  /* faltan programar (Matriz): filas fantasma dentro de cada ambiente; solo con los filtros de piso/sector/SC */
  const GH=CV||(U.ver&&U.verMode==='ver')?null:lkGhosts();const fOk=!(qs.length||U.onlyWin||U.onlyRestr||U.onlyObs||U.onlyCat||U.onlyNod||U.day||wkSet||aset||RV);const ghOk=!!GH&&fOk;const MXT_CNT=fOk&&!CV&&!(U.ver&&U.verMode==='ver')&&typeof mxRowWarn==='function';LK_GHOK=ghOk||MXT_CNT;MXT_ON=!!U.lkGh&&MXT_CNT;
  for(const{p,secs}of visTree()){
    const snapW=bases&&bases.get(p.id);const snap=snapW?snapW.snap||{}:null;
    const blocks=[];let pAmb=0,pAct=0;
    for(const{s,ambs}of secs){
      if(U.sector&&U.sector!==s.id)continue;
      const list=[];let nAct=0;
      for(const{a,acts}of ambs){
        let nPast=0,nDone=0;const OG=[];
        const vis=acts.filter(x=>{
          if(RVF&&!x._rv)return false;
          const xd=DY(x);
          const kp=LK_KEEP.has(x.id);
          if(hidePast&&!kp&&!x._rv&&!SELA.has(x.id)&&!LK_SHOW.has(x.id)&&xd.length&&!xd.some(d=>d>=w0)){nPast++;return false}
          /* terminada y confirmada en la Matriz: el ambiente queda limpio para programar («Ver terminadas» las muestra) */
          if(hideDone&&!kp&&!x._rv&&!SELA.has(x.id)&&!LK_SHOW.has(x.id)&&mxDoneSt(x)==='ok'){nDone++;return false}
          let og=false;if(!scOk(x.sc)){if(!GRP||grpOk(x.sc))return false;og=true}
          if(U.onlyWin&&!kp&&!xd.some(d=>dset.has(d)))return false;
          if(U.onlyRestr&&!pr.get(x.id))return false;
          if(U.onlyObs&&!x.obs)return false;
          if(U.day&&!kp&&!xd.includes(U.day)&&!recOf(U.day,x.id))return false;
          if(wkSet&&!kp&&!xd.some(d=>wkSet.has(d)))return false;
          if(aset&&!aset.has(an(x.name)))return false;
          if(qs.length){let t=LKQT.m.get(x);if(t===undefined){t=(x.name+' '+a.name+' '+a.code+' '+conOf(x.sc).name).toLowerCase();LKQT.m.set(x,t)}if(!qs.some(w=>t.includes(w)))return false}
          if(og){OG.push(x);return false}
          const off=CATN&&lkOffCat(x),nod=LIVE&&!xd.length&&!!String(x.name||'').trim()&&!DONE.has(x.id)&&!(typeof mxDoneSt==='function'&&mxDoneSt(x)==='ok');
          if(U.onlyCat&&CATN&&!kp&&!off||U.onlyNod&&LIVE&&!kp&&!nod)return false;
          if(off)LK_OFF++;if(nod)LK_NOD++;
          return true});
        if(LIVE)for(const x of vis){if(x._rv&&x._rv.del)continue;const to=lkRiskTo(x.id);let ws=null,rs=null;for(const d of DY(x)){const w=wkOf.get(d);if(w===undefined)continue;(ws=ws||new Set()).add(w);if(to&&lkRiskDay(x,d,to,today))(rs=rs||new Set()).add(w)}
          if(ws)for(const w of ws)LKWK.get(w).n++;if(rs)for(const w of rs)LKWK.get(w).r++}
        if(HIS)for(const x of vis){if(x.sc!==H1)continue;const rd=persRend(x);if(hasM(x)&&!rd&&(x.days||[]).some(d=>HIS.has(d)))HNR++;for(const d of x.days||[])if(HIS.has(d))HIS.set(d,HIS.get(d)+persOf(x,d,rd))}
        LK_PAST+=nPast;LK_DONE+=nDone;
        /* opción B (11/10): terminadas en la Matriz y aún programadas desde mañana; con «Faltan programar» encendido */
        /* C-15 (tanda 2): también lo «No aplica» de la Matriz (mxRowWarn 'n'); el chip dice cuántas de cada una */
        /* se cuentan aunque «Faltan programar» esté apagado: así la píldora aparece (antes, sin fantasmas no salía y no había cómo verlas) */
        let nT=0,nTn=0;if(MXT_CNT)for(const x of vis){const w=mxRowWarn(x);if(w){nT++;if(w==='n')nTn++}}LK_MXT+=nT;if(!MXT_ON){nT=0;nTn=0}
        /* C-16 (tanda 2): tren invertido dentro del ambiente (matriz-tren.js, con caché por ambiente) */
        const TI=CV||typeof lkTrInv!=='function'?null:lkTrInv(a.id,acts);const nI=TI?vis.reduce((s,x)=>s+(TI.has(x.id)?1:0),0):0;
        const gAll=GH&&(!U.sector||U.sector===s.id)?(GH.get(a.id)||[]).filter(g=>!g.rows.some(id=>vis.some(x=>x.id===id))):[];LK_GHN+=gAll.length;const gVis=ghOk?gAll:[];const gh=gVis.length&&U.lkGh&&!GHT.has(a.id)?gVis:[];
        if(!vis.length&&!gh.length&&(filt||acts.length>nPast+nDone))continue;
        nAct+=vis.length;list.push({a,vis,acts,gh,gN:U.lkGh?gVis.length:0,nT,nTn,TI,nI,OGI:GRP?lkOgItems(a.id,OG):[]});
      }
      if(filt&&!list.length)continue;
      blocks.push({s,list,nAmb:list.length,nAct});pAmb+=list.length;pAct+=nAct;
    }
    if((filt||U.sector)&&!blocks.length)continue;
    const pc=U.collapsed.includes(p.id);
    rows.push(new LkRow('p:'+p.id,()=>`<tr class="piso" data-piso-row="${p.id}"><td class="secc" colspan="${fx+nd}"><div class="secin"><button class="tg${pc?' cl':''}" data-tg="${p.id}" aria-label="Plegar piso">&#9662;</button><span class="p-code">${esc(p.code)}</span><input class="ci" data-piso="${p.id}" data-f="name" value="${esc(p.name)}" aria-label="Nombre del piso"${roS}><span class="meta">${blocks.length} sect. · ${pAmb} amb. · ${pAct} act.</span>${CI?cliBufBtn('p',p.id):''}${canWrite&&!CV?`<button class="ib" data-addsec="${p.id}">+ Sector</button><button class="ab" data-pisomenu="${p.id}" aria-label="Opciones del piso" title="Opciones del piso">&#8943;</button>`:''}</div></td></tr>`));
    if(pc)continue;
    if(!blocks.length)rows.push(new LkRow('pe:'+p.id,()=>`<tr><td colspan="${fx+nd}"><div class="empty" style="padding:18px 16px;text-align:left">Este piso aún no tiene sectores. ${canWrite&&!CV?`<button class="ib" data-addsec="${p.id}">+ Agregar sector</button>`:''}</div></td></tr>`));
    for(const{s,list,nAmb,nAct}of blocks){
      const coll=U.collapsed.includes(s.id);
      rows.push(new LkRow('s:'+s.id,()=>`<tr class="sec" data-sec-row="${s.id}"><td class="secc" colspan="${fx+nd}"><div class="secin"><button class="tg${coll?' cl':''}" data-tg="${s.id}" aria-label="Plegar sector">&#9662;</button><span class="sc-code">${esc(s.code)}</span><input class="ci" data-sec="${s.id}" data-f="name" value="${esc(s.name)}" aria-label="Nombre del sector"${roS}><span class="meta">${nAmb} amb. · ${nAct} act.</span>${CI?cliBufBtn('s',s.id):''}${canWrite&&!CV?`<button class="ib" data-addamb="${s.id}">+ Ambiente</button><button class="ab" data-secmenu="${s.id}" aria-label="Opciones del sector" title="Opciones del sector">&#8943;</button>`:''}</div></td></tr>`));
      if(coll)continue;
      for(const{a,vis,acts,gh,gN,nT,nTn,TI,nI,OGI}of list){
        /* n.º de cada actividad en su ambiente: se calcula al armar la primera fila del ambiente que se pinta */
        let nIx0=null;const nIx={get:id=>{if(!nIx0){nIx0=new Map();acts.forEach((y,k)=>nIx0.set(y.id,k+1))}return nIx0.get(id)}};
        const rs=Math.max(1,vis.length+gh.length+OGI.length),fold=!FOPEN&&U.collapsed.includes(a.id);
        /* el ambiente es una fila de título (dic 2026, decidido con el dueño): antes era una columna combinada que le quitaba ancho al calendario */
        rows.push(new LkRow('h:'+a.id+':'+(fold?0:rs),()=>{const chips=`${gN?`<button class="ghchip${gh.length?' on':''}" data-ghamb="${a.id}" title="${gh.length?'Ocultar':'Ver'} lo que la Matriz da como pendiente y falta programar en este ambiente">${gh.length?'−':'+'}${gN} por programar</button>`:''}${nT?`<button class="ghchip mxtc" data-mxtamb="${a.id}" title="La Matriz las da como ${nTn===nT?'«No aplica»':nTn?'terminadas o «No aplica»':'terminadas'}, pero siguen programadas desde mañana (días rayados). Clic: ver cuáles">${nTn===0?nT+' ✓':nTn===nT?nT+' no aplica':(nT-nTn)+' ✓ · '+nTn+' no aplica'} en Matriz</button>`:''}${FSTRIP&&FSTRIP.has(a.id)?fstripHtml(FSTRIP.get(a.id),a.id):''}${nI?`<span class="ghchip tinvc" title="${esc(vis.filter(x=>TI.has(x.id)).map(x=>x.name+': '+lkTrInvTip(TI.get(x.id))).join('\n'))}">⚠ ${nI} fuera de secuencia</span>`:''}${LKCO?lkcAmbChip(a):''}${a.hito?`<span class="hbadge" title="Hito ${esc(a.hitoLabel||'')}: ${fmtD(a.hito)}">&#9873; ${esc(a.hitoLabel||'Hito')} ${fmtS(a.hito)}</span>`:''}`;return`<tr class="ambh" data-ambh="${a.id}"><td class="amb" colspan="3"><div class="ambin"><div class="ambl"><button class="tg${fold?' cl':''}" data-tg="${a.id}" aria-expanded="${!fold}"${FOPEN?' disabled title="Con este filtro los ambientes se muestran abiertos"':` title="${fold?'Desplegar':'Plegar'} el ambiente"`} aria-label="Plegar ambiente">&#9662;</button><input class="ci amc" data-amb="${a.id}" data-f="code" value="${esc(a.code)}" aria-label="Código del ambiente" size="${Math.max(5,String(a.code||'').length+1)}"${roS}><textarea class="ci an" rows="1" data-amb="${a.id}" data-f="name" aria-label="Ambiente"${roS}>${esc(a.name)}</textarea>${canWrite?`<button class="ab" data-ambmenu="${a.id}" aria-label="Opciones del ambiente">&#8943;</button>`:LKCP?`<button class="ab" data-lkc="amb:${a.id}" aria-label="Comentarios del ambiente" title="Comentarios">&#8943;</button>`:''}${(canWrite&&!ro)||PM()?`<button class="ab adda" data-addact="${a.id}" aria-label="Agregar actividad a este ambiente" title="Agregar actividad a este ambiente">+</button>`:''}${CI?cliBufBtn('a',a.id):''}</div>${chips?`<div class="ambc">${chips}</div>`:''}</div></td><td class="ambm" colspan="${fx-3}"><span class="meta">${vis.length} act.${LIVE&&!RV?lkAmbRiskHtml(vis,dset,today):''}</span>${!vis.length&&!gh.length&&canWrite?`<button class="ib" data-addact="${a.id}">+ Actividad</button>`:''}</td>${CV?`<td colspan="${nd}"></td>`:lkAmbDays(a,acts,days,DI)}</tr>`}));
        if(fold||(!vis.length&&!gh.length)){shown++;continue}
        /* las fantasmas se ubican según el tren de trabajo (matriz-tren.js); las filas reales no cambian de orden */
        const MS=(gh.length&&typeof lkGhMerge==='function'?lkGhMerge(vis,gh):vis.map(x=>({x})).concat(gh.map(g=>({g})))).concat(OGI);
        MS.forEach((it,i)=>{
          if(it.o){shown++;const f0=i===0;rows.push(new LkRow('x:o'+a.id+'_'+it.o.g,()=>lkOgRow(a,it.o,f0,MC,days,DI,nd)));return}
          if(it.g){const g=it.g;shown++;const f0=i===0;rows.push(new LkRow('x:g'+a.id+'_'+g.c.id,()=>lkGhostRow(a,g,f0,MC,days,DI,nd)));return}
          const x=it.x;
          shown++;if(RVVIS&&x._rv)RVVIS.add(x.id);
          const rk='x:'+x.id;
          rows.push(new LkRow(rk,()=>{
          /* (auditoría de código 08/10, L6) una fila con datos dañados se muestra como «⚠ dato inválido»: no deja la grilla en blanco */
          try{
          const c=conOf(x.sc);const st=actStats(x);const ds=new Set(DY(x));const ci=CI&&CI.get(x.id);const cis=ci&&ci!==x?new Set(ci.days||[]):null;const lt=LATE&&LATE.get(x.id);
          const sd=snap?new Set(snap[x.id]||[]):null;const isNew=snap&&!(x.id in snap);
          const roA=x._rv?' readonly':canWrite&&(!pmM||pmM.has(x.sc))?'':' readonly';const pv=PPV&&PPV.get(x.id);const rvC=x._rv?revConflicts(x):null;const rvSel=REVSEL&&REVSEL.id===x.id;const rvP=rvSel&&REVSEL.k&&x._rv&&!x._rv.del?new Set((x.days||[]).map(d=>wshift(d,REVSEL.k))):null;
          let h=`<tr class="ar${i===0?' first':''}${it.og?' ogx':''}${LKROW===x.id?' rsel':''}${SELA.has(x.id)?' asel':''}${x._del?' pdel':''}${pv?' prow':''}${pmM?(pmM.has(x.sc)?' pmown':' pmro'):''}${x._rv?' rvrow'+(x._rv.del?' rvdel':'')+(x._rv.isNew?' rvnew':'')+(rvSel?' rvsel':''):RV?' rvctx':''}" data-a="${x.id}" style="--c:${c.color};--qc:${lum(c.color)>.55?'#1b1b1b':'#fff'}"><td class="s0"><div class="s0in"><span class="anum${canWrite&&!roA&&!x._rv&&!PM()?' dg':''}" title="${canWrite&&!roA&&!x._rv&&!PM()?'Actividad n.º '+nIx.get(x.id)+' del ambiente · arrástrala para cambiar el orden':'Actividad n.º '+nIx.get(x.id)+' del ambiente'}">${nIx.get(x.id)||''}</span>${canWrite&&!roA?`<button class="rb" data-actmenu="${x.id}" aria-label="Opciones de la actividad">&#8942;</button>`:CI?cliBufBtn('x',x.id,x):LKCP&&!x._rv?`<button class="rb" data-lkc="act:${x.id}" aria-label="Comentarios de la actividad" title="Comentarios">&#8942;</button>`:''}${CV?cliRowMark(x.id):''}</div></td>`;
          h+=`<td class="s3 sc" style="--c:${c.color}"><select class="ci" data-a="${x.id}" data-f="sc" data-lz="1" aria-label="Subcontratista"${canWrite&&!roA?'':' disabled'}><option value="${x.sc}" selected>${esc(c.name)}</option></select></td>`;
          /* (auditoría de código 08/10, L1) liberación, catálogo y alertas de la Matriz: una vez por fila (antes, 2 a 4 veces cada uno) */
          const prn=pr.get(x.id);const lb=typeof libOf==='function'?libOf(x.id):null;const lst=lb?lb.st:'';const mxc0=typeof mxRowCat==='function'?mxRowCat(x):null;/* «∉» solo con el filtro del contador encendido (#fcat): en cada fila era ruido */const mxc=mxc0==='off'&&!U.onlyCat?null:mxc0;
          const mxw=typeof mxRowWarn==='function'?mxRowWarn(x):null;const mxd=false; /* sin «✓?»: el Lookahead solo recomienda desde la Matriz (10/10) */
          const nb=(x.obs?1:0)+((prn||isNew)?1:0)+(lst?1:0)+(mxw||mxd?1:0)+(mxc?1:0)+(!CV&&typeof mobRowN==='function'&&mobRowN(x)?1:0);
          h+=`<td class="s4 act${nb>=3?' hb2 hb3':nb>=2?' hb2':nb?' hb':''}">${x._rv?revCellHtml(x,rvSel):''}<span class="anv" aria-hidden="true">${esc(x.name)}</span>${LKCO?lkcRowMark(x):''}<input class="ci" data-a="${x.id}" data-f="name" value="${esc(x.name)}" placeholder="Nueva actividad" aria-label="Actividad"${roA?roA:' list="dlact" autocomplete="off"'}${pv?` title="Propuesta de ${esc(conOf(pv.sc).name)}"`:` title="${esc(x.name)}"`}>${x.obs?`<span class="obadge${prn?' sh':''}" data-obs="${x.id}" role="button" tabindex="0" title="${esc(x.obs)}">!</span>`:''}${!CV&&typeof mxRowBadge==='function'?mxRowBadge(x,(x.obs?1:0)+(prn?1:0)+(lst?1:0),{cat:mxc,warn:mxw,done:mxd}):''}${!CV&&typeof libBadge==='function'?libBadge(x,lb).replace('class="lqbadge"',(prn||isNew||x.obs)?'class="lqbadge sh"':'class="lqbadge"'):''}${prn?`<span class="rbadge" data-goto-restr="${x.id}" title="${esc(restrTip(x.id))}">R${prn>1?prn:''}</span>`:isNew?'<span class="nbadge" title="Actividad nueva respecto al plan congelado">NUEVA</span>':''}${lt?`<span class="clate" title="Termina el ${fmtD(lt.end)}: pasa la fecha emitida al cliente (${fmtD(lt.cli)}). La holgura se consumió.">⚑</span>`:''}</td>`;
          if(MC)h+=`<td class="cU"><input class="ci" data-a="${x.id}" data-f="und" value="${esc(x.und||'')}" aria-label="Unidad"${roA}></td><td class="cM"><input class="ci num" inputmode="decimal" data-a="${x.id}" data-f="metrado" value="${x.metrado??''}" aria-label="Metrado"${QM&&!hasM(x)?' placeholder="total"':''}${roA}>${x._rv&&x._rv.off&&(x._rv.off.metrado??null)!==(x.metrado??null)?`<span class="rvw" title="Metrado vigente">antes ${x._rv.off.metrado??'—'}</span>`:''}</td>`;
          const mq=hasM(x),ps=mq?progSum(x):0,sal=mq?r2(x.metrado-ps):null;const qmode=QM;
          /* modo metrado: si hay días marcados sin cantidad y queda saldo, el saldo se vuelve un botón que lo reparte en esos días */
          const nq=qmode&&mq&&sal>0&&!roA&&canWrite?(x.days||[]).filter(d=>(x.qty||{})[d]==null).length:0;
          if(MC){if(PERS){const rd=persRend(x),rc=x.rend>0?null:persCatRend(x);h+=mq?`<td class="cS cP" title="Rendimiento en ${esc(x.und||'und')} por persona al día${rc?' (del catálogo de la Matriz)':''}: lo que escribas se guarda en el catálogo y lo usan todas las filas de esta actividad"><input class="ci num" inputmode="decimal" data-a="${x.id}" data-f="rend" value="${x.rend??(rc!=null?rc:'')}" placeholder="rend." aria-label="Rendimiento por persona al día"${roA}></td>`:`<td class="cS cP" title="Sin metrado: escribe la cuadrilla fija (personas por día) si quieres que cuente en el histograma"><input class="ci num" inputmode="numeric" data-a="${x.id}" data-f="cuad" value="${x.cuad??''}" placeholder="pers." aria-label="Cuadrilla fija (personas por día)"${roA}></td>`}else
          h+=mq?`<td class="cS${sal<0?' neg':sal===0?' zero':''}" title="Programado ${fq(ps)} de ${fq(x.metrado)} ${esc(x.und||'')}${sal<0?' · excede en '+fq(-sal):''}">${nq?`<button type="button" class="qrep" data-qrep="${x.id}" title="Repartir el saldo (${fq(sal)} ${esc(x.und||'')}) en partes iguales en los ${nq} día${nq>1?'s':''} sin cantidad">⇢ ${fq(sal)}</button>`:sal<0?'−'+fq(-sal):fq(sal)}</td>`:qmode&&!roA&&canWrite?'<td class="cS qno" title="Escribe primero el metrado total para programar por cantidades">—</td>':'<td class="cS"></td>'}
          h+=`<td class="ro cN">${st.n||''}</td><td class="ro cI">${fmtS(st.ini)}</td><td class="ro cF">${fmtS(st.fin)}</td>`;
          const ptip=(x._rv||pv||PM())?propRowTip(x,pv):'';const ptt=ptip?' · Propuesta: '+esc(ptip):'';
          /* C-16: días adelantados a la predecesora del tren; C-15: el título de los días rayados dice qué marca la Matriz */
          const ti=TI&&TI.get(x.id);const tiT=ti?' · ⚠ '+esc(lkTrInvTip(ti)):'';const mxT=mxw&&MXT_ON?` · La Matriz dice «${MXS[mxw]}»: sigue programada`:'';
          const riTo=LIVE&&prn?lkRiskTo(x.id):'';const riT=riTo?` · En riesgo: ${esc(restrPend(x.id).map(r=>`${r.desc||r.type||'restricción'} (${r.comp?(r.comp<today?'compromiso vencido el ':'compromiso ')+fmtD(r.comp):'sin compromiso'})`).join('; '))}`:'';
          for(let k=0;k<nd;k++){const x2=days[k];const di=DI[k];const on=ds.has(x2.d);let cl=di.pre;
            if(on){cl+=' on';if(k===0||!ds.has(days[k-1].d))cl+=' rs';if(k===nd-1||!ds.has(days[k+1].d))cl+=' re'}
            if(sd){if(on&&!sd.has(x2.d)&&!isNew)cl+=' add';if(!on&&sd.has(x2.d))cl+=' rem'}
            if(pv){if(!on&&pv.add.has(x2.d))cl+=' pa';if(on&&pv.del.has(x2.d))cl+=' pr'}
            if(x._rv){const od=x._rv.off?new Set(x._rv.off.days||[]):null;if(od&&!x._rv.del){if(!on&&od.has(x2.d))cl+=' rvo';if(on&&!od.has(x2.d))cl+=' rvn'}if(on&&rvC&&rvC.has(x2.d))cl+=' rvc';if(rvP&&rvP.has(x2.d))cl+=' rvp'}
            if(cis&&!on&&cis.has(x2.d))cl+=' cin';const mxtD=on&&mxw&&MXT_ON&&x2.d>today;if(mxtD)cl+=' mxt';const tiD=on&&ti&&x2.d<ti.ps;if(tiD)cl+=' tinv';const ri=on&&riTo&&lkRiskDay(x,x2.d,riTo,today);if(ri)cl+=' risk';const lbd=on&&libDay(x,x2.d);if(lbd)cl+=' lib';cl+=di.post;if(a.hito===x2.d)cl+=' hito';
            /* día que no fue por decisión del plan diario: ↷ con el motivo y a dónde pasó */
            const rp=!on&&x.rpl&&x.rpl[x2.d];if(rp)cl+=' rpl';
            /* (auditoría de código 08/10, L6) estado de Campo desconocido: se muestra como «No cumplido» en vez de romper la grilla */
            const rc=di.past?recOf(x2.d,x.id):null;const rst=rc?ST[rc.status]||ST.no:null;const mk=(rc?`<i class="dm ${rst.c}">${rst.i}</i>`:'')+(rp&&!rc?'<i class="dm rp">↷</i>':'');const mt=ptt+(ri?riT:'')+(tiD?tiT:'')+(mxtD?mxT:'')+(rp?` · No fue (plan diario): ${esc(rp.m||'')} → ${rp.to?fmtD(rp.to):''}`:'')+(rvC&&rvC.has(x2.d)?' · Mismo ambiente: '+esc(rvC.get(x2.d).join(', ')):'')+(rc?` · Campo: ${rst.t}${rc.exec!=null?' '+fq(rc.exec)+' '+esc(rc.und||x.und||''):''}${rc.cnc?' ('+esc(rc.cnc)+')':''}`:'');
            /* modo metrado: un día marcado sin cantidad se ve como barra hueca (no como 0): falta escribir cuánto */
            if(PERS&&on){const pr=persRend(x);const v=persOf(x,x2.d,pr);const why=v?`${v} persona${v===1?'':'s'}`:hasM(x)?((x.qty||{})[x2.d]==null?'día sin cantidad':'falta el rendimiento'):'sin metrado ni cuadrilla fija';h+=`<td class="${cl}${v?'':' pz'}" data-d="${x2.d}" title="${di.f}: ${why}${mt}">${v?`<span class="qv">${v}</span>`:''}${mk}</td>`}
            else if(qmode&&mq&&on){const v=(x.qty||{})[x2.d];h+=`<td class="${cl}${v!=null?'':' qz'}" data-d="${x2.d}" title="${di.f}: ${v!=null?fq(v)+' '+esc(x.und||''):'día programado sin cantidad · toca para escribirla'}${mt}">${v!=null?`<span class="qv">${fq(v)}</span>`:''}${mk}</td>`}
            else h+=`<td class="${cl}" data-d="${x2.d}"${lbd?` title="${di.f} · liberado: la actividad se marcó terminada el ${fmtD(DONE.get(x.id))} · toca para reabrirla"`:mt?` title="${di.f}${mt}"`:''}>${mk}</td>`}
          return h+'</tr>';
          }catch(err){lkBadRow(x,err);return`<tr class="ar${i===0?' first':''} lkbad" data-a="${esc(x.id)}"><td class="s0"></td><td class="s3"></td><td class="s4 act" title="Esta fila tiene un dato que la app no entiende. Avísale al administrador.">⚠ dato inválido</td><td colspan="${fx-3+nd}"></td></tr>`}
          }));
        });
      }
    }
  }
  if(!shown&&filt)rows.push({k:'empty',h:`<tr><td colspan="${fx+nd}"><div class="empty">Ninguna actividad coincide con los filtros. <button class="ib" data-clearf="1">Quitar filtros</button></div></td></tr>`});
  if(!S.pis.size)rows.push({k:'nopiso',h:`<tr><td colspan="${fx+nd}"><div class="empty">Todavía no hay datos. ${isAdmin?'Carga <b>datos-iniciales.json</b> desde la pestaña <b>Equipo</b>, o crea un piso con el botón de abajo.':'Pide al administrador que cargue los datos del proyecto.'}</div></td></tr>`});
  if(canWrite&&!filt&&!U.sector&&!U.piso)rows.push({k:'addpiso',h:`<tr class="addrow"><td colspan="3" style="position:sticky;left:0"><div style="padding:0 8px"><button class="ib" data-addpiso="1">+ Nuevo piso</button></div></td><td colspan="${fx-3+nd}"></td></tr>`});
  LKHIST=PERS?lkHistHtml(days,H1,HIS,HNR):'';
  const keep=document.activeElement&&tbl.contains(document.activeElement)?focusKey(document.activeElement):null;
  if(rows.length>=VIRT_MIN){GV={tbl,head,rows,ctx,nd:fx+nd,blocks:gridBlocks(rows),r0:-1,r1:-1};virtPaint(true,keep);markPeers();return}
  GV=null;const tb=tbl.tBodies[0];
  /* si cambian pocas filas se reemplazan solo esas (en un solo armado); si cambian muchas, se redibuja la tabla de una vez:
     reemplazar miles de filas una por una es mucho más lento que un solo innerHTML */
  const same=tb&&gridHead===head&&gridRows&&gridRows.length===rows.length&&tb.rows.length===rows.length&&gridRows.every((r,i)=>r.k===rows[i].k);
  const chg=same?rows.reduce((a,r,i)=>(r.h!==gridRows[i].h&&a.push(i),a),[]):null;
  if(same&&chg.length<=Math.max(40,rows.length*0.15)){if(chg.length){const t=document.createElement('tbody');t.innerHTML=chg.map(i=>rows[i].h).join('');const nr=[...t.rows];chg.forEach((i,j)=>tb.rows[i].replaceWith(nr[j]))}}
  else tbl.innerHTML=head+'<tbody>'+rows.map(r=>r.h).join('')+'</tbody>';
  gridHead=head;gridRows=rows;
  if(keep){const a=document.activeElement;if(!a||!tbl.contains(a))restoreFocus(tbl,keep)}
  lkHistSync(tbl);lkWkSync(tbl);markPeers();
}
/* ---------- Lookahead grande: solo se dibujan las filas que se ven (y un margen) ----------
   Con cientos o miles de actividades, dibujar todas las filas hacía lenta la pestaña. Las filas se agrupan en bloques
   que no cortan un ambiente (por su celda combinada); arriba y abajo van dos filas vacías con la altura de lo que no se
   dibuja, así la barra de desplazamiento es la real. Al desplazarse se dibuja el tramo nuevo. */
const VIRT_MIN=400;let GV=null,vRaf=0,RH=29;const BH=new Map();
/* (auditoría de código 08/10, L2) fila de la grilla con su HTML perezoso: se arma la primera vez que se lee r.h y queda guardado.
   renderGrid sigue recorriendo todas las filas (filtros, contadores, bloques), pero en el Lookahead grande solo se arma el HTML de
   las que virtPaint pinta. LKHB cuenta las filas armadas (lo usan las pruebas). */
let LKHB=0;
class LkRow{constructor(k,f){this.k=k;this.f=f;this.s=null}
  get h(){if(this.s===null){LKHB++;this.s=this.f();this.f=null}return this.s}}
/* lo que la fila lee de afuera y que el dibujo cambia por un momento (versión guardada, revisión de propuestas, vista cliente,
   modo consulta): se guarda al dibujar y se repone mientras se arman filas después (al desplazarse o con gridReveal) */
function lkCtx(){const c={pis:S.pis,sec:S.sec,amb:S.amb,act:S.act,cw:canWrite};
  return fn=>{if(S.pis===c.pis&&S.sec===c.sec&&S.amb===c.amb&&S.act===c.act&&canWrite===c.cw)return fn();
    const o={pis:S.pis,sec:S.sec,amb:S.amb,act:S.act,cw:canWrite};S.pis=c.pis;S.sec=c.sec;S.amb=c.amb;S.act=c.act;canWrite=c.cw;
    try{return fn()}finally{S.pis=o.pis;S.sec=o.sec;S.amb=o.amb;S.act=o.act;canWrite=o.cw}}}
function gridBlocks(rows){const B=[];let cur=null;rows.forEach((r,i)=>{const k=r.k;const cont=cur&&k.startsWith('x:')&&k.split(':').length===2;if(!cont){cur={k,i0:i,n:0};B.push(cur)}cur.n++});return B}
const blockH=b=>BH.get(b.k)??b.n*RH;
const vsp=(h,nd)=>`<tr class="vsp" aria-hidden="true"><td colspan="${nd}" style="height:${Math.max(0,Math.round(h))}px"></td></tr>`;
/* (auditoría de código 08/10, L10) alto del encabezado: se guarda y se vuelve a medir solo si cambia su HTML o la clase de #gw */
const LKTH={k:'',v:0,need:''};
function lkThH(g){const k=g.head+'|'+g.tbl.parentElement.className;if(LKTH.k===k)return LKTH.v;LKTH.need=k;vMeasureSoon();return LKTH.v||(g.tbl.tHead?g.tbl.tHead.offsetHeight:60)}
/* medir después, no justo al escribir (eso obligaba al navegador a calcular el diseño dos veces por dibujo): solo los bloques
   recién puestos o cambiados; lo que sigue en la página ya tiene su alto guardado */
const VMQ=[];let vmRaf=0;
function vMeasureSoon(){if(!vmRaf)vmRaf=requestAnimationFrame(()=>{vmRaf=0;vMeasure()})}
function vMeasure(){const g=GV;
  if(LKTH.need&&g&&g.tbl.isConnected&&g.tbl.tHead&&LKTH.need===g.head+'|'+g.tbl.parentElement.className&&gridHead===g.head){const v=g.tbl.tHead.offsetHeight;if(v){LKTH.k=LKTH.need;LKTH.v=v}}LKTH.need='';
  if(!VMQ.length)return;let sa=0,na=0;
  for(const m of VMQ){const t=m.trs;if(!t.length||!t[0].isConnected||!t[t.length-1].isConnected)continue;let h=0,ha=0,n=0;for(const tr of t){const oh=tr.offsetHeight;h+=oh;if(tr.dataset.a){ha+=oh;n++}}
    if(!h)continue;BH.set(m.k,h);sa+=ha;na+=n}
  VMQ.length=0;if(na)RH=sa/na}
function virtPaint(force,keep){const g=GV;if(!g)return;const tbl=g.tbl;if(!tbl.isConnected)return;const gw=tbl.parentElement;
  /* al desplazarse, el diseño ya está hecho: medir lo pendiente ahora no cuesta y mejora las alturas antes de calcular el tramo */
  if(!force&&VMQ.length)vMeasure();
  const th=lkThH(g);const vh=gw.clientHeight||800,buf=Math.max(700,vh);const top=Math.max(0,gw.scrollTop-th);
  const off=[];let y=0;for(const b of g.blocks){off.push(y);y+=blockH(b)}const total=y;
  let b0=0;while(b0<g.blocks.length-1&&off[b0]+blockH(g.blocks[b0])<top-buf)b0++;
  let b1=b0;while(b1<g.blocks.length-1&&off[b1+1]<top+vh+buf)b1++;
  const r0=g.blocks[b0].i0,r1=g.blocks[b1].i0+g.blocks[b1].n;
  if(!force&&r0===g.r0&&r1===g.r1)return;
  if(keep===undefined)keep=document.activeElement&&tbl.contains(document.activeElement)?focusKey(document.activeElement):null;
  const win=g.rows.slice(r0,r1),nd=g.nd,padT=off[b0],padB=total-off[b1]-blockH(g.blocks[b1]);
  /* (L2) se arma el HTML solo de las filas de este tramo (con el mismo contexto con que se dibujó la grilla) */
  g.ctx(()=>{for(const r of win)r.h});
  const tb=tbl.tBodies[0],prev=gridRows;let fresh=null; /* índices (en win) de filas puestas o cambiadas; null = todas */
  /* (L10) si la tabla ya muestra un tramo de estas filas, se conserva el encabezado y lo que sigue igual: se quitan las filas que
     salieron, se agregan las que entraron y se cambian solo las que cambiaron. Si no calza, se rehace solo el cuerpo. */
  const okDom=tb&&prev&&gridHead===g.head&&tb.rows.length===prev.length+2&&tb.rows[0].classList.contains('vsp');
  if(okDom){const pk=new Map();prev.forEach((r,j)=>pk.set(r.k,j));
    let a=-1,b=-1;for(let i=0;i<win.length;i++){const j=pk.get(win[i].k);if(j!==undefined){a=i;b=j;break}}
    let n=0;if(a>=0)while(a+n<win.length&&b+n<prev.length&&win[a+n].k===prev[b+n].k)n++;
    let ok=n>0&&(a===0||b===0)&&(a+n===win.length||b+n===prev.length);
    if(ok)for(let i=a+n;i<win.length;i++)if(pk.has(win[i].k)){ok=false;break}
    const chg=[];if(ok)for(let i=0;i<n;i++)if(win[a+i]!==prev[b+i]&&win[a+i].h!==prev[b+i].h)chg.push(i);
    if(ok&&chg.length+a+(win.length-a-n)<=Math.max(40,win.length*0.5)){
      const trs=[...tb.rows];const top0=trs[0],bot=trs[trs.length-1];
      for(let j=0;j<b;j++)trs[j+1].remove();for(let j=b+n;j<prev.length;j++)trs[j+1].remove();
      const pre=win.slice(0,a),post=win.slice(a+n);
      if(pre.length||post.length||chg.length){const t=document.createElement('tbody');t.innerHTML=pre.map(r=>r.h).join('')+post.map(r=>r.h).join('')+chg.map(i=>win[a+i].h).join('');const nr=[...t.rows];
        if(pre.length){const f=document.createDocumentFragment();f.append(...nr.slice(0,pre.length));top0.after(f)}
        if(post.length){const f=document.createDocumentFragment();f.append(...nr.slice(pre.length,pre.length+post.length));bot.before(f)}
        chg.forEach((i,j)=>trs[b+i+1].replaceWith(nr[pre.length+post.length+j]))}
      fresh=new Set();for(let i=0;i<a;i++)fresh.add(i);for(let i=a+n;i<win.length;i++)fresh.add(i);chg.forEach(i=>fresh.add(a+i));
      const hT=Math.round(padT)+'px',hB=Math.max(0,Math.round(padB))+'px';
      if(top0.cells[0].style.height!==hT)top0.cells[0].style.height=hT;if(bot.cells[0].style.height!==hB)bot.cells[0].style.height=hB}
    else{const nb=document.createElement('tbody');nb.innerHTML=vsp(padT,nd)+win.map(r=>r.h).join('')+vsp(padB,nd);tb.replaceWith(nb)}}
  else tbl.innerHTML=g.head+'<tbody>'+vsp(padT,nd)+win.map(r=>r.h).join('')+vsp(padB,nd)+'</tbody>';
  gridHead=g.head;gridRows=win;g.r0=r0;g.r1=r1;lkHistSync(tbl);lkWkSync(tbl);
  /* medir (después) los bloques nuevos, cambiados o sin alto conocido: así las alturas de lo que no se ve son cada vez más exactas */
  const tb2=tbl.tBodies[0];
  for(let bi=b0;bi<=b1;bi++){const bk=g.blocks[bi];const i0=bk.i0-r0;let need=!fresh||!BH.has(bk.k);if(!need)for(let j=0;j<bk.n;j++)if(fresh.has(i0+j)){need=true;break}
    if(need){const trs=[];for(let j=0;j<bk.n;j++){const tr=tb2.rows[i0+j+1];if(tr)trs.push(tr)}VMQ.push({k:bk.k,trs})}}
  if(VMQ.length)vMeasureSoon();
  if(keep){const a=document.activeElement;if(!a||!tbl.contains(a))restoreFocus(tbl,keep)}}
function virtScroll(){if(!GV||vRaf)return;vRaf=requestAnimationFrame(()=>{vRaf=0;if(paint||qed)return;virtPaint(false);markPeers()})}
/** Lleva a la vista la fila de una actividad aunque todavía no esté dibujada (Lookahead grande). */
/* actividades que «Ver en el lookahead» pidió mostrar aunque estén vencidas (sus días ya pasaron) */
const LK_SHOW=new Set();
/* filas tocadas al pintar/borrar días en esta edición (25-10-2026): siguen a la vista aunque queden vencidas, terminadas o fuera del filtro,
   hasta «Terminar edición» (antes, al despintar una actividad para volver a pintarla en otro lado, desaparecía) */
const LK_KEEP=new Set();
function gridReveal(aid){const g=GV;if(!g||!g.tbl.isConnected)return;if(g.tbl.querySelector(`tr[data-a="${CSS.escape(aid)}"]`))return;
  const i=g.rows.findIndex(r=>r.k==='x:'+aid||r.k.startsWith('x:'+aid+':'));if(i<0)return;let y=0;for(const b of g.blocks){if(i>=b.i0&&i<b.i0+b.n)break;y+=blockH(b)}
  const gw=g.tbl.parentElement;gw.scrollTop=Math.max(0,y+lkThH(g)-gw.clientHeight/2);virtPaint(true)}
function focusKey(el){return{a:el.dataset.a,amb:el.dataset.amb,sec:el.dataset.sec,piso:el.dataset.piso,f:el.dataset.f,s:el.selectionStart,e:el.selectionEnd}}
function restoreFocus(root,k){const sel=k.a?`[data-a="${k.a}"][data-f="${k.f}"]`:k.amb?`[data-amb="${k.amb}"][data-f="${k.f}"]`:k.piso?`[data-piso="${k.piso}"][data-f="${k.f}"]`:k.sec?`[data-sec="${k.sec}"][data-f="${k.f}"]`:null;
  const el=sel&&root.querySelector('.ci'+sel);if(el){el.focus({preventScroll:true});el.dataset.o=el.value;try{if(k.s!=null)el.setSelectionRange(k.s,k.e)}catch(e){}}}

/* --- módulo Plano diario (archivo aparte, se carga al abrir la pestaña) --- */
let planoP=null;
function renderMapaTab(main){if(window.renderMapaImpl){window.renderMapaImpl(main);return}
  if(!planoP){planoP=new Promise((ok,ko)=>{const s=document.createElement('script');s.src=PLANO_SRC;s.onload=ok;s.onerror=()=>{planoP=null;ko()};document.head.appendChild(s)});
    planoP.then(()=>{if(U.tab==='mapa'){main.dataset.built='';render()}}).catch(()=>{if(U.tab==='mapa')main.innerHTML='<div class="empty">No se pudo cargar el módulo de planos. Revisa tu conexión y recarga la página.</div>'})}
  if(!main.dataset.built)main.innerHTML='<div class="loading"><b>Cargando planos…</b></div>'}

/* --- versiones del lookahead --- */
const LHI=new Map(),VERD=new Map();let lhiSub=null,lhiErr=null,autoTimer=null;U.ver='';U.verMode='ver';
const verRO=()=>!!(U.tab==='look'&&((U.ver&&U.verMode==='ver')||(U.cliv&&U.cliVer)||lkLockOn()));
/* ---------- Lookahead en modo consulta: se abre sin poder editar; «Editar» habilita la edición ----------
   Así nadie cambia algo por un clic sin querer. En consulta, arrastrar desplaza la tabla (manito). */
let LKED=false,LK_CAN=false;
const lkLocked=()=>U.tab==='look'&&!LKED&&!LKP&&!(U.cliv&&U.cliVer)&&!(U.ver&&U.verMode==='ver')&&!(typeof revOn==='function'&&revOn());
const lkLockOn=()=>LK_CAN&&lkLocked();
function lkEdit(on){LKED=on;gridRows=null;if(!on)LK_KEEP.clear();closePop();if(!on&&typeof selClear==='function'&&SELA.size)selClear();requestRender();toast(on?'Edición activada: ya puedes cambiar el lookahead.':'Modo consulta: arrastra para desplazarte; nada se modifica.')}
function lkEditSync(){const b=$('#fedit');if(!b)return;const show=LK_CAN&&!LKP&&!(U.cliv&&U.cliVer)&&!(U.ver&&U.verMode==='ver');if(b.hidden!==!show)b.hidden=!show;
  b.classList.toggle('pri',!LKED);b.classList.toggle('on',LKED);b.textContent=LKED?'✓ Listo':PM()?'✎ Proponer':'✎ Programar';b.title=LKED?'Terminar de programar y volver al modo consulta (solo ver y desplazarse)':'Programar: habilita la edición del lookahead y muestra sus herramientas';
  const gw=$('#gw');if(gw)gw.classList.toggle('lkro',lkLockOn());lkZoneSync()}
/* barra por momentos (25-10-2026, decidido con el dueño): consultar (buscar, sector, Vista ▾, Control ▾) y programar (zona #lkprog:
   forma de programar, Asistente de programación e Hitos). Fuera de la edición esas tres piezas viven en sus menús: la forma y el
   Asistente en Vista ▾ (#lkhome), los Hitos en Control ▾ (#lkhomeh). Se mueven los mismos nodos: sus eventos siguen igual. */
function lkZoneSync(){const z=$('#lkprog');if(!z)return;const prog=LK_CAN&&LKED&&!(U.ver&&U.verMode==='ver')&&!(U.cliv&&U.cliVer);
  const put=(id,home)=>{const el=$('#'+id),dst=prog?z:$('#'+home);if(el&&dst&&el.parentElement!==dst)dst.appendChild(el)};
  put('fmode','lkhome');put('fmxp','lkhome');put('fhit','lkhomeh');if(z.hidden!==!prog)z.hidden=!prog;{const h=$('#lkhome');if(h)h.hidden=prog}}
function ensureVers(){if(lhiSub||!db)return;
  lhiSub=fcol('lhidx').onSnapshot(sn=>{LHI.clear();sn.docs.forEach(d=>LHI.set(d.id,{...d.data(),id:d.id}));lhiErr=null;if(U.ver&&!LHI.has(U.ver))U.ver='';if(ready&&U.tab==='look')snapRender(sn)},
    err=>{lhiErr=err&&err.code||'error';if(ready&&U.tab==='look')requestRender()});
  if(!autoTimer)autoTimer=setInterval(autoVersion,60000);
  unsubs.push(()=>{if(lhiSub)lhiSub();lhiSub=null;LHI.clear();VERD.clear();U.ver='';clearInterval(autoTimer);autoTimer=null})}
// domingo 12:00 (hora de Lima, UTC-5) más reciente que ya pasó
function lastSundayNoon(now=NOW()){const L=5*3600e3;const t=new Date(now-L);const dow=t.getUTCDay();
  let base=Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()-dow,12)+L;if(base>now)base-=7*864e5;
  const iso=new Date(base-L).toISOString().slice(0,10);return{ts:base,iso}}
function snapPiso(pid,M){const secs={},ambs={},acts={};if(!M)M=actInt();
  for(const s of S.sec.values())if(pisoOfSecObj(s)===pid)secs[s.id]=strip(s);
  for(const a of S.amb.values())if(secs[a.sectorId])ambs[a.id]=strip(a);
  for(const x of M.values())if(ambs[x.ambId]){const c=strip(x);delete c.obs;delete c.obsSug;acts[x.id]=c}
  return{secs,ambs,acts}}
async function saveVersion(id,label,kind){
  const pis=pisos();if(!pis.length)return false;const idx={label,kind,ts:NOW(),date:todayIso(),by:me.email,byName:me.name||me.email,week:curWeek(),pisos:{}};
  const docs=[];for(const p of pis){const sn=snapPiso(p.id);idx.pisos[p.id]={code:p.code,name:p.name,order:p.order||0,acts:Object.keys(sn.acts).length};
    docs.push([id+'__'+p.id,{verId:id,pisoId:p.id,piso:strip(p),json:JSON.stringify(sn)}])}
  if(kind==='auto'){const sd=lastSundayNoon();idx.date=sd.iso;idx.week=weekOf(addD(sd.iso,1))}
  for(let i=0;i<docs.length;i+=8){const b=db.batch();docs.slice(i,i+8).forEach(([k,v])=>b.set(fcol('lhver').doc(k),v));await b.commit()}
  await fcol('lhidx').doc(id).set(idx);return true}
let autoBusy=false;const AUTO_FROM='2026-10-04'; // primer domingo con guardado automático
async function autoVersion(){if(!ready||!canWrite||PM()||!db||autoBusy||lhiErr||(S.act&&S.act._cli))return;const sd=lastSundayNoon();const id='auto-'+sd.iso;if(sd.iso<AUTO_FROM||LHI.has(id)||!S.pis.size)return;
  autoBusy=true;try{const d=await fcol('lhidx').doc(id).get();if(!d.exists){await saveVersion(id,`Automática · dom ${fmtD(sd.iso)} 12:00 (sem ${weekOf(addD(sd.iso,1))})`,'auto')}}catch(e){}finally{autoBusy=false}}
function saveVerMenu(btn){if(!canWrite||PM())return;if(cliOn()){toast('Estás en la versión cliente: «Emitir al cliente» guarda su foto. Las versiones del lookahead interno se guardan desde el Lookahead.');return}const now=new Date(NOW());const def=`Sem ${curWeek()} · ${fmtD(todayIso())} ${hhmm(now.getTime())}`;
  openPop(btn,`<div class="ph">Guardar versión del lookahead</div><div class="ptx">Se guarda una copia de todos los pisos tal como están ahora. Podrás verla o compararla más adelante.</div>
   <div class="qrow" style="padding:0 10px 8px"><input id="vlab" value="${esc(def)}" maxlength="60" aria-label="Nombre de la versión" style="width:230px;text-align:left"></div><button data-do="save">Guardar versión</button>`,
   {save:async()=>{const lab=($('#vlab')?.value||def).trim()||def;const id='v-'+NOW().toString(36);toast('Guardando versión…');
     try{await saveVersion(id,lab,'manual');toast('Versión “'+lab+'” guardada')}catch(err){toast(err&&err.code==='permission-denied'?'No se pudo guardar: falta actualizar las reglas de Firestore (ver LEEME).':'No se pudo guardar la versión: '+(err.code||err.message))}}});
  const i=$('#vlab');if(i){i.focus();i.select();i.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();pop.querySelector('[data-do=save]').click()}})}}
async function loadVer(id){if(VERD.has(id)||!db)return;const v=LHI.get(id);if(!v)return;const o={ready:false,pis:new Map(),sec:new Map(),amb:new Map(),act:new Map()};VERD.set(id,o);
  try{for(const pid of Object.keys(v.pisos||{})){const d=await fcol('lhver').doc(id+'__'+pid).get();if(!d.exists)continue;const x=d.data();const sn=JSON.parse(x.json||'{}');
      o.pis.set(pid,{...x.piso,id:pid});for(const[k,z]of Object.entries(sn.secs||{}))o.sec.set(k,{...z,id:k});for(const[k,z]of Object.entries(sn.ambs||{}))o.amb.set(k,{...z,id:k});for(const[k,z]of Object.entries(sn.acts||{}))o.act.set(k,{...z,id:k})}
    o.ready=true}catch(err){VERD.delete(id);toast('No se pudo abrir la versión: '+(err.code||err.message))}
  gridRows=null;requestRender()}
function swapVer(v){const o={pis:S.pis,sec:S.sec,amb:S.amb,act:S.act};S.pis=v.pis;S.sec=v.sec;S.amb=v.amb;S.act=v.act;return()=>{S.pis=o.pis;S.sec=o.sec;S.amb=o.amb;S.act=o.act}}
function verBases(v){const m=new Map();const byP={};for(const x of v.act.values()){const a=v.amb.get(x.ambId);const s=a&&v.sec.get(a.sectorId);if(!s)continue;(byP[s.pisoId]=byP[s.pisoId]||{})[x.id]=(x.days||[]).slice().sort()}
  for(const[pid,snap]of Object.entries(byP))m.set(pid,{snap});return m}
function verDiff(v){const vset=new Set(visPisos().map(p=>p.id));let chg=0,nw=0,del=0,sc=0;
  const inV=x=>{const a=v.amb.get(x.ambId);const s=a&&v.sec.get(a.sectorId);return s&&vset.has(s.pisoId)};
  for(const x of S.act.values()){if(!vset.has(pisoOfAmb(x.ambId)))continue;const o=v.act.get(x.id);if(!o){nw++;continue}if((o.days||[]).slice().sort().join()!==(x.days||[]).slice().sort().join())chg++;if(o.sc!==x.sc)sc++}
  for(const o of v.act.values())if(inV(o)&&!S.act.has(o.id))del++;return{chg,nw,del,sc}}
function renderVerBar(){const sel=$('#fver');if(!sel)return;
  const list=[...LHI.values()].sort((a,b)=>b.ts-a.ts);
  const opts='<option value="">Lookahead actual</option>'+list.map(v=>`<option value="${esc(v.id)}"${v.id===U.ver?' selected':''}>${v.kind==='auto'?'⏱ ':''}${esc(v.label)}</option>`).join('');
  if(sel.dataset.h!==opts){sel.innerHTML=opts;sel.dataset.h=opts}sel.value=U.ver||'';sel.hidden=!list.length&&!U.ver;
  $('#fvm').hidden=!U.ver;$$('#fvm button').forEach(b=>b.classList.toggle('on',b.dataset.v===U.verMode));
  $('#fvsave').hidden=!canWrite||!!U.ver||!!lhiErr;$('#fvdel').hidden=!(isAdmin&&U.ver);
  const ban=$('#verban');let h='';const v=U.ver&&LHI.get(U.ver);const vd=U.ver&&VERD.get(U.ver);
  if(lhiErr&&canWrite)h=`<div class="verban">Las versiones del lookahead no están disponibles: falta publicar las reglas nuevas de Firestore (paso 1 del LEEME de la actualización).</div>`;
  else if(v&&(!vd||!vd.ready))h=`<div class="verban">Cargando la versión “${esc(v.label)}”…</div>`;
  else if(v&&U.verMode==='ver')h=`<div class="verban">Estás viendo la versión <b>${esc(v.label)}</b> (${v.kind==='auto'?'guardada automáticamente':'guardada por '+esc(v.byName||v.by||'')} el ${fmtD(new Date(v.ts-5*3600e3).toISOString().slice(0,10))} ${hhmm(v.ts)}) · solo lectura. <button class="ib" id="vback">Volver al actual</button></div>`;
  else if(v&&U.verMode==='cmp'){const d=verDiff(vd);h=`<div class="verban cmp">Comparando el lookahead actual con <b>${esc(v.label)}</b> — días cambiados: <b>${d.chg}</b> · nuevas: <b>${d.nw}</b> (etiqueta NUEVA) · eliminadas: <b>${d.del}</b> · con otro subcontratista: <b>${d.sc}</b>. En la grilla: los días agregados llevan un punto y los días quitados aparecen rayados. <button class="ib" id="vback">Salir de la comparación</button></div>`}
  if(ban.dataset.h!==h){ban.innerHTML=h;ban.dataset.h=h;const bb=$('#vback');if(bb)bb.onclick=()=>{U.ver='';gridRows=null;requestRender()}}}

/* --- detalle del registro de campo desde el lookahead --- */
function lightbox(src){const lb=document.createElement('div');lb.className='lb';lb.innerHTML=`<div class="lbbar"><button class="ib" data-x="1">Cerrar</button></div><img src="${src}" alt="">`;lb.onclick=ev=>{if(ev.target.dataset.x||ev.target===lb)lb.remove()};document.body.appendChild(lb)}
function recPop(anchor,aid,d){const x=S.act.get(aid);const rc=recOf(d,aid);if(!x||!rc)return;const am=S.amb.get(x.ambId)||{};const st=ST[rc.status];const und=esc(rc.und||x.und||'');
  openPop(anchor,`<div class="ph" style="color:var(--${st.c==='ok'?'ok':st.c==='pa'?'warn':'bad'})">${st.i} ${st.t} · ${fmtD(d)}</div>
   <div class="ptx"><b>${esc(x.name||'')}</b><br>${esc((am.code||'')+' · '+(am.name||''))} · ${esc(conOf(x.sc).name)}
   ${rc.prog!=null||rc.exec!=null?`<br>Programado: <b>${rc.prog!=null?fq(rc.prog)+' '+und:'—'}</b> · Ejecutado: <b>${rc.exec!=null?fq(rc.exec)+' '+und:'—'}</b>`:''}
   ${rc.status!=='ok'?(rc.cnc?`<br>Causa: <b>${esc(rc.cnc)}</b>`:'<br><span style="color:var(--bad)">Sin causa registrada</span>')+(impOf(rc)?` · imputable a ${esc(conOf(x.sc).name)}`:' · <b>no imputable</b> al subcontratista'):''}
   ${rc.note?`<br>Comentario: ${esc(rc.note)}`:''}
   <br><span class="mu">Registró ${esc(rc.byName||rc.by||'')} · ${hhmm(rc.ts)}</span></div>
   ${(rc.photos||[]).length?`<div class="pph">${rc.photos.map(id=>{loadFoto(id);return`<img data-ph="${id}" src="${FOTO.get(id)||''}" alt="Foto">`}).join('')}</div>`:''}
   <button data-do="campo">${canDaily?'Abrir en Campo para editar':'Abrir en Campo'}</button>`,{campo:()=>goCampo(aid,d)});
  pop.querySelectorAll('img[data-ph]').forEach(i=>i.addEventListener('click',()=>{if(i.src&&i.src.startsWith('data:'))lightbox(i.src)}))}
function goCampo(aid,d){const x=S.act.get(aid);if(!x)return;const am=S.amb.get(x.ambId);U.tab='campo';CU.date=d===todayIso()?null:d;CU.sec=am?am.sectorId:'';CU.sc='';CU.show='all';openCards.add(aid);cExtraForm=false;saveCU();saveUI();render();
  setTimeout(()=>{const el=document.querySelector(`article[data-a="${aid}"]`);if(el){el.scrollIntoView({block:'center'});el.classList.add('flash')}},80)}

/* --- edición en grilla --- */
let paint=null,tap=null;
/* la lista de subcontratistas de cada fila se arma recién al abrirla: con miles de filas y decenas de empresas
   eran decenas de miles de opciones en la página (lo más pesado del Lookahead) */
function scFill(sel){if(!sel||!sel.dataset.lz)return;delete sel.dataset.lz;const v=sel.value;
  /* un SC en la Papelera (C-28) ya no se ofrece, pero la fila que aún lo tiene lo sigue mostrando */
  sel.innerHTML=(v&&!S.con.has(v)&&ARCH.con.has(v)?`<option value="${esc(v)}" selected>${esc(conOf(v).name)} (en la Papelera)</option>`:'')+[...S.con.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(o=>`<option value="${o.id}"${o.id===v?' selected':''}>${esc(o.name)}</option>`).join('')
    +(canWrite&&!PM()&&!cliOn()?'<option disabled>──────────</option><option value="__new">+ Nuevo subcontratista…</option>':'');sel.value=v}
/* subcontratista nuevo desde la fila (oct 2026): un SC que aún no llega a la obra no necesita usuario ni correo para programarlo.
   Se crea en Configuración › Subcontratistas (misma lista de siempre) y se asigna a la fila. Cuando llegue, en Equipo se le invita
   y se le asigna esta empresa. */
const SC_PAL=['#2E7D32','#C62828','#6A1B9A','#EF6C00','#00838F','#AD1457','#5D4037','#1565C0','#9E9D24','#4527A0','#00695C','#D84315','#37474F','#F9A825'];
async function lkNewSc(x,t){t.value=x.sc;
  const v=await uiAsk({title:'Nuevo subcontratista',text:'Se agrega a la lista de subcontratistas y se asigna a esta actividad. No necesita usuario ni correo: cuando llegue a la obra, en Equipo lo invitas y le asignas esta empresa.',input:{label:'Nombre (como aparece en el lookahead)',required:true},ok:'Agregar y asignar'});
  const name=String(v||'').replace(/\s+/g,' ').trim().toUpperCase();if(!name)return;
  const cur=S.act.get(x.id);if(!cur)return;
  const ex=[...S.con.values()].find(c=>String(c.name||'').trim().toUpperCase()===name);
  /* el mismo nombre en la Papelera (C-28): se recupera ese SC (con su historial) en vez de crear otro */
  const exA=!ex&&[...ARCH.con.values()].find(c=>String(c.name||'').trim().toUpperCase()===name);
  const used=new Set([...S.con.values()].map(c=>String(c.color||'').toUpperCase()));const color=SC_PAL.find(c=>!used.has(c))||SC_PAL[S.con.size%SC_PAL.length];
  const id=ex?ex.id:exA?exA.id:uid('c');const ops=ex?[]:exA?[op('contractors',id,(({arch,...o})=>({...o,id}))(exA))]:[op('contractors',id,{id,name,partida:'',color})];
  if(cur.sc===id){if(ex)toast(`${name} ya está asignado a esta actividad.`);return}
  /* fila con historial: el cambio de SC pasa por la misma revisión de siempre */
  if(cur.sc&&actHist(cur).length){if(ops.length)apply(ops,`Subcontratista ${name} agregado`);histGate(cur,'sc',id);return}
  const nx={...cur,sc:id};if(nx.obs){delete nx.obs;delete nx.obsSug}ops.push(op('acts',cur.id,nx));
  apply(ops,ex?`Asignado a ${name} (ya existía en la lista)`:`${name} agregado y asignado. Su especialidad y color se ajustan en Configuración › Subcontratistas.`)}
/* fila y columna bajo el puntero (19/10, como en la Matriz; solo con mouse): la fila con CSS (tr:hover), el día con una regla que cambia */
let LKHK=null;
function lkHov(e){if(!(typeof mxPC==='function'&&mxPC()))return;const c=e.target&&e.target.closest?e.target.closest('td.d,th.dh'):null;const d=c?(c.dataset.d||c.dataset.dh||''):'';if(LKHK===d)return;LKHK=d;
  let st=document.getElementById('lkhovst');if(!st){st=document.createElement('style');st.id='lkhovst';document.head.appendChild(st)}
  st.textContent=d?`#grid td.d[data-d="${d}"]{box-shadow:inset 0 0 0 999px var(--lkhov)}#grid th.dh[data-dh="${d}"]{box-shadow:inset 0 0 0 999px var(--lkhov)}`:''}
function wireGrid(tbl){lkuWire(tbl);tbl.addEventListener('pointerover',lkHov);lkOgWire(tbl);tbl.addEventListener('pointerleave',()=>{LKHK=null;const st=document.getElementById('lkhovst');if(st)st.textContent=''});
  const lz=e=>{const t=e.target;if(t&&t.tagName==='SELECT'&&t.dataset.lz)scFill(t)};tbl.addEventListener('mousedown',lz,true);tbl.addEventListener('touchstart',lz,{capture:true,passive:true});tbl.addEventListener('focusin',lz,true);
  tbl.addEventListener('focusin',e=>{const t=e.target;if(t.classList.contains('ci'))t.dataset.o=t.value;if(t.tagName==='INPUT'&&t.dataset.a&&t.dataset.f==='name'&&!t.readOnly)actSuggest(t);const a=t.dataset&&t.dataset.a||null;if(a!==myAct){myAct=a;sendPresence()}});
  tbl.addEventListener('focusout',e=>{const t=e.target;if(t.classList.contains('ci')){commitField(t);delete t.dataset.o;setTimeout(()=>{if(!tbl.contains(document.activeElement)&&myAct){myAct=null;sendPresence()}flushDeferred()},0)}});
  tbl.addEventListener('change',e=>{const t=e.target;if(t.tagName==='SELECT')commitField(t)});
  tbl.addEventListener('keydown',e=>{
    const t=e.target;if(!t.classList.contains('ci'))return;
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){if(verRO())return;e.preventDefault();const aid=t.dataset.a||firstActOfAmb(t.dataset.amb);commitField(t);if(aid)insertAct(aid);else if(t.dataset.amb)addAct(t.dataset.amb);return}
    if(e.key==='Escape'){if(t.dataset.o!=null)t.value=t.dataset.o;t.blur();return}
    if(t.tagName==='SELECT')return;
    const up=e.key==='ArrowUp',down=e.key==='ArrowDown'||(e.key==='Enter'&&!e.shiftKey);
    if(t.tagName==='TEXTAREA'&&(up||down)&&e.key!=='Enter')return;
    if(up||down||(e.key==='Enter'&&e.shiftKey)){e.preventDefault();commitField(t);t.dataset.o=t.value;moveFocus(t,up||(e.key==='Enter'&&e.shiftKey)?-1:1)}
  });
  tbl.addEventListener('click',e=>{
    {const hm=e.target.closest('[data-hito]');if(hm){hitDayPop(hm,hm.dataset.hito);return}}
    {const lc=e.target.closest('[data-lkc]');if(lc){lkcOpen(lc,lc.dataset.lkc);return}}
    {const fs=e.target.closest('[data-fstrip]');if(fs){frevOpen({amb:fs.dataset.fstrip});return}}
    const dh=e.target.closest('th[data-dh]');if(dh){if(performance.now()-LKDH_LP<900)return;U.day=U.day===dh.dataset.dh?'':dh.dataset.dh;U.wkF=0;requestRender();return}
    const wh=e.target.closest('th[data-wkh]');if(wh){const w=+wh.dataset.wkh;U.wkF=U.wkF===w?0:w;U.day='';requestRender();return}
    const b=e.target.closest('button,[data-goto-restr],[data-obs]');if(!b)return;
    if(b.dataset.obs){obsMenu(b,b.dataset.obs);return}
    if(b.dataset.adn){lkAmbPop(b);return}
    if(b.dataset.foldamb){if($('#grid .ambl .tg:disabled'))toast('Con este filtro los ambientes se muestran abiertos. Quítalo para plegarlos.');else lkFoldAmbs();return}
    if(b.dataset.buf){cliBufClick(b);return}
    if(b.dataset.tg){const id=b.dataset.tg;U.collapsed=U.collapsed.includes(id)?U.collapsed.filter(x=>x!==id):[...U.collapsed,id];saveUI();requestRender()}
    else if(b.dataset.actmenu){if(e.ctrlKey||e.metaKey||e.shiftKey||SELA.size)lkPick(b.dataset.actmenu,e.shiftKey);else actMenu(b,b.dataset.actmenu)}
    else if(b.dataset.ambmenu)ambMenu(b,b.dataset.ambmenu);
    else if(b.dataset.addamb)addAmbMenu(b,b.dataset.addamb,null);
    else if(b.dataset.addact)addAct(b.dataset.addact);
    else if(b.dataset.addsec)addSector(b.dataset.addsec);
    else if(b.dataset.addpiso)addPiso();
    else if(b.dataset.pisomenu)pisoMenu(b,b.dataset.pisomenu);
    else if(b.dataset.secmenu)secMenu(b,b.dataset.secmenu);
    else if(b.dataset.clearf){U.q='';U.sc='';U.grp='';LKOGX.clear();U.acts=[];U.onlyWin=false;U.onlyRestr=false;U.onlyObs=false;U.onlyCat=false;U.onlyNod=false;U.day='';U.wkF=0;$('#fq').value='';saveUI();requestRender()}
    else if(b.dataset.gotoRestr){RRU=null;U.rView='';U.tab='restr';U.rfilter='pend';U.rAct=b.dataset.gotoRestr;render()}
  });
  /* C-21 (tanda 2): clic derecho en la cabecera de un día (en tablet, mantenerla presionada) → menú del calendario (admin y editores) */
  tbl.addEventListener('contextmenu',e=>{const th=e.target.closest('th[data-dh]');if(!th||!lkDayMenuOk())return;e.preventDefault();if(performance.now()-LKDH_LP<900)return;LKDH_CM=performance.now();lkDayMenu(th,th.dataset.dh)});
  tbl.addEventListener('pointerdown',e=>{const th=e.target.closest('th[data-dh]');if(!th||e.pointerType!=='touch'||!lkDayMenuOk())return;const x0=e.clientX,y0=e.clientY;
    const t=setTimeout(()=>{off();LKDH_LP=performance.now();if(LKDH_LP-LKDH_CM<900)return;lkDayMenu(th,th.dataset.dh)},550);
    const mv=ev=>{if(Math.hypot(ev.clientX-x0,ev.clientY-y0)>10)off()};
    const off=()=>{clearTimeout(t);removeEventListener('pointermove',mv);removeEventListener('pointerup',off);removeEventListener('pointercancel',off)};
    addEventListener('pointermove',mv);addEventListener('pointerup',off);addEventListener('pointercancel',off)});
  /* modo consulta: arrastrar con la manito desplaza la tabla */
  {const gw=tbl.closest('#gw')||tbl.parentElement;if(gw&&!gw.dataset.pan){gw.dataset.pan='1';
    gw.addEventListener('pointerdown',e=>{if(!lkLockOn()||e.button!==0||e.pointerType==='touch')return;const t=e.target;
      if(t.closest('button,a,select,th,.dm,.obadge,.rbadge,.lqbadge,[data-obs],input:not([readonly]),textarea:not([readonly])'))return;
      e.preventDefault();const x0=e.clientX,y0=e.clientY,sl=gw.scrollLeft,st=gw.scrollTop;gw.classList.add('panning');
      const mv=ev=>{gw.scrollLeft=sl-(ev.clientX-x0);gw.scrollTop=st-(ev.clientY-y0)};
      const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);gw.classList.remove('panning')};
      addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)},true)}}
  tbl.addEventListener('paste',e=>{
    const t=e.target;if(!canWrite||verRO()||!t.classList||!t.classList.contains('ci'))return;
    const txt=(e.clipboardData||window.clipboardData)?.getData('text')||'';if(!/\r?\n/.test(txt.trim()))return;
    const lines=txt.replace(/\r/g,'').split('\n').map(l=>l.replace(/\s+$/,'')).filter(l=>l.trim());if(lines.length<2&&!lines[0].includes('\t'))return;
    if(t.dataset.a&&t.dataset.f==='name'){e.preventDefault();pasteActs(t.dataset.a,lines)}
    else if(t.dataset.amb&&t.dataset.f==='name'){e.preventDefault();pasteAmbs(t.dataset.amb,lines)}
  });
  tbl.addEventListener('pointerdown',e=>{
    const dm=e.target.closest('.dm');if(dm){e.preventDefault();e.stopPropagation();const td0=dm.closest('td.d');recPop(dm,td0.parentElement.dataset.a,td0.dataset.d);return}
    const td=e.target.closest('td.d');if(td&&(td.parentElement.dataset.gh||td.parentElement.dataset.og))return;if(!td||!canWrite)return;if(lkLockOn())return;if(verRO()){if(!tap)toast(U.cliv?'Es una versión emitida al cliente (solo lectura). Elige «Actual (editable)» para editar.':'Estás viendo una versión guardada (solo lectura). Elige “Lookahead actual” para editar.');return}
    /* «Por personal» solo muestra las personas que hacen falta según lo programado (25-10-2026, decidido con el dueño: no duplicar funciones);
       los días y cantidades se programan en «Por días» o «Por metrado» */
    if(U.qmode==='personal'){if(!lkPersTipT||NOW()-lkPersTipT>4000){lkPersTipT=NOW();toast('«Por personal» solo muestra las personas por día según lo programado. Para programar usa «Por días» o «Por metrado».')}return}
    if(U.qmode==='metrado'){const x=S.act.get(td.parentElement.dataset.a);if(x&&hasM(x)){closeQEditor(false);if(e.pointerType==='touch'){qtap={td,x:e.clientX,y:e.clientY};return}if(e.button!==0)return;e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();qsel={a:x.id,start:td.dataset.d,cells:new Map([[td.dataset.d,td]])};td.classList.add('sel');return}}
    if(e.pointerType==='touch'){tap={td,x:e.clientX,y:e.clientY};return}
    if(e.button!==0)return;e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    const a=S.act.get(td.parentElement.dataset.a);if(!a)return;
    if(td.classList.contains('lib')){lkReopen(a);return}
    /* arrastrar a la derecha agrega días, a la izquierda los quita (25-10-2026, igual en «Por días» y «Por metrado»); un toque alterna */
    paint={on:!(a.days||[]).includes(td.dataset.d),cells:new Map(),d0:td.dataset.d,dir:0};paintCell(td);
  });
  /* arrastrar el número de la actividad (a la izquierda del nombre) para cambiar su orden dentro del ambiente */
  /* faltan programar: tocar un día de la fila fantasma la programa; ⋮ y el chip del ambiente */
  tbl.addEventListener('click',e=>{const ch=e.target.closest('[data-ghamb]');if(ch){const id=ch.dataset.ghamb;if(lkOpenAmb(id))GHT.delete(id);else GHT.has(id)?GHT.delete(id):GHT.add(id);requestRender();return}
    const gq=e.target.closest('[data-ghq]');if(gq){lkGhostAsk(gq,gq.dataset.ghq);return}const gm=e.target.closest('[data-ghmenu]');if(gm){lkGhostMenu(gm,gm.dataset.ghmenu);return}
    const td=e.target.closest('tr[data-gh] td.d');if(td&&!(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey))lkGhostDay(td.parentElement.dataset.gh,td.dataset.d)});
  tbl.addEventListener('click',e=>{const b=e.target.closest('[data-qrep]');if(!b)return;e.stopPropagation();const x=S.act.get(b.dataset.qrep);if(!x)return;
    distribute(x.id,(x.days||[]).filter(d=>(x.qty||{})[d]==null).sort(),null)});
  tbl.addEventListener('click',e=>{const h=e.target.closest('.anum:not(.dg)');if(!h)return;const tr=h.closest('tr[data-a]');if(tr)lkRowTap(tr.dataset.a,e.pointerType==='touch')});
  tbl.addEventListener('pointerdown',e=>{const h=e.target.closest('.anum.dg');if(!h||e.button!==0)return;const tr=h.closest('tr[data-a]');const x=tr&&S.act.get(tr.dataset.a);if(!x)return;
    e.preventDefault();e.stopPropagation();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    const drag={x,tr,tgt:null,after:false,moved:false,y0:e.clientY};tr.classList.add('ordsrc');document.body.classList.add('ordrag');
    const clr=()=>tbl.querySelectorAll('tr.ordb,tr.orda').forEach(r=>r.classList.remove('ordb','orda'));
    const mv=ev=>{if(Math.abs(ev.clientY-drag.y0)>4)drag.moved=true;const el=document.elementFromPoint(ev.clientX,ev.clientY);const r=el&&el.closest('tr[data-a]');clr();drag.tgt=null;
      if(!r||r===tr)return;const y=S.act.get(r.dataset.a);if(!y||y.ambId!==x.ambId)return;const b=r.getBoundingClientRect();drag.tgt=y;drag.after=ev.clientY>b.top+b.height/2;r.classList.add(drag.after?'orda':'ordb')};
    const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);clr();tr.classList.remove('ordsrc');document.body.classList.remove('ordrag');
      if(drag.moved&&drag.tgt){if(SELA.size>1&&SELA.has(x.id))lkGrpReorder([...SELA],drag.tgt,drag.after);else reorderAct(x,drag.tgt,drag.after)}else if(!drag.moved)lkRowTap(x.id,e.pointerType==='touch')};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up)},true);
  tbl.addEventListener('pointerup',e=>{if(qtap){const td=e.target.closest('td.d');if(td===qtap.td&&Math.hypot(e.clientX-qtap.x,e.clientY-qtap.y)<10)openQEditor(td);qtap=null;return}if(!tap)return;const td=e.target.closest('td.d');if(td===tap.td&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<10){const a=S.act.get(td.parentElement.dataset.a);if(a&&td.classList.contains('lib')){tap=null;lkReopen(a);return}if(a){paint={on:!(a.days||[]).includes(td.dataset.d),cells:new Map()};paintCell(td);endPaint()}}tap=null});
}
window.addEventListener('pointermove',e=>{if(qsel){const el=document.elementFromPoint(e.clientX,e.clientY);const td=el&&el.closest&&el.closest('#grid td.d');if(td&&td.parentElement.dataset.a===qsel.a&&!qsel.cells.has(td.dataset.d)){const tr=td.parentElement;const all=[...tr.querySelectorAll('td.d')];const i0=all.findIndex(t=>t.dataset.d===qsel.start),i1=all.indexOf(td);qsel.cells.forEach(t=>t.classList.remove('sel','qs0','qs1','qdel'));qsel.cells=new Map();
    /* hacia la izquierda: borrar esos días (se ve en rojo); hacia la derecha: repartir (menú al soltar) */
    qsel.del=i1<i0;const R=all.slice(Math.min(i0,i1),Math.max(i0,i1)+1);R.forEach((t,k)=>{t.classList.add('sel');t.classList.toggle('qdel',qsel.del);t.classList.toggle('qs0',k===0);t.classList.toggle('qs1',k===R.length-1);qsel.cells.set(t.dataset.d,t)});lkQSelTip(R,qsel.del)}return}
  if(!paint)return;const el=document.elementFromPoint(e.clientX,e.clientY);const td=el&&el.closest&&el.closest('#grid td.d');if(!td)return;
  if(paint.d0&&td.dataset.d!==paint.d0){const dir=td.dataset.d>paint.d0?1:-1;if(dir!==paint.dir){paint.dir=dir;paintDir(dir>0)}}paintCell(td)});
window.addEventListener('pointerup',()=>{if(paint)endPaint();if(qsel)endQSel()});
/* (auditoría de código 08/10, L7) si el puntero se cancela (lápiz, gesto del sistema) o la ventana pierde el foco a medio pintar,
   no llega el pointerup: se descarta lo pintado SIN guardar y la grilla vuelve a mostrar lo que hay (antes el pincel quedaba pegado) */
function lkPaintAbort(){if(!paint&&!qsel)return;paint=null;if(qsel){qsel.cells.forEach(t=>t.classList.remove('sel','qs0','qs1','qdel'));qsel=null;lkQSelTip(null)}gridRows=null;requestRender()}
window.addEventListener('pointercancel',lkPaintAbort);window.addEventListener('blur',lkPaintAbort);
let qsel=null,qtap=null,qed=null,lkPersTipT=0;
/* mientras se arrastra en «Por metrado»: etiqueta «N días» sobre el último día (se quita al soltar) */
function lkQSelTip(R,del){let el=document.getElementById('lkqtip');if(!R||R.length<2){if(el)el.remove();return}if(!el){el=document.createElement('div');el.id='lkqtip';el.className='lkqtip';document.body.appendChild(el)}
  const b=(del?R[0]:R[R.length-1]).getBoundingClientRect();el.classList.toggle('del',!!del);el.textContent=del?`Borrar ${R.length} días`:`${R.length} días`;el.style.left=Math.round(b.left+b.width/2)+'px';el.style.top=Math.round(b.top-6)+'px'}
function endQSel(){const q=qsel;qsel=null;lkQSelTip(null);const cells=[...q.cells.values()];cells.forEach(t=>t.classList.remove('qs0','qs1','qdel'));if(cells.length===1){cells[0].classList.remove('sel');openQEditor(cells[0]);return}
  if(q.del){LK_KEEP.add(q.a);let y=S.act.get(q.a);if(!y){requestRender();return}const ds2=[...q.cells.keys()].sort();ds2.forEach(d=>{y=withQty(y,d,null)});apply([op('acts',y.id,y)],`${ds2.length} días borrados`);return}
  const x=S.act.get(q.a);if(!x){requestRender();return}const ds=[...q.cells.keys()].sort();const inRange=ds.reduce((s,d)=>s+(+(x.qty||{})[d]||0),0);const avail=r2(x.metrado-(progSum(x)-inRange));const und=esc(x.und||'');
  const anchor=cells[cells.length-1];
  openPop(anchor,`<div class="ph">${ds.length} días · ${fmtD(ds[0])} – ${fmtD(ds[ds.length-1])}</div>
   <button data-do="dist"${avail>0?'':' disabled'}>Repartir el saldo (${fq(Math.max(0,avail))} ${und}) en partes iguales<kbd>${avail>0?fq(Math.floor(avail/ds.length*100)/100):'—'}/día</kbd></button>
   <div class="ph">Misma cantidad cada día</div><div class="qrow"><input id="qper" inputmode="decimal" placeholder="${und||'cant.'}" aria-label="Cantidad por día"><button data-do="per">Aplicar</button></div>
   <hr><button data-do="mark">Solo marcar días (sin cantidad)</button><button data-do="clr" class="danger">Borrar estos días</button>`,
  {dist:()=>distribute(q.a,ds,null),per:()=>{const v=parseNum($('#qper').value);if(v==null||!Number.isFinite(v)||v<=0){toast(Number.isNaN(v)?'Escribe solo números (por ejemplo 30 o 12.5). No se cambió nada.':'Escribe una cantidad mayor que cero.');requestRender();return}distribute(q.a,ds,v)},
   mark:()=>{const y=S.act.get(q.a);const days=new Set(y.days||[]);ds.forEach(d=>days.add(d));apply([op('acts',y.id,{...y,days:[...days].sort()})],undefined,()=>reopenAfter(y.id,ds))},
   clr:()=>{LK_KEEP.add(q.a);let y=S.act.get(q.a);ds.forEach(d=>{y=withQty(y,d,null)});apply([op('acts',y.id,y)],'Días borrados')}});
  const qp=$('#qper');if(qp){qp.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();pop.querySelector('[data-do=per]').click()}});setTimeout(()=>qp.focus(),0)}
  requestRender()}
/* al pasar a «Por metrado»: qué esperar de lo que ya estaba programado por días (los días se conservan, solo les falta la cantidad) */
function lkQModeTip(){if(U.qmode!=='metrado')return;const n=$$('#grid td.cS .qrep').length,z=$$('#grid td.cS.qno').length;
  toast(n?`${n} actividad${n>1?'es tienen':' tiene'} días marcados sin cantidad (barra hueca): no se perdieron. Toca ⇢ en Saldo para repartir el saldo en esos días, o escribe la cantidad de cada día.`
    :z?'Por metrado: toca un día para escribir su cantidad o arrastra varios para repartir. Las filas sin metrado total (—) se siguen programando por días.'
    :'Por metrado: toca un día para escribir su cantidad, o arrastra varios días para repartir el saldo.')}
function parseNum(t){t=String(t??'').trim().replace(/\s/g,'');if(t==='')return null;if(/^\d{1,3}(\.\d{3})+,\d+$/.test(t))t=t.replace(/\./g,'').replace(',','.');else t=t.replace(',','.');const v=Number(t);return isFinite(v)?v:NaN}
/* programar días después de la fecha de terminada la reabre (igual que al marcar días con el mouse) */
function reopenAfter(aid,ds){const dn=DONE.get(aid);if(dn&&canDaily&&(ds||[]).some(d=>d>dn))reopenDone(aid)}
function distribute(aid,ds,per){if(per!=null&&!(Number.isFinite(per)&&per>0))return;let x=S.act.get(aid);if(!x)return;const und=x.und||'';ds.forEach(d=>{x=withQty(x,d,null)});let avail=r2(x.metrado-progSum(x));
  if(avail<=0){toast(`Ya está programado todo el metrado (${fq(S.act.get(aid).metrado)} ${und}).`);requestRender();return}
  let vals;if(per==null){const each=Math.floor(avail/ds.length*100)/100;vals=ds.map((d,i)=>i===ds.length-1?r2(avail-each*(ds.length-1)):each)}
  else{vals=[];let left=avail;for(const d of ds){const v=Math.min(per,left);vals.push(r2(v));left=r2(left-v)}}
  let cut=per!=null&&per*ds.length>avail+1e-9;ds.forEach((d,i)=>{x=withQty(x,d,vals[i]>0?vals[i]:null)});if(!PM())x={...x,qa:false};
  apply([op('acts',aid,x)],cut?`Se programó hasta completar el saldo (${fq(avail)} ${und}); los últimos días quedaron sin cantidad.`:`Programado ${fq(vals.reduce((s,v)=>s+v,0))} ${und} en ${vals.filter(v=>v>0).length} días`,()=>reopenAfter(aid,ds.filter((d,i)=>vals[i]>0)))}
/* editor de la cantidad DENTRO de la celda (oct 2026, pedido del dueño): antes era un recuadro flotante más grande que la celda,
   con la fecha y el máximo debajo. Ahora la celda misma se vuelve el campo y el saldo de la fila (columna Saldo) muestra en vivo
   lo que quedaría con lo escrito (en rojo si se pasa). La fecha y el máximo quedan en el título de la celda. */
function openQEditor(td){if(!td||!canWrite)return;const aid=td.parentElement.dataset.a,d=td.dataset.d;const x=S.act.get(aid);if(!x||!hasM(x))return;
  closeQEditor(true);const cur=(x.qty||{})[d];const others=r2(progSum(x)-(+cur||0));const max=r2(x.metrado-others);const und=x.und||'';
  const inp=document.createElement('input');inp.className='qin';inp.inputMode='decimal';inp.autocomplete='off';inp.value=cur!=null?String(cur):'';
  inp.setAttribute('aria-label',`Metrado programado el ${fmtD(d)} (máximo ${fq(Math.max(0,max))} ${und})`);inp.title=`${DL[(pd(d).getUTCDay()+6)%7]} ${fmtD(d)} · máx ${fq(Math.max(0,max))} ${und}`;
  td.classList.add('qing');td.appendChild(inp);inp.dataset.o=inp.value;inp.focus();inp.select();
  const sc=td.parentElement.querySelector('td.cS');const sc0=sc?sc.innerHTML:'';const scC=sc?sc.className:'';
  const live=()=>{if(!sc)return;const v=parseNum(inp.value);const left=r2(x.metrado-others-(Number.isFinite(v)&&v>0?v:0));
    sc.className='cS qlive'+(left<0?' neg':left===0?' zero':'');sc.textContent=left<0?'−'+fq(-left):fq(left)};live();
  qed={box:inp,inp,td,aid,d,sc,sc0,scC};myAct=aid;sendPresence();
  inp.addEventListener('input',live);
  inp.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closeQEditor(false);return}
    const mv=e.key==='Enter'||e.key==='Tab'?(e.shiftKey?-1:1):e.key==='ArrowRight'&&inp.selectionStart===inp.value.length?1:e.key==='ArrowLeft'&&inp.selectionStart===0?-1:0;
    const vr=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
    if(mv||vr){e.preventDefault();const next=neighborCell(aid,d,mv,vr);closeQEditor(true);if(next)requestAnimationFrame(()=>requestAnimationFrame(()=>{const t=$(`#grid tr[data-a="${CSS.escape(next.a)}"] td.d[data-d="${next.d}"]`);if(t){t.scrollIntoView({block:'nearest',inline:'nearest'});openQEditor(t)}}))}});
  inp.addEventListener('pointerdown',e=>e.stopPropagation());
  inp.addEventListener('blur',()=>setTimeout(()=>{if(qed&&qed.inp===inp)closeQEditor(true)},0));
}
function neighborCell(aid,d,dx,dy){const days=winDays().map(x=>x.d);if(dx){const i=days.indexOf(d)+dx;return i>=0&&i<days.length?{a:aid,d:days[i]}:null}
  const rows=$$('#grid tr.ar[data-a]').map(t=>t.dataset.a).filter(a=>{const x=S.act.get(a);return x&&hasM(x)});const i=rows.indexOf(aid)+dy;return i>=0&&i<rows.length?{a:rows[i],d}:null}
function closeQEditor(save){if(!qed)return;const q=qed;qed=null;const raw=q.inp.value;q.box.remove();if(q.td)q.td.classList.remove('qing');if(q.sc&&q.sc.isConnected){q.sc.className=q.scC;q.sc.innerHTML=q.sc0}if(myAct===q.aid){myAct=null;sendPresence()}if(save&&raw!==q.inp.dataset.o)commitQ(q.aid,q.d,raw);else flushDeferred()}
function commitQ(aid,d,raw){const x=S.act.get(aid);if(!x)return;let v=parseNum(raw);const und=x.und||'';
  if(Number.isNaN(v)){toast('Escribe solo números (por ejemplo 30 o 12.5).');return}
  if(v!=null&&v<0){toast('La cantidad no puede ser negativa.');return}
  const cur=+(x.qty||{})[d]||0;const max=r2(x.metrado-(progSum(x)-cur));
  if(v!=null&&v>max+1e-9){if(max<=0){toast(`Ya está programado todo el metrado (${fq(x.metrado)} ${und}). Aumenta el metrado total o reduce otro día.`);requestRender();return}
    toast(`Se ajustó a ${fq(max)} ${und}: es el saldo disponible de ${fq(x.metrado)} ${und}.`);v=max}
  const nx=withQty(x,d,v);if(canon(nx)===canon(x)){requestRender();return}if(hasM(nx)&&!PM())nx.qa=false;apply([op('acts',aid,nx)],undefined,v?()=>reopenAfter(aid,[d]):null)}
/* C-21 (tanda 2, CON-05): al pintar días se saltan los no laborables (domingo, feriado, sábado no laborable), salvo que
   Configuración › Calendario lo desactive (cal.pskip=false). Borrar días no se salta. Un día marcado «se trabaja» es laborable. */
const lkPaintSkip=()=>((P().cal||{}).pskip!==false);
function paintCell(td){const a=td.parentElement.dataset.a;if(!a)return;const d=td.dataset.d;const k=a+'|'+d;if(paint.cells.has(k)||(paint.sk&&paint.sk.has(d)))return;
  if(paint.on&&lkPaintSkip()&&!isWork(d)){(paint.sk||(paint.sk=new Map())).set(d,nwReason(d));return}
  paint.cells.set(k,{a,d,td,o:td.classList.contains('on')});td.classList.toggle('on',paint.on);td.classList.toggle('pdel',!paint.on);td.classList.add('rs','re')}
/* cambia el sentido del arrastre: a la derecha agrega, a la izquierda quita; lo ya recorrido se vuelve a mostrar así */
function paintDir(on){if(!paint||paint.on===on)return;paint.on=on;if(!on&&paint.sk)paint.sk=null;
  for(const[k,c]of [...paint.cells]){if(on&&lkPaintSkip()&&!isWork(c.d)){c.td.classList.toggle('on',c.o);c.td.classList.remove('pdel');paint.cells.delete(k);(paint.sk||(paint.sk=new Map())).set(c.d,nwReason(c.d));continue}
    c.td.classList.toggle('on',on);c.td.classList.toggle('pdel',!on)}}
function endPaint(){
  const p=paint;paint=null;const by={};for(const c of p.cells.values())if(c.td)c.td.classList.remove('pdel');
  if(p.sk&&p.sk.size){const L=[...p.sk].sort((a,b)=>a[0].localeCompare(b[0]));toast(`No se programó ${L.length===1?'el '+fmtD(L[0][0])+' ('+L[0][1]+')':L.length+' días no laborables ('+L.map(([d])=>fmtD(d)).join(', ')+')'}. ${lkCalOk()?'Para programarlo: clic derecho en la cabecera del día (en tablet, mantenla presionada) › «Trabajar este día», o desactiva «Al pintar días, saltar no laborables» en Configuración › Calendario.':'Si ese día se va a trabajar, pide al ingeniero que lo marque como día que se trabaja.'}`)}for(const{a,d}of p.cells.values())(by[a]=by[a]||[]).push(d);for(const a of Object.keys(by))LK_KEEP.add(a);
  /* con el filtro «Sin fecha», la fila sigue a la vista al ponerle el primer día (casi siempre se programan varios) */
  if(U.onlyNod)for(const a of Object.keys(by))LK_KEEP.add(a);
  const ops=[];for(const[a,ds]of Object.entries(by)){const x=S.act.get(a);if(!x)continue;const set=new Set(x.days||[]);ds.forEach(d=>p.on?set.add(d):set.delete(d));
    const nd=[...set].sort();if(nd.join()!==(x.days||[]).slice().sort().join()){const q={...(x.qty||{})};if(!p.on)ds.forEach(d=>delete q[d]);const nx={...x,days:nd};if(x.qty)nx.qty=q;ops.push(op('acts',a,qAutoElig(nx)?qAutoFill(nx):nx))}}
  /* si se programan días después de la fecha en que se marcó terminada, se reabre sola: seguir programándola no debe estar bloqueado.
     Solo si el cambio se aplicó: con un día cerrado (lockGuard) no se reabre nada (auditoría LOG-01) */
  const ro=p.on?()=>{for(const[a,ds]of Object.entries(by))reopenAfter(a,ds)}:null;
  if(ops.length)apply(ops,undefined,ro);else{requestRender();if(ro)ro()}deferred=false
}
/* C-21 (tanda 2, CON-05): menú del calendario en la cabecera de un día del Lookahead. Solo administrador y editores (los que editan
   Configuración › Calendario; las reglas de meta/project ya se lo permiten al editor: cal no es un campo solo del administrador).
   Domingo / feriado / sábado no laborable → «Trabajar este día» (cal.work, C-08); día marcado para trabajar → «Volver a no laborable»;
   día normal → «Marcar como feriado / no laborable…» (cal.hol, pide el nombre). No mueve lo programado: avisa cuántas actividades lo tienen. */
let LKDH_LP=-1e9,LKDH_CM=-1e9; /* hora del último «mantener presionado» (el clic que le sigue no filtra el día) y del último clic derecho */
const lkCalOk=()=>!!me&&(isAdmin||me.role==='editor')&&!PM()&&!U.cliv&&!(U.ver&&U.verMode==='ver');
function lkCalSave(fn,label){const c={...(P().cal||{})};fn(c);apply([op('meta','project',{...P(),cal:c})],label)}
/* P1 (oct 2026): el mismo menú ofrece los hitos (admin, editores y Planificación); el calendario sigue solo para admin y editores */
const lkDayMenuOk=()=>lkCalOk()||(typeof canHito==='function'&&canHito());
function lkDayMenu(th,d){if(!d||!lkDayMenuOk())return;const c=calInfo();const dw=pd(d).getUTCDay();const CAL=lkCalOk();
  const base=dw===0?'Domingo':c.hol.has(d)?'Feriado: '+c.hol.get(d):dw===6&&!c.sat?'Sábado no laborable':'';/* sin contar «se trabaja» */
  const nAct=[...S.act.values()].filter(x=>!x._del&&Array.isArray(x.days)&&x.days.includes(d)).length;
  const H={},B=[];
  if(CAL){
  if(c.work.has(d)){B.push(`<button data-do="nowork">${base?'Volver a no laborable':'Quitar de «días que se trabajan»'}</button>`);
    H.nowork=()=>lkCalSave(k=>{k.work=(k.work||[]).filter(o=>o&&o.d!==d)},`${fmtD(d)}: ${base?'vuelve a ser no laborable':'quitado de los días que se trabajan'}`)}
  else if(base){B.push(`<button data-do="work">Trabajar este día</button>`);
    H.work=()=>lkCalSave(k=>{k.work=[...(k.work||[]).filter(o=>o&&o.d!==d),{d,n:'Se trabaja'}].sort((a,b)=>a.d.localeCompare(b.d))},`${fmtD(d)}: se trabaja`)}
  if(!base&&!c.work.has(d)){B.push(`<button data-do="hol">Marcar como feriado / no laborable…</button>`);
    H.hol=async()=>{const n=await uiAsk({title:`${fmtD(d)}: no laborable`,text:'Ese día se verá rayado en el Lookahead y se saltará al desplazar, reprogramar, pintar y contar días hábiles.',
      note:nAct?`${nAct} actividad${nAct>1?'es tienen':' tiene'} ese día programado: no se mueve${nAct>1?'n':''} solas; revísala${nAct>1?'s':''} en el Lookahead.`:'',input:{label:'Nombre (por ejemplo, Feriado regional o Paro)',required:true},ok:'Marcar no laborable',cancel:'Cancelar',tone:'warn'});
      if(!n)return;const nm=String(n).trim().slice(0,60)||'Feriado';lkCalSave(k=>{k.hol=[...(k.hol||[]).filter(o=>o&&o.d!==d),{d,n:nm}].sort((a,b)=>a.d.localeCompare(b.d))},`${fmtD(d)}: no laborable (${nm})`)}}
  if(c.hol.has(d)&&!c.work.has(d)){B.push(`<button data-do="unhol">Quitar el feriado</button>`);H.unhol=()=>lkCalSave(k=>{k.hol=(k.hol||[]).filter(o=>o&&o.d!==d)},`${fmtD(d)}: feriado quitado`)}
  }
  if(typeof canHito==='function'&&canHito()){const HL=hitByDay().get(d)||[];if(B.length)B.push('<hr>');B.push('<button data-do="hadd">◆ Agregar hito…</button>');H.hadd=()=>hitEdit(th,null,d);
    HL.forEach(h=>{B.push(`<button data-do="hed_${esc(h.id)}">Editar hito «${esc(h.n||'')}»…</button>`);H['hed_'+h.id]=()=>hitEdit(th,h.id)})}
  openPop(th,`<div class="ph">${['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'][(dw+6)%7]} ${fmtD(d)}${base?' · '+esc(base):''}${c.work.has(d)?' · se trabaja':''}</div>${nAct?`<div class="ptx">${nAct} actividad${nAct>1?'es':''} programada${nAct>1?'s':''} ese día.</div>`:''}${B.join('')}`,H)}
/** Toque en un día «liberado» (la actividad está marcada terminada): reabrirla para que sus días vuelvan a contar */
function lkReopen(x){const dn=DONE.get(x.id);if(!dn)return;if(cliOn()){toast(`“${x.name}” está terminada en obra (${fmtD(dn)}): eso no se cambia desde la versión cliente.`);return}
  if(!canDaily){toast(`“${x.name}” se marcó terminada el ${fmtD(dn)}. El ingeniero de producción o de campo puede reabrirla.`);return}
  reopenDone(x.id)}
function obsMenu(btn,aid){if(verRO())return;if(U.cliv){toast('La observación es del lookahead interno: resuélvela desde el Lookahead.');return}const x=S.act.get(aid);if(!x||!x.obs)return;
  const sug=(x.obsSug||[]).filter(id=>S.con.has(id)&&id!==x.sc);
  openPop(btn,`<div class="ph">Observación al importar</div><div class="ptx">${esc(x.obs)}</div>${canWrite?`${sug.map(id=>`<button data-do="sc" data-sc="${id}">Cambiar a ${esc(conOf(id).name)}</button>`).join('')}<button data-do="ok">Está bien así (quitar aviso)</button>`:''}`,{
    sc:ds=>{const y=S.act.get(aid);if(!y)return;const n={...y,sc:ds.sc};delete n.obs;delete n.obsSug;apply([op('acts',aid,n)],'Subcontratista cambiado a '+conOf(ds.sc).name)},
    ok:()=>{const y=S.act.get(aid);if(!y)return;const n={...y};delete n.obs;delete n.obsSug;apply([op('acts',aid,n)],'Observación resuelta')}})}
/* ---- nombres de actividad sugeridos: los mismos que ya se usan en otros ambientes y sectores, para que todos los llamen igual ---- */
let ANC=null,ANCv=-1;
function actNameIdx(){if(ANC&&ANCv===DV)return ANC;const m=new Map();
  for(const x of S.act.values()){const k=an(x.name);if(!k)continue;let e=m.get(k);if(!e){e={sp:{},ambs:new Set(),scs:{},und:{}};m.set(k,e)}const nm=String(x.name).replace(/\s+/g,' ').trim();
    e.sp[nm]=(e.sp[nm]||0)+1;e.ambs.add(x.ambId);e.scs[x.sc]=(e.scs[x.sc]||0)+1;if(x.und)e.und[x.und]=(e.und[x.und]||0)+1}
  const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1])[0];
  ANC=[...m.entries()].map(([k,e])=>({k,name:top(e.sp)[0],n:e.ambs.size,sc:(top(e.scs)||[''])[0],scs:e.scs,und:(top(e.und)||[''])[0]}));ANCv=DV;return ANC}
/** si ya existe la misma actividad escrita de otra forma (mayúsculas, espacios), devuelve la forma más usada */
function actCanon(v,selfId){const k=an(v);if(!k)return null;const self=S.act.get(selfId);const e=actNameIdx().find(o=>o.k===k);if(!e)return null;
  const n=e.n-(self&&an(self.name)===k?1:0);return n>0?{...e,n}:null}
function actSuggest(inp){let dl=document.getElementById('dlact');if(!dl){dl=document.createElement('datalist');dl.id='dlact';document.body.appendChild(dl)}
  if(typeof mxCatReq==='function'&&mxCatReq()){mxSuggest(inp,dl);return}
  const x=S.act.get(inp.dataset.a);const sc=x&&x.sc;const own=x?an(x.name):'';
  const L=actNameIdx().filter(o=>o.k!==own||o.n>1).sort((a,b)=>((b.scs[sc]?1:0)-(a.scs[sc]?1:0))||(b.n-a.n)||a.name.localeCompare(b.name)).slice(0,400);
  dl.innerHTML=L.map(o=>`<option value="${esc(o.name)}">${esc(conOf(o.sc).name)} · ${o.n} amb.${o.und?' · '+esc(o.und):''}</option>`).join('')}
function commitField(t){
  if(verRO())return;if(!canWrite||t.dataset.o===undefined&&t.tagName!=='SELECT')return;
  const f=t.dataset.f;let v=t.value;if(t.tagName!=='SELECT'&&v===t.dataset.o)return;
  if(t.dataset.a){const x=S.act.get(t.dataset.a);if(!x)return;
    if(f==='sc'&&v==='__new'){lkNewSc(x,t);return}
    if(f==='metrado'){v=parseNum(v);if(Number.isNaN(v)||(v!=null&&v<0)){t.value=t.dataset.o;toast('El metrado debe ser un número positivo.');return}
      const ps=progSum(x);if(v!=null&&ps>v+1e-9)toast(`Ojo: ya hay ${fq(ps)} ${x.und||''} programados y el nuevo total es ${fq(v)}. El saldo queda en rojo (−${fq(ps-v)}); reduce algunos días.`);
      else if((v==null||v===0)&&ps>0)toast('La actividad quedó sin metrado total: sus cantidades por día se conservan, pero se programa por días hasta que vuelvas a poner un total.')}
    if(f==='rend'||f==='cuad'){v=parseNum(v);if(Number.isNaN(v)||(v!=null&&v<0)){t.value=t.dataset.o;toast(f==='rend'?'El rendimiento debe ser un número positivo (por persona al día).':'La cuadrilla debe ser un número de personas.');return}if(!v)v=null;else if(f==='cuad')v=Math.round(v);else v=r2(v)}
    /* «Por personal» (25-10-2026, pedido del dueño): el rendimiento que se escribe va al catálogo de la Matriz (lo heredan todas las filas
       de esa actividad) y la fila deja de tener uno propio; sin actividad del catálogo, queda solo en la fila */
    if(f==='rend'&&v!=null&&!PM()&&!cliOn()&&typeof mxCatOfN==='function'&&typeof MX!=='undefined'&&typeof mxEd==='function'&&mxEd()){const cid=mxCatOfN(x);const c=cid&&MX.cat.get(cid);
      /* todas las filas de la actividad: las que el catálogo reconoce y, por si acaso, las del mismo nombre y SC (25-10-2026) */
      if(c){const nk=mnk(x.name);const rows=[...S.act.values()].filter(y=>!y._del&&(mxCatOfN(y)===cid||(y.sc===x.sc&&mnk(y.name)===nk)));const n=rows.length;const prev=c.rend??null;
        fcol('mcat').doc(cid).set({rend:v,...mxNow()},{merge:true}).then(()=>toast(`Rendimiento ${fq(v)} ${x.und||''}/persona-día guardado en el catálogo («${c.name}»): lo usan ${n} fila${n===1?'':'s'}.`,'Deshacer',()=>fcol('mcat').doc(cid).set({rend:prev,...mxNow()},{merge:true}))).catch(mxErr);
        t.dataset.o=String(v);MX.cat.set(cid,{...c,rend:v});MX.v++;gridRows=null;/* al instante en todas las filas de la actividad */
        /* 25-10-2026: todas las filas de la actividad quedan con el del catálogo (antes cada fila podía tener uno propio y se veían varios) */
        const ops=rows.filter(y=>y.rend!=null).map(y=>op('acts',y.id,{...y,rend:null}));if(ops.length)apply(ops);else requestRender();return}}
    /* sin actividad del catálogo: el mismo rendimiento en todas las filas con el mismo nombre y subcontratista */
    if(f==='rend'&&!PM()&&!cliOn()){const k=an(x.name);const rows=[...S.act.values()].filter(y=>!y._del&&y.sc===x.sc&&an(y.name)===k&&(y.rend??null)!==v);
      if(rows.length>1){t.dataset.o=String(v??'');apply(rows.map(y=>op('acts',y.id,{...y,rend:v})),`Rendimiento ${v==null?'quitado':fq(v)} en ${rows.length} filas de «${x.name}»`);return}}
    if(f==='und')v=v.trim().toUpperCase();
    let und0=null;if(f==='name'){v=v.replace(/\s+/g,' ').trim();
      /* catálogo exigido (Matriz › Catálogo): solo nombres del catálogo; si no está, se ofrece agregarlo (ingeniero) o proponerlo (SC) */
      const g=typeof mxNameGate==='function'&&!cliOn()?mxNameGate(v,x,t):null;if(g===false)return;if(g!=null&&g!==v){v=g;t.value=v;t.dataset.o=v}
      const c=g!=null?null:actCanon(v,x.id);if(g!=null){const c2=actCanon(v,x.id);if(!x.und&&c2&&c2.und)und0=c2.und}if(c){if(c.name!==v){v=c.name;t.value=v;t.dataset.o=v;toast(`Se escribió “${c.name}”, como ya se llama en ${c.n} ambiente${c.n>1?'s':''}.`)}if(!x.und&&c.und)und0=c.und}}
    if(x[f]===v&&!und0)return;
    /* fila con historial: no se reutiliza para otra actividad (decidido con el dueño, oct 2026) */
    if((f==='name'||f==='sc')&&x[f]&&!cliOn()&&!actSameName(x,f,v)&&actHist(x).length){t.value=t.dataset.o;histGate(x,f,v);return}
    const nx={...x,[f]:v};if(und0)nx.und=und0;
    /* fila nueva: toma el SC de la actividad del catálogo elegida */
    if(f==='name'&&!x.name&&typeof mxCatOfN==='function'&&typeof MX!=='undefined'){const cc=MX.cat.get(mxCatOfN({name:v,sc:x.sc}));if(cc&&cc.sc&&!mxScsOf(cc).includes(x.sc)&&S.con.has(cc.sc)&&(!PM()||myScsI().includes(cc.sc)))nx.sc=cc.sc}if((f==='sc'||f==='name')&&nx.obs){delete nx.obs;delete nx.obsSug}
    /* P10: al poner o cambiar el metrado total, se reparte solo en los días programados (si la fila está en reparto automático) */
    const nx2=f==='metrado'&&qAutoElig(nx)&&(nx.days||[]).length?qAutoFill(nx):nx;apply([op('acts',x.id,nx2)],nx2!==nx?`Metrado ${fq(nx.metrado)} ${nx.und||''} repartido en los días programados`:undefined);
    /* R1 (oct 2026): la Matriz la da por terminada en este ambiente → la fila se ocultaría; se ofrece volverla a Pendiente */
    if(f==='name'&&typeof mxReopenAsk==='function'&&!cliOn())mxReopenAsk(nx);}
  else if(t.dataset.amb){const x=S.amb.get(t.dataset.amb);if(!x)return;v=f==='code'?v.trim():v.replace(/\s+/g,' ').trim();if(x[f]===v)return;apply([op('ambientes',x.id,{...x,[f]:v})])}
  else if(t.dataset.piso){const x=S.pis.get(t.dataset.piso);if(!x)return;v=v.trim();if(t.dataset.codeedit){delete t.dataset.codeedit;const m=v.split(/\s*·\s*/);if(m.length>=2){apply([op('pisos',x.id,{...x,code:m[0].trim(),name:m.slice(1).join(' · ').trim()})]);t.dataset.o=t.value;return}}if(x[f]===v)return;apply([op('pisos',x.id,{...x,[f]:v})])}
  else if(t.dataset.sec){const x=S.sec.get(t.dataset.sec);if(!x)return;v=v.trim();if(t.dataset.codeedit){delete t.dataset.codeedit;const m=v.split(/\s*·\s*/);if(m.length>=2){apply([op('sectors',x.id,{...x,code:m[0].trim(),name:m.slice(1).join(' · ').trim()})]);t.dataset.o=t.value;return}}if(x[f]===v)return;apply([op('sectors',x.id,{...x,[f]:v})])}
  t.dataset.o=t.value;
}
/* ---------- filas con historial (oct 2026) ----------
   Cambiar el nombre o el SC de una fila que ya tiene historial la convertiría en otra actividad: los registros, «terminada»,
   restricciones y liberaciones (ligados al id de la fila) pasarían a la nueva. Se ofrece crear una fila nueva; solo el
   administrador puede corregir la fila, con motivo (queda en el historial). */
function actHist(x){const r=[];const t=todayIso();
  if(DONE.get(x.id))r.push('está marcada como terminada');
  const past=(x.days||[]).filter(d=>d<t).length;if(past)r.push(`tiene ${past} ${past===1?'día ya pasado':'días ya pasados'} en el programa`);
  let reg=0;for(const doc of DAY.values()){const q=doc.recs&&doc.recs[x.id];if(q&&q.status)reg++}if(reg)r.push(`tiene ${reg} ${reg===1?'registro':'registros'} en Campo`);
  const nr=[...S.res.values()].filter(z=>z.actId===x.id).length;if(nr)r.push(`tiene ${nr} ${nr===1?'restricción':'restricciones'}`);
  const nl=typeof LIB!=='undefined'?[...LIB.values()].filter(z=>z.actId===x.id&&!z.arch).length:0;if(nl)r.push(`tiene ${nl} ${nl===1?'liberación':'liberaciones'} de Calidad`);
  return r}
/* el nombre nuevo es la misma actividad (solo cambia la escritura o es otro nombre de la misma actividad del catálogo) */
function actSameName(x,f,v){if(f!=='name')return false;if(mnk(x.name)===mnk(v))return true;
  if(typeof mxCatOfN!=='function')return false;const a=mxCatOfN(x),b=mxCatOfN({name:v,sc:x.sc});return!!a&&a===b}
async function histGate(x,f,v){const why=actHist(x);const what=f==='name'?`el nombre a «${v}»`:`el subcontratista a ${conOf(v).name}`;
  const list=[...why,'Esos datos están ligados a esta fila: si cambias '+(f==='name'?'su nombre':'su subcontratista')+', pasarían a la otra actividad.'];
  const nw=await uiAsk({title:`«${x.name||'Actividad'}» ya tiene historial`,text:`Para programar otra actividad en este ambiente, créala como fila nueva; esta queda como está.`,list,ok:'Crear actividad nueva',cancel:isAdmin?'Corregir esta fila…':'Cancelar',tone:'warn'});
  if(nw){histNewRow(x,f,v);return}
  if(!isAdmin)return;
  const m=await uiAsk({title:'Corregir la fila (administrador)',text:`Cambia ${what} en esta misma fila: su historial (${why.join(', ')}) pasa a esa actividad. Úsalo solo para corregir un error.`,input:{label:'Motivo de la corrección',required:true},ok:'Corregir',tone:'danger'});
  if(!m)return;const cur=S.act.get(x.id);if(!cur)return;const nx={...cur,[f]:v};if(nx.obs){delete nx.obs;delete nx.obsSug}
  apply([op('acts',x.id,nx)],`Corrección del administrador: ${f==='name'?`«${cur.name}» → «${v}»`:`${conOf(cur.sc).name} → ${conOf(v).name} en «${cur.name}»`} · motivo: ${m}`)}
function histNewRow(x,f,v){const sib=siblings('acts','ambId',x.ambId);const id=uid('act');const t=todayIso();const dn=DONE.get(x.id);
  /* si la fila está terminada, sus días por venir eran para el trabajo nuevo: pasan a la fila nueva */
  const mv=dn?(x.days||[]).filter(d=>d>t&&d>dn):[];
  const name=f==='name'?v:x.name,sc=f==='sc'?v:x.sc;const c=f==='name'?actCanon(v,x.id):null;
  const n={id,ambId:x.ambId,sc,name,und:f==='sc'?(x.und||''):((c&&c.und)||''),metrado:null,days:mv,order:orderAfter(sib,x)};
  if(f==='name'&&typeof mxCatOfN==='function'&&typeof MX!=='undefined'){const cc=MX.cat.get(mxCatOfN({name:v,sc:n.sc}));if(cc&&cc.sc&&!mxScsOf(cc).includes(n.sc)&&S.con.has(cc.sc)&&(!PM()||myScsI().includes(cc.sc)))n.sc=cc.sc}
  const ops=[op('acts',id,n)];if(mv.length){const q={...(x.qty||{})};mv.forEach(d=>delete q[d]);ops.push(op('acts',x.id,{...x,days:(x.days||[]).filter(d=>!mv.includes(d)),qty:q}))}
  apply(ops,`Actividad nueva «${name}» en ${(S.amb.get(x.ambId)||{}).code||'el ambiente'}${mv.length?` (con ${mv.length} ${mv.length===1?'día':'días'} que estaban en «${x.name}»)`:''}`);
  focusLater(`#grid .ci[data-a="${id}"][data-f="name"]`)}
function moveFocus(t,dir){const f=t.dataset.f;const key=t.dataset.a?'a':t.dataset.amb?'amb':t.dataset.piso?'piso':'sec';
  const list=$$(`#grid .ci[data-${key}][data-f="${f}"]`);const i=list.indexOf(t);const n=list[i+dir];if(n){n.focus();if(n.select&&n.tagName==='INPUT')n.select()}}
function firstActOfAmb(ambId){if(!ambId)return null;const l=[...S.act.values()].filter(x=>x.ambId===ambId).sort(byOrder);return l.length?l[l.length-1].id:null}
function siblings(col,field,val){return[...S[COLS[col]].values()].filter(x=>x[field]===val).sort(byOrder)}
function orderAfter(list,item){const i=list.findIndex(x=>x.id===item.id);const n=list[i+1];return n?(item.order+n.order)/2:item.order+10}
function focusLater(sel){requestAnimationFrame(()=>requestAnimationFrame(()=>{const el=$(sel);if(el){el.focus();el.scrollIntoView({block:'nearest',inline:'nearest'})}}))}
function insertAct(aid,copy){const x=S.act.get(aid);if(!x)return;const sib=siblings('acts','ambId',x.ambId);const id=uid('act');
  const n=copy?{...clone(x),id,order:orderAfter(sib,x),obs:undefined,obsSug:undefined}:{id,ambId:x.ambId,sc:x.sc,name:'',und:'',metrado:null,days:[],order:orderAfter(sib,x)};
  apply([op('acts',id,n)],copy?'Actividad duplicada':null);focusLater(`#grid .ci[data-a="${id}"][data-f="name"]`)}
function addAct(ambId){lkOpenAmb(ambId);const sib=siblings('acts','ambId',ambId);const id=uid('act');const last=sib[sib.length-1];
  apply([op('acts',id,{id,ambId,sc:PM()&&!(last&&myScsI().includes(last.sc))?myScsI()[0]:last?last.sc:([...S.con.keys()][0]||''),name:'',und:'',metrado:null,days:[],order:last?last.order+10:10})]);focusLater(`#grid .ci[data-a="${id}"][data-f="name"]`)}
/** Pone la actividad x antes (o después) de y dentro del mismo ambiente; renumera el orden en un solo cambio (Ctrl+Z lo deshace) */
function reorderAct(x,y,after){const sib=siblings('acts','ambId',x.ambId).filter(s=>s.id!==x.id);let j=sib.findIndex(s=>s.id===y.id);if(j<0)return;if(after)j++;
  sib.splice(j,0,x);const ops=[];sib.forEach((s,i)=>{if(s.order!==i+1)ops.push(op('acts',s.id,{...s,order:i+1}))});
  if(ops.length)apply(ops,`“${x.name||'Actividad'}” pasa al n.º ${j+1} del ambiente`)}
function moveItem(col,field,x,dir){const sib=siblings(col,field,x[field]);const i=sib.findIndex(s=>s.id===x.id);const j=i+dir;if(j<0||j>=sib.length)return;const y=sib[j];
  let oa=y.order,ob=x.order;if(oa===ob){ob=oa+dir}apply([op(col,x.id,{...x,order:oa}),op(col,y.id,{...y,order:ob})])}
function actMenu(btn,aid){if(cliOn()){cliActMenu(btn,aid);return}const x=S.act.get(aid);if(!x)return;
  /* comentarios (oct 2026): sin edición (Control de proyecto, o un ingeniero en modo consulta) el ⋯ abre solo los comentarios */
  if(typeof lkcOn==='function'&&lkcOn()&&(!canWrite||lkLockOn()||x._rv)){lkcOpen(btn,'act:'+aid);return}
  const LKCm=typeof lkcOn==='function'&&lkcOn()?lkcOpenOf('act:'+aid).length:-1;
  /* 25-10-2026 (dueño): agrupado por momento, Programar primero, luego Preparar (restricción, liberación) y Organizar */
  openPop(btn,`<div class="ph">Programar</div><button data-do="mvb">Mover sus días…</button>${hasM(x)&&(x.days||[]).length?(PM()||cliOn()?`<button data-do="rep">Repartir el metrado en los días marcados<kbd>${(x.days||[]).length} días</kbd></button>`:`<button data-do="qauto">Repartir el metrado parejo desde mañana<kbd>${x.qa===true?'automático':'manual'}</kbd></button>`):''}<button data-do="clr">Borrar días programados</button>${doneOf(x)?'<button data-do="reo">Reabrir actividad (quitar “terminada”)</button>':''}<div class="ph">Preparar</div><button data-do="rst">Agregar restricción</button>${canLibAsk(x)?`<button data-do="lib">◆ ${libOf(aid)&&!libDone(libOf(aid).st)?'Ver liberación':'Solicitar liberación…'}</button>`:''}${LKCm>=0?`<div class="ph">Coordinar</div><button data-do="com">💬 ${LKCm?'Comentarios<kbd>'+LKCm+' abierto'+(LKCm>1?'s':'')+'</kbd>':'Comentar…'}</button>`:''}<div class="ph">Organizar</div><button data-do="ins">Insertar actividad debajo<kbd>Ctrl+Enter</kbd></button><button data-do="dup">Duplicar con sus días</button>${typeof canAmbMove==='function'&&canAmbMove()?'<button data-do="amb">Cambiar de ambiente…</button>':''}<button data-do="sel">Seleccionar para mover en bloque<kbd>Ctrl+clic</kbd></button><div class="pmr"><button data-do="up">↑ Subir</button><button data-do="dn">↓ Bajar</button></div><hr><button data-do="del" class="danger">Eliminar actividad</button>`,
  {com:()=>setTimeout(()=>lkcOpen(btn,'act:'+aid),0),sel:()=>selToggle(aid),amb:()=>setTimeout(()=>ambMoveDialog(btn,[aid]),0),buf:()=>setTimeout(()=>bufDialog(btn,'x',aid,'la actividad '+(x.name||'')),0),mvb:()=>setTimeout(()=>blockMoveDialog(btn,[aid],x.name||'la actividad'),0),reo:()=>reopenDone(aid),ins:()=>insertAct(aid),dup:()=>insertAct(aid,true),up:()=>PM()?moveItem('acts','ambId',x,-1):lkGrpShift([aid],-1),dn:()=>PM()?moveItem('acts','ambId',x,1):lkGrpShift([aid],1),
   clr:()=>apply([op('acts',aid,{...x,days:[],qty:{}})],'Días borrados'),rst:()=>newRestr(aid),lib:()=>setTimeout(()=>libAsk(aid),0),rep:()=>distribute(aid,(x.days||[]).slice().sort(),null),qauto:()=>{const y=S.act.get(aid);if(y)apply([op('acts',aid,qAutoFill(y))],'Metrado repartido parejo desde mañana (la fila vuelve a reparto automático)')},
   del:()=>apply([arc('acts',aid)],PM()?`Pedido de quitar “${x.name||'sin nombre'}” (queda en tu propuesta)`:`Actividad “${x.name||'sin nombre'}” eliminada (queda en la Papelera de Configuración)`)})}
function ambMenu(btn,ambId){if(cliOn()){cliAmbMenu(btn,ambId);return}const a=S.amb.get(ambId);if(!a)return;
  if(typeof lkcOn==='function'&&lkcOn()&&(!canWrite||lkLockOn())){lkcOpen(btn,'amb:'+ambId);return}
  const LKCm=typeof lkcOn==='function'&&lkcOn()?lkcOpenOf('amb:'+ambId).length:-1;
  if(PM()){const mine=actsOfAmb(ambId).filter(x=>myScsI().includes(x.sc));openPop(btn,`<div class="ph">Ambiente ${esc(a.code)}</div><button data-do="act">+ Actividad al final</button>${mine.length?'<button data-do="mvd">Mover mis actividades en días…</button>':''}<div class="ptx">Crear, duplicar o mover ambientes lo hace el ingeniero de producción.</div>`,
    {act:()=>addAct(ambId),mvd:()=>setTimeout(()=>blockMoveDialog(btn,mine.map(x=>x.id),'tus actividades de '+a.code),0)});return}
  /* 25-10-2026 (dueño): agrupado por momento; se retiró el «Hito del ambiente» (los hitos van en ◆ Hitos; los ya puestos se siguen viendo) */
  openPop(btn,`<div class="ph">Ambiente ${esc(a.code)} · Programar</div><button data-do="act">+ Actividad al final</button><button data-do="mvd">Mover todo el ambiente en días…</button><button data-do="selA">Seleccionar sus actividades</button><div class="ph">Organizar</div><button data-do="new">Nuevo ambiente debajo…</button><div class="pmr"><button data-do="dup">Duplicar con actividades</button><button data-do="dup0">Duplicar sin días</button></div><button data-do="mv">Mover a otro sector…</button><div class="pmr"><button data-do="up">↑ Subir</button><button data-do="dn">↓ Bajar</button></div>${LKCm>=0?`<div class="ph">Coordinar</div><button data-do="com">💬 ${LKCm?'Comentarios<kbd>'+LKCm+' abierto'+(LKCm>1?'s':'')+'</kbd>':'Comentar el ambiente…'}</button>`:''}<div class="ph">Ubicar</div><button data-do="geo">Ubicar en la lámina (Sectorización)…<kbd>${a.geo&&Object.values(a.geo).some(g=>g&&g.length>=6)?'ubicado':'sin ubicar'}</kbd></button><hr><button data-do="del" class="danger">Eliminar ambiente y sus actividades</button>`,
  {com:()=>setTimeout(()=>lkcOpen(btn,'amb:'+ambId),0),geo:()=>szGoAmb(ambId),buf:()=>setTimeout(()=>bufDialog(btn,'a',ambId,'el ambiente '+a.code),0),mvd:()=>setTimeout(()=>blockMoveDialog(btn,actsOfAmb(ambId).map(x=>x.id),'el ambiente '+a.code),0),selA:()=>{actsOfAmb(ambId).forEach(x=>{if(canMoveAct(x))SELA.add(x.id)});selBar();requestRender()},act:()=>addAct(ambId),new:()=>addAmbMenu(btn,a.sectorId,a),dup:()=>dupAmb(a),dup0:()=>dupAmb(a,true),
   up:()=>moveItem('ambientes','sectorId',a,-1),dn:()=>moveItem('ambientes','sectorId',a,1),mv:()=>setTimeout(()=>moveAmbDialog(btn,a),0),
   del:()=>{const ops=siblings('acts','ambId',ambId).map(x=>arc('acts',x.id));ops.push(arc('ambientes',ambId));apply(ops,`Ambiente ${a.code} eliminado`)}})}
/* mover un ambiente (con sus actividades, días y registros) a otro sector del mismo piso */
function moveAmbDialog(btn,a){const pid=pisoOfAmb(a.id);const secs=[...S.sec.values()].filter(x=>x.id!==a.sectorId&&pisoOfSecObj(x)===pid).sort((x,y)=>(x.order||0)-(y.order||0));
  if(!secs.length){toast('No hay otro sector en este piso. Crea primero el sector de destino.');return}
  openPop(btn,`<div class="ph">Mover ${esc(a.code)} · ${esc(a.name)}</div><div class="ptx">Pasa el ambiente con todas sus actividades, días y registros a otro sector de este mismo piso. Va al final del sector elegido.</div>
    <div class="qrow"><select id="mvsec" aria-label="Sector de destino">${secs.map(x=>`<option value="${x.id}">${esc(x.code)} · ${esc(x.name)}</option>`).join('')}</select><button data-do="go">Mover</button></div>
    <label class="chk" style="padding:4px 10px"><input type="checkbox" id="mvcode" checked> Cambiar el ítem al código del nuevo sector</label>`,
  {go:()=>{const sid=($('#mvsec')||{}).value;const sec=S.sec.get(sid);const cur=S.amb.get(a.id);if(!sec||!cur)return;const rn=!!($('#mvcode')||{}).checked;
    const sib=siblings('ambientes','sectorId',sid);const order=sib.length?Math.max(...sib.map(x=>x.order||0))+10:10;const code=rn?nextCode(sid):cur.code;
    if(U.collapsed.includes(sid)){U.collapsed=U.collapsed.filter(x=>x!==sid);saveUI()}
    apply([op('ambientes',a.id,{...cur,sectorId:sid,order,code})],`Ambiente ${cur.code} movido a ${sec.code} · ${sec.name}${rn&&code!==cur.code?' (ahora '+code+')':''}`)}})}
function nextCode(secId){const s=S.sec.get(secId);const n=siblings('ambientes','sectorId',secId).length+1;return(s?s.code:'S')+'-'+n}
function addAmbMenu(btn,secId,after){const tpls=P().templates||[];
  openPop(btn,`<div class="ph">Nuevo ambiente</div><button data-do="blank">Vacío (una actividad)</button>${tpls.length?'<hr><div class="ph">Desde plantilla</div>':''}${tpls.map((t,i)=>`<button data-do="tpl" data-i="${i}">${esc(t.name)}<kbd>${t.acts.length} act.</kbd></button>`).join('')}`,
  {blank:()=>createAmb(secId,after,null),tpl:d=>createAmb(secId,after,tpls[+d.i])})}
const pmNoStruct=()=>{if(!PM())return false;toast('En modo propuesta solo cambias las actividades de tu partida. Ambientes, sectores y lo demás los edita el ingeniero de producción.');return true};
function createAmb(secId,after,tpl){if(pmNoStruct())return;const sib=siblings('ambientes','sectorId',secId);const order=after?orderAfter(sib,after):(sib.length?sib[sib.length-1].order+10:10);
  const id=uid('amb');const ops=[op('ambientes',id,{id,sectorId:secId,code:nextCode(secId),name:tpl?tpl.name.toUpperCase():'NUEVO AMBIENTE',order})];
  const lines=(tpl?tpl.acts:[{sc:[...S.con.keys()][0]||'',name:''}]).map(a=>Array.isArray(a)?{sc:a[0],name:a[1]}:a);let firstAct=null;
  lines.forEach(({sc,name},i)=>{const aid=uid('act')+i;if(!firstAct)firstAct=aid;ops.push(op('acts',aid,{id:aid,ambId:id,sc:S.con.has(sc)?sc:([...S.con.keys()][0]||''),name,und:'',metrado:null,days:[],order:(i+1)*10}))});
  if(U.collapsed.includes(secId)){U.collapsed=U.collapsed.filter(x=>x!==secId);saveUI()}
  apply(ops,tpl?`Ambiente creado con ${lines.length} actividades`:'Ambiente creado');focusLater(`#grid .ci[data-amb="${id}"][data-f="name"]`)}
function dupAmb(a,noDays){if(pmNoStruct())return;const sib=siblings('ambientes','sectorId',a.sectorId);const id=uid('amb');const ops=[op('ambientes',id,{...clone(a),id,code:nextCode(a.sectorId),order:orderAfter(sib,a)})];
  siblings('acts','ambId',a.id).forEach((x,i)=>{const aid=uid('act')+i;ops.push(op('acts',aid,noDays?{...clone(x),id:aid,ambId:id,days:[],qty:{}}:{...clone(x),id:aid,ambId:id}))});apply(ops,noDays?'Ambiente duplicado sin días':'Ambiente duplicado')}
function addSector(pid){if(pmNoStruct())return;pid=pid||U.piso||firstPiso();if(!pid){toast('Primero crea un piso.');return}const secs=[...S.sec.values()].filter(s=>pisoOfSecObj(s)===pid).sort(byOrder);const last=secs[secs.length-1];const id=uid('sec');const n=secs.length+1;
  if(U.collapsed.includes(pid)){U.collapsed=U.collapsed.filter(x=>x!==pid);saveUI()}
  apply([op('sectors',id,{id,pisoId:pid,code:'S'+n,name:'Sector '+n,order:last?last.order+10:10})],'Sector creado');focusLater(`#grid .ci[data-sec="${id}"]`)}
function conByName(n){n=String(n||'').trim().toUpperCase();if(!n)return null;for(const c of S.con.values())if(c.name.toUpperCase()===n)return c.id;return null}
function pasteActs(aid,lines){const x=S.act.get(aid);if(!x)return;const sib=siblings('acts','ambId',x.ambId);const i=sib.findIndex(a=>a.id===x.id);const nxt=sib[i+1];
  const parse=l=>{const c=l.split('\t').map(v=>v.trim());if(c.length>=2){const sc=conByName(c[0]);if(sc)return{sc,name:c.slice(1).join(' ').trim()};}return{sc:null,name:c.filter(Boolean).join(' ')}};
  const items=lines.map(parse);const ops=[];const f=items[0];ops.push(op('acts',x.id,{...x,name:f.name,sc:f.sc||x.sc}));
  const step=nxt?(nxt.order-x.order)/(items.length+1):10;let lastSc=f.sc||x.sc;
  items.slice(1).forEach((it,k)=>{const id=uid('act')+k;lastSc=it.sc||lastSc;ops.push(op('acts',id,{id,ambId:x.ambId,sc:lastSc,name:it.name,und:'',metrado:null,days:[],order:x.order+step*(k+1)}))});
  apply(ops,`${items.length} actividades pegadas`)}
function pasteAmbs(ambId,lines){if(U.cliv){toast('En la versión cliente los ambientes no se cambian: vienen del lookahead interno.');return}const a=S.amb.get(ambId);if(!a)return;const sib=siblings('ambientes','sectorId',a.sectorId);const i=sib.findIndex(z=>z.id===a.id);const nxt=sib[i+1];
  const s=S.sec.get(a.sectorId);let n=sib.length;const parse=l=>{const c=l.split('\t').map(v=>v.trim()).filter(Boolean);return c.length>=2?{code:c[0],name:c.slice(1).join(' ')}:{code:null,name:c.join(' ')}};
  const items=lines.map(parse);const ops=[op('ambientes',a.id,{...a,name:items[0].name.toUpperCase(),code:items[0].code||a.code})];
  const step=nxt?(nxt.order-a.order)/(items.length+1):10;const firstSc=(siblings('acts','ambId',a.id)[0]||{}).sc||([...S.con.keys()][0]||'');
  items.slice(1).forEach((it,k)=>{n++;const id=uid('amb')+k;ops.push(op('ambientes',id,{id,sectorId:a.sectorId,code:it.code||((s?s.code:'S')+'-'+n),name:it.name.toUpperCase(),order:a.order+step*(k+1)}));
    const aid=uid('act')+k;ops.push(op('acts',aid,{id:aid,ambId:id,sc:firstSc,name:'',und:'',metrado:null,days:[],order:10}))});
  apply(ops,`${items.length} ambientes creados`)}
function copySectorOps(sec,dstPid,order,ops,withDays){const nid=uid('sec')+ops.length;ops.push(op('sectors',nid,{id:nid,pisoId:dstPid,code:sec.code,name:sec.name,order}));let na=0,nx=0;
  for(const a of siblings('ambientes','sectorId',sec.id)){const aid=uid('amb')+ops.length;ops.push(op('ambientes',aid,{id:aid,sectorId:nid,code:a.code,name:a.name,order:a.order}));na++;
    for(const x of siblings('acts','ambId',a.id)){const xid=uid('act')+ops.length;ops.push(op('acts',xid,{id:xid,ambId:aid,sc:x.sc,name:x.name,und:x.und||'',metrado:x.metrado??null,days:withDays?(x.days||[]).slice():[],order:x.order}));nx++}}
  return{nid,na,nx}}
function copyPisoStructure(srcPid,dstPid){const src=[...S.sec.values()].filter(s=>pisoOfSecObj(s)===srcPid).sort(byOrder);const dst=[...S.sec.values()].filter(s=>pisoOfSecObj(s)===dstPid);
  let base=dst.reduce((m,s)=>Math.max(m,s.order||0),0);const ops=[];let na=0,nx=0;
  src.forEach(s=>{base+=10;const r=copySectorOps(s,dstPid,base,ops,false);na+=r.na;nx+=r.nx});
  if(!ops.length){toast('Ese piso no tiene sectores para copiar.');return}
  if(U.collapsed.includes(dstPid)){U.collapsed=U.collapsed.filter(x=>x!==dstPid);saveUI()}
  apply(ops,`Copiados ${src.length} sectores, ${na} ambientes y ${nx} actividades (sin días)`)}
function pisoMenu(btn,pid){const p=S.pis.get(pid);if(!p)return;const others=pisos().filter(o=>o.id!==pid);
  const cnt=o=>[...S.sec.values()].filter(s=>pisoOfSecObj(s)===o.id).length;
  openPop(btn,`<div class="ph">${esc(p.code)} · ${esc(p.name)}</div><button data-do="sec">+ Sector</button>
   ${others.length?'<hr><div class="ph">Copiar estructura desde…</div>'+others.map(o=>`<button data-do="copy" data-src="${o.id}">${esc(o.code)} · ${esc(o.name)}<kbd>${cnt(o)} sect.</kbd></button>`).join(''):''}
   <hr><button data-do="mvd">Mover todo el piso en días…</button><hr><button data-do="code">Cambiar código del piso</button><button data-do="up">Subir</button><button data-do="dn">Bajar</button>${CS()?'':`<button data-do="zg" title="${isZG(p)?'Vuelve a ser un nivel del edificio':'Fachadas, Exteriores…: no es un nivel del edificio, es una zona para programar. Va al final de las listas y sigue contando en el PPC'}">${isZG(p)?'Es un nivel del edificio (quitar «Zona general»)':'Marcar como zona general'}</button>`}<hr><button data-do="del" class="danger">Eliminar piso y todo su contenido</button>`,
  {buf:()=>setTimeout(()=>bufDialog(btn,'p',pid,'el piso '+p.code),0),mvd:()=>setTimeout(()=>blockMoveDialog(btn,actsOfPiso(pid).map(x=>x.id),'el piso '+p.code),0),sec:()=>addSector(pid),copy:d=>copyPisoStructure(d.src,pid),
   code:()=>{const inp=document.querySelector(`#grid .ci[data-piso="${pid}"]`);toast('Escribe el nuevo código en el nombre así: “P2 · Segundo piso” y pulsa Enter.');if(inp){inp.value=p.code+' · '+p.name;inp.focus();inp.dataset.codeedit='1'}},
   up:()=>movePiso(p,-1),dn:()=>movePiso(p,1),zg:()=>pisoZG(p),
   del:()=>{const ops=[];for(const s of [...S.sec.values()].filter(s=>pisoOfSecObj(s)===pid)){for(const a of siblings('ambientes','sectorId',s.id)){for(const x of siblings('acts','ambId',a.id))ops.push(arc('acts',x.id));ops.push(arc('ambientes',a.id))}ops.push(arc('sectors',s.id))}ops.push(arc('pisos',pid));apply(ops,`Piso ${p.code} eliminado`)}})}
/** zona general ↔ nivel (11-11-2026): solo cambia dónde aparece en las listas; lo programado, el PPC y lo demás no cambian */
function pisoZG(p){const z=!isZG(p);const o={...p};delete o.id;if(z)o.zg=true;else delete o.zg;
  apply([op('pisos',p.id,o)],`${p.code}: ${z?'zona general':'nivel del edificio'}`);toast(z?`${p.name} es ahora una zona general: va al final de las listas, aparte de los niveles`:`${p.name} vuelve a ser un nivel del edificio`,'Deshacer',undo)}
/* sube o baja entre los de su tipo (niveles con niveles, zonas generales con zonas) */
function movePiso(p,dir){const l=pisos().filter(x=>isZG(x)===isZG(p));const i=l.findIndex(x=>x.id===p.id);const j=i+dir;if(j<0||j>=l.length)return;const y=l[j];let oa=y.order,ob=p.order;if(oa===ob)ob=oa+dir;apply([op('pisos',p.id,{...p,order:oa}),op('pisos',y.id,{...y,order:ob})])}
function secMenu(btn,sid){const s=S.sec.get(sid);if(!s)return;const pid=pisoOfSecObj(s);const others=pisos().filter(o=>o.id!==pid);
  openPop(btn,`<div class="ph">Sector ${esc(s.code)}</div><button data-do="amb">+ Ambiente…</button><button data-do="dup">Duplicar sector (sin días)</button>
   ${others.length?'<hr><div class="ph">Copiar este sector a…</div>'+others.map(o=>`<button data-do="to" data-dst="${o.id}">${esc(o.code)} · ${esc(o.name)}</button>`).join(''):''}
   <hr><button data-do="mvd">Mover todo el sector en días…</button><hr><button data-do="code">Cambiar código</button><button data-do="up">Subir</button><button data-do="dn">Bajar</button><hr><button data-do="del" class="danger">Eliminar sector y su contenido</button>`,
  {buf:()=>setTimeout(()=>bufDialog(btn,'s',sid,'el sector '+s.code),0),mvd:()=>setTimeout(()=>blockMoveDialog(btn,actsOfSec(sid).map(x=>x.id),'el sector '+s.code),0),amb:()=>addAmbMenu(btn,sid,null),
   dup:()=>{const sib=siblings('sectors','pisoId',pid);const ops=[];const r=copySectorOps(s,pid,orderAfter(sib,s),ops,false);ops[0].after.code=s.code+"'";apply(ops,`Sector duplicado: ${r.na} ambientes, ${r.nx} actividades`)},
   to:d=>{const dst=[...S.sec.values()].filter(x=>pisoOfSecObj(x)===d.dst);const ops=[];const r=copySectorOps(s,d.dst,dst.reduce((m,x)=>Math.max(m,x.order||0),0)+10,ops,false);apply(ops,`Sector copiado a ${S.pis.get(d.dst)?.code}: ${r.na} ambientes, ${r.nx} actividades`)},
   code:()=>{const inp=document.querySelector(`#grid .ci[data-sec="${sid}"]`);toast('Escribe “CÓDIGO · Nombre”, por ejemplo “S2 · Sector 2”, y pulsa Enter.');if(inp){inp.value=s.code+' · '+s.name;inp.focus();inp.dataset.codeedit='1'}},
   up:()=>moveItem('sectors','pisoId',{...s,pisoId:pid},-1),dn:()=>moveItem('sectors','pisoId',{...s,pisoId:pid},1),
   del:()=>{const ops=[];for(const a of siblings('ambientes','sectorId',sid)){for(const x of siblings('acts','ambId',a.id))ops.push(arc('acts',x.id));ops.push(arc('ambientes',a.id))}ops.push(arc('sectors',sid));apply(ops,`Sector ${s.code} eliminado`)}})}
function addPiso(){const ps=niveles();const last=ps[ps.length-1];const n=ps.length+1;const id=uid('piso');
  apply([op('pisos',id,{id,code:'P'+n,name:'Piso '+n,order:last?last.order+10:10})],'Piso creado');focusLater(`#grid .ci[data-piso="${id}"]`)}
/* tocar el n.º de ítem resalta la fila (para seguirla con la vista al recorrer las semanas); otra vez la suelta */
let LKROW=null;
function lkRowSel(id){LKROW=LKROW===id?null:id;document.querySelectorAll('#grid tr.rsel').forEach(t=>t.classList.remove('rsel'));if(LKROW){const tr=document.querySelector(`#grid tr[data-a="${CSS.escape(LKROW)}"]`);if(tr)tr.classList.add('rsel')}}

/* Lookahead a pantalla completa (tablet, oct 2026): oculta la barra superior y las pestañas, y pide al navegador pantalla
   completa (sin la barra de direcciones). Se puede seguir editando. Sale con ⛶, con «atrás» o al cambiar de pestaña. */
let LKFS=false;
function lkFs(on){LKFS=!!on&&U.tab==='look';document.body.classList.toggle('lkfs',LKFS);if(typeof plDockPlace==='function')requestAnimationFrame(plDockPlace);const b=$('#ffs');if(b){b.classList.toggle('on',LKFS);b.textContent=LKFS?'Salir ⛶':'⛶'}
  try{if(LKFS&&!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});
    else if(!LKFS&&document.fullscreenElement&&!LKP)document.exitFullscreen().catch(()=>{})}catch(e){}}
document.addEventListener('fullscreenchange',()=>{if(LKFS&&!document.fullscreenElement)lkFs(false)});
