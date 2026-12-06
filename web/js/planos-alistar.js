"use strict";
/* LPS 911 · Planos › Alistar plano (31-10-2026, decidido con el dueño; docs/ia/planos.md «Alistar plano»).
   - Flujo: niveles → cargar planos (las plantas de estructuras y arquitectura en DXF) → ALISTAR → recién después Sectorización, frentes,
     Plan diario y Metrados. Una planta DXF no se puede vincular ni la usa Casco hasta que su revisión está «Lista» (`plb.ok`).
   - Verificación por revisión (`dxfCheck`, pura): datos del plano, escala por las cotas del propio DXF, ejes, malla de ejes del proyecto,
     capas por función, columnas, contorno de la planta, rótulos, ambientes y encuadre. Semáforo: ✓ automático, ⚠ hay que confirmarlo
     (con nota opcional, `plb.alc`), ✕ bloquea. «Marcar como listo» solo sin ✕ y con todo lo ⚠ confirmado.
   - Malla de ejes del proyecto: la fija el primer plano alistado (`ok.malla`, `ok.ej` en metros); los demás niveles y la arquitectura se
     comparan contra ella (tolerancia 2 cm). Marcan «Listo»: el administrador y Oficina Técnica.
   - Correcciones (1-11-2026, pedido del dueño): lo que está mal se arregla aquí, no solo se avisa. Capa de correcciones por revisión
     (`plb.fix.L`, aplicada con `dxfRolesFix`; el DXF no se toca), cada una con quién y cuándo y con deshacer: enderezar ejes girados
     (eligiendo arriba / abajo / medio / distancia al vecino; los ejes girados bloquean), renombrar, mover, quitar y agregar ejes, nombrar
     o descartar líneas sin nombre, quitar o agregar columnas, rótulos y ambientes. Se toca el objeto en el plano y salen sus acciones. */

const PAL_TOL=0.02;   /* m: diferencia máxima con la malla de ejes */
const PAL_TOL_ARQ=0.05,PAL_SC_ARQ=0.005;   /* arquitectura: se calibra con la malla de estructura (11-11-2026), con más holgura */
const PAL={on:false,id:'',show:{ej:true,col:true,vig:true,tx:false,amb:true,ctn:true,iss:true},C:null,ctn:false,trace:'',sel:null,prev:null};
const PAL_SHOW=[['ej','Ejes'],['col','Columnas'],['vig','Caras'],['tx','Rótulos'],['amb','Ambientes'],['ctn','Contorno'],['iss','Avisos']];

/* ---------- estado del plano ---------- */
/** quién marca «Listo»: el administrador y Oficina Técnica (decisión del dueño) */
const plAlEd=p=>!!me&&!!p&&!!p.dxf&&!p.eto&&(me.role==='admin'||isOTArea());
/** la revisión rev del plano se puede usar: no es DXF, o es DXF y está alistada */
function plRevOk(p,rev){if(!p)return false;rev=rev||p.rev||1;if(rev===(p.rev||1))return!p.dxf||!!(p.ok&&p.ok.rev===rev);
  const r=(p.revs||[]).find(x=>x.rev===rev);if(!r)return false;return!r.dxf||!!(r.ok&&r.ok.rev===rev)}
const plUsable=p=>plRevOk(p,(p&&p.rev)||1);
const plAlPend=p=>!!p&&!!p.dxf&&!p.eto&&!p.arch&&!plUsable(p);
/** la malla de ejes del proyecto: {id, cod, ej (m), rev (revisión del plano de donde salió), vieja (su plano ya va en otra revisión), t} o null.
    Desde el 17-11-2026 (decidido con el dueño) vive en `plb.malla` y no en `ok`: pasa a las revisiones nuevas del plano y sobrevive a
    «Volver a revisar», así nunca cambia sola; solo el administrador la cambia («Usar como malla» / «Actualizar la malla»).
    Mallas antiguas: `ok.malla` + `ok.ej` de la revisión vigente o, si el plano ya pasó a otra revisión, de esa revisión en `revs`. */
function plMalla(){if(typeof PLB==='undefined')return null;const C=[];
  for(const p of PLB.values()){const m=plMallaOf(p);if(m)C.push({id:p.id,cod:p.cod,ej:m.ej,rev:m.rev,base:m.base||'',t:m.mt||m.t||0,legacy:m.legacy,
    /* vieja: salió de otra revisión de su plano, o de otro dibujo con el mismo número («Empezar en Rev. 1») */
    vieja:m.rev!==(p.rev||1)||!!(m.base&&p.base&&m.base!==p.base)})}
  /* gana la nueva sobre la antigua y, entre iguales, la última fijada */
  C.sort((a,b)=>a.legacy-b.legacy||b.t-a.t);return C[0]||null}
/** la malla que guarda el plano p: `plb.malla` (legacy 0) o, antigua, `ok` de la revisión vigente (1) o de una anterior en `revs` (2); null si no tiene.
    Los planos archivados también cuentan: archivar no cambia la malla. */
function plMallaOf(p){if(!p||p.eto)return null;const ok=e=>Array.isArray(e)&&e.length>0;
  if(p.malla&&ok(p.malla.ej))return{...p.malla,rev:p.malla.rev||1,legacy:0};
  if(p.ok&&p.ok.malla&&ok(p.ok.ej)&&(p.ok.rev||1)===(p.rev||1))return{ej:p.ok.ej,rev:p.rev||1,base:p.base||'',t:p.ok.t||0,by:p.ok.by||'',byN:p.ok.byN||'',legacy:1};
  const r=(p.revs||[]).slice().reverse().find(x=>x.ok&&x.ok.malla&&ok(x.ok.ej));
  return r?{ej:r.ok.ej,rev:r.ok.rev||r.rev||1,base:r.base||'',t:r.ok.t||0,by:r.ok.by||'',byN:r.ok.byN||'',legacy:2}:null}
/** malla antigua (en `ok` o en `revs`) pasada a `plb.malla` en la misma escritura, antes de que algo borre o reemplace `ok` o `revs`
    (corregir un plano listo, cambiar capas, «Volver a revisar», unir con el PDF, revisión nueva, «Empezar en Rev. 1»): así no se pierde.
    Devuelve o (o una copia con `malla`). */
function plMallaKeep(p,o){if(!p||p.malla||!o||o.malla||!('ok' in o||'revs' in o||'malla' in o))return o;const m=plMallaOf(p);if(!m)return o;
  const{legacy,...doc}=m;return{...o,malla:{...doc,mt:m.t}}}
/** tamaño aproximado de la ficha del plano (Firestore admite 1 MB por documento); aviso desde PAL_KB */
const PAL_KB=600;
/* huella del documento del plano (JSON, una vez por objeto: el snapshot de `plb` rehace todos los objetos, así que se recalcula en cada
   snapshot y se compara como texto): da el tamaño y evita rehacer el panel de Alistar cuando cambia otro plano (17-11-2026, Alistar rápido) */
const PALSIG=new WeakMap();const palSig=p=>{if(!p)return'';let s=PALSIG.get(p);if(s==null){try{s=JSON.stringify(p)}catch(e){s=''}PALSIG.set(p,s)}return s};
const palKB=p=>Math.round(palSig(p).length/1024);
/** ejes de la malla (acepta también {ok:{ej}}) */
const palMej=M=>M?(M.ej||(M.ok&&M.ok.ej)||[]):[];
/** el plano p (en su revisión vigente) es el que fija la malla */
const palEsMalla=(M,p)=>!!M&&!!p&&M.id===p.id&&!M.vieja&&(M.rev||1)===(p.rev||1)&&!(M.base&&p.base&&M.base!==p.base);
const plAlTag=p=>!p||!p.dxf||p.eto?'':plUsable(p)?' <span class="plalt ok">✓ Listo</span>':' <span class="plalt pend">Por alistar</span>';

/* ---------- verificación (pura) ---------- */
/** número de una cota («6.08», «8,25», «25 cm»): {n, tol (media unidad del último decimal)} o null */
function palNum(s){const m=/^\s*(-?\d+(?:[.,]\d+)?)\s*(?:m|cm|mm)?\s*$/i.exec(String(s||''));if(!m)return null;const t=m[1].replace(',','.');const dec=(t.split('.')[1]||'').length;return{n:+t,tol:0.5*10**-dec*1.0001+1e-9}}
const palIsV=q=>Math.abs(q[2]-q[0])<Math.abs(q[3]-q[1]);
/** cruces de ejes {v, h, x, y} */
function palCross(E){const X=(p,q)=>{const d1x=p[2]-p[0],d1y=p[3]-p[1],d2x=q[2]-q[0],d2y=q[3]-q[1];const den=d1x*d2y-d1y*d2x;if(Math.abs(den)<1e-12)return null;const t=((q[0]-p[0])*d2y-(q[1]-p[1])*d2x)/den;return{x:p[0]+d1x*t,y:p[1]+d1y*t}};
  const V=E.filter(e=>palIsV(e.p)),H=E.filter(e=>!palIsV(e.p));const out=[];for(const v of V)for(const h of H){const q=X(v.p,h.p);if(q)out.push({v:v.n,h:h.n,x:q.x,y:q.y})}return out}
/** semejanza por mínimos cuadrados de P a Q {a,b,e,f} (como csAp) */
function palFit(P,Q){const n=P.length;if(n<2)return null;let px=0,py=0,qx=0,qy=0;for(let i=0;i<n;i++){px+=P[i].x;py+=P[i].y;qx+=Q[i].x;qy+=Q[i].y}px/=n;py/=n;qx/=n;qy/=n;
  let sa=0,sb=0,s2=0;for(let i=0;i<n;i++){const x=P[i].x-px,y=P[i].y-py,u=Q[i].x-qx,v=Q[i].y-qy;sa+=x*u+y*v;sb+=x*v-y*u;s2+=x*x+y*y}if(s2<1e-12)return null;const a=sa/s2,b=sb/s2;return{a,b,e:qx-(a*px-b*py),f:qy-(b*px+a*py)}}
const palAp=(T,p)=>({x:T.a*p.x-T.b*p.y+T.e,y:T.b*p.x+T.a*p.y+T.f});
function palArea(P){let s=0;for(let i=0,n=P.length/2;i<n;i++){const j=(i+1)%n;s+=P[2*i]*P[2*j+1]-P[2*j]*P[2*i+1]}return Math.abs(s)/2}
function palPerim(P){let s=0;for(let i=0,n=P.length/2;i<n;i++){const j=(i+1)%n;s+=Math.hypot(P[2*j]-P[2*i],P[2*j+1]-P[2*i+1])}return s}
function palPip(P,x,y){let c=false;for(let i=0,n=P.length/2,j=n-1;i<n;j=i++){const xi=P[2*i],yi=P[2*i+1],xj=P[2*j],yj=P[2*j+1];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
/** un punto dentro del polígono P que no caiga dentro de otro ambiente más chico (p. ej. un SH metido en una sala): así renombrar o quitar desde la lista toca solo ese ambiente */
function palInPt(P,all){const aP=palArea(P);const sm=(all||[]).filter(o=>o.p!==P&&palArea(o.p)<aP);const free=(x,y)=>palPip(P,x,y)&&!sm.some(o=>palPip(o.p,x,y));
  const c=dxfCen(P);if(free(c.x,c.y))return c;const ys=P.filter((v,i)=>i%2);const y0=Math.min(...ys),y1=Math.max(...ys);
  for(let k=1;k<20;k++){const y=y0+(y1-y0)*(k%2?0.5+Math.ceil(k/2)/20:0.5-k/40);const X=[];
    for(let i=0,n=P.length/2,j=n-1;i<n;j=i++){const yi=P[2*i+1],yj=P[2*j+1];if((yi>y)!==(yj>y))X.push(P[2*i]+(y-yi)*(P[2*j]-P[2*i])/(yj-yi))}
    X.sort((a,b)=>a-b);for(let i=0;i+1<X.length;i+=2)for(const t of[0.5,0.25,0.75]){const x=X[i]+(X[i+1]-X[i])*t;if(free(x,y))return{x,y}}}
  return null}
const pal2=v=>(Math.round(v*100)/100).toFixed(2);
const pal3=v=>(Math.round(v*1000)/1000).toFixed(3);
/** distancia (px) del punto a la recta de un eje */
const palDist=(e,x,y)=>{const L=Math.hypot(e.p[2]-e.p[0],e.p[3]-e.p[1])||1;return Math.abs((x-e.p[0])*(e.p[3]-e.p[1])-(y-e.p[1])*(e.p[2]-e.p[0]))/L};
/** contorno propuesto: la polilínea cerrada más grande que ocupa entre el 30 % y el 110 % del área de los ejes (o null) */
function palCtnGuess(G,R){if(!R.ej.length)return null;const xs=R.ej.flatMap(e=>[e.p[0],e.p[2]]),ys=R.ej.flatMap(e=>[e.p[1],e.p[3]]);const A=(Math.max(...xs)-Math.min(...xs))*(Math.max(...ys)-Math.min(...ys));let best=null,ba=0;
  for(const o of G.L)for(const q of o.p){if(!q[0]||q.length<7)continue;const P=q.slice(1),a=palArea(P);if(a>A*0.3&&a<A*1.1&&a>ba){ba=a;best=P}}return best}
/** la verificación de un plano DXF. c = {p (plb), G (geometría), lay, mpp, malla (plb que fija la malla o null), ctn ({P,a} o null)}
    → {it:[{id, t, st:'ok'|'warn'|'err', msg, det:[], act:[], pts:[{x,y}] (px, avisos)}], R, mine (ejes en metros), cand (contorno propuesto)} */
function dxfCheck(c){const{p,G,lay,mpp}=c;const k=(p.dxf&&p.dxf.k)||1;const R=dxfRolesFix(G,lay,mpp,c.fix);const it=[];const add=(id,t,st,msg,det,act,pts,btn)=>it.push({id,t,st,msg,det:det||[],act:act||[],pts:pts||[],btn:btn||[]});
  const est=p.disc==='EST',arq=p.disc==='ARQ';const E=R.ej;const pos=e=>palIsV(e.p)?(e.p[0]+e.p[2])/2:(e.p[1]+e.p[3])/2;
  const V=E.filter(e=>palIsV(e.p)).sort((a,b)=>pos(a)-pos(b)),H=E.filter(e=>!palIsV(e.p)).sort((a,b)=>pos(a)-pos(b));const span=A=>A.slice(1).map((e,i)=>`${A[i].n}–${e.n} ${pal3((pos(e)-pos(A[i]))*mpp)}`);
  /* medida de control: la primera luz entre dos ejes rectos (no inclinados) */
  const recto=e=>Math.min(Math.abs(e.p[2]-e.p[0]),Math.abs(e.p[3]-e.p[1]))/(Math.hypot(e.p[2]-e.p[0],e.p[3]-e.p[1])||1)<1e-3;
  const ctlOf=A=>{for(let i=1;i<A.length;i++)if(recto(A[i-1])&&recto(A[i]))return`${A[i-1].n}–${A[i].n} = ${pal3((pos(A[i])-pos(A[i-1]))*mpp)} m`;return''};const ctl=ctlOf(V)||ctlOf(H);
  /* 1. datos */
  {const bad=[];if(!est&&!arq)bad.push('La especialidad debe ser Estructuras o Arquitectura (solo esas plantas van en DXF).');if(!plLvOf(p))bad.push('Falta el nivel del plano: elígelo en ⋯ (datos del plano).');if(!/planta/i.test(p.tipo||''))bad.push('El tipo debe ser «Planta».');
    const pis=plLvName(plLvOf(p));
    add('datos','Datos del plano',bad.length?'err':'warn',bad.length?bad.join(' '):`${p.cod} · ${PL_DN[p.disc]||p.disc} · ${p.tipo} · ${pis} · Rev. ${p.rev||1}. Confirma que es el plano y el nivel correctos${est?' (un encofrado es el techo de su nivel)':''}.`,[],['edit'])}
  /* 2. escala por las cotas */
  const D=G.L.flatMap(o=>(o.d||[]).map(d=>({m:d[0],s:d[1],sh:d[2],P:d.slice(3)})));const FAC=[1,100,1000],cnt=[0,0,0];const num=[],mal=[];
  for(const d of D){const q=palNum(d.s||d.sh);if(!q)continue;const v=d.m*k;num.push(d);let hit=-1;FAC.forEach((f,i)=>{if(hit<0&&Math.abs(q.n-v*f)<=q.tol)hit=i});if(hit>=0)cnt[hit]++;else if(d.s)mal.push({d,q,v})}
  const b=cnt.indexOf(Math.max(...cnt));const fb=FAC[b];const un=k===1?'metros':k===0.01?'centímetros':k===0.001?'milímetros':`1 unidad = ${k} m`;
  if(num.length<5)add('escala','Escala y unidades','warn',`El dibujo tiene pocas cotas para comprobar la escala sola. Confirma con una cota del plano: ${ctl||'mide una distancia conocida'}.`,[`Unidades del dibujo: ${un}.`],['lay']);
  else if(cnt[b]/num.length>=0.8){const ml=mal.filter(x=>Math.abs(x.q.n-x.v*fb)>x.q.tol);
    add('escala','Escala y unidades',ml.length?'warn':'ok',`${cnt[b]} de ${num.length} cotas coinciden con el dibujo: la escala y las unidades (${un}) están bien.${ml.length?` ${ml.length} cota(s) con el texto escrito a mano no coinciden con lo dibujado: revísalas.`:''}`,
      [`Medida de control: ${ctl}.`,...ml.slice(0,12).map(x=>`Cota escrita «${x.d.s}», el dibujo mide ${pal2(x.v*fb)}`)],[],ml.map(x=>({x:(x.d.P[0]+x.d.P[2])/2,y:(x.d.P[1]+x.d.P[3])/2})))}
  else add('escala','Escala y unidades','err',`Solo ${cnt[b]} de ${num.length} cotas coinciden con el dibujo: las unidades parecen equivocadas. Revísalas en «◇ Capas» (hoy: ${un}).`,[`Medida de control: ${ctl}.`],['lay']);
  /* Arquitectura (11-11-2026, decidido con el dueño): se calibra con los ejes de estructura (la malla del proyecto) y usa esos ejes.
     Sus propios ejes solo sirven para calzar (≥ 2 cruces con el mismo nombre): no se revisan girados, saltos ni nombres. Si todavía no hay
     malla pero el proyecto tiene plantas de estructuras en DXF, primero se alista una de ellas. */
  const M=c.malla,arqM=arq&&M&&!palEsMalla(M,p),arqEsp=arq&&!M&&c.estDxf;
  /* 3. ejes */
  if(!arqM&&!arqEsp){let st='ok';const msg=[],pts=[];const up=s=>{if(s==='err'||st==='ok')st=s};
    if(!V.length||!H.length){up('err');msg.push(!E.length?'No se encontraron ejes con nombre: revisa la capa de ejes en «◇ Capas».':`Faltan ejes ${!V.length?'verticales':'horizontales'}.`)}
    if(R.cnt.dup.length){up('err');msg.push(`Nombre repetido en ejes distintos: ${R.cnt.dup.join(', ')}. Toca la línea marcada y ponle otro nombre o descártala.`)}
    if(R.cnt.ejSin){up('warn');msg.push(`${R.cnt.ejSin} línea(s) de la capa de ejes sin nombre: tócalas para nombrarlas o descartarlas.`)}
    (R.S||[]).forEach(l=>pts.push({x:(l.p[0]+l.p[2])/2,y:(l.p[1]+l.p[3])/2}));
    const nums=E.map(e=>e.n).filter(n=>/^\d+$/.test(n)).map(Number).sort((a,b)=>a-b);const gap=[];for(let i=1;i<nums.length;i++)for(let x=nums[i-1]+1;x<nums[i];x++)gap.push(x);
    const let_=[...new Set(E.map(e=>e.n).filter(n=>/^[A-Z]'*$/.test(n)).map(n=>n[0].charCodeAt(0)))].sort((a,b)=>a-b);for(let i=1;i<let_.length;i++)for(let x=let_[i-1]+1;x<let_[i];x++)gap.push(String.fromCharCode(x));
    if(gap.length){up('warn');msg.push(`Faltan en la secuencia: ${gap.join(', ')} (confirma si es a propósito).`)}
    const inc=E.map(e=>{const dx=Math.abs(e.p[2]-e.p[0]),dy=Math.abs(e.p[3]-e.p[1]);return{e,a:Math.atan2(Math.min(dx,dy),Math.max(dx,dy))*180/Math.PI}}).filter(x=>x.a>0.05);
    /* decisión del dueño: no debe haber ejes girados; bloquea hasta enderezarlos */
    if(inc.length){up('err');msg.push(`Ejes girados: ${inc.map(x=>`${x.e.n} (${x.a.toFixed(2)}°)`).join(', ')}. Enderézalos: no debe haber ejes girados.`);inc.forEach(x=>pts.push({x:(x.e.p[0]+x.e.p[2])/2,y:(x.e.p[1]+x.e.p[3])/2}))}
    const endz=inc.map(x=>({a:'end:'+x.e.n,t:'Enderezar '+x.e.n}));
    /* cotas entre ejes: cada extremo sobre un eje de la misma dirección */
    const onE=(x,y)=>E.find(e=>palDist(e,x,y)<0.05/mpp);let okC=0;const badC=[];
    for(const d of D){const q=palNum(d.s||d.sh);if(!q)continue;const a=onE(d.P[0],d.P[1]),z=onE(d.P[2],d.P[3]);if(!a||!z||a===z||palIsV(a.p)!==palIsV(z.p))continue;/* los extremos de la cota están sobre los ejes: lo dibujado entre ejes es su medida real (en su dirección, sirve con ejes inclinados) */const L=d.m*k;
      if(Math.abs(q.n-L*fb)<=q.tol+0.001)okC++;else{badC.push(`Cota ${a.n}–${z.n} dice ${d.s||d.sh}, entre ejes mide ${pal3(L*fb)}`);pts.push({x:(d.P[0]+d.P[2])/2,y:(d.P[1]+d.P[3])/2})}}
    if(badC.length){up('warn');msg.push(`${badC.length} cota(s) entre ejes no coinciden con la distancia entre los ejes.`)}
    add('ejes','Ejes',st,(msg.length?msg.join(' '):`${E.length} ejes completos y bien nombrados`)+(okC?` · ${okC} cota(s) entre ejes coinciden.`:'.'),[`Verticales: ${V.map(e=>e.n).join(', ')||'—'}`,`Horizontales: ${H.map(e=>e.n).join(', ')||'—'}`,V.length>1?'Luces: '+span(V).join(' · '):'',H.length>1?'Luces: '+span(H).join(' · '):'',...badC.slice(0,12)].filter(Boolean),['lay','ejAdd'],pts,endz)}
  /* 4. malla de ejes del proyecto */
  const mine=E.map(e=>({n:e.n,p:e.p.map(v=>Math.round(v*mpp*1e4)/1e4)}));let fit=null,ejM=null;
  if(arqEsp)add('malla','Ejes de la estructura','err','Alista primero una planta de estructuras: la arquitectura se calibra con sus ejes.');
  else if(arqM){const A=new Map(palCross(palMej(M)).map(x=>[x.v+'|'+x.h,x]));const P=[],Q=[],nmX=[];for(const x of palCross(mine)){const y=A.get(x.v+'|'+x.h);if(y){P.push(x);Q.push(y);nmX.push(x.v+'-'+x.h)}}
    if(P.length<2)add('malla','Ejes de la estructura','err',`Para calzar con los ejes de estructura (${M.cod}) hacen falta al menos 2 cruces con el mismo nombre${E.length?`; este plano tiene ${palCross(mine).length} cruce(s), ${P.length} en común`:''}. Toca una línea de eje en el plano y elige «Nombrar como eje», o agrégalo con «+ Agregar eje».`,[],['ejAdd']);
    else{/* los cruces que no calzan (un eje mal dibujado o girado en la arquitectura) se dejan fuera uno a uno, mientras queden ≥ 3 y más de la mitad */
      let I=P.map((x,i)=>i),T=palFit(P,Q),out=[];const resOf=(T,ix)=>ix.map(i=>{const q=palAp(T,P[i]);return{i,n:nmX[i],d:Math.hypot(q.x-Q[i].x,q.y-Q[i].y),x:P[i].x/mpp,y:P[i].y/mpp}}).sort((a,b)=>b.d-a.d);
      for(;;){const r0=T&&resOf(T,I)[0];if(!r0||r0.d<=PAL_TOL_ARQ||I.length<=3||(I.length-1)*2<=P.length)break;out.push(r0);I=I.filter(i=>i!==r0.i);T=palFit(I.map(i=>P[i]),I.map(i=>Q[i]))}
      const sk=Math.hypot(T.a,T.b);const res=resOf(T,I);const far=res.filter(r=>r.d>PAL_TOL_ARQ);const sc=Math.abs(sk-1)>PAL_SC_ARQ;fit=T;
      /* los ejes de la estructura llevados a este plano (px): son los que se dibujan y se usan */
      const k2=T.a*T.a+T.b*T.b,inv=q=>{const x=q.x-T.e,y=q.y-T.f;return{x:(T.a*x+T.b*y)/k2/mpp,y:(-T.b*x+T.a*y)/k2/mpp}};
      ejM=palMej(M).map(e=>{const a=inv({x:e.p[0],y:e.p[1]}),b=inv({x:e.p[2],y:e.p[3]});return{n:e.n,p:[a.x,a.y,b.x,b.y]}});
      const ign=out.length?` Se dejaron fuera ${out.length} cruce(s) que no calzan (${out.slice(0,6).map(r=>`${r.n} a ${(r.d*100).toFixed(1)} cm`).join(', ')}): ese eje está corrido o girado en este plano; confirma que el resto calza.`:'';
      add('malla','Ejes de la estructura',far.length||sc?'err':out.length?'warn':'ok',sc?`La escala no coincide con la estructura (${M.cod}): ${((sk-1)*100).toFixed(2)} %. Revisa las unidades en «◇ Capas».`:far.length?`${far.length} cruce(s) a más de ${PAL_TOL_ARQ*100} cm de la estructura (${M.cod}): revisa los nombres de esos ejes.`:
        `Calibrado con los ejes de estructura (${M.cod}): ${P.length} cruces, diferencia máxima ${(res[0].d*100).toFixed(1)} cm. Se dibujan y se usan los ejes de la estructura.${ign}`,[...far,...out].slice(0,12).map(r=>`${r.n} a ${(r.d*100).toFixed(1)} cm`),[],[...far,...out].map(r=>({x:r.x,y:r.y})))}}
  else if(palEsMalla(M,p))add('malla','Malla de ejes del proyecto','ok','Este plano fija la malla de ejes del proyecto: los demás planos se comparan con él.');
  else if(!M)add('malla','Malla de ejes del proyecto',E.length?'warn':'err',E.length?`Todavía no hay malla de ejes del proyecto: al marcar este plano como listo, sus ${E.length} ejes serán la malla con la que se comparan los demás niveles y la arquitectura.`:'Sin ejes no puede fijar la malla.');
  else{const ME=palMej(M);const nm=new Set(mine.map(e=>e.n)),nM=new Set(ME.map(e=>e.n));const falta=[...nM].filter(n=>!nm.has(n)),sobra=[...nm].filter(n=>!nM.has(n));
    const A=new Map(palCross(ME).map(x=>[x.v+'|'+x.h,x]));const P=[],Q=[],nmX=[];for(const x of palCross(mine)){const y=A.get(x.v+'|'+x.h);if(y){P.push(x);Q.push(y);nmX.push(x.v+'-'+x.h)}}
    if(P.length<2)add('malla','Malla de ejes del proyecto','err',`No comparte ejes con la malla del proyecto (${M.cod}): revisa los nombres de los ejes.`);
    else{const T=palFit(P,Q);fit=T;const sk=Math.hypot(T.a,T.b);const res=P.map((x,i)=>{const q=palAp(T,x);return{n:nmX[i],d:Math.hypot(q.x-Q[i].x,q.y-Q[i].y),x:x.x/mpp,y:x.y/mpp}}).sort((a,b)=>b.d-a.d);
      const far=res.filter(r=>r.d>PAL_TOL);const sc=Math.abs(sk-1)>0.002;const st=far.length||sc?'err':falta.length||sobra.length?'warn':'ok';
      add('malla','Malla de ejes del proyecto',st,sc?`La escala no coincide con la malla (${M.cod}): ${((sk-1)*100).toFixed(2)} %.`:far.length?`${far.length} cruce(s) de ejes corridos más de ${PAL_TOL*100} cm respecto a la malla (${M.cod}).`:
        `Coincide con la malla (${M.cod}): ${P.length} cruces, diferencia máxima ${(res[0].d*100).toFixed(1)} cm.${falta.length?` Faltan ejes de la malla: ${falta.join(', ')}.`:''}${sobra.length?` Ejes que la malla no tiene: ${sobra.join(', ')}.`:''}`,
        far.slice(0,12).map(r=>`${r.n} corrido ${(r.d*100).toFixed(1)} cm`),[],far.map(r=>({x:r.x,y:r.y})))}}
  /* 5. capas por función */
  {const r=[['ej','Ejes'],['col','Columnas'],['vig','Caras de vigas'],['tx','Rótulos'],['mur','Muros'],['amb','Ambientes']].filter(([x])=>est?!['mur','amb'].includes(x):arq?['ej','mur','amb'].includes(x):true);
    /* cuántas líneas trae cada capa elegida: así se nota si la de caras es la equivocada (p. ej. solo las bandas de contracción) */
    const nL=new Map(dxfLayers(dxfGeoF(G)).map(x=>[x.n,x.l+x.p+x.c+x.t]));const lb=n=>n?`${n} (${nL.get(n)||0})`:'—';const pocas=est&&R.cnt.ln<20;
    /* ✓ si la geometría confirma las capas: hay ejes y, en estructuras, columnas y caras de vigas suficientes */
    const capOk=lay.ej&&E.length&&(!est||((lay.vig||[]).length&&R.col.length&&!pocas));
    add('capas','Capas por función',!lay.ej?'err':capOk?'ok':'warn',lay.ej?`Confirma que cada función está en su capa (se ve encima del plano en su color). Caras de vigas: ${R.cnt.ln} líneas.${p.dxf&&p.dxf.layFrom?` Al cargarlo se tomaron las capas de ${p.dxf.layFrom}.`:''} Toca un trazo en el plano para ver su capa.${pocas?' Son muy pocas: revisa en «◇ Capas» que esté marcada la capa del trazo de las vigas.':''}`:'Falta elegir la capa de los ejes.',
      r.map(([x,t])=>`${t}: ${x==='vig'?((lay.vig||[]).map(lb).join(', ')||'—'):lb(lay[x])}`),['lay'])}
  /* 6. columnas */
  if(est){const X=palCross(E);const by=new Map();const off=[];
    for(const q of R.col){const P=q.p;const xs=P.filter((v,i)=>!(i%2)),ys=P.filter((v,i)=>i%2);const w=(Math.max(...xs)-Math.min(...xs))*mpp,h=(Math.max(...ys)-Math.min(...ys))*mpp;const key=`${pal2(Math.min(w,h))}×${pal2(Math.max(w,h))}`;by.set(key,(by.get(key)||0)+1);
      const cx=xs.reduce((s,v)=>s+v,0)/xs.length,cy=ys.reduce((s,v)=>s+v,0)/ys.length;if(X.length&&!X.some(x=>Math.hypot(x.x-cx,x.y-cy)*mpp<1))off.push({x:cx,y:cy})}
    const L=[...by].sort((a,b)=>b[1]-a[1]);const noc=X.filter(x=>!R.col.some(q=>palPip(q.p,x.x,x.y))).length;
    /* ✓ solo si la geometría lo confirma (decisión del dueño, 17-11-2026): todas en un cruce de ejes y a lo más 3 tamaños */
    add('col','Columnas',R.col.length&&X.length&&!off.length&&L.length<=3&&noc<=X.length*0.3?'ok':'warn',R.col.length?`${R.col.length} columnas: ${L.slice(0,4).map(([k2,n])=>`${n} de ${k2}`).join(', ')}${L.length>4?'…':''}.${off.length?` ${off.length} fuera de un cruce de ejes.`:''}${R.cnt.chico?` Se ignoran ${R.cnt.chico} figura(s) menores de ${DXF_MIN_COL.toFixed(2)} m.`:''}`:'No se encontraron columnas: revisa la capa en «◇ Capas».',
      [...L.map(([k2,n])=>`${n} × ${k2} m`),noc?`${noc} cruce(s) de ejes sin columna`:'','Toca una figura en el plano para quitarla («No es columna» o «ninguna de este tamaño»).'].filter(Boolean),['lay','colAdd'],off)}
  /* 6b. sugerencias por la forma (planos-forma.js): columnas y vigas aunque el proyectista no las separe en capas */
  if(est&&c.ed!==undefined&&typeof dxfSug==='function'){let sg=[];   /* solo en Alistar (plPxMalla no las necesita) */try{sg=dxfSug(G,lay,mpp,R,c.fix)}catch(e){console.warn('sugerencias',e)}
    if(sg.length){add('sug','Sugerencias del dibujo','warn',`${sg.length} sugerencia(s) por la forma de lo dibujado. Aplícalas si están bien (se deshacen en «Correcciones»; en un plano listo, aplicar lo devuelve a «Por alistar») o márcalas revisadas si no.`,[],[],sg.flatMap(s=>s.pts.slice(0,8)));
      const x=it[it.length-1];x.sug=sg;x.html=`<ul class="palsug">${sg.map((s,i)=>`<li><span>${esc(s.t)}</span><button type="button" class="ab" data-pal="sugo:${i}" title="Ver en el plano" aria-label="Ver en el plano">◎</button>${c.ed?`<button type="button" class="ib pri" data-pal="sug:${i}">Aplicar</button>`:''}</li>`).join('')}</ul>`}}
  /* 7. contorno de la planta */
  const cand=palCtnGuess(G,R);
  if(c.ctn&&c.ctn.P&&c.ctn.P.length>=6){const H=palHoles(c.ctn);const ab=palArea(c.ctn.P)*mpp*mpp,ah=H.reduce((t,h)=>t+palArea(h.p),0)*mpp*mpp;
    add('ctn','Contorno de la planta',c.ctn.de?'warn':'ok',`${c.ctn.de?`Viene de la Rev. ${c.ctn.de}: confirma que calza con este dibujo (o ajústalo). `:''}Área ${pal2(ab-ah)} m²${H.length?` (${pal2(ab)} m² menos ${H.length} hueco(s) de ${pal2(ah)} m²)`:''} · perímetro ${pal2(palPerim(c.ctn.P)*mpp)} m. Es el área que usan la sectorización y los metrados por ratio. Las escaleras exteriores no van: se metran aparte.`,
      H.map((h,ix)=>`Hueco ${ix+1}: ${pal2(palArea(h.p)*mpp*mpp)} m²`),['ctn','hueco'],[],H.map((h,ix)=>({a:'hdel:'+ix,t:`Quitar hueco ${ix+1}`})))}
  else if(arq)add('ctn','Contorno de la planta','ok',`Opcional en arquitectura: el área para la sectorización y los metrados la da la planta de estructuras.${cand?` Hay uno propuesto de ${pal2(palArea(cand)*mpp*mpp)} m².`:''}`,[],cand?['ctn','ctnauto']:['ctn']);
  else add('ctn','Contorno de la planta','err',`Traza el contorno de la planta (${est?'borde de losa':'perímetro'}): da el área que usan la sectorización y los metrados por ratio.${cand?` Hay uno propuesto de ${pal2(palArea(cand)*mpp*mpp)} m².`:''}`,[],cand?['ctn','ctnauto']:['ctn']);
  /* 8. rótulos */
  if(est){const u=[...new Set(R.tx.map(t=>t.t.replace(/\s+/g,'')))].slice(0,6);add('tx','Rótulos de vigas',R.tx.length?'ok':'warn',R.tx.length?`${R.tx.length} rótulos de sección (${u.join(', ')}${u.length>=6?'…':''}): darán la sección de cada tramo en Metrados.`:'Sin rótulos de sección: las secciones de las vigas se escribirán a mano en Metrados.',[],['lay'])}
  /* 9. ambientes */
  if(arq){const A=R.amb;let sinN=0,sum=0;const pts=[];const det=[];const rows=[];
    for(const q of A){const a=palArea(q.p)*mpp*mpp;sum+=a;const c0=dxfCen(q.p);if(!q.n){sinN++;pts.push(c0)}
      /* la lista se puede corregir: cada fila lleva un punto que cae solo dentro de su ambiente (no en uno más chico metido adentro) */
      const ip=palInPt(q.p,A);if(ip)rows.push({n:q.n||'',a,x:ip.x,y:ip.y,add:!!q.add});else if(q.n&&det.length<60)det.push(`${q.n} · ${pal2(a)} m²`)}
    rows.sort((u,v)=>!u.n-!v.n||u.n.localeCompare(v.n,'es'));
    const ca=c.ctn&&c.ctn.P?palArea(c.ctn.P)*mpp*mpp:0;
    add('amb','Ambientes','warn',A.length?`Se identificaron ${A.length} ambientes (${pal2(sum)} m²${ca?`, ${Math.round(sum/ca*100)} % del contorno`:''}).${sinN?` ${sinN} sin nombre.`:''} Revisa que estén bien: corrígelos en la lista (o tocándolos en el plano) y agrega los que falten.`:'Sin ambientes: elige la capa de ambientes (polilíneas cerradas) en «◇ Capas», agrégalos trazándolos o confirma que esta planta no los usa.',det,['lay','ambAdd'],pts);it[it.length-1].amb=rows}
  /* 10. encuadre */
  {const d=p.dxf||{};add('enc','Encuadre de la lámina',d.far?'warn':'ok',`Lámina de ${(p.mm||[0,0]).join(' × ')} mm desde el ${d.src||'modelo'}${d.crop?', recortada al marco':''}${d.far?`; ${d.far} objeto(s) lejanos quedaron fuera`:''}. Confirma que se ve completa y que no falta nada importante. Si falta algo, vuelve a cargar el DXF como nueva revisión con «Recortar al marco» desmarcado.`)}
  /* la malla salió de una revisión anterior de este mismo plano: se compara con ella y no cambia sola */
  if(M&&M.id===p.id&&!palEsMalla(M,p)){const m=it.find(x=>x.id==='malla');if(m){
    /* contra su propia revisión anterior una diferencia no bloquea (puede ser justo lo que cambió): se confirma y el administrador decide si actualiza la malla */
    if(m.st==='err'){m.st='warn';m.msg=`Los ejes cambiaron respecto a la malla (Rev. ${M.rev} de este mismo plano): ${m.msg} Confírmalo si el cambio es correcto.`}
    m.msg+=` La malla del proyecto sigue siendo la de la Rev. ${M.rev}${M.base&&p.base&&M.base!==p.base&&M.rev===(p.rev||1)?' anterior':''}: solo el administrador la actualiza con esta revisión (después de marcarla lista).`}}
  return{it,R,mine,cand,fit,ejM,M}}
/** estado efectivo con lo confirmado: cada ítem con ef 'ok'|'conf'|'warn'|'err'; listo si no queda ⚠ ni ✕ */
function palState(it,chk){chk=chk||{};const L=it.map(x=>({...x,ef:x.st==='warn'?(chk[x.id]?'conf':'warn'):x.st}));return{L,ready:L.every(x=>x.ef==='ok'||x.ef==='conf')}}

/* ---------- pantalla (panel en el visor de Planos) ---------- */
/** Alistar vive en dos sitios: el panel del visor y, en las plantas de estructuras, la pantalla Digitalizar (planos-dig.js, 06-12-2026: el
    dueño pidió corregir ahí mismo, sin salir). `palDg()` dice si manda Digitalizar; `palTv()` es el visor de mosaicos que toca. */
const palDg=()=>typeof PDG!=='undefined'&&PDG.on;
const palP=()=>palDg()?PLB.get(PDG.id):PLV&&PLB.get(PLV.id);
const palTv=()=>palDg()?PDG.tv:PLV&&PLV.tv;
function palRedraw(){if(palDg())pdgRender();else palRender()}
const palAlc=p=>p&&p.alc&&p.alc.rev===(p.rev||1)?p.alc:{rev:(p&&p.rev)||1,chk:{}};
const palCtn=p=>p&&p.ctn&&p.ctn.rev===(p.rev||1)?p.ctn:null;
/** huecos del contorno (escaleras interiores, ductos, tragaluces): se restan del área */
const palHoles=ct=>ct&&Array.isArray(ct.H)?ct.H.filter(h=>h&&Array.isArray(h.p)&&h.p.length>=6):[];
const palFix=p=>p&&p.fix&&p.fix.rev===(p.rev||1)?p.fix:{rev:(p&&p.rev)||1,L:[]};
function palToggle(on){PAL.on=on==null?!PAL.on:!!on;if(!PAL.on){palReset();return}palAttach()}
function palReset(){PAL.on=false;PAL.C=null;PAL.ctn=false;PAL.trace='';PAL.sel=null;PAL.prev=null;if(PLV){const el=PLV.box.querySelector('.plalp');if(el)el.remove();if(PLV.tv){PLV.tv.al=null;if(PLV.tv.onTap===palTap)PLV.tv.onTap=null;PLV.tv.tick()}const b=PLV.box.querySelector('[data-pv="alis"]');if(b)b.classList.remove('on')}}
/** verificación del plano en caché: solo se rehace si cambió algo que la afecta (geometría, datos del DXF, correcciones, contorno, malla,
    datos del plano). Antes se rehacía con cada toque y con cada cambio de cualquier plano. */
const PALCK=new Map();
/** lo que la verificación lee fuera del documento del plano: nivel resuelto (niveles del edificio), malla y si hay estructuras en DXF */
function palCtx(p){const M=plMalla();const estDxf=[...PLB.values()].some(x=>!x.arch&&x.disc==='EST'&&x.dxf);const lv=plLvOf(p);
  return{M,estDxf,key:[lv,lv?plLvName(lv):'',M?[M.id,M.rev,M.t||0,M.mt||0,!!M.vieja,M.base||''].join(':'):'',estDxf].join('|')}}
function palCheck(p,G){const X=palCtx(p);const M=X.M,estDxf=X.estDxf;const fx=palFix(p),ct=palCtn(p);
  const key=[plGeoKey(plSpecOf(p)),JSON.stringify(p.dxf||{}),p.disc,p.tipo,p.cod,p.rev||1,p.base||'',fx.L.map(f=>f.id).join(','),ct?JSON.stringify(ct):'',X.key].join('|');
  const c=PALCK.get(p.id);if(c&&c.key===key+'|'+plAlEd(p)&&c.G===G)return c.C;
  const ed=plAlEd(p);const C=dxfCheck({p,G,lay:p.dxf.lay||{},mpp:p.dxf.mpp,malla:M,estDxf,ctn:ct,fix:fx,ed});PALCK.set(p.id,{key:key+'|'+ed,G,C});return C}
/** al abrir o cambiar de lámina en el visor */
function palAttach(){if(!PAL.on||!PLV||!PLV.tv)return;const p=palP();const sp=p&&plSpecOf(p,PLV.rev);if(!p||!sp||!sp.dxf||!sp.cur){palReset();return}
  if(PAL.id!==p.id){PAL.sel=null;PAL.prev=null}PAL.id=p.id;PLV.tv.al=palDraw;const b=PLV.box.querySelector('[data-pv="alis"]');if(b)b.classList.add('on');palRender()}
/** toques en el plano: eligen un objeto (si Medir no está activo) */
function palHook(){if(PLV&&PLV.tv&&PAL.on&&!PLM.on&&!PLV.tv.onTap)PLV.tv.onTap=palTap}
async function palRender(){const p=palP();if(!PAL.on||!p)return;const sp=plSpecOf(p,PLV.rev);if(!PLM.on){PAL.trace='';PAL.ctn=false}let el=PLV.box.querySelector('.plalp');
  /* en la caja del visor (no dentro del lienzo: ahí los toques mueven el plano), a la altura del plano, como el panel ☰ Planos */
  if(!el){el=document.createElement('div');el.className='plalp';el.setAttribute('role','region');el.setAttribute('aria-label','Alistar plano');PLV.box.appendChild(el);el.onclick=palClick;el.onchange=palChange;el.addEventListener('keydown',e=>e.stopPropagation())}
  {const body=PLV.box.querySelector('.plvb');el.style.top=(body?body.offsetTop:56)+'px'}
  let G=GEO.get(plGeoKey(sp));if(!G||!G.g){shx(el,'<div class="plalh"><b>Alistar plano</b><button class="ib" data-pal="x" aria-label="Cerrar">✕</button></div><p class="mu">Cargando la geometría del DXF…</p>');try{await plGeoGet(sp)}catch(e){shx(el,`<div class="plalh"><b>Alistar plano</b><button class="ib" data-pal="x" aria-label="Cerrar">✕</button></div><p class="note">No se pudo leer la geometría: ${esc(e.message||e)}</p>`);return}if(!PAL.on||!palP()||palP().id!==p.id)return;G=GEO.get(plGeoKey(sp));if(!G||!G.g)return}   /* antes buscaba por sp.base y quedaba en «Cargando…» hasta el siguiente cambio de la base */
  PAL.G=G.g;if(PAL.LG!==G.g){PAL.LG=G.g;PAL.Ls=dxfLayers(dxfGeoF(G.g))}if(PAL.sel&&PAL.sel.k==='raw'&&!G.g.L.includes(PAL.sel.o))PAL.sel=null;
  const C0=palCheck(p,G.g);const C={...C0,it:C0.it.slice()};PAL.C=C;PAL.dif=null;if(p.disc==='ARQ'||palAmbOf(p))palAmbItem(p,C,plAlEd(p));const A=palAlc(p);const S=palState(C.it,A.chk);const ed=plAlEd(p);const ok=plUsable(p);const M=plMalla();const FX=palFix(p).L;
  const kb=palKB(p);const ico={ok:'✓',conf:'☑',warn:'⚠',err:'✕'};const nE=S.L.filter(x=>x.ef==='err').length,nW=S.L.filter(x=>x.ef==='warn').length;
  const actB={edit:'Corregir datos',lay:'◇ Capas…',ctn:palCtn(p)?'Ajustar contorno':'Trazar contorno',hueco:'+ Agregar hueco',ctnauto:'Usar el propuesto',ejAdd:'+ Agregar eje',colAdd:'+ Agregar columna',ambAdd:'+ Agregar ambiente'};
  const nx=palNextOf(p);const rest=ed&&!ok?palRest(p,S):[];
  shx(el,`<div class="plalh"><b>Alistar ${esc(p.cod)} · Rev. ${p.rev||1}</b>${nx?`<button class="ib" data-pal="next" title="Abrir el siguiente plano por alistar (${esc(nx.cod)})">Siguiente: ${esc(nx.cod)} ›</button>`:''}<button class="ib" data-pal="x" aria-label="Cerrar">✕</button></div>
    <div class="plals ${ok?'ok':nE?'err':'warn'}">${ok?`<b>✓ Listo</b> · ${esc(p.ok.byN||p.ok.by||'')} · ${esc(fmtD(ldt(p.ok.t)))}${palEsMalla(M,p)?' · fija la malla de ejes':''}`:nE?`<b>${nE} punto(s) por resolver</b>${nW?` y ${nW} por confirmar`:''}`:nW?`<b>${nW} punto(s) por confirmar</b>`:'<b>Todo revisado</b>: ya puedes marcarlo como listo'}</div>
    ${palSelHtml(p,ed)}${palCarryHtml(p,ed)}
    <div class="plalv" role="group" aria-label="Ver encima del plano">${PAL_SHOW.filter(([k])=>p.disc==='ARQ'?!['col','vig','tx'].includes(k):k!=='amb').map(([k,t])=>`<button type="button" class="plchip${PAL.show[k]?' on':''}" data-pal="show:${k}">${t}</button>`).join('')}</div>
    ${ed?'<p class="note palhint">Toca cualquier trazo o texto del plano: ves de qué capa es (se resalta toda la capa) y le cambias la función; un eje, una columna o un ambiente se corrigen igual.</p>':''}
    <ol class="plall">${S.L.map(x=>`<li class="palit ${x.ef}"><div class="paltop"><span class="palic" aria-hidden="true">${ico[x.ef]}</span><b>${esc(x.t)}</b>${x.pts.length?`<button type="button" class="ab palgo" data-pal="go:${x.id}" title="Ver en el plano">◎ Ver</button>`:''}</div><p>${esc(x.msg)}</p>
      ${x.amb&&x.amb.length?`<details class="palamb"${PAL.ambo?' open':''}><summary>Lista de ambientes (${x.amb.length})</summary><ul>${x.amb.map((r,i)=>`<li><span class="${r.n?'':'mu'}">${esc(r.n||'sin nombre')}</span><small class="mu">${pal2(r.a)} m²${r.add?' · agregado':''}</small><button type="button" class="ab" data-pal="amb:go:${i}" title="Ver en el plano" aria-label="Ver ${esc(r.n||'sin nombre')} en el plano">◎</button>${ed?`<button type="button" class="ab" data-pal="amb:ren:${i}" title="Renombrar" aria-label="Renombrar ${esc(r.n||'sin nombre')}">✎</button><button type="button" class="ab" data-pal="amb:del:${i}" title="Quitar" aria-label="Quitar ${esc(r.n||'sin nombre')}">✕</button>`:''}</li>`).join('')}</ul></details>`:''}
      ${x.html||''}${x.det.length?`<details><summary>Detalle</summary><ul>${x.det.map(d=>`<li>${esc(d)}</li>`).join('')}</ul></details>`:''}
      ${ed&&(x.act.length||x.btn.length||(x.st==='warn'&&!ok))?`<div class="palac">${x.btn.map(b=>`<button type="button" class="ib pri" data-pal="${esc(b.a)}">${esc(b.t)}</button>`).join('')}${x.act.map(a=>`<button type="button" class="ib" data-pal="${a}">${actB[a]}</button>`).join('')}${x.st==='warn'&&!ok?`<label class="chk"><input type="checkbox" data-palc="${x.id}"${A.chk[x.id]?' checked':''}> Revisado</label><input class="tin paln" data-paln="${x.id}" placeholder="Nota (opcional)" value="${esc((A.chk[x.id]&&A.chk[x.id].n)||'')}" aria-label="Nota de ${esc(x.t)}">`:''}</div>`:''}
      ${!ed&&A.chk[x.id]&&A.chk[x.id].n?`<p class="mu">Nota: ${esc(A.chk[x.id].n)}</p>`:''}</li>`).join('')}</ol>
    ${FX.length?`<details class="palfx"${PAL.fxo?' open':''}><summary><b>Correcciones (${FX.length})</b> <span class="mu">hechas en el sistema; el DXF no cambia</span></summary><ol>${FX.map(f=>`<li><span>${esc(palFixTxt(f,p.dxf.mpp))}</span><small class="mu">${esc(f.byN||f.by||'')} · ${esc(fmtD(ldt(f.t)))}${f.de?` · ${f.de.rev===(p.rev||1)?'del DXF anterior':'de la Rev. '+f.de.rev}`:''}${f.nota?' · '+esc(f.nota):''}</small>${ed?`<button type="button" class="ab" data-pal="fxdel:${esc(f.id)}" title="Deshacer esta corrección">↶</button>`:''}</li>`).join('')}</ol></details>`:''}
    ${rest.length?`<div class="palrest"><button type="button" class="ib" data-pal="chkall">Revisé lo demás (${rest.length})</button><span class="mu">${esc(rest.map(x=>x.t).join(' · '))}. Los datos del plano y el contorno se confirman uno por uno.</span></div>`:''}
    ${ed?`<div class="lqbtns">${ok?`<button type="button" class="ib" data-pal="undo">Volver a revisar</button>${me.role==='admin'&&M&&!palEsMalla(M,p)?`<button type="button" class="ib" data-pal="malla">${M.id===p.id?`Actualizar la malla con la Rev. ${p.rev||1}`:'Usar como malla de ejes'}</button>`:''}`:`<button type="button" class="ib pri" data-pal="ok"${S.ready?'':' disabled'}>Marcar como listo</button>`}</div>`:`<p class="note">${ok?'':'Lo alistan el administrador y Oficina Técnica.'}</p>`}
    <p class="note">Hasta que esté listo, este plano no se puede vincular a Sectorización, Plan diario ni Metrados.</p>
    ${kb>PAL_KB?`<p class="note palkb">La ficha de este plano ya ocupa ${kb} KB de 1024 (las correcciones de esta revisión; las de revisiones cargadas antes del 17-11-2026 también quedaron aquí). Si llega al límite no se podrá guardar más: avísale al administrador.</p>`:''}`);
  const fxd=el.querySelector('.palfx');if(fxd)fxd.addEventListener('toggle',()=>{PAL.fxo=fxd.open});
  const amd=el.querySelector('.palamb');if(amd)amd.addEventListener('toggle',()=>{PAL.ambo=amd.open});
  const bt=PLV.box.querySelector('[data-pv="alis"]');if(bt){bt.textContent=ok?'✓ Listo':'⚠ Alistar';bt.classList.toggle('ok',ok)}
  PAL.sig=palSyncSig();palHook();PLV.tv.tick()}
/** texto de una corrección para el registro */
function palFixTxt(f,mpp){const m=v=>pal2(v);switch(f.k){
  case'ejRen':return`Eje ${f.n} renombrado a ${f.a}`;case'ejDel':return`Eje ${f.n} quitado`;
  case'ejSet':return f.how?`Eje ${f.n} ${f.how}`:`Eje ${f.n} movido`;case'ejAdd':return f.lin?`Línea sin nombre nombrada como eje ${f.n}`:`Eje ${f.n} agregado`;
  case'linIgn':return'Línea de la capa de ejes descartada (no es eje)';case'colDel':return`Columna quitada${f.sz?` (${f.sz} m)`:''}`;case'colDelSz':return`Columnas de ${m(f.w)}×${m(f.h)} m quitadas (no son columnas)`;
  case'colAdd':return`Columna agregada${f.sz?` (${f.sz} m)`:''}`;case'txDel':return`Rótulo «${f.t||''}» quitado`;case'ambRen':return`Ambiente renombrado a «${f.a}»`;case'ambDel':return`Ambiente «${f.n||''}» quitado`;case'ambAdd':return`Ambiente «${f.a||''}» agregado`;
  case'vgExt':return'Largo de una viga ajustado a mano';case'vgSi':return'Tramo aceptado como viga';case'lsTp':return'Zona marcada como '+((typeof DXF_LS_TP!=='undefined'&&DXF_LS_TP[f.tp])||f.tp);case'lsAdd':return'Zona trazada a mano ('+((typeof DXF_LS_TP!=='undefined'&&DXF_LS_TP[f.tp])||'losa')+')';case'lsBox':return'Borde de una zona de losa ajustado a mano';case'lsArm':return'Tipo de losa de un paño: '+((typeof DXF_LS_ARM!=='undefined'&&DXF_LS_ARM[f.a])||f.a);case'lsH':return`Espesor de losa ${m(f.h)} m escrito a mano`;case'lsNfp':return'Nivel de un paño escrito a mano (NFP '+f.n+')';case'vgVol':return f.v?'Viga marcada como voladizo':'Viga marcada como «no es voladizo»';case'vgNo':return'Tramo descartado (no es viga)';case'vgSec':return`Sección de viga ${m(f.b)}×${m(f.h)} m escrita a mano`;case'vgAdd':return`Viga trazada por 4 puntos (${m(f.w)} m de ancho)`}return typeof dxfReglaTxt==='function'?dxfReglaTxt(f):f.k}
async function palSet(p,o,msg){const w=PAL.warn||'';PAL.warn='';if(typeof pdgUndoPush==='function')pdgUndoPush(p,o);try{await plCol(p).doc(p.id).update(plMallaKeep(p,o));if(msg||w)toast([msg,w].filter(Boolean).join(' · '))}catch(e){toast('No se pudo guardar: '+(e.code||e.message||e))}}
/** agrega una corrección (con quién y cuándo); si el plano estaba listo vuelve a «Por alistar» */
async function palFixAdd(p,f,msg){const F=palFix(p);const L=[...F.L,{...f,id:uid('fx'),by:me.email,byN:me.name||me.email,t:NOW()}];const o=palOkAfter(p,{fix:{rev:p.rev||1,L}});
  PAL.sel=null;PAL.prev=null;await palSet(p,o,msg)}
async function palFixDel(p,id){const F=palFix(p);const f=F.L.find(x=>x.id===id);if(!f)return;const o=palOkAfter(p,{fix:{rev:p.rev||1,L:F.L.filter(x=>x.id!==id)}});await palSet(p,o,'Corrección deshecha: '+palFixTxt(f,p.dxf.mpp))}
async function palClick(e){const b=e.target.closest('[data-pal]');if(!b)return;const k=b.dataset.pal;const p=palP();if(!p)return;
  if(k==='x'){palToggle(false);return}
  if(k==='carry'||k.startsWith('amd:')){await palRevClick(p,k,b);return}
  if(k.startsWith('show:')){const s=k.slice(5);PAL.show[s]=!PAL.show[s];b.classList.toggle('on',PAL.show[s]);PLV.tv.tick();return}   /* solo redibuja el plano */
  if(k==='next'){palNext();return}
  if(k==='chkall'){if(!plAlEd(p))return;const A=palAlc(p);const chk={...A.chk};const L=palRest(p);if(!L.length)return;for(const x of L)chk[x.id]={n:'',t:NOW(),by:me.email,lote:1};
    await palSet(p,{alc:{rev:p.rev||1,chk}},`${L.length} punto(s) marcados como revisados.`);return}
  if(k.startsWith('go:')){const it=PAL.C&&PAL.C.it.find(x=>x.id===k.slice(3));if(it&&it.pts.length){PAL.goi=((PAL.goi||0)+1)%it.pts.length;const q=it.pts[PAL.goi];palGo(q.x,q.y)}return}
  if(k==='selx'){PAL.sel=null;PAL.prev=null;palRedraw();return}
  if(k.startsWith('sugo:')){const it=PAL.C&&PAL.C.it.find(x=>x.id==='sug');const s=it&&it.sug[+k.slice(5)];if(s&&s.pts.length){PAL.sgi=((PAL.sgi||0)+1)%s.pts.length;const q=s.pts[PAL.sgi];palGo(q.x,q.y)}return}
  /* lista de ambientes: ◎ los elige en el plano (como tocarlos); ✎ y ✕ son las mismas correcciones que desde el plano */
  const ambR=k.startsWith('amb:')&&(()=>{const it=PAL.C&&PAL.C.it.find(x=>x.id==='amb');return it&&it.amb&&it.amb[+k.split(':')[2]]})();
  if(k.startsWith('amb:')&&!ambR)return;
  if(k.startsWith('amb:go:')){const q=dxfAmbAt(PAL.C.R.amb,ambR.x,ambR.y);PAL.sel=q?{k:'amb',p:q.p,n:q.n,x:ambR.x,y:ambR.y}:null;PAL.prev=null;palGo(ambR.x,ambR.y);palRedraw();return}
  if(!plAlEd(p))return;
  /* con el plano ya listo todo se puede seguir corrigiendo: se avisa una vez y vuelve a «Por alistar» */
  if(plUsable(p)&&!['undo','malla','edit'].includes(k)&&!(palDg()&&k!=='lay')&&!await palOkEdit(p))return;   /* en Digitalizar corregir no lo desalista (palOkAfter); cambiar capas sí */
  if(k==='edit')plEdit(p,b);else if(k==='lay')plDxfLay(p);
  else if(k==='ctn'||k==='hueco'||k==='colAdd'||k==='ambAdd'||k==='ejAdd')palTraceStart(k);
  else if(k.startsWith('hdel:')){const ct=palCtn(p);if(!ct)return;const H=palHoles(ct).filter((h,i)=>i!==+k.slice(5));await palCtnPut(p,ct.P,H,'Hueco quitado.')}
  else if(k==='ctnauto'){const C=PAL.C;if(C&&C.cand)await palCtnPut(p,C.cand)}
  else if(k==='ok')await palOk(p);
  else if(k.startsWith('end:'))palEnd(p,k.slice(4),'end');
  else if(k.startsWith('fxdel:'))await palFixDel(p,k.slice(6));
  else if(k.startsWith('sug:')){const it=PAL.C&&PAL.C.it.find(x=>x.id==='sug');const s=it&&it.sug[+k.slice(4)];if(!s)return;const{t,pts,n,...f}=s;await palFixAdd(p,f,'Aplicado: '+dxfReglaTxt(f))}
  else if(k.startsWith('sel:'))await palSelAct(p,k.slice(4));
  else if(k.startsWith('amb:ren:')){const n=await uiAsk({title:'Renombrar el ambiente',input:{label:'Nombre',required:true,value:ambR.n},ok:'Guardar'});if(n&&String(n).trim()!==ambR.n)await palFixAdd(p,{k:'ambRen',x:ambR.x,y:ambR.y,a:String(n).trim().slice(0,60)},'Ambiente renombrado')}
  else if(k.startsWith('amb:del:')){if(!await uiAsk({title:`¿Quitar el ambiente «${ambR.n||'sin nombre'}»?`,text:'Deja de contarse como ambiente de esta planta. Se puede deshacer en «Correcciones».',ok:'Quitar',tone:'warn'}))return;await palFixAdd(p,{k:'ambDel',x:ambR.x,y:ambR.y,n:ambR.n},'Ambiente quitado')}
  else if(k==='undo'){if(!await uiAsk({title:'¿Volver a revisar este plano?',tone:'warn',text:'Lo que ya lo usa sigue igual, pero no se podrá vincular de nuevo hasta alistarlo.'+(palEsMalla(plMalla(),p)?' Este plano fija la malla de ejes: la malla se mantiene igual.':''),ok:'Volver a revisar'}))return;await palSet(p,{ok:firebase.firestore.FieldValue.delete()},'El plano volvió a «Por alistar».')}
  else if(k==='malla')await palMallaSet(p)}
/** los ⚠ que se confirman juntos con «Revisé lo demás»: todos menos los datos del plano y el contorno (decisión del dueño, 17-11-2026) */
function palRest(p,S){S=S||(PAL.C?palState(PAL.C.it,palAlc(p).chk):null);if(!S)return[];return S.L.filter(x=>x.ef==='warn'&&!PAL_UNO.includes(x.id))}
/** se confirman uno por uno: datos y contorno (dueño); malla (fija la del proyecto o tiene ejes corridos) y escala (pocas cotas) por prudencia */
const PAL_UNO=['datos','ctn','malla','escala'];
/** el siguiente plano por alistar (por nivel y código), sin contar el abierto */
function palNextOf(p){const L=[...PLB.values()].filter(x=>plAlPend(x)&&plAlEd(x));if(!L.length)return null;const lv=plLvList().map(o=>o.id||o);
  const ix=x=>{const i=lv.indexOf(plLvOf(x));return i<0?999:i};L.sort((a,b)=>ix(a)-ix(b)||String(a.disc).localeCompare(String(b.disc))||String(a.cod).localeCompare(String(b.cod),'es',{numeric:true}));
  const i=L.findIndex(x=>x.id===p.id);const o=i<0?L:L.slice(i+1).concat(L.slice(0,i));return o.find(x=>x.id!==p.id)||null}
function palNext(){const p=palP();const n=p&&palNextOf(p);if(!n||!PLV)return;if(!PLV.list.includes(n.id))PLV.list=[...PLV.list,n.id];PLV.id=n.id;PLV.rev=n.rev||1;PLV.back=[];PLV.view=null;plvDraw()}
/** editar el contorno de un plano ya listo lo devuelve a «Por alistar»: se avisa antes */
async function palOkEdit(p){if(!plUsable(p))return true;return uiAsk({title:'¿Corregir un plano ya listo?',tone:'warn',text:'Al corregir algo vuelve a «Por alistar» y hay que marcarlo listo de nuevo. Lo que ya lo usa sigue igual hasta entonces.',ok:'Corregir'})}
async function palChange(e){const t=e.target;const p=palP();if(!p||!plAlEd(p))return;if(t.dataset.pals!=null){if(t.value!=='')await palRevSame(p,+t.dataset.pals,+t.value);return}const A=palAlc(p);const chk={...A.chk};
  if(t.dataset.palc){const id=t.dataset.palc;if(t.checked)chk[id]={n:(chk[id]&&chk[id].n)||'',t:NOW(),by:me.email};else delete chk[id]}
  else if(t.dataset.paln){const id=t.dataset.paln;if(!chk[id]){toast('Marca «Revisado» para guardar la nota.');return}chk[id]={...chk[id],n:t.value.trim().slice(0,300)}}else return;
  await palSet(p,{alc:{rev:p.rev||1,chk}})}
/** acerca el plano a un punto (px del nivel de detalle) */
function palGo(x,y){const v=palTv();if(!v)return;v.setView({nx:x/v.W,ny:y/v.H,k:6})}

/* ---------- elegir un objeto en el plano ---------- */
/** el objeto más cercano al toque: eje, línea sin nombre, columna, rótulo o ambiente */
function palPick(C,w,tol){const R=C.R;const dl=(p)=>{const dx=p[2]-p[0],dy=p[3]-p[1],l2=dx*dx+dy*dy||1;const t=Math.max(0,Math.min(1,((w.x-p[0])*dx+(w.y-p[1])*dy)/l2));return Math.hypot(p[0]+t*dx-w.x,p[1]+t*dy-w.y)};
  let best=null,bd=tol;const try_=(o,d)=>{if(d<bd){bd=d;best=o}};
  (R.S||[]).forEach(l=>try_({k:'lin',p:l.p,dup:l.dup||''},dl(l.p)*0.8));
  R.ej.forEach(e=>try_({k:'ej',n:e.n,p:e.p},dl(e.p)));
  /* cualquier otro trazo o texto, con su capa (como en AutoCAD): gana si está más cerca que el eje (la cara de una viga sobre el eje) */
  const lay=(palP()||{dxf:{}}).dxf.lay||{};const r=PAL.G&&dxfRawPick(PAL.G,w,tol);const raw=r&&{...r,k:'raw',rk:r.k};
  if(best)return raw&&r.l!==lay.ej&&r.d<bd*0.6?raw:best;
  for(const t of R.tx)if(Math.hypot(t.x-w.x,t.y-w.y)<tol)return{k:'tx',t:t.t,x:t.x,y:t.y};
  for(const q of R.col)if(palPip(q.p,w.x,w.y))return{k:'col',p:q.p,x:w.x,y:w.y,add:!!q.add};
  if(raw)return raw;
  /* ambientes uno dentro de otro (un SH en una sala): gana el más chico */
  const am=(R.amb||[]).filter(a=>palPip(a.p,w.x,w.y)).sort((a,b)=>palArea(a.p)-palArea(b.p))[0];if(am)return{k:'amb',p:am.p,n:am.n,x:w.x,y:w.y};
  return null}
function palTap(cx,cy){const p=palP();if(!PAL.on||!p||!PAL.C||PLM.on)return;const v=PLV.tv;const w=v.toWorld(cx,cy);const a=v.toScreen(0,0),b=v.toScreen(1,0);const k=Math.hypot(b.x-a.x,b.y-a.y)||1;
  PAL.sel=palPick(PAL.C,w,14/k);PAL.prev=null;palRender()}
/** acciones del objeto elegido */
function palSelHtml(p,ed){const s=PAL.sel;if(!s)return'';const mpp=p.dxf.mpp;let t='',B=[];
  const inc=s.k==='ej'&&(()=>{const dx=Math.abs(s.p[2]-s.p[0]),dy=Math.abs(s.p[3]-s.p[1]);return Math.atan2(Math.min(dx,dy),Math.max(dx,dy))*180/Math.PI})();
  if(s.k==='ej'){t=`Eje ${s.n}${inc>0.05?` · girado ${inc.toFixed(2)}°`:''}`;B=[inc>0.05?['end','Enderezar']:null,['mov','Mover'],['ren','Renombrar'],['del','Quitar']].filter(Boolean)}
  else if(s.k==='lin'){t=s.dup?`Línea con el nombre repetido «${s.dup}»`:'Línea de la capa de ejes sin nombre';B=[['name','Nombrar como eje'],['ign','No es un eje']]}
  else if(s.k==='col'){const z=dxfSz(s.p,mpp);t=`Columna ${pal2(z[0])}×${pal2(z[1])} m`;B=[['cdel','No es columna'],['csz',`Ninguna de ${pal2(z[0])}×${pal2(z[1])}`]]}
  else if(s.k==='tx'){t=`Rótulo «${s.t}»`;B=[['tdel','Quitar']]}
  else if(s.k==='amb'){t=`Ambiente «${s.n||'sin nombre'}» · ${pal2(palArea(s.p)*mpp*mpp)} m²`;B=[['aren','Renombrar'],['adel','Quitar']]}
  const lay=p.dxf.lay||{};let sub='';
  if(s.k==='raw'){const L=(PAL.Ls||[]).find(x=>x.n===s.l)||{l:0,p:0,c:0,t:0,cl:0,s:0};const fn=dxfLayFn(lay,s.l);const arq=p.disc==='ARQ';
    const what={l:'Línea',p:s.cl?'Polilínea cerrada':'Polilínea',c:'Círculo',t:`Texto «${(s.t||'').slice(0,40)}»`,d:`Cota ${s.t||''}`}[s.rk]||'Trazo';
    t=`Capa «${s.l}»`;sub=`${what} · la capa tiene ${L.l+L.p+L.c+L.t} trazos (resaltados) · ${fn.length?'se usa como '+fn.map(k=>DXF_FN[k]).join(' y '):'no se usa para nada'}`;
    B=[!arq&&(L.l+L.p)?(fn.includes('vig')?['lv0','No es caras']:['lv1','Usar como caras']):null,!arq&&L.cl&&lay.col!==s.l?['lcol','Es la capa de columnas']:null,
      L.l&&lay.ej!==s.l?['lej','Es la capa de ejes']:null,!arq&&L.s&&lay.tx!==s.l?['ltx','Es la capa de rótulos']:null,
      arq&&(L.l+L.p)&&lay.mur!==s.l?['lmur','Es la capa de muros']:null,arq&&L.cl&&lay.amb!==s.l?['lamb','Es la capa de ambientes']:null,fn.length?['l0','No usar esta capa']:null].filter(Boolean)}
  else if(s.k==='ej')sub=`Capa «${lay.ej||'—'}»`;else if(s.k==='lin')sub=`Capa «${lay.ej||'—'}»`;else if(s.k==='col')sub=s.add?'Agregada en el sistema':`Capa «${lay.col||'—'}»`;else if(s.k==='tx')sub=`Capa «${lay.tx||'—'}»`;else if(s.k==='amb')sub=`Capa «${lay.amb||'—'}»`;
  return`<div class="palsel"><div class="paltop"><b>${esc(t)}</b><button type="button" class="ab" data-pal="selx" aria-label="Quitar la selección">✕</button></div>${sub?`<p class="mu">${esc(sub)}</p>`:''}${ed?`<div class="palac">${B.map(([a,l])=>`<button type="button" class="ib" data-pal="sel:${a}">${esc(l)}</button>`).join('')}</div>`:''}</div>`}
async function palSelAct(p,a){const s=PAL.sel;if(!s)return;const mpp=p.dxf.mpp;const names=new Set(PAL.C.R.ej.map(e=>e.n));
  const askName=async(t,v)=>{const n=await uiAsk({title:t,input:{label:'Nombre del eje',required:true,value:v||''},ok:'Guardar'});if(!n)return'';const u=String(n).trim().toUpperCase().slice(0,4);if(names.has(u)&&u!==v){toast(`Ya hay un eje ${u}.`);return''}return u};
  if(a==='end')return palEnd(p,s.n,'end');if(a==='mov')return palEnd(p,s.n,'mov');
  if(a==='ren'){const u=await askName(`Renombrar el eje ${s.n}`,s.n);if(u&&u!==s.n)await palFixAdd(p,{k:'ejRen',n:s.n,a:u},`Eje ${s.n} → ${u}`);return}
  if(a==='del'){if(!await uiAsk({title:`¿Quitar el eje ${s.n}?`,text:'Deja de usarse como eje en Sectorización, Metrados y la malla. Se puede deshacer en «Correcciones».',ok:'Quitar',tone:'warn'}))return;await palFixAdd(p,{k:'ejDel',n:s.n},`Eje ${s.n} quitado`);return}
  if(a==='name'){const u=await askName('Nombrar la línea como eje','');if(u)await palFixAdd(p,{k:'ejAdd',n:u,p:s.p.map(v=>Math.round(v*100)/100),lin:1},`Eje ${u} agregado`);return}
  if(a==='ign'){await palFixAdd(p,{k:'linIgn',p:s.p.map(v=>Math.round(v*100)/100)},'Línea descartada');return}
  if(a==='cdel'){const z=dxfSz(s.p,mpp);await palFixAdd(p,{k:'colDel',x:Math.round(s.x*100)/100,y:Math.round(s.y*100)/100,sz:`${pal2(z[0])}×${pal2(z[1])}`},'Columna quitada');return}
  if(a==='csz'){const z=dxfSz(s.p,mpp);await palFixAdd(p,{k:'colDelSz',w:z[0],h:z[1]},`Columnas de ${pal2(z[0])}×${pal2(z[1])} quitadas`);return}
  if(a==='tdel'){await palFixAdd(p,{k:'txDel',x:s.x,y:s.y,t:s.t},'Rótulo quitado');return}
  if(a==='aren'){const n=await uiAsk({title:'Renombrar el ambiente',input:{label:'Nombre',required:true,value:s.n||''},ok:'Guardar'});if(n)await palFixAdd(p,{k:'ambRen',x:s.x,y:s.y,a:String(n).trim().slice(0,60)},'Ambiente renombrado');return}
  if(a==='adel'){await palFixAdd(p,{k:'ambDel',x:s.x,y:s.y,n:s.n||''},'Ambiente quitado');return}
  /* función de la capa del trazo tocado: se guarda en las capas del plano (como «◇ Capas») */
  if(s.k==='raw'&&a[0]==='l'){const lay={...(p.dxf.lay||{})};const n=s.l;const one={lcol:'col',lej:'ej',ltx:'tx',lmur:'mur',lamb:'amb'}[a];let msg;
    if(a==='lv1'){lay.vig=[...new Set([...(lay.vig||[]),n])];msg=`«${n}» se usa como caras de vigas.`}
    else if(a==='lv0'){lay.vig=(lay.vig||[]).filter(x=>x!==n);msg=`«${n}» ya no se usa como caras de vigas.`}
    else if(one){const ant=lay[one];lay[one]=n;msg=`«${n}» es ahora la capa de ${DXF_FN[one]}${ant&&ant!==n?` (antes «${ant}»)`:''}.`}
    else if(a==='l0'){for(const k of['ej','col','mur','amb','tx'])if(lay[k]===n)lay[k]='';lay.vig=(lay.vig||[]).filter(x=>x!==n);msg=`«${n}» ya no se usa.`}else return;
    await plDxfLaySet(p,{'dxf.lay':lay},msg)}}

/* ---------- enderezar y mover ejes ---------- */
/** opciones para dejar el eje n recto (o moverlo): arriba/abajo (o izquierda/derecha), al medio, o a una distancia del eje vecino */
function palEndOpts(R,n,mpp){const E=R.ej;const e=E.find(x=>x.n===n);if(!e)return null;const v=palIsV(e.p);const ix=v?0:1;const p=e.p;
  const [a,b]=v?(p[1]<=p[3]?[[p[0],p[1]],[p[2],p[3]]]:[[p[2],p[3]],[p[0],p[1]]]):(p[0]<=p[2]?[[p[0],p[1]],[p[2],p[3]]]:[[p[2],p[3]],[p[0],p[1]]]);
  const c=e=>palIsV(e.p)===v?(v?(e.p[0]+e.p[2])/2:(e.p[1]+e.p[3])/2):null;const me=(a[ix]+b[ix])/2;
  const N=E.filter(x=>x!==e&&palIsV(x.p)===v).sort((x,y)=>Math.abs(c(x)-me)-Math.abs(c(y)-me))[0]||null;
  const lo=v?Math.min(p[1],p[3]):Math.min(p[0],p[2]),hi=v?Math.max(p[1],p[3]):Math.max(p[0],p[2]);
  const line=q=>v?[q,lo,q,hi]:[lo,q,hi,q];const d=q=>N?Math.abs(q-c(N))*mpp:null;
  const O=[{k:'a',t:v?'Como está arriba':'Como está a la izquierda',c:a[ix]},{k:'b',t:v?'Como está abajo':'Como está a la derecha',c:b[ix]},{k:'m',t:'Al medio',c:me}].map(o=>({...o,p:line(o.c),d:d(o.c)}));
  return{e,v,N,O,line,cN:N?c(N):null,me}}
function palEnd(p,n,mode){const C=PAL.C;if(!C)return;const mpp=p.dxf.mpp;const X=palEndOpts(C.R,n,mpp);if(!X)return;const end=mode==='end';
  const opt=end?X.O:[];let sel=end?'a':'d';const dist=X.N?pal3(Math.abs(X.me-X.cN)*mpp):'';
  const pOf=()=>{if(sel==='d'){const v=+String((document.getElementById('paldd')||{}).value||'').replace(',','.');if(!(v>0)||!X.N)return null;const sg=Math.sign(X.me-X.cN)||1;return X.line(X.cN+sg*v/mpp)}const o=opt.find(x=>x.k===sel);return o?o.p:null};
  const draw=()=>{PAL.prev=pOf();const tv=palTv();if(tv)tv.tick()};
  lqModal(`<div class="lqtop"><b>${end?'Enderezar':'Mover'} el eje ${esc(n)}</b><button class="kx" data-lqx aria-label="Cerrar">&times;</button></div>
    <p class="mu">${end?`El eje está girado. Elige dónde queda recto${X.N?` (distancias al eje ${esc(X.N.n)})`:''}; se ve en naranja sobre el plano.`:`Escribe a qué distancia del eje ${X.N?esc(X.N.n):'vecino'} debe quedar.`}</p>
    <div class="palopt">${opt.map(o=>`<label class="chk"><input type="radio" name="palend" value="${o.k}"${o.k===sel?' checked':''}> ${esc(o.t)}${o.d!=null?` · a ${pal3(o.d)} m del eje ${esc(X.N.n)}`:''}</label>`).join('')}
      ${X.N?`<label class="chk"><input type="radio" name="palend" value="d"${sel==='d'?' checked':''}> A una distancia del eje ${esc(X.N.n)}: <input class="tin" id="paldd" inputmode="decimal" value="${dist}" style="width:90px" aria-label="Distancia en metros"> m</label>`:''}</div>
    <label class="kmfl">Nota (opcional)<input class="tin" id="paldn" placeholder="Ej.: según cota 1–2 = 3.27 del plano"></label>
    <div class="lqbtns"><button type="button" class="ib" data-lqx>Cancelar</button><button type="button" class="ib pri" data-palend="ok">${end?'Enderezar':'Mover'}</button></div>`,
    async e=>{const b=e.target.closest('[data-palend]');if(!b)return;const q=pOf();if(!q){toast('Escribe una distancia válida.');return}const o=opt.find(x=>x.k===sel);
      const how=sel==='d'?`${end?'enderezado':'movido'} a ${pal3(+String(document.getElementById('paldd').value).replace(',','.'))} m del eje ${X.N.n}`:`enderezado ${o.t.toLowerCase()}${o.d!=null?` (a ${pal3(o.d)} m del eje ${X.N.n})`:''}`;
      const nota=(document.getElementById('paldn').value||'').trim().slice(0,200);lqClose();PAL.prev=null;await palFixAdd(p,{k:'ejSet',n,p:q.map(v=>Math.round(v*100)/100),how,...(nota?{nota}:{})},`Eje ${n} ${how}`)},
    e=>{const t=e.target;if(t.name==='palend'){sel=t.value;draw()}else if(t.id==='paldd'){sel='d';const r=document.querySelector('input[name="palend"][value="d"]');if(r)r.checked=true;draw()}});
  const dd=document.getElementById('paldd');if(dd)dd.addEventListener('input',()=>{sel='d';const r=document.querySelector('input[name="palend"][value="d"]');if(r)r.checked=true;draw()});
  const lq=document.getElementById('lqm');if(lq){const obs=new MutationObserver(()=>{if(!document.getElementById('lqm')){PAL.prev=null;const tv=palTv();if(tv)tv.tick();obs.disconnect()}});obs.observe(document.body,{childList:true})}
  draw()}

/* ---------- trazar con Medir: contorno, columna, ambiente o eje ---------- */
const PAL_TR={ctn:['area','Usar como contorno'],hueco:['area','Usar como hueco'],colAdd:['area','Usar como columna'],ambAdd:['area','Usar como ambiente'],ejAdd:['dist','Usar como eje'],vgAdd:['area','Usar como viga'],lsAdd:['area','Usar como zona']};
function palTraceStart(k){const p=palP();PAL.trace=k;PAL.ctn=k==='ctn';PAL.sel=null;const tv=palTv();if(tv.onTap===palTap)tv.onTap=null;if(!PLM.on)plmToggle();const[tool]=PAL_TR[k];PLM.tool=tool;
  const ct=k==='ctn'&&palCtn(p);PLM.L[tool]=ct?csUnflatPal(ct.P):[];tv.tick();plmBar();
  if(k==='vgAdd'){toast('Toca las cuatro esquinas de la viga (las dos caras, de inicio a fin; se pega al dibujo) y luego «Usar como viga».');return}
  if(k==='hueco'){toast('Toca cada esquina del hueco (escalera interior, ducto, tragaluz) y luego «Usar como hueco».');return}
  toast(k==='ctn'?(ct?'Arrastra las esquinas para ajustar el contorno y toca «Usar como contorno».':'Toca cada esquina del contorno (se pega al dibujo) y luego «Usar como contorno».'):k==='ejAdd'?'Toca los dos extremos del eje (se pega al dibujo) y luego «Usar como eje».':'Toca cada esquina (se pega al dibujo) y luego «'+PAL_TR[k][1]+'».')}
const csUnflatPal=P=>{const o=[];for(let i=0;i+1<P.length;i+=2)o.push({x:P[i],y:P[i+1]});return o};
/** barra de Medir: el botón para usar lo trazado */
const palCtnBar=()=>{if(!(PAL.on||palDg())||!PAL.trace)return'';const[tool,t]=PAL_TR[PAL.trace];if(PLM.tool!==tool)return'';const need=tool==='dist'?2:3;return`<button type="button" class="ib pri" data-pm="ctnok"${plmList().length>=need?'':' disabled'}>${t}</button>`};
async function palCtnSave(){const p=palP();if(!p||!plAlEd(p)||!PAL.trace)return;const k=PAL.trace;const[tool]=PAL_TR[k];const L=PLM.L[tool];const P=L.flatMap(q=>[Math.round(q.x*100)/100,Math.round(q.y*100)/100]);
  if(tool==='area'&&L.length<3){toast('Necesita al menos 3 esquinas.');return}if(tool==='dist'&&L.length<2){toast('Toca los dos extremos del eje.');return}
  PAL.trace='';PAL.ctn=false;plmToggle();const mpp=p.dxf.mpp;
  if(k==='ctn'){const ct=palCtn(p);await palCtnPut(p,P,palHoles(ct))}
  else if(k==='hueco'){const ct=palCtn(p);if(!ct){toast('Primero traza el contorno.');return}await palCtnPut(p,ct.P,[...palHoles(ct),{p:P}],'Hueco agregado: su área se resta del contorno.')}
  else if(k==='vgAdd'){if(typeof pdgVgAdd==='function')await pdgVgAdd(p,P)}
  else if(k==='lsAdd'){if(typeof pdgLsAdd==='function')await pdgLsAdd(p,P)}
  else if(k==='colAdd'){const z=dxfSz(P,mpp);await palFixAdd(p,{k:'colAdd',p:P,sz:`${pal2(z[0])}×${pal2(z[1])}`},'Columna agregada')}
  else if(k==='ambAdd'){const n=await uiAsk({title:'Nombre del ambiente',input:{label:'Nombre',required:false,value:''},ok:'Guardar'});if(n==null)return;await palFixAdd(p,{k:'ambAdd',p:P,a:String(n||'').trim().slice(0,60)},'Ambiente agregado')}
  else if(k==='ejAdd'){const names=new Set(PAL.C.R.ej.map(e=>e.n));const n=await uiAsk({title:'Nombre del eje nuevo',input:{label:'Nombre',required:true,value:''},ok:'Guardar'});const u=String(n||'').trim().toUpperCase().slice(0,4);if(!u)return;if(names.has(u)){toast(`Ya hay un eje ${u}.`);return}
    /* recto: horizontal o vertical según su dirección */const v=Math.abs(P[2]-P[0])<Math.abs(P[3]-P[1]);const q=v?[(P[0]+P[2])/2,P[1],(P[0]+P[2])/2,P[3]]:[P[0],(P[1]+P[3])/2,P[2],(P[1]+P[3])/2];
    await palFixAdd(p,{k:'ejAdd',n:u,p:q},`Eje ${u} agregado`)}}
/** guarda el contorno (px del nivel de detalle) */
async function palCtnPut(p,P,H,msg){const mpp=p.dxf.mpp;const r=v=>Math.round(v*10)/10;const Q=P.map(r);const HH=(H||[]).map(h=>({p:h.p.map(r)}));const a=palArea(Q)-HH.reduce((t,h)=>t+palArea(h.p),0);
  const o=palOkAfter(p,{ctn:{rev:p.rev||1,P:Q,H:HH,a:Math.round(a*mpp*mpp*100)/100,t:NOW(),by:me.email}});await palSet(p,o,msg||'Contorno guardado.')}
/** lo que se guarda al marcar listo el plano p con la verificación C (null si falta algo): {ok, malla?, amb?} y `fija` (este plano fija la malla) */
function palOkDoc(p,C){const A=palAlc(p);const S=palState(C.it,A.chk);if(!S.ready)return null;const M=plMalla();const fija=!M;const rev=p.rev||1;
  const sum={ej:C.R.cnt.ej,col:C.R.cnt.col,ln:C.R.cnt.ln,tx:C.R.cnt.tx,fix:palFix(p).L.length};const ok={rev,t:NOW(),by:me.email,byN:me.name||me.email,chk:A.chk,sum,malla:fija||palEsMalla(M,p),...(C.fit&&C.M?{fit:{a:C.fit.a,b:C.fit.b,e:C.fit.e,f:C.fit.f,de:C.M.id,dr:C.M.rev,dt:C.M.t||0}}:{})};
  const o={ok};if(fija)o.malla=palMallaDoc(p,C);
  /* ambientes con id estable (planos-rev.js): los que siguen conservan su id */
  {const am=palAmbSave(p,C.R,p.dxf.mpp);if(am)o.amb=am}
  return{o,fija}}
/** la verificación de p como la arma el panel (con el punto de ambientes) */
function palCheckFull(p,G){const C0=palCheck(p,G);const C={...C0,it:C0.it.slice()};if(p.disc==='ARQ'||palAmbOf(p))palAmbItem(p,C,plAlEd(p));return C}
async function palOk(p){if(!PAL.C||!PAL.G)return;
  /* se verifica de nuevo justo antes de guardar: el panel pudo quedar con una verificación vieja */
  const C=palCheckFull(p,PAL.G);PAL.C=C;const d=palOkDoc(p,C);if(!d){toast('Faltan puntos por resolver o confirmar.');return}
  await palSet(p,d.o,d.fija?`${p.cod} listo: sus ${C.mine.length} ejes son la malla del proyecto.`:`${p.cod} listo: ya se puede vincular.`)}
/** Digitalizar (decisión del dueño, 06-12-2026: «que los planos ya listos también se puedan corregir allí mismo, sin mandarlos a alistar»):
    una corrección o un contorno nuevo sobre un plano listo **no lo devuelve a «Por alistar»** si con el cambio la verificación sigue
    pasando: `ok` se rehace en la misma escritura (alineación con la malla, resumen y ambientes al día). Si con el cambio queda algo por
    resolver, el plano sí deja de estar listo y la pantalla dice qué falta. `o` son los campos que se van a guardar (fix o ctn). */
function palOkAfter(p,o){const X=firebase.firestore.FieldValue.delete();if(!plUsable(p))return o;if(!palDg()||!PAL.G)return{...o,ok:X};
  try{const q={...p,...o};delete q.ok;const d=palOkDoc(q,palCheckFull(q,PAL.G));
    if(d&&!d.fija){/* el plano de la malla no calcula `fit`: se conserva el que dejaron «Recalcular el calce» o «Unir» (si no, quedaría corrido frente a los demás) */
      if(!d.o.ok.fit&&p.ok.fit&&typeof plFitOk==='function'&&plFitOk(p.ok.fit,plMalla(),p))d.o.ok.fit=p.ok.fit;return{...o,...d.o}}}catch(e){console.warn('verificar tras corregir',e)}
  PAL.warn='Con este cambio quedó algo por revisar: el plano vuelve a «por verificar».';return{...o,ok:X}}
/** el administrador cambia qué plano fija la malla de ejes */
/** la malla guardada en el plano: ejes en metros de esta revisión, con quién y cuándo */
const palMallaDoc=(p,C)=>({ej:C.mine,rev:p.rev||1,base:p.base||'',t:NOW(),mt:NOW(),by:me.email,byN:me.name||me.email});
async function palMallaSet(p){if(me.role!=='admin'||!plUsable(p))return;const M=plMalla();const C=PAL.C;if(!C||palEsMalla(M,p))return;const mismo=!!M&&M.id===p.id;
  if(!await uiAsk(mismo?{title:`¿Actualizar la malla con la Rev. ${p.rev||1} de ${p.cod}?`,tone:'warn',text:`La malla del proyecto sale hoy de la Rev. ${M.rev}. Los demás planos se compararán con los ejes de esta revisión; los ya alistados no cambian.`,ok:'Actualizar la malla'}
    :{title:`¿Usar ${p.cod} como malla de ejes del proyecto?`,tone:'warn',text:`Reemplaza a ${M?M.cod:'la actual'}. Los demás planos se compararán con los ejes de ${p.cod}; los ya alistados no cambian.`,ok:'Usar como malla'}))return;
  const X=firebase.firestore.FieldValue.delete();
  if(M&&!mismo){const q=PLB.get(M.id);if(q){const o={};if(q.malla)o.malla=X;if(q.ok&&q.ok.malla){o['ok.malla']=false;if(q.ok.ej)o['ok.ej']=X}if(Object.keys(o).length)await palSet(q,o)}}
  await palSet(p,{malla:palMallaDoc(p,C),'ok.malla':true},`${p.cod} es ahora la malla de ejes del proyecto.`)}
/** dibujo encima del plano (gancho V.al de plTiles) */
function palDraw(g,V){const C=PAL.C;const p=palP();if(!C||!p)return;const R=C.R,s=V.toScreen.bind(V),sh=PAL.show;const lt=(P,cl)=>{g.beginPath();for(let i=0;i+1<P.length;i+=2){const q=s(P[i],P[i+1]);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)}if(cl)g.closePath()};
  if(sh.ctn&&!(PAL.trace==='ctn'&&PLM.on)){const ct=palCtn(p);if(ct){lt(ct.P,true);g.fillStyle='rgba(31,95,122,.10)';g.fill();g.lineWidth=3;g.strokeStyle='#1F5F7A';g.stroke();
      for(const h of palHoles(ct)){lt(h.p,true);g.fillStyle='rgba(184,58,46,.12)';g.fill();g.setLineDash([6,4]);g.lineWidth=2;g.strokeStyle='#B83A2E';g.stroke();g.setLineDash([])}}else if(C.cand){lt(C.cand,true);g.setLineDash([8,6]);g.lineWidth=2;g.strokeStyle='#1F5F7A';g.stroke();g.setLineDash([])}}
  if(sh.amb)for(const a of R.amb||[]){lt(a.p,true);g.fillStyle='rgba(46,125,79,.16)';g.fill();g.lineWidth=1.5;g.strokeStyle='#2E7D4F';g.stroke()}
  if(sh.col)for(const q of R.col){lt(q.p,true);g.fillStyle=q.add?'rgba(46,125,79,.35)':'rgba(51,65,85,.35)';g.fill();g.lineWidth=1.5;g.strokeStyle='#334155';g.stroke()}
  if(sh.vig){g.beginPath();for(let i=0;i+3<R.ln.length;i+=4){const a=s(R.ln[i],R.ln[i+1]),b=s(R.ln[i+2],R.ln[i+3]);g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)}g.lineWidth=1.5;g.strokeStyle='#0E7490';g.stroke()}
  if(sh.ej){g.lineWidth=2;g.strokeStyle='#B83A2E';g.setLineDash([6,5]);for(const l of R.S||[]){lt(l.p,false);g.stroke()}
    g.setLineDash([14,4,3,4]);g.lineWidth=1.6;g.strokeStyle='#C2410C';g.font='600 12px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
    for(const e of C.ejM||R.ej){lt(e.p,false);g.stroke();const q=s(e.p[0],e.p[1]);g.setLineDash([]);g.fillStyle='#C2410C';g.beginPath();g.arc(q.x,q.y,10,0,2*Math.PI);g.fill();g.fillStyle='#fff';g.fillText(e.n,q.x,q.y);g.setLineDash([14,4,3,4])}g.setLineDash([])}
  if(sh.tx){g.fillStyle='#7C3AED';for(const t of R.tx){const q=s(t.x,t.y);g.beginPath();g.arc(q.x,q.y,3,0,2*Math.PI);g.fill()}}
  if(sh.iss){g.lineWidth=2.5;g.strokeStyle='#B83A2E';for(const x of C.it)for(const q0 of x.pts){const q=s(q0.x,q0.y);g.beginPath();g.arc(q.x,q.y,14,0,2*Math.PI);g.stroke()}}
  /* lo elegido y la vista previa de enderezar/mover */
  const S=PAL.sel;if(S&&S.k==='raw'){const o=S.o;const a0=s(0,0),a1=s(1,0);const z=Math.hypot(a1.x-a0.x,a1.y-a0.y)||1;g.setLineDash([]);g.lineWidth=2.5;g.strokeStyle='rgba(234,179,8,.85)';g.beginPath();
    for(let i=0;i+3<o.l.length;i+=4){const a=s(o.l[i],o.l[i+1]),b=s(o.l[i+2],o.l[i+3]);g.moveTo(a.x,a.y);g.lineTo(b.x,b.y)}
    for(const q of o.p){for(let i=1;i+1<q.length;i+=2){const a=s(q[i],q[i+1]);i===1?g.moveTo(a.x,a.y):g.lineTo(a.x,a.y)}if(q[0]&&q.length>3){const a=s(q[1],q[2]);g.lineTo(a.x,a.y)}}
    for(let i=0;i+2<o.c.length;i+=3){const a=s(o.c[i],o.c[i+1]);const r=o.c[i+2]*z;g.moveTo(a.x+r,a.y);g.arc(a.x,a.y,r,0,2*Math.PI)}g.stroke();
    g.fillStyle='rgba(234,179,8,.85)';for(const t of o.t){const a=s(t[1],t[2]);g.fillRect(a.x-3,a.y-3,6,6)}
    g.lineWidth=5;g.strokeStyle='#EA580C';if(S.p){lt(S.p,S.rk==='p'&&S.cl);g.stroke()}else if(S.rk==='c'){const a=s(S.x,S.y);g.beginPath();g.arc(a.x,a.y,S.r*z,0,2*Math.PI);g.stroke()}else{const a=s(S.x,S.y);g.beginPath();g.arc(a.x,a.y,12,0,2*Math.PI);g.stroke()}}
  else if(S){g.lineWidth=5;g.strokeStyle='rgba(234,179,8,.9)';g.setLineDash([]);if(S.k==='ej'||S.k==='lin'){lt(S.p,false);g.stroke()}else if(S.p&&S.p.length>4){lt(S.p,true);g.stroke()}else if(S.k==='tx'){const q=s(S.x,S.y);g.beginPath();g.arc(q.x,q.y,10,0,2*Math.PI);g.stroke()}}
  if(PAL.prev){g.lineWidth=3;g.strokeStyle='#EA580C';g.setLineDash([]);lt(PAL.prev,false);g.stroke()}}
/* la verificación se rehace cuando cambia el plano (capas, contorno, confirmaciones, correcciones) */
/** al llegar cambios de la base: solo se rehace el panel si cambió este plano o la malla (force: al salir de Medir) */
function palSync(force){if(!(PAL.on&&PLV&&PLV.id===PAL.id))return;if(!force&&palSyncSig()===PAL.sig)return;palRender()}
const palSyncSig=()=>{const p=palP();if(!p)return'';return palSig(p)+'|'+palCtx(p).key+'|'+((palNextOf(p)||{}).id||'')};
