"use strict";
/* LPS 911 · Casco › geometría del DXF de la planta (31-10-2026, decidido con el dueño; docs/ia/casco.md «Plano vectorial (DXF)»).
   - El DXF se carga en el módulo Planos (planos-dxf.js), como cualquier lámina: la lámina del nivel que viene de un plano DXF trae su
     geometría (`geo.json.gz`) y su escala exacta (`plb.cal`). Nada se carga por nivel.
   - De ahí salen: los ejes de la lámina de referencia con su nombre (reemplazan a los trazados con «＃ Ejes»), las columnas y caras de vigas
     encima de la lámina y para pegarse al trazar, y la alineación entre niveles con DXF por los cruces de ejes del mismo nombre.
   - Las capas (qué es eje, columna…) se eligen en Planos › visor › «◇ Capas». (La fase 1 del 31-10-2026 guardaba el DXF en `cs_laminas.dxf`: ya no se usa.) */

/** geometría DXF de una lámina (ahora en planos-dxf.js, `plDxfLam`: la usan también Sectorización y el Plan diario de Last Planner) */
const csDxf=l=>plDxfLam(l);
/** ejes de la lámina de referencia: los del DXF si tiene; si no, los trazados con «＃ Ejes» */
function csEjesOf(ref){const d=ref&&csDxf(ref);if(d&&d.ej.length)return d.ej;return(ref&&ref.ejes||[]).filter(e=>Array.isArray(e.p)&&e.p.length===4)}
const csEjesDx=ref=>{const d=ref&&csDxf(ref);return!!(d&&d.ej.length)};
/** semejanza por mínimos cuadrados de P a Q ({a,b,e,f} como csAp); res = error medio en unidades de P */
function csFitT(P,Q){const n=P.length;if(n<2)return null;let px=0,py=0,qx=0,qy=0;for(let i=0;i<n;i++){px+=P[i].x;py+=P[i].y;qx+=Q[i].x;qy+=Q[i].y}px/=n;py/=n;qx/=n;qy/=n;
  let sa=0,sb=0,s2=0;for(let i=0;i<n;i++){const x=P[i].x-px,y=P[i].y-py,u=Q[i].x-qx,v=Q[i].y-qy;sa+=x*u+y*v;sb+=x*v-y*u;s2+=x*x+y*y}if(s2<1e-9)return null;
  const a=sa/s2,b=sb/s2;const T={a,b,e:qx-(a*px-b*py),f:qy-(b*px+a*py)};let r=0;for(let i=0;i<n;i++){const q=csAp(T,P[i]);r+=(q.x-Q[i].x)**2+(q.y-Q[i].y)**2}T.res=Math.sqrt(r/n)/(Math.hypot(a,b)||1);return T}
/** de la referencia a otra lámina con DXF, por los cruces de ejes del mismo nombre (≥ 2; error < 0,25 m); null si no se puede */
const CSDXA=new Map();
function csDxfAl(ref,lam){const A=csDxf(ref),B=csDxf(lam);if(!A||!B||A.ej.length<2||B.ej.length<2)return null;const key=ref.id+'|'+lam.id;const c=CSDXA.get(key);if(c&&c.A===A&&c.B===B)return c.T;
  const M=new Map(kvpCross(B.ej).map(x=>[x.v+'|'+x.h,x]));const P=[],Q=[];for(const x of kvpCross(A.ej)){const y=M.get(x.v+'|'+x.h);if(y){P.push({x:x.x,y:x.y});Q.push({x:y.x,y:y.y})}}
  let T=P.length>=2?csFitT(P,Q):null;if(T&&!(T.res*A.mpp<0.25))T=null;if(T)T={a:T.a,b:T.b,e:T.e,f:T.f,n:P.length,dxf:1};CSDXA.set(key,{A,B,T});return T}
/** dibujo encima y puntos para pegarse, en la lámina del nivel */
const CSDXD=new WeakMap();
function csDxfDraw(l){const d=csDxf(l);if(!d)return null;const c=CSDXD.get(d);if(c)return c;const R=v=>Math.round(v*10)/10;const segs=[],pts=[];let dl='',dc='';const L=d.ln;
  for(let i=0;i+3<L.length;i+=4){segs.push({pts:[L[i],L[i+1],L[i+2],L[i+3]]});dl+=`M${L[i]} ${L[i+1]}L${L[i+2]} ${L[i+3]}`;pts.push({x:L[i],y:L[i+1]},{x:L[i+2],y:L[i+3]})}
  for(const q of d.col){const Q=csUnflat(q.p);dc+='M'+Q.map(p=>`${R(p.x)} ${R(p.y)}`).join('L')+'Z';Q.forEach((p,i)=>{const n=Q[(i+1)%Q.length];segs.push({pts:[p.x,p.y,n.x,n.y]});pts.push(p)})}
  for(const x of kvpCross(d.ej))pts.push({x:R(x.x),y:R(x.y)});
  const v={paths:[{d:dc,c:'#334155',w:1.2,op:.95,fill:'#64748B',fop:.35},{d:dl,c:'#0E7490',w:1.1,op:.9}],segs,pts};CSDXD.set(d,v);return v}
/** líneas que cruzan la dirección u (al tocar las caras de un apoyo: las de las columnas y las caras transversales) */
function csDxfAcross(G,u){if(!G)return[];return G.segs.filter(s=>{const p=s.pts;const L=Math.hypot(p[2]-p[0],p[3]-p[1])||1;return Math.abs(((p[2]-p[0])*u.x+(p[3]-p[1])*u.y)/L)<.5})}
/** panel de Niveles: de dónde vienen ejes y escala, y el aviso para usar DXF */
function csDxfSec(lam){if(!lam||!lam.plb)return'';const p=typeof PLB!=='undefined'&&PLB.get(lam.plb.id);const sp=p&&plSpecOf(p,lam.plb.rev);
  if(!sp||!sp.dxf)return`<div class="csfsec"><div class="csfsh"><b>Plano vectorial (DXF)</b><span class="mu">la lámina es PDF</span></div><p class="mu csfemp">Si cargas esta planta en DXF en el módulo Planos (nueva revisión del mismo plano), salen solos los ejes con su nombre y la escala exacta, y las columnas y caras de vigas quedan encima para pegarse al trazar.</p></div>`;
  if(!plRevOk(p,sp.rev))return`<div class="csfsec"><div class="csfsh"><b>Plano vectorial (DXF)</b><span class="mu">${esc(p.cod)} rev. ${sp.rev} · por alistar</span></div><p class="mu csfemp">El plano todavía no está alistado en Planos: sus ejes, columnas y escala no se usan hasta que el administrador u Oficina Técnica lo verifiquen.</p></div>`;
  const d=csDxf(lam);if(!d)return`<div class="csfsec"><div class="csfsh"><b>Plano vectorial (DXF)</b><span class="mu">${esc(p.cod)} · cargando la geometría…</span></div></div>`;const c=d.cnt;
  return`<div class="csfsec"><div class="csfsh"><b>Plano vectorial (DXF)</b><span class="mu">${esc(p.cod)} rev. ${sp.rev}</span></div>
    <p class="note">${c.ej} ejes${c.ej?` (${esc(d.ej.map(e=>e.n).join(', '))})`:''} · ${c.col} columnas · ${c.ln} caras de vigas · ${c.tx} rótulos. Escala exacta del DXF.${c.chico?` Se ignoran ${c.chico} figura(s) menores de ${DXF_MIN_COL.toFixed(2)} m.`:''}${!c.ej?' <b>Sin ejes:</b> revisa en Planos qué capa son los ejes.':''}</p>
    ${plEdOf(p)&&sp.cur?`<button type="button" class="ib" data-csdx="lay">◇ Capas del DXF…</button>`:''}</div>`}
function csDxfClick(e){const b=e.target.closest('#csszside [data-csdx]');if(!b)return false;const C=cnvCtx();const p=C.lam&&C.lam.plb&&PLB.get(C.lam.plb.id);if(p)plDxfLay(p);return true}

/* ---------- la planta digitalizada en Sectorización (06-12-2026, decidido con el dueño: frentes y sectores se trabajan sobre ella) ----------
   `csDig(lam)`: el modelo de Planos (`plDig`) de la lámina del nivel, solo si la lámina está en la revisión vigente del plano; `f` lleva
   del plano a la lámina. `csDigMet(D, pts)`: concreto y encofrado de lo que cae dentro de un contorno dibujado en la lámina. */
function csDig(l){if(!l||!l.plb||typeof PLB==='undefined'||typeof plDig!=='function')return null;const p=PLB.get(l.plb.id);if(!p||!p.dxf||(l.plb.rev||p.rev||1)!==(p.rev||1))return null;const sp=plSpecOf(p);if(!(sp.W>0)||!(l.w>0))return null;const M=plDig(p);return M?{M,f:l.w/sp.W,p}:null}
const CSDGM=new WeakMap();
function csDigMet(D,pts){let c=CSDGM.get(D.M);if(!c)CSDGM.set(D.M,c=new Map());const k=pts?pts.join(','):'';let v=c.get(k);if(!v){if(c.size>60)c.clear();v=dxfMetIn(D.M,pts?pts.map(x=>x/D.f):null);c.set(k,v)}return v}
/** apoyos y vigas de la planta digitalizada encima de la lámina (formato `o.paths` de ambMap) */
const CSDGP=new WeakMap();
function csDigPaths(D){let v=CSDGP.get(D.M);if(v&&v.f===D.f)return v.P;const R=x=>Math.round(x*D.f*10)/10;const poly=P=>{let s='';for(let i=0;i+1<P.length;i+=2)s+=(i?'L':'M')+R(P[i])+' '+R(P[i+1]);return s+'Z'};
  let da='',dv='',dr='';for(const a of D.M.A)da+=poly(a.p);for(const t of D.M.T){if(t.st==='ok')dv+=poly(t.P);else if(t.st==='rev')dr+=poly(t.P)}
  const P=[{d:dv,c:'#1D4ED8',w:1,op:.9,fill:'#3B82F6',fop:.28},{d:dr,c:'#B45309',w:1,op:.9,fill:'#F59E0B',fop:.3},{d:da,c:'#1E293B',w:1.2,op:.95,fill:'#475569',fop:.55}];CSDGP.set(D.M,{f:D.f,P});return P}
/** tarjeta del panel de Frentes: lo que el frente tiene en la planta digitalizada */
function csDigSec(f,lam,C,ref){if(!lam||!lam.plb)return'';const p=typeof PLB!=='undefined'&&PLB.get(lam.plb.id);if(!p)return'';const hd=t=>`<div class="csfsec"><div class="csfsh"><b>${f&&f.name?'Total de '+esc(f.name)+' por elemento':'De la planta digitalizada'}</b><span class="mu">${t}</span></div>${f&&f.name?'<p class="mu csdigq">Es el mismo metrado de la tabla Sectores, sin repartir: todo el frente junto, separado en columnas y placas, vigas y losas.</p>':''}`;
  if(!p.dxf)return'';const dgd=typeof pdgDg==='function'&&pdgDg(p);const go=typeof pdgCan==='function'&&pdgCan(p,plSpecOf(p))?` <button type="button" class="ib" data-csz="digopen" data-plb="${esc(p.id)}">Abrir Digitalizar</button>`:'';
  if(!dgd)return hd(esc(p.cod)+' · sin digitalizar')+`<p class="mu csfemp">Cuando digitalices esta planta en Planos (apoyos, vigas, losas y metrado), cada frente mostrará aquí su concreto y su encofrado, medidos del plano.${go}</p></div>`;
  if((lam.plb.rev||p.rev||1)!==(p.rev||1))return hd(esc(p.cod)+' · la lámina es de una revisión anterior')+`<p class="mu csfemp">La lámina del nivel quedó en la rev. ${lam.plb.rev}; la planta digitalizada es la rev. ${p.rev||1}. Vincula la revisión nueva en Configuración › Casco › Niveles.</p></div>`;
  const D=csDig(lam);if(!D)return hd(esc(p.cod)+' · cargando…')+'</div>';const M=D.M;const all=csDigMet(D,null);const m=C&&C.pts&&C.ref===ref?csDigMet(D,C.pts):null;const n2=v=>v.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
  const falta=[!M.ok.apo&&'Apoyos',!M.ok.vig&&'Vigas',!M.ok.los&&'Losas y huecos',!M.ok.res&&'Resumen y metrado'].filter(Boolean);
  const tab=x=>`<table class="cstab"><thead><tr><th>Elemento</th><th class="n">Cantidad</th><th class="n">Concreto m³</th><th class="n">Encofrado m²</th></tr></thead><tbody>
    <tr><td>Columnas y placas</td><td class="n">${x.ver.n} und</td><td class="n">${n2(x.ver.conc)}</td><td class="n">${n2(x.ver.enc)}</td></tr>
    <tr><td>Vigas</td><td class="n">${n2(x.vig.L)} m</td><td class="n">${n2(x.vig.conc)}</td><td class="n">${n2(x.vig.enc)}</td></tr>
    <tr><td>Losas</td><td class="n">${n2(x.los.a)} m²</td><td class="n">${n2(x.los.conc)}</td><td class="n">${n2(x.los.enc)}</td></tr></tbody>
    <tfoot><tr><th>Total</th><th></th><th class="n">${n2(x.conc)}</th><th class="n">${n2(x.enc)}</th></tr></tfoot></table>`;
  const x=m||all;const av=[];if(!M.hp)av.push('Falta la altura de entrepiso (Digitalizar › Resumen y metrado): columnas y placas no suman.');if(x.vig.sin>0)av.push(`${n2(x.vig.sin)} m de viga sin sección no suman.`);if(x.los.sin>0)av.push(`${n2(x.los.sin)} m² de losa sin espesor no suman concreto.`);
  if(x.rev)av.push(`${x.rev} elemento(s) por revisar en Digitalizar no están contados.`);if(x.ver.mur)av.push(`${x.ver.mur} muro(s) no se metran.`);if(falta.length)av.push('Pasos de Digitalizar sin confirmar: '+falta.join(', ')+'.');
  let cov='';if(m){let s=0,ov=0;for(const o of csFrs()){const c=csFrCL(o,ref);if(c&&c.pts&&c.ref===ref){s+=csDigMet(D,c.pts).conc;ov++}}const out=Math.round((all.conc-s)*100)/100;const pc=all.conc>0?Math.round(m.conc/all.conc*100):0;
    cov=`<p class="note">${esc(f.name)} tiene el <b>${pc} %</b> del concreto de la planta (${n2(all.conc)} m³).${out>all.conc*.01?` <b>Fuera de los frentes: ${n2(out)} m³</b>: revisa que los contornos cubran toda la planta.`:out<-all.conc*.01?` <b>Los contornos se enciman</b>: hay ${n2(-out)} m³ contados en dos frentes.`:ov>1?' Los frentes cubren toda la planta ✓':' El frente cubre toda la planta ✓'}</p>`}
  const vac=x.hor>0?`<p class="note">Vaciado de losa y vigas del nivel: <b>${n2(x.hor)} m³</b>${f&&f.vac>0?` → ${Math.ceil(x.hor/f.vac)} día(s) con ${f.vac} m³/día: son los sectores mínimos por capacidad de vaciado`:' (escribe la capacidad de vaciado y verás cuántos días son)'}.</p>`:'';
  const hue=x.hue.esc+x.hue.duc+x.hue.vac>0?`<p class="mu csfemp">No suman: escaleras ${n2(x.hue.esc)} m² · ductos ${n2(x.hue.duc)} m² · vacíos ${n2(x.hue.vac)} m².</p>`:'';
  return hd(`${esc(p.cod)} rev. ${p.rev||1} · ${m?esc(f.name):'toda la planta'}`)+(m?'':'<p class="mu csfemp">El frente aún no tiene contorno: esto es toda la planta.</p>')+tab(x)+cov+vac+hue+(av.length?`<ul class="csdgav">${av.map(t=>`<li>${t}</li>`).join('')}</ul>`:'')+go.replace('class="ib"','class="lnkb"')+'</div>'}
