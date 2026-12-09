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

/* ---------- la planta digitalizada para quien la usa desde afuera (Casco › Sectorización, 06-12-2026) ----------
   `plDig(p)`: el modelo de la revisión vigente (apoyos, tramos de viga, zonas de losa y su cuadrícula), con caché; null si el plano no
   se digitalizó o su geometría aún no llega (`plGeoNow` redibuja al llegar).
   `dxfMetIn(M, P)`: concreto y encofrado de lo que cae dentro del polígono P (px del plano; sin P, toda la planta), con los mismos
   criterios de `dxfMetrado`. Columnas y placas van enteras donde cae su centro; una viga se reparte por la parte de su luz que queda
   dentro; un paño de losa, por sus celdas de 5 cm que quedan dentro. Así sirve igual para un frente que para un sector. */
const PLDIG=new Map();
function plDig(p){if(!p||!p.dxf||typeof pdgDg!=='function'||typeof dxfVigas!=='function'||typeof dxfLosaGeo!=='function')return null;const dg=pdgDg(p);if(!dg)return null;const sp=plSpecOf(p);const G=plGeoNow(sp);if(!G)return null;
  const fx=palFix(p),mpp=p.dxf.mpp,ct=palCtn(p);const D=dxfDatos(G);const lo=(dg.losa&&dg.losa[0])||(D.losa&&D.losa[0])||null;const nf=(dg.nfp&&dg.nfp[0])||(D.nfp&&D.nfp[0])||'';
  const key=[plGeoKey(sp),JSON.stringify(p.dxf.lay||{}),mpp,fx.L.map(f=>f.id).join(','),lo?lo.h+(lo.tipo||''):'',nf,dg.hp||0,ct?JSON.stringify([ct.P,ct.H||[]]):'',[dg.apo,dg.vig,dg.los,dg.res].map(x=>x?x.t||1:0).join('.')].join('|');
  const c=PLDIG.get(p.id);if(c&&c.key===key)return c.v;
  const R=dxfRolesFix(G,p.dxf.lay||{},mpp,fx);const A=dxfApoyos(R,mpp);const VG=dxfVigas(R,A,mpp,fx.L);const geo=dxfLosaGeo(R,A,VG.T,mpp,fx.L.filter(f=>f.k==='lsBox'||f.k==='lsAdd'));
  const LS=dxfLosas(geo,{tx:dxfTexts(G),ctn:ct,h0:lo?lo.h:null,nfp0:nf,arm0:lo?lo.tipo:'',fixL:fx.L});
  const v={p,mpp,A,T:VG.T,Z:LS.Z,geo,hp:+dg.hp||0,e0:lo?lo.h:0,ctn:ct,ok:{apo:!!(dg.apo&&!pdgApoOld(p,dg)),vig:!!(dg.vig&&!pdgVgOld(p,dg)),los:!!(dg.los&&!pdgLsOld(p,dg)),res:!!(dg.res&&!pdgResOld(p,dg))}};
  PLDIG.set(p.id,{key,v});return v}
/** celdas de cada zona dentro del polígono P (plano px): barrido por filas → Map(zona → celdas) */
function dxfCellsIn(geo,P){const cnt=new Map();if(!geo||!geo.W)return cnt;const{x0,y0,c,W,H,zc}=geo;const n=P?P.length/2:0;
  for(let j=0;j<H;j++){const y=y0+(j+.5)*c;let X=null;
    if(P){X=[];for(let i=0,k=n-1;i<n;k=i++){const yi=P[2*i+1],yk=P[2*k+1];if((yi>y)!==(yk>y))X.push(P[2*i]+(y-yi)*(P[2*k]-P[2*i])/(yk-yi))}if(!X.length)continue;X.sort((a,b)=>a-b)}
    const run=(a,b)=>{for(let i=a;i<=b;i++){const z=zc[j*W+i];if(z)cnt.set(z-1,(cnt.get(z-1)||0)+1)}};
    if(!P)run(0,W-1);else for(let q=0;q+1<X.length;q+=2){/* izquierda incluida, derecha no: una celda con el centro justo en el borde entre dos polígonos vecinos (una junta) se cuenta en uno solo (antes en los dos: la suma de los sectores superaba al frente) */const a=Math.max(0,Math.ceil((X[q]-x0)/c-.5)),b=Math.min(W-1,Math.ceil((X[q+1]-x0)/c-.5)-1);if(b>=a)run(a,b)}}
  return cnt}
function dxfMetIn(M,P){const mpp=M.mpp,hp=M.hp,e0=M.e0;const r2=v=>Math.round(v*100)/100;const inP=(x,y)=>!P||dxfPip(P,x,y);
  const o={ver:{n:0,conc:0,enc:0,mur:0},vig:{n:0,L:0,conc:0,enc:0,sin:0,fon:0,cos:0},los:{n:0,a:0,conc:0,enc:0,sin:0},hue:{esc:0,duc:0,vac:0},rev:0};
  for(const a of M.A||[]){const n=a.p.length/2;let x=0,y=0;for(let i=0;i<n;i++){x+=a.p[2*i];y+=a.p[2*i+1]}if(!inP(x/n,y/n))continue;if(a.cls==='mur'){o.ver.mur++;continue}o.ver.n++;const ar=dxfAreaP(a.p)*mpp*mpp;o.ver.conc+=ar*hp;o.ver.enc+=dxfPerim(a.p,mpp)*hp}
  const N=40;for(const t of M.T||[]){if(t.st!=='ok'&&t.st!=='rev')continue;let k=0;if(!P)k=N;else for(let i=0;i<N;i++){const s=(i+.5)/N;if(dxfPip(P,t.a[0]+(t.b[0]-t.a[0])*s,t.a[1]+(t.b[1]-t.a[1])*s))k++}if(!k)continue;
    if(t.st==='rev'){if(k*2>=N)o.rev++;continue}const L=t.L*k/N;if(k*2>=N)o.vig.n++;o.vig.L+=L;if(!t.sec||!t.sec.h){o.vig.sin+=L;continue}o.vig.conc+=t.sec.b*t.sec.h*L;o.vig.enc+=(t.sec.b+2*Math.max(0,t.sec.h-e0))*L;o.vig.fon+=t.sec.b*L;o.vig.cos+=Math.max(0,t.sec.h-e0)*L}
  if(!M.zn)M.zn=dxfCellsIn(M.geo,null);const cin=P?dxfCellsIn(M.geo,P):M.zn;
  for(const z of M.Z||[]){const k=cin.get(z.i)||0,tot=M.zn.get(z.i)||0;const fr=tot?k/tot:(inP(z.x,z.y)?1:0);if(!fr)continue;if(z.st==='rev'){if(fr>=.5)o.rev++;continue}const a=z.a*fr;
    if(z.tp==='los'){if(fr>=.5)o.los.n++;o.los.a+=a;o.los.enc+=a;if(z.h)o.los.conc+=a*z.h;else o.los.sin+=a}else if(o.hue[z.tp]!=null)o.hue[z.tp]+=a}
  for(const g of[o.ver,o.vig,o.los,o.hue])for(const k of Object.keys(g))g[k]=r2(g[k]);
  o.conc=r2(o.ver.conc+o.vig.conc+o.los.conc);o.enc=r2(o.ver.enc+o.vig.enc+o.los.enc);o.hor=r2(o.vig.conc+o.los.conc);return o}
