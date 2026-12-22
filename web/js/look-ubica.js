"use strict";
/* LPS 911 · Lookahead: saber dónde estás y elegir varias filas (dic 2026, pedido del dueño)
   1) Ruta «Piso › Sector › Ambiente» fija en el encabezado de la grilla; tocarla abre la lista de lugares para saltar.
   2) Filtro de sector con la misma lista: agrupada por piso, con los ambientes de cada sector y un buscador.
   3) Filas: clic en el n.º, Ctrl+clic suma, Mayús+clic toma el tramo y clic derecho abre las acciones de lo elegido.
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales. */

/* ---------- 1) dónde estoy ---------- */
let LKU_CTX=null,lkuRaf=0,lkuK='';
/** renderGrid deja aquí el contexto con que se dibujó (versión guardada, cliente…): la ruta lee los mismos nombres */
function lkuSet(ctx){LKU_CTX=ctx;lkuSoon()}
function lkuSoon(){if(lkuRaf)return;lkuRaf=requestAnimationFrame(()=>{lkuRaf=0;lkuPaint()})}
const lkuRows=()=>GV&&GV.tbl.isConnected?GV.rows:(gridRows||[]);
/* lo fijo son las celdas del encabezado, no el thead (ese se va con la tabla) */
const lkuHd=tbl=>tbl&&tbl.tHead&&tbl.tHead.querySelector('th');
/** Primera fila que se ve bajo el encabezado → {p, s, a} (ids) */
function lkuAt(){const tbl=document.getElementById('grid'),tb=tbl&&tbl.tBodies[0],hd=lkuHd(tbl);if(!tb||!hd||!tb.rows.length)return null;
  const y=hd.getBoundingClientRect().bottom+4,R=tb.rows;let lo=0,hi=R.length-1;
  while(lo<hi){const m=(lo+hi)>>1;if(R[m].getBoundingClientRect().bottom>y)hi=m;else lo=m+1}
  for(let tr=R[lo];tr;tr=tr.previousElementSibling){const d=tr.dataset;
    if(d.ambh){const a=S.amb.get(d.ambh);if(!a)return null;const s=S.sec.get(a.sectorId);return s?{p:pisoOfSecObj(s),s:s.id,a:a.id}:null}
    if(d.secRow){const s=S.sec.get(d.secRow);return s?{p:pisoOfSecObj(s),s:s.id}:null}
    if(d.pisoRow)return{p:d.pisoRow}}
  return null}
function lkuPaint(){const gw=document.getElementById('gw');if(!gw)return;let b=document.getElementById('lkub');
  if(!b){const w=document.createElement('div');w.className='lkubw';w.innerHTML='<button type="button" id="lkub" class="lkub" aria-haspopup="true"></button>';gw.prepend(w);b=w.firstChild;lkuK='';b.onclick=()=>lkuOpen(b,'ir')}
  const f=()=>{const c=lkuAt();if(!c)return'';const p=S.pis.get(c.p),s=c.s&&S.sec.get(c.s),a=c.a&&S.amb.get(c.a);if(!p)return'';
    return`<span class="p-code">${esc(p.code)}</span>${s?`<i>›</i><b title="${esc(s.name)}">${esc(s.code)}</b>`:`<b>${esc(p.name)}</b>`}${a?`<i>›</i><span class="lkuba">${esc(a.name||a.code)}</span>`:s?`<i>›</i><span class="lkuba">${esc(s.name)}</span>`:''}<em>▾</em>`};
  const h=LKU_CTX?LKU_CTX(f):f();b.parentElement.hidden=!h;if(h===lkuK)return;lkuK=h;b.innerHTML=h;b.title=b.textContent.replace(/▾$/,'').replace(/›/g,' › ')+' · toca para ir a otro lugar'}

/* ---------- lista de lugares ---------- */
const lkuN=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/** modo 'ir': salta en la grilla (pisos, sectores y ambientes) · modo 'filtro': deja un solo sector */
function lkuOpen(btn,mode){const ir=mode==='ir';
  const f=()=>{const cur=ir?lkuAt()||{}:{s:U.sector};const h=[];
    for(const{p,secs}of visTree()){const sl=secs.filter(({s})=>!ir||!U.sector||U.sector===s.id);if(!sl.length)continue;const pk=lkuN(p.code+' '+p.name);
      h.push(`<div class="lkug" data-t="${esc(pk)}">${ir?`<button data-do="go" data-k="p:${p.id}" class="lkup"><span class="p-code">${esc(p.code)}</span>${esc(p.name)}</button>`:`<div class="lkup"><span class="p-code">${esc(p.code)}</span>${esc(p.name)}</div>`}`);
      for(const{s,ambs}of sl){const N=ambs.map(({a})=>a);const sk=lkuN(s.code+' '+s.name);
        h.push(`<div class="lkus" data-t="${esc(sk)}"><button data-do="go" data-k="s:${s.id}" class="lkusb${cur.s===s.id?' on':''}"><span class="sc-code">${esc(s.code)}</span><span class="lkust"><b>${esc(s.name)}</b>${ir||!N.length?'':`<small>${esc(N.slice(0,4).map(a=>a.name||a.code).join(' · '))}${N.length>4?` · y ${N.length-4} más`:''}</small>`}</span></button>`);
        for(const a of N)h.push(`<button data-do="go" data-k="h:${a.id}" data-s="${s.id}" data-t="${esc(lkuN(a.code+' '+a.name))}" class="lkua${cur.a===a.id?' on':''}"${ir?'':' data-f="1" hidden'}><span>${esc(a.code)}</span>${esc(a.name)}</button>`);
        h.push('</div>')}
      h.push('</div>')}
    return h.join('')};
  const body=LKU_CTX&&ir?LKU_CTX(f):f();
  openPop(btn,`<div class="lku"><input type="search" id="lkuq" placeholder="${ir?'Ir a… ambiente, sector o piso':'Buscar sector o ambiente'}" aria-label="Buscar lugar">${ir?'':`<button data-do="all" class="lkusb${U.sector?'':' on'}">Todos los sectores${U.piso?' del piso':''}</button>`}<div class="lkul">${body}<div class="mu lkun" hidden>Ningún lugar con ese nombre.</div></div></div>`,
    {all:()=>{U.sector='';saveUI();requestRender()},go:d=>{if(ir){lkuGo(d.k);return}U.sector=d.s||d.k.slice(2);saveUI();requestRender();/* se buscó un ambiente: se filtra su sector y se lleva a él */if(d.s)setTimeout(()=>lkuGo(d.k),80)}});
  const q=pop.querySelector('#lkuq'),L=pop.querySelector('.lkul');
  const flt=()=>{const w=lkuN(q.value).split(/\s+/).filter(Boolean),hit=t=>w.every(x=>t.includes(x));let any=false;
    L.querySelectorAll('.lkug').forEach(g=>{let ng=false;const gt=g.dataset.t;
      g.querySelectorAll('.lkus').forEach(s=>{const st=gt+' '+s.dataset.t,sh=hit(st);let ns=false;
        s.querySelectorAll('.lkua').forEach(a=>{const ok=w.length?hit(st+' '+a.dataset.t):true;a.hidden=a.dataset.f?!(w.length&&ok&&!sh):!ok;if(ok&&w.length)ns=true});
        s.hidden=!(sh||ns);if(!s.hidden)ng=true});
      g.hidden=!(ng||hit(gt));if(!g.hidden)any=true});
    L.querySelector('.lkun').hidden=any};
  q.oninput=flt;q.onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();const V=[...L.querySelectorAll('button[data-k]')].filter(b=>b.offsetParent);
    /* Enter: el lugar cuyo nombre propio calza con lo escrito (si no, el primero a la vista) */
    const w=lkuN(q.value).split(/\s+/).filter(Boolean);const b=V.find(x=>w.length&&w.every(t=>lkuN(x.textContent).includes(t)))||V[0];if(b)b.click()};
  popPlace();{const o=L.querySelector('.lkua.on')||L.querySelector('.on');if(o)L.scrollTop=o.getBoundingClientRect().top-L.getBoundingClientRect().top-90}
  if(matchMedia('(pointer:fine)').matches)q.focus();else if(document.activeElement)document.activeElement.blur()}
/** Lleva una fila (p:, s: o h:) justo bajo el encabezado; despliega el piso o el sector si estaban plegados */
function lkuGo(k){const id=k.slice(2),t=k[0];const up=[];
  if(t==='h'){const a=S.amb.get(id);if(a)up.push(a.sectorId)}
  {const s=S.sec.get(t==='s'?id:up[0]);if(s&&t!=='p')up.push(pisoOfSecObj(s))}
  if(up.some(x=>U.collapsed.includes(x))){U.collapsed=U.collapsed.filter(x=>!up.includes(x));saveUI();render()}
  const ok=r=>t==='h'?r.k.startsWith(k+':'):r.k===k;const R=lkuRows(),i=R.findIndex(ok);
  if(i<0){toast('Ese lugar no tiene actividades a la vista: quita los filtros o muestra lo oculto en «Vista».');return}
  const tbl=document.getElementById('grid'),gw=tbl.parentElement;
  if(GV){let y=0;for(const b of GV.blocks){if(i>=b.i0&&i<b.i0+b.n)break;y+=blockH(b)}gw.scrollTop=y;virtPaint(true)}
  const sel=`tr[data-${t==='h'?'ambh':t==='s'?'sec-row':'piso-row'}="${CSS.escape(id)}"]`;
  const fit=()=>{const tr=tbl.querySelector(sel);if(!tr)return null;const d=tr.getBoundingClientRect().top-lkuHd(tbl).getBoundingClientRect().bottom;if(Math.abs(d)>1)gw.scrollTop+=d;return tr};
  /* la segunda pasada corrige las alturas que recién se conocen al dibujar el tramo */
  fit();requestAnimationFrame(()=>requestAnimationFrame(()=>{const tr=fit();if(tr){tr.classList.add('lkuf');setTimeout(()=>tr.classList.remove('lkuf'),1600)}lkuSoon()}))}
/** Botón del filtro de sector en la barra */
function lkuSecBtn(){const b=document.getElementById('fsec');if(!b)return;const s=U.sector&&S.sec.get(U.sector);const p=s&&S.pis.get(pisoOfSecObj(s));
  const t=s?(p?p.code+' · ':'')+s.code+' · '+s.name:'Todos los sectores';b.classList.toggle('on',!!s);const h=`<span>${esc(t)}</span> ▾`;if(b.dataset.h!==h){b.dataset.h=h;b.innerHTML=h;b.title=t}}

/* ---------- 3) elegir varias filas ---------- */
let LKANC=null;
/* en la revisión de propuestas no: moverlas en grupo cambiaría lo vigente y no lo propuesto */
const lkSelOk=()=>canWrite&&!cliOn()&&!revOn()&&!(U.ver&&U.verMode==='ver')&&!(U.cliv&&U.cliVer);
const lkActIds=()=>lkuRows().filter(r=>r.k.startsWith('x:')).map(r=>r.k.slice(2)).filter(id=>S.act.has(id));
/** Ctrl+clic (suma o quita) o Mayús+clic (todo el tramo desde la última). La fila ya marcada con un clic cuenta como la primera. */
function lkPick(aid,range){const vis=lkActIds();
  if(!SELA.size&&LKROW&&LKROW!==aid&&vis.includes(LKROW)&&canMoveAct(S.act.get(LKROW))){SELA.add(LKROW);LKANC=LKROW}
  LKROW=null;const i=range&&LKANC?vis.indexOf(LKANC):-1,j=vis.indexOf(aid);
  if(i>=0&&j>=0){for(const id of vis.slice(Math.min(i,j),Math.max(i,j)+1))if(canMoveAct(S.act.get(id)))SELA.add(id);selBar();requestRender();return}
  LKANC=aid;selToggle(aid);requestRender()}
/** Clic simple en el n.º: con algo elegido, empieza de nuevo por esa fila (en tablet, que no tiene Ctrl, suma) */
function lkRowTap(aid,touch){if(SELA.size){if(touch){lkPick(aid);return}selClear();LKROW=null}lkRowSel(aid);LKANC=LKROW}
/** Sube o baja las filas elegidas dentro de su ambiente, saltando las que no están a la vista (terminadas, filtradas) */
function lkGrpShift(ids,dir){const sel=new Set(ids),vis=new Set(lkActIds()),ops=[];
  for(const am of new Set(ids.map(id=>(S.act.get(id)||{}).ambId))){if(!am)continue;const L=siblings('acts','ambId',am);const V=L.filter(x=>vis.has(x.id)||sel.has(x.id));if(dir>0)V.reverse();
    /* por cada bloque de elegidas: la visible que está justo antes pasa detrás del bloque */
    for(let i=1;i<V.length;i++)if(sel.has(V[i].id)&&!sel.has(V[i-1].id)){let e=i;while(e+1<V.length&&sel.has(V[e+1].id))e++;
      const w=V[i-1];const last=V[e];V.splice(i-1,1);V.splice(e,0,w);L.splice(L.indexOf(w),1);const k=L.indexOf(last);L.splice(dir>0?k:k+1,0,w);i=e}
    L.forEach((s,i)=>{if(s.order!==i+1)ops.push(op('acts',s.id,{...s,order:i+1}))})}
  const n=ids.length;if(ops.length)apply(ops,`${n} actividad${n>1?'es':''} ${dir<0?'subida':'bajada'}${n>1?'s':''} en su ambiente`);else toast(dir<0?'Ya están arriba en su ambiente.':'Ya están abajo en su ambiente.')}
/** Arrastrar el n.º de una fila elegida lleva todas las elegidas de ese ambiente */
function lkGrpReorder(ids,y,after){const am=y.ambId,sel=new Set(ids);if(sel.has(y.id))return;const L=siblings('acts','ambId',am),G=L.filter(x=>sel.has(x.id)),R=L.filter(x=>!sel.has(x.id));
  R.splice(R.findIndex(x=>x.id===y.id)+(after?1:0),0,...G);const ops=[];R.forEach((s,i)=>{if(s.order!==i+1)ops.push(op('acts',s.id,{...s,order:i+1}))});
  if(ops.length)apply(ops,`${G.length} actividades cambian de orden en su ambiente`)}
function lkSelMenu(btn){const L=[...SELA],n=L.length,am=canAmbMove();
  openPop(btn,`<div class="ph">${n} actividades elegidas</div><div class="pmr"><button data-do="m1">← 1 día</button><button data-do="p1">1 día →</button></div><button data-do="mv">Mover sus días…</button>${am?'<div class="ph">Organizar</div><button data-do="amb">Cambiar de ambiente…</button><div class="pmr"><button data-do="up">↑ Subir</button><button data-do="dn">↓ Bajar</button></div>':''}<hr><button data-do="clr">Quitar selección<kbd>Esc</kbd></button>`,
    {m1:()=>shiftActs(L,-1,todayIso(),'Selección'),p1:()=>shiftActs(L,1,todayIso(),'Selección'),mv:()=>setTimeout(()=>blockMoveDialog(btn,L,'la selección'),0),amb:()=>setTimeout(()=>ambMoveDialog(btn,L),0),up:()=>lkGrpShift(L,-1),dn:()=>lkGrpShift(L,1),clr:()=>selClear()})}
function lkuWire(tbl){
  const row=e=>{const tr=e.target.closest&&e.target.closest('tbody tr[data-a]');return tr&&S.act.has(tr.dataset.a)?tr:null};
  const multi=e=>e.button===0&&(e.ctrlKey||e.metaKey||e.shiftKey)&&!e.target.closest('button,a')&&lkSelOk()?row(e):null;
  const lock=()=>{if(!lkLockOn())return false;toast('Estás en modo consulta: toca «✎ Programar» para mover filas.');return true};
  let ed=null;
  tbl.addEventListener('pointerdown',e=>{ed=document.activeElement;
    const tr=multi(e);if(!tr)return;
    /* Mayús+clic dentro del texto que se está escribiendo sigue eligiendo texto */
    if(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&ed===e.target)return;
    e.preventDefault();e.stopImmediatePropagation();if(ed&&ed!==document.body&&ed.blur)ed.blur();if(!lock())lkPick(tr.dataset.a,e.shiftKey)},true);
  /* sin esto, el mismo clic abriría la lista del SC o pondría el cursor en el nombre */
  tbl.addEventListener('mousedown',e=>{if(multi(e)&&!(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&ed===e.target))e.preventDefault()},true);
  tbl.addEventListener('click',e=>{if(multi(e)&&!(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&ed===e.target)){e.preventDefault();e.stopImmediatePropagation()}},true);
  tbl.addEventListener('contextmenu',e=>{const tr=row(e);if(!tr||e.pointerType==='touch'||!lkSelOk())return;
    /* escribiendo en un campo: el menú del navegador (copiar, pegar) */
    if(ed===e.target&&e.target.matches('input:not([readonly]),textarea:not([readonly])'))return;
    const aid=tr.dataset.a;if(e.ctrlKey&&SELA.has(aid)&&SELA.size===1){e.preventDefault();return}
    if(lkLockOn()){e.preventDefault();lock();return}
    const btn=tr.querySelector('[data-actmenu]');if(!btn||!canMoveAct(S.act.get(aid)))return;e.preventDefault();
    if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();
    if(SELA.size>1&&SELA.has(aid))lkSelMenu(btn);
    else{if(SELA.size&&!SELA.has(aid))selClear();if(!SELA.size&&LKROW!==aid){lkRowSel(aid);LKANC=aid}actMenu(btn,aid)}
    if(!pop.hidden){pop.style.left=Math.max(8,Math.min(e.clientX,innerWidth-pop.offsetWidth-8))+'px';pop.style.top=Math.max(8,Math.min(e.clientY+2,innerHeight-pop.offsetHeight-8))+'px'}})}
