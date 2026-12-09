"use strict";
/* Casco › Lookahead › Vista «Tren tipo» (07-12-2026, bosquejo aprobado por el dueño; `docs/ia/casco.md` «Lookahead de Casco nuevo»).
   Primera entrega: armar el tren tipo de un frente y «jalarlo» a los sectores de un nivel.
   - Tren tipo: un sector, días relativos (D1, D2…), en formato de lookahead clásico: fila = partida escrita libre (si coincide con el catálogo
     toma su ejecutor y la fuente de su metrado), columnas = días, se pinta con clic o arrastrando. Filas libres: insertar, duplicar, copiar,
     pegar, subir, bajar, mover un día y quitar; Ctrl+Z deshace los cambios del tren tipo.
   - Se guarda en `ktr/tt_<frente>` `{tt:true, fr, rows:[{k,name,sc,cat,d:[0,1…]}], rit}` (colección que ya existe; no toca reglas). `k` = 'c:<partida>'
     si es del catálogo o un id propio (va a `acts.trw`), igual que las filas del Tren (`ctKey`), así las dos vistas leen las mismas actividades.
   - Continuar (`kttPlan`), a los sectores de un nivel o «Hasta» otro nivel (tren continuo, con días de espera entre niveles): el sector i empieza i × ritmo días hábiles después del primero, en el orden de la
     Sectorización. Cada barra es una actividad normal (`acts`) con el metrado del sector (`ambientes.met`, que «Aplicar» llena con lo medido
     en la planta digitalizada). Lo ya programado: hoy y lo pasado se conservan, lo futuro de esas partidas se reemplaza. Avisa, no bloquea. */

const KTT={fr:'',lv:'',to:'',gap:0,ini:'',h:[],clip:null,drag:null};
const kttId=fid=>'tt_'+fid;
const kttEd=()=>typeof ctEd==='function'&&ctEd();
function kttDoc(fid){const d=KTR.get(kttId(fid));return d&&d.tt&&Array.isArray(d.rows)?d:null}
const kttClean=R=>R.map(r=>({k:r.k,name:String(r.name||'').trim(),sc:r.sc||'',cat:r.cat||null,d:[...new Set((r.d||[]).map(Number).filter(n=>n>=0&&n<200))].sort((a,b)=>a-b)}));
function kttRows(fid){const d=kttDoc(fid);return d?kttClean(d.rows):[]}
const kttRit=fid=>{const d=kttDoc(fid);return d&&+d.rit===2?2:1};
/** guarda el tren tipo del frente (y deja el anterior en el historial para Ctrl+Z) */
function kttSave(fid,rows,up,noHist){if(!kttEd())return;if(!noHist){KTT.h.push({fid,rows:kttRows(fid),rit:kttRit(fid)});if(KTT.h.length>60)KTT.h.shift()}
  const doc={tt:true,fr:fid,rows:kttClean(rows),rit:kttRit(fid),...(up||{}),by:me.email,t:NOW()};KTR.set(kttId(fid),{...doc,id:kttId(fid)});
  fcol('ktr').doc(kttId(fid)).set(doc).catch(e=>toast('No se pudo guardar el tren tipo: '+(e&&e.code||e)));kttRedraw()}
function kttUndo(){const s=KTT.h.pop();if(!s){toast('No hay más cambios del tren tipo que deshacer.');return}kttSave(s.fid,s.rows,{rit:s.rit},true);toast('Cambio del tren tipo deshecho')}
const kttRedraw=()=>{const el=document.getElementById('ttw');if(el)el._h='';requestRender()};
/* Ventana flotante (09-12-2026, pedido del dueño): el Tren tipo ya no es una vista aparte de Lookahead › Vista; se abre encima del Tren con
   «Ver su tren tipo» de cada frente. `#ttw` vive dentro de `#kttov`; `kttSync` lo redibuja con cada render del Lookahead mientras está abierta. */
function kttOpen(fid){if(fid){KTT.fr=fid;KTT.lv='';KTT.to=''}let m=document.getElementById('kttov');
  if(!m){m=document.createElement('div');m.id='kttov';m.className='lqm kttov';
    m.innerHTML='<div class="kttwin" role="dialog" aria-modal="true" aria-label="Tren tipo"><div class="kttwh"><b>Tren tipo</b><span class="mu">la secuencia de un sector: se arma aquí y se continúa a los niveles</span><span class="kttsp"></span><button type="button" class="ib" data-kttx title="Volver al Tren (Esc)">✕ Cerrar</button></div><div id="ttw" class="ttw"></div></div>';
    document.body.appendChild(m);m.querySelector('[data-kttx]').onclick=kttClose}
  kttSync()}
function kttClose(){const m=document.getElementById('kttov');if(m)m.remove();KTT.drag=null;if(typeof closePop==='function')closePop()}
function kttSync(){const el=document.getElementById('ttw');if(!el)return;if(!CS()||U.tab!=='look'){kttClose();return}csTipoRender(el)}
/** fila a partir de un nombre escrito: la partida del catálogo de Estructura con ese nombre, o una fila libre */
function kttRowFor(name,rows){name=String(name||'').trim();if(!name)return null;const used=new Set(rows.map(r=>r.k));const c=csCats('E').find(c=>mnk(c.name)===mnk(name));
  if(c&&!used.has('c:'+c.id))return{k:'c:'+c.id,name:c.name,sc:c.sc||'',cat:c.id,d:[]};return{k:uid('r'),name,sc:c?c.sc||'':'',cat:c?c.id:null,d:[]}}
/** la secuencia típica del catálogo (desfase y días por sector de cada partida de Estructura) */
function kttTipica(){return csCats('E').filter(c=>c.off!=null||c.dur!=null).map(c=>{const o=Math.max(0,+c.off||0),n=Math.max(1,+c.dur||1);return{k:'c:'+c.id,name:c.name,sc:c.sc||'',cat:c.id,d:Array.from({length:n},(_,i)=>o+i)}})}
const kttCat=r=>r.cat?MX.cat.get(r.cat):null;
/** de dónde sale el metrado de la fila al continuar */
function kttSrc(r){const c=kttCat(r);if(!c)return{t:'a mano',h:'Partida fuera del catálogo: el metrado se escribe después en cada actividad.'};
  if(typeof csaCatK==='function'&&csaCatK(c))return{t:`del plano · ${c.und||''}`,h:'Se mide en la planta digitalizada, sector por sector.'};
  if(+c.rat>0)return{t:`por incidencia · ${c.und||''}`,h:`Área del sector × ${c.rat} ${c.und||''}/m².`};return{t:c.und?`sin metrado · ${c.und}`:'sin metrado',h:'La partida no se mide en el plano ni tiene incidencia por m².'}}
const kttAt=(d,n)=>n>0?wshift(d,n):d;
function kttFr(){const F=csFrs();if(!F.length)return null;return F.find(f=>f.id===KTT.fr)||F[0]}
function kttLv(f){const L=csFrLv(f);if(!L.length)return null;return L.find(p=>p.id===KTT.lv)||L.find(p=>p.id===U.piso)||L[0]}
const kttIni=()=>{const t=csTomorrow();return KTT.ini&&KTT.ini>=t?csNextWork(KTT.ini):t};

/** reparte el metrado m entre los días: lo ya reportado (hoy y pasado) se respeta y el resto va parejo a los días futuros */
function kttQty(x,days,m,today){const q={};let done=0;const keep=days.filter(d=>d<=today);for(const d of keep)if(x&&x.qty&&x.qty[d]!=null){q[d]=x.qty[d];done+=+x.qty[d]||0}const fut=days.filter(d=>d>today);const rem=Math.max(0,(+m||0)-done);for(const d of fut)q[d]=Math.round(rem/fut.length*100)/100;return q}
/** niveles a los que se continúa: del elegido al «Hasta» (por defecto, solo el elegido) */
function kttLvs(f,p){const L=csFrLv(f);const i=L.findIndex(x=>x.id===p.id);if(i<0)return[p];const j=Math.max(i,L.findIndex(x=>x.id===KTT.to));return L.slice(i,j+1)}
/** plan de «Continuar» en los niveles LV (uno o varios): {ops, secs:[{a,p,ini,fin}], lvs:[{p,n,ini,fin}], add, upd, same, met, skip[], warn[]}.
    Tren continuo: el primer sector de un nivel sigue al último del nivel de abajo (+ `gap` días hábiles entre niveles). Lo ya programado: hoy y lo
    pasado se conservan y lo futuro se reemplaza. El metrado de una actividad solo se actualiza si nadie lo tocó a mano (`metrado === mp`). */
function kttPlan(f,LV,rows,rit,ini,gap){if(!Array.isArray(LV))LV=[LV];const today=todayIso();const out={ops:[],secs:[],lvs:[],add:0,upd:0,same:0,met:0,warn:[],sinMet:0,skip:[],early:0};const live=ctLive();const R=rows.filter(r=>r.d.length&&r.name);
  const vacEnd=Math.max(-1,...R.filter(r=>{const c=kttCat(r);return c&&c.vac}).map(r=>r.d[r.d.length-1]));let n=0,jl=0,prev=null;
  for(const p of LV){const A=ctSecs(p.id,'E',f.id);if(!A.length){out.skip.push(p.name);continue}const base=n*rit+jl*(+gap||0);const cur=[];const L={p,n:A.length,ini:'',fin:''};
    A.forEach((a,i)=>{const off=base+i*rit;const st=kttAt(ini,off);let fin=st;cur.push(off);
      if(prev&&vacEnd>=0&&off<=prev[Math.min(i,prev.length-1)]+vacEnd)out.early++;
      R.forEach((r,ri)=>{const c=kttCat(r);const days=r.d.map(o=>kttAt(st,o));if(days[days.length-1]>fin)fin=days[days.length-1];const mt=c&&a.met&&+a.met[c.id]>0?+a.met[c.id]:0;const tag=LV.length>1?`${p.name} ${a.code}`:a.code;
        if(c&&c.vac&&f.vac>0&&mt>f.vac*1.001)out.warn.push(`${tag}: ${r.name} pide ${Math.round(mt*10)/10} ${c.und||''} y el frente vacía ${f.vac} por día.`);
        if(c&&+c.rend>0&&mt>0&&f.cua&&+f.cua[c.id]>0){const need=Math.ceil(mt/(c.rend*days.length)-1e-9);if(need>+f.cua[c.id])out.warn.push(`${tag}: ${r.name} necesita ${need} persona(s) en ${days.length} día(s) y el frente tiene ${f.cua[c.id]}.`)}
        const x=live.find(y=>y.ambId===a.id&&ctKey(y)===r.k);
        if(x){const keep=(x.days||[]).filter(d=>d<=today);const nd=[...new Set([...keep,...days.filter(d=>d>today)])].sort();const sameD=nd.join()===(x.days||[]).join();
          const mpNew=mt>0&&x.mp!=null&&+x.metrado===+x.mp&&Math.abs(mt-x.mp)>0.005;if(sameD&&!mpNew){out.same++;return}
          const o={...x,days:nd};delete o.id;if(mpNew){o.metrado=mt;o.mp=mt;out.met++}if(x.qty||(o.metrado&&x.qa))o.qty=kttQty(x,nd,o.metrado,today);
          out.ops.push(op('acts',x.id,o));if(!sameD)out.upd++;return}
        const nw={ambId:a.id,sc:r.sc||'',name:r.name,und:(c&&c.und)||'',days,order:(ri+1)*10};if(!r.k.startsWith('c:'))nw.trw=r.k;
        if(mt){nw.metrado=mt;nw.mp=mt;nw.qa=true;nw.qty=kttQty(null,days,mt,today)}else out.sinMet++;
        out.ops.push(op('acts',uid('a'),nw));out.add++});
      if(!L.ini)L.ini=st;if(fin>L.fin)L.fin=fin;out.secs.push({a,p,ini:st,fin})});
    out.lvs.push(L);prev=cur;n+=A.length;jl++}
  if(out.early)out.warn.unshift(`En ${out.early} sector(es) el nivel de arriba empieza antes de vaciar ese mismo sector abajo: sube los días entre niveles o revisa el tren.`);
  return out}
async function kttGo(){const f=kttFr(),p=f&&kttLv(f);if(!f||!p||!kttEd())return;const rows=kttRows(f.id).filter(r=>r.d.length&&r.name);if(!rows.length){toast('Pinta al menos un día en alguna partida del tren tipo.');return}
  const LV=kttLvs(f,p);const P=kttPlan(f,LV,rows,kttRit(f.id),kttIni(),KTT.gap);if(!P.secs.length){toast(`${LV.length>1?'Esos niveles no tienen':p.name+' no tiene'} sectores de ${f.name}: aplícalos en Sectorización › Sectorizar.`);return}
  if(!P.ops.length){toast('Ya está programado igual que el tren tipo: no hay nada que cambiar.');return}
  const s0=P.secs[0],s1=P.secs[P.secs.length-1];const big=P.ops.length>450;const many=P.lvs.length>1;
  const ok=await uiAsk({title:many?`Continuar el tren en ${P.lvs.length} niveles · ${f.name}`:`Continuar el tren en ${P.lvs[0].p.name} · ${f.name}`,tone:P.warn.length||big?'warn':'info',
    text:many?`De ${P.lvs[0].p.name} a ${P.lvs[P.lvs.length-1].p.name}: ${P.secs.length} sector(es) × ${rows.length} partida(s). Empieza el ${fmtD(s0.ini)} y termina el ${fmtD(P.lvs[P.lvs.length-1].fin)}.`:`${P.secs.length} sector(es) (${P.secs.map(s=>s.a.code).join(', ')}) × ${rows.length} partida(s). ${s0.a.code} empieza el ${fmtD(s0.ini)} y ${s1.a.code} termina el ${fmtD(s1.fin)}.`,
    list:[`Se crean ${P.add} actividad(es)${P.add-P.sinMet>0?`, ${P.add-P.sinMet} con el metrado de su sector`:''}.`,...(P.upd?[`${P.upd} que ya existían cambian sus días futuros (hoy y lo pasado se conservan).`]:[]),...(P.met?[`${P.met} actualizan su metrado con el del plano (las que cambiaste a mano no se tocan).`]:[]),...(P.same?[`${P.same} ya estaban igual: no se tocan.`]:[]),...(P.skip.length?[`Sin sectores aplicados, se saltan: ${P.skip.join(', ')}.`]:[]),...P.warn.slice(0,6),...(P.warn.length>6?[`…y ${P.warn.length-6} aviso(s) más.`]:[])],
    note:big?`Son ${P.ops.length} cambios: se guardan por lotes y no se deshacen con Ctrl+Z. Si prefieres poder deshacer, continúa menos niveles a la vez.`:'Después puedes mover barras y cambiar metrados en la Grilla o en el Tren, como siempre. Con Deshacer.',ok:'Continuar',cancel:'Volver'});if(!ok)return;
  KTT.h=[];   /* desde aquí Ctrl+Z deshace lo programado, no el tren tipo */
  kttClose();   /* la ventana se cierra: el resultado se ve en el Tren, que está debajo */
  const fin=()=>toast(`Listo: ${P.add} actividad(es) nuevas${P.upd?` y ${P.upd} actualizadas`:''}. Ya están en el Tren.`);
  if(big)csBatchActs(P.ops).then(fin).catch(e=>toast('No se pudo guardar todo: '+(e&&e.code||e)));else apply(P.ops,many?`Tren tipo → ${P.lvs.length} niveles · ${f.name}`:`Tren tipo → ${p.name} · ${f.name}`,fin);kttRedraw()}

/* ---------- vista ---------- */
function csTipoRender(el){if(!el)return;if(!MX.ld.cat&&typeof ensureMcat==='function')ensureMcat();csKfrEnsure();csKtrEnsure();
  const ed=kttEd(),f=kttFr();
  if(!f){const h='<div class="callout">Primero crea un frente y sus sectores en <b>Sectorización</b>; el tren tipo se arma por frente.</div>';if(el._h!==h){el.innerHTML=h;el._h=h}return}
  KTT.fr=f.id;const p=kttLv(f);const rows=kttRows(f.id),rit=kttRit(f.id),ini=kttIni();const nd=Math.max(12,...rows.map(r=>(r.d[r.d.length-1]||0)+4));
  const LVp=p?kttLvs(f,p):[];const P=p?kttPlan(f,LVp,rows,rit,ini,KTT.gap):null;const live=ctLive();const dis=ed?'':' disabled';
  const key=JSON.stringify([f.id,p&&p.id,LVp.map(x=>x.id),KTT.gap,rows,rit,ini,ed,csFrs().map(x=>x.id+x.name),P&&P.secs.map(s=>[s.a.id,s.a.code,s.ini,s.fin,live.filter(y=>y.ambId===s.a.id).length]),P&&[P.add,P.upd,P.same,P.met,P.warn.length,P.skip.length],!!KTT.clip,KTT.h.length,[...S.con.values()].length,csCats('E').length]);
  kttWire(el);if(el._h===key)return;el._h=key;
  const cons=[...S.con.values()].filter(c=>!c.arch).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  const head=`<tr><th class="kttm"></th><th class="kttn">Partida <span class="mu">(escribe libre)</span></th><th>Ejecutor</th><th>Metrado</th>${Array.from({length:nd},(_,i)=>`<th class="kttd">D${i+1}</th>`).join('')}</tr>`;
  const body=rows.map((r,ri)=>{const s=kttSrc(r);const D=new Set(r.d);return`<tr data-kttr="${ri}"><td class="kttm">${ed?`<button type="button" class="ib kttb" data-ktt="menu:${ri}" aria-label="Opciones de la fila" title="Insertar, duplicar, copiar, mover o quitar la fila">⋯</button>`:''}</td>
    <td class="kttn"><input class="ci" data-kttf="name" list="kttcat" value="${esc(r.name)}"${dis} aria-label="Partida"></td>
    <td><select class="ci" data-kttf="sc"${dis} aria-label="Ejecutor"><option value="">—</option>${cons.map(c=>`<option value="${esc(c.id)}"${c.id===r.sc?' selected':''}>${esc(c.name)}</option>`).join('')}</select></td>
    <td class="mu ktts" title="${esc(s.h)}">${esc(s.t)}</td>${Array.from({length:nd},(_,i)=>`<td class="kttc${D.has(i)?' on':''}" data-kttc="${i}"></td>`).join('')}</tr>`}).join('');
  const add=ed?`<tr class="kttadd"><td class="kttm"></td><td class="kttn"><input class="ci" data-kttf="new" list="kttcat" placeholder="＋ escribe aquí una partida nueva…" aria-label="Partida nueva"></td><td colspan="${2+nd}"></td></tr>`:'';
  const lvT=P&&P.lvs.length>1?`<table class="t ktts2"><thead><tr><th>Nivel</th><th>Sectores</th><th>Empieza</th><th>Termina</th></tr></thead><tbody>${P.lvs.map(l=>`<tr><td><b>${esc(l.p.name)}</b></td><td>${l.n}</td><td>${fmtD(l.ini)}</td><td>${fmtD(l.fin)}</td></tr>`).join('')}</tbody></table>${P.skip.length?`<p class="mu kttp">Sin sectores aplicados (se saltan): ${esc(P.skip.join(', '))}.</p>`:''}`:'';
  const secT=!p?'':!P.secs.length?`<p class="mu kttp">${esc(p.name)} todavía no tiene sectores de ${esc(f.name)}. Créalos en Sectorización › Sectorizar con «Aplicar a este nivel».</p>`:
    (lvT||`<table class="t ktts2"><thead><tr><th>Sector</th><th>Empieza</th><th>Termina</th><th>Hoy tiene</th></tr></thead><tbody>${P.secs.map(s=>{const n=live.filter(y=>y.ambId===s.a.id).length;return`<tr><td><b>${esc(s.a.code)}</b></td><td>${fmtD(s.ini)}</td><td>${fmtD(s.fin)}</td><td class="mu">${n?n+' actividad(es)':'sin programar'}</td></tr>`}).join('')}</tbody></table>`)+`
     <p class="mu kttp">${P.ops.length?`Al continuar: ${P.add} actividad(es) nuevas${P.upd?`, ${P.upd} cambian sus días futuros`:''}${P.met?`, ${P.met} actualizan su metrado`:''}${P.same?`, ${P.same} ya están igual`:''}.${P.warn.length?` <b>${P.warn.length} aviso(s)</b> antes de aplicar.`:''}`:'Ya está programado igual que el tren tipo.'}</p>`;
  const LV=csFrLv(f);
  el.innerHTML=`<div class="kttw"><datalist id="kttcat">${csCats('E').map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist>
   <div class="csszr kttfr">${csFrs().map(x=>`<button type="button" class="ib${x.id===f.id?' on':''}" data-ktt="fr:${esc(x.id)}"><i class="csdot" style="--c:${esc(x.color||'#888')}"></i>${esc(x.name)}</button>`).join('')}${ed?'':'<span class="mu">Solo consulta: entra a ✎ Programar para cambiar el tren tipo.</span>'}</div>
   <div class="card kttcard"><div class="ktth"><b>1 · Tren tipo de ${esc(f.name)}</b><span class="mu">un sector, días hábiles seguidos</span><span class="kttsp"></span>
     ${ed?`<button type="button" class="ib" data-ktt="undo"${KTT.h.length?'':' disabled'} title="Deshace el último cambio del tren tipo (Ctrl+Z)">↶ Deshacer</button>${csFrs().length>1?'<button type="button" class="ib" data-ktt="copyfr">Copiar de otro frente</button>':''}<button type="button" class="ib" data-ktt="tip">Cargar secuencia típica</button>`:''}</div>
     <div class="kttsc"><table class="kttt${ed?' ed':''}"><thead>${head}</thead><tbody>${body}${add}</tbody></table></div>
     <p class="mu kttp">${rows.length?'Clic en un día para pintarlo o quitarlo; arrastra para pintar varios. En ⋯ de cada fila: insertar, duplicar, copiar, pegar, subir, bajar y quitar.':'Escribe la primera partida o carga la secuencia típica del catálogo.'}</p></div>
   <div class="card kttcard"><div class="ktth"><b>2 · Continuar</b><span class="mu">lleva el tren a los sectores</span><span class="kttsp"></span>
     <label class="kttl">Nivel <select class="ci" data-kttf="lv">${LV.map(x=>`<option value="${esc(x.id)}"${p&&x.id===p.id?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
     <label class="kttl">Hasta <select class="ci" data-kttf="to" title="Continúa el tren hacia arriba hasta este nivel">${LV.slice(Math.max(0,LV.findIndex(x=>p&&x.id===p.id))).map((x,i)=>`<option value="${esc(x.id)}"${LVp.length&&x.id===LVp[LVp.length-1].id?' selected':''}>${i?esc(x.name):'solo este nivel'}</option>`).join('')}</select></label>
     ${LVp.length>1?`<label class="kttl" title="Días hábiles de espera entre el último sector de un nivel y el primero del siguiente (0 = tren continuo)">Días entre niveles <input type="number" class="ci kttg" data-kttf="gap" min="0" max="30" value="${+KTT.gap||0}"></label>`:''}
     <span class="seg" role="group" aria-label="Ritmo"><button type="button" data-ktt="rit:1" class="${rit===1?'on':''}"${dis}>1 sector/día</button><button type="button" data-ktt="rit:2" class="${rit===2?'on':''}"${dis}>cada 2 días</button></span>
     <label class="kttl">Empieza <input type="date" class="ci" data-kttf="ini" value="${ini}" min="${csTomorrow()}"></label>
     ${ed?`<button type="button" class="ib pri" data-ktt="go"${P&&P.ops.length?'':' disabled'}>${LVp.length>1?`▸▸ A ${LVp.length} niveles`:'▸ A los sectores de este nivel'}</button>`:''}</div>
     ${secT}</div></div>`}
function kttRowMenu(btn,ri){const f=kttFr();if(!f)return;const R=kttRows(f.id);const r=R[ri];if(!r)return;const sv=()=>kttSave(f.id,R);
  openPop(btn,`<div class="ph">${esc(r.name||'Fila')}</div><button data-do="ia">Insertar fila arriba</button><button data-do="ib">Insertar fila abajo</button><button data-do="du">Duplicar</button><button data-do="cp">Copiar fila</button>${KTT.clip?'<button data-do="pa">Pegar debajo</button>':''}<button data-do="up"${ri?'':' disabled'}>Subir</button><button data-do="dn"${ri<R.length-1?'':' disabled'}>Bajar</button><button data-do="ml"${r.d.length&&r.d[0]>0?'':' disabled'}>Mover un día antes</button><button data-do="mr"${r.d.length?'':' disabled'}>Mover un día después</button><button data-do="de" class="dng">Quitar del tren tipo</button>`,
   {ia:()=>{R.splice(ri,0,{k:uid('r'),name:'',sc:'',cat:null,d:[]});sv();kttFocus(ri)},ib:()=>{R.splice(ri+1,0,{k:uid('r'),name:'',sc:'',cat:null,d:[]});sv();kttFocus(ri+1)},
    du:()=>{R.splice(ri+1,0,{...r,k:uid('r'),d:r.d.slice()});sv()},cp:()=>{KTT.clip={...r,d:r.d.slice()};toast('Fila copiada: «Pegar debajo» en el menú de otra fila (también en otro frente).');kttRedraw()},
    pa:()=>{const c=KTT.clip;R.splice(ri+1,0,{...c,k:R.some(x=>x.k===c.k)||!String(c.k).startsWith('c:')?uid('r'):c.k,d:c.d.slice()});sv()},
    up:()=>{[R[ri-1],R[ri]]=[R[ri],R[ri-1]];sv()},dn:()=>{[R[ri+1],R[ri]]=[R[ri],R[ri+1]];sv()},ml:()=>{r.d=r.d.map(x=>x-1);sv()},mr:()=>{r.d=r.d.map(x=>x+1);sv()},de:()=>{R.splice(ri,1);sv()}})}
const kttFocus=ri=>setTimeout(()=>{const i=document.querySelector(`#ttw tr[data-kttr="${ri}"] [data-kttf="name"]`);if(i)i.focus()},60);
async function kttTip(){const f=kttFr();if(!f)return;const T=kttTipica();if(!T.length){toast('El catálogo de Casco no tiene partidas de Estructura con su secuencia: cárgalo en Configuración › Casco.');return}
  if(kttRows(f.id).length&&!await uiAsk({title:'Cargar la secuencia típica',text:`Reemplaza el tren tipo de ${f.name} por la secuencia del catálogo (${T.length} partidas). Lo ya programado en el lookahead no cambia.`,ok:'Reemplazar',cancel:'Volver',tone:'warn'}))return;kttSave(f.id,T)}
function kttCopyFr(btn){const f=kttFr();if(!f)return;const O=csFrs().filter(x=>x.id!==f.id&&kttRows(x.id).length);if(!O.length){toast('Ningún otro frente tiene tren tipo todavía.');return}const H={};O.forEach((x,i)=>{H['f'+i]=()=>kttSave(f.id,kttRows(x.id).map(r=>({...r})),{rit:kttRit(x.id)})});
  openPop(btn,`<div class="ph">Copiar el tren tipo de…</div>${O.map((x,i)=>`<button data-do="f${i}">${esc(x.name)} · ${kttRows(x.id).length} partida(s)</button>`).join('')}<div class="ptx">Reemplaza el de ${esc(f.name)}. Con ↶ Deshacer.</div>`,H)}
function kttClick(e){const b=e.target.closest('[data-ktt]');if(!b||b.disabled)return;const[k,v]=b.dataset.ktt.split(':');const f=kttFr();
  if(k==='fr'){KTT.fr=v;KTT.lv='';kttRedraw()}
  else if(!kttEd()||!f)return;else if(k==='menu')kttRowMenu(b,+v);else if(k==='undo')kttUndo();else if(k==='tip')kttTip();else if(k==='copyfr')kttCopyFr(b);else if(k==='rit')kttSave(f.id,kttRows(f.id),{rit:+v===2?2:1});else if(k==='go')kttGo()}
function kttChange(e){const t=e.target,k=t.dataset&&t.dataset.kttf;if(!k)return;const f=kttFr();if(!f)return;
  if(k==='lv'){KTT.lv=t.value;KTT.to='';kttRedraw();return}if(k==='to'){KTT.to=t.value;kttRedraw();return}if(k==='gap'){KTT.gap=Math.max(0,Math.min(30,Math.round(+t.value||0)));kttRedraw();return}if(k==='ini'){KTT.ini=t.value||'';kttRedraw();return}if(!kttEd())return;const R=kttRows(f.id);
  if(k==='new'){const r=kttRowFor(t.value,R);if(!r)return;R.push(r);kttSave(f.id,R);setTimeout(()=>{const i=document.querySelector('#ttw [data-kttf="new"]');if(i)i.focus()},60);return}
  const tr=t.closest('tr[data-kttr]');const r=tr&&R[+tr.dataset.kttr];if(!r)return;
  if(k==='sc'){r.sc=t.value;kttSave(f.id,R)}
  else if(k==='name'){const nm=t.value.trim();if(!nm){t.value=r.name;return}const c=csCats('E').find(c=>mnk(c.name)===mnk(nm));const others=new Set(R.filter(x=>x!==r).map(x=>x.k));
    if(c&&!others.has('c:'+c.id)){r.k='c:'+c.id;r.cat=c.id;r.name=c.name;if(!r.sc)r.sc=c.sc||''}else{if(String(r.k).startsWith('c:'))r.k=uid('r');r.cat=c?c.id:null;r.name=nm}kttSave(f.id,R)}}
/* pintar días: clic alterna; arrastrando por la fila, todos quedan como el primero */
function kttDown(e){const td=e.target.closest('td[data-kttc]');if(!td||!kttEd()||e.button)return;const tr=td.closest('tr[data-kttr]');const f=kttFr();if(!tr||!f)return;e.preventDefault();
  const on=!td.classList.contains('on');KTT.drag={ri:+tr.dataset.kttr,on,tr,set:new Set()};kttOver(e)}
function kttOver(e){const g=KTT.drag;if(!g)return;const el=e.type==='pointerdown'?e.target:document.elementFromPoint(e.clientX,e.clientY);const td=el&&el.closest&&el.closest('td[data-kttc]');if(!td||td.parentNode!==g.tr)return;g.set.add(+td.dataset.kttc);td.classList.toggle('on',g.on)}
function kttUp(){const g=KTT.drag;if(!g)return;KTT.drag=null;const f=kttFr();if(!f||!g.set.size)return;const R=kttRows(f.id);const r=R[g.ri];if(!r)return;const D=new Set(r.d);for(const i of g.set)g.on?D.add(i):D.delete(i);r.d=[...D];kttSave(f.id,R)}
document.addEventListener('pointermove',e=>{if(KTT.drag)kttOver(e)});document.addEventListener('pointerup',kttUp);document.addEventListener('pointercancel',()=>{if(KTT.drag){KTT.drag=null;kttRedraw()}});
document.addEventListener('keydown',e=>{if(!document.getElementById('ttw'))return;if(e.key==='Escape'&&pop.hidden&&!document.getElementById('uask')){e.preventDefault();kttClose();return}if(!kttEd())return;const a=document.activeElement;if(a&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)){if(e.key==='Enter'&&a.dataset&&a.dataset.kttf)a.blur();return}
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&KTT.h.length){e.preventDefault();e.stopImmediatePropagation();kttUndo()}},true);
function kttWire(el){if(el._kw)return;el._kw=1;el.addEventListener('click',kttClick);el.addEventListener('change',kttChange);el.addEventListener('pointerdown',kttDown)}
