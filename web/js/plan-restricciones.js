"use strict";
/* LPS 911 · Plan semanal y Restricciones.
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales. */
/* Compromiso tardío (oct 2026, revisión de conformidad con el Last Planner): el área de soporte se comprometió a liberar la
   restricción DESPUÉS de la fecha requerida. Solo se avisa (no se bloquea): es la brecha que debe verse con anticipación. */
const rCompLate=r=>!!r&&r.status!=='lib'&&!!r.comp&&!!r.need&&r.comp>r.need;
const RCLTIP='El área se comprometió a liberarla después de la fecha requerida: la actividad podría no tener frente a tiempo.';
/* P9 (oct 2026): advertencias del SC para los compromisos ids: lo que el ingeniero rechazó con motivo (lhprop.adv) y lo enviado
   con motivo que sigue sin decidir. Misma lógica en el servidor (functions/lib.js › advOfProps). → {actId:{k,g,t,src}} */
function advOfProps(docs,ids){const S_=new Set(ids);const o={};for(const d of docs||[]){
    for(const[id,a]of Object.entries(d.adv||{}))if(S_.has(id)&&a&&a.k)o[id]={k:a.k,g:a.g||'',t:a.t||'',src:'rej'};
    for(const[id,it0]of Object.entries(d.items||{})){const it=it0&&(it0.sent?it0:it0.sentV?{...it0.sentV,sent:true}:null);if(it&&it.why&&it.why.k&&S_.has(id))o[id]={k:it.why.k,g:it.why.g||'',t:it.why.t||'',src:'pend'}}}
  return o}
/* ================= PLAN SEMANAL ================= */
function liveItems(n,pid){const days=new Set(weekDays(n));const o={};
  for(const{p,secs}of tree()){if(pid&&p.id!==pid)continue;for(const{s,ambs}of secs)for(const{a,acts}of ambs)for(const x of acts){const d=(x.days||[]).filter(z=>days.has(z)&&!libDay(x,z)).sort(); /* lo ya terminado no es compromiso */if(d.length){const it={sc:x.sc,...scnAt(x.sc),sector:s.code,code:a.code,amb:a.name,act:x.name,days:d,ord:s.order*1e6+a.order*1e3+x.order};if(hasM(x)){const qd={};let q=0;d.forEach(z=>{const v=(x.qty||{})[z];if(v!=null){qd[z]=v;q+=+v}});if(q>0){it.q=r2(q);it.qd=qd;it.und=x.und||''}}o[x.id]=it}}}
  return o}
/* C-29 (tanda 1, DAT-02): la foto congelada guarda el nombre del SC de ese momento (scn); lo pasado se muestra con ese nombre aunque
   después se renombre o se divida la partida. Agrupar y filtrar sigue siendo por id (sc). Semanas viejas sin scn: el nombre actual. */
const scnAt=sc=>{const c=sc&&S.con.get(sc);return c&&c.name?{scn:c.name}:{}};
const scnOf=it=>(it&&it.scn)||conOf(it&&it.sc).name;
/* C-01 (tanda 1, LPS-4/5/6/14, DAT-07): UNA sola fórmula de «PPC promedio» para Indicadores, Presentar, Tablero y Excel: promedio
   simple de las semanas evaluadas por completo (pts de ppcHistAll/ppcHistPts: las cargadas a mano mandan; part = a medio evaluar
   no entra). k = solo las k últimas (el Tablero: 4). → {avg, L} */
/** pisos del PPC histórico (histPisoSet, con los archivados) en orden: los activos y después los archivados */
const histPisos=()=>{const vs=histPisoSet();return[...pisos(),...[...ARCH.pis.values()].sort((a,b)=>(a.order||0)-(b.order||0))].filter(p=>vs.has(p.id))};
function ppcAvg(pts,k){const f=pts.filter(p=>!p.part&&p.a!=null);const L=k?f.slice(-k):f;return{avg:L.length?L.reduce((t,p)=>t+p.a,0)/L.length:null,L}}
/* PPC semanal oficial de la semana n en los pisos visibles (lo mismo que Indicadores › Semanal y el Tablero) */
function ppcWeekAgg(n,vset){const o={n:0,ok:0,ev:0,nimp:0};for(const w of S.wk.values()){if(w.n!==n||!w.frozenAt||!w.pisoId||!vset.has(w.pisoId))continue;const st=ppcOf(w);if(!st)continue;o.n+=st.n;o.ok+=st.ok;o.ev+=st.ev;o.nimp+=st.nimp}return o.ev>0?{...o,ppc:o.ok/o.n,ppcSc:ppcScOf(o.ok,o.n,o.nimp)}:null}
/* no cumplido que no es imputable al SC de la actividad (causa no imputable, o respondió otra partida) */
const resNimp=r=>!!r&&r.ok===false&&!(r.imp!=null?!!r.imp:cncImp(r.cnc));
/* PPC del SC = cumplidos / (compromisos − no imputables al SC): lo que no dependía de él no le baja el indicador */
const ppcScOf=(ok,n,nimp,ext)=>n-nimp+(ext||0)>0?ok/(n-nimp+(ext||0)):null;
function ppcOf(w){if(!w||!w.frozenAt)return null;const ids=Object.keys(w.items||{});if(!ids.length)return null;const r=w.res||{};const ok=ids.filter(i=>r[i]&&r[i].ok===true).length;const ev=ids.filter(i=>r[i]&&(r[i].ok===true||r[i].ok===false)).length;
  /* en el total del piso, un «frente no entregado» que el ingeniero hizo contar al SC predecesor sí es imputable (a otra partida) */
  const nimp=ids.filter(i=>resNimp(r[i])&&!(r[i].rsc&&r[i].pc)).length;return{ppc:ok/ids.length,ok,ev,n:ids.length,nimp,ppcSc:ppcScOf(ok,ids.length,nimp)}}
/** por subcontratista en un conjunto de semanas congeladas: n, ok, no, nimp (no imputables a él) y ext (fallas de otras partidas que le cuentan) */
/* «Sin asignar» (scTBD) queda fuera: no se le mide cumplimiento a un subcontratista que todavía no existe (oct 2026) */
function wkScStats(docs){const m={};const g=sc=>m[sc]=m[sc]||{n:0,ok:0,no:0,nimp:0,ext:0,ev:0};
  for(const w of docs){if(!w||!w.frozenAt)continue;for(const[id,it]of Object.entries(w.items||{})){if(!scReal(it.sc))continue;const o=g(it.sc);o.n++;
      /* C-29: nombre del SC guardado al congelar (el de la semana más reciente del conjunto) */
      if(it.scn&&(o.nmN==null||w.n>=o.nmN)){o.nm=it.scn;o.nmN=w.n}const r=(w.res||{})[id];if(r&&r.ok===true){o.ok++;o.ev++}else if(r&&r.ok===false){o.no++;o.ev++;if(resNimp(r))o.nimp++;if(r.rsc&&r.pc&&r.rsc!==it.sc)g(r.rsc).ext++}}}
  for(const o of Object.values(m)){o.ppc=o.n?o.ok/o.n:null;o.ppcSc=ppcScOf(o.ok,o.n,o.nimp,o.ext)}return m}
/* Plan semanal: vista por subcontratista o por ambiente (U.planV) y buscador (PLQ, solo en esta sesión). Las dos son solo
   presentación sobre los mismos compromisos: no escriben en la semana congelada ni cambian el PPC. */
let PLQ='';
/* filtros del Plan semanal (oct 2026, pedido del dueño; solo en esta sesión, como el buscador): PSF.sc = subcontratista,
   PSF.st = '' todos | 'pend' por evaluar (sin Sí/No) | 'cnc' no cumplidos sin causa. Solo filtran lo que se ve. */
const PSF={sc:'',st:''};
const psStOk=e=>!PSF.st||(PSF.st==='pend'?e.pend:PSF.st==='cnc'?e.nocnc:true);
const psOn=()=>!!(psAlts().length||PSF.sc||PSF.st);
const plNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
function planQText(it,r){return plNorm([it.act,it.code,it.amb,it.sector,scnOf(it),r.cnc?cncLabel(r.cnc):'',r.note,r.mit].join(' '))}
/** nombre del sector en el lookahead vivo (solo para mostrar; la foto congelada guarda el código) */
function secNameOf(id,pid,code){const x=S.act.get(id);const a=x&&S.amb.get(x.ambId);const s=a&&S.sec.get(a.sectorId);if(s&&s.name)return s.name+' · ';
  for(const o of S.sec.values())if(o.code===code&&pisoOfSecObj(o)===pid&&o.name)return o.name+' · ';return''}
/* Plan semanal grande (auditoría EJE-01): con muchos compromisos solo se dibujan las filas cerca de la pantalla, como el
   Lookahead. Cada piso guarda sus filas como datos (PSV.secs[].E: encabezados de grupo y compromisos, cuyo HTML se arma
   recién al pintarlas) y la tabla se parte en bloques <tbody data-plb> de PSV_B filas; fuera de la pantalla, un bloque es
   un <tbody class="plvb"> vacío con el alto medido (PSVH, por fila) o estimado (PSVA). El buscador filtra los datos (no
   oculta filas del DOM). Por debajo de PSV_MIN compromisos se pinta todo como antes. Solo cambia el dibujo: marcar Sí/No,
   causas y ejecutado siguen por main.onclick/onchange → setRes, y nada escribe en items ni frozenAt. */
const PSV_MIN=250,PSV_B=20,PSVH=new Map(),PSVA={d:[64,34],m:[330,40]};let PSV=null,PSVPR=0;
const psMode=()=>matchMedia('(max-width:760px)').matches?'m':'d';
const psAlts=()=>plNorm(PLQ).split(/[,;]/).map(t=>t.trim()).filter(Boolean).map(t=>t.split(' '));
/** lo que queda con el buscador: compromisos que coinciden y los encabezados de sus grupos */
function psVisList(E,alts){if(!alts.length&&!PSF.sc&&!PSF.st)return E;const gv=new Set(),ok=new Set();
  for(const e of E)if(e.id&&(!PSF.sc||e.sc===PSF.sc)&&psStOk(e)&&(!alts.length||alts.some(ws=>ws.every(w=>e.q.includes(w))))){ok.add(e);e.gs.forEach(g=>gv.add(g))}
  return E.filter(e=>e.id?ok.has(e):gv.has(e.g))}
const psKey=(pre,e)=>pre+(e.id||'g:'+e.g);
function psTb(s,bi,paint){const es=s.vis.slice(bi*PSV_B,(bi+1)*PSV_B);
  if(paint)return`<tbody data-plb="${bi}">${es.map(e=>e.h!=null?e.h:(e.h=e.f())).join('')}</tbody>`;
  const m=psMode(),A=PSVA[m],pre=m+'|'+(U.planV||'sc')+'|'+s.pid+'|';let h=0;for(const e of es){const v=PSVH.get(psKey(pre,e));h+=v!=null?v:A[e.id?0:1]}
  return`<tbody data-plb="${bi}" class="plvb"><tr class="plvsp" aria-hidden="true"><td colspan="10" style="height:${Math.round(h)}px"></td></tr></tbody>`}
function psTbodies(s,all){let h='';for(let i=0,nb=Math.ceil(s.vis.length/PSV_B);i<nb;i++)h+=psTb(s,i,all);return h||'<tbody></tbody>'}
/** guarda el alto de cada fila pintada (para que el bloque vacío mida lo mismo al salir de la pantalla) */
function psMeasure(s,tbs){const m=psMode(),pre=m+'|'+(U.planV||'sc')+'|'+s.pid+'|';let sum=0,k=0;
  for(const tb of tbs)for(const tr of tb.rows){const h=tr.getBoundingClientRect().height;if(!h)continue;const id=tr.dataset.id,g=tr.dataset.gk;
    if(id){PSVH.set(pre+id,h);sum+=h;k++}else if(g!=null)PSVH.set(pre+'g:'+g,h)}
  if(k)PSVA[m][0]=PSVA[m][0]*.5+sum/k*.5;if(PSVH.size>40000)PSVH.clear()}
/** pinta los bloques cerca de la pantalla y vacía los que quedaron lejos (no el que tiene el foco); all = todos (imprimir) */
function planPaint(main,all){const V=PSV;if(!V||V.main!==main||!main.isConnected||main.dataset.view!=='plan')return;all=all||PSVPR===2;if(!(V.virt||all))return;
  const sc=main.querySelector('.scroll');if(!sc)return;
  for(let it=0;it<5;it++){const r=sc.getBoundingClientRect();const M=Math.max(300,r.height);const ae=document.activeElement;const todo=[];
    for(const s of V.secs){if(!s.tbl||!s.tbl.isConnected)continue;
      for(const tb of s.tbl.tBodies){if(tb.dataset.plb==null)continue;const b=tb.getBoundingClientRect();const ph=tb.classList.contains('plvb');
        if(all||(b.bottom>r.top-M&&b.top<r.bottom+M)){if(ph)todo.push([s,tb,1])}
        else if(!ph&&(b.bottom<r.top-3*M||b.top>r.bottom+3*M)&&!(ae&&tb.contains(ae)))todo.push([s,tb,0])}}
    if(!todo.length)break;
    /* primero se miden los que salen (una sola maquetación), luego se cambian todos y se miden los nuevos */
    for(const[s,tb,p]of todo)if(!p)psMeasure(s,[tb]);
    const nw=new Map();for(const[s,tb,p]of todo){tb.insertAdjacentHTML('afterend',psTb(s,+tb.dataset.plb,p));const x=tb.nextElementSibling;tb.remove();if(p)(nw.get(s)||nw.set(s,[]).get(s)).push(x)}
    for(const[s,l]of nw)psMeasure(s,l);if(all)break}}
/** pinta el bloque de una fila aunque esté lejos (para volver a la fila de antes al redibujar, como gridReveal del Lookahead) */
function psReveal(main,pid,id){const V=PSV;if(!V||V.main!==main||!V.virt)return;const s=V.secs.find(o=>o.pid===pid);if(!s||!s.tbl)return;
  const i=s.vis.findIndex(e=>e.id===id);if(i<0)return;const tb=[...s.tbl.tBodies].find(b=>b.dataset.plb===String(Math.floor(i/PSV_B)));
  if(!tb||!tb.classList.contains('plvb'))return;tb.insertAdjacentHTML('afterend',psTb(s,+tb.dataset.plb,1));const x=tb.nextElementSibling;tb.remove();psMeasure(s,[x])}
/** contadores del buscador y pisos sin coincidencias */
function psCounts(main){const on=psOn();let tot=0,vis=0;
  for(const sec of main.querySelectorAll('section[data-pid]')){const s=PSV&&PSV.main===main&&PSV.secs.find(o=>o.pid===sec.dataset.pid);
    if(!s){sec.classList.toggle('plq-off',on);continue}const k=s.vis.filter(e=>e.id).length;tot+=s.n;vis+=k;sec.classList.toggle('plq-off',on&&!k)}
  const n0=$('#plq0');if(n0)n0.hidden=!(on&&!vis);const nn=$('#plqn');if(nn)nn.textContent=on?`${vis} de ${tot} compromisos`:''}
/** buscador: filtra los datos y rehace solo los <tbody> (no redibuja la página); los botones Sí/No y las causas siguen funcionando en lo que queda */
function planFilter(main){const V=PSV;if(!V||V.main!==main)return;const alts=psAlts();
  for(const s of V.secs){s.vis=psVisList(s.E,alts);if(!s.tbl)continue;[...s.tbl.tBodies].forEach(b=>b.remove());s.tbl.insertAdjacentHTML('beforeend',psTbodies(s,!V.virt))}
  psCounts(main);if(V.virt)planPaint(main)}
function planAnchor(main){const sc=main.querySelector('.scroll');if(!sc||main.dataset.view!=='plan')return null;const top=sc.getBoundingClientRect().top;
  if(sc.scrollTop<=0)return{st:0};
  for(const tr of sc.querySelectorAll('section[data-pid] tr[data-id]')){const r=tr.getBoundingClientRect();if(!r.height||r.bottom<=top)continue;
    return{st:sc.scrollTop,pid:tr.closest('section').dataset.pid,id:tr.dataset.id,dy:r.top-top}}
  return{st:sc.scrollTop}}
function planRestore(main,a){main.__own=true;const sc=main.querySelector('.scroll');if(!sc||!a)return;
  if(a.id)psReveal(main,a.pid,a.id);
  const tr=a.id&&sc.querySelector(`section[data-pid="${CSS.escape(a.pid)}"] tr[data-id="${CSS.escape(a.id)}"]`);
  if(!tr||!tr.getClientRects().length){sc.scrollTop=a.st;return}
  tr.scrollIntoView({block:'start'});const fix=()=>{if(!tr.isConnected)return;const top=sc.getBoundingClientRect().top;sc.scrollTop+=tr.getBoundingClientRect().top-top-a.dy;planPaint(main)};fix();requestAnimationFrame(fix)}
function renderPlan(main){
  ensureDaily(addD(weekStart(U.week),-7));
  const n=U.week,wd=weekDays(n),cnc=P().cnc||[];const vp=visPisos();const byAmb=U.planV==='amb';
  let tN=0,tOk=0,tNo=0,fz=0;const parts=[],secs=[],ALLE=[];
  for(const p of vp){
    /* evalúa (Sí/No, causas, aplicar registros, descongelar) el responsable del piso o el administrador (oct 2026, pedido del dueño);
       piso sin responsable: cualquier editor. Congelar sigue abierto a los editores. */
    const ED=canWrite&&isPisoResp(p.id);const FZ=canWrite;
    const w=S.wk.get(wkId(n,p.id)),frozen=!!(w&&w.frozenAt);
    const items=frozen?w.items||{}:liveItems(n,p.id);const res=frozen?w.res||{}:{};
    const ids=Object.keys(items).sort((a,b)=>(items[a].ord||0)-(items[b].ord||0));
    /* sugerencias de campo: una sola vez por fila (antes se calculaban dos veces) */
    const SUG=new Map();for(const id of ids)SUG.set(id,fieldSug(id,items[id]));
    /* C-17: chapita R = entró con restricciones abiertas (congelada: lo guardado al congelar; borrador: lo de ahora) */
    const RIN=frozen?(w.restrIn||{}):restrInOf(ids);const ADV=frozen?(w.adv||{}):{};
    /* PPC del cliente (solo admin): compromisos donde el cliente esperaba distinto y hay que marcarlo a mano */
    const CEV=frozen&&typeof cliPlanEval==='function'?cliPlanEval(n,p.id):null;
    const cOut=CEV?[...CEV.values()].filter(i=>i.how==='man'&&!i.it):[];
    /* semana descongelada: la versión congelada quedó guardada (Recuperar) y, si nadie la vuelve a congelar, se congela sola (C-03) */
    const histH=!frozen?(()=>{const L=wkHist(wkId(n,p.id));if(!L.length)return'';const hv=L[L.length-1];const ev=Object.values((hv.v||{}).res||{}).filter(r=>r&&(r.ok===true||r.ok===false)).length;
       return`<div class="pad"><div class="callout">Esta semana se descongeló el ${new Date(hv.unAt).toLocaleString('es-PE',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}${hv.unN?' ('+esc(hv.unN)+')':''}: la versión congelada${ev?` con ${ev} compromiso${ev>1?'s':''} evaluado${ev>1?'s':''}`:''} quedó guardada.${L.length>1?` Hay ${L.length} versiones guardadas.`:''}${w&&w.unfrozenAt?` Si nadie la vuelve a congelar, se congela sola tal como estaba a las ${hhmm(refrzAt(w))}.`:''} ${ED?`<button class="ib" data-wkrest="${esc(hv.id)}">↺ Recuperar la versión congelada</button>`:''}</div></div>`})():'';
    if(!ids.length&&!frozen){parts.push(`<section class="card" data-pid="${p.id}"><div class="hd"><span class="p-code">${esc(p.code)}</span>${esc(p.name)}<span class="sub">Sin actividades programadas en la semana ${n}</span></div>${histH}</section>`);continue}
    const nOk=ids.filter(i=>res[i]&&res[i].ok===true).length,nNo=ids.filter(i=>res[i]&&res[i].ok===false).length;
    if(frozen){fz++;tN+=ids.length;tOk+=nOk;tNo+=nNo}
    const st=frozen?ppcOf(w):null;
    const extra=frozen?Object.entries(liveItems(n,p.id)).filter(([id])=>!(id in items)):[];
    const bySc={};ids.forEach(id=>(bySc[items[id].sc]=bySc[items[id].sc]||[]).push(id));
    let h=`<section class="card plsecv" data-pid="${p.id}"><div class="hd"><span class="p-code">${esc(p.code)}</span>${esc(p.name)}<span class="sub">${ids.length} compromisos</span><span style="flex:1"></span>
     ${frozen?`<span class="pill ok"${w.refrz?' title="Lo descongelaron y nadie lo volvió a congelar: a las 2 horas el servidor lo volvió a congelar tal como estaba"':w.auto?' title="Nadie lo congeló a mano antes del corte: lo congeló el servidor"':w.fromVer?` title="Compromisos tomados de la versión «${esc(w.fromVer.label||'')}» del lookahead"`:''}>${w.refrz?'Congelado otra vez solo':w.auto?'Congelado automáticamente':w.fromVer?'Congelado desde versión':'Congelado'} ${new Date(w.frozenAt).toLocaleString('es-PE',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</span>`:`<span class="pill warn" title="Si nadie lo congela antes, se congela solo el ${frzCutTxt(n)}">Borrador en vivo · se congela solo el ${frzCutTxt(n)}</span>`}
     ${canWrite&&!ED?`<span class="pill neu" title="El plan semanal de este piso lo evalúa su responsable o el administrador">Evalúa ${esc(respOf(p.id).map(r=>r.name).join(', ')||'el responsable')}</span>`:''}
     ${frozen&&(w.propOut||[]).length?`<button class="pill neu" data-propout title="Propuestas de subcontratistas enviadas y sin decidir al congelar: no entraron al compromiso de esta semana. Toca para ver cuáles y qué pasó con ellas">${w.propOut.length} propuesta${w.propOut.length>1?'s':''} fuera al congelar ›</button>`:''}
     ${ED&&frozen?(()=>{const k=ids.filter(id=>{const r=res[id]||{};const sg=SUG.get(id);return sg&&sg.ok!=null&&r.ok==null}).length;return k?`<button class="ib" data-applyfield="1" title="Llena Sí/No, causa y ejecutado de los compromisos aún sin evaluar, según los registros de campo">Aplicar registros de campo (${k})</button>`:''})():''}
     ${(frozen?ED:FZ)?(frozen?`<button class="ib" data-unfreeze="1">Descongelar</button>`:`${isAdmin?`<button class="ib" data-freezever="1" title="Congelar con los compromisos de una versión guardada del lookahead (p. ej. el autoguardado del domingo)">Desde versión…</button>`:''}<button class="ib pri" data-freeze="1">Congelar ${esc(p.code)}</button>`):''}</div>
     ${histH}
     ${cOut.length?`<div class="pad"><div class="callout">Cliente: ${cOut.length} compromiso${cOut.length>1?'s':''} de la versión emitida no ${cOut.length>1?'están':'está'} en este plan semanal (${cOut.filter(i=>i.st==='pend').length} sin marcar). <button class="ib" data-gocli="1">Evaluar en Indicadores › Cliente</button></div></div>`:''}
     <div class="pad"><div class="tiles">
      <div class="tile"><span class="k">Cumplidos</span><span class="v" style="color:var(--ok)">${frozen?nOk:'—'}</span></div>
      <div class="tile"><span class="k">No cumplidos</span><span class="v" style="color:var(--bad)">${frozen?nNo:'—'}</span></div>
      <div class="tile"><span class="k">Por evaluar</span><span class="v">${frozen?ids.length-nOk-nNo:ids.length}</span></div>
      <div class="tile hl"><span class="k">PPC ${esc(p.code)}</span><span class="v">${st?pct(st.ppc):'—'}${st&&st.ev<st.n?' <small>parcial</small>':''}</span></div><div class="tile" title="Sin contar los no cumplidos que no dependían del subcontratista (causa no imputable u otra partida que no entregó el frente)"><span class="k">PPC del SC</span><span class="v">${st&&st.ppcSc!=null?pct(st.ppcSc):'—'}${st&&st.nimp?` <small>${st.nimp} no imput.</small>`:''}</span></div></div></div>
     <div class="tscroll"><table class="t rt ppcs"><thead><tr><th title="N.º de la actividad dentro de su ambiente (el mismo del lookahead)">Ítem</th><th>${byAmb?'Subcontratista':'Descripción'}</th><th>Actividad</th><th>Días</th><th style="text-align:right">Metrado</th><th style="text-align:right">Ejecutado</th><th>Cumplido</th><th style="min-width:130px">Tipo de causa</th><th style="min-width:140px">Causa (detalle)</th><th style="min-width:140px">Mitigación</th></tr></thead>`;
    const rowH=id=>{const it=items[id];const r=res[id]||{};const ds=new Set(it.days);const c={...conOf(it.sc),name:scnOf(it)};
      return`<tr data-id="${id}"><td class="mono inum" data-l="Ítem">${actNum(id)||''}</td><td data-l="${byAmb?'Subcontratista':'Descripción'}">${byAmb?`<span class="chip" style="--c:${c.color};border:0;background:none;padding-left:0"><i></i>${esc(c.name)}</span>`:`<span class="mono">${esc(it.code)}</span><div class="note" style="font-size:12px">${esc(it.amb)}</div>`}</td><td class="lead"><b style="font-weight:500">${esc(it.act)}</b>${rinBadge(RIN[id])}${advBadge(ADV[id])}${frozen&&!S.act.has(id)?' <span class="pill neu">eliminada del lookahead</span>':''}</td>
        <td data-l="Días"><span class="mini" style="--c:${c.color}">${wd.map((d,i)=>`<i class="${ds.has(d)?'on':''}" title="${fmtD(d)}${it.qd&&it.qd[d]!=null?': '+fq(it.qd[d])+' '+esc(it.und||''):''}">${DL[i]}</i>`).join('')}</span></td>
        <td class="mono" style="text-align:right;white-space:nowrap" data-l="Metrado sem.">${it.q?fq(it.q)+' '+esc(it.und||''):'—'}</td>
        <td style="text-align:right;white-space:nowrap" data-l="Ejecutado">${it.q?`<input class="ci qexec" data-exec data-fk="ex:${p.id}:${id}" inputmode="decimal" value="${r.exec??''}" placeholder="${frozen?'0':''}"${frozen&&ED?'':' disabled'} aria-label="Metrado ejecutado">${r.exec!=null&&it.q?`<div class="note" style="font-size:11px">${Math.round(r.exec/it.q*100)}%</div>`:''}`:''}</td>
        <td class="full" data-l="Cumplido"><span class="yn"><button class="y${r.ok===true?' on':''}" data-yn="1"${ED?'':' disabled'}>Sí</button><button class="n${r.ok===false?' on':''}" data-yn="0"${ED?'':' disabled'}>No</button></span>${(()=>{const sg=SUG.get(id);if(!sg)return'<div class="fsug">Campo: sin registros</div>';return`<div class="fsug ${sg.ok===true?'ok':sg.ok===false?'no':''}" title="Registros de campo: ${sg.okd} de ${sg.total} días cumplidos${sg.prop?` · ${sg.prop} reportado${sg.prop>1?'s':''} por el SC/capataz`:''}${sg.mv?` · ${sg.mv} reprogramado${sg.mv>1?'s':''} en el plan diario: ${esc(sg.mvm)}`:''}${sg.cnc?' · causa más frecuente: '+esc(sg.cnc):''}${sg.rsc?' · responde '+esc(conOf(sg.rsc).name):''}">Campo: ${sg.okd}/${sg.total} días ✓${sg.mv?` · ${sg.mv} reprog.`:''}${sg.rec?' · recuperada en la semana':''}${sg.ok!=null&&r.ok!==sg.ok?' · sugiere '+(sg.ok?'Sí':'No')+(sg.ok===false&&sg.cnc&&!r.cnc?' ('+esc(cncCode(sg.cnc)||sg.cnc)+')':''):''}</div>`})()}
${(()=>{const ci=CEV&&CEV.get(id);if(!ci||ci.how!=='man')return'';return`<div class="clev" title="El cliente esperaba ${esc(ci.days.map(fmtD).join(', '))} (solo lo ven los administradores)"><span class="k">Cliente</span>${cliYN(n,ci)}<div class="fsug ${ci.sug===true?'ok':ci.sug===false?'no':''}">Esperaba ${ci.days.length} día${ci.days.length>1?'s':''} · ${esc(cliSugTxt(ci))}</div></div>`})()}</td>
        <td class="full" data-l="Tipo de causa"><select class="ci" data-cnc data-fk="cnc:${p.id}:${id}"${frozen&&ED&&(r.ok===false||r.cnc)?'':' disabled'} aria-label="Causa"><option value="">${r.ok===false?'Elegir tipo…':'—'}</option>${cncOpts(cnc,r.cnc)}</select>${r.ok===false?respSel(p.id,id,it,r,frozen&&ED):''}</td>
        <td class="full" data-l="Causa (detalle)"><input class="ci" data-note data-fk="note:${p.id}:${id}" value="${esc(r.note||'')}" placeholder="${frozen&&r.ok===false?'Qué pasó':''}"${frozen&&ED?'':' disabled'} aria-label="Causa (detalle)"></td>
        <td class="full" data-l="Mitigación"><input class="ci" data-mit data-fk="mit:${p.id}:${id}" value="${esc(r.mit||'')}" placeholder="${frozen&&r.ok===false?'Qué se hará para que no se repita':''}"${frozen&&ED&&(r.ok===false||r.mit)?'':' disabled'} aria-label="Mitigación"></td></tr>`};
    const scSt=frozen?wkScStats([w]):{};
    /* filas como datos (EJE-01): g = encabezado de grupo; id = compromiso, con su texto de búsqueda (q), sus grupos (gs) y su HTML perezoso (f) */
    const E=[];const row=(id,gs)=>{const r=res[id]||{};const e={id,q:planQText(items[id],r),gs,f:()=>rowH(id),sc:items[id].sc,scn:scnOf(items[id]),pend:r.ok!==true&&r.ok!==false,nocnc:frozen&&r.ok===false&&!r.cnc};E.push(e);ALLE.push(e)};
    if(byAmb){/* por ambiente, como en el lookahead: sector → ambiente → actividades (orden del lookahead al congelar) */
      let cs=null,ca=null;
      for(const id of ids){const it=items[id];const sk=it.sector||'—',ak=sk+'|'+(it.code||'')+'|'+(it.amb||'');
        if(sk!==cs){cs=sk;ca=null;const L=ids.filter(i=>(items[i].sector||'—')===sk);const ok=L.filter(i=>res[i]&&res[i].ok===true).length;
          E.push({g:sk,h:`<tr class="grp plsec" data-gk="${esc(sk)}"><td colspan="10"><span class="mono" style="font-weight:700">${esc(sk)}</span> <span class="note">${esc(secNameOf(id,p.id,sk))}${L.length} compromiso${L.length>1?'s':''}${frozen?` · PPC ${pct(ok/L.length)}`:''}</span></td></tr>`})}
        if(ak!==ca){ca=ak;const L=ids.filter(i=>{const o=items[i];return(o.sector||'—')+'|'+(o.code||'')+'|'+(o.amb||'')===ak});const ok=L.filter(i=>res[i]&&res[i].ok===true).length;
          E.push({g:ak,h:`<tr class="grp plamb" data-gk="${esc(ak)}"><td colspan="10"><span class="mono">${esc(it.code||'')}</span> ${esc(it.amb||'')} <span class="note">${L.length} compromiso${L.length>1?'s':''}${frozen?` · ${ok}/${L.length} cumplido${ok===1?'':'s'}`:''}</span></td></tr>`})}
        row(id,[sk,ak])}}
    else for(const sc of Object.keys(bySc).sort((a,b)=>scnOf(items[bySc[a][0]]).localeCompare(scnOf(items[bySc[b][0]])))){const c={...conOf(sc),name:scnOf(items[bySc[sc][0]])};const l=bySc[sc];const ok=l.filter(i=>res[i]&&res[i].ok===true).length;const so=scSt[sc];
      E.push({g:sc,h:`<tr class="grp" data-gk="${esc(sc)}"><td colspan="10"><span class="chip" style="--c:${c.color};border:0;background:none;padding-left:0;font-size:13px"><i></i>${esc(c.name)}</span> <span class="note">${l.length} compromiso${l.length>1?'s':''}${frozen?` · PPC ${pct(ok/l.length)}${so&&(so.nimp||so.ext)?` · del SC ${pct(so.ppcSc)}`:''}${so&&so.ext?` · ${so.ext} de otras partidas le cuenta${so.ext>1?'n':''}`:''}`:''}</span></td></tr>`});
      for(const id of l)row(id,[sc])}
    let t=`</table></div>`;
    /* oct 2026: «después de congelar» se decide con la foto del lookahead guardada al congelar (wsnap), no solo con lo que falta en los
       compromisos: una actividad que ya tenía esos mismos días al congelar no se programó después; no entró porque al congelar se tomó
       como terminada (el servidor mira los registros de campo más antiguos que la página). Así no aparecen como «llegadas después». */
    const snapX=extra.length?wsnapOf(w):null;const xIn=([id,it])=>!!snapX&&Array.isArray(snapX[id])&&it.days.every(d=>snapX[id].includes(d));
    const xLate=extra.filter(e=>!xIn(e)),xDone=extra.filter(xIn);const xTb=L=>`<table class="t"><tbody>${L.map(([id,it])=>`<tr><td class="mono" style="white-space:nowrap">${esc(it.code)}</td><td>${esc(it.amb)}</td><td>${esc(it.act)}</td><td>${esc(conOf(it.sc).name)}</td></tr>`).join('')}</tbody></table>`;
    if(xLate.length)t+=`<div class="pad"><div class="note" style="margin-bottom:6px"><b>Programadas después de congelar</b> · no cuentan para el PPC</div>${xTb(xLate)}</div>`;
    if(xDone.length)t+=`<div class="pad"><details><summary class="note"><b>No entraron al congelar</b> · ${xDone.length} ya estaba${xDone.length>1?'n':''} programada${xDone.length>1?'s':''}, pero al congelar figuraba${xDone.length>1?'n':''} como terminada${xDone.length>1?'s':''} según los registros de campo · no cuentan para el PPC</summary>${xTb(xDone)}</details></div>`;
    const sv={pid:p.id,pre:h,post:t+'</section>',E,n:ids.length,vis:E,tbl:null};secs.push(sv);parts.push(sv);
  }
  /* EJE-01: con muchos compromisos, solo los bloques cerca de la pantalla (los pisos ya no necesitan content-visibility) */
  const alts=psAlts();const virt=secs.reduce((a,o)=>a+o.n,0)>PSV_MIN;secs.forEach(o=>{o.vis=psVisList(o.E,alts)});
  const body=parts.map(o=>typeof o==='string'?o:(virt?o.pre.replace('card plsecv','card').replace('class="t rt ppcs"','class="t rt ppcs psv"'):o.pre)+psTbodies(o,!virt)+o.post).join('');
  /* LPS-14/DAT-07 (C-01): el PPC global de la semana es el mismo de Indicadores, Presentar y el Tablero (ppcWeekAgg, con los pisos archivados) */
  {const vs=histPisoSet();tN=0;tOk=0;for(const w of S.wk.values()){if(w.n!==n||!w.frozenAt||!w.pisoId||!vs.has(w.pisoId))continue;const st=ppcOf(w);if(st){tN+=st.n;tOk+=st.ok}}}
  const gp=tN?tOk/tN:null;
  /* el buscador no se pierde cuando llegan cambios de otros usuarios y se redibuja */
  const ae=document.activeElement;const qf=ae&&ae.id==='plq'?[ae.selectionStart,ae.selectionEnd]:null;
  /* posición: los pisos usan content-visibility (alto estimado), así que al redibujar no basta con reponer scrollTop
     (la página «saltaba al final»): se recuerda la primera fila a la vista y se vuelve a ponerla en el mismo lugar */
  const anc=planAnchor(main);
  main.innerHTML=`<div class="scroll"><div class="wrap">
   ${pageHead('Plan semanal',`Semana ${n} · ${fmtD(wd[0])} – ${fmtD(wd[5])} · ${pisoLabel()}`,(()=>{const k=canWrite?freezeAllTargets(n).length:0;return k&&pisos().length>1?`<button class="ib pri" id="bfzall" title="Congela la semana ${n} en todos los pisos que aún no están congelados (no solo el piso elegido arriba)">Congelar todos los pisos (${k})</button>`:''})()+`<button class="ib" id="bppcx" title="Formato de la empresa: actividades, programación, cumplimiento y análisis de incumplimiento">Exportar Excel</button>`)}<div class="card">
   <div class="pad">${vp.length>1?`<div class="tiles" style="margin-bottom:12px"><div class="tile"><span class="k">Pisos congelados</span><span class="v">${fz}<small> de ${vp.length}</small></span></div><div class="tile"><span class="k">Compromisos congelados</span><span class="v">${tN}</span></div><div class="tile"><span class="k">Cumplidos</span><span class="v" style="color:var(--ok)">${tOk}</span></div><div class="tile hl"><span class="k">PPC global sem ${n}</span><span class="v">${pct(gp)}</span></div></div>`:''}
   ${(()=>{const vs=histPisoSet();const P_=[...new Set([...S.wk.values()].filter(w=>w.frozenAt&&w.pisoId&&vs.has(w.pisoId)).map(w=>w.n))].map(k=>{const o=ppcWeekAgg(k,vs);return o?{...o,wk:+k}:null}).filter(Boolean).sort((a,b)=>a.wk-b.wk);
     return P_.length>1?`<details class="ppch"${U.ppcHist===false?'':' open'}><summary>PPC semanal histórico · ${P_.length} semanas</summary><div class="chart tscroll">${linesLegend()+svgLines(ppcHistPts(P_),{h:200})}</div></details>`:''})()}
   ${helpBox('¿Cómo funciona congelar y evaluar?',`<p>Cada piso congela y evalúa su plan por separado, así los equipos trabajan en paralelo. Al <b>congelar</b> un piso, sus actividades de la semana ${n} quedan fijadas como compromisos y se guarda una foto del lookahead para ver los cambios. Si marcas directamente Sí o No, ese piso se congela en ese momento.</p>`)}</div></div>
   <div class="pltb"><span class="seg" id="plv" role="group" aria-label="Ver el plan"><button data-v="sc" class="${byAmb?'':'on'}">Por subcontratista</button><button data-v="amb" class="${byAmb?'on':''}">Por ambiente</button></span><input type="search" id="plq" value="${esc(PLQ)}" placeholder="Buscar actividad, ambiente, sector, SC o causa (varios: separa con coma)" aria-label="Buscar en el plan semanal">${(()=>{const scN={};ALLE.forEach(e=>{if(e.sc&&!scN[e.sc])scN[e.sc]=e.scn});const scs=Object.keys(scN).sort((a,b)=>scN[a].localeCompare(scN[b]));
     const ALs=PSF.sc?ALLE.filter(e=>e.sc===PSF.sc):ALLE;const nP=ALs.filter(e=>e.pend).length,nC=ALs.filter(e=>e.nocnc).length;
     return`<select class="tin" id="plsc" aria-label="Filtrar por subcontratista"><option value="">Todos los subcontratistas</option>${scs.map(k=>`<option value="${esc(k)}"${PSF.sc===k?' selected':''}>${esc(scN[k])}</option>`).join('')}</select>
     <span class="seg" id="plst" role="group" aria-label="Filtrar por estado"><button data-st="" class="${PSF.st?'':'on'}">Todos</button><button data-st="pend" class="${PSF.st==='pend'?'on':''}" title="Sin marcar Sí o No">Por evaluar <b>${nP}</b></button><button data-st="cnc" class="${PSF.st==='cnc'?'on':''}" title="Marcados No y sin tipo de causa">Sin causa <b>${nC}</b></button></span>`})()}<span class="note" id="plqn"></span></div>
   ${body||'<div class="empty">No hay pisos creados.</div>'}<div class="empty" id="plq0" hidden>Ningún compromiso coincide con la búsqueda o los filtros.</div></div></div>`;
  PSV={main,virt,secs};for(const o of secs)o.tbl=main.querySelector(`section[data-pid="${CSS.escape(o.pid)}"] table.ppcs`);
  psCounts(main);if(qf){const q=$('#plq');if(q){q.focus({preventScroll:true});try{q.setSelectionRange(qf[0],qf[1])}catch(_){}}}
  const sc=main.querySelector('.scroll');
  if(virt){if(anc&&anc.st&&sc)sc.scrollTop=anc.st;planPaint(main);
    let raf=0;if(sc)sc.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;planPaint(main)})},{passive:true})}
  /* imprimir (Ctrl+P) saca todas las filas y no las vacía hasta terminar (PSVPR 2 = imprimiendo) */
  if(!PSVPR){PSVPR=1;window.addEventListener('beforeprint',()=>{PSVPR=2;if(U.tab==='plan')planPaint($('#main'),true)});window.addEventListener('afterprint',()=>{PSVPR=1;if(U.tab==='plan')planPaint($('#main'))})}
  planRestore(main,anc);
  $('#plq').oninput=e=>{PLQ=e.target.value;planFilter(main)};
  $('#plsc').onchange=e=>{PSF.sc=e.target.value;render()};
  $('#plst').onclick=e=>{const b=e.target.closest('[data-st]');if(!b||b.classList.contains('on'))return;PSF.st=b.dataset.st;render()};
  $('#plv').onclick=e=>{const b=e.target.closest('[data-v]');if(!b||b.classList.contains('on'))return;U.planV=b.dataset.v;saveUI();render()};
  main.onfocusin=e=>{if(e.target.classList.contains('ci'))e.target.dataset.o=e.target.value};
  main.onclick=e=>{if(e.target.closest('#bppcx')){ppcSemXlsx(n);return}if(e.target.closest('#bfzall')){freezeAll(n);return}const sec=e.target.closest('section[data-pid]');if(!sec)return;const pid=sec.dataset.pid;
    if(e.target.closest('[data-applyfield],[data-unfreeze],[data-wkrest],[data-yn]')&&!(canWrite&&isPisoResp(pid))){toast('Solo el responsable del piso (o el administrador) evalúa su plan semanal.');return}
    if(e.target.closest('[data-applyfield]')){const wk=S.wk.get(wkId(n,pid));if(!wk)return;const upd={};for(const[id,it]of Object.entries(wk.items||{})){const r=(wk.res||{})[id]||{};const sg=fieldSug(id,it);if(!sg||sg.ok==null||r.ok!=null)continue;
        /* también la imputabilidad decidida en Campo (la de la causa principal); null = la que trae la causa por defecto */
        const cnc=sg.ok?'':(sg.cnc||r.cnc||'');upd[id]={...r,ok:sg.ok,cnc,imp:sg.ok||sg.imp==null||sg.imp===cncImp(cnc)?null:sg.imp,rsc:sg.ok?'':(sg.rsc||''),pc:!sg.ok&&!!sg.pc,note:r.note||(sg.ok&&sg.exc?'Excepción en campo: '+sg.exc:sg.ok===false&&sg.mvm?'Reprogramada en el plan diario: '+sg.mvm:''),exec:it.q?sg.exec:(r.exec??null)}}
      const k=Object.keys(upd).length;if(!k)return;resPatch(n,pid,upd);toast(`${k} compromisos evaluados con los registros de campo. Revisa y corrige si hace falta.`);return}
    if(e.target.closest('[data-propout]')){propOutShow(n,pid);return}
    {const fv=e.target.closest('[data-freezever]');if(fv){verFreezePick(fv,n,pid);return}}
    if(e.target.closest('[data-freeze]')){freezeWeek(n,pid);return}
    /* auditoría UI-04: se confirma con uiAsk como el resto de la app (antes «toca otra vez en 5 s» y dos redibujos completos) */
    if(e.target.closest('[data-unfreeze]')){const pc=S.pis.get(pid)?.code||'';uiAsk({title:`¿Descongelar la semana ${n}${pc?' de '+pc:''}?`,text:'Los compromisos vuelven a ser el borrador en vivo y la semana deja de contar en el PPC hasta que la congeles otra vez. La evaluación hecha no se pierde: queda en el historial y puedes recuperarla con «Recuperar la versión congelada». Si nadie la vuelve a congelar, a las 2 horas se congela sola tal como estaba.',tone:'warn',ok:'Descongelar',cancel:'Cancelar'}).then(ok=>{if(ok)unfreezeWeek(n,pid)});return}
    {const rb=e.target.closest('[data-wkrest]');if(rb){restoreWeek(n,pid,rb.dataset.wkrest);return}}
    const b=e.target.closest('[data-yn]');if(!b||b.disabled)return;const id=b.closest('tr').dataset.id;const ok=b.dataset.yn==='1';const wk=S.wk.get(wkId(n,pid));
    if(!wk||!wk.frozenAt){freezeWeek(n,pid,{[id]:{ok,cnc:'',note:''}});return}
    const cur=(wk.res||{})[id]||{};const nv=cur.ok===ok?null:ok;const av=(wk.adv||{})[id];
    /* P9: si el SC advirtió con motivo, al marcar «No» se sugiere la imputabilidad (causa de obra = no imputable; propia = imputable); el ingeniero la cambia con «Responde»/imputable */
    const imp=nv===false&&av&&av.k&&cur.imp==null&&!cur.rsc?{imp:av.g!=='o'}:{};
    setRes(n,pid,id,{...cur,ok:nv,cnc:nv===false?(cur.cnc||''):'',note:cur.note||(nv===false&&av&&av.k?'El SC advirtió: '+(av.t||av.k):''),...imp});if(imp.imp!=null)toast(`El SC había advertido «${av.t||av.k}» (${av.g==='o'?'causa de obra':'causa propia'}): se marcó ${imp.imp?'imputable':'no imputable'} al SC. Puedes cambiarlo.`)};
  main.onchange=e=>{const t=e.target;const tr=t.closest('tr[data-id]');const sec=t.closest('section[data-pid]');if(!tr||!sec)return;const pid=sec.dataset.pid,id=tr.dataset.id;if(!(canWrite&&isPisoResp(pid)))return;const wk=S.wk.get(wkId(n,pid));if(!wk)return;const cur=(wk.res||{})[id]||{};
    if(t.hasAttribute('data-exec')){const it=(wk.items||{})[id]||{};const v=parseNum(t.value);if(Number.isNaN(v)||(v!=null&&v<0)){toast('El ejecutado debe ser un número positivo.');t.value=cur.exec??'';return}t.dataset.o=t.value;
      const nv={...cur,exec:v};if(v!=null&&it.q){nv.ok=v>=it.q-1e-9;if(nv.ok)nv.cnc='';else nv.cnc=cur.cnc||''}setRes(n,pid,id,nv);if(v!=null&&it.q)toast(nv.ok?'Cumplido: se ejecutó todo lo programado.':`No cumplido: ${fq(v)} de ${fq(it.q)} ${it.und||''}. Elige la causa.`);return}
    /* P9: con advertencia del SC (weeks.adv) la imputabilidad sugerida se mantiene al elegir la causa; se cambia con «Responde» */
    if(t.hasAttribute('data-cnc')){const av=(wk.adv||{})[id];setRes(n,pid,id,{...cur,cnc:t.value,...(cur.rsc?{}:av&&av.k?{imp:av.g!=='o'}:{imp:null})})}
    if(t.hasAttribute('data-resp')){const v=t.value;setRes(n,pid,id,{...cur,...(v==='d'?{imp:null,rsc:'',pc:false}:v==='y'?{imp:true,rsc:'',pc:false}:v==='n'?{imp:false,rsc:'',pc:false}:{imp:false,rsc:v.slice(2),pc:!!cur.pc})});return}
    if(t.hasAttribute('data-rpc')){setRes(n,pid,id,{...cur,pc:t.checked});return}if(t.hasAttribute('data-note')){t.dataset.o=t.value;setRes(n,pid,id,{...cur,note:t.value})}
    if(t.hasAttribute('data-mit')){t.dataset.o=t.value;setRes(n,pid,id,{...cur,mit:t.value.trim()})}};
}
/* marca ↷ que dejó el plan diario al reprogramar: la más reciente con fecha ≤ d (el tren la guarda en su primer día movido) */
function rplFor(x,d){let best=null,bk='';for(const[k,v]of Object.entries((x&&x.rpl)||{}))if(v&&k<=d&&k>bk){bk=k;best=v}return best}
/* sugerencia para evaluar un compromiso congelado con lo que se registró en la semana: los registros de campo y, para los días
   que el plan diario reprogramó (ya no están en el lookahead y nadie los registró), la causa que se decidió en la reunión */
function fieldSug(id,it0){if(!(it0.days||[]).length)return null;const x0=S.act.get(id);const dn0=x0&&DONE.get(x0.id);let it=dn0?{...it0,days:it0.days.filter(d=>d<=dn0)}:it0;if(!it.days.length)return null;
  /* terminada antes de lo congelado (auditoría LOG-03): la meta por metrado también se recorta a los días hasta la terminada */
  if(dn0&&it0.q&&it0.qd&&it.days.length<it0.days.length)it={...it,q:r2(it.days.reduce((s,d)=>s+(+it0.qd[d]||0),0))};const wd=weekDays(weekOf(it.days[0]));const cd=new Set(it.days);const today=todayIso();
  /* C-06 (tanda 1, decidido con el dueño el 23/10; revierte la «opción B» del 09/10): el Cumplido/Parcial/No que marca el SC o el
     capataz cuenta al instante, como cualquier registro, sin esperar la confirmación del ingeniero. prop = cuántos días los reportó
     el SC/capataz (solo informativo, para auditar el autorreporte). Su check «Terminada» no cuenta como terminada aquí. */
  const rof=d=>recOf(d,id);
  const prop=wd.filter(d=>{const r=recOf(d,id);return r&&r._prop}).length;
  const rd=wd.map(d=>[d,rof(d)]).filter(([d,r])=>r&&(cd.has(d)||r.status));const reg=rd.map(([,r])=>r);
  const x=S.act.get(id);const xd=new Set((x&&x.days)||[]);
  const mvd=it.days.filter(d=>!xd.has(d)&&!rof(d)).map(d=>[d,rplFor(x,d)]).filter(([,v])=>v&&v.cnc);
  if(!reg.length&&!mvd.length)return null;
  const exec=r2(reg.reduce((s,r)=>s+(r.exec!=null?+r.exec||0:r.status==='ok'&&r.prog!=null?+r.prog:0),0));
  /* un «Cumplido» por excepción (motivo en exc) cuenta como lo programado de ese día para decidir el cumplimiento */
  const execOk=r2(reg.reduce((s,r)=>{const e=r.exec!=null?+r.exec||0:r.status==='ok'&&r.prog!=null?+r.prog:0;return s+(r.status==='ok'&&r.exc&&r.prog!=null?Math.max(e,+r.prog):e)},0));const exc=(reg.find(r=>r.status==='ok'&&r.exc)||{}).exc||'';const okd=reg.filter(r=>r.status==='ok').length;const rec=rd.some(([d,r])=>!cd.has(d)&&r.status==='ok');
  const mset=new Set(mvd.map(([d])=>d));const pendF=(x&&x.days||[]).some(d=>wd.includes(d)&&d>=today&&!rof(d));const over=wd[5]<today;
  const allC=it.days.every(d=>rof(d)||mset.has(d));let ok=null;
  if(it.q){if(execOk>=it.q-1e-9)ok=true;else if(over||(allC&&!pendF))ok=false}
  else{if(okd>=it.days.length)ok=true;else if(over||(allC&&!pendF))ok=false}
  /* causa principal: la más repetida entre los días registrados y los reprogramados */
  const src=[...reg.filter(r=>r.status!=='ok'&&r.cnc).map(r=>({cnc:r.cnc,imp:impOf(r),rsc:r.rsc||'',pc:!!r.pc})),...mvd.map(([,v])=>({cnc:v.cnc,imp:v.imp!==false,rsc:v.rsc||'',pc:!!v.pc}))];
  const cc={};src.forEach(o=>{cc[o.cnc]=(cc[o.cnc]||0)+1});const cnc=(Object.entries(cc).sort((a,b)=>b[1]-a[1])[0]||[''])[0];
  /* imputabilidad: la de la causa principal en los días que la registraron; empate = imputable al SC */
  let imp=null,rsc='',pc=false;{const L=src.filter(o=>o.cnc===cnc);if(L.length){const f=L.filter(o=>o.imp===false).length;imp=f>L.length-f?false:true;const o=L.find(o=>o.rsc&&o.rsc!==(x||it0).sc);if(o&&!imp){rsc=o.rsc;pc=o.pc}}}
  const mvm=mvd.length?(mvd[0][1].m||''):'';
  return{ok,cnc,imp,rsc,pc,exec,exc,n:reg.length,total:it.days.length,okd,rec,mv:mvd.length,mvm,prop}}
/** «Responde»: según la causa, el SC de la actividad, nadie del lado SC, u otra partida (frente no entregado; el ingeniero decide si le cuenta) */
function respSel(pid,id,it,r,ed){const v=r.rsc&&r.rsc!==it.sc?'p:'+r.rsc:r.imp==null?'d':r.imp?'y':'n';const di=cncImp(r.cnc);
  const others=[...S.con.values()].filter(c=>c.id!==it.sc).sort((a,b)=>a.name.localeCompare(b.name));
  return`<select class="ci rspsel" data-resp data-fk="rsp:${pid}:${id}"${ed?'':' disabled'} aria-label="Quién responde" title="Quién responde por este no cumplido"><option value="d"${v==='d'?' selected':''}>Según la causa: ${di?'imputable al SC':'no imputable'}</option><option value="y"${v==='y'?' selected':''}>Imputable al SC</option><option value="n"${v==='n'?' selected':''}>No imputable al SC</option>${others.map(c=>`<option value="p:${c.id}"${v==='p:'+c.id?' selected':''}>Responde ${esc(c.name)} (no entregó)</option>`).join('')}</select>${v.startsWith('p:')?`<label class="chk rspc"><input type="checkbox" data-rpc${r.pc?' checked':''}${ed?'':' disabled'}> le cuenta en su PPC</label>`:''}`}
/** n.º de la actividad dentro de su ambiente (el mismo que muestra el lookahead) */
/* índice por ambiente memorizado por versión de datos (DV): antes se recorrían y ordenaban las ~2000 actividades por cada fila */
let ACTN=null,ACTNV=-1;
function actNum(id){const x=S.act.get(id);if(!x)return 0;if(ACTNV!==DV||!ACTN){ACTN=new Map();ACTNV=DV}let m=ACTN.get(x.ambId);
  if(!m){m=new Map();siblings('acts','ambId',x.ambId).forEach((y,i)=>m.set(y.id,i+1));ACTN.set(x.ambId,m)}return m.get(id)||0}
/** opciones de causa: las configuradas y, si la guardada ya no está en la lista, también esa (para no perderla al editar) */
const cncOpts=(cnc,cur)=>(cur&&!cnc.includes(cur)?[...cnc,cur]:cnc).map(k=>`<option value="${esc(k)}" title="${esc(cncTip(k))}"${cur===k?' selected':''}>${esc(cncLabel(k))}</option>`).join('');
/* guarda solo los campos que cambian de cada evaluación (res.<actividad>.<campo>): si otra persona cambió otro campo
   (causa, mitigación…) desde una copia atrasada, no se pisa. Cumplido y causa van juntos cuando cambian juntos. */
function resPatch(n,pid,upd){const w=S.wk.get(wkId(n,pid));if(!w)return;const FP=firebase.firestore.FieldPath;const args=[];const nres={...(w.res||{})};
  for(const[id,val]of Object.entries(upd)){const cur=(w.res||{})[id]||{};const nv={...cur};for(const[f,v]of Object.entries(val||{})){if(canon(v)===canon(cur[f]))continue;args.push(new FP('res',id,f),v===undefined?null:v);nv[f]=v}nres[id]=nv}
  w.res=nres;requestRender();if(!args.length||!db||!canWrite)return;
  /* auditoría de código 08/10 (C1): se entrega al SDK al instante (no espera la confirmación de la anterior): sin señal queda
     en la cola del equipo y no solo en la memoria de la página */
  bgWrite(dbCall(()=>fcol('weeks').doc(wkId(n,pid)).update(...args)))}
function setRes(n,pid,id,val){resPatch(n,pid,{[id]:val})}
/* Corte semanal: la semana n se congela sola en el corte del congelado (Configuración › Proyecto; si no se configuró, el de las
   propuestas de SC: por defecto el sábado 13:00 de Lima antes del lunes). Lo hace el servidor (tarea congelarSemana) si nadie la congeló antes. */
function frzCutTxt(n){const t=frzCut(n);const d=ldt(t);return`${DOW_N[pd(d).getUTCDay()]} ${fmtD(d)}, ${hhmm(t)}`}
/* Foto del lookahead al congelar (snap = días de todas las actividades del piso; con ella el Lookahead marca «cambios contra lo
   congelado»). Va en wsnap/<semana>_<piso> {snap, n, pisoId, t}, no dentro de weeks: weeks lo descarga todo el mundo al entrar y la
   foto crecía con cada semana (auditoría de datos M1). Datos antiguos: weeks.snap (lo mueve el servidor, migración en congelarSemana).
   wsnapOf(w) → la foto, null si no hay, undefined mientras se lee (una lectura suelta por semana congelada; al llegar, redibuja). */
/* ---- C-17 (tanda 2, LPS-9): compromisos que entran con restricciones abiertas o liberación crítica de Calidad pendiente ----
   Al congelar la semana y al publicar el plan del día se avisa (uiAsk con la lista) y se guarda cuáles entraron así:
   weeks.restrIn / dplan.restrIn = {actId: [restrId | 'lib:'+libId]}. Misma lógica que restrInOf de functions/lib.js (congelado y
   cierre automáticos, sin aviso). Liberación crítica pendiente: crit y no lib/libm/anu; restringe a la actividad del mismo ambiente
   que se llama como «rest» o, sin «rest», a la primera de otra partida después de la liberada (libNextAct). */
const CLM={k:'',m:null};
function critLibMap(){const k=(typeof libVer!=='undefined'?libVer:0)+'|'+DV;if(CLM.k===k&&CLM.m)return CLM.m;const out=new Map();CLM.k=k;CLM.m=out;
  if(typeof LIB==='undefined')return out;const L=[...LIB.values()].filter(l=>l&&l.crit&&!['lib','libm','anu'].includes(l.st));if(!L.length)return out;
  const nm=v=>(typeof nrm==='function'?nrm(v):String(v||'').toLowerCase().trim());const byA=new Map();
  for(const l of L){const own=(l.actId&&S.act.get(l.actId))||{ambId:l.ambId,sc:l.sc};if(!own.ambId)continue;
    let A=byA.get(own.ambId);if(!A){A=[...S.act.values()].filter(y=>y.ambId===own.ambId).sort(byOrder);byA.set(own.ambId,A)}
    const rest=nm(l.rest);let T=[];if(rest)T=A.filter(y=>y.id!==l.actId&&nm(y.name)===rest);
    else{const i=own.id?A.findIndex(y=>y.id===own.id):-1;for(let j=i+1;j<A.length;j++)if(A[j].sc&&A[j].sc!==own.sc){T=[A[j]];break}}
    for(const y of T){const o=out.get(y.id);if(o)o.push(l.id);else out.set(y.id,[l.id])}}
  return out}
function restrInOf(ids){const o={};const C=critLibMap();
  for(const id of ids){const r=restrPend(id).filter(r=>!r.arch).map(r=>r.id);const l=(C.get(id)||[]).map(i=>'lib:'+i);if(r.length||l.length)o[id]=[...r,...l]}return o}
/* texto de cada entrada de restrIn (para avisos y la chapita R) */
function restrInTxt(k){if(String(k).startsWith('lib:')){const l=typeof LIB!=='undefined'&&LIB.get(k.slice(4));const x=l&&S.act.get(l.actId);return`Liberación crítica de Calidad pendiente${x?' ('+x.name+')':l&&l.nm?' ('+l.nm+')':''}`}
  const r=S.res.get(k)||ARCH.res.get(k);return r?`${r.type||'Restricción'}${r.desc?': '+r.desc:''}${r.status==='lib'?' (ya liberada)':''}`:'Restricción'}
/* lista para el aviso: «Actividad · ambiente — motivo» (como mucho 15 y «…y N más») */
function restrInList(rin,items){const E=Object.entries(rin);const L=E.slice(0,15).map(([id,ks])=>{const x=S.act.get(id);const it=items&&items[id];const nm=(it&&it.act)||(x&&x.name)||id;const am=(it&&it.code)||(x&&S.amb.get(x.ambId)&&S.amb.get(x.ambId).code)||'';
  return`${am?am+' · ':''}${nm} — ${ks.map(restrInTxt).join(' · ')}`});if(E.length>15)L.push(`…y ${E.length-15} más`);return L}
/* chapita R (Plan semanal): entró con restricciones abiertas o liberación crítica pendiente */
/* P9: el SC advirtió con motivo antes de congelar (propuesta rechazada o sin decidir) */
const advBadge=a=>a&&a.k?`<span class="advb ${a.g==='o'?'obra':'propia'}" title="${esc('El SC advirtió antes de congelar: '+(a.t||a.k)+' ('+(a.g==='o'?'causa de obra: si no se cumple, se sugiere no imputable al SC':'causa propia: la meta no cambió, se sugiere imputable')+')'+(a.src==='pend'?' · su propuesta seguía sin decidir':' · el ingeniero la rechazó'))}">⚑ ${esc(a.t||'')}</span>`:'';
const rinBadge=ks=>ks&&ks.length?`<span class="rinb" title="${esc('Entró con '+ks.length+' restricción'+(ks.length>1?'es':'')+' abierta'+(ks.length>1?'s':'')+': '+ks.map(restrInTxt).join(' · '))}">R${ks.length>1?ks.length:''}</span>`:'';
const WSN=new Map(),WSNP=new Set(),WSNE=new Map();
const wsnKey=w=>w.id+'|'+(w.frozenAt||'');
function wsnapOf(w){if(!w)return null;if(w.snap)return w.snap;const k=wsnKey(w);if(WSN.has(k))return WSN.get(k);if(!db)return null;
  if(WSNP.has(k)||NOW()-(WSNE.get(k)||0)<30000)return undefined;WSNP.add(k);
  fcol('wsnap').doc(w.id).get().then(d=>{WSN.set(k,d.exists?((d.data()||{}).snap||{}):null);WSNE.delete(k);WSNP.delete(k);requestRender()},
    ()=>{WSNE.set(k,NOW());WSNP.delete(k)}); /* sin conexión o sin permiso: se reintenta en 30 s, con el próximo dibujo */
  return undefined}
const wsnRef=id=>fcol('wsnap').doc(id);
/* Congelar corre en una transacción: si otra persona ya congeló este piso y semana (o lo hizo desde una copia atrasada),
   se usa la congelación vigente y no se reemplazan sus compromisos ni su evaluación. Necesita conexión. */
/* src (opcional, «Congelar desde versión»): {items, snap, res, ver:{id,label}} armados desde una versión guardada del lookahead
   en vez del lookahead vivo; el documento guarda fromVer para saber de dónde salió. */
/* o (opcional, «Congelar todos los pisos»): {pend} = propuestas sin decidir ya revisadas y confirmadas para todos los pisos de una vez
   (no vuelve a preguntar por piso), {quiet} = sin aviso suelto. Devuelve 'ok', 'ex' (ya estaba congelada), 'no' o 'err'. */
async function freezeWeek(n,pid,res,src,o){o=o||{};const res0=res;let items=src?src.items:liveItems(n,pid);let snap={};if(src)snap=src.snap;else for(const x of S.act.values())if(pisoOfAmb(x.ambId)===pid)snap[x.id]=(x.days||[]).slice().sort();
  const code=S.pis.get(pid)?.code||'';const id=wkId(n,pid);
  /* C-04 (tanda 1, LPS-2): volver a congelar una semana que ya empezó conserva lo que estaba congelado (la última versión descongelada):
     los compromisos originales —también las fallas que el plan diario ya reprogramó fuera de la semana— con su evaluación, causas y
     mitigaciones (res); del lookahead de hoy solo se agrega lo nuevo. Antes de que empiece la semana se toma el lookahead tal cual. */
  const keep=!src?wkKeepOf(n,pid):null;
  if(keep){if(Object.keys(keep.res).length&&canWrite&&!isPisoResp(pid)){if(!o.quiet)toast(`${code} · semana ${n}: ya empezó y tiene evaluación guardada; la vuelve a congelar el responsable del piso (o se congela sola tal como estaba).`);return'no'}
    items={...Object.fromEntries(Object.entries(items).filter(([k])=>!(k in keep.items))),...keep.items};res={...keep.res,...(res||{})}}
  const doc={n,pisoId:pid,frozenAt:new Date(NOW()).toISOString(),items,res:res||(src&&src.res)||{},frozenBy:me?me.email:'',...(src&&src.ver?{fromVer:src.ver}:{}),...(keep&&keep.cres?{cres:keep.cres}:{})};
  /* propuestas de SC enviadas y sin decidir para este piso y semana: se avisa antes de cerrar y se guarda cuáles quedaron fuera */
  let pdocs=null;
  if(canWrite){let pend=o.pend||null;const ask=!pend;if(!pend){try{pdocs=db?(await fcol('lhprop').get()).docs.map(d=>({...d.data(),id:d.id})):null;pend=pdocs?propPendWeek(n,pid,pdocs):null}catch(e){pend=null}
    if(!pend)pend=propPendWeek(n,pid,[...PROP.values()])}
    if(pend.length){const c={new:0,mod:0,del:0};pend.forEach(q=>c[q.kind]++);const pl=(k,s,p)=>k?`${k} ${k>1?p:s}`:'';
      if(ask&&!await uiAsk({title:`${pend.length} propuesta${pend.length>1?'s':''} sin decidir`,text:`Para ${code}, semana ${n}:`,list:[pl(c.new,'actividad nueva','actividades nuevas'),pl(c.mod,'cambio','cambios'),pl(c.del,'retiro','retiros')].filter(Boolean),
        note:'Si congelas ahora quedan fuera del compromiso (se guarda cuáles). Para que cuenten, acéptalas antes de congelar (Lookahead › Revisar propuestas).',ok:'Congelar igual',tone:'warn'}))return'no';
      doc.propOut=pend.map(q=>q.sc+'/'+q.id);doc.propOutT=Object.fromEntries(pend.map(q=>[q.sc+'/'+q.id,q.t||0]))}}
  if(keep&&(keep.propOut||[]).length){doc.propOut=[...new Set([...keep.propOut,...(doc.propOut||[])])];doc.propOutT={...(keep.propOutT||{}),...(doc.propOutT||{})}}
  /* P9: compromisos en los que el SC advirtió con motivo (propuesta rechazada o aún sin decidir) */
  {const adv={...advOfProps(pdocs||[...PROP.values()],Object.keys(items)),...((keep&&keep.adv)||{})};if(Object.keys(adv).length)doc.adv=adv}
  /* C-17: compromisos con restricciones abiertas o liberación crítica pendiente: se avisa y se guarda cuáles (los conservados al
     volver a congelar mantienen lo que se guardó la primera vez) */
  {const nw=keep?Object.keys(items).filter(k=>!(k in keep.items)):Object.keys(items);const rin={...restrInOf(nw),...((keep&&keep.restrIn)||{})};
    const nNew=Object.keys(restrInOf(nw)).length;
    if(nNew&&canWrite&&!o.rinOk){const L=restrInList(restrInOf(nw),items);
      if(!await uiAsk({title:`${nNew} compromiso${nNew>1?'s':''} con restricciones abiertas`,text:`Para ${code}, semana ${n}, entran al compromiso con restricciones sin liberar o una liberación crítica de Calidad pendiente:`,list:L,
        note:'Si congelas ahora, quedan marcados con la chapita R en el Plan semanal (se guarda cuáles entraron así). Para que no entren, libéralas antes o reprograma esas actividades.',ok:'Congelar igual',tone:'warn'}))return'no'}
    if(Object.keys(rin).length)doc.restrIn=rin}
  if(!db){const w0=S.wk.get(id);if(w0&&w0.frozenAt)return'ex';S.wk.set(id,{...doc,id});WSN.set(wsnKey({id,frozenAt:doc.frozenAt}),snap);requestRender();return'ok'}
  if(!canWrite)return'no';const ref=fcol('weeks').doc(id);
  let out;try{out=await db.runTransaction(async tx=>{const sn=await tx.get(ref);const ex=sn.exists?sn.data():null;if(ex&&ex.frozenAt)return{ex};
      const nd={...doc};tx.set(ref,nd);tx.set(wsnRef(id),{snap,n,pisoId:pid,t:doc.frozenAt});return{nd}})}
  catch(e){if(!o.quiet)toast(e&&e.code==='unavailable'?'Sin conexión: para congelar la semana necesitas internet.':'No se pudo congelar: '+((e&&(e.code||e.message))||e));return'err'}
  if(out.ex){/* ya estaba congelada: se usa la vigente; la evaluación pedida solo entra si ese compromiso aún no tiene */
    S.wk.set(id,{...out.ex,id});const[k,v]=Object.entries(res0||{})[0]||[];
    if(k&&(out.ex.items||{})[k]&&!((out.ex.res||{})[k]&&(out.ex.res[k].ok!=null)))setRes(n,pid,k,v);
    if(!o.quiet)toast(`${code} · semana ${n} ya estaba congelada por otra persona: se usa esa versión`);requestRender();return'ex'}
  WSN.set(wsnKey({id,frozenAt:doc.frozenAt}),snap);S.wk.set(id,{...out.nd,id});requestRender();if(o.quiet)return'ok';toast(src&&src.ver?`${code} · semana ${n} congelada desde la versión «${src.ver.label}»`:keep?`${code} · semana ${n} congelada otra vez: se conservaron los ${Object.keys(keep.items).length} compromisos de antes y su evaluación${Object.keys(items).length>Object.keys(keep.items).length?`; se agregaron ${Object.keys(items).length-Object.keys(keep.items).length} nuevos`:''}`:res?`${code} · semana ${n} congelada al registrar la primera evaluación`:`${code} · compromisos de la semana ${n} congelados`);return'ok'}
/* ---- Congelar todos los pisos (oct 2026, pedido del dueño: además de congelar piso por piso) ----
   Toma los pisos con compromisos en la semana n que aún no están congelados (todos, no solo el piso elegido arriba). Lee las propuestas
   una sola vez, pregunta una sola vez por las que siguen sin decidir y congela cada piso en su propia transacción, como «Congelar»:
   si alguien ya congeló uno mientras tanto, se respeta su versión. */
function freezeAllTargets(n){return pisos().filter(p=>{const w=S.wk.get(wkId(n,p.id));return!(w&&w.frozenAt)&&Object.keys(liveItems(n,p.id)).length>0})}
async function freezeAll(n){if(!canWrite)return;const T=freezeAllTargets(n);if(!T.length){toast(`No queda ningún piso por congelar en la semana ${n}.`);return}
  let docs=null;try{docs=db?(await fcol('lhprop').get()).docs.map(d=>({...d.data(),id:d.id})):null}catch(e){docs=null}if(!docs)docs=[...PROP.values()];
  const PD=new Map(T.map(p=>[p.id,propPendWeek(n,p.id,docs)]));const np=[...PD.values()].reduce((a,L)=>a+L.length,0);
  const LI=new Map(T.map(p=>[p.id,liveItems(n,p.id)]));const C=new Map(T.map(p=>[p.id,Object.keys(LI.get(p.id)).length]));const k=[...C.values()].reduce((a,b)=>a+b,0);const pl=(x,s,p)=>`${x} ${x===1?s:p}`;
  /* C-17: compromisos con restricciones abiertas o liberación crítica pendiente, de todos los pisos (un solo aviso) */
  const RI=new Map(T.map(p=>[p.id,restrInOf(Object.keys(LI.get(p.id)))]));const nr=[...RI.values()].reduce((a,o)=>a+Object.keys(o).length,0);
  const list=T.map(p=>{const q=PD.get(p.id).length;const r=Object.keys(RI.get(p.id)).length;return`${p.code} · ${p.name}: ${pl(C.get(p.id),'compromiso','compromisos')}${q?` · ${pl(q,'propuesta sin decidir','propuestas sin decidir')}`:''}${r?` · ${pl(r,'con restricción abierta','con restricciones abiertas')}`:''}`});
  if(nr){const all={},its={};for(const p of T){Object.assign(all,RI.get(p.id));Object.assign(its,LI.get(p.id))}list.push(...restrInList(all,its).map(t=>'R · '+t))}
  if(!await uiAsk({title:`¿Congelar la semana ${n} en ${pl(T.length,'piso','pisos')}?`,text:`Quedan fijados ${pl(k,'compromiso','compromisos')}:`,list,
    note:(np?`Hay ${pl(np,'propuesta','propuestas')} de subcontratistas sin decidir: si congelas ahora quedan fuera del compromiso (se guarda cuáles). Para que cuenten, acéptalas antes (Lookahead › Revisar propuestas). `:'')+(nr?`${pl(nr,'compromiso entra','compromisos entran')} con restricciones sin liberar o una liberación crítica pendiente: quedan marcados con la chapita R (se guarda cuáles). `:'')+'Los pisos ya congelados no se tocan.',
    ok:np||nr?'Congelar igual':'Congelar todo',tone:np||nr?'warn':'info'}))return;
  const R={ok:0,ex:0,err:0};for(const p of T){const r=await freezeWeek(n,p.id,null,null,{pend:PD.get(p.id),quiet:true,rinOk:true});if(r in R)R[r]++}
  toast(`Semana ${n}: ${pl(R.ok,'piso congelado','pisos congelados')}`+(R.ex?` · ${R.ex} ya ${R.ex===1?'estaba congelado':'estaban congelados'} por otra persona`:'')+(R.err?` · ${R.err} no se ${R.err===1?'pudo':'pudieron'} congelar (revisa la conexión y vuelve a intentar)`:''))}
/* ---- «N propuestas fuera al congelar»: cuáles eran y qué pasó después (oct 2026) ----
   La lista weeks.propOut es una foto del momento de congelar: al tocar la píldora se ve cada propuesta con su hora de envío
   (weeks.propOutT, desde oct 2026) y su estado de ahora (sigue pendiente, o la decisión registrada en lhphist con hora y quién). */
async function propOutShow(n,pid){const w=S.wk.get(wkId(n,pid));if(!w||!(w.propOut||[]).length)return;const code=S.pis.get(pid)?.code||'';
  const T=w.propOutT||{};const fz=Date.parse(w.frozenAt)||0;const keys=w.propOut.map(k=>{const i=k.indexOf('/');return{k,sc:k.slice(0,i),id:k.slice(i+1)}});
  let docs=null,H=[];if(db){const ts=Object.values(T).filter(x=>x>0);const t0=Math.min(fz,...ts)-864e5;
    try{const[a,b]=await Promise.all([fcol('lhprop').get(),fcol('lhphist').where('t','>=',t0).get()]);docs=new Map(a.docs.map(d=>[d.id,d.data()]));const want=new Set(keys.map(o=>o.id));H=b.docs.map(d=>d.data()).filter(h=>h&&want.has(h.actId))}catch(e){docs=null}}
  if(!docs)docs=new Map([...PROP.entries()]);
  const fdt=t=>t?new Date(t).toLocaleString('es-PE',{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'—';
  const ST={ok:'Aceptada',shift:'Aceptada con otra fecha',rej:'Rechazada'};let nAfter=0,nPend=0,nLate=0;
  const rows=keys.map(o=>{const raw=((docs.get(o.sc)||{}).items||{})[o.id];const pend=propSentOf(raw);const sent=T[o.k]||0;if(sent&&sent>fz)nLate++;
    const x=S.act.get(o.id)||ARCH.act.get(o.id)||(pend&&(pend.after||pend.base))||(raw&&(raw.after||raw.base))||null;
    const hs=H.filter(h=>h.actId===o.id&&(h.sc||o.sc)===o.sc&&!h.undone&&(h.t||0)>=(sent||0)).sort((a,b)=>(b.t||0)-(a.t||0));const h=hs[0];
    const am=x&&S.amb.get(x.ambId);const name=(x&&x.name)||(h&&h.name)||'Actividad';
    let st;if(pend){nPend++;st='<span class="pill warn">Sigue pendiente</span>'}
    else if(h){const aft=(h.t||0)>fz;if(aft)nAfter++;st=`<span class="pill ${h.st==='rej'?'neu':'ok'}">${ST[h.st]||'Decidida'}</span> <span class="mu">${fdt(h.t)}${h.n?' · '+esc(h.n):''}${aft?' · después de congelar':' · antes de congelar'}</span>`}
    else st='<span class="mu">Ya no está pendiente (el subcontratista la retiró o la cambió)</span>';
    return`<tr><td>${esc(conOf(o.sc).name)}</td><td><b style="font-weight:500">${esc(name)}</b>${am?`<div class="note">${esc(am.code+' '+am.name)}</div>`:''}</td><td class="mu" style="white-space:nowrap">${sent?fdt(sent):'—'}</td><td>${st}</td></tr>`}).join('');
  const sum=[nAfter?`${nAfter} se ${nAfter===1?'decidió':'decidieron'} después de congelar`:'',nPend?`${nPend} ${nPend===1?'sigue pendiente':'siguen pendientes'}`:''].filter(Boolean).join(' · ');
  await uiAsk({title:`${code} · semana ${n}: ${keys.length} propuesta${keys.length>1?'s':''} fuera al congelar`,
    html:`<p>Al congelar (${esc(fdt(fz))}${w.auto?', automático':''}) estas propuestas estaban <b>enviadas y sin decidir</b>, por eso no entraron al compromiso.${sum?' '+esc(sum)+'.':''}</p>
      <div class="tscroll" style="max-height:50vh"><table class="t"><thead><tr><th>Subcontratista</th><th>Actividad</th><th>Enviada</th><th>Ahora</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${nAfter?'<p class="mu">Lo aceptado después de congelar ya está en el lookahead, pero no en el compromiso de esta semana. Si debe contar, el responsable del piso puede descongelar y volver a congelar.</p>':''}`,
    ok:'Cerrar',cancel:false,tone:'info'})}
/* Descongelar no borra: la versión congelada (compromisos, evaluación, causas, mitigaciones) se copia a su propio documento
   weeks/<semana>_<piso>__h<hora> {histOf, n, pisoId, v:{…}, unAt, unBy, unN} (sin frozenAt, así no cuenta en ningún PPC) y la
   semana vuelve a borrador; su foto del lookahead se copia a wsnap/<…>__h<hora> (de wsnap/<semana>_<piso> o, en datos antiguos,
   de weeks.snap). «Recuperar» la repone mientras nadie la haya vuelto a congelar (también la foto: v.snap antiguo o wsnap __h). */
/* C-03 (tanda 1, LPS-1): una semana descongelada que nadie vuelve a congelar la re-congela el servidor (congelarSemana) a las 2 horas,
   tal como estaba (desde la copia __h). Mientras tanto, Hoy y el Plan semanal lo avisan. */
const REFRZ_MS=2*3600e3;const refrzAt=w=>(Date.parse(w.unfrozenAt)||0)+REFRZ_MS;
const WK_VF=['frozenAt','items','res','cres','frozenBy','propOut','propOutT','auto','fromVer','refrz','restrIn','adv'];
const wkHist=id=>[...S.wk.values()].filter(h=>h.histOf===id&&!h.restAt).sort((a,b)=>String(a.unAt).localeCompare(String(b.unAt)));
/** C-04: lo que hay que conservar al volver a congelar la semana n del piso: la última versión descongelada, si la semana ya empezó → {items, res, cres, propOut, propOutT} o null */
function wkKeepOf(n,pid){if(weekDays(n)[0]>todayIso())return null;const L=wkHist(wkId(n,pid));const h=L[L.length-1];const v=h&&h.v;if(!v||!v.items||!Object.keys(v.items).length)return null;
  return{items:v.items,res:v.res||{},cres:v.cres||null,propOut:v.propOut||[],propOutT:v.propOutT||{},restrIn:v.restrIn||{},adv:v.adv||{}}}
async function unfreezeWeek(n,pid){const id=wkId(n,pid);const code=S.pis.get(pid)?.code||'';const w=S.wk.get(id);if(!w||!w.frozenAt||!canWrite)return;
  const at=new Date(NOW()).toISOString();const hid=id+'__h'+at.replace(/\D/g,'').slice(0,14);
  const pack=o=>{const v={};WK_VF.forEach(k=>{if(o[k]!==undefined)v[k]=o[k]});return{histOf:id,n,pisoId:pid,v,unAt:at,unBy:me?me.email:'',unN:me?(me.name||me.email):''}};
  const local=()=>{S.wk.set(hid,{...pack(w),id:hid});S.wk.set(id,{id,n,pisoId:pid,unfrozenAt:at});requestRender()};
  if(!db){local();return}
  const ref=fcol('weeks').doc(id),href=fcol('weeks').doc(hid);const DEL=firebase.firestore.FieldValue.delete();
  try{const ok=await db.runTransaction(async tx=>{const sn=await tx.get(ref);const ex=sn.exists?sn.data():null;if(!ex||!ex.frozenAt)return false;
      const ws=await tx.get(wsnRef(id));const wd=ws.exists?ws.data():null;const fs=ex.snap!==undefined?ex.snap:wd&&wd.snap;
      tx.set(href,pack(ex));if(fs!=null)tx.set(wsnRef(hid),{snap:fs,n,pisoId:pid,t:ex.frozenAt||null,histOf:id});
      const upd={};[...WK_VF,'snap'].forEach(k=>upd[k]=DEL);upd.unfrozenAt=at;/* el congelado automático no vuelve a congelar lo que alguien descongeló a propósito */tx.update(ref,upd);return true});
    if(!ok){toast('La semana ya no estaba congelada.');return}
    local();toast(`${code} · semana ${n} descongelada: la evaluación quedó guardada y puedes recuperarla`)}
  catch(e){toast(e&&e.code==='unavailable'?'Sin conexión: para descongelar necesitas internet.':'No se pudo descongelar: '+((e&&(e.code||e.message))||e))}}
async function restoreWeek(n,pid,hid){const id=wkId(n,pid);const code=S.pis.get(pid)?.code||'';const w=S.wk.get(id);const h=S.wk.get(hid);if(!h||h.histOf!==id||(w&&w.frozenAt)||!canWrite)return;
  const at=new Date(NOW()).toISOString();const local=v=>{S.wk.set(id,{...(w||{}),id,n,pisoId:pid,...v});S.wk.set(hid,{...h,restAt:at});requestRender()};
  if(!db){local(h.v||{});return}
  const ref=fcol('weeks').doc(id),href=fcol('weeks').doc(hid);
  try{const v=await db.runTransaction(async tx=>{const sn=await tx.get(ref);const hs=await tx.get(href);const ex=sn.exists?sn.data():null;const hd=hs.exists?hs.data():null;
      if((ex&&ex.frozenAt)||!hd||hd.restAt)return null;const hw=await tx.get(wsnRef(hid));
      /* la foto del lookahead vuelve a wsnap/<semana>_<piso> (de la copia antigua v.snap o de wsnap __h); weeks queda sin snap */
      const{snap:vs,...v0}=hd.v||{};const fs=vs!==undefined?vs:hw.exists?(hw.data()||{}).snap:undefined;
      tx.set(ref,{n,pisoId:pid,...v0},{merge:true});if(fs!=null)tx.set(wsnRef(id),{snap:fs,n,pisoId:pid,t:v0.frozenAt||null});
      tx.update(href,{restAt:at,restBy:me?me.email:''});if(fs!=null)WSN.set(wsnKey({id,frozenAt:v0.frozenAt}),fs);return v0});
    if(!v){toast('No se recuperó: alguien volvió a congelar esta semana o ya se recuperó.');return}
    local(v);toast(`${code} · semana ${n}: versión congelada recuperada`)}
  catch(e){toast('No se pudo recuperar: '+((e&&(e.code||e.message))||e))}}

/* ---- Congelar desde una versión guardada del lookahead (oct 2026, pedido del dueño) ----
   Cuando el lookahead vivo ya no refleja lo comprometido (p. ej. se cambió después del autoguardado del domingo), el piso se
   congela con los compromisos de una versión guardada (lhver/<versión>__<piso>): copia tal cual los días de esa semana en la
   versión (sin quitar lo marcado como terminado: el PPC es semanal) y la foto del lookahead sale de esa versión. Solo el
   administrador (pedido del dueño; las reglas exigen admin para escribir weeks.fromVer). Si la semana se había descongelado, la evaluación
   de la última versión congelada se conserva en los compromisos que siguen iguales (mismos días); el resto queda por evaluar. */
function verItems(n,pid,sn){const days=new Set(weekDays(n));const items={},snap={};const secs=sn.secs||{},ambs=sn.ambs||{},acts=sn.acts||{};
  for(const[xid,x0]of Object.entries(acts)){const x={...x0,id:xid};const a=ambs[x.ambId];const s=a&&secs[a.sectorId];if(!s)continue;
    snap[xid]=(x.days||[]).slice().sort();
    const d=(x.days||[]).filter(z=>days.has(z)).sort();if(!d.length)continue; /* tal cual la versión: sin quitar días por «terminada» */
    const it={sc:x.sc||'',...scnAt(x.sc),sector:s.code||'',code:a.code||'',amb:a.name||'',act:x.name||'',days:d,ord:(s.order||0)*1e6+(a.order||0)*1e3+(x.order||0)};
    if(hasM(x)){const qd={};let q=0;d.forEach(z=>{const v=(x.qty||{})[z];if(v!=null){qd[z]=v;q+=+v}});if(q>0){it.q=r2(q);it.qd=qd;it.und=x.und||''}}
    items[xid]=it}
  return{items,snap}}
/** evaluación de la última versión congelada (descongelada) que sigue valiendo: mismo compromiso y mismos días */
function verKeepRes(n,pid,items){const L=wkHist(wkId(n,pid));const hv=L[L.length-1];const v=hv&&hv.v||{};const old=v.items||{},R=v.res||{};const out={};
  for(const[id,it]of Object.entries(items)){const r=R[id],o=old[id];if(!r||!o)continue;if((o.days||[]).join()!==(it.days||[]).join())continue;out[id]=r}return out}
/** versión sugerida: la automática del domingo anterior a la semana, si existe; si no, la más reciente */
function verDefault(n){const id='auto-'+addD(weekStart(n),-1);if(LHI.has(id))return id;const L=[...LHI.values()].sort((a,b)=>b.ts-a.ts);return L.length?L[0].id:''}
function verFreezePick(btn,n,pid){if(!isAdmin){toast('Solo el administrador puede congelar desde una versión.');return}const L=[...LHI.values()].filter(v=>v.pisos&&v.pisos[pid]).sort((a,b)=>b.ts-a.ts);const code=S.pis.get(pid)?.code||'';
  if(!L.length){toast(lhiErr?'Las versiones del lookahead no están disponibles.':'No hay versiones guardadas del lookahead para este piso.');return}
  const def=verDefault(n);
  openPop(btn,`<div class="ph">Congelar ${esc(code)} desde una versión</div><div class="ptx">Los compromisos de la semana ${n} salen de la versión elegida del lookahead, no del lookahead actual. El lookahead no se modifica.</div>
   <div class="qrow" style="padding:0 10px 8px"><select id="vfz" aria-label="Versión del lookahead" style="max-width:340px">${L.map(v=>`<option value="${esc(v.id)}"${v.id===def?' selected':''}>${v.kind==='auto'?'⏱ ':''}${esc(v.label)}</option>`).join('')}</select></div>
   <button data-do="go">Revisar y congelar</button>`,{go:()=>{const id=($('#vfz')||{}).value;closePop();if(id)freezeFromVer(n,pid,id)}})}
async function freezeFromVer(n,pid,verId){if(!isAdmin){toast('Solo el administrador puede congelar desde una versión.');return}const v=LHI.get(verId);const code=S.pis.get(pid)?.code||'';if(!v){toast('No se encontró la versión.');return}
  const w=S.wk.get(wkId(n,pid));if(w&&w.frozenAt){toast(`${code} · semana ${n} ya está congelada: descongélala primero.`);return}
  if(!db){toast('Para congelar desde una versión necesitas internet.');return}
  let sn;try{const d=await fcol('lhver').doc(verId+'__'+pid).get();sn=d.exists?JSON.parse(d.data().json||'{}'):null}
  catch(e){toast('No se pudo leer la versión: '+((e&&(e.code||e.message))||e));return}
  if(!sn){toast(`La versión «${v.label}» no tiene datos de ${code}.`);return}
  const{items,snap}=verItems(n,pid,sn);const k=Object.keys(items).length;
  if(!k){toast(`La versión «${v.label}» no tiene actividades de ${code} en la semana ${n}.`);return}
  const live=liveItems(n,pid);const dif=Object.keys(items).filter(id=>!live[id]||live[id].days.join()!==items[id].days.join()).length+Object.keys(live).filter(id=>!items[id]).length;
  const keep=verKeepRes(n,pid,items);const nk=Object.keys(keep).length;
  if(!await uiAsk({title:`Congelar ${code} desde «${v.label}»`,text:`Semana ${n}:`,list:[`${k} compromiso${k>1?'s':''} salen de esa versión`,dif?`${dif} difiere${dif>1?'n':''} del lookahead actual (se usa lo de la versión)`:'Coincide con el lookahead actual',nk?`Se conserva la evaluación de ${nk} compromiso${nk>1?'s':''} que siguen iguales`:''].filter(Boolean),
    note:'El lookahead no cambia. Si te equivocas, puedes descongelar y recuperar la versión anterior.',ok:'Congelar',tone:'info'}))return;
  await freezeWeek(n,pid,null,{items,snap,res:keep,ver:{id:verId,label:v.label||verId}})}

/* ================= RESTRICCIONES ================= */
/* el subcontratista crea restricciones de sus actividades y edita las suyas mientras estén pendientes; liberarlas es del ingeniero */
/* el rol "Área de apoyo" (Oficina Técnica, Calidad…) ve todo y registra / resuelve / libera las restricciones de su área */
function AREA(){return!!me&&me.role==='area'}
const myArea=r=>AREA()&&!!me.area&&!!r&&r.area===me.area&&grpOf(r)==='area';
const rCanAdd=()=>!!canWrite&&!PM()||SCK()||(AREA()&&!!me.area);
function rCanEd(r){if(canWrite&&!PM())return true;if(myArea(r))return true;return SCK()&&!!r&&r.by===me.email&&myScsI().includes(r.sc)&&r.status!=='lib'&&(!r.actId||(S.act.get(r.actId)||{}).sc===r.sc)}
const rCanLib=r=>!!canWrite&&!PM()||myArea(r);
const rCanDel=r=>!!canWrite&&!PM()||(SCK()&&rCanEd(r));
function myActs(){const mine=new Set(myScsI());return[...S.act.values()].filter(x=>mine.has(x.sc))}
function scRestrPick(btn){const L=myActs();if(!L.length){toast('No tienes actividades en el lookahead para asociar una restricción.');return}
  const d=todayIso();const win=L.filter(x=>(x.days||[]).some(z=>z>=addD(d,-7)));const use=(win.length?win:L).map(x=>{const a=S.amb.get(x.ambId);const p=S.pis.get(pisoOfAct(x.id));return{x,a,p,ini:actStats(x).ini||'9'}}).filter(o=>o.a).sort((o,q)=>o.ini.localeCompare(q.ini));
  openPop(btn,`<div class="ph">Nueva restricción</div><div class="ptx">¿Qué actividad de tu partida está restringida?</div><div class="qrow"><select id="rpick" style="max-width:320px" aria-label="Actividad">${use.map(o=>`<option value="${o.x.id}">${esc((o.p?o.p.code+' · ':'')+o.a.code)} · ${esc(o.x.name||'(sin nombre)')}${o.ini!=='9'?' · '+fmtD(o.ini):''}</option>`).join('')}</select><button data-do="go">Crear</button></div>`,
  {go:()=>{const v=($('#rpick')||{}).value;if(v)newRestr(v)}})}
function restrPiso(r){return r.actId&&S.act.has(r.actId)?pisoOfAct(r.actId):(r.pisoId||'')}
/* restricción de una actividad que está en la papelera: no cuenta como pendiente (se ve marcada en la lista) */
const rArch=r=>!!(r&&r.actId&&!S.act.has(r.actId)&&ARCH.act&&ARCH.act.has(r.actId));
const rOpenC=r=>r.status!=='lib'&&!rArch(r);
/* qué restricciones ve cada rol (oct 2026, pedido del dueño): el SC, las que registró él y en las que es responsable (él o su
   empresa); un área de apoyo (OT, Calidad…), las de su área y las que registró o le asignaron. Ingenieros, admin y lectores: todas.
   Solo es lo que se muestra (lista, contadores, Hoy, Excel); las reglas de escritura no cambian. */
/* responsable que es una empresa (C-30/DAT-04 b, oct 2026): además del nombre (`resp`, lo leen exportes, Excel y avisos) se guarda
   su id (`respSc`). Así renombrar el SC no le oculta sus restricciones; las antiguas, solo con nombre, siguen comparándose por
   nombre y al renombrar en Configuración pasan al nombre nuevo con su id (restrRespRename). */
function respScOf(name){const f=fold(name||'');if(!f)return'';for(const c of S.con.values())if(fold(c.name||'')===f)return c.id;return''}
/** nombre del responsable para mostrar y comparar: el actual de su empresa si se guardó su id */
const rRespN=r=>(r&&r.respSc&&conHas(r.respSc)?conOf(r.respSc).name:(r&&r.resp))||'';
/** ops para renombrar una empresa en las restricciones a su cargo (por id o, las antiguas, por el nombre anterior) */
function restrRespRename(id,old,nw){const fo=fold(old||'');const o=[];for(const r of[...S.res.values(),...ARCH.res.values()]){
    if(!(r.respSc===id||(!r.respSc&&fo&&fold(r.resp||'')===fo)))continue;if(r.resp===nw&&r.respSc===id)continue;o.push(op('restr',r.id,{...r,resp:nw,respSc:id}))}return o}
function restrMine(r){if(!me||!r)return false;if(r.by&&r.by===me.email)return true;if(SCK()&&r.respSc&&memScs(me).includes(r.respSc))return true;const R=[fold(r.resp||''),fold(rRespN(r))].filter(Boolean);if(!R.length)return false;
  const mine=[me.name,...(SCK()?memScs(me).map(i=>conOf(i).name):[]),...(AREA()&&me.area?[me.area]:[])].filter(Boolean).map(fold);return R.some(v=>mine.includes(v))}
function restrVis(r){if(SCK())return restrMine(r);if(AREA())return(!!me.area&&myArea(r))||restrMine(r);return true}
function restrInScope(){return[...S.res.values()].filter(r=>{if(!restrVis(r))return false;if(!U.piso)return true;const p=restrPiso(r);return!p||p===U.piso})}
function actOptions(sel,only){let h=only?'':'<option value="">— Sin actividad —</option>';for(const{p,secs}of visTree())for(const{s,ambs}of secs)for(const{a,acts:all}of ambs){const acts=only?all.filter(x=>only.has(x.sc)):all;if(!acts.length)continue;h+=`<optgroup label="${esc((U.piso?'':p.code+' · ')+a.code+' · '+a.name)}">`+acts.map(x=>`<option value="${x.id}"${x.id===sel?' selected':''}>${esc(x.name||'(sin nombre)')} — ${esc(conOf(x.sc).name)}</option>`).join('')+'</optgroup>'}
  if(sel&&S.act.has(sel)&&!h.includes(`value="${sel}"`)){const x=S.act.get(sel);h+=`<option value="${sel}" selected>${esc(x.name)} (otro piso)</option>`}return h}
const rOpen=new Set();
/* filtro «Actividad vencida» de Restricciones (solo esta sesión) */
let RVEN=false;
/* dónde está la actividad de una restricción (piso · sector · ambiente · SC) y cómo ir a ella en el lookahead */
/** la actividad de la restricción ya pasó: todos sus días son anteriores a hoy y no está terminada (no se ejecutó y no se reprogramó) */
function actVenc(aid){const x=aid&&S.act.get(aid);if(!x||!(x.days||[]).length||(typeof DONE!=='undefined'&&DONE.has(aid)))return false;const t=todayIso();return!(x.days||[]).some(d=>d>=t)}
const AVTIP='Sus días ya pasaron y no se ejecutó: reprograma la actividad en el lookahead o levanta la restricción.';
/* C-23 (tanda 2, LPS-10): una restricción de un «No va» (via:'plan diario') no se libera sola. Si su actividad ya tiene un registro
   Cumplido o Parcial en un día POSTERIOR a la creación (registro del ingeniero o cierre del SC/capataz, recOf), es «posiblemente
   liberada»: se lista aparte en Restricciones con «Liberar» (fecha propuesta = la de esa ejecución) y en el Tablero no suma a
   «vencidas». Devuelve {d, st} (el primer día ejecutado) o null. Solo mira los registros ya cargados (ensureDaily). */
function rPosLib(r){if(!r||r.status==='lib'||r.arch||r.via!=='plan diario'||!r.actId)return null;const x=S.act.get(r.actId);if(!x)return null;const t=todayIso(),c=r.created||'';
  for(const d of[...new Set(x.days||[])].filter(d=>d>c&&d<=t).sort()){const rc=recOf(d,x.id);if(rc&&(rc.status==='ok'||rc.status==='partial'))return{d,st:rc.status}}return null}
function rPosLibHtml(L){if(!L.length)return'';
  return`<div class="card rposl"><div class="hd">Posiblemente liberadas: la actividad ya se ejecutó <span class="pill warn">${L.length}</span></div><div class="pad note" style="padding-top:0">Restricciones de un «No va» del plan diario que siguen pendientes, pero su actividad ya tiene un registro Cumplido o Parcial después de crearlas. Revísalas y libéralas con la fecha de esa ejecución.</div>
  <div class="tscroll"><table class="t"><tbody>${L.map(({r,p})=>{const x=S.act.get(r.actId);return`<tr data-rpos="${r.id}"><td><b style="font-weight:500">${esc(x?x.name:'')}</b><div class="rloc">${esc(actLoc(r.actId))}</div></td><td>${esc(r.type||'')}${r.desc?' · '+esc(r.desc):''}<div class="rloc">Registrada el ${fmtD(r.created)}</div></td><td style="white-space:nowrap">${p.st==='ok'?'Cumplido':'Parcial'} el ${fmtD(p.d)}</td><td style="white-space:nowrap">${rCanLib(r)?`<button class="ib pri" data-rposlib="${r.id}" data-d="${p.d}">Liberar al ${fmtD(p.d)}</button>`:''}</td></tr>`}).join('')}</tbody></table></div></div>`}
function actLoc(aid){const x=S.act.get(aid);if(!x)return'';const a=S.amb.get(x.ambId);const sc=a&&S.sec.get(a.sectorId);const p=S.pis.get(pisoOfAct(aid));
  return[p&&p.code,sc&&sc.code,a&&(a.code+' · '+a.name)].filter(Boolean).join(' · ')+' · '+conOf(x.sc).name}
/* resaltado de toda la fila en el Lookahead (oct 2026, pedido del dueño: ~3 s). Es un estado (LK_HL), no solo una clase en el
   DOM: la grilla redibuja filas al desplazarse y con cada dato que llega, y la clase se perdía. markPeers (después de cada dibujo)
   llama a lkHlPaint para volver a ponerla mientras dure. */
const LK_HL={id:'',until:0,t:0};
function lkHlPaint(){const g=$('#grid');const on=!!LK_HL.id&&performance.now()<LK_HL.until;
  if(g)g.querySelectorAll('tr.rhl').forEach(t=>{if(!on||t.dataset.a!==LK_HL.id)t.classList.remove('rhl')});
  if(!on){LK_HL.id='';return}const tr=g&&g.querySelector(`tr[data-a="${CSS.escape(LK_HL.id)}"]`);if(tr)tr.classList.add('rhl')}
function lkHighlight(aid,ms){ms=ms||3000;LK_HL.id=aid;LK_HL.until=performance.now()+ms;lkHlPaint();clearTimeout(LK_HL.t);LK_HL.t=setTimeout(lkHlPaint,ms+30)}
function gotoAct(aid){const x=S.act.get(aid);if(!x){toast('La actividad ya no está en el lookahead.');return}lkOgReveal(x);const a=S.amb.get(x.ambId);const pid=pisoOfAct(aid);
  if(U.piso&&U.piso!==pid){U.piso=pid;U.pisoAll=false}if(a)U.collapsed=(U.collapsed||[]).filter(c=>c!==a.sectorId&&c!==pid&&c!==a.id);if(U.sector&&a&&U.sector!==a.sectorId)U.sector='';U.tab='look';saveUI();render();
  /* una actividad vencida (sus días ya pasaron, p. ej. la de la semana pasada que no se ejecutó) se muestra igual, solo esa */
  const past=(x.days||[]).length&&!(x.days||[]).some(d=>d>=todayIso());LK_SHOW.clear();LK_SHOW.add(aid);
  let n=0,relaxed=false;const find=()=>{if(typeof gridReveal==='function')gridReveal(aid);const tr=$(`#grid tr[data-a="${CSS.escape(aid)}"]`);
    if(tr){tr.scrollIntoView({block:'center',behavior:'smooth'});lkHighlight(aid,3000);
      const msg=[past?'Actividad no ejecutada: sus días ya pasaron. Reprográmala o libera la restricción.':'',relaxed?'Se quitaron los filtros del lookahead para mostrarla.':''].filter(Boolean).join(' ');if(msg)toast(msg);return}
    if(++n===5&&!relaxed){/* la tapaba un filtro: se quitan los filtros y se vuelve a buscar */relaxed=true;U.q='';U.acts=[];if(U.sc&&!scOk(x.sc))U.sc='';U.onlyWin=false;U.onlyRestr=false;U.onlyObs=false;U.onlyCat=false;U.onlyNod=false;U.day='';U.wkF=0;saveUI();render()}
    if(n<12)setTimeout(find,150);else toast('No se encontró la actividad en el lookahead.')};setTimeout(find,120)}
/** «Ver en el plano»: abre el Plan diario en el piso y el día en que la actividad va (el próximo desde hoy) y la resalta */
function gotoPlano(aid){const x=S.act.get(aid);if(!x){toast('La actividad ya no está en el lookahead.');return}const pid=pisoOfAct(aid);const t=todayIso();
  const D=(x.days||[]).slice().sort();const d=D.find(y=>y>=t)||D[D.length-1]||t;
  U.piso=pid;U.pisoAll=false;if(typeof AUTO_OFF!=='undefined')AUTO_OFF=true;U.tab='mapa';saveUI();if(typeof daySet==='function')daySet(d);render();
  let n=0;const go=()=>{if(window.__plano&&window.__plano.focusAct){window.__plano.focusAct(aid);return}if(++n<60)setTimeout(go,150)};setTimeout(go,150)}
function rthumbs(r){const ce=rCanEd(r);const L=(r.photos||[]).map(id=>{loadFoto(id);const src=FOTO.get(id)||'';return`<div class="th"><img data-ph="${id}" src="${src}" alt="Foto de la restricción"${src?'':' style="opacity:.3"'}>${ce?`<button data-rphdel="${r.id}|${id}" aria-label="Quitar foto">&times;</button>`:''}</div>`}).join('');
  return`<div class="rph">${L}${ce?`<label class="phb" title="Adjuntar foto de la restricción">📷 ${(r.photos||[]).length?'+':'Foto'}<input type="file" accept="image/*" data-rphoto="${r.id}" hidden></label>`:''}</div>`}
function newRestr(actId){const x=actId&&S.act.get(actId);if(SCK()&&(!x||!myScsI().includes(x.sc))){toast('Elige una actividad de tu partida.');return}
  /* una actividad que el SC solo propuso aún no existe en el lookahead oficial: la base no aceptaría su restricción */
  if(SCK()&&actId){const off=ACT_OFF&&S.act._pm?ACT_OFF:S.act;if(!off.has(actId)){toast('Esta actividad todavía es una propuesta: podrás registrar su restricción cuando el ingeniero responsable la apruebe.');return}}if(AREA()&&!me.area){toast('Pide al administrador que te asigne un área en Equipo.');return}const id=uid('res');rOpen.add(id);
  apply([op('restr',id,{id,actId:actId||'',pisoId:actId?pisoOfAct(actId):(U.piso||''),type:(P().restrTypes||[])[0]||'',desc:'',resp:x?conOf(x.sc).name:'',...(x&&x.sc?{respSc:x.sc}:{}),need:x?actStats(x).ini:'',freed:'',status:'pend',created:todayIso(),...(x?{sc:x.sc}:{}),...(AREA()?{grp:'area',area:me.area,resp:me.area}:{}),by:me.email,byName:me.name||''})],'Restricción creada');
  RRU=null;U.rView='';U.tab='restr';U.rfilter='pend';U.rAct=null;render();focusLater(`.ci[data-r="${id}"][data-f="desc"]`)}
/* el selector de actividad de cada restricción trae solo la elegida y se llena al abrirlo:
   armar miles de opciones por fila era lo que hacía lenta la pestaña */
function actOne(aid){const x=aid&&S.act.get(aid);if(!x)return aid?`<option value="${esc(aid)}" selected>(actividad eliminada)</option>`:'<option value="">— Sin actividad —</option>';
  const a=S.amb.get(x.ambId);return`<option value="${x.id}" selected>${esc((a?a.code+' · ':'')+(x.name||'(sin nombre)'))} — ${esc(conOf(x.sc).name)}</option>`}
function actFill(sel){if(!sel||sel.dataset.alzd)return;sel.dataset.alzd='1';const v=sel.value;sel.innerHTML=actOptions(v,sel.dataset.alz==='sc'?new Set(myScsI()):null);sel.value=v}
/* filtros de la lista: a quién afecta, quién la registró, quién la libera y fechas */
function rAff(r){const x=S.act.get(r.actId);const sc=r.sc||(x&&x.sc);return sc?conOf(sc).name:'—'}
/* «Registró» (oct 2026, el filtro separaba a una misma persona en dos: por su nombre y por su correo): la persona se identifica por su
   correo (`by`) y se muestra siempre igual para todos: la empresa si es de un SC (o capataz), si no su nombre actual del equipo; quien no puede
   leer la lista del equipo (SC, áreas) usa el nombre que quedó en otras restricciones del mismo correo (`rByNames`) antes que el correo. */
let RBYN=null;
function rByNames(){const m=new Map();for(const r of S.res.values()){const b=r.by&&String(r.by).toLowerCase();if(b&&r.byName&&!m.has(b))m.set(b,r.byName)}
  if(me&&me.email&&me.name)m.set(String(me.email).toLowerCase(),me.name);RBYN=m;return m}
function rReg(r){const em=r.by&&String(r.by).toLowerCase();const m=em&&(MEM.get(r.by)||MEM.get(em));
  if(m){const sc=(m.role==='sc'||m.role==='capataz')?memScs(m)[0]:'';if(sc)return conOf(sc).name;return m.name||r.byName||r.by||'—'}
  return(em&&((RBYN||rByNames()).get(em)))||r.byName||r.by||'—'}
/* Responsable de una restricción (oct 2026, pedido del dueño): solo alguien del equipo —una persona, una empresa (SC) o un área—,
   no texto libre. Se guarda el nombre en `resp` (como antes: exportes, Excel, avisos). Un nombre antiguo que no está en la lista se
   conserva y se marca hasta que se elija otro. La lista de personas viene de Equipo (members): la ven ingenieros y administrador;
   el SC y las áreas ven su propio nombre, las empresas y las áreas. */
let RESPC=null;
function respChoices(){const k=MEM.size+'|'+S.con.size+'|'+(me&&me.name)+'|'+[...S.con.values()].map(c=>c.name).join(',');if(RESPC&&RESPC.k===k&&performance.now()-RESPC.t<2000)return RESPC.v;const v=respChoices0();RESPC={k,t:performance.now(),v};return v}
function respChoices0(){const P_=new Map();const add=(n,sub,o)=>{n=String(n||'').trim();if(n&&!P_.has(fold(n)))P_.set(fold(n),{n,sub,...(o||{})})};
  for(const[em,m]of MEM){if(!m||TAR_ROLES.includes(m.role)||m.role==='lector'||m.role==='planner'||em.startsWith('u_'))continue;
    add(m.name||em,(ROLE[m.role]||m.role)+(m.role==='area'&&m.area?' · '+m.area:'')+((m.role==='sc'||m.role==='capataz')&&memScs(m).length?' · '+memScs(m).map(i=>conOf(i).name).join(', '):''),{role:m.role,area:m.area||'',scs:memScs(m)})}
  if(me&&me.name)add(me.name,'tú',{role:me.role,area:me.area||'',scs:memScs(me)});
  const per=[...P_.values()].sort((a,b)=>a.n.localeCompare(b.n));const seen=new Set(per.map(p=>fold(p.n)));
  const emp=[...S.con.values()].map(c=>c.name).filter(n=>n&&!seen.has(fold(n))).sort((a,b)=>a.localeCompare(b));emp.forEach(n=>seen.add(fold(n)));
  const ar=(typeof restrAreasL==='function'?restrAreasL():[]).filter(n=>n&&!seen.has(fold(n)));
  return{per,emp,ar,all:new Set([...seen,...ar.map(fold)])}}
const respOk=v=>!v||respChoices().all.has(fold(v));
/* con la restricción r, la lista se acota a su clase (oct 2026, pedido del dueño): «Otras áreas» → las personas de esa área (o de
   todas las áreas si aún no eligió una) y las áreas; «Campo» → ingenieros, administrador y la gente del SC de la actividad, más las
   empresas. Sin r (plan diario) va la lista completa. El valor guardado siempre se muestra; la validación (respOk) usa la lista completa. */
function respOpts(cur,r){const C=respChoices();cur=String(cur||'').trim();const bad=cur&&!C.all.has(fold(cur));const sel=n=>fold(n)===fold(cur)?' selected':'';
  let per=C.per,emp=C.emp,ar=C.ar;
  if(r){const x=r.actId&&(S.act.get(r.actId)||ARCH.act.get(r.actId));const sc=r.sc||(x&&x.sc)||'';
    if(grpOf(r)==='area'){const fa=fold(r.area||'');per=per.filter(p=>p.role==='area'&&(!fa||fold(p.area)===fa));emp=[];ar=ar.filter(n=>!fa||fold(n)===fa)}
    else{per=per.filter(p=>p.role==='admin'||p.role==='editor'||p.role==='campo'||((p.role==='sc'||p.role==='capataz')&&(!sc||(p.scs||[]).includes(sc))));ar=[];
      if(sc){const nm=conOf(sc).name;emp=[...emp.filter(n=>fold(n)===fold(nm)),...emp.filter(n=>fold(n)!==fold(nm))]}}
    /* el valor actual, aunque quede fuera del filtro */
    if(cur&&!bad&&![...per.map(p=>p.n),...emp,...ar].some(n=>fold(n)===fold(cur))){const p=C.per.find(o=>fold(o.n)===fold(cur));if(p)per=[p,...per];else if(C.emp.some(n=>fold(n)===fold(cur)))emp=[cur,...emp];else ar=[cur,...ar]}}
  return`<option value=""${cur?'':' selected'}>— elige responsable —</option>${bad?`<option value="${esc(cur)}" selected>${esc(cur)} (no está en el equipo)</option>`:''}`
   +(per.length?`<optgroup label="Personas del equipo">${per.map(p=>`<option value="${esc(p.n)}"${sel(p.n)}>${esc(p.n)}${p.sub?' — '+esc(p.sub):''}</option>`).join('')}</optgroup>`:'')
   +(emp.length?`<optgroup label="Empresas (subcontratistas)">${emp.map(n=>`<option value="${esc(n)}"${sel(n)}>${esc(n)}</option>`).join('')}</optgroup>`:'')
   +(ar.length?`<optgroup label="Áreas">${ar.map(n=>`<option value="${esc(n)}"${sel(n)}>${esc(n)}</option>`).join('')}</optgroup>`:'')}
function rRespSel(attrs,cur,ro,r){const bad=!respOk(cur);return`<select class="ci rresp${bad?' rbad':''}" ${attrs}${ro||''}${bad?' title="Ese nombre no está en el equipo: elige a alguien de la lista"':''}>${respOpts(cur,r)}</select>`}
function rWho(r){return(r.status==='lib'?(r.libN||rRespN(r)):rRespN(r))||'—'}
/* registros diarios que necesita rPosLib: desde la restricción de «No va» más antigua (máx. 60 días); también la usa «Por responsable» */
function rPosLoad(pend){const today=todayIso();const c0=pend.filter(r=>r.via==='plan diario'&&r.created).map(r=>r.created).sort()[0];if(c0)ensureDaily(c0<addD(today,-60)?addD(today,-60):c0)}
/* «Afecta a» y «La libera» sin distinguir mayúsculas ni tildes (como los grupos de «Por responsable», que usan fold) */
function rFOk(r){const F=U.rF||{};return(!F.aff||fold(rAff(r))===fold(F.aff))&&(!F.reg||rReg(r)===F.reg)&&(!F.who||fold(rWho(r))===fold(F.who))
  &&(!F.c1||(r.created||'')>=F.c1)&&(!F.c2||(r.created&&r.created<=F.c2))&&(!F.l1||(r.freed&&r.freed>=F.l1))&&(!F.l2||(r.freed&&r.freed<=F.l2))}
function rFBar(all){const F=U.rF||{};const opts=(k,fn,lbl)=>{const v=[...new Set(all.map(fn))].filter(x=>x&&x!=='—').sort((a,b)=>a.localeCompare(b,'es'));return`<label class="rfl">${lbl}<select data-rf="${k}"><option value="">Todos</option>${[...new Set([...v,F[k]].filter(Boolean))].map(o=>`<option${o===F[k]?' selected':''}>${esc(o)}</option>`).join('')}</select></label>`};
  const on=Object.values(F).some(Boolean);
  return`<div class="fbar rfb">${opts('aff',rAff,'Afecta a')}${opts('reg',rReg,'Registró')}${opts('who',rWho,'La libera')}
    <label class="rfl">Registrada<span><input type="date" data-rf="c1" value="${esc(F.c1||'')}" aria-label="Registrada desde"> – <input type="date" data-rf="c2" value="${esc(F.c2||'')}" aria-label="Registrada hasta"></span></label>
    <label class="rfl">Liberada<span><input type="date" data-rf="l1" value="${esc(F.l1||'')}" aria-label="Liberada desde"> – <input type="date" data-rf="l2" value="${esc(F.l2||'')}" aria-label="Liberada hasta"></span></label>
    ${on?'<button class="ib" id="rfclr">Quitar filtros</button>':''}</div>`}
/* Liberar hoy / Reabrir (alterna; «Por responsable» solo la llama si sigue pendiente) */
function rTogLib(id){const r=S.res.get(id);if(!r||!rCanLib(r))return;const lib=r.status==='lib';apply([op('restr',r.id,{...r,status:lib?'pend':'lib',freed:lib?'':todayIso(),libBy:lib?'':me.email,libN:lib?'':(me.name||me.email)})],lib?'Restricción reabierta':'Restricción liberada')}
/* guarda un campo de una restricción (data-r / data-f); lo usan la lista y «Por responsable» (restr-resp.js) */
function rFieldSave(t){const r=S.res.get(t.dataset.r);if(!r||!rCanEd(r))return;const f=t.dataset.f;if(SCK()&&(f==='status'||f==='freed'))return;if(AREA()&&(f==='grp'||f==='area'))return;const n={...r,[f]:t.value};if(f==='resp'&&t.value&&!respOk(t.value)&&t.value!==r.resp&&t.value!==rRespN(r)){toast('Elige al responsable de la lista del equipo.');render();return}
  if(f==='resp'){const rs=respScOf(t.value);if(rs)n.respSc=rs;else delete n.respSc}
  if(SCK()&&f==='actId'){const x=S.act.get(t.value);if(!x||!myScsI().includes(x.sc)){toast('Elige una actividad de tu partida.');render();return}n.sc=x.sc}if(f==='grp'&&t.value==='campo')n.area='';
  if(f==='status'&&t.value==='lib'&&!r.freed)n.freed=todayIso();if(f==='status'&&t.value==='pend')n.freed='';if(f==='freed'&&t.value)n.status='lib';if(f==='freed'&&!t.value&&r.status==='lib')n.status='pend';if(f==='freed'&&t.value&&t.value>todayIso()){toast('La fecha de liberación no puede ser futura.');render();return}
  if(n.status==='lib'&&r.status!=='lib'){n.libBy=me.email;n.libN=me.name||me.email}if(n.status!=='lib'&&r.status==='lib'){n.libBy='';n.libN=''}if(f==='actId'&&t.value)n.pisoId=pisoOfAct(t.value);
  t.dataset.o=t.value;apply([op('restr',r.id,rLogged(r,n))])}
function renderRestr(main){
  ensureRnota(); /* notas de las restricciones (restr-reunion.js) */
  if(RRU){rruRender(main);return} /* modo reunión (restr-reunion.js) */
  if(U.rView==='resp'){rprRender(main);return} /* pendientes por responsable, con PDF (restr-resp.js) */
  rByNames();const today=todayIso();const all=restrInScope();const types=P().restrTypes||[];
  const aw=n=>{const x=S.act.get(n);return x&&actStats(x).ini?weekOf(actStats(x).ini):null};
  let list=all.filter(r=>U.rfilter==='all'||(U.rfilter==='pend'?r.status!=='lib':r.status==='lib'));
  if(U.rAct)list=list.filter(r=>r.actId===U.rAct);list=list.filter(rFOk);
  const nAV=list.filter(r=>r.status!=='lib'&&actVenc(r.actId)).length;if(RVEN&&!nAV)RVEN=false;if(RVEN)list=list.filter(r=>r.status!=='lib'&&actVenc(r.actId));
  if(U.rgrp)list=list.filter(r=>grpOf(r)===U.rgrp);
  list.sort((a,b)=>(a.need||'9').localeCompare(b.need||'9')||String(a.created).localeCompare(String(b.created)));
  const pend=all.filter(rOpenC);
  /* C-23: las de un «No va» cuya actividad ya se ejecutó van aparte (no cuentan como vencidas) */
  rPosLoad(pend);
  const POS=new Map();for(const r of pend){const p=rPosLib(r);if(p)POS.set(r.id,p)}
  const late=pend.filter(r=>r.need&&r.need<today&&!POS.has(r.id));
  const winEnd=weekDays(U.week+U.win-1)[5];const inWin=pend.filter(r=>{const x=S.act.get(r.actId);return x&&(x.days||[]).some(d=>d>=weekStart(U.week)&&d<=winEnd)});
  const libW=all.filter(r=>r.status==='lib'&&r.freed&&weekOf(r.freed)===U.week).length;
  const showP=!U.piso&&S.pis.size>1;const mob=isNarrow();
  let h=`<div class="scroll"><div class="wrap">${pageHead('Restricciones',`${pisoLabel()} · ${pend.length} pendiente${pend.length===1?'':'s'}${late.length?` · <b class="bad">${late.length} vencida${late.length===1?'':'s'}</b>`:''}`,rprViewSeg()+(rruCan()?'<button class="ib" id="rrun" title="Modo reunión: recorre las restricciones por subcontratista y evalúa cada una (se levantó, sigue pendiente, se delega)">▶ Reunión</button>':'')+'<button class="ib" id="rxls" title="Exportar a Excel la lista con los filtros de abajo">Exportar Excel</button>'+(rCanAdd()?'<button class="ib pri" id="radd">+ Nueva restricción</button>':''))}<div class="tiles">
   <div class="tile"><span class="k">Pendientes</span><span class="v">${pend.length}<small> · ${pend.filter(r=>grpOf(r)==='campo').length} campo · ${pend.filter(r=>grpOf(r)==='area').length} otras áreas</small></span></div>
   <div class="tile"><span class="k">Vencidas</span><span class="v" style="color:${late.length?'var(--bad)':'inherit'}">${late.length}${POS.size?`<small> · ${POS.size} posiblemente liberada${POS.size>1?'s':''}</small>`:''}</span></div>
   <div class="tile"><span class="k">Afectan la ventana</span><span class="v">${inWin.length}<small> · sem ${U.week}–${U.week+U.win-1}</small></span></div>
   <div class="tile"><span class="k">Liberadas sem ${U.week}</span><span class="v">${libW}</span></div></div>
  ${U.rfilter!=='lib'?rPosLibHtml(pend.filter(r=>POS.has(r.id)&&(!U.rgrp||grpOf(r)===U.rgrp)&&(!U.rAct||r.actId===U.rAct)).map(r=>({r,p:POS.get(r.id)}))):''}
  <div class="card"><div class="hd">Lista
   <span class="seg" id="rf"><button data-f="pend" class="${U.rfilter==='pend'?'on':''}">Pendientes</button><button data-f="lib" class="${U.rfilter==='lib'?'on':''}">Liberadas</button><button data-f="all" class="${U.rfilter==='all'?'on':''}">Todas</button></span>
   <span class="seg" id="rg" title="Operativas de campo vs. las que dependen de otras áreas (OT, Ingeniería, etc.)"><button data-g="" class="${U.rgrp?'':'on'}">Todas</button><button data-g="campo" class="${U.rgrp==='campo'?'on':''}">Campo</button><button data-g="area" class="${U.rgrp==='area'?'on':''}">Otras áreas</button></span>
   ${nAV||RVEN?`<button type="button" class="chip${RVEN?' on':''}" id="rven" title="${AVTIP}">⚠ Actividad no ejecutada <b>${nAV}</b></button>`:''}
   ${U.rAct?`<span class="pill neu">Filtrado: ${esc(S.act.get(U.rAct)?.name||'actividad')} <button class="ab" id="rclr" aria-label="Quitar filtro">&times;</button></span>`:''}
   </div>${rFBar(all)}${SCK()?'<div class="pad note" style="padding-top:0">Puedes registrar restricciones de las actividades de tu partida y corregirlas mientras estén pendientes. Las libera el ingeniero.</div>':''}${AREA()?`<div class="pad note" style="padding-top:0">${me.area?`Registras, resuelves y liberas las restricciones de <b>${esc(me.area)}</b>. Las demás las ves como consulta.`:'Aún no tienes un área asignada: pide al administrador que la elija en Equipo.'}</div>`:''}
  ${mob?'<div class="rcards">':`<div class="tscroll"><table class="t rtab"><thead><tr><th class="rc-st">Estado</th><th class="rc-act">Actividad</th><th class="rc-tp">Tipo y clase</th><th class="rc-ds">Qué falta</th><th class="rc-rp">Responsable</th><th class="rc-dt">Fechas</th><th class="rc-x"></th></tr></thead><tbody>`}`;
  const emp=`<div class="empty">${all.length?'No hay restricciones en este filtro.':'Todavía no hay restricciones. Regístralas aquí o desde el menú ⋮ de una actividad en el lookahead.'}</div>`;
  if(!list.length)h+=mob?emp:`<tr><td colspan="7">${emp}</td></tr>`;
  const SCm=SCK()?new Set(myScsI()):null;const aOpts={};
  const gsel=(r,fk)=>{const g=grpOf(r);const ar=restrAreasL();const ro=rCanEd(r)&&!AREA()?'':' disabled';return`<select class="ci" ${fk('grp')}${ro}><option value="campo"${g==='campo'?' selected':''}>Operativa de campo</option><option value="area"${g==='area'?' selected':''}>Otras áreas</option></select>${g==='area'?`<select class="ci" ${fk('area')}${ro}><option value="">— área —</option>${[...new Set([...ar,r.area].filter(Boolean))].map(t=>`<option${t===r.area?' selected':''}>${esc(t)}</option>`).join('')}</select>`:''}`};
  /* obra grande: se dibujan por tandas (cada fila tiene varios campos editables) */
  const LIM=U.rLim||150;const rest=Math.max(0,list.length-LIM);
  const vis=list.slice(0,LIM);for(const r of list.slice(LIM))if(rOpen.has(r.id))vis.push(r); /* la recién creada siempre se ve */
  for(const r of vis){const isLate=r.status!=='lib'&&r.need&&r.need<today;const w=aw(r.actId);const fk=f=>`data-r="${r.id}" data-f="${f}" data-fk="r:${r.id}:${f}"`;const ce=rCanEd(r);const ro=ce?'':' disabled';const roL=rCanLib(r)?'':' disabled';const own=ce&&SCm;const ao=actOne(r.actId);const alz=` data-alz="${own?'sc':'all'}"`;
    if(mob){const x=S.act.get(r.actId);const am=x&&S.amb.get(x.ambId);const lib=r.status==='lib';const op_=rOpen.has(r.id);
      h+=`<article class="rcard${isLate?' late':''}"><div class="r1">${!lib&&actVenc(r.actId)?`<span class="pill bad" title="${AVTIP}">Actividad no ejecutada</span>`:`<span class="pill ${lib?'ok':isLate?'bad':'warn'}">${lib?'Liberada':isLate?'Vencida':'Pendiente'}</span>`}<span class="rgtag ${grpOf(r)}">${grpOf(r)==='area'?('Otras áreas'+(r.area?' · '+esc(r.area):'')):'Campo'}</span>${showP?`<span class="mono">${esc(S.pis.get(restrPiso(r))?.code||'')}</span>`:''}${w!=null?`<span>Inicia sem ${w}</span>`:''}${r.need?`<span>Requerida ${fmtD(r.need)}</span>`:''}${rCompLate(r)?`<span class="pill warn" title="${RCLTIP}">Compromiso ${fmtD(r.comp)}, después de lo requerido</span>`:''}${rCompMoves(r)?`<span class="pill neu">${rMovTxt(rCompMoves(r))}</span>`:''}${lib&&r.freed?`<span>Liberada ${fmtD(r.freed)}</span>`:''}</div>
        <b>${x?esc(x.name):'<span class="mu">Sin actividad</span>'}</b>${x?`<span class="mu" style="font-size:12.5px">${esc(actLoc(x.id))} <button type="button" class="lnkb" data-rgo="${x.id}">Ver en el lookahead ↗</button> <button type="button" class="lnkb" data-rmap="${x.id}">Ver en el plano ↗</button></span>`:''}
        ${op_?`<div class="rf"><label>Actividad<select class="ci" ${fk('actId')}${alz}${ro}>${ao}</select></label>
          <label>Tipo<select class="ci" ${fk('type')}${ro}>${[...new Set([...types,r.type].filter(Boolean))].map(t=>`<option${t===r.type?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
          <label>Clase / área${gsel(r,fk)}</label>
          <label>Descripción<input class="ci" ${fk('desc')} value="${esc(r.desc)}" placeholder="¿Qué falta liberar?"${ro}></label>
          <label>Responsable${rRespSel(fk('resp'),rRespN(r),ro,r)}</label>
          <label>Fecha requerida<input class="ci" type="date" ${fk('need')} value="${esc(r.need)}"${ro}></label>
          <label>Compromiso del área (AS)<input class="ci" type="date" ${fk('comp')} value="${esc(r.comp||'')}"${ro}></label>
          <label>Observaciones del área (AS)<input class="ci" ${fk('obsAs')} value="${esc(r.obsAs||'')}" placeholder="Impedimento para levantarla, comentarios…"${ro}></label></div>`
        :`<div>${esc(r.type||'')}${r.desc?' · '+esc(r.desc):''}</div>${r.resp?`<div class="mu" style="font-size:12.5px">Responsable: ${esc(rRespN(r))}</div>`:''}`}
        ${rnLine(r)}${rthumbs(r)}<div class="mu" style="font-size:12px">Afecta a ${esc(rAff(r))} · registró ${esc(rReg(r))}${r.created?' el '+fmtD(r.created):''}${r.status==='lib'&&r.libN?` · liberó ${esc(r.libN)}`:''}</div><div class="rbt">${rCanLib(r)?`<button class="ib${lib?'':' pri'}" data-rtog="${r.id}">${lib?'Reabrir':'Liberar hoy'}</button>`:''}${ce?`<button class="ib" data-ropen="${r.id}">${op_?'Listo':'Editar'}</button>${op_&&rCanDel(r)?`<button class="ib" data-rdel="${r.id}">Eliminar</button>`:''}`:''}</div></article>`;continue}
    /* columnas agrupadas para que la tabla entre en la pantalla sin desplazarse a los lados */
    h+=`<tr class="${isLate?'late':''}"><td class="rc-st"><select class="ci" ${fk('status')}${roL}><option value="pend"${r.status!=='lib'?' selected':''}>Pendiente</option><option value="lib"${r.status==='lib'?' selected':''}>Liberada</option></select>${r.status!=='lib'&&actVenc(r.actId)?`<div><span class="pill bad" title="${AVTIP}">Actividad no ejecutada</span></div>`:isLate?'<div><span class="pill bad">Vencida</span></div>':''}${rCompLate(r)?`<div><span class="pill warn" title="${RCLTIP}">Compromiso tardío</span></div>`:''}${rCompMoves(r)?`<div><span class="pill neu" title="Veces que se cambió una fecha de compromiso ya acordada">${rMovTxt(rCompMoves(r))}</span></div>`:''}<div class="rloc mono">${showP?esc(S.pis.get(restrPiso(r))?.code||'—')+' · ':''}${w!=null?'Sem '+w:''}</div></td>
    <td class="rc-act"><select class="ci" ${fk('actId')}${alz}${ro}>${ao}</select>${r.actId&&S.act.has(r.actId)?`<div class="rloc">${esc(actLoc(r.actId))} <button type="button" class="lnkb" data-rgo="${r.actId}">Ver en el lookahead ↗</button> <button type="button" class="lnkb" data-rmap="${r.actId}">Ver en el plano ↗</button></div>`:r.actId?`<div class="rloc">${rArch(r)?'<span class="pill neu">Actividad en la papelera · no cuenta como pendiente</span>':'La actividad ya no está en el lookahead'}</div>`:''}<div class="rloc">Afecta a ${esc(rAff(r))} · registró ${esc(rReg(r))}${r.created?' el '+fmtD(r.created):''}${r.status==='lib'&&r.libN?` · liberó ${esc(r.libN)}`:''}</div></td>
    <td class="rc-tp"><select class="ci" ${fk('type')}${ro} aria-label="Tipo">${[...new Set([...types,r.type].filter(Boolean))].map(t=>`<option${t===r.type?' selected':''}>${esc(t)}</option>`).join('')}</select>${gsel(r,fk)}</td>
    <td class="rc-ds"><input class="ci" ${fk('desc')} value="${esc(r.desc)}" placeholder="¿Qué falta liberar?"${ro} aria-label="Descripción"><input class="ci rcobs" ${fk('obsAs')} value="${esc(r.obsAs||'')}" placeholder="Obs. del área (AS): impedimento, comentarios…"${ro} aria-label="Observaciones del área de soporte">${rnLine(r)}${rthumbs(r)}</td>
    <td class="rc-rp">${rRespSel(fk('resp')+' aria-label="Responsable"',rRespN(r),ro,r)}</td>
    <td class="rc-dt"><label class="rdl">Requerida<input class="ci" type="date" ${fk('need')} value="${esc(r.need)}"${ro}></label><label class="rdl${rCompLate(r)?' rcl':''}" title="${rCompLate(r)?RCLTIP:'Fecha en que el área de soporte se compromete a levantarla'}">Compromiso AS<input class="ci" type="date" ${fk('comp')} value="${esc(r.comp||'')}"${ro}></label><label class="rdl">Liberada<input class="ci" type="date" ${fk('freed')} value="${esc(r.freed)}"${roL}></label></td>
    <td class="rc-x">${rCanDel(r)?`<button class="ab" data-rdel="${r.id}" aria-label="Eliminar restricción" title="Eliminar">&times;</button>`:''}</td></tr>`}
  const more=rest?`<div class="pad" style="text-align:center"><button class="ib" id="rmore">Mostrar ${Math.min(rest,300)} más <span class="mu">(faltan ${rest})</span></button></div>`:'';
  h+=mob?'</div>'+more+'</div></div></div>':'</tbody></table></div>'+more+'</div></div></div>';
  main.innerHTML=h;
  $('#rg',main).onclick=e=>{const b=e.target.closest('button');if(!b)return;U.rgrp=b.dataset.g;saveUI();render()};

  $('#rf',main).onclick=e=>{const b=e.target.closest('button');if(!b)return;U.rfilter=b.dataset.f;U.rLim=0;saveUI();render()};
  {const rb=$('#rrun',main);if(rb)rb.onclick=rruStart}
  rprViewBind(main);
  const ra=$('#radd',main);if(ra)ra.onclick=()=>{if(SCK()){const x=U.rAct&&S.act.get(U.rAct);if(x&&myScsI().includes(x.sc))newRestr(U.rAct);else scRestrPick(ra);return}newRestr(U.rAct||'')};
  {const xb=$('#rxls',main);if(xb)xb.onclick=()=>{const F=U.rF||{};const fs=[U.rfilter==='pend'?'Pendientes':U.rfilter==='lib'?'Liberadas':'Todas',F.aff&&'Afecta a '+F.aff,F.reg&&'Registró '+F.reg,F.who&&'La libera '+F.who,(F.c1||F.c2)&&`Registrada ${F.c1?fmtD(F.c1):'…'}–${F.c2?fmtD(F.c2):'…'}`,(F.l1||F.l2)&&`Liberada ${F.l1?fmtD(F.l1):'…'}–${F.l2?fmtD(F.l2):'…'}`].filter(Boolean).join(' · ');restrXlsx(list,`${U.piso?(S.pis.get(U.piso)?.name||''):'Todos los pisos'} · ${fs}`)}}
  {const fc=$('#rfclr',main);if(fc)fc.onclick=()=>{U.rF={};U.rLim=0;render()}}
  {const mm=$('#rmore',main);if(mm)mm.onclick=()=>{U.rLim=(U.rLim||150)+300;render()}}
  const rc=$('#rclr',main);if(rc)rc.onclick=()=>{U.rAct=null;render()};
  const rv=$('#rven',main);if(rv)rv.onclick=()=>{RVEN=!RVEN;render()};
  main.onclick=e=>{
    const im=e.target.closest('.rph img[data-ph]');if(im&&im.src&&im.src.startsWith('data:')){lightbox(im.src);return}
    const pdl=e.target.closest('[data-rphdel]');if(pdl){const[rid,fid]=pdl.dataset.rphdel.split('|');const r=S.res.get(rid);if(r&&rCanEd(r)){apply([op('restr',rid,{...r,photos:(r.photos||[]).filter(i=>i!==fid)})],'Foto quitada')}return} /* la foto queda guardada: deshacer la recupera */
    const b=e.target.closest('[data-rdel]');if(b){const r=S.res.get(b.dataset.rdel);if(!r||!rCanDel(r))return;(async()=>{if(!await uiAsk({title:'¿Eliminar esta restricción?',text:canWrite&&!PM()?'Va a la Papelera (Configuración): desde ahí se puede restaurar.':'',ok:'Eliminar',tone:'danger'}))return;apply([arc('restr',r.id)],'Restricción eliminada')})();return} /* auditoría 09/10: eliminar = archivar (Papelera), nunca borrar; sus fotos se conservan */
    const pl_=e.target.closest('[data-rposlib]');if(pl_){const r=S.res.get(pl_.dataset.rposlib);if(!r||!rCanLib(r)||r.status==='lib')return;const d=pl_.dataset.d||todayIso();
      apply([op('restr',r.id,{...r,status:'lib',freed:d,libBy:me.email,libN:me.name||me.email})],`Restricción liberada al ${fmtD(d)}`);return}
    const tg=e.target.closest('[data-rtog]');if(tg){rTogLib(tg.dataset.rtog);return}
    const rn=e.target.closest('[data-rnota]');if(rn){rnOpen(rn,rn.dataset.rnota);return}
    const rg=e.target.closest('[data-rgo]');if(rg){gotoAct(rg.dataset.rgo);return}
    const rm=e.target.closest('[data-rmap]');if(rm){gotoPlano(rm.dataset.rmap);return}
    {const q=e.target.closest('[data-lqid]');if(q){libDetail(q.dataset.lqid);return}const k=e.target.closest('[data-lqask]');if(k){libAsk(k.dataset.lqask);return}if(e.target.closest('[data-lqgo]')){U.tab='lib';saveUI();render();return}}
    const ro_=e.target.closest('[data-ropen]');if(ro_){const id=ro_.dataset.ropen;rOpen.has(id)?rOpen.delete(id):rOpen.add(id);render()}};
  main.onchange=async e=>{const t=e.target;
    if(t.dataset.rf){U.rF={...(U.rF||{}),[t.dataset.rf]:t.value};U.rLim=0;render();return}
    if(t.dataset.rphoto!=null&&t.files&&t.files[0]){const r=S.res.get(t.dataset.rphoto);const f=t.files[0];t.value='';if(!r||!rCanEd(r))return;
      try{toast('Comprimiendo foto…');const data=await shrinkPhoto(f);const fid=uid('f');FOTO.set(fid,data);
        await fcol('fotos').doc(fid).set({data,restrId:r.id,pisoId:restrPiso(r)||'',by:me.email,ts:NOW()});
        const r2=S.res.get(r.id)||r;apply([op('restr',r.id,{...r2,photos:[...(r2.photos||[]),fid]})]);toast(`Foto agregada (${Math.round(data.length*.75/1024)} KB)`)}catch(err){toast('No se pudo guardar la foto: '+(err.code||err.message))}return}
    if(t.dataset.r)rFieldSave(t)};
  main.onfocusin=e=>{if(e.target.dataset&&e.target.dataset.alz)actFill(e.target);if(e.target.classList.contains('ci'))e.target.dataset.o=e.target.value};
  main.onmousedown=e=>{const t=e.target;if(t&&t.tagName==='SELECT'&&t.dataset.alz)actFill(t)};
  /* auditoría REN-06: escucha pasiva (no frena el desplazamiento táctil) y solo actúa en Restricciones: #main se reutiliza en las
     demás pestañas y antes la escucha no pasiva quedaba puesta en todas */
  if(!main.__rts){main.__rts=1;main.addEventListener('touchstart',e=>{if(main.dataset.view!=='restr')return;const t=e.target;if(t&&t.tagName==='SELECT'&&t.dataset.alz)actFill(t)},{passive:true})}
}

