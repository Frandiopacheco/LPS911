"use strict";
/* LPS 911 · Módulo Casco › Lookahead › Tren (27-10-2026, decidido con el dueño; docs/ia/casco.md «Tren en el Lookahead»).
   El tren se arma y se edita aquí como una hoja de Excel: un bloque de filas por frente de trabajo (cs_kfr), cada fila una partida y
   cada celda un día con chips «T3·S2» (techo/piso · sector). Se escribe en la celda («S1», «T3 S1», «3S1»; Enter guarda y pasa al día
   siguiente), se selecciona arrastrando, Supr borra, Ctrl+C/X/V copia, corta y pega, Alt+← → mueve, el bloque seleccionado se arrastra,
   la esquina ■ rellena en serie (S1, S2… y el nivel siguiente) y el clic derecho abre el menú de la celda o de la fila.
   «Proyectar» continúa la serie de cada fila desde el nivel modelo hasta el nivel elegido.
   El «tren tipo» se arma aquí mismo (09-12-2026, decidido con el dueño; ya no hay ventana ni vista aparte): es lo escrito en el primer
   sector del nivel modelo, a mano o con «Cargar secuencia típica» / «Copiar el tren de otro frente», y «⇡ Proyectar» lo lleva al resto.
   El sistema solo restringe lo que protege la medición: hoy y lo pasado (solo el administrador), lo archivado (nunca se borra).
   Las filas (orden, nombre, ejecutor) se guardan por frente en cs_ktr/{frente} {rows:[{k,name,sc,cat}]}; una actividad pertenece a
   una fila por acts.trw (filas agregadas o pegadas) o, si no lo tiene, por su partida del catálogo o su nombre. */
const KTR=new Map();let ktrSub=null;
function csKtrEnsure(){if(ktrSub||!db||!CS())return;ktrSub=fcol('ktr').onSnapshot(sn=>{KTR.clear();sn.docs.forEach(d=>KTR.set(d.id,{...d.data(),id:d.id}));if(U.tab==='look')requestRender()},()=>{});
  unsubs.push(()=>{if(ktrSub)ktrSub();ktrSub=null;KTR.clear()})}
/* cur/a: celda activa y ancla de la selección {fid,ri,di} (ri: fila en ctRows(fid), di: columna en CT.days); rows: filas seleccionadas desde su nombre */
const CT={tsel:'',lp:null,lpDone:false,pt:'',cur:null,a:null,mk:new Map(),mkf:'',rows:new Set(),rfr:'',clip:null,rclip:null,days:[],drag:null,ed:null,hid:new Set()};
const ctEd=()=>typeof csEd==='function'&&csEd()&&(typeof LKED==='undefined'||!!LKED);
/** frente de un grupo de sectores: sectors.fr; sin frente asignado, el único frente o «la obra» ('_') */
function ctFrOfSec(s){if(!s)return'_';if(isZG(S.pis.get(s.pisoId)))return'z:'+s.pisoId;if(s.fr&&KFR.has(s.fr))return s.fr;const F=csFrs();return F.length===1?F[0].id:'_'}
/* zona general (11-11-2026): su propio bloque en el tren ('z:' + id), con sus frentes sueltos; no es un nivel de ningún frente */
const ctZG=fid=>String(fid).startsWith('z:')?S.pis.get(fid.slice(2))||null:null;
const ctFrOfAct=x=>ctFrOfSec(csSecOf(S.amb.get(x.ambId)));
const ctFrName=fid=>ctZG(fid)?ctZG(fid).name:fid==='_'?(csFrs().length?'Sin frente':'Obra'):((KFR.get(fid)||{}).name||'Frente');
const ctFrColor=fid=>fid==='_'?'#888780':((KFR.get(fid)||{}).color||'#888780');
/** clave de fila de una actividad */
function ctKey(x){if(x.trw)return x.trw;const c=csCatOf(x);return c?'c:'+c.id:'n:'+mnk(x.name)+'|'+(x.sc||'')}
const ctLive=()=>[...S.act.values()].filter(x=>!x._del&&!x.arch);
/** filas del frente: las guardadas (orden del ingeniero) o, si nunca se editaron, las del catálogo; al final las que solo existen por sus actividades */
function ctRows(fid){const st=KTR.get(fid);let R=st&&Array.isArray(st.rows)?st.rows.map(r=>({...r})):csCats().map(c=>({k:'c:'+c.id,name:c.name,sc:c.sc||'',cat:c.id}));
  const have=new Set(R.map(r=>r.k));const extra=new Map();
  for(const x of ctLive()){if(ctFrOfAct(x)!==fid)continue;const k=ctKey(x);if(have.has(k)||extra.has(k))continue;const c=csCatOf(x);extra.set(k,{k,name:x.name||'(sin nombre)',sc:x.sc||'',cat:c?c.id:null,_tr:c?(c.tr??999):999})}
  return R.concat([...extra.values()].sort((a,b)=>a._tr-b._tr||a.name.localeCompare(b.name)).map(r=>{delete r._tr;return r}))}
function ctRowsSave(fid,rows){return fcol('ktr').doc(fid).set({rows:rows.map(r=>({k:r.k,name:r.name||'',sc:r.sc||'',cat:r.cat||null})),by:me.email,t:NOW()}).catch(e=>toast('No se pudo guardar las filas: '+(e&&e.code||e)))}
/** bloques del tren: los frentes con niveles o actividades, y «Obra»/«Sin frente» si hay actividades fuera de un frente */
function ctBlocks(){const F=csFrs().map(f=>f.id);const used=new Set(ctLive().map(ctFrOfAct));const out=F.slice();if(used.has('_')||!F.length)out.push('_');
  for(const z of pisos().filter(isZG))if(used.has('z:'+z.id)||csAmbs(z.id,'S').length)out.push('z:'+z.id);return out}
/** sectores de un nivel para un grupo dentro del frente, en orden */
function ctSecs(pid,g,fid){const out=[];for(const s of S.sec.values()){if(s.pisoId!==pid||(g&&s.grp!==g)||ctFrOfSec(s)!==fid)continue;for(const a of S.amb.values())if(a.sectorId===s.id&&!a.fus)out.push(a)}return out.sort((a,b)=>{const sa=S.sec.get(a.sectorId),sb=S.sec.get(b.sectorId);return(sa.order||0)-(sb.order||0)||csAmbCmp(a,b)})}
const ctLevels=fid=>{const z=ctZG(fid);if(z)return[z];const f=KFR.get(fid);return f?csFrLv(f):niveles()};
/** la secuencia de niveles del frente, sin zonas generales (11-11-2026): una zona no es «el nivel siguiente» de nadie */
const ctSeq=fid=>ctLevels(fid).filter(p=>!isZG(p));
const ctGrpOf=r=>{const c=r&&r.cat?MX.cat.get(r.cat):null;return c&&c.grp?c.grp:''};
const ctTag=a=>{const s=csSecOf(a),p=S.pis.get(s&&s.pisoId);return`${csPisoTag(p,(s&&s.grp)||'')}·${a?a.code:'?'}`};
const ctLock=d=>d<=todayIso()&&!isAdmin;
const ctLvIdx=(fid,a)=>{const s=csSecOf(a);return s?ctLevels(fid).findIndex(p=>p.id===s.pisoId):-1};
/** sector siguiente en la serie: el siguiente del nivel (mismo grupo) o el primero del nivel siguiente que tenga sectores de ese grupo */
function ctNextAmb(a,fid){const s=csSecOf(a);if(!s)return null;const T=ctSecs(s.pisoId,s.grp,fid);const i=T.findIndex(z=>z.id===a.id);if(i>=0&&T[i+1])return T[i+1];
  if(isZG(S.pis.get(s.pisoId)))return null;const L=ctSeq(fid);const j=L.findIndex(p=>p.id===s.pisoId);for(let k=j+1;k<L.length;k++){const T2=ctSecs(L[k].id,s.grp,fid);if(T2.length)return T2[0]}return null}
/** sector equivalente de otro nivel o frente (mismo grupo y mismo número de orden) */
function ctMapAmb(ambId,dLv,fid){const a=S.amb.get(ambId),s=csSecOf(a);if(!a||!s)return null;const L=isZG(S.pis.get(s.pisoId))?[S.pis.get(s.pisoId)]:niveles();const i=L.findIndex(p=>p.id===s.pisoId)+dLv;if(i<0||i>=L.length)return null;
  if(!dLv&&ctFrOfSec(s)===fid)return ambId;const T=ctSecs(L[i].id,s.grp,fid);return T[csAmbIdx(a)]?T[csAmbIdx(a)].id:null}

/* ---------- conjunto de trabajo: todos los cambios de una acción van en un solo apply (un Deshacer) ---------- */
/* Filtros de la vista (10-12-2026, informe de uso del agente de ChatGPT): piso elegido arriba, subcontratistas de la leyenda, Sector y Buscar.
   **Lo que no se ve no se toca** (ya valía para el piso y la leyenda, `wsSee`): ahora también para Sector y Buscar, que filtran el Tren.
   Las operaciones del tren entero (Proyectar, Actualizar, Sincerar, correr filas) siguen trabajando sobre todo el frente y lo anuncian. */
function ctFilt(){const q=String(U.q||'').trim().toLowerCase();return{vset:new Set(visPisos().map(p=>p.id)),sec:U.sector||'',qs:q?q.split(/[,;]/).map(t=>t.trim()).filter(Boolean):[],rm:new Map()}}
const ctFOn=F=>!!(F.sec||F.qs.length);
/** Buscar coincide con la fila (su nombre o su ejecutor) */
function ctRowQ(F,fid,k){if(!F.qs.length)return true;const key=fid+'|'+k;if(F.rm.has(key))return F.rm.get(key);const r=ctRows(fid).find(x=>x.k===k);const t=r?(r.name+' '+(r.sc?conOf(r.sc).name:'')).toLowerCase():'';const v=F.qs.some(q=>t.includes(q));F.rm.set(key,v);return v}
/** ¿se ve esta actividad con los filtros puestos? (Buscar: por la fila o por el sector, p. ej. «A4» o «T3·A4») */
function ctVis(F,fid,k,x){if(!scOk(x.sc))return false;const a=S.amb.get(x.ambId),sx=csSecOf(a);if(!sx||!F.vset.has(sx.pisoId))return false;if(F.sec&&sx.id!==F.sec)return false;if(!F.qs.length||ctRowQ(F,fid,k))return true;const t=(ctTag(a)+' '+ctTag(a).replace('·',' ')+' '+(a.name||'')).toLowerCase();return F.qs.some(q=>t.includes(q))}
const ctHid=(fid,k)=>CT.hid.has(fid+'|'+k);
function ctWS(){const ws={byRow:new Map(),mod:new Map(),add:[],vs:new Set(visPisos().map(p=>p.id)),F:ctFilt()};for(const x of ctLive()){const key=ctFrOfAct(x)+'|'+ctKey(x);if(!ws.byRow.has(key))ws.byRow.set(key,[]);ws.byRow.get(key).push(x)}return ws}
const wsRow=(ws,fid,k)=>ws.byRow.get(fid+'|'+k)||[];
function wsMut(ws,fid,k,x){if(x._new)return x;if(ws.mod.has(x.id))return ws.mod.get(x.id);const m={...x,days:(x.days||[]).slice()};if(x.qty)m.qty={...x.qty};ws.mod.set(x.id,m);const L=wsRow(ws,fid,k);const i=L.indexOf(x);if(i>=0)L[i]=m;return m}
function wsDel(ws,fid,k,x,d){const m=wsMut(ws,fid,k,x);const q=m.qty&&m.qty[d];m.days=m.days.filter(y=>y!==d);if(m.qty)delete m.qty[d];return q}
function wsAdd(ws,fid,row,ambId,d,q){const L=wsRow(ws,fid,row.k);let x=L.find(y=>y.ambId===ambId&&(y.sc||'')===(row.sc||''))||L.find(y=>y.ambId===ambId);/* sector partido por ejecutor: el tramo del ejecutor de la fila */
  if(x){x=wsMut(ws,fid,row.k,x);if(!x.days.includes(d)){x.days.push(d);x.days.sort()}if(q!=null){x.qty=x.qty||{};x.qty[d]=(+x.qty[d]||0)+q}return x}
  const c=row.cat?MX.cat.get(row.cat):null;const a=S.amb.get(ambId);const mt=c&&a&&a.met&&a.met[c.id]>0?+a.met[c.id]:null;
  const o={_new:1,ambId,sc:row.sc||'',name:row.name,und:(c&&c.und)||'',days:[d],order:(c?(+c.tr||0):99)*10};if(!row.k.startsWith('c:')&&!row.k.startsWith('n:'))o.trw=row.k;if(mt){o.metrado=mt;o.mp=mt;o.qa=true}/* mp: el metrado del plano, para «Volver al metrado del plano» en la ficha */
  if(!ws.byRow.has(fid+'|'+row.k))ws.byRow.set(fid+'|'+row.k,L);L.push(o);ws.add.push(o);return o}
function wsOps(ws){const ops=[];
  for(const[id,m]of ws.mod){const x=S.act.get(id);if(!x)continue;if(!m.days.length){const a=arc('acts',id);if(a)ops.push(a);continue}
    if(m.days.join()===(x.days||[]).join()&&JSON.stringify(m.qty||null)===JSON.stringify(x.qty||null))continue;const o={...m};delete o.id;ops.push(op('acts',id,o))}
  for(const o of ws.add){if(!o.days.length)continue;const n={...o};delete n._new;if(n.metrado&&n.qa){const q={};n.days.forEach(d=>q[d]=Math.round(n.metrado/n.days.length*100)/100);n.qty=q}ops.push(op('acts',uid('a'),n))}
  return ops}
/** ¿se ve en la tabla? El mismo filtro del dibujo (nivel elegido arriba y ejecutores de la leyenda): lo que no se ve no se borra,
    no se corta ni se reescribe (auditoría 09-12-2026: Supr quitaba también los sectores de otro nivel ocultos por el filtro) */
function wsSee(ws,y){if(!scOk(y.sc))return false;const s=csSecOf(S.amb.get(y.ambId));return!!s&&ws.vs.has(s.pisoId)}
/** actividades visibles de la fila que tienen ese día (orden: nivel y sector) */
function wsCell(ws,fid,k,d){return wsRow(ws,fid,k).filter(y=>(y.days||[]).includes(d)&&ctVis(ws.F,fid,k,y)).sort((p,q)=>ctLvIdx(fid,S.amb.get(p.ambId))-ctLvIdx(fid,S.amb.get(q.ambId))||csAmbIdx(S.amb.get(p.ambId))-csAmbIdx(S.amb.get(q.ambId)))}
const LOCKMSG='Hoy y los días pasados solo los cambia el administrador.';

/* ---------- dibujo ---------- */
function csTrenRender(el,days){if(!el)return;if(!MX.ld.cat&&typeof ensureMcat==="function")ensureMcat();csKfrEnsure();csKtrEnsure();
  if(!csHasData()){el.innerHTML=`<div class="empty cstrempty"><b>Casco todavía no tiene niveles.</b><br>${isAdmin?'Créalos en Configuración › Casco o carga la obra de ejemplo.':'El administrador debe crearlos en Configuración › Casco.'}</div>`;el._h='';return}
  const today=todayIso(),F=ctFilt(),vset=F.vset,fon=ctFOn(F),ed=ctEd();CT.days=days.map(x=>x.d);CT.hid=new Set();
  const resN={};for(const r of S.res.values())if(r.status!=='lib'&&r.actId)resN[r.actId]=(resN[r.actId]||0)+1;
  const dc=(d,i)=>`d${isWork(d)?'':' nw'}${d===today?' td':''}${i===0?' w0':''}`;   /* w0: lunes, raya de inicio de semana */
  const LH='<span class="tci">Ítem</span><span class="pn">Partida</span><span class="ex">Subcontratista</span><span class="tcu">Und</span><span class="tcm">Metrado</span><span class="tcs">Saldo</span><span class="tcd">Días</span><span class="tcf">Inicio</span><span class="tcf">Fin</span>';
  const head=()=>{let h=`<thead><tr><th class="lab" rowspan="2"><div class="ctl">${LH}</div></th>`;const W=[];days.forEach(x=>{const w=W[W.length-1];if(w&&w.w===x.w)w.n++;else W.push({w:x.w,n:1,d:x.d,e:x.d})});days.forEach(x=>{W.find(w=>w.w===x.w).e=x.d});
    W.forEach(w=>h+=`<th class="cswk" colspan="${w.n}"><b>Sem ${w.w}</b>${w.n>3?` <small>${fmtD(w.d)} – ${fmtD(w.e)}</small>`:''}</th>`);h+='</tr><tr>';
    days.forEach(x=>{h+=`<th class="${dc(x.d,x.i)}" title="${isWork(x.d)?'':esc(nwReason(x.d))}"><span>${DL[x.i]}</span><b>${x.d.slice(8)}</b></th>`});return h+'</tr></thead>'};
  const exLab=sc=>{const c=conOf(sc);return sc?`<i class="ctsq" style="--c:${esc(c.color||'#888780')}"></i>${esc(c.name)}`:'<span class="mu">Sin ejecutor</span>'};
  /* color de la celda = el del SECTOR (su posición en el nivel, la paleta de Sectorización), no el del ejecutor: así el tren se lee en diagonal */
  const chip=(x,d)=>{const a=S.amb.get(x.ambId),c=csCatOf(x);const rc=d<=today?recOf(d,x.id):null;const st=rc?rc.status:'';const lst=c&&c.vac&&typeof libState==='function'?libState(x):'';
    const lm=lst==='lib'||lst==='libm'?'✓':lst==='pro'?'◷':lst==='obs'?'!':'';const cls=c&&c.ent?'ent':'ktsc';const ai=csAmbIdx(a);const col=CS_SCOL[ai%CS_SCOL.length];const sx=csSecOf(a),px=S.pis.get(sx&&sx.pisoId);const lt=csPisoTag(px,(sx&&sx.grp)||'');const nl=ai===0&&ctLvIdx(ctFrOfSec(sx),a)>0;
    return`<span class="csk ${cls}${c&&c.vac?' vac':''}${st==='ok'?' ok':st==='no'?' no':st==='partial'?' pa':''}${nl?' nlv':''}" style="--c:${esc(col)};--ci:${lum(col)>.6?'#111':'#fff'}" data-csa="${esc(x.id)}" data-d="${d}" title=""${esc((x.name||'')+' · '+ctTag(a)+(x.sc?' · '+conOf(x.sc).name:'')+(lst&&typeof LST!=='undefined'&&LST[lst]?' · Liberación: '+LST[lst].t:'')+(st?' · '+(st==='ok'?'Cumplido':st==='no'?'No cumplido':'Parcial'):''))}"><small>${c&&c.ent?'◆':''}${esc(lt)}</small><b>${esc(a?a.code:'?')}</b>${lm?`<i class="csl">${lm}</i>`:''}${resN[x.id]?'<i class="csr" aria-label="Restricción abierta">R</i>':''}</span>`};
  /* Und, Metrado, Saldo, Días, Inicio, Fin de la fila = suma de sus sectores (como las columnas de la Grilla) */
  const rowNums=(r,L)=>{const c=r.cat?MX.cat.get(r.cat):null;const U=new Set(L.map(y=>y.und||'').filter(Boolean));const und=U.size===1?[...U][0]:U.size?'':((c&&c.und)||'');let m=0,pr=0,hm=false;const D=new Set();
    for(const y of L){(y.days||[]).forEach(d=>D.add(d));if(+y.metrado>0&&U.size<=1){hm=true;m+=+y.metrado;for(const d in(y.qty||{}))pr+=+y.qty[d]||0}}
    const ds=[...D].sort(),sal=r2(m-pr);
    return`<span class="tcu">${esc(und)}</span><span class="tcm">${hm?fq(m):''}</span><span class="tcs${sal<0?' neg':''}" title="${hm?'Metrado que falta repartir en días':''}">${hm?(sal<0?'−'+fq(-sal):fq(sal)):''}</span><span class="tcd">${ds.length||''}</span><span class="tcf">${ds.length?fmtD(ds[0]):''}</span><span class="tcf">${ds.length?fmtD(ds[ds.length-1]):''}</span>`};
  let b='';const B=ctBlocks();
  for(const fid of B){const R=ctRows(fid);const byRow=new Map(R.map(r=>[r.k,[]]));
    let nAll=0;for(const x of ctLive()){if(ctFrOfAct(x)!==fid)continue;if((x.days||[]).length)nAll++;const k=ctKey(x);if(byRow.has(k)&&ctVis(F,fid,k,x))byRow.get(k).push(x)}
    const nAct=[...byRow.values()].reduce((n,L)=>n+L.length,0);if(!nAct&&fid==='_'&&csFrs().length)continue;
    /* con Buscar o Sector: solo las filas que tienen algo que mostrar (o cuyo nombre coincide con la búsqueda) */
    const hid=r=>fon&&!(byRow.get(r.k)||[]).length&&!(F.qs.length&&!F.sec&&ctRowQ(F,fid,r.k));const nVis=R.filter(r=>!hid(r)).length;
    b+=`<tr class="csgr ctfrh" data-ctf="${esc(fid)}"><td class="lab"><span class="ctfrn"><i class="csdot" style="--c:${esc(ctFrColor(fid))}"></i>${esc(ctFrName(fid))}<small class="ctfri">${fon?`${nVis} de ${R.length} partidas (filtro)`:`${R.length} partida${R.length===1?'':'s'}`} · ${nAct} actividad${nAct===1?'':'es'}</small>${ed&&!ctZG(fid)?`${nAll?'':`<button type="button" class="ib ctftt" data-ctsd="${esc(fid)}" title="Pone el primer sector de cada partida según la secuencia del catálogo, desde el día que elijas">Cargar secuencia típica</button>`}<button type="button" class="ib ctftt" data-ctpj="${esc(fid)}" title="Proyecta todas las filas de este frente: cada una continúa su serie (el sector siguiente y luego el nivel siguiente) desde lo escrito en el nivel modelo. Para proyectar solo unas filas: selecciónalas y clic derecho en una celda">⇡ Proyectar frente</button>`:''}${ed?`<button type="button" class="ctfrm" data-ctfm="${esc(fid)}" aria-label="Menú de ${esc(ctFrName(fid))}" title="Secuencia típica, copiar de otro frente, agregar o pegar filas">⋯</button>`:''}</span></td><td colspan="${days.length}"></td></tr>`;
    R.forEach((r,ri)=>{if(hid(r)){CT.hid.add(fid+'|'+r.k);return}const L=byRow.get(r.k)||[];const rs=CT.rows.has(fid+'|'+r.k);
      b+=`<tr class="${rs?'ctrs':''}" data-ctr="${esc(r.k)}" data-ctf="${esc(fid)}" data-ri="${ri}"><td class="lab${ed?' ctlab':''}" data-ctl="${esc(r.k)}" ${ed?'tabindex="0"':''}><div class="ctl"><span class="tci">${String(ri+1).padStart(2,'0')}</span><span class="pn" title="${esc(r.name)}">${esc(r.name)}</span><span class="ex">${exLab(r.sc)}</span>${rowNums(r,L)}</div></td>`;
      days.forEach((x,di)=>{const here=L.filter(y=>(y.days||[]).includes(x.d)).sort((p,q)=>{const pa=S.amb.get(p.ambId),qa=S.amb.get(q.ambId);return((S.pis.get((csSecOf(pa)||{}).pisoId)||{}).order||0)-((S.pis.get((csSecOf(qa)||{}).pisoId)||{}).order||0)||csAmbIdx(pa)-csAmbIdx(qa)});
        b+=`<td class="${dc(x.d,x.i)}${ed?' ctc':''}" data-d="${x.d}" data-di="${di}">${here.length?`<div class="csc">${here.map(y=>chip(y,x.d)).join('')}</div>`:''}</td>`});
      b+='</tr>'})}
  /* personal necesario por día (metrado ÷ rendimiento), casa y subcontratistas */
  let pc='',ps='';for(const x of days){let a=0,s=0;for(const y of ctLive()){if(!(y.days||[]).includes(x.d)||!scOk(y.sc))continue;const sx=csSecOf(S.amb.get(y.ambId));if(!sx||!vset.has(sx.pisoId))continue;const n=typeof persOf==='function'?persOf(y,x.d,persRend(y)):0;if(conOf(y.sc).casa)a+=n;else s+=n}
    pc+=`<td class="${dc(x.d,x.i)}">${a||''}</td>`;ps+=`<td class="${dc(x.d,x.i)}">${s||''}</td>`}
  b+=`<tr class="cssum"><td class="lab">Personal necesario · casa</td>${pc}</tr><tr class="cssum"><td class="lab">Personal necesario · SC</td>${ps}</tr>`;
  const h=`<div class="csbar ctbar" id="ctbar"></div>
    <div class="cstw" id="ctw"><table class="cstr${ed?' cted':''}">${head()}<tbody>${b}</tbody></table></div><p class="note cstn">${ed&&ctTouch()?'Toca una celda para elegirla y tócala otra vez para escribir el sector. Mantén presionada una celda (o el nombre de una fila) para correr días, proyectar, copiar o ver la ficha; lo mismo con «⋯ Más» en la barra de abajo. Con «☐ Seleccionar» eliges un bloque (primera celda y última) o varias filas sueltas. El cuadrito ■ de la esquina rellena en serie: arrástralo a la derecha.':ed?'Escribe el sector en la celda ('+esc(ctEjTxt(B))+') y Enter. Arrastra para seleccionar; Supr borra; Ctrl+C / Ctrl+X / Ctrl+V; Alt+← → adelanta o corre un día las filas seleccionadas (con todo lo que tienen después); arrastra la selección para llevarla a otro lado; la esquina ■ rellena en serie. Si vas atrasado o adelantado: escribe en su día el sector que de verdad toca, clic derecho en esa celda › «Actualizar … desde aquí» y lo pendiente se acomoda solo. Si cambió la forma de trabajar (un sector ahora dura más o entra una partida nueva): escribe un sector tal como se va a ejecutar, selecciona esas filas y clic derecho › «Sincerar … desde …». Solo se mueve o se proyecta lo que seleccionas: arrastra sobre las celdas, o elige filas por su nombre (Mayús+clic para un rango, Ctrl+clic para sumar) y haz clic derecho en una celda; clic derecho en el nombre: menú de la fila.':'Toca un chip para ver su ficha. Para editar, entra a ✎ Programar.'}</p>`;
  if(el._h!==h){const sc=el.querySelector('.cstw');const sl=sc?sc.scrollLeft:0,st=sc?sc.scrollTop:0;el.innerHTML=h;el._h=h;const n=el.querySelector('.cstw');if(n&&(sl||st)){n.scrollLeft=sl;n.scrollTop=st}else if(n){const td=n.querySelector('th.td'),lb=n.querySelector('th.lab');if(td)n.scrollLeft=Math.max(0,td.offsetLeft-(lb?lb.offsetWidth:260)-30)}/* hoy queda a la vista, junto a las columnas fijas (antes restaba 260 px de cuando eran angostas y hoy quedaba tapado) */
    if(n)n.addEventListener('scroll',ctEdPlace,{passive:true})}
  if(!el._ct){el._ct=1;ctWire(el)}
  {const wt=document.getElementById('wtoday');if(wt)wt.disabled=false}/* en el Tren «Hoy» siempre sirve: aunque la semana sea la actual, la tabla puede estar desplazada lejos */
  if(CT.go){const g=el.querySelector(`.cstw tbody td[data-d="${CT.go}"]`),n=el.querySelector('.cstw'),lb=el.querySelector('th.lab');if(g&&n){n.scrollLeft=Math.max(0,g.offsetLeft-(lb?lb.offsetWidth:260)-30);CT.go=null}}
  if(!ed){CT.cur=CT.a=null}ctPaint()}
/* ejecutores que comparten color con otro (nacían todos con el mismo): se propone darles uno propio, con Deshacer */
function ctConDup(){const seen=new Set(),out=[];for(const c of[...S.con.values()].sort((a,b)=>(a.name||'').localeCompare(b.name||''))){const k=String(c.color||'').toLowerCase();if(!k||seen.has(k))out.push(c);else seen.add(k)}return{out,seen}}
function ctConCols(){if(!canWrite)return;const{out,seen}=ctConDup();if(!out.length)return;const ops=out.map(c=>{const col=conFreeColor(seen);seen.add(col.toLowerCase());const o={...c,color:col};return op('contractors',c.id,o)});apply(ops,`Color propio para ${ops.length} ejecutor${ops.length===1?'':'es'}`,ctRedraw)}
function ctBarHtml0(ed){const nr=CT.rows.size,R=ctRect();
  const dupc=canWrite&&ctConDup().out.length?'<button type="button" class="ib" data-ctcol="1" title="Varios ejecutores tienen el mismo color. Luego puedes cambiarlos en Configuración › Subcontratistas">🎨 Dar un color distinto a cada ejecutor</button>':'';
  const leg=dupc;/* la leyenda de la celda salió (09-12-2026, el dueño: «no me gusta esta barra»): la barra solo aparece, flotando abajo, cuando hay algo seleccionado o copiado */
  if(!ed)return leg;
  if(nr)return`<b>${nr} fila${nr>1?'s':''}</b><button type="button" class="ib" data-ctra="ins" title="Insertar una fila debajo">Insertar debajo</button><button type="button" class="ib" data-ctra="copy" title="Ctrl+C: copia las filas con sus días">Copiar filas</button>${CT.rclip?'<button type="button" class="ib" data-ctra="paste" title="Ctrl+V: pega debajo de la selección">Pegar debajo</button>':''}<button type="button" class="ib" data-ctra="up">▲</button><button type="button" class="ib" data-ctra="dn">▼</button>${nr===1?'<button type="button" class="ib" data-ctra="ren">Nombre y ejecutor…</button>':''}<button type="button" class="ib" data-ctra="del">Eliminar</button><button type="button" class="ib" data-ctra="x">✕</button>`;
  if(CT.mk.size>1)return`<b>${CT.mk.size} filas marcadas</b><span class="note">Correr solo estas filas:</span>${[1,2,3,5].map(n=>`<button type="button" class="ib" data-ctmk="${n}" title="Cada fila marcada pasa ${n} día${n>1?'s':''} hábil${n>1?'es':''} desde su celda${n===1?' (Alt+→)':''}">+${n}</button>`).join('')}<button type="button" class="ib" data-ctmk="x" title="Esc">✕</button>`;
  const clip=CT.clip?`<span class="note">${CT.clip.cells.length} celda(s) ${CT.clip.cut?'cortadas':'copiadas'}: elige una celda y Ctrl+V.</span>`:CT.rclip?`<span class="note">${CT.rclip.rows.length} fila(s) copiadas.</span>`:'';
  if(R&&(R.r1>R.r0||R.d1>R.d0))return`<b>${(R.r1-R.r0+1)*(R.d1-R.d0+1)} celdas</b><button type="button" class="ib" data-cta="copy" title="Ctrl+C">Copiar</button><button type="button" class="ib" data-cta="cut" title="Ctrl+X">Cortar</button><button type="button" class="ib" data-cta="del" title="Supr">Borrar</button><button type="button" class="ib" data-cta="l" title="Adelanta esas filas un día: todo lo programado desde el primer día del bloque (Alt+←)">‹ 1 día</button><button type="button" class="ib" data-cta="r" title="Corre esas filas un día: todo lo programado desde el primer día del bloque (Alt+→)">1 día ›</button><button type="button" class="ib" data-cta="x" title="Esc">✕</button><span class="note">Clic derecho: más días, proyectar.</span>${clip}`;
  return leg+clip+(CT.clip||CT.rclip?'<button type="button" class="ib" data-cta="clr">Olvidar copia</button>':'')}
/* ---------- tablet (09-12-2026, pedido del dueño: «la vista Tren no está pensada para manejarla desde la tablet») ----------
   Sin clic derecho, Ctrl, Mayús ni teclado: mantener presionado abre el menú; «☐ Seleccionar» reemplaza a Mayús (Bloque: primer toque y último)
   y a Ctrl (Filas sueltas: cada toque marca la fila desde ese día; en el nombre de la fila, suma o quita); la barra de abajo queda siempre a mano. */
const ctTouch=()=>CT.pt?CT.pt!=='mouse':(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches);
function ctBarHtml(ed){const h=ctBarHtml0(ed);if(!ed||!ctTouch())return h;
  const sel=CT.tsel?`<span class="seg ctts" role="group" aria-label="Cómo seleccionar"><button type="button" class="${CT.tsel==='b'?'on':''}" data-cttm="b" title="Toca la primera celda y luego la última">Bloque</button><button type="button" class="${CT.tsel==='m'?'on':''}" data-cttm="m" title="Cada toque marca esa fila desde ese día; toca el nombre de una fila para sumarla">Filas sueltas</button></span><button type="button" class="ib" data-cttm="0">Listo</button>`
    :'<button type="button" class="ib" data-cttm="b" title="Para elegir varias celdas o varias filas con el dedo">☐ Seleccionar</button>';
  const c=CT.cur&&ctTd(CT.cur)?CT.cur:null,one=c&&!ctMulti()&&!(CT.mk.size>1)&&!CT.rows.size;
  const more=(one?'<button type="button" class="ib" data-ctt="ed" title="Escribir el sector en la celda">✎ Escribir</button>':'')+(one&&CT.clip?'<button type="button" class="ib" data-ctt="ps">Pegar</button>':'')+(one?'<button type="button" class="ib" data-cta="del">Borrar</button>':'')
    +(c&&!CT.rows.size?'<button type="button" class="ib pri" data-ctt="mn" title="Correr días, proyectar, copiar, ficha… (lo mismo que mantener presionada la celda)">⋯ Más</button>':'')
    +(CT.rows.size===1?'<button type="button" class="ib pri" data-ctt="rm">⋯ Más</button>':'');
  return`${sel}<span class="ctsep"></span>${h.replace('<span class="note">Clic derecho: más días, proyectar.</span>','')}${more}`}
/* mantener presionado (tablet): lo mismo que el clic derecho del mouse */
function ctLong(t){if(CT.lpDone)return;CT.lpDone=true;CT.lpEat=1;const p=CT.lp;if(p){clearTimeout(p.t);CT.lp=null;if(!t.isConnected){const n=document.elementFromPoint(p.x,p.y);if(n)t=n}}if(navigator.vibrate)try{navigator.vibrate(15)}catch(_){}ctCtx(t)}
const ctRedraw=()=>{const el=document.getElementById('trw');if(el)el._h='';requestRender()};

/* ---------- selección ---------- */
function ctRect(){const c=CT.cur;if(!c)return null;const a=CT.a&&CT.a.fid===c.fid?CT.a:c;return{fid:c.fid,r0:Math.min(a.ri,c.ri),r1:Math.max(a.ri,c.ri),d0:Math.min(a.di,c.di),d1:Math.max(a.di,c.di)}}
const ctTd=c=>c?document.querySelector(`#ctw tr[data-ctf="${CSS.escape(c.fid)}"][data-ri="${c.ri}"] td[data-di="${c.di}"]`):null;
function ctPaint(){const w=document.getElementById('ctw');if(!w)return;
  w.querySelectorAll('.ctin,.ctact,.ctfp,.ctmk').forEach(t=>t.classList.remove('ctin','ctact','ctfp','ctmk'));
  for(const[ri,di]of CT.mk){const td=ctTd({fid:CT.mkf,ri,di});if(td)td.classList.add('ctmk')}w.querySelectorAll('.ctfh').forEach(t=>t.remove());
  const R=ctRect();if(R&&!ctTd(CT.cur)){CT.cur=CT.a=null}
  else if(R){for(const tr of w.querySelectorAll(`tr[data-ctf="${CSS.escape(R.fid)}"][data-ri]`)){const ri=+tr.dataset.ri;if(ri<R.r0||ri>R.r1)continue;for(const td of tr.querySelectorAll('td.ctc')){const di=+td.dataset.di;if(di>=R.d0&&di<=R.d1)td.classList.add('ctin')}}
    ctTd(CT.cur).classList.add('ctact');const br=ctTd({fid:R.fid,ri:R.r1,di:R.d1});if(br&&!CT.drag)br.insertAdjacentHTML('beforeend','<i class="ctfh" data-ctfh="1" title="Arrastra a la derecha para rellenar en serie"></i>');
    if(CT.drag&&CT.drag.prev)for(const k of CT.drag.prev){const i=k.indexOf('|');const td=ctTd({fid:R.fid,ri:+k.slice(0,i),di:+k.slice(i+1)});if(td)td.classList.add('ctfp')}}
  const b=document.getElementById('ctbar');if(b){const h=ctBarHtml(ctEd());if(b._h!==h){b.innerHTML=h;b._h=h}}ctEdPlace()}
/* Ctrl+clic: marca celdas de varias filas (una por fila: el día desde el que esa fila se corre) para correrlas juntas (07-12-2026, pedido del dueño).
   La primera vez entra también la celda que ya estaba activa. Un clic normal o Esc las suelta. */
function ctMark(c){if(CT.mkf!==c.fid){CT.mk.clear();CT.mkf=c.fid}const u=CT.cur;if(!CT.mk.size&&u&&u.fid===c.fid&&!CT.a&&u.ri!==c.ri)CT.mk.set(u.ri,u.di);
  if(CT.mk.get(c.ri)===c.di)CT.mk.delete(c.ri);else CT.mk.set(c.ri,c.di);CT.cur={fid:c.fid,ri:c.ri,di:c.di};CT.a=null;if(CT.rows.size){CT.rows.clear();ctRedraw()}ctPaint()}
/** filas que corre «solo estas filas»: las marcadas con Ctrl+clic; si no, las del bloque seleccionado (desde su primer día); si no, la de la celda */
/** filas seleccionadas por su nombre que incluyen la celda activa (clic derecho en una celda de esas filas) */
function ctRowsSelAt(c){if(!c||!CT.rows.size||CT.rfr!==c.fid)return null;const R=ctRows(c.fid);const r=R[c.ri];if(!r||!CT.rows.has(c.fid+'|'+r.k))return null;return R.map((x,i)=>CT.rows.has(c.fid+'|'+x.k)?[i,c.di]:null).filter(Boolean)}
/** «la selección manda» (09-12-2026, decidido con el dueño): qué filas se mueven o proyectan y desde qué día cada una. Marcas de Ctrl+clic,
    filas elegidas por su nombre, el bloque seleccionado (desde su primera columna) o, sin selección, solo la fila de la celda. */
function ctShiftRows(){const c=CT.cur;if(!c)return[];if(CT.mk.size>1&&CT.mkf===c.fid)return[...CT.mk].sort((a,b)=>a[0]-b[0]);const RS=ctRowsSelAt(c);if(RS)return RS;const R=ctRect();if(R&&(R.r1>R.r0||R.d1>R.d0)){const L=[];for(let r=R.r0;r<=R.r1;r++)L.push([r,R.d0]);return L}return[[c.ri,c.di]]}
/** hay un bloque de varias celdas seleccionado (arrastrando o con Mayús), no marcas sueltas de Ctrl+clic */
const ctMulti=()=>{const R=ctRect();return!!R&&(R.r1>R.r0||R.d1>R.d0)&&!(CT.mk.size>1)};
function ctSelect(c,extend){CT.mk.clear();if(extend&&CT.cur&&CT.cur.fid===c.fid){if(!CT.a)CT.a=CT.cur;CT.cur=c}else{CT.cur=c;CT.a=null}if(CT.rows.size){CT.rows.clear();document.querySelectorAll('#ctw tr.ctrs').forEach(t=>t.classList.remove('ctrs'))}ctPaint()}
function ctScroll(){const td=ctTd(CT.cur);if(td&&td.scrollIntoView)td.scrollIntoView({block:'nearest',inline:'nearest'})}
const ctRowAt=(fid,ri)=>ctRows(fid)[ri];

/* ---------- escribir en la celda ---------- */
/** sectores que se pueden escribir en la fila: los de los niveles del frente (del grupo de la partida, si lo tiene) */
function ctCands(fid,row){const g=ctGrpOf(row);const out=[];for(const p of ctLevels(fid))for(const gg of(g?[g]:CSG_ORD))for(const a of ctSecs(p.id,gg,fid))out.push(a);return out}
const ctLvTags=a=>{const s=csSecOf(a),p=S.pis.get(s&&s.pisoId);const t=String(csPisoTag(p,(s&&s.grp)||'')).toUpperCase().replace(/\s/g,'');const n=t.replace(/\D/g,'');return n&&n!==t?[t,n]:[t]};
/** ejemplos con los códigos reales de la fila (o del primer frente con sectores): {codes, lv:'T3 A1', lvn:'3A1'}; codes vacío = sin sectores */
function ctEj(fid,row){const C=ctCands(fid,row);const codes=[...new Set(C.map(a=>String(a.code).toUpperCase()))];const a=C.find(x=>ctLvTags(x).length>1)||C[0];if(!a)return{codes,lv:'',lvn:''};const T=ctLvTags(a),c=String(a.code).toUpperCase();return{codes,lv:T[0]+' '+c,lvn:(T[1]||T[0])+c}}
function ctEjTxt(B){for(const f of B||[]){const e=ctEj(f,null);if(e.codes.length)return`${e.codes[0]}, ${e.lv} o ${e.lvn}`}return'S1, T3 S1 o 3S1'}
const ctEjList=e=>e.codes.slice(0,6).join(', ')+(e.codes.length>6?'…':'');
/** nivel de un sector escrito sin nivel: el del último chip a la izquierda en la fila (si el sector va antes que ese, el nivel siguiente); sin nada, el piso elegido arriba o el primero */
function ctLvFor(fid,row,code,ri,di,prev,C){const same=C.filter(a=>String(a.code).toUpperCase()===code);if(!same.length)return null;
  if(U.piso){const p=same.find(a=>(csSecOf(a)||{}).pisoId===U.piso);if(p)return p}/* con un piso elegido arriba, el código corto es de ese piso */
  const lvOf=a=>ctLvIdx(fid,a);const r0=ctLvSeq(fid,row,same,di,prev,lvOf);if(prev||!r0)return r0;
  /* si el sector que da la serie ya está programado en la fila, se está escribiendo dónde va de verdad (paso previo a «Actualizar desde aquí»):
     es el del nivel cuyo día queda más cerca (10-12-2026, reporte del dueño: «A3» escrito un par de días tarde, después de A4, se tomaba como el
     A3 del nivel siguiente y Actualizar calculaba un adelanto). Escribiendo un tren nuevo, ese sector no está programado y manda la serie. */
  const d=CT.days[di],L=wsRow(ctWS(),fid,row.k),dOf=a=>{const y=L.find(z=>z.ambId===a.id&&(z.days||[]).length);return y?Math.min(...y.days.map(x=>Math.abs(wdist(x,d)))):null};
  if(dOf(r0)==null)return r0;let best=r0,bd=dOf(r0);for(const a of same){const q=dOf(a);if(q!=null&&(q<bd||(q===bd&&lvOf(a)<lvOf(best)))){bd=q;best=a}}return best}
/** el nivel que sigue la serie de la fila: el del último chip a la izquierda (o el siguiente si ese sector ya pasó en ese nivel) */
function ctLvSeq(fid,row,same,di,prev,lvOf){
  let last=prev||null;if(!last){const ws=ctWS();for(let k=di-1;k>=0&&!last;k--){const L=wsCell(ws,fid,row.k,CT.days[k]);if(L.length)last=S.amb.get(L[L.length-1].ambId)}}
  if(!last){const p=U.piso&&same.find(a=>(csSecOf(a)||{}).pisoId===U.piso);return p||same.slice().sort((x,y)=>lvOf(x)-lvOf(y))[0]}
  const li=lvOf(last),sl=csSecOf(last);const at=l=>same.filter(a=>lvOf(a)===l)[0];
  const here=at(li);if(here&&(csSecOf(here)||{}).grp===(sl||{}).grp&&csAmbIdx(here)<csAmbIdx(last)){for(let l=li+1;l<ctLevels(fid).length;l++){const n=at(l);if(n)return n}return here}
  if(here)return here;for(let l=li+1;l<ctLevels(fid).length;l++){const n=at(l);if(n)return n}return same[0]}
/** interpreta lo escrito: «S1», «S1 S2», «T3 S1», «T3S1», «3S1», «T3·S1» → [amb] o {bad} */
function ctParse(txt,fid,row,ri,di){const C=ctCands(fid,row);const out=[];let lv=null,lvT='';
  const toks=String(txt||'').toUpperCase().replace(/·/g,' ').split(/[\s,;]+/).filter(Boolean);
  for(const t of toks){const lvHit=C.filter(a=>ctLvTags(a).includes(t));if(lvHit.length&&!C.some(a=>String(a.code).toUpperCase()===t)){lv=new Set(lvHit.map(a=>csSecOf(a).pisoId));lvT=t;continue}
    let hit=C.filter(a=>{const code=String(a.code).toUpperCase();return t.endsWith(code)&&t.length>code.length&&ctLvTags(a).includes(t.slice(0,t.length-code.length))});
    if(!hit.length&&lv)hit=C.filter(a=>String(a.code).toUpperCase()===t&&lv.has(csSecOf(a).pisoId));
    if(hit.length){out.push(hit[0]);continue}
    /* con el nivel escrito, el sector tiene que existir en ESE nivel (antes «T2 S2» caía en otro nivel que sí tenía S2) */
    if(lv&&C.some(a=>String(a.code).toUpperCase()===t))return{bad:(lvT+' '+t).trim(),out};
    if(C.some(a=>String(a.code).toUpperCase()===t)){const a=ctLvFor(fid,row,t,ri,di,out[out.length-1],C);if(a){out.push(a);continue}}
    return{bad:t,out}}
  /* un nivel solo, sin sector, no es «vaciar la celda» */
  if(lv&&!out.length&&toks.length)return{bad:toks[toks.length-1],out};
  return{out}}
function ctSugs(){const E=CT.ed;if(!E)return[];const row=ctRowAt(E.fid,E.ri);if(!row)return[];const v=E.inp.value.toUpperCase().replace(/·/g,' ');const last=(v.match(/[^\s,;]*$/)||[''])[0];const pre=v.slice(0,v.length-last.length);
  const C=ctCands(E.fid,row);const codes=[...new Set(C.map(a=>String(a.code).toUpperCase()))];const out=[];
  for(const code of codes){let lvp=null;if(last&&!code.startsWith(last)){for(let n=1;n<=last.length;n++){const lp=last.slice(0,n),sp=last.slice(n);if(code.startsWith(sp)&&C.some(a=>ctLvTags(a).includes(lp))){lvp=lp;break}}if(lvp==null)continue}
    const t=(pre+(lvp||'')+code).trim();const p=ctParse(t,E.fid,row,E.ri,E.di);const a=p.out[p.out.length-1];if(!p.bad&&a)out.push({t,a})}
  return out.slice(0,8)}
function ctEdit(ch){const c=CT.cur;if(!c||!ctEd())return;const d=CT.days[c.di];if(!isWork(d)){toast(nwReason(d)+': no es día laborable.');return}if(ctLock(d)){toast(LOCKMSG);return}
  const row=ctRowAt(c.fid,c.ri);if(!row)return;ctEdEnd();const ws=ctWS();const cur=wsCell(ws,c.fid,row.k,d);
  const inp=document.createElement('input');inp.className='ctedi qin';inp.autocomplete='off';inp.spellcheck=false;inp.setAttribute('aria-label',`Sector de ${row.name} el ${fmtD(d)}`);
  inp.value=ch!=null?ch:cur.map(y=>ctTag(S.amb.get(y.ambId)).replace('·',' ')).join(', ');document.body.appendChild(inp);
  const sg=document.createElement('div');sg.className='ctsug';document.body.appendChild(sg);
  CT.ed={...c,inp,sg,k:0,orig:inp.value};inp.addEventListener('input',()=>{CT.ed.k=0;ctSugDraw()});inp.addEventListener('keydown',ctEdKey);inp.addEventListener('blur',()=>setTimeout(()=>{if(CT.ed&&CT.ed.inp===inp)ctEdCommit(0)},120));
  ctEdPlace();inp.focus();if(ch==null)inp.select();ctSugDraw()}
function ctEdPlace(){const E=CT.ed;if(!E)return;const td=ctTd(E);if(!td){return}const r=td.getBoundingClientRect();E.inp.style.left=r.left+'px';E.inp.style.top=r.top+'px';E.inp.style.minWidth=Math.max(r.width,130)+'px';E.inp.style.height=r.height+'px';
  const h=E.sg.offsetHeight;const below=r.bottom+2;E.sg.style.left=Math.max(4,Math.min(r.left,innerWidth-E.sg.offsetWidth-6))+'px';E.sg.style.top=(below+h>innerHeight-4?Math.max(4,r.top-h-2):below)+'px'}
function ctSugDraw(){const E=CT.ed;if(!E)return;const L=ctSugs();E.k=Math.min(E.k,Math.max(0,L.length-1));const row=ctRowAt(E.fid,E.ri);const p=ctParse(E.inp.value,E.fid,row,E.ri,E.di);
  const ej=ctEj(E.fid,row);
  E.sg.innerHTML=L.map((o,i)=>`<button type="button" class="${i===E.k?'on':''}" data-ctsg="${i}"><span>${esc(o.t)}</span><b>→ ${esc(ctTag(o.a))}</b></button>`).join('')+
    `<div class="ctsh">${!ej.codes.length?'Esta partida no tiene sectores en este frente: revisa la Sectorización.':`${p.bad&&!L.length?`No reconozco «${esc(p.bad)}». Sectores de esta fila: <b>${esc(ctEjList(ej))}</b><br>`:''}Enter guarda y pasa al día siguiente · Esc cancela${E.inp.value?'':' · vacío + Enter borra'}<br>Otro nivel: escribe <b>${esc(ej.lv)}</b> o <b>${esc(ej.lvn)}</b>`}</div>`;
  E.sg._L=L;ctEdPlace()}
function ctEdKey(e){const E=CT.ed;if(!E)return;const L=E.sg._L||[];
  if(e.key==='ArrowDown'&&L.length){e.preventDefault();E.k=Math.min(L.length-1,E.k+1);ctSugDraw();return}
  if(e.key==='ArrowUp'&&L.length){e.preventDefault();E.k=Math.max(0,E.k-1);ctSugDraw();return}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ctEdEnd();ctPaint();return}
  if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();e.stopPropagation();ctEdCommit(e.shiftKey?-1:1)}}
/** guarda lo escrito en la celda: quita los sectores que ya no están y agrega los nuevos (un Deshacer); mv: columna a la que pasa */
function ctEdCommit(mv){const E=CT.ed;if(!E)return;const row=ctRowAt(E.fid,E.ri);const d=CT.days[E.di];const v=E.inp.value.trim();const L=E.sg._L||[];
  if(!row){ctEdEnd();return}
  let p=ctParse(v,E.fid,row,E.ri,E.di);if(p.bad&&L[E.k])p=ctParse(L[E.k].t,E.fid,row,E.ri,E.di);else if(!p.bad&&v&&L[E.k]&&!/\d$/.test(v))p=ctParse(L[E.k].t,E.fid,row,E.ri,E.di);
  if(p.bad){if(mv){const ej=ctEj(E.fid,row);toast(ej.codes.length?`No reconozco «${p.bad}». Los sectores de esta fila son: ${ctEjList(ej)}.`:`«${row.name}» no tiene sectores en este frente: revisa la Sectorización.`);return}ctEdEnd();ctPaint();return}
  const fid=E.fid;ctEdEnd();
  if(v!==E.orig){const ws=ctWS();const want=new Set(p.out.map(a=>a.id));
    /* se escribe dónde va de verdad un sector que ya estaba programado en otro día de la fila (paso previo a «Actualizar desde aquí»): lo que había en
       la celda se queda, para que Actualizar lo corra (10-12-2026, reporte del dueño: el sector que estaba ahí se borraba y desaparecía del tren) */
    const mov=p.out.length&&p.out.every(a=>wsRow(ws,fid,row.k).some(y=>y.ambId===a.id&&(y.days||[]).some(x=>x!==d))),kept=[];
    for(const y of wsCell(ws,fid,row.k,d))if(!want.has(y.ambId)){if(mov)kept.push(y);else wsDel(ws,fid,row.k,y,d)}
    for(const a of p.out)wsAdd(ws,fid,row,a.id,d);const ops=wsOps(ws);if(ops.length)apply(ops,`Tren: ${row.name} ${fmtD(d)}`);ctOutNote(p.out);
    if(mov&&kept.length&&ops.length)toast(`${kept.map(y=>ctTag(S.amb.get(y.ambId))).join(', ')} se ${kept.length>1?'quedan':'queda'} en la celda. Para correr el tren, ${ctTouch()?'mantén presionada':'clic derecho en'} la celda › «Actualizar … desde aquí»; si sobra, bórralo.`)}
  if(mv){let di=E.di;do{di+=mv}while(di>=0&&di<CT.days.length&&!isWork(CT.days[di]));if(di>=0&&di<CT.days.length){CT.cur={fid,ri:E.ri,di};CT.a=null}}
  ctPaint();ctScroll()}
/** avisa cuando lo guardado quedó en un piso que el filtro de arriba no muestra */
function ctOutNote(ambs){if(!U.piso)return;const o=ambs.filter(a=>a&&(csSecOf(a)||{}).pisoId!==U.piso);if(o.length)toast(`Guardado en ${o.map(ctTag).join(', ')}: no se ve porque arriba está elegido solo ${(S.pis.get(U.piso)||{}).name||'un piso'}.`)}
function ctEdEnd(){const E=CT.ed;if(!E)return;CT.ed=null;E.inp.remove();E.sg.remove();setTimeout(()=>{if(typeof flushDeferred==='function')flushDeferred()},0)}

/* ---------- borrar, copiar, cortar, pegar, mover ---------- */
function ctClear(){const R=ctRect();if(!R)return;const Rw=ctRows(R.fid);const ws=ctWS();let lk=0;
  for(let ri=R.r0;ri<=R.r1;ri++){const row=Rw[ri];if(!row)continue;for(let di=R.d0;di<=R.d1;di++){const d=CT.days[di];const L=wsCell(ws,R.fid,row.k,d);if(!L.length)continue;if(ctLock(d)){lk++;continue}L.forEach(y=>wsDel(ws,R.fid,row.k,y,d))}}
  if(lk)toast(LOCKMSG);const ops=wsOps(ws);if(ops.length)apply(ops,'Tren: borrar',()=>{if(!lk)toast('Borrado','Deshacer',undo)})}
function ctCopy(cut){const R=ctRect();if(!R)return;const Rw=ctRows(R.fid);const ws=ctWS();const cells=[];const d0=CT.days[R.d0];
  for(let ri=R.r0;ri<=R.r1;ri++){const row=Rw[ri];if(!row)continue;for(let di=R.d0;di<=R.d1;di++){const d=CT.days[di];for(const y of wsCell(ws,R.fid,row.k,d))cells.push({dr:ri-R.r0,off:wdist(d0,d),ambId:y.ambId,src:{k:row.k,d,id:y.id}})}}
  if(!cells.length){toast('No hay nada que copiar en la selección.');return}CT.clip={fid:R.fid,cells,cut:!!cut};CT.rclip=null;
  toast(`${cells.length} celda(s) ${cut?'cortadas':'copiadas'}: elige dónde pegar y Ctrl+V.`);ctPaint()}
/** pega lo copiado desde la celda activa (dLv: niveles hacia arriba; 1 = «en el nivel siguiente») */
function ctPaste(dLv){const C=CT.clip,c=CT.cur;if(!C||!c)return;const d=CT.days[c.di];if(!isWork(d)){toast(nwReason(d)+': no es día laborable.');return}
  const Rw=ctRows(c.fid);const ws=ctWS();let skip=0,lk=0,n=0;
  /* primero se ve qué celdas entran en el destino; al cortar, solo esas salen del origen (antes se quitaban todas aunque no cupieran)
     y, si la celda sigue en la misma actividad, se lleva su cantidad del día */
  const go=[];
  for(const x of C.cells){let row=Rw[c.ri+x.dr];if(row&&ctHid(c.fid,row.k))row=null;const amb=row?ctMapAmb(x.ambId,dLv||0,c.fid):null;if(!row||!amb){skip++;continue}const t=wshift(d,x.off);if(ctLock(t)){lk++;continue}if(!isWork(t)){skip++;continue}
    if(C.cut){const y=S.act.get(x.src.id);if(!y||y.arch||!(y.days||[]).includes(x.src.d)){skip++;continue}if(ctLock(x.src.d)){lk++;continue}}
    go.push({x,row,amb,t,q:null})}
  if(C.cut)for(const g of go){const z=wsRow(ws,C.fid,g.x.src.k).find(q=>q.id===g.x.src.id);if(z)g.q=wsDel(ws,C.fid,g.x.src.k,z,g.x.src.d)}
  for(const g of go){const Lg=wsRow(ws,c.fid,g.row.k);const tg=Lg.find(y=>y.ambId===g.amb&&(y.sc||'')===(g.row.sc||''))||Lg.find(y=>y.ambId===g.amb);wsAdd(ws,c.fid,g.row,g.amb,g.t,C.cut&&tg&&tg.id===g.x.src.id&&g.q!=null?+g.q:null);n++}
  if(!n){toast('Nada que pegar aquí'+(lk?' (días bloqueados)':skip?` (${skip} celda(s) fuera del frente o sin sector equivalente)`:''));return}
  const ops=wsOps(ws);
  /* el portapapeles, el cursor y el aviso solo cambian si el cambio se aplicó de verdad (el control de cierre puede frenarlo) */
  apply(ops,C.cut?'Tren: mover lo cortado':'Tren: pegar',()=>{if(C.cut)CT.clip=null;
  const dr=Math.max(...C.cells.map(x=>x.dr)),off=Math.max(...C.cells.map(x=>x.off));const de=CT.days.indexOf(wshift(d,off));CT.a={...c};CT.cur={fid:c.fid,ri:Math.min(Rw.length-1,c.ri+dr),di:de>=0?de:c.di};
  toast(`Pegado${skip||lk?` · ${skip+lk} celda(s) no entraron (fuera del frente, sin sector equivalente o en días bloqueados)`:''}`,'Deshacer',undo);ctPaint()})}
/** mueve el bloque seleccionado: dd días hábiles (Alt+← →) o, arrastrando, a otra columna (toD) y otra fila (dr) */
function ctMoveRect(dd,dr,toCol){const R=ctRect();if(!R)return false;const Rw=ctRows(R.fid);const ws=ctWS();const mv=[];dr=dr||0;
  for(let ri=R.r0;ri<=R.r1;ri++){const row=Rw[ri];if(!row)continue;for(let di=R.d0;di<=R.d1;di++){const d=CT.days[di];const L=wsCell(ws,R.fid,row.k,d);if(!L.length)continue;
    const t=toCol!=null?CT.days[di+toCol]:wshift(d,dd);const trow=Rw[ri+dr];if(!t||!trow||ctHid(R.fid,trow.k)){toast('No se puede mover fuera de la hoja.');return false}
    if(ctLock(d)||ctLock(t)){toast(LOCKMSG);return false}if(!isWork(t)){toast(`${fmtD(t)}: ${nwReason(t)}, no es día laborable.`);return false}L.forEach(y=>mv.push({row,trow,y,d,t}))}}
  if(!mv.length)return false;const q=mv.map(m=>wsDel(ws,R.fid,m.row.k,m.y,m.d));mv.forEach((m,i)=>wsAdd(ws,R.fid,m.trow,m.y.ambId,m.t,q[i]));
  const ops=wsOps(ws);if(!ops.length)return false;apply(ops,'Tren: mover');
  const sh=c=>{const t=toCol!=null?c.di+toCol:CT.days.indexOf(wshift(CT.days[c.di],dd));return{fid:c.fid,ri:c.ri+dr,di:t>=0?t:c.di}};CT.cur=sh(CT.cur);if(CT.a)CT.a=sh(CT.a);ctPaint();return true}
/** relleno en serie hacia la derecha hasta la columna toDi: cada fila sigue desde su último sector (S1, S2… y el nivel siguiente) con la misma duración por sector */
function ctFillPlan(toDi){const R=ctRect();const out=[];if(!R||toDi<=R.d1)return out;const Rw=ctRows(R.fid);const ws=ctWS();
  for(let ri=R.r0;ri<=R.r1;ri++){const row=Rw[ri];if(!row)continue;const seq=[];for(let di=R.d0;di<=R.d1;di++){if(!isWork(CT.days[di]))continue;const L=wsCell(ws,R.fid,row.k,CT.days[di]);seq.push(L.length?S.amb.get(L[L.length-1].ambId):null)}
    let k=seq.length-1;while(k>=0&&!seq[k])k--;if(k<0)continue;let cur=seq[k],run=1;while(k-run>=0&&seq[k-run]&&seq[k-run].id===cur.id)run++;let rep=run;
    for(let di=R.d1+1;di<=toDi;di++){if(!isWork(CT.days[di]))continue;if(wsCell(ws,R.fid,row.k,CT.days[di]).length){if(!out.stop||di<out.stop)out.stop=di;break}/* solo días libres: se detiene en el primero que ya tiene algo (antes encimaba un 2.º sector en cada día, 09-12-2026) */
      if(rep>=run){cur=ctNextAmb(cur,R.fid);rep=0;if(!cur)break}rep++;out.push({ri,di,row,amb:cur})}}
  return out}
function ctFillDo(toDi){const P=ctFillPlan(toDi);const stop=P.stop!=null?`${fmtD(CT.days[P.stop])} ya tiene programado: el relleno en serie solo llena días libres.`:'';
  if(!P.length){toast(stop||'No hay más sectores para seguir la serie: ese es el último sector del último nivel del frente.');return}toDi=Math.max(...P.map(p=>p.di));const R=ctRect();const ws=ctWS();let lk=0;for(const p of P){const d=CT.days[p.di];if(ctLock(d)){lk++;continue}wsAdd(ws,R.fid,p.row,p.amb.id,d)}
  const ops=wsOps(ws);if(ops.length)apply(ops,'Tren: rellenar en serie');CT.cur={...CT.cur,di:toDi};if(!CT.a)CT.a={fid:R.fid,ri:R.r0,di:R.d0};if(CT.a.ri===CT.cur.ri)CT.cur.ri=R.r1;
  toast(`Relleno en serie: ${P.length-lk} celda(s)${lk?` · ${lk} en días bloqueados no entraron`:''}${stop?` · se detuvo: ${stop}`:''}`,'Deshacer',undo);ctPaint()}

/* ---------- filas ---------- */
function ctRowSel(){const fid=CT.rfr;const R=ctRows(fid);const sel=R.filter(r=>CT.rows.has(fid+'|'+r.k));return{fid,R,sel}}
function ctRowActs(fid,k){return ctLive().filter(y=>ctKey(y)===k&&ctFrOfAct(y)===fid)}
function ctPartidaPop(anchor,title,cb){const cats=csCats();
  openPop(anchor,`<div class="ph">${esc(title)}</div><div class="ctpick ctpickw">${cats.map(c=>`<button type="button" data-do="cat" data-c="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div><hr><button data-do="other">Otra (escribir el nombre)…</button>`,
    {cat:o=>{const c=MX.cat.get(o.c);if(c)cb({name:c.name,sc:c.sc||'',cat:c.id})},other:async()=>{const n=await uiAsk({title,input:{label:'Nombre de la fila',required:true},ok:'Agregar'});if(n&&String(n).trim())cb({name:String(n).trim(),sc:'',cat:null})}})}
/** inserta una fila nueva junto a refK (debajo, o arriba con above); sin refK, al final */
function ctRowInsert(anchor,fid,refK,above){ctPartidaPop(anchor,above?'Nueva fila arriba':'Nueva fila',r=>{const R=ctRows(fid);const used=new Set(R.map(x=>x.k));const k=r.cat&&!used.has('c:'+r.cat)?'c:'+r.cat:uid('r');
  const i=refK?R.findIndex(x=>x.k===refK):R.length-1;R.splice(above?Math.max(0,i):i+1,0,{k,...r});ctRowsSave(fid,R);CT.rows.clear();toast(`Fila «${r.name}» agregada`)})}
const ctClipRows=(fid,rows)=>({fid,rows:rows.map(r=>({row:{...r},acts:ctRowActs(fid,r.k).map(y=>({ambId:y.ambId,days:(y.days||[]).slice(),und:y.und||'',metrado:y.metrado,sc:y.sc}))}))});
function ctRowCopy(){const{fid,sel}=ctRowSel();if(!sel.length)return;CT.rclip=ctClipRows(fid,sel);CT.clip=null;
  toast(`${sel.length} fila(s) copiadas con sus días: elige dónde pegarlas.`);ctRedraw()}
function ctRowPaste(fid,afterK,clip){const C=clip||CT.rclip;if(!C)return;const R=ctRows(fid);let i=afterK?R.findIndex(x=>x.k===afterK):R.length-1;const ops=[];let skip=0;const t=todayIso();
  for(const it of C.rows){const k=uid('r');const row={...it.row,k};R.splice(++i,0,row);
    for(const a of it.acts){const amb=fid===C.fid?a.ambId:ctMapAmb(a.ambId,0,fid);const ds=a.days.filter(d=>d>t||isAdmin);if(!amb||!ds.length){skip++;continue}
      const o={ambId:amb,sc:a.sc||row.sc||'',name:row.name,und:a.und,days:ds,order:99,trw:k};if(a.metrado>0){o.metrado=a.metrado;o.qa=true;const q={};ds.forEach(d=>q[d]=Math.round(a.metrado/ds.length*100)/100);o.qty=q}ops.push(op('acts',uid('a'),o))}}
  ctRowsSave(fid,R);if(ops.length)apply(ops,`Tren: pegar ${C.rows.length} fila(s)`);CT.rows.clear();const nk=new Set(R.slice(i-C.rows.length+1,i+1).map(r=>r.k));const un=()=>{if(ops.length)undo();ctRowsDrop(fid,nk)};
  toast(`${C.rows.length} fila(s) ${clip?'duplicada(s)':'pegadas'}${skip?` · ${skip} actividad(es) no entraron (días pasados o sin sector equivalente)`:''}`,'Deshacer',un)}
/** quita filas recién creadas (Deshacer de duplicar o pegar filas): solo las que quedaron sin días */
function ctRowsDrop(fid,ks){const used=new Set(ctLive().filter(y=>ctFrOfAct(y)===fid&&(y.days||[]).length).map(ctKey));const R=ctRows(fid).filter(r=>!ks.has(r.k)||used.has(r.k));ctRowsSave(fid,R);ctRedraw()}
function ctRowDup(fid,k,withDays){const R=ctRows(fid);const r=R.find(x=>x.k===k);if(!r)return;
  if(withDays){ctRowPaste(fid,k,ctClipRows(fid,[r]));return}const nk=uid('r');R.splice(R.indexOf(r)+1,0,{...r,k:nk});ctRowsSave(fid,R);toast('Fila duplicada vacía','Deshacer',()=>ctRowsDrop(fid,new Set([nk])))}
function ctRowMove(d){const{fid,R,sel}=ctRowSel();if(!sel.length)return;const ks=new Set(sel.map(r=>r.k));
  if(d<0){for(let i=1;i<R.length;i++)if(ks.has(R[i].k)&&!ks.has(R[i-1].k))[R[i-1],R[i]]=[R[i],R[i-1]]}else{for(let i=R.length-2;i>=0;i--)if(ks.has(R[i].k)&&!ks.has(R[i+1].k))[R[i],R[i+1]]=[R[i+1],R[i]]}
  ctRowsSave(fid,R)}
async function ctRowDel(){const{fid,R,sel}=ctRowSel();if(!sel.length)return;const t=todayIso();const ops=[];let hist=0;
  for(const r of sel)for(const y of ctRowActs(fid,r.k)){const past=(y.days||[]).filter(d=>d<=t);if(past.length&&!isAdmin){hist++;const o={...y,days:past};delete o.id;ops.push(op('acts',y.id,o))}else{const a=arc('acts',y.id);if(a)ops.push(a)}}
  if(!(await uiAsk({title:`¿Eliminar ${sel.length} fila(s)?`,text:'Sus actividades se archivan (se recuperan con Deshacer o en la Papelera).',list:[...sel.map(r=>r.name),...(hist?[`${hist} actividad(es) con días pasados: se conservan esos días (solo el administrador borra historia)`]:[])],ok:'Eliminar',tone:'warn'})))return;
  const keep=new Set(hist?sel.filter(r=>ctRowActs(fid,r.k).some(y=>(y.days||[]).some(d=>d<=t))).map(r=>r.k):[]);
  /* las filas se quitan solo si las actividades se archivaron de verdad (el control de cierre puede frenar el cambio) */
  const fin=()=>{const ks=new Set(sel.map(r=>r.k));ctRowsSave(fid,ctRows(fid).filter(r=>!ks.has(r.k)||keep.has(r.k)));CT.rows.clear();toast('Filas eliminadas',ops.length?'Deshacer':null,ops.length?undo:null);requestRender()};
  if(ops.length)apply(ops,`Tren: eliminar ${sel.length} fila(s)`,fin);else fin()}
function ctRowRen(anchor){const{fid,R,sel}=ctRowSel();const r=sel[0];if(!r)return;const cons=[...S.con.values()].sort((a,b)=>a.name.localeCompare(b.name));
  openPop(anchor,`<div class="ph">${esc(r.name)}</div><label class="ptx">Nombre<input class="tin" id="ctrn" value="${esc(r.name)}"></label><label class="ptx">Ejecutor<select class="tin" id="ctrs"><option value="">Sin ejecutor</option>${cons.map(c=>`<option value="${c.id}"${c.id===r.sc?' selected':''}>${esc(c.name)}${c.casa?' (casa)':''}</option>`).join('')}</select></label><p class="ptx">El ejecutor se aplica a los días futuros de la fila; los pasados conservan el suyo.</p><button data-do="ok">Guardar</button>`,
    {ok:()=>{const nm=(document.getElementById('ctrn')||{}).value,sc=(document.getElementById('ctrs')||{}).value;const name=String(nm||'').trim()||r.name;const t=todayIso();const ops=[];
      for(const y of ctRowActs(fid,r.k)){const fut=(y.days||[]).filter(d=>d>t),past=(y.days||[]).filter(d=>d<=t);const o={...y,name};delete o.id;
        if(sc!==(y.sc||'')&&fut.length){if(past.length){/* se parte en dos: cada tramo se lleva SUS cantidades y su parte del metrado (antes ambos quedaban con el total) */
            const mt=+y.metrado||0,hq=!!(y.qty&&Object.keys(y.qty).length);const sub=D=>{const q={};D.forEach(d=>{if(y.qty[d]!=null)q[d]=y.qty[d]});return q};
            const mPast=hq?r2(past.reduce((s,d)=>s+(+y.qty[d]||0),0)):r2(mt*past.length/(past.length+fut.length));
            o.days=past;if(hq)o.qty=sub(past);if(mt>0)o.metrado=Math.min(mt,mPast);const mp0=y.mp!=null&&mt>0?+y.mp:null;if(mp0!=null)o.mp=r2(mp0*o.metrado/mt);ops.push(op('acts',y.id,o));
            const n={...o,days:fut,sc,trw:y.trw||undefined,spl:y.id};if(!n.trw)delete n.trw;if(hq)n.qty=sub(fut);if(mt>0)n.metrado=r2(Math.max(0,mt-o.metrado));if(mp0!=null)n.mp=r2(Math.max(0,mp0-o.mp));ops.push(op('acts',uid('a'),n))}else{o.sc=sc;ops.push(op('acts',y.id,o))}}
        else ops.push(op('acts',y.id,o))}
      /* la fila deja de depender del nombre o la partida: todas sus actividades se anclan con trw */
      const nk=r.k.startsWith('c:')||r.k.startsWith('n:')?uid('r'):r.k;ops.forEach(o=>{if(o.after)o.after.trw=nk});
      /* sobre las filas de AHORA, no las de cuando se abrió el formulario (otro editor pudo agregar una mientras tanto) */
      const fin=()=>{const Rn=ctRows(fid).filter(z=>z.k!==nk||z.k===r.k);const i=Rn.findIndex(z=>z.k===r.k);if(i>=0)Rn.splice(i,1,{...Rn[i],k:nk,name,sc});else Rn.push({...r,k:nk,name,sc});ctRowsSave(fid,Rn);CT.rows.clear();requestRender()};
      if(ops.length)apply(ops,`Tren: fila «${name}»`,fin);else fin()}})}
function ctRowPick(fid,k){CT.cur=CT.a=null;if(CT.rfr!==fid){CT.rows.clear();CT.rfr=fid}CT.rows=new Set([fid+'|'+k])}

/* ---------- menús (clic derecho y ⋯ del frente) ---------- */
function ctRowMenu(anchor,fid,k){const R=ctRows(fid);const r=R.find(x=>x.k===k);if(!r)return;
  openPop(anchor,`<div class="ph">${esc(r.name)}</div><button data-do="up">Insertar fila arriba</button><button data-do="dn">Insertar fila abajo</button><button data-do="dupd">Duplicar con sus días</button><button data-do="dupv">Duplicar vacía</button>${CT.rclip?'<button data-do="paste">Pegar filas debajo</button>':''}<hr><button data-do="ren">Nombre y ejecutor…</button><button data-do="mu">Subir</button><button data-do="md">Bajar</button><hr><button data-do="del">Eliminar fila…</button>`,
    {up:()=>ctRowInsert(anchor,fid,k,true),dn:()=>ctRowInsert(anchor,fid,k,false),dupd:()=>ctRowDup(fid,k,true),dupv:()=>ctRowDup(fid,k,false),paste:()=>ctRowPaste(fid,k),
     ren:()=>{ctRowPick(fid,k);ctRowRen(anchor)},mu:()=>{ctRowPick(fid,k);ctRowMove(-1)},md:()=>{ctRowPick(fid,k);ctRowMove(1)},del:()=>{ctRowPick(fid,k);ctRowDel()}})}
/* Mover las filas elegidas (07-12-2026 «Correr el tren»; 09-12-2026 «la selección manda», decidido con el dueño): en cada fila de L, todo lo
   programado desde su día en adelante pasa n días hábiles después (n>0) o antes (n<0, adelantar). Solo esas filas: ya no se arrastra «la partida
   y las de abajo» ni «todo el tren». No se mueven los días anteriores ni los que ya tienen registro de campo. Hacia atrás no se monta sobre lo
   que se queda en la fila (`block`). `dates` (Map clave de fila → día) reemplaza a L cuando el día no está en la ventana visible. */
function ctShiftPlan(fid,L,n,dates){const R=ctRows(fid);const kd=dates||new Map();if(!dates)for(const[ri,di]of L){const r=R[ri];if(r)kd.set(r.k,CT.days[di])}const ops=[];let nd=0,keep=0,block='';
  const stay=new Map(),tg=[];const st=k=>{if(!stay.has(k))stay.set(k,new Set());return stay.get(k)};
  for(const x of ctLive()){if(ctFrOfAct(x)!==fid)continue;const k=ctKey(x);const d0=kd.get(k);if(!d0)continue;const D=x.days||[];
    const mv=new Map();for(const d of D){if(d<d0){st(k).add(d);continue}const rc=recOf(d,x.id);if(rc&&rc.status&&!rc._prop){keep++;st(k).add(d);continue}mv.set(d,wshift(d,n))}
    if(!mv.size)continue;const o={...x};delete o.id;o.days=[...new Set(D.map(d=>mv.get(d)||d))].sort();
    if(x.qty){const q={};for(const d in x.qty){const t=mv.get(d)||d;q[t]=r2((+q[t]||0)+(+x.qty[d]||0))}o.qty=q}
    for(const t of mv.values())tg.push([k,t]);nd+=mv.size;ops.push(op('acts',x.id,o))}
  if(n<0)for(const[k,t]of tg){if(ctLock(t)){block='No se puede adelantar hasta hoy o antes: '+LOCKMSG;break}if(stay.has(k)&&stay.get(k).has(t)){const r=R.find(z=>z.k===k);block=`No hay espacio para adelantar: «${r?r.name:'la fila'}» ya tiene programado el ${fmtD(t)}.`;break}}
  return{ops,nd,keep,rows:kd.size,block}}
/** filas sin seleccionar que quedan entre las seleccionadas y tienen algo programado desde ese día: aviso, no bloqueo */
function ctGapRows(fid,L){if(L.length<2)return[];const R=ctRows(fid);const sel=new Set(L.map(x=>x[0]));const lo=Math.min(...sel),hi=Math.max(...sel);const d0=CT.days[Math.min(...L.map(x=>x[1]))];const out=[];
  for(let i=lo+1;i<hi;i++){if(sel.has(i)||!R[i])continue;if(ctLive().some(y=>ctFrOfAct(y)===fid&&ctKey(y)===R[i].k&&(y.days||[]).some(d=>d>=d0)))out.push(R[i].name)}return out}
/* Sin ventana para escribir los días (07-12-2026, el dueño: «muy anticuado, debería ser más ágil»): se corre al toque desde el menú (−2 −1 +1 +2 +3 +5),
   la barra del bloque (‹ 1 día · 1 día ›) o Alt+← / Alt+→. Queda en ↶. Solo pregunta si es tan grande que no se podrá deshacer. */
/** guardado en bloque de «correr el tren» (más de 450 actividades, sin ↶). Auditoría 09-12-2026: escribe solo días y cantidades (no pisa
    el nombre, el metrado ni el ejecutor que otra persona cambió), salta las actividades que alguien movió desde que se armó el plan, pasa
    por el control de plan publicado (lo llama ctShift) y, si un lote falla, devuelve los lotes ya guardados a como estaban. */
async function ctBatchMove(ops){const same=(c,b)=>(c.days||[]).join()===((b||{}).days||[]).join()&&canon(c.qty||null)===canon((b||{}).qty||null);
  const live=ops.filter(o=>{const c=S.act.get(o.id);return c&&!c.arch&&same(c,o.before)});const DEL=firebase.firestore.FieldValue.delete();
  const up=(b,o,v)=>b.update(fcol('acts').doc(o.id),{days:(v&&v.days)||[],qty:(v&&v.qty)||DEL});const done=[];
  try{for(let i=0;i<live.length;i+=400){const L=live.slice(i,i+400);const b=db.batch();L.forEach(o=>up(b,o,o.after));await b.commit();done.push(L)}}
  catch(e){let back=true;for(const L of done){try{const b=db.batch();L.forEach(o=>up(b,o,o.before));await b.commit()}catch(x){back=false}}
    const err=new Error(String(e&&e.code||e&&e.message||e));err.back=back;err.saved=back?0:done.reduce((s,L)=>s+L.length,0);throw err}
  return{n:live.length,skip:ops.length-live.length}}
async function ctShift(n){const c=CT.cur;if(!c||!ctEd())return;n=Math.max(-60,Math.min(60,parseInt(n,10)||0));if(!n)return;const fid=c.fid;if(!ctRowAt(fid,c.ri))return;
  const L=ctShiftRows();if(L.some(([,di])=>ctLock(CT.days[di]))){toast(LOCKMSG);return}
  const dmin=CT.days[Math.min(...L.map(x=>x[1]))],one=L.every(x=>x[1]===L[0][1]);
  const P=ctShiftPlan(fid,L,n);if(P.block){toast(P.block);return}if(!P.ops.length){toast('No hay nada programado desde ese día en '+(L.length>1?'esas filas.':'esa fila.'));return}
  const a=Math.abs(n),big=P.ops.length>450,dn=`${a} día${a>1?'s':''}`,vb=n>0?['corridas','corrida','Correr']:['adelantadas','adelantada','Adelantar'],msg=`${L.length>1?L.length+' filas '+vb[0]:'Fila '+vb[1]} ${dn}${one?' desde el '+fmtD(dmin):''}: ${P.ops.length} actividad${P.ops.length>1?'es':''}${P.keep?` (${P.keep} día${P.keep>1?'s':''} con registro de campo se quedaron)`:''}`;
  if(big){if(!await uiAsk({title:`${vb[2]} ${dn}`,list:[`${P.ops.length} actividades de ${P.rows} partida${P.rows>1?'s':''} · ${P.nd} días programados se mueven`,P.keep?`${P.keep} día${P.keep>1?'s':''} con registro de campo se quedan donde están`:''],note:'Son muchos cambios: se guardan en bloque y no se podrán deshacer con ↶.',ok:vb[2],tone:'warn'}))return;
    const go=()=>{if(typeof lockGuard==='function'&&!lockGuard(P.ops,go))return;
      ctBatchMove(P.ops).then(r=>{toast(msg+(r.skip?` · ${r.skip} no se movieron: otra persona las cambió mientras tanto`:'')+'.');ctRedraw()})
        .catch(e=>toast(e.back?`No se pudo guardar (${e.message}): no se movió nada. Vuelve a intentarlo.`:`Se guardó solo una parte (${e.saved} actividades) y no se pudo devolver (${e.message}): revisa el tren antes de repetir.`))};go();return}
  apply(P.ops,`Tren: ${n>0?'correr':'adelantar'} ${dn} desde ${fmtD(dmin)}`,()=>{toast(msg+'. ↶ lo deshace.');ctRedraw()})}
/* «Actualizar el tren desde aquí» (09-12-2026, idea del dueño: «mañana programo el sector que realmente voy a hacer, clic derecho y el tren se
   sincera»). Reemplazó a «No se cumplió: reprogramar». Se escribe el sector real (p. ej. A6) en su día T; el atraso sale solo: los días hábiles
   entre el día que ese sector tenía y T (negativo = adelanto). Desde ese sector EN ADELANTE **por orden de sectores** (no por fecha), en la fila
   y en las demás filas elegidas (cada una desde su mismo sector), todo conserva su forma y pasa `delta` días: lo futuro se mueve; lo de hoy o
   pasado sin «cumplido» se queda como constancia y además se programa de nuevo en su día + delta. Es correr, no reproyectar. */
/* el atraso se mide desde el día en que el sector está pendiente: su primer día futuro; si no tiene, su primer día pasado sin cumplir.
   (09-12-2026: medía siempre desde el día más antiguo; al actualizar por segunda vez tomaba el día ya vencido y daba un atraso enorme.) */
/* el atraso se mide desde el tramo pendiente MÁS RECIENTE del sector: su primer día futuro si tiene; si no, su último día pasado sin cumplir;
   y de ahí hacia atrás los días seguidos del mismo sector (un sector de varios días cuenta desde su inicio).
   (09-12-2026: medía desde el día más antiguo; 10-12-2026, reporte del dueño: un día viejo sin cumplir —p. ej. la constancia que deja una
   actualización anterior— daba un atraso de 13 días cuando era de 1; ahora además se puede corregir en la vista previa.) */
function ctSyncDelta(y,T){const t=todayIso(),all=y.days||[];if(!all.includes(T))return 0;const o=all.filter(d=>d!==T).sort();if(!o.length)return 0;
  const nk=o.filter(d=>{if(d>t)return true;const rc=recOf(d,y.id);return!(rc&&rc.status==='ok'&&!rc._prop)});const L=nk.length?nk:o,set=new Set(L);
  const f=L.filter(d=>d>t);let a=f.length?f[0]:L[L.length-1];for(let i=0;i<60;i++){const p=wshift(a,-1);if(!set.has(p))break;a=p}return wdist(a,T)}
function ctSyncPlan(fid,id,T,keys,dv){const y=S.act.get(id),out={ops:[],delta:0,rows:0,block:''};if(!y)return out;const a0=S.amb.get(y.ambId),s0=csSecOf(a0);const delta=dv!=null?dv:ctSyncDelta(y,T);out.delta=delta;if(!delta||!s0)return out;
  const l0=ctLvIdx(fid,a0),i0=csAmbIdx(a0),g0=s0.grp||'',t=todayIso(),k0=ctKey(y);const K=new Set(keys||[]);K.add(k0);const R=ctRows(fid);const used=new Set();
  const from=x=>{const a=S.amb.get(x.ambId),sx=csSecOf(a);if(!sx||(sx.grp||'')!==g0)return false;const l=ctLvIdx(fid,a);return l>l0||(l===l0&&csAmbIdx(a)>=i0)};
  const stay=new Map(),tg=[];
  for(const x of ctLive()){if(ctFrOfAct(x)!==fid)continue;const k=ctKey(x);if(!K.has(k))continue;if(!from(x)){if(!stay.has(k))stay.set(k,new Set());(x.days||[]).forEach(d=>stay.get(k).add(d));continue}
    const D=(x.days||[]).filter(d=>!(x.id===id&&d===T));const nd=new Set(),q={};const put=(d,v)=>{nd.add(d);if(v!=null)q[d]=r2((+q[d]||0)+v)};
    /* lo vencido sin cumplir se vuelve a programar solo si el sector no tiene ya un día futuro (si lo tiene, ya se reprogramó antes: se mueve ese y no se duplica) */
    const hasF=D.some(d=>d>t);
    for(const d of D){const rc=recOf(d,x.id),real=rc&&rc.status&&!rc._prop,qv=x.qty&&x.qty[d]!=null?+x.qty[d]:null;
      if(d<=t||real){put(d,qv);if(!hasF&&!(rc&&rc.status==='ok'&&!rc._prop)&&d<=t){const n=wshift(d,delta);if(n>t){put(n,qv==null?null:Math.max(0,qv-(real&&+rc.exec>0?+rc.exec:0)));tg.push([k,n])}}continue}
      const n=wshift(d,delta);if(ctLock(n)){out.block='No se puede adelantar hasta hoy o antes: '+LOCKMSG;return out}put(n,qv);tg.push([k,n])}
    if(x.id===id&&!nd.has(T))put(T,x.qty&&x.qty[T]!=null?+x.qty[T]:null);/* el sector queda donde lo escribiste */
    const days=[...nd].sort();if(days.join()===(x.days||[]).slice().sort().join())continue;const o={...x,days};delete o.id;if(x.qty)o.qty=q;out.ops.push(op('acts',x.id,o));used.add(k)}
  if(delta<0)for(const[k,n]of tg)if(stay.has(k)&&stay.get(k).has(n)){const r=R.find(z=>z.k===k);out.block=`No hay espacio para adelantar: «${r?r.name:'la fila'}» ya tiene programado el ${fmtD(n)}.`;break}
  out.rows=used.size;return out}
function ctSync(id,T,keys){const y=S.act.get(id),c=CT.cur;if(!y||!c||!ctEd())return;const P=ctSyncPlan(c.fid,id,T,keys);if(P.block){toast(P.block);return}
  if(!P.ops.length){toast(P.delta?'El tren ya está así desde ese sector: no hay nada que cambiar.':'Ese sector no tenía otro día programado: no hay atraso ni adelanto que calcular.');return}
  ctSyncPrev(c.fid,id,T,keys,P.delta)}
/** mini tren de una vista previa (Actualizar y Proyectar, 10-12-2026): filas K × días hábiles, con el resultado de `ops` («Cómo queda», mode 'a')
    o lo de ahora (mode 'b'); lo que cambia a color pleno, lo demás atenuado, `isM(x,d)` con borde (el sector escrito / el tren tipo). */
function ctOpsGrid(fid,ops,K,o){const R=ctRows(fid),OP=new Map(),NW=[],WD=['D','L','M','M','J','V','S'];
  for(const q of ops){if(S.act.get(q.id))OP.set(q.id,q.after&&!q.after.arch?q.after:{days:[]});else if(q.after)NW.push({...q.after,id:q.id,_n:1})}
  const rows=R.filter(r=>K.has(r.k)).map(r=>({r,X:[...ctLive().filter(x=>ctFrOfAct(x)===fid&&ctKey(x)===r.k),...NW.filter(x=>ctKey(x)===r.k&&ctFrOfAct(x)===fid)]}));
  const bOf=x=>x._n?[]:(x.days||[]),eOf=x=>x._n?(x.days||[]):OP.has(x.id)?(OP.get(x.id).days||[]):(x.days||[]);
  const ch=[];for(const{X}of rows)for(const x of X){const b=bOf(x),e=eOf(x);b.forEach(d=>{if(!e.includes(d))ch.push(d)});e.forEach(d=>{if(!b.includes(d))ch.push(d)})}
  if(!ch.length)return'';ch.sort();let s=ch[0];if(o.from&&o.from<s)s=o.from;if(o.T&&o.T<s)s=o.T;s=wshift(s,-1);let last=ch[ch.length-1];if(o.T&&o.T>last)last=o.T;
  const D=[];let d=s;while(d<=last&&D.length<(o.max||48)){if(isWork(d))D.push(d);d=addD(d,1)}const cut=d<=last,A=o.mode!=='b';
  const cell=(x,st)=>{const am=S.amb.get(x.ambId),col=CS_SCOL[csAmbIdx(am)%CS_SCOL.length];return`<i class="ctsk${st}" style="--c:${esc(col)};--ci:${lum(col)>.6?'#111':'#fff'}" title="${esc(ctTag(am))}${st===' m'?' · '+o.mLab:st===' n'?(A?' · día nuevo':' · cambia'):' · queda igual'}">${esc(am?am.code:'?')}</i>`};
  const body=rows.filter(({X})=>X.some(x=>bOf(x).length||eOf(x).length)).map(({r,X})=>`<tr><th>${esc(r.name)}</th>${D.map(d=>{const L=[];for(const x of X){const b=bOf(x),e=eOf(x);if(!(A?e:b).includes(d))continue;
      const st=o.isM&&o.isM(x,d)?' m':(A?!b.includes(d):!e.includes(d))?' n':'';L.push([ctLvIdx(fid,S.amb.get(x.ambId))*1000+csAmbIdx(S.amb.get(x.ambId)),cell(x,st)])}return`<td${d===o.T?' class="ctyT"':''}>${L.sort((p,q)=>p[0]-q[0]).map(z=>z[1]).join('')}</td>`}).join('')}</tr>`).join('');
  return`<div class="ctsg"><table><thead><tr><th></th>${D.map((x,i)=>`<th class="${x.slice(5,7)!==(D[i-1]||'').slice(5,7)?'mo':''}${x===o.T?' ctyT':''}"><small>${WD[pd(x).getUTCDay()]}</small>${x.slice(8)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="note ctslg"><i class="ctsk m" style="--c:#888;--ci:#fff">${esc(o.mCode||'A')}</i> ${esc(o.mLab)} <i class="ctsk n" style="--c:#888;--ci:#fff">A</i> ${A?'día nuevo':'cambia (se mueve o se quita)'} <i class="ctsk" style="--c:#888;--ci:#fff">A</i> queda igual${cut?` · se muestran los primeros ${D.length} días hábiles`:''}</p>`}
/** desplaza el mini tren para dejar a la vista la columna marcada, junto a los nombres */
function ctGridTo(g){const th=g&&g.querySelector('thead th.ctyT'),h0=g&&g.querySelector('thead th');if(g&&th&&h0)g.scrollLeft=Math.max(0,th.getBoundingClientRect().left-g.getBoundingClientRect().left+g.scrollLeft-h0.offsetWidth-40)}
/** vista previa de «Actualizar … desde aquí» (10-12-2026, decidido con el dueño): el tren dibujado «Ahora» y «Cómo queda» (como la de Sincerar),
    con el atraso corregible (− / +) antes de aplicar, y el detalle por sector debajo. */
function ctSyncPrev(fid,id,T,keys,d0){const y=S.act.get(id);if(!y)return;const a=S.amb.get(y.ambId),t=todayIso(),R=ctRows(fid);const old=document.getElementById('ctym');if(old)old.remove();
  const K=new Set(keys||[]);K.add(ctKey(y));let dv=d0,mode='a',P=null;const WD=['D','L','M','M','J','V','S'],dd=n=>`${n} día${n===1?'':'s'} hábil${n===1?'':'es'}`;
  const m=document.createElement('div');m.className='lqm';m.id='ctym';m.innerHTML=`<div class="lqc csgen ctsw" role="dialog" aria-modal="true" aria-labelledby="ctyt"><h3 id="ctyt">Actualizar desde ${esc(ctTag(a))} · ${esc(ctFrName(fid))}</h3>
    <p class="note">Escribiste <b>${esc(ctTag(a))}</b> el <b>${fmtD(T)}</b>. Desde ese sector en adelante (por orden de sectores), lo pendiente de las filas elegidas se corre lo que digas aquí; los sectores anteriores, hoy y lo pasado no se tocan. Se deshace con un solo Deshacer.</p>
    <div class="csrow ctyd"><span>Correr</span><button type="button" class="ib" data-cty="m" aria-label="Un día menos">−</button><input type="number" id="cty_n" min="-60" max="120" step="1" aria-label="Días hábiles"><button type="button" class="ib" data-cty="p" aria-label="Un día más">+</button><span id="cty_t" class="note"></span></div>
    <div class="seg ctym" role="group" aria-label="Qué ver"><button type="button" data-cty="va">Cómo queda</button><button type="button" data-cty="vb">Ahora</button></div>
    <div class="callout" id="cty_prev" aria-live="polite"></div>
    <div class="csrow"><span style="flex:1"></span><button class="ib" data-cty="x">Cancelar</button><button class="ib pri" data-cty="ok">Actualizar</button></div></div>`;
  document.body.appendChild(m);const $m=q=>m.querySelector(q);
  const draw=()=>{P=ctSyncPlan(fid,id,T,keys,dv);const n=Math.abs(dv);$m('#cty_n').value=dv;
    $m('#cty_t').innerHTML=dv?`<b>${dv>0?'atraso':'adelanto'} de ${dd(n)}</b>${dv===d0?'':` <button type="button" class="ib" data-cty="r">Volver a ${d0>0?'+':''}${d0}</button>`}`:'sin corrimiento';
    m.querySelectorAll('.ctym button').forEach(b=>b.classList.toggle('on',b.dataset.cty==='v'+mode));
    const ok=$m('[data-cty="ok"]');ok.disabled=!!P.block||!P.ops.length;ok.textContent=P.ops.length?`Actualizar ${P.ops.length} actividad${P.ops.length>1?'es':''}`:'Actualizar';
    if(P.block){$m('#cty_prev').innerHTML=`<p class="ctwarn">⚠ ${esc(P.block)}</p>`;return}
    if(!P.ops.length){$m('#cty_prev').innerHTML='<p class="note">Con ese corrimiento no cambia nada.</p>';return}
    const grid=ctOpsGrid(fid,P.ops,K,{mode,T,max:48,isM:(x,d)=>x.id===id&&d===T,mLab:'el que escribiste',mCode:a?a.code:''});
    const L=[];for(const o of P.ops){const x=o.before||{},z=o.after||{};const b=(x.days||[]).filter(d=>d>t&&!(z.days||[]).includes(d)).sort();let e=(z.days||[]).filter(d=>d>t&&!(x.days||[]).includes(d)).sort();if(!b.length&&!e.length)continue;if(!e.length)e=(z.days||[]).filter(d=>d>t).sort();
      const k=ctKey({...x,id:o.id}),r=R.find(q=>q.k===k),am=S.amb.get(x.ambId);L.push({ri:r?R.indexOf(r):999,row:r?r.name:(x.name||''),tag:ctTag(am),li:ctLvIdx(fid,am)*1000+csAmbIdx(am),b,e})}
    L.sort((p,q)=>p.ri-q.ri||p.li-q.li);const fd=D=>D.length?fmtD(D[0])+(D.length>1?` – ${fmtD(D[D.length-1])}`:''):'—';const nr=new Set(L.map(x=>x.row)).size;
    $m('#cty_prev').innerHTML=`${grid}
      <details class="ctsd"><summary>Detalle: ${P.ops.length} actividad${P.ops.length>1?'es':''} en ${nr} fila${nr>1?'s':''}</summary><table class="ctpt"><thead><tr><th>Fila</th><th>Sector</th><th>Estaba</th><th>Queda</th></tr></thead><tbody>${L.map(x=>`<tr><td>${esc(x.row)}</td><td><b>${esc(x.tag)}</b></td><td>${fd(x.b)}</td><td>${fd(x.e)}</td></tr>`).join('')}</tbody></table></details>`;
    ctGridTo($m('.ctsg'))};/* el día escrito, a la vista junto a los nombres */
  draw();const close=()=>m.remove();m.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  m.addEventListener('change',e=>{if(e.target.id==='cty_n'){const v=Math.round(+e.target.value);dv=isFinite(v)?Math.max(-60,Math.min(120,v)):d0;draw()}});
  m.addEventListener('click',e=>{if(e.target===m){close();return}const b=e.target.closest('[data-cty]');if(!b)return;const k=b.dataset.cty;
    if(k==='m'||k==='p'){dv+=k==='p'?1:-1;draw();return}if(k==='r'){dv=d0;draw();return}if(k==='va'||k==='vb'){mode=k.slice(1);draw();return}
    if(k==='x'){close();return}if(k!=='ok'||!P||P.block||!P.ops.length)return;close();const n=Math.abs(dv),dn=`${n} día${n>1?'s':''}`,Q=P;
    apply(Q.ops,`Tren: actualizar desde ${a?a.code:''} (${dv>0?'+':'−'}${n})`,()=>{toast(`Tren actualizado desde ${a?a.code:'ese sector'}: ${dv>0?'atraso':'adelanto'} de ${dn}, ${Q.ops.length} actividad${Q.ops.length>1?'es':''} en ${Q.rows} fila${Q.rows>1?'s':''}.`,'Deshacer',undo);ctRedraw()})});
  setTimeout(()=>{const f=$m('[data-cty="ok"]');if(f&&!f.disabled)f.focus()},30)}
/* Menú de la celda: solo lo que sirve en un tren (07-12-2026, revisado con el dueño). Mover un día una sola celda la monta sobre la siguiente:
   «Un día antes/después», Copiar, Cortar y Escribir salieron del menú (siguen sus teclas: Alt+← →, Ctrl+C/X, F2 o escribir encima). */
function ctCellMenu(td){const c=CT.cur;if(!c)return;const row=ctRowAt(c.fid,c.ri);const d=CT.days[c.di];const chips=row?wsCell(ctWS(),c.fid,row.k,d):[];
  const L=ctShiftRows(),nm=L.length,lab=nm>1?`estas ${nm} filas`:'esta fila',d0=CT.days[Math.min(...L.map(x=>x[1]))],t=todayIso();
  const run=`<div class="pseg ctrun">${[-2,-1,1,2,3,5].map(n=>`<button data-do="sh1" data-n="${n}" title="${n<0?'Adelanta':'Corre'} ${lab} ${Math.abs(n)} día${Math.abs(n)>1?'s':''} hábil${Math.abs(n)>1?'es':''}: todo lo programado desde ese día${n===1?' (Alt+→)':n===-1?' (Alt+←)':''}">${n>0?'+'+n:'−'+(-n)}</button>`).join('')}</div>`;
  const gap=ctGapRows(c.fid,L);const R=ctRect(),multi=ctMulti();
  const top=`<div class="ph">${multi?`${(R.r1-R.r0+1)*(R.d1-R.d0+1)} celdas · `:''}⇥ Mover ${lab} desde el ${fmtD(d0)} · días</div>${run}${gap.length?`<div class="ptx">⚠ Quedan fuera, en medio de las seleccionadas: ${esc(gap.slice(0,4).join(', '))}${gap.length>4?` y ${gap.length-4} más`:''}.</div>`:''}`;
  /* actualizar el tren desde el sector de esta celda: aparece cuando ese sector tiene además otro día (el que tenía antes); dice el atraso antes de aplicar */
  const sy=ctLock(d)?'':chips.map(y=>{const dl=ctSyncDelta(y,d);if(!dl)return'';const n=Math.abs(dl);return`<div class="ph">⟳ ${esc(ctTag(S.amb.get(y.ambId)))} pasa al ${fmtD(d)}: ${dl>0?'atraso':'adelanto'} de ${n} día${n>1?'s':''}</div><button data-do="sy" data-a="${esc(y.id)}" title="Desde ese sector en adelante (por orden de sectores), todo lo pendiente de ${lab} pasa ${n} día${n>1?'s':''} ${dl>0?'después':'antes'}. Lo ya pasado se queda como estaba.">Actualizar ${lab} desde aquí</button>`}).join('');
  const pk=new Set(L.map(([ri])=>(ctRowAt(c.fid,ri)||{}).k).filter(Boolean));
  openPop(td,`${d>t||!ctLock(d)?top:''}${sy}<hr>${ctLock(d)?'':chips.map(y=>`<button data-do="sz" data-a="${esc(y.ambId)}" title="${lab[0].toUpperCase()+lab.slice(1)} ${nm>1?'toman':'toma'} de ${esc(ctTag(S.amb.get(y.ambId)))} cuántos días dura y dónde va, y con eso se rehacen los sectores que siguen. Muestra el resultado antes de aplicar.">⟲ Sincerar ${lab} desde ${esc(ctTag(S.amb.get(y.ambId)))}…</button>`).join('')}${ctZG(c.fid)?'':`<button data-do="pjr">⇡ Proyectar ${pk.size>1?`estas ${pk.size} filas`:'esta fila'}…</button>`}${chips.length||multi?'<button data-do="cc">Copiar <kbd>Ctrl+C</kbd></button><button data-do="cx">Cortar <kbd>Ctrl+X</kbd></button>':''}${CT.clip?'<button data-do="ps">Pegar <kbd>Ctrl+V</kbd></button><button data-do="ps1">Pegar en el nivel siguiente</button>':''}<button data-do="dl">Borrar <kbd>Supr</kbd></button>${chips.length?`<hr>${chips.map(y=>`<button data-do="fi" data-a="${esc(y.id)}">Ficha de ${esc(ctTag(S.amb.get(y.ambId)))}</button>`).join('')}`:''}`,
    {cc:()=>ctCopy(false),cx:()=>ctCopy(true),ps:()=>ctPaste(0),ps1:()=>ctPaste(1),dl:()=>ctClear(),sh1:o=>ctShift(o.n),sy:o=>ctSync(o.a,d,pk),pjr:()=>ctProjOpen(c.fid,pk),sz:o=>ctSincOpen(c.fid,o.a,new Set([...pk,row.k])),fi:o=>ctFicha(td,o.a)})}
function ctFrMenu(btn,fid){const z=!!ctZG(fid),oth=!z&&ctSeedSrcs(fid).length;
  openPop(btn,`<div class="ph">${esc(ctFrName(fid))}</div>${z?'':'<button data-do="pj">⇡ Proyectar a los niveles siguientes…</button><button data-do="tip">Cargar secuencia típica…</button>'}${oth?'<button data-do="cp">Copiar el tren de otro frente…</button>':''}<button data-do="add">+ Fila al final</button>${CT.rclip?'<button data-do="paste">Pegar filas al final</button>':''}`,
  {pj:()=>ctProjOpen(fid),tip:()=>ctSeedPop(btn,fid,'tip'),cp:()=>ctSeedPop(btn,fid,'cp'),add:()=>ctRowInsert(btn,fid,null),paste:()=>ctRowPaste(fid,null)})}

/* ---------- el tren tipo, en el Tren mismo (09-12-2026): sembrar el primer sector de un nivel y de ahí «Proyectar» ----------
   Secuencia típica: cada partida de Estructura del catálogo con `off`/`dur` (día en que entra y cuántos dura). Copiar de otro frente: lo que
   ese frente tiene en el primer sector de su nivel modelo, con los mismos días hábiles de separación. No pisa nada: la partida que ya tiene
   días en ese sector se deja como está. */
const ctQty=(x,days,m,today)=>{const q={};let done=0;for(const d of days.filter(d=>d<=today))if(x&&x.qty&&x.qty[d]!=null){q[d]=x.qty[d];done+=+x.qty[d]||0}const fut=days.filter(d=>d>today);const rem=Math.max(0,(+m||0)-done);for(const d of fut)q[d]=Math.round(rem/fut.length*100)/100;return q};
function ctTipica(){return csCats('E').filter(c=>c.off!=null||c.dur!=null).map(c=>{const o=Math.max(0,+c.off||0),n=Math.max(1,+c.dur||1);return{row:{k:'c:'+c.id,name:c.name,sc:c.sc||'',cat:c.id},grp:'E',offs:Array.from({length:n},(_,i)=>o+i)}})}
/** nivel modelo de un frente: el primero con algo programado */
function ctModelLv(fid){const LV=ctSeq(fid);const w=new Set(ctLive().filter(y=>ctFrOfAct(y)===fid&&(y.days||[]).length).map(y=>(csSecOf(S.amb.get(y.ambId))||{}).pisoId));return LV.find(p=>w.has(p.id))||null}
/** lo que un frente tiene en el primer sector de su nivel modelo: [{row,grp,offs}] en días hábiles desde su primer día */
function ctSeedOf(fid){const p=ctModelLv(fid);if(!p)return[];const R=ctRows(fid);const out=[];let d0='';
  for(const row of R)for(const y of ctLive()){if(ctFrOfAct(y)!==fid||ctKey(y)!==row.k||!(y.days||[]).length)continue;const a=S.amb.get(y.ambId),s=csSecOf(a);if(!s||s.pisoId!==p.id||csAmbIdx(a)!==0)continue;out.push({row:{k:row.k,name:row.name,sc:row.sc||'',cat:row.cat||null},grp:s.grp||'',days:y.days.slice()});if(!d0||y.days[0]<d0)d0=y.days[0]}
  return out.map(o=>({row:o.row,grp:o.grp,offs:o.days.map(d=>wdist(d0,d))}))}
const ctSeedSrcs=fid=>csFrs().filter(f=>f.id!==fid&&ctModelLv(f.id));
/** siembra `items` en el primer sector del nivel `pid`, desde `ini` */
function ctSeedPlan(fid,pid,ini,items){const ws=ctWS();const out={ops:[],add:0,skip:0,nosec:0};ini=csNextWork(ini);
  for(const it of items){const A=ctSecs(pid,it.grp,fid);if(!A.length){out.nosec++;continue}const a=A[0];if(wsRow(ws,fid,it.row.k).some(y=>y.ambId===a.id&&(y.days||[]).length)){out.skip++;continue}
    for(const o of it.offs)wsAdd(ws,fid,it.row,a.id,o>0?wshift(ini,o):ini);out.add++}
  out.ops=wsOps(ws);return out}
function ctSeedPop(btn,fid,kind){if(!ctEd()){toast('Para armar el tren entra a ✎ Programar.');return}const LV=ctSeq(fid).filter(p=>ctSecs(p.id,'',fid).length);
  if(!LV.length){toast(`${ctFrName(fid)} todavía no tiene sectores: créalos en Sectorización.`);return}
  const srcs=kind==='cp'?ctSeedSrcs(fid):[];if(kind==='cp'&&!srcs.length){toast('Ningún otro frente tiene tren todavía.');return}
  if(kind==='tip'&&!ctTipica().length){toast('El catálogo de Casco no tiene partidas de Estructura con su secuencia: cárgalo en Configuración › Casco.');return}
  const pz=U.piso?S.pis.get(U.piso):null,pzIn=pz&&LV.some(p=>p.id===pz.id);const m=(pzIn&&pz)||ctModelLv(fid)||LV[0];const t=csTomorrow();
  openPop(btn,`<div class="ph">${kind==='cp'?'Copiar el tren de otro frente':'Cargar secuencia típica'} · ${esc(ctFrName(fid))}</div><div class="ctseed">
    ${kind==='cp'?`<label>De <select class="ci" id="ctsd_f">${srcs.map(f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select></label>`:''}
    <label>Nivel <select class="ci" id="ctsd_p">${LV.map(p=>`<option value="${esc(p.id)}"${p.id===m.id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
    <label>Empieza <input type="date" class="ci" id="ctsd_d" value="${t}" min="${isAdmin?'':t}"></label></div>
    <button data-do="go">Poner en el primer sector</button><div class="ptx">Queda el primer sector de ese nivel, cada partida en su día. Ajústalo en la tabla y luego ⇡ Proyectar. No cambia lo que ya tenga días.</div>${pz&&!pzIn?`<div class="ptx">⚠ ${esc(pz.name)} no aparece en la lista porque no tiene sectores de ${esc(ctFrName(fid))}: créalos en Sectorización.</div>`:''}`,
   {go:()=>{const pid=pop.querySelector('#ctsd_p').value;let ini=pop.querySelector('#ctsd_d').value||t;if(ini<t&&!isAdmin)ini=t;const sf=kind==='cp'?pop.querySelector('#ctsd_f').value:'';
      const items=kind==='cp'?ctSeedOf(sf):ctTipica();const P=ctSeedPlan(fid,pid,ini,items);
      if(!P.ops.length){toast(P.skip?'Esas partidas ya tienen días en el primer sector de ese nivel: no se cambió nada.':'No hay nada que poner: ese nivel no tiene sectores para esas partidas.');return}
      if(kind==='cp'&&!KTR.get(fid)&&KTR.get(sf))ctRowsSave(fid,ctRows(sf));   /* sin filas propias todavía: toma también el orden de filas del otro frente */
      U.week=weekOf(csNextWork(ini));CT.go=csNextWork(ini);saveUI();
      apply(P.ops,kind==='cp'?'Tren: copiar de otro frente':'Tren: secuencia típica',()=>{toast(`${P.add} partida(s) puestas en el primer sector${P.skip?` (${P.skip} ya tenían días y se dejaron)`:''}. Ajusta y usa ⇡ Proyectar.`);ctRedraw()})}})}

/* ---------- Proyectar: cada fila continúa su serie desde el nivel modelo hasta el nivel elegido ---------- */
/** cfg {model, to, gap (días hábiles entre niveles), rep (reemplazar lo programado desde mañana en los niveles siguientes),
    rit (un sector cada n días hábiles; 0 = lo que dura el sector en la fila), rows (Set de claves: solo esas filas)} */
function ctProjPlan(fid,cfg){const LV=ctSeq(fid);const m=LV.findIndex(p=>p.id===cfg.model),to=LV.findIndex(p=>p.id===cfg.to);const out={ops:[],add:0,rem:0,past:0,rows:0,per:[],cruce:0,warn:'',keys:new Set(),from:''};
  if(m<0||to<m){out.warn='Elige un nivel destino igual o por encima del modelo.';return out}/* el mismo nivel: completa sus sectores que faltan (10-12-2026; antes se negaba) */
  const ws=ctWS();const R=ctRows(fid);const t=todayIso();const gap=Math.max(0,+cfg.gap||0);const per=LV.map(p=>({id:p.id,tag:csTcOf(p)||p.name,had:0,nw:0,rem:0}));
  for(const row of R){if(cfg.rows&&!cfg.rows.has(row.k))continue;const L=wsRow(ws,fid,row.k);const inM=L.filter(y=>ctLvIdx(fid,S.amb.get(y.ambId))===m&&(y.days||[]).length);if(!inM.length)continue;out.rows++;out.keys.add(row.k);for(const y of inM){const f=y.days.slice().sort()[0];if(f&&(!out.from||f<out.from))out.from=f}
    /* último sector del modelo en la fila y cuántos días dura */
    let lastD='',last=null;for(const y of inM){const d=y.days[y.days.length-1];const a=S.amb.get(y.ambId);if(d>lastD||(d===lastD&&csAmbIdx(a)>csAmbIdx(last))){lastD=d;last=a}}
    const lx=inM.find(y=>y.ambId===last.id);let run=1;while((lx.days||[]).includes(wshift(lastD,-run)))run++;
    for(const y of L){const li=ctLvIdx(fid,S.amb.get(y.ambId));if(li>m&&li<=to)per[li].had+=(y.days||[]).filter(d=>d>t).length}
    /* cada sector empieza `step` días hábiles después del anterior (por defecto lo que dura: uno tras otro) y dura `run` */
    const keep=new Set();const step=+cfg.rit>0?+cfg.rit:run;let cur=last,st=run>1?wshift(lastD,-(run-1)):lastD;
    for(;;){const nx=ctNextAmb(cur,fid);if(!nx)break;const li=ctLvIdx(fid,nx);if(li>to)break;st=wshift(st,step+(li!==ctLvIdx(fid,cur)?gap:0));cur=nx;
      for(let k=0;k<run;k++){const day=k?wshift(st,k):st;/* Proyectar parte de mañana para todos, también el administrador (a mano sí puede escribir hoy) */if(day<=t){out.past++;continue}keep.add(nx.id+'|'+day);const had=wsRow(ws,fid,row.k).some(y=>y.ambId===nx.id&&y.days.includes(day));if(had)continue;wsAdd(ws,fid,row,nx.id,day);per[li].nw++;out.add++}}
    /* reemplazar: en los niveles siguientes se quita lo programado desde mañana que no coincide con la serie */
    if(cfg.rep)for(const y of wsRow(ws,fid,row.k).slice()){const li=ctLvIdx(fid,S.amb.get(y.ambId));if(li<=m||li>to)continue;for(const d of y.days.slice())if(d>t&&!ctLock(d)&&!keep.has(y.ambId+'|'+d)){wsDel(ws,fid,row.k,y,d);per[li].rem++;out.rem++}}}
  if(!out.rows){out.warn=cfg.rows?'Esas filas no tienen sectores programados en el nivel modelo.':'Ninguna fila de este frente tiene sectores programados en el nivel modelo. Escribe el primer sector (S1) en cada partida o usa «Cargar secuencia típica».';return out}
  /* aviso (no bloquea): el nivel siguiente empieza en un sector antes de vaciar la losa de ese sector en el nivel de abajo */
  const vacRows=R.filter(r=>{const c=r.cat?MX.cat.get(r.cat):null;return c&&c.vac&&c.grp!=='A'});
  if(vacRows.length){const first=new Map();for(const row of R)for(const y of wsRow(ws,fid,row.k)){if(!y.days.length)continue;const a=S.amb.get(y.ambId),s=csSecOf(a);const key=ctLvIdx(fid,a)+'|'+(s&&s.grp)+'|'+csAmbIdx(a);const d=y.days[0];if(!first.has(key)||d<first.get(key))first.set(key,d)}
    for(const row of vacRows)for(const y of wsRow(ws,fid,row.k)){if(!y.days.length)continue;const a=S.amb.get(y.ambId),s=csSecOf(a);const li=ctLvIdx(fid,a);if(li<m||li>=to)continue;const nx=first.get((li+1)+'|'+(s&&s.grp)+'|'+csAmbIdx(a));if(nx&&nx<=y.days[y.days.length-1]&&nx>t)out.cruce++}}
  out.ops=wsOps(ws);out.per=per.filter((p,i)=>i>=m&&i<=to&&(p.had||p.nw||p.rem));return out}
function ctProjOpen(fid,rows){if(!ctEd()){toast('Para proyectar entra a ✎ Programar.');return}const LV=ctSeq(fid);if(rows&&!rows.size)rows=null;
  const inFr=ctLive().filter(y=>ctFrOfAct(y)===fid&&(y.days||[]).length),pisOf=y=>(csSecOf(S.amb.get(y.ambId))||{}).pisoId;const withActs=new Set(inFr.map(pisOf));
  /* con filas elegidas, el nivel modelo es el primero donde ESAS filas tienen algo (antes salía «no tienen sectores en el nivel modelo») */
  const withSel=rows?new Set(inFr.filter(y=>rows.has(ctKey(y))).map(pisOf)):withActs;
  const model=(LV.find(p=>withSel.has(p.id))||LV.find(p=>withActs.has(p.id))||LV[0]||{}).id;if(!model){toast('Este frente no tiene niveles.');return}
  const lv=sel=>LV.map(p=>`<option value="${p.id}"${p.id===sel?' selected':''}>${esc(csTcOf(p))} · ${esc(p.name)}${withActs.has(p.id)?' ●':''}</option>`).join('');
  const m=document.createElement('div');m.className='lqm';m.id='ctpm';m.innerHTML=`<div class="lqc csgen ctsw" role="dialog" aria-modal="true" aria-labelledby="ctpt"><h3 id="ctpt">Proyectar ${rows?(rows.size>1?rows.size+' filas':'una fila'):'el tren'} · ${esc(ctFrName(fid))}</h3>
    <p class="note">Cada fila continúa su serie desde el último sector que tiene en el nivel modelo: el sector siguiente, y al terminar los sectores, el nivel siguiente. Cada sector dura lo mismo que en la fila (si pusiste S1 dos días, todos duran dos). Hoy y lo pasado no se tocan; se deshace con un solo Deshacer.</p>
    <div class="csgf"><label>Nivel modelo<select id="ctp_m">${lv(model)}</select></label><label>Proyectar hasta<select id="ctp_to">${lv((LV[LV.length-1]||{}).id)}</select></label>
    <label>Días hábiles entre niveles<input type="number" id="ctp_g" min="0" max="60" value="0"></label>
    <label>Ritmo<select id="ctp_r" title="Cada cuántos días hábiles empieza el sector siguiente"><option value="0">Un sector tras otro (lo que dura)</option><option value="1">Un sector por día</option><option value="2">Un sector cada 2 días</option><option value="3">Un sector cada 3 días</option></select></label></div>
    <label class="chk"><input type="checkbox" id="ctp_rep" checked> Reemplazar lo programado desde mañana en los niveles siguientes</label>
    <div class="seg ctym" role="group" aria-label="Qué ver"><button type="button" data-ctpv="a" class="on">Cómo queda</button><button type="button" data-ctpv="b">Ahora</button></div>
    <div class="callout" id="ctp_prev" aria-live="polite"></div>
    <div class="csrow"><span style="flex:1"></span><button class="ib" data-ctp2="x">Cancelar</button><button class="ib pri" data-ctp2="ok" id="ctp_ok">Proyectar</button></div></div>`;
  document.body.appendChild(m);const cfg=()=>({model:$('#ctp_m').value,to:$('#ctp_to').value,gap:+$('#ctp_g').value||0,rep:$('#ctp_rep').checked,rit:+$('#ctp_r').value||0,rows:rows||null});
  let pv='a';const prev=()=>{const pl=ctProjPlan(fid,cfg());const rep=$('#ctp_rep').checked;const nR=ctRows(fid).length;const mi=LV.findIndex(p=>p.id===cfg().model);
    /* vista previa dibujada (10-12-2026, pedido del dueño): el tren de esas filas «Cómo queda» / «Ahora», con el tren tipo (nivel modelo) con borde */
    const grid=pl.warn||!pl.ops.length?'':ctOpsGrid(fid,pl.ops,pl.keys,{mode:pv,from:pl.from,max:120,isM:(x,d)=>!x._n&&(x.days||[]).includes(d)&&ctLvIdx(fid,S.amb.get(x.ambId))===mi,mLab:'tren tipo (nivel modelo)'});
    $('#ctp_ok').textContent=!pl.warn&&pl.rem?`Proyectar y reemplazar ${pl.rem} día${pl.rem===1?'':'s'}`:'Proyectar';
    $('#ctp_prev').innerHTML=pl.warn?esc(pl.warn):`<p class="note"><b>Abarca ${pl.rows} fila${pl.rows===1?'':'s'}</b>${rows?' (las seleccionadas)':` de las ${nR} de este frente (las que tienen algo en el nivel modelo). Para solo unas: Cancelar, selecciónalas y ${ctTouch()?'mantén presionada una celda':'clic derecho'} › «Proyectar estas filas…»`}.</p>${grid}<details class="ctsd"><summary>Detalle por nivel</summary><table class="ctpt"><thead><tr><th>Nivel</th><th>Ya tenía desde mañana</th><th>Se agregan</th><th>Se quitan</th></tr></thead><tbody>${pl.per.map(p=>`<tr><td><b>${esc(p.tag)}</b></td><td>${p.had?p.had+' día(s)':'—'}</td><td>${p.nw||'—'}</td><td>${p.rem||'—'}</td></tr>`).join('')||'<tr><td colspan="4">Sin cambios.</td></tr>'}</tbody></table></details>${!pl.ops.length?'<p class="note">Ya está proyectado así: no hay cambios.</p>':''}${!rep&&pl.per.some(p=>p.had)?'<p class="note">Sin «Reemplazar», lo que ya estaba programado se conserva junto a lo nuevo.</p>':''}${pl.past?`<p class="note">${pl.past} día(s) caían en hoy o en el pasado y no se programan.</p>`:''}${pl.cruce?`<p class="ctwarn">⚠ En ${pl.cruce} sector(es) el nivel siguiente empieza antes de vaciar la losa de ese sector en el nivel de abajo. Si no es lo que quieres, sube los días entre niveles.</p>`:''}`;return pl};
  prev();m.addEventListener('change',prev);m.addEventListener('input',e=>{if(e.target.type==='number')prev()});const close=()=>m.remove();m.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  m.addEventListener('click',e=>{if(e.target===m){close();return}const v=e.target.closest('[data-ctpv]');if(v){pv=v.dataset.ctpv;m.querySelectorAll('[data-ctpv]').forEach(x=>x.classList.toggle('on',x===v));prev();return}
    const b=e.target.closest('[data-ctp2]');if(!b)return;if(b.dataset.ctp2==='x'){close();return}const pl=prev();if(pl.warn||!pl.ops.length){toast(pl.warn||'Ya está proyectado así: no hay cambios.');return}close();
    apply(pl.ops,`Proyectar el tren (${pl.add} días)`);toast(`Tren proyectado: ${pl.add} día(s) programados${pl.rem?`, ${pl.rem} reemplazados`:''}`,'Deshacer',undo)});
  setTimeout(()=>{const f=$('#ctp_m');if(f)f.focus()},30)}

/* ---------- sincerar el tren desde un sector modelo (09-12-2026) ----------
   El ingeniero escribe un sector tal como se va a ejecutar de verdad (p. ej. A6: columnas 2 días, una partida nueva…), selecciona esas filas y
   elige «Sincerar desde aquí». Cada fila toma de ese sector cuántos días dura y dónde va, y con eso se rehacen los sectores que siguen
   (y los niveles siguientes). Ritmo «como estaba»: se lee de la tabla (cada cuántos días hábiles empezaba el sector siguiente).
   Hoy y lo pasado no se tocan; un sector ya cumplido en Campo no se vuelve a programar. */
function ctSincRead(fid,L,a0){const t=todayIso();const y0=L.find(y=>y.ambId===a0.id);const M=y0?(y0.days||[]).filter(d=>d>t||(d===t&&!ctLock(d))).sort():[];if(!M.length)return null;
  const fd=a=>{const y=L.find(z=>z.ambId===a.id);return(y?(y.days||[]).filter(d=>d>t).sort():[])[0]||''};
  const ch=[];let c=a0;for(let g=0;g<80;g++){c=ctNextAmb(c,fid);if(!c)break;ch.push({l:ctLvIdx(fid,c),d:fd(c)})}
  let takt=0,gap=null;for(let i=0;i+1<ch.length&&!takt;i++)if(ch[i].d&&ch[i+1].d&&ch[i].l===ch[i+1].l){const n=wdist(ch[i].d,ch[i+1].d);if(n>0)takt=n}
  if(takt)for(let i=0;i+1<ch.length;i++)if(ch[i].d&&ch[i+1].d&&ch[i].l!==ch[i+1].l){gap=Math.max(0,wdist(ch[i].d,ch[i+1].d)-takt);break}
  return{M,off:M.map(d=>wdist(M[0],d)),takt,gap}}
function ctSincPlan(fid,ambId,keys,cfg){cfg=cfg||{};const out={ops:[],rows:[],skip:[],add:0,rem:0,done:0,end0:'',end1:'',gap:0,warn:''};const a0=S.amb.get(ambId),s0=csSecOf(a0);if(!a0||!s0){out.warn='Ese sector ya no existe.';return out}
  const LV=ctSeq(fid),l0=ctLvIdx(fid,a0),i0=csAmbIdx(a0),g0=s0.grp||'';let to=LV.findIndex(p=>p.id===cfg.to);if(to<l0)to=LV.length-1;
  const ws=ctWS(),R=ctRows(fid),t=todayIso(),K=new Set(keys||[]);const rd=[];
  for(const row of R){if(!K.has(row.k))continue;const r=ctSincRead(fid,wsRow(ws,fid,row.k),a0);if(!r){out.skip.push(row.name);continue}rd.push([row,r])}
  if(!rd.length){out.warn=`Ninguna de las filas seleccionadas tiene el sector ${a0.code} programado desde mañana. Escríbelo primero en cada partida, como se va a ejecutar.`;return out}
  const gT=(rd.find(x=>x[1].takt)||[0,{}])[1].takt||0;const gG=(rd.find(x=>x[1].gap!=null)||[0,{}])[1].gap;out.gap=gG||0;const gap=cfg.gap==null?out.gap:Math.max(0,+cfg.gap||0);
  /* hasta dónde llega el tren en esas filas (del sector modelo en adelante), antes y después */
  const inR=a=>{const s=csSecOf(a);if(!s||(s.grp||'')!==g0)return false;const l=ctLvIdx(fid,a);return l<=to&&(l>l0||(l===l0&&csAmbIdx(a)>=i0))};
  const end=()=>{let e='';for(const[row]of rd)for(const y of wsRow(ws,fid,row.k)){if(!inR(S.amb.get(y.ambId)))continue;const d=(y.days||[]).slice().sort().pop();if(d&&d>e)e=d}return e};out.end0=end();
  for(const[row,r]of rd){const span=r.off[r.off.length-1]+1;const takt=+cfg.rit>0?+cfg.rit:+cfg.rit<0?span:Math.max(span,r.takt||gT||span);/* «como estaba», pero sin encimar: si el sector ahora dura más que el ritmo, va uno tras otro (10-12-2026) */const info={name:row.name,dur:r.M.length,takt,n:0};out.rows.push(info);
    let cur=a0,lvS=l0,st=r.M[0];
    for(let g=0;g<600;g++){const nx=ctNextAmb(cur,fid);if(!nx)break;const li=ctLvIdx(fid,nx);if(li>to)break;cur=nx;const y=wsRow(ws,fid,row.k).find(z=>z.ambId===nx.id);
      /* ya cumplido en Campo: no se reprograma ni ocupa turno */
      if(y&&!y._new&&(y.days||[]).some(d=>{const rc=recOf(d,y.id);return rc&&rc.status==='ok'&&!rc._prop})){out.done++;continue}
      st=wshift(st,takt+(li!==lvS?gap:0));lvS=li;const nd=new Set(r.off.map(o=>o?wshift(st,o):st));
      if(y)for(const d of(y.days||[]).slice())if(d>t&&!ctLock(d)&&!nd.has(d)){wsDel(ws,fid,row.k,y,d);out.rem++}
      for(const d of nd){if(ctLock(d))continue;const cy=wsRow(ws,fid,row.k).find(z=>z.ambId===nx.id);if(cy&&cy.days.includes(d))continue;wsAdd(ws,fid,row,nx.id,d);out.add++}
      info.n++}}
  out.end1=end();
  /* para dibujar el resultado: por fila, qué sector cae cada día (n: nuevo, q: se quita, m: el modelo) */
  const d0=rd.map(x=>x[1].M[0]).sort()[0];out.d0=d0;out.grid=rd.map(([row])=>{const C=[];const now=new Set();
    for(const y of wsRow(ws,fid,row.k)){const a=S.amb.get(y.ambId);if(!inR(a))continue;const x0=y._new?null:S.act.get(y.id);for(const d of y.days||[]){if(d<d0)continue;now.add(y.ambId+'|'+d);C.push({d,a,n:!x0||!(x0.days||[]).includes(d),m:a.id===a0.id})}}
    for(const x of ctLive()){if(ctFrOfAct(x)!==fid||ctKey(x)!==row.k)continue;const a=S.amb.get(x.ambId);if(!inR(a))continue;for(const d of x.days||[])if(d>=d0&&!now.has(x.ambId+'|'+d))C.push({d,a,q:1})}
    return{name:row.name,C}});
  /* el metrado pendiente se reparte en los días nuevos (lo ya pasado conserva su cantidad) */
  for(const[id,m]of ws.mod){const x=S.act.get(id);if(!x||!m.days.length||!(+m.metrado>0))continue;if(m.days.join()===(x.days||[]).slice().sort().join())continue;if(x.qa===true||(x.qty&&Object.keys(x.qty).length))m.qty=ctQty(x,m.days,+m.metrado,t)}
  out.ops=wsOps(ws);return out}
function ctSincOpen(fid,ambId,keys){if(!ctEd()){toast('Para sincerar el tren entra a ✎ Programar.');return}const a0=S.amb.get(ambId);if(!a0)return;const LV=ctSeq(fid),l0=ctLvIdx(fid,a0);const selK=new Set(keys||[]),allK=new Set(ctRows(fid).map(r=>r.k));let all=selK.size<2;const KS=()=>all?allK:selK;const p0=ctSincPlan(fid,ambId,KS(),{});
  if(p0.warn){toast(p0.warn);return}const old=document.getElementById('ctsm');if(old)old.remove();const tag=ctTag(a0);
  /* hasta el último nivel donde el frente ya tiene algo programado (antes el último del edificio: un tren hasta T2 se alargaba hasta T8) */
  const lvMax=Math.max(l0,...ctLive().filter(y=>ctFrOfAct(y)===fid&&(y.days||[]).length).map(y=>ctLvIdx(fid,S.amb.get(y.ambId))).filter(i=>i>=0));
  const lv=LV.map((p,i)=>i<l0?'':`<option value="${p.id}"${i===lvMax?' selected':''}>${esc(csTcOf(p))} · ${esc(p.name)}</option>`).join('');
  const m=document.createElement('div');m.className='lqm';m.id='ctsm';m.innerHTML=`<div class="lqc csgen ctsw" role="dialog" aria-modal="true" aria-labelledby="ctst"><h3 id="ctst">Sincerar el tren desde ${esc(tag)} · ${esc(ctFrName(fid))}</h3>
    <p class="note">Cada fila toma de <b>${esc(a0.code)}</b> (como lo dejaste escrito en el Tren) cuántos días dura y dónde va; con eso se rehacen los sectores que siguen y los niveles siguientes. Los sectores anteriores, hoy y lo pasado no se tocan; lo ya cumplido en Campo no se reprograma. Abajo ves cómo queda antes de aplicar; se deshace con un solo Deshacer.</p>
    <div class="csgf"><label>Filas<select id="cts_f"><option value="all"${all?' selected':''}>Todas las que tienen ${esc(a0.code)} programado</option>${selK.size?`<option value="sel"${all?'':' selected'}>Solo ${selK.size>1?`las ${selK.size} seleccionadas`:'la fila de la celda'}</option>`:''}</select></label><label>Ritmo<select id="cts_r" title="Cada cuántos días hábiles empieza el sector siguiente"><option value="0">Como estaba (el de la tabla)</option><option value="-1">Un sector tras otro (lo que dura)</option><option value="1">Un sector por día</option><option value="2">Un sector cada 2 días</option><option value="3">Un sector cada 3 días</option></select></label>
    <label>Días hábiles entre niveles<input type="number" id="cts_g" min="0" max="60" value="${p0.gap}"></label>${ctZG(fid)?'':`<label>Sincerar hasta<select id="cts_to">${lv}</select></label>`}</div>
    <div class="callout" id="cts_prev" aria-live="polite"></div>
    <div class="csrow"><span style="flex:1"></span><button class="ib" data-cts="x">Cancelar</button><button class="ib pri" data-cts="ok">Sincerar</button></div></div>`;
  document.body.appendChild(m);const cfg=()=>({rit:+$('#cts_r').value||0,gap:Math.max(0,+$('#cts_g').value||0),to:($('#cts_to')||{}).value||''});const dd=n=>`${n} día${n===1?'':'s'}`;
  const WD=['D','L','M','M','J','V','S'];const draw=pl=>{if(!pl.grid||!pl.d0)return'';const D=[];let d=pl.d0;const last=pl.grid.reduce((e,r)=>r.C.reduce((e2,c)=>c.d>e2?c.d:e2,e),pl.d0);while(d<=last&&D.length<48){D.push(d);d=wshift(d,1)}const cut=d<=last;
      const cell=c=>{const col=CS_SCOL[csAmbIdx(c.a)%CS_SCOL.length];return`<i class="ctsk${c.q?' q':c.m?' m':c.n?' n':''}" style="--c:${esc(col)};--ci:${lum(col)>.6?'#111':'#fff'}" title="${esc(ctTag(c.a))}${c.q?' · se quita de este día':c.m?' · sector modelo':c.n?' · nuevo':' · queda igual'}">${esc(c.a.code)}</i>`};
      return`<div class="ctsg"><table><thead><tr><th></th>${D.map(x=>`<th${x.slice(5,7)!==(D[D.indexOf(x)-1]||x).slice(5,7)||x===D[0]?` class="mo"`:''}><small>${WD[pd(x).getUTCDay()]}</small>${x.slice(8)}</th>`).join('')}</tr></thead><tbody>${pl.grid.map(r=>`<tr><th>${esc(r.name)}</th>${D.map(x=>`<td>${r.C.filter(c=>c.d===x).sort((p,q)=>(p.q||0)-(q.q||0)).map(cell).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="note ctslg"><i class="ctsk m" style="--c:#888;--ci:#fff">${esc(a0.code)}</i> sector modelo <i class="ctsk n" style="--c:#888;--ci:#fff">A</i> cambia de día <i class="ctsk" style="--c:#888;--ci:#fff">A</i> queda igual <i class="ctsk q" style="--c:#888">A</i> se quita de ese día${cut?` · se muestran los primeros ${D.length} días hábiles (desde el ${fmtD(pl.d0)})`:` · desde el ${fmtD(pl.d0)}`}</p>`};
  const prev=()=>{all=($('#cts_f')||{}).value!=='sel';const pl=ctSincPlan(fid,ambId,KS(),cfg());const df=pl.end0&&pl.end1?wdist(pl.end0,pl.end1):0;
    $('#cts_prev').innerHTML=pl.warn?esc(pl.warn):`${draw(pl)}<details class="ctsd"><summary>Detalle por fila</summary><table class="ctpt"><thead><tr><th>Fila</th><th>Cada sector dura</th><th>Empieza uno cada</th><th>Sectores que se rehacen</th></tr></thead><tbody>${pl.rows.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td>${dd(r.dur)}</td><td>${dd(r.takt)}</td><td>${r.n||'—'}</td></tr>`).join('')}</tbody></table></details>
      ${!pl.ops.length?'<p class="note">El tren ya está así desde ese sector: no hay cambios.</p>':`<p class="note">Se programan ${pl.add} día(s) y se quitan ${pl.rem} de lo que estaba desde mañana.</p>`}
      ${pl.end1?`<p class="note" id="cts_end">Estas filas terminan el <b>${fmtD(pl.end1)}</b>${pl.end0&&pl.end0!==pl.end1?` (antes: ${fmtD(pl.end0)}): <b>${dd(Math.abs(df))} hábil${Math.abs(df)===1?'':'es'} ${df>0?'después':'antes'}</b>`:pl.end0?': la misma fecha que antes':''}.</p>`:''}
      ${pl.done?`<p class="note">${pl.done} sector(es) ya cumplidos en Campo se dejan como están.</p>`:''}${pl.skip.length&&!all?`<p class="ctwarn">⚠ Sin ${esc(a0.code)} programado desde mañana, no se sinceran: ${esc(pl.skip.slice(0,4).join(', '))}${pl.skip.length>4?` y ${pl.skip.length-4} más`:''}.</p>`:''}`;return pl};
  prev();m.addEventListener('change',prev);m.addEventListener('input',e=>{if(e.target.type==='number')prev()});const close=()=>m.remove();m.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  m.addEventListener('click',e=>{if(e.target===m){close();return}const b=e.target.closest('[data-cts]');if(!b)return;if(b.dataset.cts==='x'){close();return}const pl=prev();if(pl.warn||!pl.ops.length){toast(pl.warn||'El tren ya está así desde ese sector: no hay cambios.');return}close();
    const df=pl.end0&&pl.end1?wdist(pl.end0,pl.end1):0;apply(pl.ops,`Tren: sincerar desde ${a0.code}`,()=>{toast(`Tren sincerado desde ${a0.code}: ${pl.rows.length} fila${pl.rows.length>1?'s':''}${df?`, termina ${dd(Math.abs(df))} ${df>0?'después':'antes'}`:''}`,'Deshacer',undo);ctRedraw()})});
  setTimeout(()=>{const f=$('#cts_r');if(f)f.focus()},30)}

/* ---------- ficha de un chip ---------- */
function ctFicha(btn,id){const x=S.act.get(id);if(!x)return;const a=S.amb.get(x.ambId),s=csSecOf(a),p=S.pis.get(s&&s.pisoId),g=(s&&s.grp)||'';const c=csCatOf(x),con=conOf(x.sc);
  const ds=x.days||[];const rd=persRend(x);const per=hasM(x)&&rd?Math.ceil(x.metrado/rd/Math.max(1,ds.length)):null;const lst=c&&c.vac&&typeof libState==='function'?libState(x):'';
  const resL=[...S.res.values()].filter(r=>r.actId===x.id&&r.status!=='lib');
  openPop(btn,`<div class="cspop"><b>${esc(x.name)}</b><dl><dt>Nivel</dt><dd>${esc(p?p.name:'')} · ${g==='A'?'piso':'techo'} (${esc(csPisoTag(p,g))})</dd><dt>Sector</dt><dd>${esc(a?a.name:'')} · ${esc(ctFrName(ctFrOfAct(x)))}</dd><dt>Días</dt><dd>${ds.map(fmtD).join(', ')||'—'}</dd><dt>Ejecutor</dt><dd>${esc(con.name)}${con.casa?' (casa)':''}</dd>
    ${hasM(x)?`<dt>Metrado</dt><dd class="mono">${x.metrado} ${esc(x.und||'')}${x.mp!=null?(+x.metrado===+x.mp?' <span class="mu">· del plano</span>':` <span class="ctmh">· a mano (plano: ${x.mp})</span>`):''}</dd>`:''}${rd?`<dt>Rend.</dt><dd class="mono">${rd} ${esc(x.und||'')}/persona·día</dd>`:''}${per?`<dt>Personal</dt><dd class="mono">${per} por día</dd>`:''}
    ${c&&c.vac?`<dt>Liberación</dt><dd>${lst&&typeof LST!=='undefined'&&LST[lst]?esc(LST[lst].t):'Sin solicitar'}</dd>`:''}</dl>${resL.length?`<div class="cspr">⚠ ${resL.map(r=>esc(r.desc||r.text||r.type||'Restricción')).join(' · ')}</div>`:''}
    <div class="csrow"><button class="ib" data-do="grid">Ver en la grilla</button>${ctEd()&&x.mp!=null&&+x.metrado!==+x.mp?'<button class="ib" data-do="mp">Volver al metrado del plano</button>':''}</div></div>`,{mp:()=>ctMetPlano(x.id),grid:()=>{U.lkV='grid';U.piso=s?s.pisoId:'';U.sector=s?s.id:'';saveUI();requestRender()}})}

/** metrado tocado a mano → el que se midió en el plano al generar (`acts.mp`, lo pone `wsAdd` al programar); reparte de nuevo lo que falta */
function ctMetPlano(id){const x=S.act.get(id);if(!x||x.mp==null||!ctEd())return;const o={...x,metrado:+x.mp};delete o.id;if(x.qty)o.qty=ctQty(x,x.days||[],+x.mp,todayIso());apply([op('acts',id,o)],'Metrado del plano',()=>toast('Metrado del plano repuesto'))}
/* ---------- eventos ---------- */
const ctCellOf=t=>{const td=t&&t.closest&&t.closest('td.ctc');if(!td)return null;const tr=td.closest('tr[data-ri]');return tr?{fid:tr.dataset.ctf,ri:+tr.dataset.ri,di:+td.dataset.di,td}:null};
function ctWire(el){
  el.addEventListener('pointerdown',e=>{CT.pt=e.pointerType;if(!CS()||!ctEd()||e.button!==0)return;const t=e.target;if(t.closest('.ctedi,.ctsug'))return;
    if(t.dataset&&t.dataset.ctfh){e.preventDefault();CT.drag={k:'fill',prev:new Set()};DRAGGING=true;return}
    CT.pt=e.pointerType;if(e.pointerType!=='mouse'&&(ctCellOf(t)||t.closest('td.ctlab'))){CT.lpDone=false;if(CT.lp)clearTimeout(CT.lp.t);CT.lp={x:e.clientX,y:e.clientY,t:setTimeout(()=>ctLong(t),480)}}
    const c=ctCellOf(t);if(!c)return;if(CT.ed)ctEdCommit(0);
    if(e.pointerType!=='mouse'){/* táctil: un toque elige la celda; otro toque en la misma, escribir */if(!CT.tsel&&CT.cur&&CT.cur.fid===c.fid&&CT.cur.ri===c.ri&&CT.cur.di===c.di&&!CT.a){CT.touchEd=true}return}
    e.preventDefault();{const ae=document.activeElement;if(ae&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)&&!ae.closest('.ctedi'))ae.blur()}/* venías de Buscar o de Sector: el foco seguía allá y lo que tecleabas no llegaba a la celda */
    if(e.ctrlKey||e.metaKey){ctMark(c);return}const R=ctRect();
    if(R&&!e.shiftKey&&R.fid===c.fid&&c.ri>=R.r0&&c.ri<=R.r1&&c.di>=R.d0&&c.di<=R.d1&&(R.r0!==R.r1||R.d0!==R.d1)){CT.drag={k:'move',a:c,d:{r:0,c:0},prev:new Set()};DRAGGING=true;return}
    ctSelect({fid:c.fid,ri:c.ri,di:c.di},e.shiftKey);CT.drag={k:'sel'};DRAGGING=true});
  el.addEventListener('click',e=>{if(!CS())return;const t=e.target;const ed=ctEd();
    if(CT.lpDone&&(ctCellOf(t)||t.closest('td.ctlab'))){CT.lpDone=false;return}/* el toque largo ya abrió el menú */
    const tm=t.closest('[data-cttm]');if(tm){const v=tm.dataset.cttm;CT.tsel=v==='0'?'':v;CT.tanc=false;if(v!=='m'&&CT.mk.size){CT.mk.clear()}if(v==='m'){CT.a=null;CT.cur=null}ctPaint();return}
    const tt=t.closest('[data-ctt]');if(tt){const k=tt.dataset.ctt;if(k==='ed'){ctEdit(null)}else if(k==='ps')ctPaste(0);else if(k==='mn'){const td=ctTd(CT.cur);if(td)ctCellMenu(td)}else if(k==='rm'){const[key]=[...CT.rows];const tr=document.querySelector(`#ctw tr[data-ctf="${CSS.escape(CT.rfr)}"][data-ctr="${CSS.escape(key.slice(CT.rfr.length+1))}"]`);const lb=tr&&tr.querySelector('td.ctlab');if(lb)ctRowMenu(lb,CT.rfr,key.slice(CT.rfr.length+1))}return}
    if(t.closest('[data-ctcol]')){ctConCols();return}
    const sd=t.closest('[data-ctsd]');if(sd){ctSeedPop(sd,sd.dataset.ctsd,'tip');return}const pj=t.closest('[data-ctpj]');if(pj){ctProjOpen(pj.dataset.ctpj);return}
    const fm=t.closest('[data-ctfm]');if(fm){ctFrMenu(fm,fm.dataset.ctfm);return}
    const mb=t.closest('[data-ctmk]');if(mb){if(mb.dataset.ctmk==='x'){CT.mk.clear();ctPaint()}else ctShift(mb.dataset.ctmk);return}
    const ba=t.closest('[data-cta]');if(ba){const k=ba.dataset.cta;if(k==='l')ctShift(-1);else if(k==='r')ctShift(1);else if(k==='del')ctClear();else if(k==='copy')ctCopy();else if(k==='cut')ctCopy(true);else if(k==='x'){CT.a=null;ctPaint()}else if(k==='clr'){CT.clip=null;CT.rclip=null;ctRedraw()}return}
    const br=t.closest('[data-ctra]');if(br){const k=br.dataset.ctra;const{fid,sel}=ctRowSel();if(k==='ins')ctRowInsert(br,fid,sel.length?sel[sel.length-1].k:null);else if(k==='copy')ctRowCopy();else if(k==='paste')ctRowPaste(fid,sel.length?sel[sel.length-1].k:null);
      else if(k==='up')ctRowMove(-1);else if(k==='dn')ctRowMove(1);else if(k==='ren')ctRowRen(br);else if(k==='del')ctRowDel();else if(k==='x'){CT.rows.clear();ctRedraw()}return}
    const ch=t.closest('[data-csa]');if(ch&&!ed){e.stopPropagation();ctFicha(ch,ch.dataset.csa);return}
    if(!ed)return;
    const lab=t.closest('td.ctlab');if(lab){const tr=lab.closest('tr[data-ctr]');const fid=tr.dataset.ctf,k=tr.dataset.ctr;const key=fid+'|'+k;CT.cur=CT.a=null;
      if(CT.rfr!==fid){CT.rows.clear();CT.rfr=fid}
      if(e.shiftKey&&CT.rows.size){const R=ctRows(fid).map(r=>r.k);const idx=[...CT.rows].map(x=>R.indexOf(x.slice(fid.length+1))).filter(i=>i>=0);const i0=Math.min(...idx,R.indexOf(k)),i1=Math.max(...idx,R.indexOf(k));for(let i=i0;i<=i1;i++)CT.rows.add(fid+'|'+R[i])}
      else if(e.ctrlKey||e.metaKey||(CT.tsel&&CT.pt&&CT.pt!=='mouse')){if(CT.rows.has(key))CT.rows.delete(key);else CT.rows.add(key)}else CT.rows=new Set(CT.rows.size===1&&CT.rows.has(key)?[]:[key]);ctRedraw();return}
    const c=ctCellOf(t);if(c&&CT.pt&&CT.pt!=='mouse'){/* táctil */if(CT.tsel==='m'){ctMark(c);return}if(CT.tsel==='b'){const x=!!(CT.tanc&&CT.cur&&CT.cur.fid===c.fid);ctSelect({fid:c.fid,ri:c.ri,di:c.di},x);CT.tanc=!x;return}/* 1.er toque: esquina; 2.º: la otra esquina; 3.º: bloque nuevo */if(CT.touchEd){CT.touchEd=false;ctEdit(null)}else ctSelect({fid:c.fid,ri:c.ri,di:c.di},false)}});
  el.addEventListener('dblclick',e=>{if(!ctEd())return;const c=ctCellOf(e.target);if(c){e.preventDefault();CT.cur={fid:c.fid,ri:c.ri,di:c.di};CT.a=null;ctPaint();ctEdit(null);return}
    const ch=e.target.closest('[data-csa]');if(ch){e.preventDefault();ctFicha(ch,ch.dataset.csa)}});
  el.addEventListener('contextmenu',e=>{if(!CS())return;if(CT.pt&&CT.pt!=='mouse'){/* tablet: el toque largo lo maneja ctLong (Android también lanza contextmenu) */if(ctCellOf(e.target)||e.target.closest('td.ctlab')||e.target.closest('#ctw tbody td')){e.preventDefault();ctLong(e.target)}return}if(ctCtx(e.target))e.preventDefault()})}
/** clic derecho o toque largo sobre t; true si lo manejó */
function ctCtx(t){if(!CS())return false;if(!ctEd()){if(typeof csEd==='function'&&csEd()&&t.closest('#ctw tbody td')){toast('Para mover el tren, entra a ✎ Programar.');return true}return false}
    const lab=t.closest('td.ctlab');if(lab){const tr=lab.closest('tr[data-ctr]');ctRowMenu(lab,tr.dataset.ctf,tr.dataset.ctr);return true}
    const c=ctCellOf(t);if(!c)return false;const R=ctRect();if(ctRowsSelAt(c)){CT.mk.clear();CT.cur={fid:c.fid,ri:c.ri,di:c.di};CT.a=null;ctPaint()}else if(CT.mk.size>1&&CT.mkf===c.fid&&CT.mk.get(c.ri)===c.di){CT.cur={fid:c.fid,ri:c.ri,di:c.di};CT.a=null;ctPaint()}else if(!(R&&R.fid===c.fid&&c.ri>=R.r0&&c.ri<=R.r1&&c.di>=R.d0&&c.di<=R.d1))ctSelect({fid:c.fid,ri:c.ri,di:c.di},false);ctCellMenu(c.td);return true}
document.addEventListener('pointermove',e=>{if(CT.lp&&Math.hypot(e.clientX-CT.lp.x,e.clientY-CT.lp.y)>10){clearTimeout(CT.lp.t);CT.lp=null}const D=CT.drag;if(!D)return;const el=document.elementFromPoint(e.clientX,e.clientY);const c=ctCellOf(el);if(!c||!CT.cur||c.fid!==CT.cur.fid)return;
  if(D.k==='sel'){if(CT.cur.ri!==c.ri||CT.cur.di!==c.di){if(!CT.a)CT.a=CT.cur;CT.cur={fid:c.fid,ri:c.ri,di:c.di};ctPaint()}}
  else if(D.k==='fill'){if(D.to!==c.di){D.to=c.di;D.prev=new Set(ctFillPlan(c.di).map(p=>p.ri+'|'+p.di));ctPaint()}}
  else if(D.k==='move'){const d={r:c.ri-D.a.ri,c:c.di-D.a.di};if(d.r!==D.d.r||d.c!==D.d.c){D.d=d;const R=ctRect();D.prev=new Set();for(let ri=R.r0;ri<=R.r1;ri++)for(let di=R.d0;di<=R.d1;di++)D.prev.add((ri+d.r)+'|'+(di+d.c));ctPaint()}}});
/* al soltar el dedo tras el toque largo, el navegador puede mandar un clic al menú recién abierto bajo el dedo (abría la Ficha u otra opción
   sin querer, 10-12-2026): ese clic se descarta; un toque nuevo sí cuenta */
document.addEventListener('pointerdown',()=>{if(CT.lpEat===2)CT.lpEat=0},true);document.addEventListener('pointerup',()=>{if(CT.lpEat===1){CT.lpEat=2;setTimeout(()=>{if(CT.lpEat===2)CT.lpEat=0},700)}},true);
document.addEventListener('click',e=>{if(CT.lpEat===2){CT.lpEat=0;if(e.target.closest&&e.target.closest('#pop')){e.preventDefault();e.stopPropagation()}}},true);
const ctLpEnd=()=>{if(CT.lp){clearTimeout(CT.lp.t);CT.lp=null}};document.addEventListener('pointercancel',()=>{ctLpEnd();if(CT.drag){CT.drag=null;DRAGGING=false;ctPaint()}});/* arrastre cortado por el sistema: no queda trabado ni aplica nada *//* el desplazamiento ya no cancela el toque largo: el Tren se desplaza solo tras Enter y lo cortaba (10-12-2026); si el dedo arrastra, el navegador manda pointercancel */
document.addEventListener('pointerup',()=>{ctLpEnd();const D=CT.drag;if(!D)return;CT.drag=null;DRAGGING=false;
  if(D.k==='fill'&&D.to!=null)ctFillDo(D.to);else if(D.k==='move'&&(D.d.r||D.d.c)){if(!ctMoveRect(0,D.d.r,D.d.c))ctPaint()}else if(D.k==='move')ctSelect({fid:D.a.fid,ri:D.a.ri,di:D.a.di});else ctPaint();setTimeout(()=>{if(typeof flushDeferred==='function')flushDeferred()},0)});
document.addEventListener('pointerdown',e=>{if(CT.ed&&!e.target.closest('.ctedi,.ctsug,td.ctc'))ctEdCommit(0)},true);
document.addEventListener('mousedown',e=>{const b=e.target.closest&&e.target.closest('.ctsug [data-ctsg]');if(b&&CT.ed){e.preventDefault();const L=CT.ed.sg._L||[];const o=L[+b.dataset.ctsg];if(o){CT.ed.inp.value=o.t;CT.ed.k=+b.dataset.ctsg;ctEdCommit(1)}}},true);
document.addEventListener('keydown',e=>{if(!CS()||U.tab!=='look'||U.lkV!=='tren'||!ctEd()||CT.ed)return;const a=document.activeElement;if(a&&(/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)||a.isContentEditable))return;if(document.querySelector('.lqm'))return;
  if(typeof pop!=='undefined'&&!pop.hidden)return;
  const mod=e.ctrlKey||e.metaKey;const stop=()=>{e.preventDefault();e.stopPropagation()};
  if(CT.rows.size){if(mod&&e.key.toLowerCase()==='c'){stop();ctRowCopy();return}
    if(mod&&e.key.toLowerCase()==='v'&&CT.rclip){stop();const{fid,sel}=ctRowSel();ctRowPaste(fid,sel.length?sel[sel.length-1].k:null);return}
    if(e.key==='Delete'){stop();ctRowDel();return}if(e.key==='Escape'){CT.rows.clear();ctRedraw();return}return}
  const c=CT.cur;if(!c)return;const N=ctRows(c.fid).length,M=CT.days.length;
  if(e.key==='Escape'&&CT.mk.size){stop();CT.mk.clear();ctPaint();return}
  if(e.altKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){stop();ctShift(e.key==='ArrowLeft'?-1:1);return}/* corre o adelanta las filas elegidas: ya no monta el bloque sobre el día vecino (09-12-2026) */
  const mv={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
  if(mv&&!mod){stop();const n={fid:c.fid,ri:Math.max(0,Math.min(N-1,c.ri+mv[0])),di:Math.max(0,Math.min(M-1,c.di+mv[1]))};if(mv[0]){const Rw=ctRows(c.fid);while(Rw[n.ri]&&ctHid(c.fid,Rw[n.ri].k)&&n.ri+mv[0]>=0&&n.ri+mv[0]<N)n.ri+=mv[0];if(Rw[n.ri]&&ctHid(c.fid,Rw[n.ri].k))n.ri=c.ri}if(e.shiftKey){if(!CT.a)CT.a=c;CT.cur=n}else{CT.cur=n;CT.a=null}ctPaint();ctScroll();return}
  if(e.key==='Delete'||e.key==='Backspace'){stop();ctClear();return}
  if(mod&&e.key.toLowerCase()==='c'){stop();ctCopy();return}if(mod&&e.key.toLowerCase()==='x'){stop();ctCopy(true);return}if(mod&&e.key.toLowerCase()==='v'){stop();ctPaste(0);return}
  if(e.key==='Enter'||e.key==='F2'){stop();ctEdit(null);return}
  if(e.key==='Escape'){if(CT.a){CT.a=null;ctPaint()}else{CT.cur=null;ctPaint()}return}
  if(!mod&&!e.altKey&&e.key.length===1&&/[\p{L}\p{N}]/u.test(e.key)){stop();ctEdit(e.key)}},true);
