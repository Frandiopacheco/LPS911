"use strict";
/* Casco › Lookahead › Tren › Tren libre (18-12-2026, con el dueño): un tren de trabajo SIN sectorización en planos (sardineles, pavimentos,
   muros, cualquier cosa). Por dentro es una zona general (`pisos {zg:true, tl:true}`, un sector `F` «Tramos» y un ambiente por sector o
   tramo), así que usa el mismo motor del Tren: tren tipo, ⟳ Reprogramar y ⇡ Proyectar. No depende de ningún frente con plano ni lo empuja.
   Se crea y se edita desde el Tren mismo (no hace falta Configuración): «＋ Tren libre» al final de la tabla y el menú ⋯ de su encabezado.
   Nombres de los sectores: S1…, T1…, Sector 1…, Tramo 1… o escritos uno por línea. Actividades: del catálogo o libres, con la opción de
   agregarlas al catálogo (`mcat {grp:'S', tl:true}`) para que la próxima vez salgan como sugerencia. Algoritmo aprobado por el dueño en
   diagrama de flujo. */
const TL_PAT=[{k:'S',l:'S1, S2, S3…',n:i=>'S'+i},{k:'T',l:'T1, T2, T3…',n:i=>'T'+i},{k:'Sector',l:'Sector 1, Sector 2…',n:i=>'Sector '+i},{k:'Tramo',l:'Tramo 1, Tramo 2…',n:i=>'Tramo '+i},{k:'',l:'Escribirlos'}];
const TL_N=[2,3,4,5,6,8,10];
/** código corto de un sector a partir de su nombre: S3 → S3, Sector 3 → S3, Tramo 12 → T12, Muro norte → MN; sin repetir los de `used` */
function tlCode(name,used){const s=String(name||'').trim();let c;
  if(/^[A-Za-z]{1,3}\d+$/.test(s))c=s.toUpperCase();
  else{const W=s.split(/\s+/).filter(Boolean);c=W.map(w=>/^\d+$/.test(w)?w:w[0]).join('').toUpperCase().replace(/[^A-Z0-9ÁÉÍÓÚÑ]/g,'').slice(0,5)||'S'}
  let out=c,i=2;while(used&&used.has(out))out=c+'-'+(i++);if(used)used.add(out);return out}
const tlNames=(p,n)=>{const P=TL_PAT.find(x=>x.k===p);return P&&P.n?Array.from({length:n},(_,i)=>P.n(i+1)):[]};
/** el patrón de una lista de nombres (para sugerir cómo seguir la numeración al agregar sectores) */
const tlPatOf=L=>{for(const P of TL_PAT)if(P.n&&L.length&&L.every((x,i)=>x===P.n(i+1)))return P.k;return null};
const tlIs=fid=>{const z=ctZG(fid);return!!z};
/** sectores (ambientes) de un tren libre, en orden */
const tlSecs=z=>{const s=[...S.sec.values()].filter(x=>x.pisoId===z.id);return ctSecs(z.id,'',('z:'+z.id)).filter(a=>s.some(x=>x.id===a.sectorId))};

/* ---------- crear ---------- */
let TLD=null;
function tlNew(){if(!ctEd()){toast('Para crear un tren libre entra a ✎ Programar.');return}TLD={nm:'',n:4,p:'S',list:tlNames('S',4).join('\n')};tlDraw()}
function tlDraw(){const d=TLD;if(!d)return;const L=d.list.split('\n').map(x=>x.trim()).filter(Boolean);const used=new Set();
  lqModal(`<div class="lqtop"><b>＋ Tren libre</b><button class="kx" data-lqx aria-label="Cerrar">×</button></div>
   <p class="note">Un tren de trabajo sin sectorización en planos. Se programa igual que los frentes (tren tipo, Reprogramar, Proyectar), pero no depende de ellos.</p>
   <label class="tlf">Nombre<input class="tin" id="tlnm" value="${esc(d.nm)}" placeholder="Ej.: Sardineles, Pavimentos, Muros" autocomplete="off"></label>
   <div class="tlf tlh"><span class="tlfl">¿Cuántos sectores?</span><span class="seg" role="group" aria-label="Cuántos sectores">${TL_N.map(n=>`<button type="button" data-tln="${n}" class="${d.p&&d.n===n?'on':''}">${n}</button>`).join('')}</span><input class="tin tlnn" id="tlnx" type="number" min="1" max="60" value="${d.n}" aria-label="Otro número"></div>
   <div class="tlf"><span>Nombres</span><span class="seg tlpat" role="group" aria-label="Cómo se llaman">${TL_PAT.map(P=>`<button type="button" data-tlp="${esc(P.k)}" class="${d.p===P.k?'on':''}">${esc(P.l)}</button>`).join('')}</span></div>
   <label class="tlf">Sectores <small class="mu">(uno por línea; puedes cambiarlos)</small><textarea class="tin tlta" id="tlls" rows="6">${esc(d.list)}</textarea></label>
   <div class="tlpv">${L.map(x=>(c=>`<span class="chip">${esc(c)}${c!==x?` <small>${esc(x)}</small>`:''}</span>`)(tlCode(x,used))).join('')||'<span class="mu">Sin sectores todavía.</span>'}</div>
   <div class="lqbtns"><button class="ib" data-lqx>Cancelar</button><button class="ib pri" id="tlok"${L.length?'':' disabled'}>Crear tren libre</button></div>`,
  e=>{const t=e.target;const nb=t.closest('[data-tln]');if(nb){tlSync();TLD.n=+nb.dataset.tln;if(TLD.p)TLD.list=tlNames(TLD.p,TLD.n).join('\n');tlDraw();return}
    const pb=t.closest('[data-tlp]');if(pb){tlSync();TLD.p=pb.dataset.tlp;if(TLD.p)TLD.list=tlNames(TLD.p,TLD.n).join('\n');tlDraw();return}
    if(t.closest('#tlok')){tlSync();tlCreate()}},
  e=>{const t=e.target;if(t.id==='tlnx'){tlSync();TLD.n=Math.max(1,Math.min(60,Math.round(+t.value||1)));if(TLD.p)TLD.list=tlNames(TLD.p,TLD.n).join('\n');tlDraw()}
    else if(t.id==='tlls'){tlSync();const L=TLD.list.split('\n').map(x=>x.trim()).filter(Boolean);TLD.p=tlPatOf(L)||'';TLD.n=L.length||TLD.n;tlDraw()}
    else if(t.id==='tlnm')tlSync()});
  const f=document.getElementById(d.nm?'tlls':'tlnm');if(f&&!d._f){d._f=1;setTimeout(()=>f.focus(),30)}}
function tlSync(){if(!TLD)return;const nm=document.getElementById('tlnm'),ls=document.getElementById('tlls');if(nm)TLD.nm=nm.value;if(ls)TLD.list=ls.value}
function tlCreate(){const d=TLD;const name=String(d.nm||'').trim();if(!name){toast('Escribe el nombre del tren libre.');const f=document.getElementById('tlnm');if(f)f.focus();return}
  const L=d.list.split('\n').map(x=>x.trim()).filter(Boolean);if(!L.length){toast('Escribe al menos un sector.');return}
  const id=uid('z'),code=csLvAbbr(name),used=new Set();
  const ops=[op('pisos',id,{name,code,zg:true,tl:true,order:pisos().length}),op('sectors',id+'-f',{pisoId:id,code:'F',name:'Tramos',grp:'S',order:2})];
  L.forEach((x,i)=>ops.push(op('ambientes',id+'-f'+(i+1),{sectorId:id+'-f',code:tlCode(x,used),name:x,order:i+1})));
  lqClose();TLD=null;apply(ops,`Tren libre «${name}» creado`,()=>{requestRender();setTimeout(()=>{const h=document.querySelector(`tr.ctfrh[data-ctf="z:${id}"]`);if(h)h.scrollIntoView({block:'center'})},120)});
  toast(`Tren libre «${name}» creado con ${L.length} sector${L.length===1?'':'es'}: agrega sus actividades con ⋯ › + Fila`)}

/* ---------- editar (menú ⋯ del encabezado) ---------- */
async function tlRename(fid){const z=ctZG(fid);if(!z)return;const n=await uiAsk({title:'Nombre del tren libre',input:{label:'Nombre',value:z.name,required:true},ok:'Guardar'});
  const nm=n&&String(n).trim();if(!nm||nm===z.name)return;const o={...strip(z),name:nm};apply([op('pisos',z.id,o)],`Tren libre renombrado: «${nm}»`)}
let TLE=null;
function tlEdit(fid){const z=ctZG(fid);if(!z)return;const L=tlSecs(z);TLE={fid,z,L:L.map(a=>({id:a.id,name:a.name||a.code,code:a.code}))};tleDraw()}
function tleDraw(){const E=TLE;if(!E)return;const nm=E.L.map(x=>x.name),p=tlPatOf(nm);
  lqModal(`<div class="lqtop"><b>Sectores de ${esc(E.z.name)}</b><button class="kx" data-lqx aria-label="Cerrar">×</button></div>
   <p class="note">Cambia el nombre, el orden, agrega o quita sectores. Un sector que se quita se archiva con lo que tenía programado (se recupera con Deshacer o en la Papelera).</p>
   <div class="tlel">${E.L.map((x,i)=>`<div class="tler"><span class="tci">${i+1}</span><input class="tin" data-tle="${i}" value="${esc(x.name)}" aria-label="Sector ${i+1}"><button type="button" class="ab" data-tlu="${i}"${i?'':' disabled'} aria-label="Subir">▲</button><button type="button" class="ab" data-tld="${i}"${i<E.L.length-1?'':' disabled'} aria-label="Bajar">▼</button><button type="button" class="ab" data-tlx="${i}" aria-label="Quitar ${esc(x.name)}">×</button></div>`).join('')}</div>
   <div class="csrow"><button type="button" class="ib" data-tla="1">＋ Sector${p?` (${esc(TL_PAT.find(P=>P.k===p).n(E.L.length+1))})`:''}</button>${p?`<button type="button" class="ib" data-tla="2">＋ 2 más</button><button type="button" class="ib" data-tla="4">＋ 4 más</button>`:''}</div>
   <div class="lqbtns"><button class="ib" data-lqx>Cancelar</button><button class="ib pri" id="tleok">Guardar</button></div>`,
  e=>{const t=e.target;const g=(a)=>{const b=t.closest('['+a+']');return b?+b.getAttribute(a):null};tleSync();let i;
    if((i=g('data-tlu'))!=null&&i>0){const L=E.L;[L[i-1],L[i]]=[L[i],L[i-1]];tleDraw();return}
    if((i=g('data-tld'))!=null&&i<E.L.length-1){const L=E.L;[L[i+1],L[i]]=[L[i],L[i+1]];tleDraw();return}
    if((i=g('data-tlx'))!=null){E.L.splice(i,1);tleDraw();return}
    if((i=g('data-tla'))!=null){const P=TL_PAT.find(P=>P.k===p);for(let j=0;j<i;j++)E.L.push({id:null,name:P&&P.n?P.n(E.L.length+1):'Sector '+(E.L.length+1)});tleDraw();return}
    if(t.closest('#tleok'))tleSave()},
  ()=>tleSync())}
function tleSync(){if(!TLE)return;document.querySelectorAll('[data-tle]').forEach(el=>{const x=TLE.L[+el.dataset.tle];if(x)x.name=el.value})}
async function tleSave(){const E=TLE;if(!E)return;const L=E.L.filter(x=>String(x.name).trim());if(!L.length){toast('El tren libre necesita al menos un sector. Para quitarlo entero: ⋯ › Archivar este tren libre.');return}
  const z=E.z,sid=z.id+'-f',old=tlSecs(z),keep=new Set(L.map(x=>x.id).filter(Boolean)),gone=old.filter(a=>!keep.has(a.id));
  const acts=ctLive().filter(y=>gone.some(a=>a.id===y.ambId));
  if(gone.length&&!(await uiAsk({title:`¿Quitar ${gone.length} sector${gone.length===1?'':'es'}?`,text:'Se archivan, con lo que tenían programado (se recuperan con Deshacer o en la Papelera).',list:gone.map(a=>`${a.code} · ${a.name||''}${acts.some(y=>y.ambId===a.id)?` (${acts.filter(y=>y.ambId===a.id).length} actividad(es))`:''}`),ok:'Quitar y guardar',tone:'warn'})))return;
  const ops=[],used=new Set(),nids=new Set();
  /* los códigos que no cambian se conservan (son los que ya están escritos en las celdas) */
  const fixed=new Map();L.forEach(x=>{if(!x.id)return;const a=S.amb.get(x.id);if(a&&(a.name||a.code)===String(x.name).trim()){fixed.set(x.id,a.code);used.add(a.code)}});
  L.forEach((x,i)=>{const name=String(x.name).trim();if(x.id){const a=S.amb.get(x.id);if(!a)return;const code=fixed.get(x.id)||tlCode(name,used);if(a.name!==name||a.code!==code||a.order!==i+1)ops.push(op('ambientes',a.id,{...strip(a),name,code,order:i+1}))}
    else{let k=1;while(S.amb.has(sid+k)||ARCH.amb.has(sid+k)||nids.has(sid+k))k++;const nid=sid+k;nids.add(nid);ops.push(op('ambientes',nid,{sectorId:sid,code:tlCode(name,used),name,order:i+1}))}});
  for(const y of acts){const a=arc('acts',y.id);if(a)ops.push(a)}
  for(const a of gone){const o=arc('ambientes',a.id);if(o)ops.push(o)}
  lqClose();TLE=null;if(!ops.length){toast('Sin cambios.');return}apply(ops,`Sectores de «${z.name}» actualizados`)}
async function tlArchive(fid){const z=ctZG(fid);if(!z)return;const A=tlSecs(z),acts=ctLive().filter(y=>A.some(a=>a.id===y.ambId));
  if(!(await uiAsk({title:`¿Archivar el tren libre «${z.name}»?`,text:'Se archiva con sus sectores y lo programado (se recupera con Deshacer o en la Papelera). No se borra nada.',list:[`${A.length} sector(es)`,`${acts.length} actividad(es)`],ok:'Archivar',tone:'warn'})))return;
  const ops=[];for(const y of acts){const o=arc('acts',y.id);if(o)ops.push(o)}for(const a of A){const o=arc('ambientes',a.id);if(o)ops.push(o)}
  for(const s of[...S.sec.values()].filter(s=>s.pisoId===z.id)){const o=arc('sectors',s.id);if(o)ops.push(o)}{const o=arc('pisos',z.id);if(o)ops.push(o)}
  apply(ops,`Tren libre «${z.name}» archivado`)}

/* ---------- actividades: «¿Agregar al catálogo?» ---------- */
/** nombre escrito que no está en el catálogo: preguntar si se agrega (así sale como sugerencia la próxima vez). Devuelve el id del catálogo o null */
async function tlCatAsk(name,fid){const k=mnk(name);const c=csCats().find(c=>mnk(c.name)===k||(c.al||[]).includes(k));if(c)return c.id;
  if(!csEd())return null;
  const ok=await uiAsk({title:`«${name}» no está en el catálogo`,text:'Si la agregas al catálogo de casco, la próxima vez saldrá como sugerencia (también en otros trenes libres). Su ejecutor, unidad y rendimiento se completan en Configuración › Casco o en «Nombre y ejecutor…».',ok:'Agregar al catálogo',cancel:'Solo en esta fila',tone:'info'});
  if(!ok)return null;const id=uid('k'),tr=Math.max(0,...csCats().map(c=>+c.tr||0))+1,z=!!ctZG(fid);
  const doc={ref:id,name,grp:z?'S':'E',tr,off:0,dur:1,cl:'t',al:[k],ord:tr,by:me.email,t:NOW()};if(z)doc.tl=true;
  try{await fcol('mcat').doc(id).set(doc);MX.cat.set(id,{id,...doc});toast(`«${name}» agregada al catálogo`);return id}catch(e){toast('No se pudo agregar al catálogo: '+(e&&e.code||e));return null}}

/* ---------- «Mover a tren libre…» (desde «Actividades sueltas» u otro bloque) ---------- */
function tlMoveRows(anchor,fid,k){const T=ctBlocks().filter(b=>b!==fid&&tlIs(b));
  if(!T.length){toast('Todavía no hay trenes libres: créalo con «＋ Tren libre» al final de la tabla.');return}
  openPop(anchor,`<div class="ph">Mover a tren libre</div>${T.map(b=>`<button data-do="mv" data-b="${esc(b)}">${esc(ctFrName(b))}</button>`).join('')}<p class="ptx">La fila pasa vacía al tren libre; lo que tenía programado aquí se archiva.</p>`,
    {mv:o=>{const multi=CT.rfr===fid&&CT.rows.size>1&&CT.rows.has(fid+'|'+k);if(!multi)ctRowPick(fid,k);const{sel}=ctRowSel();const R=ctRows(o.b),have=new Set(R.map(r=>r.k));
      for(const r of sel)if(!have.has(r.k))R.push({k:r.k,name:r.name,sc:r.sc||'',cat:r.cat||null});ctRowsSave(o.b,R);ctRowDel()}})}
