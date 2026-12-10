"use strict";
/* Casco › Lookahead › Tren › «✎ Tren tipo» (10-12-2026, pedido del dueño: «la tabla de números no es de utilidad; mejor cambiar el tren tipo
   y ahí modificar gráficamente las duraciones; y añadir o quitar actividades»). Un modo dentro del mismo Tren (no una ventana aparte):
   un solo sector modelo, cada fila es una barra sobre Día 1, Día 2… Mover la barra = cuántos días después empieza; estirar su borde (o − / +)
   = cuántos días dura; ☰ sube, baja, quita o vuelve a poner la fila; «＋ Agregar actividad». Se guarda en ktr/<frente>.tt
   {r:{<fila>:{s,d}}, x:[filas quitadas], t}; sin guardar, sale de lo escrito (el primer sector de cada fila en el nivel modelo).
   Proyectar, Reprogramar y «Aplicar a lo que viene» lo usan (casco-tren.js: ctTtUse, ctTtItems). docs/ia/casco.md «Tren tipo editable». */

/** el tren tipo del frente: {r: Map(fila → {s: día de inicio desde 0, d: días}), x: Set(filas quitadas), saved} */
function ctTtGet(fid){const st=KTR.get(fid),keys=new Set(ctRows(fid).map(r=>r.k));
  if(st&&st.tt&&st.tt.r){const r=new Map();for(const k of Object.keys(st.tt.r)){const v=st.tt.r[k];if(keys.has(k)&&v)r.set(k,{s:Math.max(0,Math.round(+v.s||0)),d:Math.max(1,Math.round(+v.d||1))})}
    return{r,x:new Set((st.tt.x||[]).filter(k=>keys.has(k)&&!r.has(k))),saved:true}}
  return{r:ctTtDerive(fid),x:new Set(),saved:false}}
/** sin guardar: lo escrito en el Tren. Por grupo de partidas (estructura, albañilería…), su nivel modelo es el primero donde ese grupo tiene
    algo; por fila, su primer sector ahí y su tramo que vale (`ctRep`: un día viejo sin cumplir no cuenta). Calculado, una fila nunca empieza
    antes que la de arriba (si se reescribió adelantada, queda junto con ella; a mano, en ✎ Tren tipo, sí se puede) */
function ctTtDerive(fid){const t=todayIso(),acts=ctLive().filter(y=>ctFrOfAct(y)===fid&&(y.days||[]).length),pis=y=>(csSecOf(S.amb.get(y.ambId))||{}).pisoId,r=new Map();
  const LV=ctSeq(fid),byG=new Map();for(const row of ctRows(fid)){const g=ctGrpOf(row);if(!byG.has(g))byG.set(g,[]);byG.get(g).push(row)}
  for(const rows of byG.values()){const ks=new Set(rows.map(x=>x.k)),A=acts.filter(y=>ks.has(ctKey(y))),has=new Set(A.map(pis)),M=LV.find(p=>has.has(p.id));if(!M)continue;const st=new Map();
    for(const row of rows){const L=A.filter(y=>ctKey(y)===row.k&&pis(y)===M.id);if(!L.length)continue;
      const a1=L.map(y=>S.amb.get(y.ambId)).sort((p,q)=>csAmbIdx(p)-csAmbIdx(q))[0];const rp=ctRep(L.filter(y=>y.ambId===a1.id),t);if(rp)st.set(row.k,rp)}
    let s0='';for(const v of st.values())if(!s0||v.st<s0)s0=v.st;let up=0;
    for(const row of rows){const v=st.get(row.k);if(!v)continue;const s=Math.max(up,wdist(s0,v.st));r.set(row.k,{s,d:Math.max(1,v.n)});up=s}}
  return r}
/** la fila de arriba en el tren tipo: la anterior que está en él (del mismo grupo de partidas) */
function ctTtUp(fid,T,k){const R=ctRows(fid),i=R.findIndex(r=>r.k===k);if(i<0)return'';const g=ctGrpOf(R[i]);
  for(let j=i-1;j>=0;j--){const r=R[j];if(!T.r.has(r.k))continue;const h=ctGrpOf(r);if(!g||!h||g===h)return r.k}return''}
/** a cada fila que está en el tren tipo: su duración (el sector escrito en Reprogramar conserva la suya) y su desfase con la de arriba */
function ctTtUse(fid,items,T){T=T||ctTtGet(fid);for(const it of items){if(it.drop)continue;const v=T.r.get(it.row.k);if(!v)continue;it.m=v.d;if(!it.fix)it.n=v.d;
  const up=ctTtUp(fid,T,it.row.k);if(up){it.upK=up;it.off=v.s-T.r.get(up).s}else{it.upK='';it.off=null}}}
/** «Desde» de Aplicar: los sectores del frente en orden; por defecto el primero que nadie del tren tipo empezó (ni hoy ni antes) */
function ctTtFrom(fid){const T=ctTtGet(fid),R=ctRows(fid),k0=(R.find(r=>T.r.has(r.k))||R[0]||{}).k,t=todayIso();const list=[];
  /* desde el nivel modelo (el primero donde el frente tiene algo): lo de abajo no es de este tren */
  const has=new Set(ctLive().filter(y=>ctFrOfAct(y)===fid&&(y.days||[]).length).map(y=>(csSecOf(S.amb.get(y.ambId))||{}).pisoId));const LV0=ctSeq(fid),mi=Math.max(0,LV0.findIndex(p=>has.has(p.id))),LV=LV0.slice(mi);
  const g=ctGrpOf(R.find(r=>r.k===k0))||'';const f0=LV.map(p=>ctSecs(p.id,g,fid)[0]).find(Boolean);for(let a=f0,i=0;a&&i<800;a=ctNextAmb(a,fid),i++)list.push(a);
  const ks=new Set([...T.r.keys()]);const began=new Set();for(const y of ctLive())if(ctFrOfAct(y)===fid&&ks.has(ctKey(y))&&(y.days||[]).some(d=>d<=t))began.add(y.ambId);
  const def=(list.find(a=>!began.has(a.id))||list[list.length-1]||{}).id||'';return{list,def}}
/** Aplicar el tren tipo desde cfg.from hasta cfg.to: por fila, lo cumplido y lo que está en curso se quedan; lo que sigue con su receta */
function ctTtItems(fid,cfg){const T=ctTtGet(fid),a0=S.amb.get(cfg.from),out={items:[],skip:[],warn:''};if(!a0){out.warn='Elige desde qué sector.';return out}
  const g0=(csSecOf(a0)||{}).grp||'',ws=ctWS(),t=todayIso(),LA=ctLevels(fid),o0=ctOrd(fid,a0);let to=LA.findIndex(p=>p.id===cfg.to);if(to<0)to=LA.length-1;
  let gap=cfg.gap==null?null:Math.max(0,Math.round(+cfg.gap||0));
  for(const row of ctRows(fid)){const inT=T.r.has(row.k),drop=T.x.has(row.k);if(!inT&&!drop)continue;const gr=ctGrpOf(row);if(gr&&g0&&gr!==g0){out.skip.push(row.name);continue}
    if(drop){out.items.push({row,a0,drop:true,fix:false,st:'',n:1,m:1,off:null,upK:''});continue}
    const L=wsRow(ws,fid,row.k).filter(y=>(y.days||[]).length);let cursor='',lc=null;
    for(const y of L){const a=S.amb.get(y.ambId);if(!a||((csSecOf(a)||{}).grp||'')!==g0||ctOrd(fid,a)>=o0)continue;for(const d of y.days)if(d>cursor){cursor=d;lc=a}}
    let cur=a0;for(let i=0;i<800&&cur;i++){const Yn=L.filter(y=>y.ambId===cur.id),D=Yn.flatMap(y=>y.days).sort();
      if(ctRunAt(Yn,t)){cursor=D[D.length-1];lc=cur}else if(ctDoneAt(Yn,t)){cursor=D.filter(d=>d<=t).pop();lc=cur}else break;
      const nx=ctNextAmb(cur,fid);cur=nx&&ctLvIdx(fid,nx)<=to?nx:null}
    if(!cur){out.skip.push(row.name);continue}
    if(gap==null)gap=cfg.gap=ctGapOf(fid,row.k,cur);let min=cursor?wshift(cursor,1):'';if(min&&gap&&lc&&ctLvIdx(fid,cur)!==ctLvIdx(fid,lc))min=wshift(min,gap);
    out.items.push({row,a0:cur,fix:false,st:'',min,n:1,m:1,off:null,stat:'',tipo:[],fut:L.filter(y=>y.ambId===cur.id).flatMap(y=>y.days).filter(d=>d>t).sort()[0]||''})}
  ctTtUse(fid,out.items,T);
  /* la primera fila (sin otra arriba) no se adelanta: empieza donde ya estaba ese sector, si estaba más adelante */
  for(const it of out.items)if(!it.drop&&!it.upK&&it.fut&&it.fut>(it.min||''))it.min=it.fut;if(!out.items.length)out.warn=T.r.size?'Ninguna actividad del tren tipo lleva ese sector.':'El tren tipo está vacío: ponle actividades con ✎ Tren tipo.';return out}

/* ---------- el modo «Tren tipo» ---------- */
const CTT={fid:null,r:null,x:null,o:null,ord:null,drag:null};
/** entra al modo (ocupa el lugar del Tren) */
function cttOpen(fid){if(!ctEd()){toast('Para cambiar el tren tipo entra a ✎ Programar.');return}const T=ctTtGet(fid);
  CTT.fid=fid;CTT.r=new Map([...T.r].map(([k,v])=>[k,{...v}]));CTT.x=new Set(T.x);CTT.o=new Map([...T.r].map(([k,v])=>[k,{...v}]));CTT.ord=ctRows(fid).map(r=>r.k);CTT.drag=null;
  CT.cur=CT.a=null;if(typeof closePop==='function')closePop();ctRedraw();const w=document.querySelector('#ctt');if(w)w.scrollIntoView({block:'start'})}
const cttDirty=()=>{if(!CTT.fid)return false;if(CTT.r.size!==CTT.o.size)return true;for(const[k,v]of CTT.r){const o=CTT.o.get(k);if(!o||o.s!==v.s||o.d!==v.d)return true}
  const st=KTR.get(CTT.fid),x0=new Set(((st&&st.tt&&st.tt.x)||[]));if(x0.size!==CTT.x.size||[...CTT.x].some(k=>!x0.has(k)))return true;return CTT.ord.join('|')!==ctRows(CTT.fid).map(r=>r.k).join('|')};
async function cttClose(ask){if(ask&&cttDirty()&&!(await uiAsk({title:'¿Salir sin guardar el tren tipo?',text:'Los cambios que hiciste aquí se pierden.',ok:'Salir sin guardar',cancel:'Seguir',tone:'warn'})))return;CTT.fid=null;CTT.drag=null;ctRedraw()}
/** filas en el orden del borrador (las que llegaron nuevas, al final) */
function cttRows(){const R=ctRows(CTT.fid),by=new Map(R.map(r=>[r.k,r]));CTT.ord=CTT.ord.filter(k=>by.has(k));for(const r of R)if(!CTT.ord.includes(r.k))CTT.ord.push(r.k);return CTT.ord.map(k=>by.get(k))}
/** guarda filas (orden) y tren tipo; devuelve la marca de tiempo */
function cttSave(){const fid=CTT.fid,t=NOW(),r={};for(const[k,v]of CTT.r)r[k]={s:v.s,d:v.d};const tt={r,x:[...CTT.x].filter(k=>!CTT.r.has(k)),t};
  ctRowsSave(fid,cttRows(),tt);CTT.o=new Map([...CTT.r].map(([k,v])=>[k,{...v}]));return t}
/** redibuja el modo al instante (no espera a requestRender: un toque en medio del redibujo se perdía) */
const cttRedraw=()=>{const el=document.getElementById('trw');if(el&&CTT.fid)cttRender(el);else ctRedraw()};
const cttDd=n=>`${n} día${n===1?'':'s'}`;
function cttRender(el){if(CTT.drag)return;const fid=CTT.fid,R=cttRows(),W=92;let N=10;for(const v of CTT.r.values())N=Math.max(N,v.s+v.d+3);N=Math.min(N,60);
  const hd=Array.from({length:N},(_,i)=>`<div class="cttd">Día ${i+1}</div>`).join('');
  const rowH=r=>{const v=CTT.r.get(r.k),o=CTT.o.get(r.k),x=CTT.x.has(r.k),ch=v&&(!o||o.s!==v.s||o.d!==v.d);const cells=Array.from({length:N},(_,i)=>`<div class="cttc" data-ttc="${i}"></div>`).join('');
    const bar=v?`<div class="cttb${ch?' ch':''}${o?'':' nw'}" data-ttb="${esc(r.k)}" style="left:${v.s*W+3}px;width:${v.d*W-6}px"><button type="button" class="cttpm" data-ttd="-" aria-label="Un día menos">−</button><b>${cttDd(v.d)}</b><button type="button" class="cttpm" data-ttd="+" aria-label="Un día más">+</button><i class="ctte" data-tte="1" aria-hidden="true"></i></div>`:'';
    const hint=!v?`<span class="ctth">${x?'✕ Quitada del tren tipo · toca un día para volver a ponerla':'No está en el tren tipo · toca un día para ponerla'}</span>`:'';
    return`<div class="cttr${v?'':' off'}${x?' del':''}" data-ttr="${esc(r.k)}"><div class="cttn"><button type="button" class="ib cttm" data-ttm="${esc(r.k)}" aria-label="Opciones de ${esc(r.name)}">☰</button><span title="${esc(r.name)}">${esc(r.name)}</span></div><div class="cttk" style="width:${N*W}px">${cells}${bar}${hint}</div></div>`};
  const n=CTT.r.size,dirty=cttDirty();
  const h=`<div class="ctt" id="ctt"><div class="ctthd"><h3>✎ Tren tipo · ${esc(ctFrName(fid))}</h3>
    <p class="note">Un sector modelo: cada actividad es una barra. <b>Arrastra la barra</b> para cambiar cuántos días después de la de arriba empieza; <b>estira su borde derecho</b> (o − / +) para cambiar cuántos días dura. ☰ sube, baja o quita la actividad. Lo pasado no cambia: el tren tipo se aplica a lo que viene, y lo usan ⇡ Proyectar y ⟳ Reprogramar.</p>
    <div class="csrow"><button type="button" class="ib" data-tta="add">＋ Agregar actividad</button><span class="mu">${n} actividad${n===1?'':'es'} en el tren tipo${dirty?' · <b>sin guardar</b>':''}</span><span style="flex:1"></span><button type="button" class="ib" data-tta="x">${dirty?'Cancelar':'Volver al Tren'}</button><button type="button" class="ib" data-tta="save"${dirty?'':' disabled'}>Guardar</button><button type="button" class="ib pri" data-tta="go"${n?'':' disabled'}>Aplicar a lo que viene…</button></div></div>
    <div class="cttw"><div class="cttg"><div class="cttr ctthr"><div class="cttn"></div><div class="cttk" style="width:${N*W}px">${hd}</div></div>${R.map(rowH).join('')}</div></div></div>`;
  if(el._tth!==h){const w=el.querySelector('.cttw'),sl=w?w.scrollLeft:0,st=w?w.scrollTop:0;el.innerHTML=h;el._tth=h;const n2=el.querySelector('.cttw');if(n2){n2.scrollLeft=sl;n2.scrollTop=st}}
  el._h='';if(!el._ttw){el._ttw=1;cttWire(el)}}
function cttMenu(b,k){const R=cttRows(),i=R.findIndex(r=>r.k===k),r=R[i];if(!r)return;const v=CTT.r.get(k);
  openPop(b,`<div class="ph">${esc(r.name)}</div>${i>0?'<button data-do="up">▲ Subir</button>':''}${i<R.length-1?'<button data-do="dn">▼ Bajar</button>':''}${v?'<button data-do="rm">✕ Quitar del tren tipo</button>':`<button data-do="in">＋ Poner en el tren tipo</button>${CTT.x.has(k)?'<button data-do="ux">No quitar lo que ya tiene programado</button>':''}`}`,
    {up:()=>{CTT.ord.splice(i,1);CTT.ord.splice(i-1,0,k);cttRedraw()},dn:()=>{CTT.ord.splice(i,1);CTT.ord.splice(i+1,0,k);cttRedraw()},
     rm:()=>{CTT.r.delete(k);if(CTT.o.has(k))CTT.x.add(k);cttRedraw()},in:()=>{cttPut(k,null);cttRedraw()},ux:()=>{CTT.x.delete(k);cttRedraw()}})}
/** pone la fila en el tren tipo (en el día i, o detrás de la de arriba) */
function cttPut(k,i){if(i==null){const R=cttRows(),j=R.findIndex(r=>r.k===k);let s=0;for(let q=j-1;q>=0;q--){const v=CTT.r.get(R[q].k);if(v){s=v.s;break}}i=s}CTT.r.set(k,{s:Math.max(0,i),d:1});CTT.x.delete(k)}
function cttAdd(b){ctPartidaPop(b,'Agregar actividad al tren tipo',r=>{const fid=CTT.fid,R=ctRows(fid),used=new Set(R.map(x=>x.k));
  if(r.cat&&used.has('c:'+r.cat)){const k='c:'+r.cat;if(!CTT.r.has(k))cttPut(k,null);toast(`«${r.name}» ya era una fila del Tren: quedó en el tren tipo`);cttRedraw();return}
  const k=r.cat?'c:'+r.cat:uid('r');R.push({k,...r});const T=KTR.get(fid);ctRowsSave(fid,R,T&&T.tt?T.tt:undefined);CTT.ord.push(k);
  let s=0;for(const v of CTT.r.values())s=Math.max(s,v.s);CTT.r.set(k,{s,d:1});toast(`«${r.name}» agregada al tren tipo: muévela al día que va`);cttRedraw()})}
async function cttGo(){const fid=CTT.fid;let t=0;if(cttDirty())t=cttSave();CTT.fid=null;ctRedraw();
  /* espera a que la base devuelva lo guardado (normalmente al instante) antes de calcular */
  for(let i=0;i<30&&t&&!(KTR.get(fid)&&KTR.get(fid).tt&&KTR.get(fid).tt.t===t);i++)await new Promise(z=>setTimeout(z,50));ctRpOpen(fid,'t',{})}
function cttWire(el){
  el.addEventListener('click',e=>{if(!CTT.fid||!e.target.closest('#ctt'))return;e.stopPropagation();/* el Tren (ctWire) no se entera */const t=e.target;if(CTT.moved&&t.closest('[data-ttb]')){CTT.moved=false;return}/* el clic que sigue a un arrastre, sobre la barra: no es − / + */CTT.moved=false;
    const a=t.closest('[data-tta]');if(a){const k=a.dataset.tta;if(k==='x')cttClose(true);else if(k==='save'){cttSave();toast('Tren tipo guardado. Para llevarlo al tren: «Aplicar a lo que viene…».');cttRedraw()}else if(k==='go')cttGo();else if(k==='add')cttAdd(a);return}
    const mb=t.closest('[data-ttm]');if(mb){cttMenu(mb,mb.dataset.ttm);return}
    const pm=t.closest('[data-ttd]');if(pm){const k=pm.closest('[data-ttb]').dataset.ttb,v=CTT.r.get(k);if(v){v.d=Math.max(1,Math.min(30,v.d+(pm.dataset.ttd==='+'?1:-1)));cttRedraw()}return}
    const c=t.closest('[data-ttc]');if(c&&!t.closest('[data-ttb]')){const k=c.closest('[data-ttr]').dataset.ttr;if(!CTT.r.has(k)){cttPut(k,+c.dataset.ttc);cttRedraw()}}},true);
  /* arrastrar la barra (mueve el inicio) o su borde derecho (cambia la duración), con el dedo o el mouse */
  el.addEventListener('pointerdown',e=>{if(!CTT.fid||e.button>0)return;const b=e.target.closest('[data-ttb]');if(!b)return;/* también desde − / +: si el dedo se mueve es arrastrar; si no, es el botón */const k=b.dataset.ttb,v=CTT.r.get(k);if(!v)return;
    const c=el.querySelector('.cttc'),W=c?c.offsetWidth:64;CTT.drag={k,b,x0:e.clientX,s0:v.s,d0:v.d,W,rs:!!e.target.closest('[data-tte]'),id:e.pointerId,mv:false};DRAGGING=true;e.preventDefault();e.stopPropagation()},true);
  el.addEventListener('pointermove',e=>{const D=CTT.drag;if(!D||e.pointerId!==D.id)return;const dx=e.clientX-D.x0;if(!D.mv&&Math.abs(dx)<6)return;if(!D.mv){try{D.b.setPointerCapture(D.id)}catch(x){}}/* se captura recién al moverse: un toque en − / + sigue siendo de su botón */D.mv=true;const n=Math.round(dx/D.W);
    if(D.rs){D.d=Math.max(1,Math.min(30,D.d0+n));D.b.style.width=(D.d*D.W-6)+'px';D.b.querySelector('b').textContent=cttDd(D.d)}else{D.s=Math.max(0,Math.min(59,D.s0+n));D.b.style.left=(D.s*D.W+3)+'px'}
    D.b.classList.add('ch','drg');e.preventDefault()},true);
  const end=e=>{const D=CTT.drag;if(!D||e.pointerId!==D.id)return;CTT.drag=null;DRAGGING=false;if(D.mv){const v=CTT.r.get(D.k);if(v){if(D.rs)v.d=D.d;else v.s=D.s}CTT.moved=true;setTimeout(()=>{CTT.moved=false},350);cttRedraw()}/* sin arrastre no se redibuja: el clic en − / + llega a su botón */};
  el.addEventListener('pointerup',end,true);el.addEventListener('pointercancel',end,true)}
