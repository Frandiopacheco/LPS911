"use strict";
/* LPS 911 · Restricciones › «Por responsable» (14-12-2026, pedido del dueño).
   Vista de la pestaña Restricciones que junta las pendientes por quien tiene que levantarlas (o por el subcontratista afectado),
   ordenadas por urgencia como en la Reunión (rruUrg), con un selector para ver a uno solo, «Exportar PDF» (todos o uno) y
   «Copiar» (texto para WhatsApp); cada fila se libera o se edita ahí mismo (rTogLib / rFieldSave, como la lista). Respeta el piso (U.piso), lo que ve cada rol
   (restrInScope) y Campo / Otras áreas (U.rgrp). U.rView / U.rBy se guardan en saveUI; el grupo elegido (RPR_SEL), solo en la sesión.
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales. */
let RPR_SEL=null; /* clave del grupo elegido; null = todos */
const RPR_ED=new Set(); /* filas abiertas para editar (solo la sesión) */
const rprBy=()=>U.rBy==='sc'?'sc':'resp';
const rprKey=(r,by)=>by==='sc'?rruSc(r):fold(rRespN(r)||'');
/* grupos de pendientes → [{k,name,color,L:[{r,u,pos}],late,soon,cl}] (Sin responsable / Sin subcontratista al final) */
function rprGroups(){const by=rprBy();const today=todayIso();const wkEnd=weekDays(curWeek())[5];const G=new Map();const all=restrInScope();
  rPosLoad(all.filter(rOpenC)); /* sin esto, al entrar directo aquí una ya ejecutada contaba como vencida */
  for(const r of all){if(!rOpenC(r)||(U.rgrp&&grpOf(r)!==U.rgrp))continue;const k=rprKey(r,by);let g=G.get(k);
    if(!g){g={k,name:by==='sc'?rruScN(k):(rRespN(r)||'Sin responsable'),color:by==='sc'&&k?conOf(k).color:'',L:[],late:0,soon:0,cl:0};G.set(k,g)}
    const pos=rPosLib(r);const u=rruUrg(r,today,wkEnd);g.L.push({r,u,pos});if(u.u===0&&!pos)g.late++;else if(u.u===1)g.soon++;if(rCompLate(r))g.cl++}
  for(const g of G.values())g.L.sort((a,b)=>a.u.u-b.u.u||(a.r.need||'9').localeCompare(b.r.need||'9')||String(a.r.created||'').localeCompare(String(b.r.created||'')));
  return[...G.values()].sort((a,b)=>(a.k?0:1)-(b.k?0:1)||a.name.localeCompare(b.name,'es'))}
/* piso · sector · ambiente (sin el SC: actLoc lo agrega al final) */
function rprLoc(aid){const x=S.act.get(aid);if(!x)return'';const a=S.amb.get(x.ambId);const sc=a&&S.sec.get(a.sectorId);const p=S.pis.get(pisoOfAct(aid));
  return[p&&p.code,sc&&sc.code,a&&(a.code+' · '+a.name)].filter(Boolean).join(' · ')}
const rprUrgK=o=>o.pos?'neu':o.u.u===0?'bad':o.u.u===1?'warn':o.u.u===2?'warn':'ok';
const rprUrgT=o=>o.pos?'Posiblemente liberada: la actividad ya se ejecutó el '+fmtD(o.pos.d):o.u.t;
const rprOther=(r,by)=>by==='sc'?'La levanta: '+(rRespN(r)||'sin responsable'):'Afecta a: '+rruScN(rruSc(r));
const rprScope=()=>[U.piso?(S.pis.get(U.piso)?.name||''):'Todos los pisos',U.rgrp==='campo'?'Campo':U.rgrp==='area'?'Otras áreas':''].filter(Boolean).join(' · ');
const rprSum=g=>[g.L.length+' pendiente'+(g.L.length===1?'':'s'),g.late&&g.late+' vencida'+(g.late===1?'':'s'),g.soon&&g.soon+' frena'+(g.soon===1?'':'n')+' esta semana',g.cl&&g.cl+' con compromiso tardío'].filter(Boolean).join(' · ');

function rprRender(main){rByNames();const by=rprBy();const G=rprGroups();if(RPR_SEL!=null&&!G.some(g=>g.k===RPR_SEL))RPR_SEL=null;
  const vis=RPR_SEL==null?G:G.filter(g=>g.k===RPR_SEL);const tot=G.reduce((t,g)=>t+g.L.length,0);const late=G.reduce((t,g)=>t+g.late,0);
  let h=`<div class="scroll"><div class="wrap">${pageHead('Restricciones',`${esc(rprScope())} · ${tot} pendiente${tot===1?'':'s'}${late?` · <b class="bad">${late} vencida${late===1?'':'s'}</b>`:''}`,rprViewSeg()+(vis.length?'<button class="ib pri" id="rprpdf" title="PDF con las pendientes que se ven abajo, agrupadas">Exportar PDF</button>':''))}
   <div class="card"><div class="hd rprhd">
    <span class="seg" id="rprby" title="Agrupar por quien la levanta o por el subcontratista cuya actividad está restringida"><button data-b="resp" class="${by==='resp'?'on':''}">Por responsable</button><button data-b="sc" class="${by==='sc'?'on':''}">Por subcontratista</button></span>
    <label class="rfl">Ver<select id="rprsel"><option value="">Todos (${G.length})</option>${G.map(g=>`<option value="g:${esc(g.k)}"${g.k===RPR_SEL?' selected':''}>${esc(g.name)} (${g.L.length}${g.late?' · '+g.late+' venc.':''})</option>`).join('')}</select></label>
    <span class="seg" id="rg" title="Operativas de campo vs. las que dependen de otras áreas (OT, Ingeniería, etc.)"><button data-g="" class="${U.rgrp?'':'on'}">Todas</button><button data-g="campo" class="${U.rgrp==='campo'?'on':''}">Campo</button><button data-g="area" class="${U.rgrp==='area'?'on':''}">Otras áreas</button></span>
   </div><div class="pad note" style="padding-top:0">${by==='resp'?'Cada grupo es quien tiene que levantar la restricción (el «Responsable» de la lista).':'Cada grupo es el subcontratista cuya actividad está restringida.'} Van primero las vencidas y las que frenan esta semana.</div></div>`;
  if(!vis.length)h+=`<div class="card"><div class="empty">No hay restricciones pendientes${U.rgrp?' en este filtro':''}.</div></div>`;
  for(const g of vis){h+=`<section class="card rprg" data-rprg="${esc(g.k)}"><div class="rprgh">${g.color?`<i class="rprsw" style="background:${esc(g.color)}"></i>`:''}<div class="rprgn"><h3>${esc(g.name)}</h3><span class="mu">${rprSum(g)}</span></div>
      <span class="rprgb"><button type="button" class="ib" data-rprcp="${esc(g.k)}" title="Copia la lista en texto para pegarla en WhatsApp">Copiar</button><button type="button" class="ib" data-rprpdf="${esc(g.k)}" title="PDF solo de ${esc(g.name)}">PDF</button><button type="button" class="ib" data-rprls="${esc(g.k)}" title="Abre la lista con el filtro de ${esc(g.name)} para editarlas">Ver en la lista</button></span></div>`;
    g.L.forEach((o,i)=>{const r=o.r,x=S.act.get(r.actId);
      h+=`<div class="rprr"><span class="rprn">${i+1}</span><div class="rprb"><div class="rprt"><span class="pill ${rprUrgK(o)}">${esc(rprUrgT(o))}</span>${r.type?`<span class="pill neu">${esc(r.type)}</span>`:''}${rCompMoves(r)?`<span class="pill neu">${rMovTxt(rCompMoves(r))}</span>`:''}</div>
        <b>${x?esc(x.name):'<span class="mu">Sin actividad</span>'}</b>${x?`<span class="rloc">${esc(rprLoc(x.id))} <button type="button" class="lnkb" data-rgo="${x.id}">Ver en el lookahead ↗</button></span>`:''}
        <div><span class="mu">Qué falta: </span>${esc(r.desc||'(sin descripción)')}${r.obsAs?` <span class="mu">· Obs. del área: </span>${esc(r.obsAs)}`:''}</div>
        <div class="rprm"><span>${esc(rprOther(r,by))}</span><span>Requerida <b>${r.need?fmtD(r.need):'—'}</b></span><span${rCompLate(r)?` class="bad" title="${RCLTIP}"`:''}>Compromiso <b>${r.comp?fmtD(r.comp):'sin fecha'}</b></span></div>${rnLine(r)}${rprEdit(r)}</div></div>`});
    h+='</section>'}
  h+='</div></div>';main.innerHTML=h;
  rprViewBind(main);
  $('#rprby',main).onclick=e=>{const b=e.target.closest('button');if(!b)return;U.rBy=b.dataset.b==='sc'?'sc':'';RPR_SEL=null;saveUI();render()};
  $('#rg',main).onclick=e=>{const b=e.target.closest('button');if(!b)return;U.rgrp=b.dataset.g;saveUI();render()};
  $('#rprsel',main).onchange=e=>{const v=e.target.value;RPR_SEL=v.startsWith('g:')?v.slice(2):null;render()};
  {const b=$('#rprpdf',main);if(b)b.onclick=()=>rprPdf(vis,b)}
  main.onclick=e=>{const t=e.target;
    const rn=t.closest('[data-rnota]');if(rn){rnOpen(rn,rn.dataset.rnota);return}
    const rg=t.closest('[data-rgo]');if(rg){gotoAct(rg.dataset.rgo);return}
    const ed=t.closest('[data-rpred]');if(ed){const id=ed.dataset.rpred;RPR_ED.has(id)?RPR_ED.delete(id):RPR_ED.add(id);render();return}
    const tg=t.closest('[data-rtog]');if(tg){const r=S.res.get(tg.dataset.rtog);if(r&&r.status!=='lib')rTogLib(r.id);return} /* si otro ya la liberó, no la reabre */
    const cp=t.closest('[data-rprcp]');if(cp){const g=G.find(o=>o.k===cp.dataset.rprcp);if(g)toCopy(rprTxt(g,by),'Lista copiada: pégala en WhatsApp.');return}
    const pf=t.closest('[data-rprpdf]');if(pf){const g=G.find(o=>o.k===pf.dataset.rprpdf);if(g)rprPdf([g],pf);return}
    const ls=t.closest('[data-rprls]');if(ls){const g=G.find(o=>o.k===ls.dataset.rprls);if(!g)return;
      /* la lista filtra por nombre (sin mayúsculas ni tildes) y sin los filtros de actividad o de «no ejecutada» que hubiera: «La libera» (rWho) o «Afecta a» (rAff) */
      U.rF=by==='sc'?{aff:g.k?g.name:'—'}:{who:g.k?g.name:'—'};U.rAct=null;RVEN=false;U.rView='';U.rfilter='pend';U.rLim=0;saveUI();render()}};
  /* los campos se guardan igual que en la lista (rFieldSave, plan-restricciones.js) */
  main.onchange=e=>{const t=e.target;if(t.dataset&&t.dataset.r)rFieldSave(t)};
  main.onfocusin=e=>{if(e.target.classList&&e.target.classList.contains('ci'))e.target.dataset.o=e.target.value}}

/* botones de la fila y, abierta, los campos que se corrigen en la reunión (lo demás, en la lista) */
function rprEdit(r){const ce=rCanEd(r),cl=rCanLib(r);if(!ce&&!cl)return'';const op_=ce&&RPR_ED.has(r.id);
  const fk=f=>`data-r="${r.id}" data-f="${f}" data-fk="r:${r.id}:${f}"`;
  const bt=`<div class="rprbt">${cl?`<button type="button" class="ib pri" data-rtog="${r.id}">Liberar hoy</button>`:''}${ce?`<button type="button" class="ib" data-rpred="${r.id}" aria-expanded="${op_}">${op_?'Listo':'Editar'}</button>`:''}</div>`;
  if(!op_)return bt;
  return`<div class="rf rpref"><label>Qué falta<input class="ci" ${fk('desc')} value="${esc(r.desc||'')}" placeholder="¿Qué falta liberar?"></label>
    <label>Responsable${rRespSel(fk('resp'),rRespN(r),'',r)}</label>
    <label>Fecha requerida<input class="ci" type="date" ${fk('need')} value="${esc(r.need||'')}"></label>
    <label>Compromiso del área (AS)<input class="ci" type="date" ${fk('comp')} value="${esc(r.comp||'')}"></label>
    <label>Observaciones del área (AS)<input class="ci" ${fk('obsAs')} value="${esc(r.obsAs||'')}" placeholder="Impedimento para levantarla, comentarios…"></label></div>`+bt}

/* selector Lista | Por responsable (va en la cabecera de las dos vistas) */
const rprViewSeg=()=>`<span class="seg" id="rvw"><button data-v="" class="${U.rView==='resp'?'':'on'}">Lista</button><button data-v="resp" class="${U.rView==='resp'?'on':''}" title="Pendientes agrupadas por responsable o subcontratista, con PDF">Por responsable</button></span>`;
function rprViewBind(main){const s=$('#rvw',main);if(s)s.onclick=e=>{const b=e.target.closest('button');if(!b)return;U.rView=b.dataset.v==='resp'?'resp':'';saveUI();render()}}

/* texto para WhatsApp */
function rprTxt(g,by){const L=g.L.map((o,i)=>{const r=o.r,x=S.act.get(r.actId);
    return`${i+1}. ${x?x.name:'Sin actividad'}${x?' ('+rprLoc(x.id)+')':''}: ${r.desc||'(sin descripción)'}\n   Requerida ${r.need?fmtD(r.need):'—'} · compromiso ${r.comp?fmtD(r.comp):'sin fecha'}${o.u.u===0&&!o.pos?' · VENCIDA':''}${by==='sc'?' · la levanta '+(rRespN(r)||'sin responsable'):''}`});
  return`Restricciones pendientes · ${g.name}\n${rprScope()} · al ${fmtD(todayIso())}\n${rprSum(g)}\n\n${L.join('\n')}`}

/* PDF (A4 horizontal): con varios grupos, un resumen y luego cada grupo con su tabla */
async function rprPdf(gs,btn){if(!gs.length)return;const bt=btn?btn.textContent:'';if(btn){btn.disabled=true;btn.textContent='Generando…'}
  try{await loadPdf();const{jsPDF}=window.jspdf;const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
    const p=P();const W=297,H=210,M=12;const by=rprBy();const T=v=>String(v??'').normalize('NFC').replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF–—‘’“”•…]/g,'');
    const hex=c=>{const m=/^#?([0-9a-f]{6})$/i.exec(c||'');const n=m?parseInt(m[1],16):0x888888;return[n>>16&255,n>>8&255,n&255]};
    const HS={fillColor:[31,58,77],textColor:255,fontStyle:'bold'};const one=gs.length===1;
    const title=one?'Restricciones pendientes · '+gs[0].name:'Restricciones pendientes por '+(by==='sc'?'subcontratista':'responsable');
    doc.setTextColor(20);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text(doc.splitTextToSize(T(title),W-2*M)[0],M,22);
    doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(70);doc.text(T(`Al ${fmtD(todayIso())} ${todayIso().slice(0,4)} · ${rprScope()}`),M,28);
    let y=34;
    if(one){doc.setFontSize(9.5);doc.text(T(rprSum(gs[0])),M,y);y+=2}
    else{doc.autoTable({startY:y,margin:{left:M,right:M,top:16,bottom:14},head:[[by==='sc'?'Subcontratista':'Responsable','Pendientes','Vencidas','Frenan esta semana','Compromiso tardío']],
      body:gs.map(g=>[T(g.name),g.L.length,g.late,g.soon,g.cl]),foot:[['TOTAL',...['L','late','soon','cl'].map(k=>gs.reduce((t,g)=>t+(k==='L'?g.L.length:g[k]),0))]],
      theme:'grid',styles:{fontSize:8.5,cellPadding:1.5,lineColor:[210,210,210]},headStyles:HS,footStyles:{fillColor:[232,236,238],textColor:20,fontStyle:'bold'},
      columnStyles:{0:{cellWidth:90,fontStyle:'bold'},1:{halign:'center'},2:{halign:'center'},3:{halign:'center'},4:{halign:'center'}},
      didParseCell:c=>{if(c.section==='body'&&c.column.index===2&&gs[c.row.index].late)c.cell.styles.textColor=[176,40,30]}});y=doc.lastAutoTable.finalY}
    const fill={bad:[246,224,221],warn:[247,235,207],neu:[238,238,238],ok:[221,239,227]};
    for(const g of gs){if(!one){y+=10;if(y>H-45){doc.addPage();y=20}
        if(g.color){doc.setFillColor(...hex(g.color));doc.rect(M,y-5,3.5,11,'F')}
        doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(20);doc.text(T(g.name),M+6,y);doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(80);doc.text(T(rprSum(g)),M+6,y+5);y+=8}
      else y+=4;
      const st=g.L.map(rprUrgK);
      doc.autoTable({startY:y,margin:{left:M,right:M,top:16,bottom:14},head:[['N.º','Situación','Actividad','Ubicación','Qué falta',by==='sc'?'La levanta':'Afecta a','Requerida','Compromiso','Última nota']],
        body:g.L.map((o,i)=>{const r=o.r,x=S.act.get(r.actId);return[i+1,T(rprUrgT(o)),T(x?x.name:'Sin actividad'),T(x?rprLoc(x.id):''),T((r.type?r.type+': ':'')+(r.desc||'(sin descripción)')+(r.obsAs?'\nObs. del área: '+r.obsAs:'')),
          T(by==='sc'?(rRespN(r)||'—'):rruScN(rruSc(r))),r.need?fmtD(r.need):'—',T((r.comp?fmtD(r.comp):'sin fecha')+(rCompLate(r)?' (tardío)':'')+(rCompMoves(r)?'\n'+rMovTxt(rCompMoves(r)):'')),T(rnLastTxt(r.id))]}),
        theme:'grid',styles:{fontSize:7.8,cellPadding:1.4,lineColor:[210,210,210],valign:'middle'},headStyles:HS,
        columnStyles:{0:{cellWidth:9,halign:'center'},1:{cellWidth:38},2:{cellWidth:40},3:{cellWidth:34},4:{cellWidth:56},5:{cellWidth:28},6:{cellWidth:17},7:{cellWidth:22},8:{cellWidth:'auto'}},
        didParseCell:c=>{if(c.section==='body'&&c.column.index===1)c.cell.styles.fillColor=fill[st[c.row.index]]}});y=doc.lastAutoTable.finalY}
    const n=doc.getNumberOfPages();const gsx=`${fmtD(todayIso())} ${hhmm(NOW())}`;
    for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.setTextColor(80);doc.text(T((p.code?p.code+' · ':'')+(p.name||'')),M,9);
      doc.setFont('helvetica','normal');doc.text(T('Restricciones pendientes · '+rprScope()),W-M,9,{align:'right'});doc.setDrawColor(200);doc.line(M,11,W-M,11);
      doc.setFontSize(7.5);doc.setTextColor(130);doc.text(T(`Generado el ${gsx} por ${me?(me.name||me.email):''}`),M,H-6);doc.text(`Página ${i} de ${n}`,W-M,H-6,{align:'right'})}
    const fn=one?gs[0].name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40):(by==='sc'?'por_SC':'por_responsable');
    saveBlob(`${p.code||'LPS'}_Restricciones_${fn||'grupo'}_${todayIso()}.pdf`,doc.output('blob'));toast('PDF generado')
  }catch(e){toast(e&&e.message?e.message:'No se pudo generar el PDF.')}
  finally{if(btn){btn.disabled=false;btn.textContent=bt}}}
