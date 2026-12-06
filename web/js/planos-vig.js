"use strict";
/* LPS 911 · Planos › Digitalizar la planta › paso 4 «Vigas» (06-12-2026, etapa 2 de «Estructuras: hasta dónde digitalizar la planta»,
   decidido con el dueño; docs/ia/planos.md). La app genera los tramos de viga y el usuario revisa solo las excepciones.
   - `dxfVigas(R, A, mpp, fixL)` (pura): el método probado con la E-19 y la E-15 (05-12-2026):
       1. caras: los trazos horizontales y verticales de `R.ln`, unidos por colinealidad (1 cm); los inclinados solo se cuentan;
       2. tiras: pares de caras paralelas a 0,14–1,05 m que se solapan ≥ 0,40 m, primero el par más angosto y sin usar dos veces el
          mismo tramo de cara;
       3. tramos: las tiras colineales se unen si el hueco entre ellas (≤ 1,30 m) no tiene un apoyo (ahí cruza otra viga) y se cortan
          donde las atraviesa una columna o placa: cada tramo va de apoyo a apoyo;
       4. extremos: «apoyado» si queda a ≤ 15 cm de un apoyo (columna, placa, muro) o llega a una viga perpendicular;
       5. rótulos «(.25x.60)»: al tramo más cercano de su misma dirección (≤ 1 m); calza si `b` = ancho del dibujo ± 3,5 cm;
       6. estado: `ok` (dos apoyos y ancho igual al rótulo), `rev` (por revisar, con su motivo: extremo sin apoyo, ancho distinto,
          sin rótulo) o `desc` (descartada sola: sin rótulo y sin ningún apoyo o de menos de 1 m: peldaños, trazos sueltos).
   - Decisiones del usuario, como correcciones en `plb.fix.L` (el DXF no cambia; pasan a la revisión siguiente por los ejes):
       vgSi {d,x,y} es viga · vgNo {d,x,y} no es viga · vgSec {d,x,y,b,h} sección escrita a mano · vgAdd {p:[x1,y1,x2,y2],w,b?,h?}
       viga trazada por 4 puntos (eje y ancho en m) · vgExt {d,x,y,w,p} largo ajustado arrastrando un extremo (06-12-2026, pedido del
       dueño: una viga que quedó corta por una línea de ducto). El punto es el centro del tramo leído. No tocan `ok`: el plano sigue listo.
   - «Vigas revisadas» guarda `dg.vig {by, byN, t, n, fx}`; si después cambia cualquier corrección, pide revisar de nuevo.
   - Pendiente (etapas siguientes): «tocar una cara», Partir y Unir; vigas inclinadas automáticas; losas; metrado por sector. */

const DXF_VG={w0:0.14,w1:1.05,ov:0.40,col:0.01,gap:1.3,ap:0.15,rot:1,cal:0.035,min:1};
const DXF_VG_SEC=/\(\s*(\.?\d+(?:[.,]\d+)?)\s*[xX×]\s*(\.?\d+(?:[.,]\d+)?|var\.?)\s*\)/i;
const dxfVgNum=s=>{let v=parseFloat(String(s).replace(',','.'));if(!isFinite(v))return null;if(v>3)v/=100;return Math.round(v*1000)/1000};

/** caras: trazos horizontales (H) y verticales (V) unidos por colinealidad → {H:[{c,a,b}], V, inc (inclinados)} en px */
function dxfCaras(ln,mpp){const H=[],V=[];let inc=0;const t0=0.005/mpp;
  for(let i=0;i+3<ln.length;i+=4){const x1=ln[i],y1=ln[i+1],x2=ln[i+2],y2=ln[i+3];const dx=Math.abs(x2-x1),dy=Math.abs(y2-y1);if(Math.hypot(dx,dy)*mpp<0.05)continue;
    if(dy<=Math.max(t0,dx*0.005))H.push([(y1+y2)/2,Math.min(x1,x2),Math.max(x1,x2)]);else if(dx<=Math.max(t0,dy*0.005))V.push([(x1+x2)/2,Math.min(y1,y2),Math.max(y1,y2)]);else inc++}
  const join=F=>{F.sort((p,q)=>p[0]-q[0]);const t=DXF_VG.col/mpp,out=[];let i=0;
    while(i<F.length){let j=i;while(j+1<F.length&&F[j+1][0]-F[i][0]<=t)j++;const g=F.slice(i,j+1).sort((p,q)=>p[1]-q[1]);const c=g.reduce((s,f)=>s+f[0],0)/g.length;let cur=null;
      for(const f of g){if(cur&&f[1]<=cur.b+t){if(f[2]>cur.b)cur.b=f[2]}else out.push(cur={c,a:f[1],b:f[2]})}i=j+1}
    return out};
  return{H:join(H),V:join(V),inc}}
/** tiras: pares de caras paralelas, primero el más angosto, sin reusar un tramo de cara → [{c0,c1,s0,s1}] */
function dxfTiras(F,mpp){const w0=DXF_VG.w0/mpp-1e-6,w1=DXF_VG.w1/mpp+1e-6,ov=DXF_VG.ov/mpp,C=[];
  for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const w=F[j].c-F[i].c;if(w>w1)break;if(w<w0)continue;const s0=Math.max(F[i].a,F[j].a),s1=Math.min(F[i].b,F[j].b);if(s1-s0>=ov)C.push([w,i,j,s0,s1])}
  C.sort((p,q)=>p[0]-q[0]);const U=F.map(()=>[]);
  const free=(i,s0,s1)=>{let L=[[s0,s1]];for(const u of U[i]){const N=[];for(const v of L){if(u[1]<=v[0]||u[0]>=v[1]){N.push(v);continue}if(u[0]>v[0])N.push([v[0],u[0]]);if(u[1]<v[1])N.push([u[1],v[1]])}L=N}return L};
  const out=[];for(const[,i,j,s0,s1]of C){const A=free(i,s0,s1),B=free(j,s0,s1);for(const a of A)for(const b of B){const p0=Math.max(a[0],b[0]),p1=Math.min(a[1],b[1]);if(p1-p0<ov)continue;out.push({c0:F[i].c,c1:F[j].c,s0:p0,s1:p1});U[i].push([p0,p1]);U[j].push([p0,p1])}}
  return out}
/** ¿hay un apoyo dentro del rectángulo? → 'col' | 'pla' | 'mur' | '' (de un muro cuentan sus bordes: su caja abarca media planta) */
function dxfApoHit(A,x0,y0,x1,y1){let mur='';for(const a of A){
    if(a.cls==='mur'){if(mur)continue;const P=a.p,n=P.length/2;for(let i=0;i<n;i++){const j=(i+1)%n;if(Math.min(P[2*i],P[2*j])<=x1&&Math.max(P[2*i],P[2*j])>=x0&&Math.min(P[2*i+1],P[2*j+1])<=y1&&Math.max(P[2*i+1],P[2*j+1])>=y0){mur='mur';break}}continue}
    if(a.bb[0]<x1&&a.bb[2]>x0&&a.bb[1]<y1&&a.bb[3]>y0)return a.cls}
  return mur}
const dxfVgIn=(t,x,y,tol)=>{const dx=t.b[0]-t.a[0],dy=t.b[1]-t.a[1],l=Math.hypot(dx,dy)||1;const s=((x-t.a[0])*dx+(y-t.a[1])*dy)/l,c=Math.abs((x-t.a[0])*dy-(y-t.a[1])*dx)/l;return s>=-(tol||0)&&s<=l+(tol||0)&&c<=t.w/2+(tol||0)};
/** el tramo al que apunta una corrección {d,x,y}: de su dirección, que contiene el punto, el de centro más cercano */
/* Dos tramos pueden tener el mismo centro (una escalera: un par de caras dentro de otro, de 0,84 y 0,30 m). Sin el ancho, la corrección
   caía siempre en el primero y «No es viga» no hacía nada sobre el elegido (el dueño, 06-12-2026): la corrección guarda su ancho `w` (m)
   y aquí desempata. Las correcciones de antes, sin `w`, siguen resolviéndose igual. */
function dxfVgAt(T,f){let b=null,bd=Infinity;const fw=typeof f.w==='number'&&f.k!=='vgAdd'?f.w:null;for(const t of T){if(f.d&&t.d!==f.d)continue;if(!dxfVgIn(t.o||t,f.x,f.y,0.5))continue;
    const d=Math.hypot(t.x-f.x,t.y-f.y)+(fw!=null&&t.an>0?Math.abs(t.an-fw)*t.w/t.an:0);if(d<bd){bd=d;b=t}}return b}
/** estado y grupo de un tramo según sus apoyos y su rótulo (las decisiones a mano mandan) */
/* Voladizo (06-12-2026, pedido del dueño: las vigas que salen de una columna y quedan en voladizo no son un error): un solo apoyo y, o lo
   dijo el usuario (`vgVol {v:1}` → `t.volm`), o tiene rótulo que calza y mide ≤ DXF_VG_VOL m. Los que la app reconoce sola van al grupo
   «Voladizos» (por revisar, se aceptan de un golpe); «No es voladizo» (`v:0`) lo devuelve a «Un extremo sin apoyo». `t.vol` queda en el
   tramo aunque se acepte: Metrados lo necesitará (acero y tercios distintos). */
const DXF_VG_VOL=2.5;
function dxfVgCls(t){const nAp=(t.ap[0]?1:0)+(t.ap[1]?1:0);t.mot=[];t.vol=nAp===1&&(t.volm===1||(t.volm!==0&&!!t.sec&&t.cal&&t.L<=DXF_VG_VOL+1e-9))?1:0;
  if(t.vol)t.mot.push('vol');else if(nAp<2)t.mot.push('ext');if(t.sec&&!t.cal)t.mot.push('ancho');if(!t.sec)t.mot.push('rot');
  if(t.man==='no')t.st='no';else if(t.man==='si'||t.man==='add'||(t.vol&&t.volm===1))t.st='ok';else t.st=!t.sec&&(nAp===0||t.L<DXF_VG.min)?'desc':t.mot.length?'rev':'ok';
  t.g=t.st==='ok'?(t.man||t.volm===1?'man':'ok'):t.st==='rev'?t.mot[0]:t.st;return t}
/** tramos de viga de la planta → {T:[{k, d:'h'|'v'|'x', a, b (extremos del eje, px), w (px), P (4 esquinas), x, y (centro), an (ancho m), L (luz libre m),
    ap:[k0,k1] ('col'|'pla'|'mur'|'vig'|''), sec:{b,h,man?}|null, cal, nom, eje, st, mot, g, man, fid?}], caras, inc, rot:{n, sin}} */
function dxfVigas(R,A,mpp,fixL){const K=dxfCaras(R.ln||[],mpp);const e=0.01/mpp,ov=DXF_VG.ov/mpp,gap=DXF_VG.gap/mpp,r=DXF_VG.ap/mpp,tb=0.02/mpp;
  const rc=(d,s0,s1,c0,c1)=>d==='h'?[s0,c0,s1,c1]:[c0,s0,c1,s1];const hit=(d,s0,s1,c0,c1)=>dxfApoHit(A,...rc(d,s0,s1,c0,c1));
  const tramos=d=>{const S=dxfTiras(d==='h'?K.H:K.V,mpp).sort((p,q)=>p.s0-q.s0);const U=[];
    /* une las tiras colineales separadas por un cruce (sin apoyo en el hueco) */
    for(const t of S){const o=U.find(o=>Math.abs(o.c0-t.c0)<=tb&&Math.abs(o.c1-t.c1)<=tb&&t.s0>=o.s1-e&&t.s0-o.s1<=gap&&(t.s0-o.s1<=2*e||!hit(d,o.s1+e,t.s0-e,o.c0+e,o.c1-e)));if(o)o.s1=Math.max(o.s1,t.s1);else U.push({...t})}
    /* corta donde una columna o placa atraviesa la tira (caras dibujadas de corrido) */
    const out=[];for(const o of U){let L=[[o.s0,o.s1]];const w=o.c1-o.c0;
      for(const a of A){if(a.cls==='mur')continue;const q=d==='h'?a.bb:[a.bb[1],a.bb[0],a.bb[3],a.bb[2]];if(Math.min(q[3],o.c1)-Math.max(q[1],o.c0)<w*0.5||q[2]<=o.s0+e||q[0]>=o.s1-e)continue;
        const N=[];for(const v of L){if(q[2]<=v[0]||q[0]>=v[1]){N.push(v);continue}if(q[0]>v[0])N.push([v[0],q[0]]);if(q[2]<v[1])N.push([q[2],v[1]])}L=N}
      for(const v of L)if(v[1]-v[0]>=ov)out.push({c0:o.c0,c1:o.c1,s0:v[0],s1:v[1]})}
    return out};
  const TH=tramos('h'),TV=tramos('v');const T=[];const r2=v=>Math.round(v*100)/100;
  const ejeDe=(d,cm,s0,s1)=>{let n='',bd=0.5/mpp;for(const x of R.ej||[]){const p=x.p;const hz=Math.abs(p[2]-p[0])>=Math.abs(p[3]-p[1]);if(hz!==(d==='h'))continue;const sm=(s0+s1)/2;const c=hz?p[1]+(p[3]-p[1])*((sm-p[0])/((p[2]-p[0])||1)):p[0]+(p[2]-p[0])*((sm-p[1])/((p[3]-p[1])||1));const dd=Math.abs(c-cm);if(dd<bd){bd=dd;n=x.n}}return n};
  const mk=(o,d,O)=>{const cm=(o.c0+o.c1)/2;const end=s=>hit(d,s-r,s+r,o.c0-r,o.c1+r)||(O.some(q=>s>=q.c0-r&&s<=q.c1+r&&q.s0-r<=o.c1&&q.s1+r>=o.c0)?'vig':'');
    const a=d==='h'?[o.s0,cm]:[cm,o.s0],b=d==='h'?[o.s1,cm]:[cm,o.s1];const q=rc(d,o.s0,o.s1,o.c0,o.c1);
    return{d,a,b,w:o.c1-o.c0,P:[q[0],q[1],q[2],q[1],q[2],q[3],q[0],q[3]],x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,an:r2((o.c1-o.c0)*mpp),L:r2((o.s1-o.s0)*mpp),ap:[end(o.s0),end(o.s1)],sec:null,cal:false,nom:'',eje:ejeDe(d,cm,o.s0,o.s1),man:'',_o:o}};
  for(const o of TH)T.push(mk(o,'h',TV));for(const o of TV)T.push(mk(o,'v',TH));
  /* rótulos de sección y nombres: al tramo más cercano de su dirección */
  const dirT=x=>{const g=(((x.r||0)%180)+180)%180;return g<20||g>160?'h':Math.abs(g-90)<20?'v':''};
  const near=(x,lim)=>{const td=dirT(x);let b=null,bd=lim/mpp;for(const t of T){if(td&&t.d!==td)continue;const o=t._o;const s=t.d==='h'?x.x:x.y,c=t.d==='h'?x.y:x.x;const d=Math.hypot(Math.max(0,o.s0-s,s-o.s1),Math.max(0,o.c0-c,c-o.c1));if(d<bd){bd=d;b=t}}return b?[b,bd]:null};
  let nRot=0,sinRot=0;
  for(const x of R.tx||[]){const m=DXF_VG_SEC.exec(x.t||'');
    if(m){nRot++;const b=dxfVgNum(m[1]),h=/var/i.test(m[2])?null:dxfVgNum(m[2]);const q=near(x,DXF_VG.rot);if(!q||b==null){sinRot++;continue}const[t,d]=q;
      if(t._sd!=null&&t._sd<=d){sinRot++;continue}if(t._sd!=null)sinRot++;t._sd=d;t.sec={b,h};t.cal=Math.abs(b-t.an)<=DXF_VG.cal+1e-9;const nm=String(x.t).replace(DXF_VG_SEC,'').trim();if(nm&&DXF_NAME.test(nm))t.nom=nm}}
  for(const x of R.tx||[]){if(DXF_VG_SEC.test(x.t||'')||!DXF_NAME.test(String(x.t||'').trim()))continue;const q=near(x,DXF_VG.rot);if(q&&!q[0].nom)q[0].nom=String(x.t).trim()}
  /* vigas trazadas a mano y decisiones del usuario, en orden */
  const FX=(fixL||[]).filter(f=>f&&typeof f.k==='string'&&f.k.startsWith('vg'));
  for(const f of FX){if(f.k!=='vgAdd'||!Array.isArray(f.p)||f.p.length<4)continue;const p=f.p,w=(+f.w||0.25)/mpp;const dx=p[2]-p[0],dy=p[3]-p[1],l=Math.hypot(dx,dy);if(!(l>0))continue;const nx=-dy/l*w/2,ny=dx/l*w/2;
    const d=Math.abs(dy)<=e?'h':Math.abs(dx)<=e?'v':'x';const end=(x,y)=>dxfApoHit(A,x-w/2-r,y-w/2-r,x+w/2+r,y+w/2+r)||(T.some(t=>!t.fid&&dxfVgIn(t,x,y,r+w/2))?'vig':'');
    T.push({d,a:[p[0],p[1]],b:[p[2],p[3]],w,P:[p[0]+nx,p[1]+ny,p[2]+nx,p[3]+ny,p[2]-nx,p[3]-ny,p[0]-nx,p[1]-ny],x:(p[0]+p[2])/2,y:(p[1]+p[3])/2,an:r2(+f.w||0.25),L:r2(l*mpp),ap:[end(p[0],p[1]),end(p[2],p[3])],
      sec:f.b>0?{b:+f.b,h:f.h>0?+f.h:null,man:1}:null,cal:true,nom:'',eje:d==='x'?'':ejeDe(d,d==='h'?p[1]:p[0],d==='h'?p[0]:p[1],d==='h'?p[2]:p[3]),man:'add',fid:f.id||''})}
  /* tramos alargados o acortados a mano (vgExt {d,x,y,w,p:[x1,y1,x2,y2]}): cambia el largo, no el ancho ni el eje. El ancla (x,y) y la
     geometría leída (`t.o`) no cambian: las demás decisiones siguen cayendo en el mismo tramo aunque se acorte */
  for(const f of FX){if(f.k!=='vgExt'||!Array.isArray(f.p)||f.p.length<4||typeof f.x!=='number')continue;const t=dxfVgAt(T,f);if(!t||t.fid||t.d==='x')continue;
    const h=t.d==='h',cm=h?t.a[1]:t.a[0];let s0=h?f.p[0]:f.p[1],s1=h?f.p[2]:f.p[3];if(s0>s1)[s0,s1]=[s1,s0];if(!((s1-s0)*mpp>=0.3))continue;const c0=cm-t.w/2,c1=cm+t.w/2;
    const end=s=>hit(t.d,s-r,s+r,c0-r,c1+r)||(T.some(q=>q._o&&q.d!==t.d&&s>=q._o.c0-r&&s<=q._o.c1+r&&q._o.s0-r<=c1&&q._o.s1+r>=c0)?'vig':'');
    if(!t.o)t.o={a:t.a,b:t.b,w:t.w};t.a=h?[s0,cm]:[cm,s0];t.b=h?[s1,cm]:[cm,s1];const q=rc(t.d,s0,s1,c0,c1);t.P=[q[0],q[1],q[2],q[1],q[2],q[3],q[0],q[3]];t.L=r2((s1-s0)*mpp);t.ap=[end(s0),end(s1)];t.ext=1}
  for(const f of FX){if(f.k==='vgAdd'||f.k==='vgExt'||typeof f.x!=='number')continue;const t=dxfVgAt(T,f);if(!t)continue;
    if(f.k==='vgNo')t.man='no';else if(f.k==='vgSi'){if(t.man!=='add')t.man='si'}else if(f.k==='vgVol')t.volm=f.v?1:0;else if(f.k==='vgSec'&&f.b>0){t.sec={b:+f.b,h:f.h>0?+f.h:null,man:1};t.cal=true}}
  /* la clave de cada tramo es única: dos tramos casi encimados (líneas dobles del dibujo, un par de caras dentro de otro) compartían
     clave y la pantalla elegía siempre el primero: el segundo no se podía descartar */
  {const seen=new Map();for(const t of T){delete t._o;delete t._sd;dxfVgCls(t);let k=t.d+':'+Math.round(t.x)+','+Math.round(t.y);const n=seen.get(k)||0;seen.set(k,n+1);t.k=n?k+'#'+n:k}}
  const band=1/mpp;T.sort((p,q)=>Math.round(p.y/band)-Math.round(q.y/band)||p.x-q.x);
  return{T,caras:K.H.length+K.V.length,inc:K.inc,rot:{n:nRot,sin:sinRot}}}

/* ---------- pantalla: paso 4 ---------- */
const PVG_G=[['ok','Listas','dos apoyos y ancho igual al rótulo','vok'],['vol','Voladizos','un solo apoyo, con rótulo y hasta 2,50 m: dales una mirada','vrev'],['ext','Un extremo sin apoyo','','vrev'],['ancho','Ancho distinto del rótulo','','vrev'],['rot','Sin rótulo de sección','','vrev'],
  ['man','Aceptadas o trazadas por ti','','vok'],['desc','Descartadas solas','trazos cortos o sueltos, sin rótulo','vdes'],['no','Descartadas por ti','','vdes']];
const PVG_AP={col:'columna',pla:'placa',mur:'muro',vig:'otra viga','':'sin apoyo'};
const PVG_MOT={vol:'voladizo: confírmalo',ext:'un extremo sin apoyo',ancho:'ancho distinto del rótulo',rot:'sin rótulo de sección'};
const pdgVgSel=()=>PDG.VG&&PDG.vs?PDG.VG.T.find(t=>t.k===PDG.vs)||null:null;
const pdgVgVis=t=>(t.st!=='desc'&&t.st!=='no')||PDG.vdes||PDG.grp===t.g||t.k===PDG.vs||(PDG.vm&&PDG.vm.has(t.k));
/** varias vigas elegidas a la vez (Ctrl+clic o «Elegir varias», 06-12-2026, pedido del dueño: descartar de un golpe los ductos que la app
    tomó por vigas): `PDG.vm` = claves elegidas; aquí, los tramos que siguen existiendo */
const pdgVgMulti=()=>PDG.VG&&PDG.vm&&PDG.vm.size?PDG.VG.T.filter(t=>PDG.vm.has(t.k)):[];
const pdgVgSecTxt=s=>s?`${pal2(s.b)} × ${s.h?pal2(s.h):'var.'}`:'';
/** firma de todas las correcciones: si cambia después de «Vigas revisadas», la revisión ya no vale */
const pdgFxAll=p=>palFix(p).L.filter(f=>!String(f.k).startsWith('ls')).map(f=>f.id).join(',');   /* las decisiones de losas (ls…) no cambian las vigas */
const pdgVgOld=(p,dg)=>!!(dg&&dg.vig&&(dg.vig.fx||'')!==pdgFxAll(p));
/** totales de las vigas vivas (listas + por revisar): metros, m sin sección, concreto bruto */
function pdgVgTot(T){let m=0,sin=0,vol=0,enc=0;for(const t of T){if(t.st!=='ok'&&t.st!=='rev')continue;m+=t.L;if(t.sec&&t.sec.h){vol+=t.sec.b*t.sec.h*t.L;enc+=(t.sec.b+2*t.sec.h)*t.L}else sin+=t.L}return{m,sin,vol,enc}}
function pdgS4(p,ed,dg){const VG=PDG.VG;if(!VG)return'<h4>4 · Vigas</h4><p class="mu">Sin geometría.</p>';const T=VG.T;const n=g=>T.filter(t=>t.g===g).length;
  const nOk=T.filter(t=>t.st==='ok').length,nRev=T.filter(t=>t.st==='rev').length,nDes=T.filter(t=>t.st==='desc'||t.st==='no').length;const s=pdgVgSel();const vg=dg&&dg.vig;const old=pdgVgOld(p,dg);const tot=pdgVgTot(T);
  const stT={ok:'lista',rev:'por revisar',desc:'descartada sola',no:'descartada por ti'};
  const MS=pdgVgMulti();const mcard=MS.length?`<div class="pdgcard pdgmulti"><h5>${MS.length} viga${MS.length>1?'s':''} elegida${MS.length>1?'s':''}</h5><p class="mu pdghint">${pal2(MS.reduce((a,t)=>a+t.L,0))} m en total. Sigue con <kbd>Ctrl</kbd>+clic para sumar o quitar; un clic sin Ctrl vuelve a elegir de a una.</p>
     ${ed?`<div class="palac"><button type="button" class="ib pri" data-pdg="vg:mno" title="Supr">✕ No son vigas</button><button type="button" class="ib" data-pdg="vg:msi" title="Enter">✓ Son vigas</button><button type="button" class="ib" data-pdg="vg:mx" title="Esc">Quitar selección</button></div>`:'<div class="palac"><button type="button" class="ib" data-pdg="vg:mx">Quitar selección</button></div>'}</div>`:'';
  const card=MS.length?mcard:s?`<div class="pdgcard"><h5>Viga${s.nom?' '+esc(s.nom):''}${s.eje?' · eje '+esc(s.eje):''}</h5><dl><dt>Estado</dt><dd><b>${stT[s.st]}</b>${s.man==='si'?' (aceptada por ti)':s.man==='add'?' (trazada por ti)':''}${s.st==='rev'||s.st==='desc'?`<br><span class="mu">${esc(s.mot.map(m=>PVG_MOT[m]).join(' · '))}</span>`:''}</dd>
     <dt>Ancho en el dibujo</dt><dd>${pal2(s.an)} m</dd><dt>Sección</dt><dd>${s.sec?esc(pdgVgSecTxt(s.sec))+' m'+(s.sec.man?' <span class="mu">(a mano)</span>':s.cal?'':' <span class="pdgfal">no calza con el dibujo</span>'):'<span class="pdgfal">sin rótulo</span>'}</dd>
     <dt>Luz libre</dt><dd>${pal2(s.L)} m</dd><dt>Apoyos</dt><dd>${s.vol&&!s.ap[0]?'voladizo':PVG_AP[s.ap[0]]} → ${s.vol&&!s.ap[1]?'voladizo':PVG_AP[s.ap[1]]}</dd></dl>
     ${ed?`<div class="palac">${s.st!=='ok'?'<button type="button" class="ib pri" data-pdg="vg:si" title="Enter">✓ Es viga</button>':''}${s.st!=='no'?`<button type="button" class="ib" data-pdg="vg:no" title="Supr">✕ No es viga</button>`:''}${s.st!=='no'&&!s.fid&&(s.ap[0]?1:0)+(s.ap[1]?1:0)===1?(s.vol?'<button type="button" class="ib" data-pdg="vg:nvol" title="Vuelve a «Un extremo sin apoyo»">No es voladizo</button>':'<button type="button" class="ib" data-pdg="vg:vol" title="Un extremo libre a propósito: queda aceptada como voladizo">Es voladizo</button>'):''}<button type="button" class="ib" data-pdg="vg:sec">Sección…</button>${(s.man&&s.man!=='add')||s.volm!=null?'<button type="button" class="ib" data-pdg="vg:rst" title="Vuelve a lo que la app leyó">↶ Deshacer</button>':''}${s.ext?'<button type="button" class="ib" data-pdg="vg:xrst" title="Vuelve al largo que la app leyó">↶ Largo original</button>':''}</div>${pdgVgCanExt(s)?`<p class="mu pdghint">${s.ext?'Largo ajustado por ti. ':''}Arrastra los círculos de los extremos para alargarla o acortarla: se pegan a la cara del apoyo, a otra viga y al dibujo (con <kbd>Alt</kbd>, libre).</p>`:''}`:''}</div>`
    :`<p class="mu pdghint">Toca una viga en el plano para ver sus datos. ${ed?'Con «Siguiente dudosa» recorres las que hay que revisar: <kbd>Enter</kbd> la acepta, <kbd>Supr</kbd> la descarta, <kbd>→</kbd> pasa a la siguiente. Con <kbd>Ctrl</kbd>+clic eliges varias y las descartas de una vez.':''}</p>`;
  const g=PVG_G.find(x=>x[0]===PDG.grp);const gn=g?n(g[0]):0;
  const bulk=ed&&g&&gn&&g[0]!=='ok'?`<div class="palac">${g[0]!=='man'?`<button type="button" class="ib" data-pdg="vg:gsi">Aceptar las ${gn}</button>`:''}${g[0]!=='no'&&g[0]!=='desc'?`<button type="button" class="ib" data-pdg="vg:gno">Descartar las ${gn}</button>`:''}</div>`:'';
  return`<h4>4 · Vigas</h4><div class="pdgst1 ${old?'warn':vg?'ok':nRev?'warn':'info'}">${old?`<b>Las vigas cambiaron desde la revisión</b> (hubo correcciones). Revísalas de nuevo. Antes: ${esc(vg.byN||vg.by||'')} · ${esc(fmtD(ldt(vg.t)))}`:vg?`<b>✓ Revisado</b> · ${esc(vg.byN||vg.by||'')} · ${esc(fmtD(ldt(vg.t)))}`:`<b>${nOk+nRev} tramos de viga</b>: ${nOk} listos${nRev?` y <b>${nRev} por revisar</b>`:''}${nDes?`; ${nDes} descartados`:''}.`}</div>
   ${card}
   <div class="pdgg" role="list">${PVG_G.filter(x=>n(x[0])).map(x=>`<button type="button" role="listitem" class="pdggr ${x[3]}${PDG.grp===x[0]?' on':''}" data-pdg="grp:${x[0]}" aria-pressed="${PDG.grp===x[0]}"><span class="pdgcn">${n(x[0])}</span><span><b>${x[1]}</b>${x[2]?`<small class="mu">${x[2]}</small>`:''}</span></button>`).join('')}</div>
   ${bulk}
   <h4>Totales sin revisar a fondo</h4><p class="pdgp"><b>${pal2(tot.m)} m</b> de viga${tot.sin>0.005?` (${pal2(tot.sin)} m sin sección)`:''} · concreto bruto ≈ <b>${pal2(tot.vol)} m³</b> · encofrado (fondo y dos costados) ≈ <b>${pal2(tot.enc)} m²</b>.</p>
   <p class="note">Salen de ${VG.caras} caras del dibujo${VG.inc?` (${VG.inc} trazos inclinados no se leen solos: usa «+ Viga por 4 puntos»)`:''}${VG.rot.n?`; ${VG.rot.n-VG.rot.sin} de ${VG.rot.n} rótulos de sección asignados`:''}. El concreto es bruto (sin descontar la losa); el metrado por sector llega con el paso 6.</p>
   ${ed?`<div class="lqbtns"><button type="button" class="ib" data-pdg="vg:add">+ Viga por 4 puntos</button><button type="button" class="ib pri" data-pdg="ok4"${nRev?` disabled title="Quedan ${nRev} por revisar"`:''}>${vg&&!old?'Marcar revisado de nuevo':'Vigas revisadas'}</button></div>`:'<p class="note">Las revisan el administrador y Oficina Técnica.</p>'}`}
/** barra de arriba del plano en el paso 4 */
function pdgVgBar(ed){const nRev=PDG.VG?PDG.VG.T.filter(t=>t.st==='rev').length:0;
  return`<span class="pdgleg"><i class="vo"></i>Lista</span><span class="pdgleg"><i class="vr"></i>Por revisar</span><span class="pdgleg"><i class="vx"></i>Extremo sin apoyo</span><span class="pdgleg"><i class="vv"></i>Voladizo</span><span class="pdgsp"></span>${nRev?`<button type="button" class="ib pri" data-pdg="vg:next" title="→">Siguiente dudosa (${nRev}) ›</button>`:''}${ed?`<button type="button" class="plchip${PDG.vmm?' on':''}" data-pdg="vg:mm" aria-pressed="${!!PDG.vmm}" title="Cada toque suma o quita una viga de la selección (igual que Ctrl+clic)">Elegir varias</button>`:''}<button type="button" class="plchip${PDG.vdes?' on':''}" data-pdg="vg:des" aria-pressed="${!!PDG.vdes}">Descartadas</button><button type="button" class="ib" data-pdg="fit">Ver todo</button>`}
function pdgVgDraw(g,s,z){const VG=PDG.VG;if(!VG)return;const poly=P=>{g.beginPath();for(let i=0;i+1<P.length;i+=2){const q=s(P[i],P[i+1]);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)}g.closePath()};
  g.fillStyle='rgba(51,65,85,.5)';for(const a of PDG.A){if(a.cls==='mur')continue;poly(a.p);g.fill()}
  const C={ok:['rgba(31,157,99,.42)','#15803D'],rev:['rgba(217,119,6,.5)','#B45309'],desc:['rgba(100,116,139,.16)','#64748B'],no:['rgba(100,116,139,.16)','#64748B']};
  for(const t of VG.T){if(!pdgVgVis(t))continue;const dim=PDG.grp&&PDG.grp!==t.g&&t.k!==PDG.vs;const off=t.st==='desc'||t.st==='no';g.globalAlpha=dim?.22:1;poly(t.P);g.fillStyle=C[t.st][0];g.fill();g.setLineDash(off?[5,4]:[]);g.lineWidth=1.2;g.strokeStyle=C[t.st][1];g.stroke();g.setLineDash([]);
    if(!off&&!dim)[t.a,t.b].forEach((q,i)=>{if(t.ap[i])return;const c=s(q[0],q[1]);const rr=Math.max(4,Math.min(9,t.w*z*.5));g.beginPath();g.arc(c.x,c.y,rr,0,2*Math.PI);if(t.vol){g.fillStyle='#fff';g.fill();g.lineWidth=2.5;g.strokeStyle='#2563EB';g.stroke()}else{g.fillStyle='#DC2626';g.fill()}})}
  g.globalAlpha=1;for(const m of pdgVgMulti()){poly(m.P);g.fillStyle='rgba(234,179,8,.3)';g.fill();g.lineWidth=3.5;g.strokeStyle='#EAB308';g.stroke()}
  const t=pdgVgSel();if(!t)return;poly(t.P);g.lineWidth=4;g.strokeStyle='#EAB308';g.stroke();
  /* controles para alargar o acortar: un círculo en cada extremo; mientras se arrastra, el tramo como quedaría con su largo */
  const p=pdgP();if(!pdgVgCanExt(t)||!p||!plAlEd(p)||PLM.on)return;const D=PDG.vdrag&&PDG.vdrag.k===t.k?PDG.vdrag:null;const a=D?D.a:t.a,b=D?D.b:t.b;
  if(D&&D.mv){const h=t.d==='h',w2=t.w/2;poly(h?[a[0],a[1]-w2,b[0],a[1]-w2,b[0],a[1]+w2,a[0],a[1]+w2]:[a[0]-w2,a[1],a[0]+w2,a[1],a[0]+w2,b[1],a[0]-w2,b[1]]);g.fillStyle='rgba(234,88,12,.28)';g.fill();g.setLineDash([6,4]);g.lineWidth=2;g.strokeStyle='#EA580C';g.stroke();g.setLineDash([]);
    const m=s((a[0]+b[0])/2,(a[1]+b[1])/2);const tx=pal2(Math.hypot(b[0]-a[0],b[1]-a[1])*p.dxf.mpp)+' m';g.font='600 13px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='#fff';g.strokeText(tx,m.x,m.y);g.fillStyle='#9A3412';g.fillText(tx,m.x,m.y)}
  [a,b].forEach((q,i)=>{const c=s(q[0],q[1]);g.beginPath();g.arc(c.x,c.y,D&&D.i===i?9:7,0,2*Math.PI);g.fillStyle='#fff';g.fill();g.lineWidth=3;g.strokeStyle=D&&D.i===i?'#EA580C':'#A16207';g.stroke()})}
/* ---------- alargar o acortar un tramo arrastrando sus extremos ---------- */
const pdgVgCanExt=t=>!!t&&!t.fid&&t.d!=='x'&&t.st!=='no';
/** ¿el toque cae en el control de un extremo de la viga elegida? → 0 | 1 | -1 */
function pdgVgHandle(cx,cy){const t=pdgVgSel(),p=pdgP();if(PDG.step!==4||PLM.on||!pdgVgCanExt(t)||!p||!plAlEd(p))return-1;const v=PDG.tv,r=v.cv.getBoundingClientRect();let b=-1,bd=18;
  [t.a,t.b].forEach((q,i)=>{const c=v.toScreen(q[0],q[1]);const d=Math.hypot(r.left+c.x-cx,r.top+c.y-cy);if(d<bd){bd=d;b=i}});return b}
function pdgVgDown(cx,cy){const i=pdgVgHandle(cx,cy);if(i<0)return false;const t=pdgVgSel();PDG.vdrag={k:t.k,i,a:t.a.slice(),b:t.b.slice(),mv:false};return true}
/** dónde queda el extremo i del tramo t si el cursor está en w: sobre su eje, pegado (a `tol` px) a la cara de un apoyo que cruza el tramo,
    a la cara de una viga perpendicular o al dibujo; nunca a menos de 0,30 m del otro extremo */
function pdgVgSnapS(t,i,w,tol,mpp){const h=t.d==='h';let sv=h?w.x:w.y;const cm=h?t.a[1]:t.a[0],c0=cm-t.w/2,c1=cm+t.w/2;const C=[];
  if(tol>0){for(const a of PDG.A||[]){if(a.cls==='mur')continue;const q=h?a.bb:[a.bb[1],a.bb[0],a.bb[3],a.bb[2]];if(q[1]<c1&&q[3]>c0)C.push(q[0],q[2])}
    for(const q of PDG.VG.T){if(q===t||q.d===t.d||q.d==='x'||q.st==='no'||q.st==='desc')continue;const qc=h?q.a[0]:q.a[1],q0=h?q.a[1]:q.a[0],q1=h?q.b[1]:q.b[0];if(Math.min(q0,q1)-tol<=c1&&Math.max(q0,q1)+tol>=c0)C.push(qc-q.w/2,qc+q.w/2)}
    let b=null,bd=tol;for(const c of C){const d=Math.abs(c-sv);if(d<bd){bd=d;b=c}}
    if(b!=null)sv=b;else{const g=typeof plGeoSnap==='function'&&PDG.G?plGeoSnap(PDG.G,{x:h?w.x:cm,y:h?cm:w.y},tol):null;if(g)sv=h?g.x:g.y}}
  const o=i?(h?t.a[0]:t.a[1]):(h?t.b[0]:t.b[1]),min=0.3/mpp;return i?Math.max(sv,o+min):Math.min(sv,o-min)}
function pdgVgMove(cx,cy,e){const D=PDG.vdrag,t=pdgVgSel(),p=pdgP();if(!D||!t||t.k!==D.k||!p)return;const v=PDG.tv,w=v.toWorld(cx,cy);const a0=v.toScreen(0,0),a1=v.toScreen(1,0);const z=Math.hypot(a1.x-a0.x,a1.y-a0.y)||1;
  const sv=pdgVgSnapS(t,D.i,w,e&&e.altKey?0:12/z,p.dxf.mpp);const h=t.d==='h';const q=(D.i?D.b:D.a).slice();q[h?0:1]=sv;if(D.i)D.b=q;else D.a=q;D.mv=true;v.tick()}
async function pdgVgUp(){const D=PDG.vdrag;if(!D)return;const t=pdgVgSel(),p=pdgP();const h=t&&t.d==='h';
  if(!D.mv||!t||t.k!==D.k||!p||!plAlEd(p)||(Math.abs(D.a[h?0:1]-t.a[h?0:1])<0.3&&Math.abs(D.b[h?0:1]-t.b[h?0:1])<0.3)){PDG.vdrag=null;if(PDG.tv)PDG.tv.tick();return}
  await pdgVgExtPut(p,t,[...D.a,...D.b]);PDG.vdrag=null;if(PDG.tv)PDG.tv.tick()}
/** guarda (o quita, con P = null) el largo ajustado de un tramo; reemplaza el ajuste anterior del mismo tramo. No toca `ok`. */
async function pdgVgExtPut(p,t,P){const F=palFix(p);const L=F.L.filter(f=>!(f.k==='vgExt'&&dxfVgAt(PDG.VG.T,f)===t));
  if(P)L.push({k:'vgExt',d:t.d,x:plr2(t.x),y:plr2(t.y),w:t.an,p:P.map(plr2),id:uid('fx'),by:me.email,byN:me.name||me.email,t:NOW()});
  await palSet(p,{fix:{rev:p.rev||1,L}},P?`Largo de la viga ajustado: ${pal2(Math.hypot(P[2]-P[0],P[3]-P[1])*p.dxf.mpp)} m.`:'La viga vuelve al largo que la app leyó.')}
/** toque en el plano: la viga visible más chica que contiene el punto */
function pdgVgTap(w,tol){if(!PDG.VG)return;let b=null,ba=Infinity;for(const t of PDG.VG.T){if(!pdgVgVis(t)||!dxfVgIn(t,w.x,w.y,tol))continue;const a=t.w*Math.hypot(t.b[0]-t.a[0],t.b[1]-t.a[1]);if(a<ba){ba=a;b=t}}
  /* Ctrl/Cmd/Mayús + clic, o el modo «Elegir varias»: suma o quita de la selección (la que estaba elegida sola entra primero) */
  if(PDG.vmod||PDG.vmm){if(!PDG.vm)PDG.vm=new Set();if(PDG.vs){PDG.vm.add(PDG.vs);PDG.vs=''}if(b){if(PDG.vm.has(b.k))PDG.vm.delete(b.k);else PDG.vm.add(b.k)}pdgRender();return}
  if(PDG.vm)PDG.vm.clear();PDG.vs=b?b.k:'';if(b&&PDG.grp&&PDG.grp!==b.g)PDG.grp='';pdgRender()}
function pdgVgGo(t){if(PDG.vm)PDG.vm.clear();PDG.vs=t?t.k:'';const v=PDG.tv;if(t&&v){const k=v.getView().k;v.setView({nx:t.x/v.W,ny:t.y/v.H,k:k>=3?k:5})}}
/** la dudosa que sigue a la elegida (en orden de lectura; da la vuelta); `skip`: sin contar esos tramos */
function pdgVgAfter(skip){const T=PDG.VG?PDG.VG.T:[];const i=T.findIndex(t=>t.k===PDG.vs);for(let j=1;j<=T.length;j++){const t=T[(Math.max(i,-1)+j)%T.length];if(t.st==='rev'&&!(skip&&skip.includes(t)))return t}return null}
/** guarda decisiones sobre tramos: k = 'vgSi' | 'vgNo' | 'vgSec' | '' (deshacer). Reemplaza la decisión anterior del mismo tramo. No toca `ok`. */
async function pdgVgPut(p,ts,k,extra,msg){const T=PDG.VG.T;const F=palFix(p);const who={by:me.email,byN:me.name||me.email,t:NOW()};const del=new Set();
  for(const f of F.L){if(!(k==='vgSec'?f.k==='vgSec':k==='vgVol'?f.k==='vgVol':(f.k==='vgSi'||f.k==='vgNo'||(!k&&f.k==='vgVol'))))continue;const t=dxfVgAt(T,f);if(t&&ts.includes(t))del.add(f.id)}
  if(k==='vgNo')for(const t of ts)if(t.fid)del.add(t.fid);   /* una viga trazada a mano que «no es viga» se quita */
  const L=F.L.filter(f=>!del.has(f.id));
  if(k)for(const t of ts){if(k==='vgNo'&&t.fid)continue;if(k==='vgSi'&&(t.man==='add'||(t.st==='ok'&&!t.man)))continue;L.push({k,d:t.d,x:plr2(t.x),y:plr2(t.y),w:t.an,...(extra||{}),id:uid('fx'),...who})}
  await palSet(p,{fix:{rev:p.rev||1,L}},msg)}
async function pdgVgClick(k,p,b){const ed=plAlEd(p);const VG=PDG.VG;if(!VG)return;const s=pdgVgSel();
  if(b&&PDG.box)PDG.box.focus();   /* tras tocar un botón, Enter y Supr vuelven a ser de la viga elegida (no del botón) */
  if(k==='vg:des'){PDG.vdes=!PDG.vdes;pdgRender();return}
  if(k==='vg:mm'){PDG.vmm=!PDG.vmm;if(!PDG.vmm&&PDG.vm)PDG.vm.clear();pdgRender();return}
  if(k==='vg:mx'){if(PDG.vm)PDG.vm.clear();pdgRender();return}
  if(k==='vg:mno'||k==='vg:msi'){if(!ed)return;const ts=pdgVgMulti();if(!ts.length)return;const si=k==='vg:msi';PDG.vm.clear();
    await pdgVgPut(p,ts,si?'vgSi':'vgNo',null,si?`${ts.length} aceptada(s) como viga.`:`${ts.length} descartada(s): no son vigas.`);pdgRender();return}
  if(k==='vg:next'){const t=pdgVgAfter();if(t)pdgVgGo(t);else toast('No quedan vigas por revisar.');pdgRender();return}
  if(!ed)return;
  if(k==='vg:si'||k==='vg:no'){if(!s)return;const nx=s.st==='rev'?pdgVgAfter([s]):null;await pdgVgPut(p,[s],k==='vg:si'?'vgSi':'vgNo',null,k==='vg:si'?'Aceptada como viga.':'Descartada: no es viga.');if(nx)pdgVgGo(nx);else if(k==='vg:no'&&!PDG.vdes)PDG.vs='';pdgRender();return}
  if(k==='vg:vol'||k==='vg:nvol'){if(!s)return;const v=k==='vg:vol'?1:0;const nx=v&&s.st==='rev'?pdgVgAfter([s]):null;await pdgVgPut(p,[s],'vgVol',{v},v?'Aceptada como viga en voladizo.':'Ya no cuenta como voladizo: queda con un extremo sin apoyo.');if(nx)pdgVgGo(nx);pdgRender();return}
  if(k==='vg:xrst'){if(!s)return;await pdgVgExtPut(p,s,null);return}
  if(k==='vg:rst'){if(!s)return;await pdgVgPut(p,[s],'',null,'Vuelve a lo que la app leyó.');return}
  if(k==='vg:sec'){if(!s)return;const v=await uiAsk({title:'Sección de la viga',text:`Ancho en el dibujo: ${pal2(s.an)} m. Escribe ancho × peralte en metros, como en el plano.`,input:{label:'b × h (p. ej. .25x.60)',required:true,value:s.sec?`${s.sec.b}x${s.sec.h||''}`:`${s.an}x`},ok:'Guardar'});if(!v)return;
    const m=/(\.?\d+(?:[.,]\d+)?)\s*[xX×*]\s*(\.?\d+(?:[.,]\d+)?)/.exec(String(v));const bb=m?dxfVgNum(m[1]):null,hh=m?dxfVgNum(m[2]):null;if(!(bb>0&&hh>0)){toast('Escribe la sección como .25x.60 (ancho × peralte, en metros).');return}
    await pdgVgPut(p,[s],'vgSec',{b:bb,h:hh},`Sección ${pal2(bb)} × ${pal2(hh)} m guardada.`);return}
  if(k==='vg:gsi'||k==='vg:gno'){const ts=VG.T.filter(t=>t.g===PDG.grp);if(!ts.length)return;const si=k==='vg:gsi';const nm=(PVG_G.find(x=>x[0]===PDG.grp)||[])[1]||'';
    if(!await uiAsk({title:si?`¿Aceptar las ${ts.length} como vigas?`:`¿Descartar las ${ts.length}?`,text:`Grupo «${nm}». Se puede deshacer una por una, o desde «Correcciones» en el paso 2.`,tone:si?'info':'warn',ok:si?'Aceptar todas':'Descartar todas'}))return;
    PDG.grp='';await pdgVgPut(p,ts,si?'vgSi':'vgNo',null,si?`${ts.length} aceptadas como vigas.`:`${ts.length} descartadas.`);return}
  if(k==='vg:add'){palTraceStart('vgAdd');return}
  if(k==='ok4'){const dg=pdgDg(p);if(!dg){toast('Primero confirma los datos generales (paso 1).');return}if(VG.T.some(t=>t.st==='rev')){toast('Todavía quedan vigas por revisar.');return}
    const n={};for(const t of VG.T)n[t.g]=(n[t.g]||0)+1;const tot=pdgVgTot(VG.T);await palSet(p,{'dg.vig':{by:me.email,byN:me.name||me.email,t:NOW(),n,m:Math.round(tot.m*100)/100,fx:pdgFxAll(p)}},'Vigas revisadas.')}}
/** teclado en el paso 4: Enter acepta, Supr descarta, → siguiente dudosa. Devuelve true si atendió la tecla */
function pdgVgKey(e){if(PDG.step!==4||PLM.on||e.ctrlKey||e.metaKey||e.altKey)return false;if(e.key==='Escape'&&pdgVgMulti().length&&!document.querySelector('#lqm .lqc,.uask')){e.preventDefault();PDG.vm.clear();pdgRender();return true}if(e.target.closest&&e.target.closest('input,textarea,select,button,[contenteditable]'))return false;if(document.querySelector('#lqm .lqc,.uask'))return false;
  const k=e.key==='Enter'?'vg:si':e.key==='Delete'?'vg:no':e.key==='ArrowRight'||e.key==='n'||e.key==='N'?'vg:next':'';if(!k)return false;const p=pdgP();if(!p)return false;
  if(pdgVgMulti().length&&k!=='vg:next'){e.preventDefault();pdgVgClick(k==='vg:si'?'vg:msi':'vg:mno',p,null);return true}
  const s=pdgVgSel();if(k==='vg:si'&&(!s||s.st==='ok'))return false;if(k==='vg:no'&&(!s||s.st==='no'))return false;e.preventDefault();pdgVgClick(k,p,null);return true}
/** viga por 4 puntos (trazada con Medir): las cuatro esquinas, en orden; el eje va por el lado más largo */
async function pdgVgAdd(p,P){const n=P.length/2;if(n<3){toast('Toca las cuatro esquinas de la viga.');return}const mpp=p.dxf.mpp;
  /* dirección: el lado más largo; el rectángulo que envuelve los puntos en esa dirección */
  let ux=1,uy=0,bl=0;for(let i=0;i<n;i++){const j=(i+1)%n;const dx=P[2*j]-P[2*i],dy=P[2*j+1]-P[2*i+1],l=Math.hypot(dx,dy);if(l>bl){bl=l;ux=dx/l;uy=dy/l}}
  if(Math.abs(uy)<0.02){ux=Math.sign(ux)||1;uy=0}else if(Math.abs(ux)<0.02){uy=Math.sign(uy)||1;ux=0}
  let s0=Infinity,s1=-Infinity,c0=Infinity,c1=-Infinity;for(let i=0;i<n;i++){const s=P[2*i]*ux+P[2*i+1]*uy,c=-P[2*i]*uy+P[2*i+1]*ux;if(s<s0)s0=s;if(s>s1)s1=s;if(c<c0)c0=c;if(c>c1)c1=c}
  const cm=(c0+c1)/2,w=Math.round((c1-c0)*mpp*100)/100,L=(s1-s0)*mpp;if(w<0.08||w>1.5||L<0.3){toast(`Eso no parece una viga (${pal2(w)} m de ancho por ${pal2(L)} m de largo). Toca sus cuatro esquinas.`);return}
  const pt=s=>[plr2(s*ux-cm*uy),plr2(s*uy+cm*ux)];const q=[...pt(s0),...pt(s1)];
  const v=await uiAsk({title:'Viga trazada',text:`${pal2(w)} m de ancho · ${pal2(L)} m de largo. Si conoces el peralte, escribe la sección; si no, déjala así.`,input:{label:'b × h (opcional)',required:false,value:`${w}x`},ok:'Agregar viga'});if(v==null||v===false)return;
  const m=/(\.?\d+(?:[.,]\d+)?)\s*[xX×*]\s*(\.?\d+(?:[.,]\d+)?)/.exec(String(v));const f={k:'vgAdd',p:q,w};if(m){const bb=dxfVgNum(m[1]),hh=dxfVgNum(m[2]);if(bb>0&&hh>0){f.b=bb;f.h=hh}}
  const F=palFix(p);await palSet(p,{fix:{rev:p.rev||1,L:[...F.L,{...f,id:uid('fx'),by:me.email,byN:me.name||me.email,t:NOW()}]}},'Viga agregada.')}
