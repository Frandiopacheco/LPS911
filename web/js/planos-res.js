"use strict";
/* Planos › Digitalizar la planta › paso 6 «Resumen y metrado» (etapa 4 de `docs/ia/planos.md` «Estructuras: hasta dónde digitalizar la planta»).

   Junta lo revisado en los pasos 3, 4 y 5 en un metrado de concreto y encofrado de toda la planta. Reglas (las de un metrado de obra):
   - Columnas y placas: área de su sección × altura de entrepiso (`dg.hp`, piso a piso: se llevan el nudo); encofrado = perímetro × altura.
     Los muros (figuras de más de `DXF_MURO` o en anillo) no se metran aquí: el dibujo no da su espesor de forma confiable.
   - Vigas (las listas): b × h × luz libre (de cara a cara de apoyo, con el peralte completo); encofrado = fondo (b) + dos costados de
     (h − espesor de losa). Las que no tienen sección solo suman metros.
   - Losas: área del paño (entre caras de vigas, así no se cuenta dos veces) × su espesor; encofrado = el fondo.
   - Escaleras, ductos y vacíos solo se informan en m²: no suman.
   `dxfMetrado(A, T, Z, mpp, {hp, e0})` es pura. «Metrado confirmado» guarda `dg.res {by, byN, t, hp, conc, enc, fx}`.
   El metrado **por sector** lo hará Casco leyendo estos mismos elementos (Casco lee Planos, no al revés). */

const dxfPerim=(P,mpp)=>{let s=0;for(let i=0,n=P.length/2;i<n;i++){const j=(i+1)%n;s+=Math.hypot(P[2*j]-P[2*i],P[2*j+1]-P[2*i+1])}return s*mpp};
/** metrado de la planta → {rows:[{g,t,n,u,cant,conc,enc}], tot:{conc,enc}, sub:{ver,vig,los}, hue:{esc,duc,vac}, av:[texto]} */
function dxfMetrado(A,T,Z,mpp,o){const hp=o&&o.hp>0?+o.hp:0,e0=o&&o.e0>0?+o.e0:0;const r2=v=>Math.round(v*100)/100;const rows=[],av=[];const sub={ver:{conc:0,enc:0},vig:{conc:0,enc:0},los:{conc:0,enc:0}};
  const add=(g,k,t,n,u,cant,conc,enc)=>{rows.push({g,t,n,u,cant:r2(cant),conc:conc==null?null:r2(conc),enc:enc==null?null:r2(enc)});if(conc!=null)sub[k].conc+=conc;if(enc!=null)sub[k].enc+=enc};
  /* verticales: columnas por sección, placas juntas */
  const C=new Map();let nm=0;for(const a of A||[]){if(a.cls==='mur'){nm++;continue}const k=a.cls==='pla'?'Placas':`Columnas ${a.b.toFixed(2)} × ${a.h.toFixed(2)}`;let g=C.get(k);if(!g)C.set(k,g={n:0,a:0,p:0,cls:a.cls});g.n++;g.a+=dxfAreaP(a.p)*mpp*mpp;g.p+=dxfPerim(a.p,mpp)}
  for(const[k,g]of[...C].sort((x,y)=>(x[1].cls==='pla')-(y[1].cls==='pla')||y[1].n-x[1].n))add('Columnas y placas','ver',k,g.n,'m² secc.',g.a,hp?g.a*hp:null,hp?g.p*hp:null);
  if(C.size&&!hp)av.push('Falta la altura de entrepiso: columnas y placas todavía no suman.');if(nm)av.push(`${nm} muro(s) no se metran aquí: el dibujo no da su espesor.`);
  /* vigas listas, por sección */
  const V=new Map();let sin=0,nsin=0,rev=0;for(const t of T||[]){if(t.st==='rev'){rev++;continue}if(t.st!=='ok')continue;if(!t.sec||!t.sec.h){sin+=t.L;nsin++;continue}const k=`${t.sec.b.toFixed(2)} × ${t.sec.h.toFixed(2)}`;let g=V.get(k);if(!g)V.set(k,g={n:0,L:0,b:t.sec.b,h:t.sec.h});g.n++;g.L+=t.L}
  for(const[k,g]of[...V].sort((x,y)=>y[1].L-x[1].L))add('Vigas','vig','Viga '+k,g.n,'m',g.L,g.b*g.h*g.L,(g.b+2*Math.max(0,g.h-e0))*g.L);
  if(nsin){add('Vigas','vig','Vigas sin sección',nsin,'m',sin,null,null);av.push(`${nsin} viga(s) sin sección (${r2(sin)} m) no suman concreto ni encofrado: escríbeles la sección en el paso 4.`)}
  if(rev)av.push(`${rev} viga(s) por revisar no están en el metrado.`);
  /* losas por espesor y nivel */
  const L=new Map();let zrev=0,lsin=0;const hue={esc:0,duc:0,vac:0};for(const z of Z||[]){if(z.st==='rev'){zrev++;continue}if(z.tp==='los'){const k=(z.h?z.h.toFixed(2):'')+'|'+(z.nfp||'');let g=L.get(k);if(!g)L.set(k,g={n:0,a:0,h:z.h||0,nfp:z.nfp||''});g.n++;g.a+=z.a;if(!z.h)lsin+=z.a}else if(hue[z.tp]!=null)hue[z.tp]+=z.a}
  for(const[,g]of[...L].sort((x,y)=>y[1].a-x[1].a))add('Losas','los',`Losa ${g.h?'h = '+g.h.toFixed(2):'sin espesor'}${g.nfp?' · NFP '+g.nfp:''}`,g.n,'m²',g.a,g.h?g.a*g.h:null,g.a);
  if(lsin>0.005)av.push(`${r2(lsin)} m² de losa sin espesor no suman concreto.`);if(zrev)av.push(`${zrev} zona(s) por revisar no están en el metrado.`);
  for(const k of Object.keys(sub)){sub[k].conc=r2(sub[k].conc);sub[k].enc=r2(sub[k].enc)}
  return{rows,sub,tot:{conc:r2(sub.ver.conc+sub.vig.conc+sub.los.conc),enc:r2(sub.ver.enc+sub.vig.enc+sub.los.enc)},hue:{esc:r2(hue.esc),duc:r2(hue.duc),vac:r2(hue.vac)},av,hp,e0}}

/* ---------- pantalla: paso 6 ---------- */
const pdgResOld=(p,dg)=>!!(dg&&dg.res&&((dg.res.fx||'')!==palFix(p).L.map(f=>f.id).join(',')||(dg.res.hp||0)!==(dg.hp||0)));
function pdgResCalc(p){const dg=pdgDg(p);const D=PDG.D||{};const lo=(dg&&dg.losa&&dg.losa[0])||(D.losa&&D.losa[0])||null;return dxfMetrado(PDG.A,PDG.VG?PDG.VG.T:[],PDG.LS?PDG.LS.Z:[],p.dxf.mpp,{hp:dg&&dg.hp,e0:lo?lo.h:0})}
function pdgS6(p,ed,dg){if(!PDG.VG||!PDG.LS)return'<h4>6 · Resumen y metrado</h4><p class="mu">Sin geometría.</p>';const M=PDG.M=pdgResCalc(p);const rs=dg&&dg.res;const old=pdgResOld(p,dg);
  const falta=[!(dg&&dg.apo&&!pdgApoOld(p,dg))&&'Apoyos',!(dg&&dg.vig&&!pdgVgOld(p,dg))&&'Vigas',!(dg&&dg.los&&!pdgLsOld(p,dg))&&'Losas y huecos'].filter(Boolean);
  const num=v=>v==null?'<span class="mu">—</span>':pal2(v);let g0='';
  const body=M.rows.map(r=>{const h=r.g!==g0?`<tr class="pdgrg"><th colspan="5" scope="colgroup">${r.g}</th></tr>`:'';g0=r.g;return`${h}<tr><th scope="row">${esc(r.t)}</th><td>${r.n}</td><td>${pal2(r.cant)} ${r.u}</td><td>${num(r.conc)}</td><td>${num(r.enc)}</td></tr>`}).join('');
  return`<h4>6 · Resumen y metrado</h4><div class="pdgst1 ${old||falta.length?'warn':rs?'ok':'info'}">${old?`<b>El metrado cambió desde la confirmación</b> (hubo correcciones o cambió la altura). Antes: ${pal2(rs.conc)} m³ · ${esc(rs.byN||rs.by||'')} · ${esc(fmtD(ldt(rs.t)))}`:rs?`<b>✓ Confirmado</b> · ${esc(rs.byN||rs.by||'')} · ${esc(fmtD(ldt(rs.t)))}`:falta.length?`<b>Cifras provisionales</b>: falta marcar como revisado ${esc(falta.join(', '))}.`:'<b>Todo revisado.</b> Compara el metrado y confírmalo.'}</div>
   <div class="pdgcard"><h5>Total de la planta</h5><dl><dt>Concreto</dt><dd><b>${pal2(M.tot.conc)} m³</b></dd><dt>Encofrado</dt><dd><b>${pal2(M.tot.enc)} m²</b></dd><dt>Altura de entrepiso</dt><dd>${M.hp?pal2(M.hp)+' m':'<span class="pdgfal">falta</span>'}</dd></dl>
     ${ed?`<div class="palac"><button type="button" class="ib${M.hp?'':' pri'}" data-pdg="rs:hp">Altura de entrepiso…</button></div>`:''}</div>
   ${M.av.length?`<ul class="pdgav">${M.av.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:''}
   <table class="pdgtb pdgmt"><thead><tr><th>Elemento</th><th>N.º</th><th>Medida</th><th>Concr. m³</th><th>Encof. m²</th></tr></thead><tbody>${body||'<tr><td colspan="5" class="mu">Sin elementos.</td></tr>'}
     <tr class="pdgrg"><th colspan="3" scope="row">Total</th><td><b>${pal2(M.tot.conc)}</b></td><td><b>${pal2(M.tot.enc)}</b></td></tr></tbody></table>
   <p class="pdgp">Columnas y placas: ${pal2(M.sub.ver.conc)} m³ · Vigas: ${pal2(M.sub.vig.conc)} m³ · Losas: ${pal2(M.sub.los.conc)} m³.${M.hue.esc+M.hue.duc+M.hue.vac>0.005?`<br>No suman: escaleras ${pal2(M.hue.esc)} m² · ductos ${pal2(M.hue.duc)} m² · vacíos ${pal2(M.hue.vac)} m².`:''}</p>
   <p class="note">Columnas y placas van de piso a piso (se llevan el nudo); las vigas, de cara a cara de apoyo con su peralte completo; las losas, entre caras de vigas. Encofrado de viga = fondo + dos costados de (peralte − ${M.e0?pal2(M.e0)+' m de losa':'espesor de losa'}); una viga de borde tiene un costado más alto, que aquí no se distingue. El acero no se metra aquí. El metrado por sector lo tomará Casco de estos mismos elementos.</p>
   <div class="lqbtns"><button type="button" class="ib" data-pdg="rs:xls">⬇ Excel</button>${ed?`<button type="button" class="ib pri" data-pdg="ok6"${falta.length?` disabled title="Falta revisar: ${esc(falta.join(', '))}"`:''}>${rs&&!old?'Confirmar de nuevo':'Metrado confirmado'}</button>`:''}</div>`}
async function pdgResXls(p){const M=PDG.M||pdgResCalc(p);try{toast('Generando el Excel…');await loadXlsx();const X=window.XLSX;const bold={font:{bold:true},fill:{fgColor:{rgb:'E4E7E2'}}};
    const aoa=[[`Metrado de la planta ${p.cod} · ${p.tit||''} · Rev. ${p.rev||1}`],[`Altura de entrepiso: ${M.hp||'falta'} m · espesor de losa para costados de viga: ${M.e0||'—'} m`],[],['Grupo','Elemento','Cantidad','Medida','Unidad','Concreto (m³)','Encofrado (m²)']];
    for(const r of M.rows)aoa.push([r.g,r.t,r.n,r.cant,r.u,r.conc,r.enc]);aoa.push(['','Total','','','',M.tot.conc,M.tot.enc],[],['No suman (m²)','Escaleras',M.hue.esc],['','Ductos',M.hue.duc],['','Vacíos',M.hue.vac]);for(const a of M.av)aoa.push(['Aviso',a]);
    const ws=X.utils.aoa_to_sheet(aoa);ws['!cols']=[{wch:20},{wch:34},{wch:10},{wch:12},{wch:16},{wch:15},{wch:15}];for(let c=0;c<7;c++){const k=X.utils.encode_cell({r:3,c});if(ws[k])ws[k].s=bold}if(ws.A1)ws.A1.s={font:{bold:true,sz:13}};
    const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Metrado');X.writeFile(wb,`Metrado_${String(p.cod||'planta').replace(/[^\w.-]+/g,'_')}_rev${p.rev||1}.xlsx`)}catch(e){toast('No se pudo generar el Excel: '+(e.message||e))}}
async function pdgResClick(k,p){const ed=plAlEd(p);const dg=pdgDg(p);
  if(k==='rs:xls'){await pdgResXls(p);return}
  if(!ed)return;if(!dg){toast('Primero confirma los datos generales (paso 1).');return}
  if(k==='rs:hp'){const v=await uiAsk({title:'Altura de entrepiso',text:'De piso terminado a piso terminado, en metros. Se usa para el concreto y el encofrado de columnas y placas.',input:{label:'Altura (p. ej. 3.20)',required:true,value:dg.hp?String(dg.hp):''},ok:'Guardar'});if(!v)return;
    const h=parseFloat(String(v).replace(',','.'));if(!(h>=1.5&&h<=12)){toast('Escribe la altura en metros, entre 1.50 y 12.');return}await palSet(p,{'dg.hp':Math.round(h*1000)/1000},`Altura de entrepiso: ${pal2(h)} m.`);return}
  if(k==='ok6'){const M=pdgResCalc(p);await palSet(p,{'dg.res':{by:me.email,byN:me.name||me.email,t:NOW(),hp:dg.hp||0,conc:M.tot.conc,enc:M.tot.enc,fx:palFix(p).L.map(f=>f.id).join(',')}},'Metrado confirmado.');return}}
