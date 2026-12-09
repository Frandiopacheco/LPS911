"use strict";
/* Casco › Sectorización › «Sectorizar» (06-12-2026, decidido con el dueño: reemplaza a Frentes y Sectores dibujados a mano).

   Trabaja sobre la planta de estructuras digitalizada en Planos (`csDig` → `plDig`): no se dibuja, se eligen cortes.
   - Frente: un frente = toda la planta (contorno verificado al alistar, `plb.ctn`); «Partir en frentes» lo corta con una junta.
   - Sectores: la app los propone (`csaAuto`): por capacidad de vaciado del frente (m³/día) o por número de sectores, con juntas
     paralelas (verticales u horizontales en el plano), equilibrando concreto de losa y vigas, encofrado o ambos. Cada junta se busca
     cerca del corte ideal donde cruza las vigas en su tercio central y no pasa sobre columnas (`csaQ`).
   - Ajuste: arrastrar una junta (se pega a la mejor posición cercana) o ◀ ▶ de 25 cm.
   - Metrado: `csDigOver` pone en `csSzEval` el concreto y el encofrado medidos del plano para las partidas del catálogo que
     reconoce (`csaCatK`); el resto (acero, instalaciones) sigue por incidencia.
   Los datos son los mismos de antes (`cs_kfr.cE`, `cs_ksec` modo juntas + `auto {crit,n,dir,by}`), así «Aplicar a niveles», el Tren
   y Niveles no cambian. Sin planta digitalizada la vista lo dice y ofrece las herramientas de dibujo anteriores. */

const CSA={split:false,neu:false,redo:false,adj:false,snap:true,fh:[],fk:'',s2:-1,ck:false};   /* s2: segundo sector elegido con Ctrl+clic (para unir); ck: Ctrl apretado */
for(const ev of['keydown','keyup'])document.addEventListener(ev,e=>{CSA.ck=!!(e.ctrlKey||e.metaKey)},true);window.addEventListener('blur',()=>{CSA.ck=false});
/* ---------- partidas del catálogo ↔ metrado del plano ---------- */
function csaCatK(c){const u=String(c.und||'').toLowerCase().replace('3','³').replace('2','²').trim();const n=String(c.name||'').toLowerCase();const ver=/vertical|column|placa/.test(n);
  if(u==='m³')return ver?'vc':/losa|viga|horizontal|techo/.test(n)?'hc':'';
  if(u==='m²'){if(!/encofr/.test(n))return'';if(ver)return've';if(/1\.?\s*er\s+costado|primer costado/.test(n))return'f1';if(/2\.?\s*º?\s*costado|segundo costado/.test(n))return'f2';
    const los=/losa/.test(n),vig=/viga/.test(n);return los&&vig?'he':los?'le':vig?'vge':''}
  return''}
const csaQty=(m,k)=>k==='vc'?m.ver.conc:k==='hc'?m.hor:k==='ve'?m.ver.enc:k==='f1'?m.vig.fon+m.vig.cos:k==='f2'?m.vig.cos+m.los.enc:k==='he'?m.vig.enc+m.los.enc:k==='le'?m.los.enc:k==='vge'?m.vig.enc:0;
/** en `csSzEval`: metrado real por sector para las partidas reconocidas; devuelve el metrado del plano de cada sector (o null) */
function csDigOver(lam,sec,cats,met){const D=lam&&typeof csDig==='function'?csDig(lam):null;if(!D)return null;const M=sec.map(s=>csDigMet(D,csgFlat(s.P)));
  for(const c of cats){const k=csaCatK(c);if(k)met[c.id]=M.map(m=>Math.round(csaQty(m,k)*10)/10)}return M}

/* ---------- propuesta automática (puras: trabajan en px del plano) ---------- */
/** concreto y encofrado horizontales (losa + vigas) por franja de la cuadrícula a lo largo del avance, dentro del polígono P */
function csaProf(M,P,vert){const g=M.geo;const n=g&&g.W?(vert?g.W:g.H):0;const conc=new Float64Array(n),enc=new Float64Array(n),ar=new Float64Array(n);if(!n)return{conc,enc,ar,o:0,c:1,n:0};
  const ZI=[];for(const z of M.Z)if(z.st==='ok'&&z.tp==='los')ZI[z.i]=z;const ca=(g.c*M.mpp)*(g.c*M.mpp);const np=P.length/2;
  for(let j=0;j<g.H;j++){const y=g.y0+(j+.5)*g.c;const X=[];for(let i=0,k=np-1;i<np;k=i++){const yi=P[2*i+1],yk=P[2*k+1];if((yi>y)!==(yk>y))X.push(P[2*i]+(y-yi)*(P[2*k]-P[2*i])/(yk-yi))}X.sort((a,b)=>a-b);
    for(let q=0;q+1<X.length;q+=2){const a=Math.max(0,Math.ceil((X[q]-g.x0)/g.c-.5)),b=Math.min(g.W-1,Math.floor((X[q+1]-g.x0)/g.c-.5));for(let i=a;i<=b;i++){const z=ZI[g.zc[j*g.W+i]-1];if(!z)continue;const k=vert?i:j;enc[k]+=ca;ar[k]+=ca;if(z.h)conc[k]+=ca*z.h}}}
  const N=40;for(const t of M.T){if(t.st!=='ok'||!t.sec||!t.sec.h)continue;const vc=t.sec.b*t.sec.h*t.L/N,ve=(t.sec.b+2*Math.max(0,t.sec.h-M.e0))*t.L/N,va=t.sec.b*t.L/N;
    for(let i=0;i<N;i++){const s=(i+.5)/N,x=t.a[0]+(t.b[0]-t.a[0])*s,y=t.a[1]+(t.b[1]-t.a[1])*s;if(!dxfPip(P,x,y))continue;const k=Math.floor(((vert?x:y)-(vert?g.x0:g.y0))/g.c);if(k>=0&&k<n){conc[k]+=vc;enc[k]+=ve;ar[k]+=va}}}
  return{conc,enc,ar,o:vert?g.x0:g.y0,c:g.c,n}}
/** huecos dentro de un sector (m²): escaleras, ductos y vacíos de la planta digitalizada; no entran en el m² ni en el metrado. P en px de la lámina */
const CSAVD=new WeakMap();
function csaVoid(D,pts){const M=D.M,g=M.geo;if(!g||!g.W||!M.Z)return 0;let c=CSAVD.get(M);if(!c)CSAVD.set(M,c=new Map());const key=D.f+'|'+pts.join(',');if(c.has(key))return c.get(key);if(c.size>80)c.clear();
  const ZI=[];for(const z of M.Z)if(z.st==='ok'&&(z.tp==='esc'||z.tp==='duc'||z.tp==='vac'))ZI[z.i]=1;const P=pts.map(v=>v/D.f),np=P.length/2;const ca=(g.c*M.mpp)*(g.c*M.mpp);let a=0;
  for(let j=0;j<g.H;j++){const y=g.y0+(j+.5)*g.c;const X=[];for(let i=0,k=np-1;i<np;k=i++){const yi=P[2*i+1],yk=P[2*k+1];if((yi>y)!==(yk>y))X.push(P[2*i]+(y-yi)*(P[2*k]-P[2*i])/(yk-yi))}X.sort((p,q)=>p-q);
    for(let q=0;q+1<X.length;q+=2){/* extremo derecho exclusivo, como dxfCellsIn: una celda con el centro justo en el borde es de un solo lado */const i0=Math.max(0,Math.ceil((X[q]-g.x0)/g.c-.5)),i1=Math.min(g.W-1,Math.ceil((X[q+1]-g.x0)/g.c-.5)-1);for(let i=i0;i<=i1;i++)if(ZI[g.zc[j*g.W+i]-1])a+=ca}}
  c.set(key,a);return a}
/** calidad de una junta en la posición s: vigas que cruza en su tercio central (good), fuera de él (bad), columnas que pisa (apo)
    y vigas paralelas a menos de 2 veces su ancho, medido desde su cara (cer: E.060 6.4.5; sin sección se asume 25 cm) */
function csaQ(M,P,vert,s,rg,det){let good=0,bad=0,apo=0,cer=0,lg=0,lb=0,sd=0,vol=0;const F=det?[]:null;/* tolerancia: solo la precisión del dibujo (0,2 % de la luz ≈ 1 cm en 6 m). Antes 2 %: daba por buena una junta 10 cm fuera del tercio que la guía verde dibuja exacto */const e=0.002;const inR=v=>!rg||(v>=rg[0]&&v<=rg[1]);
  for(const t of M.T){if(t.st!=='ok'&&t.st!=='rev')continue;const a=vert?t.a[0]:t.a[1],b=vert?t.b[0]:t.b[1];if(Math.abs(b-a)<Math.abs(vert?t.b[1]-t.a[1]:t.b[0]-t.a[0])){   /* viga paralela a la junta: 6.4.5 */
      const u0=vert?t.a[1]:t.a[0],u1=vert?t.b[1]:t.b[0],ul=Math.min(u0,u1),uh=Math.max(u0,u1);if(rg&&(uh<rg[0]||ul>rg[1]))continue;const mx=(t.a[0]+t.b[0])/2,my=(t.a[1]+t.b[1])/2;if(P&&!dxfPip(P,mx,my))continue;
      const bw=((t.sec&&t.sec.b)||.25)/M.mpp;if(Math.abs(s-(a+b)/2)<2.5*bw-1e-6){cer++;if(F&&t.P)F.push(t.P)}continue}
    const lo=Math.min(a,b),hi=Math.max(a,b);if(s<=lo||s>=hi)continue;const r=(s-a)/(b-a);const x=t.a[0]+(t.b[0]-t.a[0])*r,y=t.a[1]+(t.b[1]-t.a[1])*r;if(P&&!dxfPip(P,x,y))continue;if(!inR(vert?y:x))continue;
    if(t.vol){vol++;if(F&&t.P)F.push(t.P);continue}   /* voladizo: no tiene tercio de cortante bajo */
    const q=(s-lo)/(hi-lo);if(q>=1/3-e&&q<=2/3+e)good++;else{bad++;if(F&&t.P)F.push(t.P)}}
  for(const A of M.A){if(A.cls!=='col'&&A.cls!=='pla')continue;let lo=Infinity,hi=-Infinity,cx=0,cy=0;const n=A.p.length/2;for(let i=0;i<n;i++){const v=A.p[2*i+(vert?0:1)];if(v<lo)lo=v;if(v>hi)hi=v;cx+=A.p[2*i];cy+=A.p[2*i+1]}
    if(s>lo&&s<hi&&inR(vert?cy/n:cx/n)&&(!P||dxfPip(P,cx/n,cy/n))){apo++;if(F)F.push(A.p)}}
  /* paños de losa que la junta corta (6.4.4 también nombra las losas): maciza, siempre; aligerada, solo si la junta corta las viguetas (paralela a ellas no corta ninguna) */
  if(M.Z&&M.geo&&M.geo.W)for(const z of M.Z){if(z.st!=='ok'||z.tp!=='los'||!z.bb)continue;const lo=z.bb[vert?0:1],hi=z.bb[vert?2:3];if(s<=lo||s>=hi)continue;
    const ua=Math.max(z.bb[vert?1:0],rg?rg[0]:-Infinity),ub=Math.min(z.bb[vert?3:2],rg?rg[1]:Infinity);if(ub<=ua)continue;let hit=0;for(let k=0;k<9;k++){const u=ua+(ub-ua)*(k+.5)/9;const x=vert?s:u,y=vert?u:s;if((!P||dxfPip(P,x,y))&&dxfLosaAt(M.geo,x,y)===z.i)hit++}
    if(hit<2)continue;if(!z.arm){sd++;continue}if(z.arm===(vert?'av':'ah'))continue;const q=(s-lo)/(hi-lo);if(q>=1/3-e&&q<=2/3+e)lg++;else{lb++;if(F)F.push([z.bb[0],z.bb[1],z.bb[2],z.bb[1],z.bb[2],z.bb[3],z.bb[0],z.bb[3]])}}
  const t=good+bad+apo+cer+lg+lb+vol;const viol=bad+apo+cer+lb+vol;return{good,bad,apo,cer,lg,lb,sd,vol,viol,F,q:t?(good+.5*lg-bad-.5*lb-2*apo-1.5*cer-1.5*vol)/t:0}}
/** tercios de las vigas y paños de losa que una junta (vertical u horizontal, en el rango rg) puede cortar: puntos donde se pega al arrastrarla
    (1/3, 1/2 y 2/3 de cada luz) y guías verdes con el tercio central. Coordenadas de la lámina (× D.f) */
function csaTer(D,P,vert,rg){const M=D.M,f=D.f,snap=[],guides=[];const r1=v=>Math.round(v*f*10)/10;const add=(lo,hi,u,dash)=>{const c1=lo+(hi-lo)/3,c3=lo+2*(hi-lo)/3;for(const c of[c1,(lo+hi)/2,c3])snap.push(vert?{x:r1(c),y:r1(u)}:{x:r1(u),y:r1(c)});
    guides.push({pts:vert?[r1(c1),r1(u),r1(c3),r1(u)]:[r1(u),r1(c1),r1(u),r1(c3)],c:'#16A34A',w:dash?3:6,op:.55,...(dash?{dash:'7 5'}:{})})};
  for(const t of M.T||[]){if((t.st!=='ok'&&t.st!=='rev')||t.vol)continue;const a=vert?t.a[0]:t.a[1],b=vert?t.b[0]:t.b[1],ua=vert?t.a[1]:t.a[0],ub=vert?t.b[1]:t.b[0];if(Math.abs(b-a)<Math.abs(ub-ua))continue;const u=(ua+ub)/2;if(rg&&(u<rg[0]||u>rg[1]))continue;
    if(P&&!dxfPip(P,(t.a[0]+t.b[0])/2,(t.a[1]+t.b[1])/2))continue;add(Math.min(a,b),Math.max(a,b),u,false)}
  for(const z of M.Z||[]){if(z.st!=='ok'||z.tp!=='los'||!z.bb||!z.arm||z.arm===(vert?'av':'ah'))continue;const lo=z.bb[vert?0:1],hi=z.bb[vert?2:3],u=(z.bb[vert?1:0]+z.bb[vert?3:2])/2;if(rg&&(z.bb[vert?3:2]<rg[0]||z.bb[vert?1:0]>rg[1]))continue;if(P&&!dxfPip(P,z.x,z.y))continue;add(lo,hi,u,true)}
  return{snap,guides}}
/** nota de una posición de junta: primero cumplir la norma (menos faltas), después la calidad */
const csaSc=q=>q.q-3*q.viol;
/** veredicto de una junta, el mismo en la pantalla y en el PDF: con paños sin tipo de losa (sd) no se puede decir «cumple» */
const csaVer=q=>q.viol?{t:'Consultar al proyectista',c:'no'}:q.sd?{t:'Revisión incompleta',c:'inc'}:{t:'Cumple 6.4.4 y 6.4.5',c:'si'};
/** N−1 cortes (px del plano) que reparten el peso en N partes parejas, cada uno corrido a la mejor posición cercana */
function csaW(pr,by){let tc=0,te=0;for(let i=0;i<pr.n;i++){tc+=pr.conc[i];te+=pr.enc[i]}const w=new Float64Array(pr.n);let tot=0;for(let i=0;i<pr.n;i++){w[i]=by==='conc'?pr.conc[i]:by==='enc'?pr.enc[i]:by==='area'?pr.ar[i]:(tc?pr.conc[i]/tc:0)+(te?pr.enc[i]/te:0);tot+=w[i]}return{w,tot}}
function csaCuts(M,P,vert,N,by,pr0){const pr=pr0||csaProf(M,P,vert);if(!pr.n||N<2)return{cuts:[],pr};const{w,tot}=csaW(pr,by);let i0=-1,i1=-1;for(let i=0;i<pr.n;i++)if(w[i]>0){if(i0<0)i0=i;i1=i}
  if(!(tot>0))return{cuts:[],pr};const win=Math.max(4,Math.round(.4*(i1-i0+1)/N));const cuts=[];let acc=0,i=i0,prev=i0;
  for(let k=1;k<N;k++){const tgt=tot*k/N;while(i<=i1&&acc+w[i]<tgt){acc+=w[i];i++}const ideal=i;let best=ideal,bs=-1e9;
    for(let c=Math.max(prev+4,ideal-win);c<=Math.min(i1-3,ideal+win);c+=2){const sc=csaSc(csaQ(M,P,vert,pr.o+c*pr.c))-.35*Math.abs(c-ideal)/win;if(sc>bs){bs=sc;best=c}}
    if(best<=prev)best=Math.min(i1,prev+4);cuts.push(pr.o+best*pr.c);prev=best}
  return{cuts,pr}}
/** concreto horizontal de cada tramo entre cortes (para la capacidad de vaciado) */
function csaLoads(pr,cuts){const L=new Array(cuts.length+1).fill(0);for(let i=0;i<pr.n;i++){const s=pr.o+(i+.5)*pr.c;let k=0;while(k<cuts.length&&s>cuts[k])k++;L[k]+=pr.conc[i]}return L}
/** recorta el polígono (plano, px) a lo ≤ coordenada ≤ hi en el eje ax (0 = x, 1 = y) */
function csaClip(P,ax,lo,hi){const half=(Q,c,keepGE)=>{const out=[];const n=Q.length/2;for(let i=0;i<n;i++){const k=(i+1)%n;const a=[Q[2*i],Q[2*i+1]],b=[Q[2*k],Q[2*k+1]];const ia=keepGE?a[ax]>=c:a[ax]<=c,ib=keepGE?b[ax]>=c:b[ax]<=c;
      if(ia)out.push(a[0],a[1]);if(ia!==ib){const t=(c-a[ax])/(b[ax]-a[ax]);out.push(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)}}return out};
  let Q=P;if(isFinite(lo))Q=half(Q,lo,true);if(isFinite(hi)&&Q.length>=6)Q=half(Q,hi,false);return Q}
/** propuesta completa: {bands:[{lo,hi,cuts}], bc (cortes entre franjas), mainV, N, max, tot}. crit 'cap': el menor N cuyo sector más
    cargado no pasa de `vac` m³; 'area': N = área en planta ÷ `am` m²; 'n': N dado. dir 'b' (ambos sentidos): con 4 sectores o más, dos
    franjas a lo largo del lado mayor y cada una partida por juntas perpendiculares. */
function csaAuto(M,P,o){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(let i=0;i+1<P.length;i+=2){x0=Math.min(x0,P[i]);x1=Math.max(x1,P[i]);y0=Math.min(y0,P[i+1]);y1=Math.max(y1,P[i+1])}
  const mainV=o.dir==='b'?(x1-x0>=y1-y0):o.dir!=='h';const pr=csaProf(M,P,mainV);if(!pr.n)return null;let tot=0,totA=0;for(let i=0;i<pr.n;i++){tot+=pr.conc[i];totA+=pr.ar[i]}
  const one=N=>{const c=csaCuts(M,P,mainV,N,o.by,pr).cuts;return{bands:[{lo:-Infinity,hi:Infinity,cuts:c}],bc:[],mainV,N:c.length+1,max:Math.max(...csaLoads(pr,c)),tot,totA}};
  const run=N=>{if(o.dir!=='b'||N<4)return one(N);const bc=csaCuts(M,P,!mainV,2,o.by).cuts;if(!bc.length)return one(N);const lim=[-Infinity,...bc,Infinity];const B=[];
    for(let r=0;r+1<lim.length;r++){const Pr=csaClip(P,mainV?1:0,lim[r],lim[r+1]);if(Pr.length<6)continue;const p=csaProf(M,Pr,mainV);const w=csaW(p,o.by).tot;if(w>0)B.push({lo:lim[r],hi:lim[r+1],Pr,p,w,n:1})}
    if(B.length<2)return one(N);const W=B.reduce((a,b)=>a+b.w,0);for(const b of B)b.n=Math.max(1,Math.round(N*b.w/W));
    let sum=B.reduce((a,b)=>a+b.n,0);while(sum>N){const b=B.filter(x=>x.n>1).sort((p,q)=>p.w/p.n-q.w/q.n)[0];if(!b)break;b.n--;sum--}while(sum<N){const b=B.slice().sort((p,q)=>q.w/q.n-p.w/p.n)[0];b.n++;sum++}
    /* mismas juntas en todas las franjas cuando llevan el mismo número de sectores: la junta sigue de largo (menos encuentros en T) */
    const same=B.every(b=>b.n===B[0].n)&&B[0].n>1?csaCuts(M,P,mainV,B[0].n,o.by,pr).cuts:null;
    let mx=0,n=0;const bands=B.map(b=>{const c=same&&same.length===b.n-1?same:csaCuts(M,b.Pr,mainV,b.n,o.by,b.p).cuts;mx=Math.max(mx,...csaLoads(b.p,c));n+=c.length+1;return{lo:b.lo,hi:b.hi,cuts:c}});return{bands,bc,mainV,N:n,max:mx,tot,totA}};
  if(o.crit==='cap'&&o.vac>0){let N=Math.max(1,Math.ceil(tot/o.vac-1e-9)),R=run(N);for(let k=0;k<10&&R.max>o.vac*1.001;k++)R=run(++N);return R}
  if(o.crit==='area'&&o.am>0)return run(Math.max(1,Math.min(40,Math.round(totA/o.am))));
  return run(Math.max(1,Math.min(40,Math.round(+o.n)||1)))}

/* ---------- pantalla ---------- */
const csaHasDg=l=>{const p=l&&l.plb&&typeof PLB!=='undefined'&&PLB.get(l.plb.id);return!!(p&&p.dxf&&typeof pdgDg==='function'&&pdgDg(p))};
/** contexto de la vista: frente, NIVEL (el del selector de piso de arriba si el frente llega a él), contorno del frente en ese nivel, lámina y planta digitalizada */
function csaCtx(){const f=csSzFr();const API=window.__plano;const LV=f?csFrLv(f):niveles();const C0=csFrC(f,'E');let ref='';
  if(f&&LV.some(p=>p.id===U.piso))ref=U.piso;else if(C0&&C0.ref)ref=C0.ref;
  else{const W=LV.map(p=>({p,l:csLamOf(p.id,'E')})).filter(x=>x.l);const mine=W.find(x=>x.p.id===U.piso);const d=(mine&&csaHasDg(mine.l)&&mine)||W.find(x=>csaHasDg(x.l))||mine||W[0];ref=d?d.p.id:(LV.find(p=>p.id===U.piso)||LV[0]||{}).id||''}
  const fk=(f?f.id:'')+'|'+ref;if(CSA.fk!==fk){if(CSZ.dirty)csSzSave(true);CSA.fk=fk;CSA.fh=[]}   /* otro frente u otro nivel: se guarda lo pendiente y el deshacer del contorno empieza de cero */
  CSZ.lv=ref;const C=csFrCL(f,ref);const lam=ref?((C&&C.vista&&API&&API.LAM&&API.LAM.get(C.vista))||csLamOf(ref,'E')):null;
  return{f,C,ref,lam,D:lam&&typeof csDig==='function'?csDig(lam):null}}
/** lo que hay que guardar en el frente para poner su contorno en el nivel pid */
const csaCpatch=(f,pid,vista,pts)=>!f.cE||!f.cE.ref||f.cE.ref===pid?{cE:{ref:pid,vista,pts}}:{cL:{...(f.cL||{}),[pid]:{vista,pts}}};
/** cambia el contorno del frente dejando cómo estaba para Ctrl+Z (`re`: después se volvieron a proponer los sectores) */
function csaFset(f,patch,re){CSA.fh.push({fr:f.id,cE:f.cE?clone(f.cE):null,cL:f.cL?clone(f.cL):null,h:CSZ.hist.length,re:!!re});if(CSA.fh.length>40)CSA.fh.shift();csFrSet(patch)}
/** Ctrl+Z de Sectorizar: lo último que se hizo, sea mover una junta o cambiar el contorno del frente */
function csaUndo(){const t=CSA.fh[CSA.fh.length-1];const f=csSzFr();if(!csEd())return false;
  if(t&&f&&t.fr===f.id&&CSZ.hist.length<=t.h+(t.re?1:0)){CSA.fh.pop();if(t.re&&CSZ.hist.length>t.h)csSzUndo();const FV=firebase.firestore.FieldValue;KFR.set(f.id,{...f,cE:t.cE||undefined,cL:t.cL||undefined});
    fcol('kfr').doc(f.id).update({cE:t.cE||FV.delete(),cL:t.cL||FV.delete()}).catch(e=>toast('No se pudo deshacer: '+(e&&e.code||e)));CSZ.sel=null;csSzDraw();return true}
  if(CSZ.hist.length)return csSzUndo();toast('No hay nada que deshacer.');return false}
/** puntos del plano a los que se pega una cara del frente al moverla: esquinas de columnas, placas y vigas, y el contorno de la planta */
const CSASN=new WeakMap();
function csaSnapPts(D){let c=CSASN.get(D.M);if(c&&c.f===D.f)return c.P;const P=[];const add=A=>{for(let i=0;i+1<A.length;i+=2)P.push({x:A[i]*D.f,y:A[i+1]*D.f})};for(const a of D.M.A)add(a.p);for(const t of D.M.T)if(t.P)add(t.P);if(D.M.ctn&&Array.isArray(D.M.ctn.P))add(D.M.ctn.P);CSASN.set(D.M,{f:D.f,P});return P}
/** niveles del frente que ya tienen su contorno (para copiar) */
const csaSrcs=(f,pid)=>csFrLv(f).filter(p=>p.id!==pid&&csFrCL(f,p.id)&&csFrCL(f,p.id).pts);
/** copia al nivel que se ve el contorno y las juntas de otro nivel, llevados de una lámina a la otra por los ejes del mismo nombre */
async function csaCopy(src,q){const X=csaCtx(),f=X.f;if(!f||!csEd()||src===X.ref)return false;const API=window.__plano;const Cs=csFrCL(f,src);if(!Cs||!Cs.pts)return false;const Ls=(Cs.vista&&API.LAM.get(Cs.vista))||csLamOf(src,'E');const sp=S.pis.get(src),dp=S.pis.get(X.ref);
  /* q: copia a varios niveles, sin preguntar; un nivel sin plano propio usa el del nivel de origen (planta típica) */
  const lamT=X.lam||(q?Ls:null);if(!lamT)return false;
  let T=null,how='';if(Ls&&Ls.id===lamT.id)T={a:1,b:0,e:0,f:0};else{T=Ls&&typeof csDxfAl==='function'?csDxfAl(Ls,lamT):null;if(!T){const a=csScale(Ls).mpp,b=csScale(lamT).mpp;T={a:a>0&&b>0?a/b:1,b:0,e:0,f:0};how=' No se pudieron alinear las dos plantas por sus ejes: quedó en la misma posición de la hoja; ajusta las caras del frente.'}}
  if(!q&&X.C&&X.C.pts){const ok=await uiAsk({title:`Copiar de ${sp?sp.name:'otro nivel'}`,text:`${f.name} ya tiene contorno${CSZ.v&&(CSZ.v.jun||[]).length?' y sectores':''} en ${dp?dp.name:'este nivel'}. Se reemplazan por los de ${sp?sp.name:'el otro nivel'}.`,note:'Lo ya aplicado al Tren no cambia hasta que pulses «Aplicar a este nivel».',ok:'Reemplazar',cancel:'Volver',tone:'warn'});if(!ok)return}
  const mv=A=>{const o=[];for(let i=0;i+1<A.length;i+=2){const q=csAp(T,{x:A[i],y:A[i+1]});o.push(Math.round(q.x*10)/10,Math.round(q.y*10)/10)}return o};
  const k=f.cE&&f.cE.ref&&f.cE.ref!==src?src:'';const L=[...KSEC.values()].filter(v=>v.fr===f.id&&(v.grp||'E')==='E'&&(v.lv||'')===k).sort((a,b)=>(a.t0||a.t||0)-(b.t0||b.t||0));const sv=csSzNorm(L.find(x=>x.ap)||L[L.length-1]||null);
  if(CSZ.dirty)csSzSave(true);csaFset(f,csaCpatch(f,X.ref,lamT.id,mv(Cs.pts)));CSZ.lv=X.ref;const f2=csSzFr();CSZ.v=null;CSZ.vid='';
  /* el origen con un solo sector (sin juntas) o sin alternativa también reemplaza: antes el destino se quedaba con sus juntas viejas; y los nombres propios (nm) viajan */
  const sj=sv&&sv.mode!=='f'?(sv.jun||[]):null;const has=sj?!!csSzCur(f2):false;
  if(!sv){if(csSzCur(f2)&&CSZ.v&&CSZ.v.mode!=='f'&&(CSZ.v.jun||[]).length)csSzEdit(x=>{x.jun=[];x.ord=null;x.nm=null})}
  else if(sj&&(sj.length||has)){if(!has){csSzNew(f2);CSZ.v.n='Copia de '+(sp?sp.name:'otro nivel')}csSzEdit(x=>{x.mode='j';x.shp=[];x.jun=sj.map(mv);x.ord=sv.ord||null;x.rev=!!sv.rev;x.nm=sv.nm?clone(sv.nm):null;if(sv.auto)x.auto={...sv.auto};if(sv.met)x.met=clone(sv.met);if(sv.ritmo)x.ritmo=sv.ritmo})}
  csSzDraw();if(!q)toast(`Copiado de ${sp?sp.name:'otro nivel'}: revísalo y pulsa «Aplicar a este nivel».`+how);return{how}}
/** Copiar a varios niveles (07-12-2026, pedido del dueño): los sectores ya aplicados del nivel que se ve pasan, de una vez, a los niveles del frente
    que todavía no tienen contorno ni sectores (los que ya tienen no se tocan). Por cada nivel: lo mismo que «Copiar de otro nivel…» + «Aplicar a este nivel». */
function csaEmptyLv(f,src){return csFrLv(f).filter(p=>p.id!==src&&!isZG(p)&&!(csFrCL(f,p.id)&&csFrCL(f,p.id).pts)&&!ctSecs(p.id,'E',f.id).length)}
async function csaCopyMany(){const X=csaCtx(),f=X.f;if(!f||!csEd()||!X.C||!X.C.pts)return;const src=X.ref,sp=S.pis.get(src);
  if(!ctSecs(src,'E',f.id).length){toast('Primero pulsa «Aplicar a este nivel»: se copian los sectores ya aplicados.');return}
  const T=csaEmptyLv(f,src);if(!T.length){toast('Todos los demás niveles de este frente ya tienen sectores. Para cambiar uno, ábrelo y usa «Copiar de otro nivel…».');return}
  const has=csFrLv(f).filter(p=>p.id!==src&&!isZG(p)&&!T.includes(p)),noLam=T.filter(p=>!csLamOf(p.id,'E'));
  const ok=await uiAsk({title:`Copiar los sectores de ${sp?sp.name:'este nivel'} a ${T.length} nivel${T.length>1?'es':''}`,text:`${f.name}: ${T.map(p=>p.name).join(', ')}.`,
    list:['Cada nivel recibe el mismo contorno, las mismas juntas y los mismos nombres de sector; después puedes ajustar cualquiera.',has.length?`No se tocan los que ya tienen sectores: ${has.map(p=>p.name).join(', ')}.`:'',noLam.length?`Sin plano de estructura propio (usan el de ${sp?sp.name:'este nivel'}): ${noLam.map(p=>p.name).join(', ')}.`:''],
    note:'Lo ya programado no cambia.',ok:'Copiar',cancel:'Volver'});if(!ok)return;
  if(CSZ.dirty)csSzSave(true);const piso0=U.piso;let n=0;const fail=[];
  for(const p of T){U.piso=p.id;csaCtx();const r=await csaCopy(src,true);if(!r){fail.push(p.name);continue}const f2=csSzFr();if(!CSZ.v&&!csSzCur(f2))csSzNew(f2);await csSzApply(p.id,true);if(ctSecs(p.id,'E',f.id).length)n++;else fail.push(p.name)}
  U.piso=piso0;CSZ.v=null;CSZ.vid='';csaCtx();csSzDraw();
  toast(`Sectores copiados a ${n} nivel${n===1?'':'es'}.`+(fail.length?` No se pudo en: ${fail.join(', ')}.`:'')+' Ya puedes proyectar el tren a esos niveles (Lookahead › Tren › ⇡ Proyectar).')}
function csaCopyPop(btn){const X=csaCtx();if(!X.f)return;const L=csaSrcs(X.f,X.ref);if(!L.length){toast('Ningún otro nivel de este frente tiene sectores todavía.');return}const H={};L.forEach((p,i)=>{H['c'+i]=()=>csaCopy(p.id)});
  openPop(btn,L.map((p,i)=>`<button data-do="c${i}">${esc(p.name)}</button>`).join(''),H)}
const csaVert=j=>Math.abs(j[2]-j[0])<=Math.abs(j[3]-j[1]);
/* qué se reparte parejo ya no se elige (06-12-2026): lo da el criterio. Por vaciado → concreto de techo; por área → área; N.º de sectores → concreto y encofrado */
const csaBy=c=>c==='cap'?'conc':c==='area'?'area':'amb';
function csaOpt(v,f,C){const o=csaOpt0(v,f,C);o.by=csaBy(o.crit);return o}
function csaOpt0(v,f,C){const a=(v&&v.auto)||{};const bb=C&&C.pts?csgBB(csUnflat(C.pts)):{w:1,h:0};
  return{am:a.am>0?+a.am:200,crit:['n','cap','area'].includes(a.crit)?a.crit:(f&&f.vac>0?'cap':'n'),n:a.n>0?+a.n:((v&&v.jun)||[]).length?v.jun.length+1:4,dir:['h','v','b'].includes(a.dir)?a.dir:(bb.w>=bb.h?'v':'h'),by:['conc','enc','amb','area'].includes(a.by)?a.by:'amb'}}
const csaJun=(D,C,vert,s)=>{const bb=csgBB(csUnflat(C.pts));const c=Math.round(s*D.f*10)/10;return vert?[c,bb.y-2,c,bb.y+bb.h+2]:[bb.x-2,c,bb.x+bb.w+2,c]};
/** mueve la junta i a la coordenada c (lámina) sin cambiar su largo; las juntas perpendiculares que terminaban en ella la siguen */
function csaMove(J,i,c){const j=J[i],vt=csaVert(j),old=vt?j[0]:j[1];c=Math.round(c*10)/10;return J.map((q,k)=>{if(k===i)return vt?[c,j[1],c,j[3]]:[j[0],c,j[2],c];if(csaVert(q)===vt)return q;const n=q.slice();
    if(vt){if(Math.abs(n[0]-old)<3)n[0]=c;if(Math.abs(n[2]-old)<3)n[2]=c}else{if(Math.abs(n[1]-old)<3)n[1]=c;if(Math.abs(n[3]-old)<3)n[3]=c}return n})}
const csaRg=(j,f)=>{const vt=csaVert(j);const a=(vt?j[1]:j[0])/f,b=(vt?j[3]:j[2])/f;return[Math.min(a,b),Math.max(a,b)]};
/** propone (o vuelve a proponer) los sectores del frente con las opciones dadas */
function csaPropose(chg){const X=csaCtx(),f=X.f,C=X.C,D=X.D;if(!f||!C||!C.pts||!D||!csEd())return;if(!CSZ.v||CSZ.v.fr!==f.id)csSzCur(f);const o={...csaOpt(CSZ.v,f,C),...(chg||{})};o.by=csaBy(o.crit);
  if(o.crit==='cap'&&!(f.vac>0)){if(!CSZ.v||CSZ.v.fr!==f.id){csSzNew(f);CSZ.v.n='Propuesta'}csSzEdit(x=>{x.auto={crit:'cap',n:o.n,dir:o.dir,by:o.by,am:o.am}});toast('Escribe la capacidad de vaciado del frente (m³/día).');return}
  const R=csaAuto(D.M,C.pts.map(v=>v/D.f),{...o,vac:+f.vac||0});if(R&&o.crit==='area'&&!(R.totA>0)){toast('La planta no tiene losas digitalizadas dentro del frente.');return}if(!R){toast('La planta no tiene losas ni vigas digitalizadas dentro del frente.');return}
  /* juntas en la lámina: primero las que separan franjas (de lado a lado), luego las de cada franja (solo dentro de ella) */
  const bb=csgBB(csUnflat(C.pts)),mv=R.mainV,r1=x=>Math.round(x*10)/10;const jun=R.bc.map(s=>csaJun(D,C,!mv,s));
  for(const b of R.bands){const lo=isFinite(b.lo)?r1(b.lo*D.f):(mv?bb.y:bb.x)-2,hi=isFinite(b.hi)?r1(b.hi*D.f):(mv?bb.y+bb.h:bb.x+bb.w)+2;for(const s of b.cuts){const c=r1(s*D.f);jun.push(mv?[c,lo,c,hi]:[lo,c,hi,c])}}
  if(!CSZ.v||CSZ.v.fr!==f.id){csSzNew(f);CSZ.v.n='Propuesta'}
  /* orden del tren con franjas: ida por la primera y vuelta por la segunda */
  let ord=null;if(R.bc.length){const L=csSzSectors({...CSZ.v,mode:'j',jun,ord:null,rev:false},f).map((q,i)=>{const c=csgCen(q.P);const t=(mv?c.y:c.x)/D.f;let r=0;while(r<R.bc.length&&t>R.bc[r])r++;return{i,r,u:mv?c.x:c.y}});
    L.sort((p,q)=>p.r-q.r||(p.r%2?q.u-p.u:p.u-q.u));ord=L.map(x=>x.i)}
  CSZ.sel=null;csSzEdit(x=>{if((x.jun||[]).length!==jun.length)x.nm=null;x.mode='j';x.shp=[];x.jun=jun;x.ord=ord;x.rev=false;x.auto={crit:o.crit,n:R.N,dir:o.dir,by:o.by,am:o.am}});
  if(o.crit==='cap'&&R.max>f.vac*1.001)toast(`No se encontró un reparto donde cada vaciado quepa en ${f.vac} m³/día: revisa las juntas.`)}
/** parte en dos solo el sector i: una junta nueva a lo ancho de su lado mayor, donde equilibra sus dos mitades y cumple mejor la norma; llega hasta los bordes de ese sector */
function csaCut(i){const X=csaCtx(),f=X.f,C=X.C,D=X.D,v=CSZ.v;if(!f||!C||!C.pts||!D||!v||!csEd())return;const S=csSzSectors(v,f)[i];if(!S)return;const o=csaOpt(v,f,C);
  const P=csgFlat(S.P).map(q=>q/D.f);const bb=csgBB(S.P);const one=vt=>{const c=csaCuts(D.M,P,vt,2,o.by).cuts[0];if(c==null)return null;const s=c*D.f;const Q=S.P,n=Q.length;const X=[];
    for(let k=0;k<n;k++){const a=Q[k],b=Q[(k+1)%n];const a0=vt?a.x:a.y,b0=vt?b.x:b.y;if((a0>s)!==(b0>s)){const t=(s-a0)/(b0-a0);X.push(vt?a.y+(b.y-a.y)*t:a.x+(b.x-a.x)*t)}}X.sort((p,q)=>p-q);
    let m=null,len=0;for(let k=0;k+1<X.length;k+=2)if(X[k+1]-X[k]>len){len=X[k+1]-X[k];m=(X[k]+X[k+1])/2}if(m==null||len<8)return null;
    return csgSnap(csUnflat(C.pts),v.jun||[],vt?{x:s,y:m-3}:{x:m-3,y:s},vt?{x:s,y:m+3}:{x:m+3,y:s})};
  const vt=bb.w>=bb.h;const j=one(vt)||one(!vt);if(!j){toast('No se encontró dónde partir este sector: traza la junta moviendo una existente.');return}
  const n0=csSzSectors(v,f).length;if(csSzSectors({...v,mode:'j',jun:[...(v.jun||[]),j]},f).length!==n0+1){toast('La junta nueva no parte solo ese sector: prueba moviendo una junta.');return}
  CSZ.sel={k:'j',i:(v.jun||[]).length};csSzEdit(x=>{x.mode='j';x.jun=[...(x.jun||[]),j];x.ord=null;x.nm=null;if(x.auto)x.auto={...x.auto,crit:'n',n:n0+1}});toast('Sector partido en dos. Arrastra la barra de la junta nueva para afinarla.')}
/** une dos sectores vecinos: quita la junta que los separa; si esa junta sigue de largo y separa a otros, quita solo el tramo entre los dos */
function csaJoin(i,k){const X=csaCtx(),f=X.f,v=CSZ.v;if(!f||!v||!csEd())return;const L=csSzSectors(v,f),A=L[i],B=L[k];if(!A||!B||i===k)return;const J=v.jun||[];
  const ar=P=>{let a=0;for(let q=0,j=P.length-1;q<P.length;j=q++)a+=P[j].x*P[q].y-P[q].x*P[j].y;return Math.abs(a)/2};const tgt=ar(A.P)+ar(B.P);
  /* el polígono que queda tiene que ser la unión de ESOS dos (contiene un punto interior de cada uno), no cualquiera con la misma área:
     con cuatro cuadrantes iguales, elegir dos en diagonal unía otro par */
  const pin=(P,p)=>{let c=false;for(let q=0,j=P.length-1;q<P.length;j=q++){const a=P[q],b=P[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(p.y-a.y)*(b.x-a.x)/(b.y-a.y))c=!c}return c};
  const mid=P=>{let x=0,y=0;P.forEach(p=>{x+=p.x;y+=p.y});const c={x:x/P.length,y:y/P.length};if(pin(P,c))return c;for(let q=0;q<P.length;q++){const a=P[q],b=P[(q+1)%P.length],d=P[(q+2)%P.length];const t={x:(a.x+b.x+d.x)/3,y:(a.y+b.y+d.y)/3};if(pin(P,t))return t}return c};const cA=mid(A.P),cB=mid(B.P);
  const ok=NJ=>{const R=csSzSectors({...v,mode:'j',jun:NJ,ord:null,nm:null},f);return R.length===L.length-1&&R.some(r=>Math.abs(ar(r.P)-tgt)<tgt*.004+2&&pin(r.P,cA)&&pin(r.P,cB))};
  const go=NJ=>{CSZ.sel=null;CSA.s2=-1;csSzEdit(x=>{x.mode='j';x.jun=NJ;x.ord=null;x.nm=null;if(x.auto)x.auto={...x.auto,crit:'n',n:L.length-1}});toast(`${A.n} y ${B.n} ahora son un solo sector.`)};
  const a=csgBB(A.P),b=csgBB(B.P);
  for(let q=0;q<J.length;q++){const j=J[q];const rest=J.filter((_,z)=>z!==q);if(ok(rest)){go(rest);return}const vt=csaVert(j);if(Math.abs(vt?j[0]-j[2]:j[1]-j[3])>.5)continue;
    const u0=Math.max(vt?a.y:a.x,vt?b.y:b.x),u1=Math.min(vt?a.y+a.h:a.x+a.w,vt?b.y+b.h:b.x+b.w);if(u1-u0<2)continue;const lo=Math.min(vt?j[1]:j[0],vt?j[3]:j[2]),hi=Math.max(vt?j[1]:j[0],vt?j[3]:j[2]);const parts=[];
    if(u0-lo>2)parts.push(vt?[j[0],lo,j[0],u0]:[lo,j[1],u0,j[1]]);if(hi-u1>2)parts.push(vt?[j[0],u1,j[0],hi]:[u1,j[1],hi,j[1]]);if(!parts.length)continue;const NJ=[...J.slice(0,q),...parts,...J.slice(q+1)];if(ok(NJ)){go(NJ);return}}
  toast('Esos dos sectores no comparten una junta: solo se unen sectores vecinos.')}
/** primer frente: toda la planta, con el contorno verificado al alistar */
async function csaStart(){const X=csaCtx();if(!X.D||!X.lam||!csEd())return;const ct=X.D.M.ctn;if(!ct||!Array.isArray(ct.P)||ct.P.length<6){toast('La planta no tiene contorno verificado: márcalo en Planos › Alistar.');return}
  const P=niveles();const id=uid('fr');const d={name:'Frente A',code:'A',color:CS_FRCOL[0],from:(P[0]||{}).id||'',to:(P[P.length-1]||{}).id||'',order:0,cua:{},by:me.email,t:NOW(),cE:{ref:X.ref,vista:X.lam.id,pts:ct.P.map(v=>Math.round(v*X.D.f*10)/10)}};
  try{await fcol('kfr').doc(id).set(d)}catch(e){toast('No se pudo crear: '+(e&&e.code||e));return}KFR.set(id,{...d,id});CSZ.fr=id;CSZ.v=null;CSZ.vid='';csSzDraw();toast('Frente A creado con toda la planta')}
/** parte el frente elegido en dos con una junta: el pedazo mayor sigue siendo el frente, el otro es un frente nuevo */
async function csaSplit(a,b){const X=csaCtx(),f=X.f,C=X.C;if(!f||!C||!C.pts||!csEd())return;const CP=csUnflat(C.pts);const j=csgSnap(CP,[],a,b);if(!j){toast('La junta tiene que cruzar el frente.');return}
  const L=csgPieces(CP,[j]).filter(P=>P.length>=3).sort((p,q)=>csPolyA(q)-csPolyA(p));if(L.length!==2){toast('Esa junta no parte el frente en dos.');return}
  const all=csFrs();const used=new Set(all.map(x=>String(x.code||'').toUpperCase()));let c='B';for(const ch of'ABCDEFGHIJ')if(!used.has(ch)){c=ch;break}const id=uid('fr');
  const d={name:'Frente '+c,code:c,color:CS_FRCOL[all.length%CS_FRCOL.length],from:f.from||'',to:f.to||'',order:all.length,cua:{},vac:f.vac??null,by:me.email,t:NOW(),cE:{ref:C.ref,vista:C.vista,pts:csgFlat(L[1])}};
  try{await fcol('kfr').doc(id).set(d)}catch(e){toast('No se pudo crear: '+(e&&e.code||e));return}KFR.set(id,{...d,id});
  if(CSZ.v&&CSZ.v.fr===f.id&&(CSZ.v.jun||[]).length){CSZ.sel=null;csSzEdit(x=>{x.jun=[];x.ord=null})}
  csFrSet(csaCpatch(f,C.ref,C.vista,csgFlat(L[0])));toast(`${d.name} creado: propón los sectores de cada frente`)}
/** frente nuevo con el rectángulo dibujado sobre la planta (mismos niveles y capacidad que el frente elegido) */
async function csaNew(pts){const X=csaCtx(),f=X.f;if(!X.lam||!X.ref||!csEd()||!Array.isArray(pts)||pts.length<6){csaDraw();return}
  const all=csFrs(),P=niveles();const used=new Set(all.map(x=>String(x.code||'').toUpperCase()));let c='A';for(const ch of'ABCDEFGHIJ')if(!used.has(ch)){c=ch;break}const id=uid('fr');
  const d={name:'Frente '+c,code:c,color:CS_FRCOL[all.length%CS_FRCOL.length],from:(f&&f.from)||(P[0]||{}).id||'',to:(f&&f.to)||(P[P.length-1]||{}).id||'',order:all.length,cua:{},vac:f?f.vac??null:null,by:me.email,t:NOW(),cE:{ref:X.ref,vista:X.lam.id,pts:pts.map(v=>Math.round(v*10)/10)}};
  try{await fcol('kfr').doc(id).set(d)}catch(e){toast('No se pudo crear: '+(e&&e.code||e));csaDraw();return}KFR.set(id,{...d,id});CSZ.fr=id;CSZ.v=null;CSZ.vid='';CSZ.sel=null;csSzDraw();toast(`${d.name} creado: ajusta sus caras y propón sus sectores`)}

function csaDraw(){CSZ.fg='E';const ed=csEd(),dis=ed?'':' disabled';const X=csaCtx(),f=X.f,C=X.C,lam=X.lam,D=X.D;const host=document.getElementById('csszmap'),hint=document.getElementById('csszhint');const API=window.__plano;
  const old='';   /* las pantallas antiguas (dibujar a mano, Niveles) ya no se ofrecen: 06-12-2026, pedido del dueño */const chips=()=>csFrs().map(x=>`<button type="button" class="ib${x.id===CSZ.fr?' on':''}" data-cszf="${esc(x.id)}"><i class="csdot" style="--c:${esc(x.color||'#888')}"></i>${esc(x.name)}</button>`).join('');const empty=h=>{csSet('csszh',csFrs().length?`<div class="csszr">${chips()}</div>`:'');csSet('csszside','');csSet('csszf','');csSet('csszsc','');host.innerHTML=`<div class="kemp">${h}</div>`;host._v=null;host._fk='';host._img='';hint.hidden=true};
  if(!API||!API.ambMap){empty('Cargando el plano…');return}
  /* la lista de planos (PLB) solo se abría al pasar por Planos o Configuración: entrando directo a Sectorización, la planta digitalizada «no existía» */
  if(typeof plSub==='function')plSub();if(typeof canPla==='function'&&canPla()&&!plbReady){empty('Cargando los planos del proyecto…');return}
  /* plantas de estructuras ya digitalizadas en Planos que este nivel todavía no usa: se ofrecen para vincularlas aquí mismo */
  const lv=S.pis.get(X.ref);const DGs=typeof PLB!=='undefined'&&typeof pdgDg==='function'?[...PLB.values()].filter(x=>!x.arch&&!x.eto&&x.dxf&&x.disc==='EST'&&pdgDg(x)&&(typeof plUsable!=='function'||plUsable(x))).sort((a,b)=>String(a.cod).localeCompare(b.cod,'es',{numeric:true})):[];
  const use=ed&&lv&&DGs.length?`<p><b>Plantas ya digitalizadas en Planos:</b> ${DGs.map(x=>`<button type="button" class="ib pri" data-csa="use:${esc(x.id)}:${esc(lv.id)}"${CSA.busy?' disabled':''}>Usar ${esc(x.cod)} en ${esc(lv.name)}</button>`).join(' ')}</p><p class="mu">La planta queda como lámina de encofrado de ese nivel (elige otro nivel en el selector de arriba si no es ese).</p>`:'';
  if(!lam){empty(use||'Ningún nivel tiene todavía su planta de encofrado. Vincúlala en Configuración › Casco › Niveles.');return}
  const p=lam.plb&&typeof PLB!=='undefined'?PLB.get(lam.plb.id):null;
  if(!D){const why=!p||!p.dxf?'La planta de este nivel no es un plano DXF.':!csaHasDg(lam)?(p.dg&&p.dg.rev!==(p.rev||1)?`La planta ${esc(p.cod)} tiene una revisión nueva (rev. ${p.rev||1}) sin digitalizar: lo digitalizado es de la rev. ${esc(p.dg.rev)}. Ábrela en Digitalizar para pasarla a la revisión nueva.`:`La planta ${esc(p.cod)} todavía no está digitalizada.`):(lam.plb.rev||p.rev||1)!==(p.rev||1)?`La lámina del nivel quedó en una revisión anterior de ${esc(p.cod)}: vincula la vigente en Configuración › Casco › Niveles.`:'Cargando la planta digitalizada…';const ger=p&&p.dxf&&csaHasDg(lam)&&typeof plGeoErr==='function'?plGeoErr(plSpecOf(p)):'';
    const go=p&&p.dxf&&typeof pdgCan==='function'&&pdgCan(p,plSpecOf(p))?` <button type="button" class="ib pri" data-csz="digopen" data-plb="${esc(p.id)}">Abrir Digitalizar</button>`:'';
    if(ger){empty(`<p><b>No se pudo cargar la planta ${esc(p.cod)}: ${esc(ger)}</b></p><p class="mu">Revisa tu conexión y vuelve a intentar.</p><p><button type="button" class="ib pri" data-csa="georetry">Reintentar</button> ${old}</p>`);return}
    if(f&&C&&C.ref&&p&&p.dxf&&(csaHasDg(lam)||p.dg)){empty(`<p><b>${why}</b></p><p>${go} ${old}</p>`);return}   /* el frente está sobre una planta digitalizada que aún carga (o quedó en otra revisión): no es «sin digitalizar» */
    if(f&&C&&C.ref){/* el frente ya tiene contorno sobre otra planta (sin digitalizar): se dice cuál y se ofrece pasarlo a una digitalizada */
      const dl=csFrLv(f).find(q=>csaHasDg(csLamOf(q.id,'E')));const dp=dl&&PLB.get(csLamOf(dl.id,'E').plb.id);
      empty(`<p><b>${esc(f.name)} tiene su contorno en ${esc(lv?lv.name:'otro nivel')}${p?` (planta ${esc(p.cod)})`:''}, que no está digitalizada.</b></p>${ed&&dl?`<p><button type="button" class="ib pri" data-csa="moveref">Pasar ${esc(f.name)} a ${esc(dl.name)} (planta ${esc(dp?dp.cod:'')}, digitalizada)</button></p><p class="mu">Su contorno actual se quita; lo vuelves a definir sobre la planta digitalizada.</p>`:''}<p>${go} ${old}</p>`);return}
    empty(`<p><b>${why}</b></p>${use}<p>Con la planta digitalizada en Planos (apoyos, vigas y losas) la app propone los sectores y calcula su concreto y encofrado.${go}</p><p>${old}</p>`);return}
  const v=f&&C&&C.pts?csSzCur(f):null;const E=v?csSzEval(v,f):null;const o=csaOpt(v,f,C);const J=v&&v.mode!=='f'?(v.jun||[]):[];const n2=x=>(+x||0).toLocaleString('es-PE',{minimumFractionDigits:1,maximumFractionDigits:1});
  if(!CSZ.sel||CSZ.sel.k!=='s'||!E||!E.sec[CSA.s2]||CSA.s2===CSZ.sel.i)CSA.s2=-1;
  const selJ=ed&&!CSA.split&&!CSA.neu&&!CSA.adj&&CSZ.sel&&CSZ.sel.k==='j'&&J[CSZ.sel.i]?CSZ.sel.i:-1;const adjOn=ed&&!CSA.split&&!CSA.neu&&selJ<0&&f&&C&&C.pts&&C.ref===X.ref&&(CSA.adj||!(E&&E.n));
  const lbl=CSA.lbl||(o.crit==='area'?'a':'c');   /* qué número lleva cada sector en el plano: lo elige el usuario; si no, sigue al criterio */
  const frA=x=>{const c=csFrCL(x,X.ref);if(!c||!c.pts||c.ref!==X.ref)return null;const m=csDigMet(D,c.pts);return m?m.los.a+m.vig.fon:null};const n0=x=>Math.round(x).toLocaleString('es-PE');
  /* cabecera */
  csSet('csszh',`<div class="csszr">${csFrs().map(x=>{const a=frA(x);return`<button type="button" class="ib${x.id===CSZ.fr?' on':''}" data-cszf="${esc(x.id)}"${a!=null?` title="Área efectiva de losa y vigas en este nivel, sin escaleras, ductos ni vacíos"`:''}><i class="csdot" style="--c:${esc(x.color||'#888')}"></i>${esc(x.name)}${a!=null?` <span class="csfra">${n0(a)} m²</span>`:''}</button>`}).join('')}
    ${ed?`<button type="button" class="ib${CSA.neu&&!CSA.redo?' on':''}" data-csa="neu" title="Frente nuevo: dibuja su contorno con un rectángulo o punto a punto">＋ Frente</button>`:''}${ed&&f&&C&&C.pts?`<button type="button" class="ib${CSA.redo?' on':''}" data-csa="redo" title="Vuelve a trazar el contorno de este frente punto a punto (para dejar fuera una escalera, un ducto, una esquina)">✎ Redibujar</button>`:''}${f&&C&&C.pts&&ed&&E&&E.n?`<button type="button" class="ib${CSA.adj?' on':''}" data-csa="adj" title="Mueve las caras del frente para agrandarlo o achicarlo; los sectores se vuelven a proponer">⤢ Ajustar frente</button>`:''}
    ${f&&ed&&csaSrcs(f,X.ref).length?`<button type="button" class="ib" data-csa="copy" title="Trae a este nivel el contorno y las juntas de otro nivel del frente; después los ajustas">⧉ Copiar de otro nivel…</button>`:''}
    ${f&&C&&C.pts&&ed?`<button type="button" class="ib${CSA.split?' on':''}" data-csa="split" title="Dos toques sobre la planta: la junta parte este frente en dos (torres, bloques separados por junta)">✂ Partir en frentes</button>`:''}
    ${ed&&E&&E.n&&CSZ.sel&&CSZ.sel.k==='s'&&E.sec[CSZ.sel.i]&&!CSA.split&&!CSA.neu&&!CSA.adj?CSA.s2>=0?`<button type="button" class="ib pri" data-csa="join" title="Quita la junta entre los dos sectores elegidos">⊕ Unir ${esc(E.sec[CSZ.sel.i].n)} y ${esc(E.sec[CSA.s2].n)}</button>`:`<button type="button" class="ib pri" data-csa="cut:${CSZ.sel.i}" title="Agrega una junta solo dentro de este sector, donde sus dos mitades quedan parejas">✂ Partir ${esc(E.sec[CSZ.sel.i].n)} en 2</button>`:''}${ed&&f?`<button type="button" class="ib" data-csa="undo"${CSZ.hist.length||CSA.fh.length?'':' disabled'} title="Ctrl+Z">↶ Deshacer</button>`:''}${selJ>=0?`<label class="cssml" title="Mientras arrastras la junta, se pega al inicio, al centro y al final del tercio central de cada viga y paño de losa que cruza (las marcas verdes). Con Alt, o sin esta casilla, queda libre"><input type="checkbox" data-csa="snap"${CSA.snap?' checked':''}> Pegar a los tercios</label>`:''}${adjOn||CSA.neu?`<label class="cssml" title="Al mover una cara del frente o dibujar su contorno, se pega a las esquinas de columnas, placas y vigas y al contorno de la planta"><input type="checkbox" data-csa="snap"${CSA.snap?' checked':''}> Pegar al plano</label>${D.M.ctn?'<button type="button" class="ib" data-csa="lvctn" title="El frente vuelve a cubrir toda la planta (su contorno verificado en Planos)">↺ Toda la planta</button>':''}`:''}<span class="mu" id="csszsv"></span><span style="flex:1"></span><span class="mu"><b>${esc((S.pis.get(X.ref)||{}).name||'')}</b> · ${esc(p.cod)} rev. ${p.rev||1} · planta digitalizada</span></div>`);
  csSet('csszsc',csScaleBadge(lam));
  /* panel */
  let side='';
  if(!f)side=`<div class="csfsec"><p><b>Primero, el frente de trabajo.</b> Un frente avanza con su propio tren y sus cuadrillas. Se empieza con uno que cubre toda la planta; si la obra tiene torres o bloques separados por junta, después lo partes.</p>${ed?'<button type="button" class="ib pri" data-csa="start">Empezar: un frente con toda la planta</button>':''}</div>`+csDigSec(null,lam,null,X.ref).replace('El frente aún no tiene contorno: esto','Esto');
  else if(!C||!C.pts)side=`<div class="csfsec"><p><b>${esc(f.name)} todavía no tiene sectores en ${esc((S.pis.get(X.ref)||{}).name||'este nivel')}.</b></p><p class="mu">Cada nivel tiene sus propios sectores. Puedes traerlos de otro nivel y ajustarlos, o empezar con toda la planta.</p><p>${ed&&csaSrcs(f,X.ref).length?'<button type="button" class="ib pri" data-csa="copy">Copiar de otro nivel…</button> ':''}${ed&&D.M.ctn?'<button type="button" class="ib" data-csa="lvctn">Usar el contorno de la planta</button>':''}</p></div>`;
  else{const seg=(k,L)=>`<span class="seg" role="group">${L.map(([val,t,tt])=>`<button type="button" data-csa="${k}:${val}" class="${o[k]===val?'on':''}"${tt?` title="${tt}"`:''}${dis}>${t}</button>`).join('')}</span>`;
    const arS=m=>m.los.a+m.vig.fon;const W=E&&E.dig?E.dig.map(m=>o.by==='conc'?m.hor:o.by==='enc'?m.vig.enc+m.los.enc:o.by==='area'?arS(m):0):[];if(E&&E.dig&&o.by==='amb'){const tc=E.dig.reduce((s,m)=>s+m.hor,0),te=E.dig.reduce((s,m)=>s+m.vig.enc+m.los.enc,0);E.dig.forEach((m,i)=>{W[i]=(tc?m.hor/tc:0)+(te?(m.vig.enc+m.los.enc)/te:0)})}
    const avg=W.length?W.reduce((a,b)=>a+b,0)/W.length:0;const dev=W.map(x=>avg?(x-avg)/avg:0);const pc=x=>(x>=0?'+':'')+Math.round(x*100)+' %';const selS=CSZ.sel&&CSZ.sel.k==='s'?CSZ.sel.i:-1,selJ=CSZ.sel&&CSZ.sel.k==='j'?CSZ.sel.i:-1;
    const P=C.pts.map(x=>x/D.f);
    side=`<div class="csfsec"><div class="csfsh"><b>Propuesta de sectores</b><span class="mu">${esc(f.name)}</span></div>
      <div class="csaop"><label>Criterio</label>${seg('crit',[['cap','Por vaciado','El menor número de sectores donde cada vaciado de losa y vigas cabe en la capacidad diaria'],['area','Por área','Sectores de un área en planta parecida a la que indiques (losa y vigas)'],['n','N.º de sectores','Tú dices cuántos; la app los equilibra']])}
        ${o.crit==='cap'?`<label class="cssml">Capacidad <input class="tin csain" type="number" min="0" step="any" data-csa="vac" value="${f.vac??''}" placeholder="m³/día"${dis}> m³/día</label>`:o.crit==='area'?`<label class="cssml">Área por sector <input class="tin csain" type="number" min="10" step="10" data-csa="am" value="${o.am}"${dis}> m²</label>`:`<label class="cssml">Sectores <input class="tin csain" type="number" min="1" max="40" step="1" data-csa="n" value="${o.n}"${dis}></label>`}</div>
      <div class="csaop"><label>Juntas</label>${seg('dir',[['v','┃ Verticales','El tren avanza de izquierda a derecha en el plano'],['h','━ Horizontales','El tren avanza de arriba hacia abajo en el plano'],['b','╋ Ambas','Dos franjas a lo largo del lado mayor, cada una con sus juntas: el tren va por una y vuelve por la otra (con 4 sectores o más)']])}${v&&ed&&J.length?'<button type="button" class="ib" data-csz="rev" title="Invierte el orden del tren">⇄ Invertir orden</button>':''}</div>
      <p class="mu csfemp" id="csaby">Reparte parejo ${o.by==='conc'?'el concreto de techo':o.by==='area'?'el área':'el concreto y el encofrado de techo'}.</p>
      ${ed?`<button type="button" class="ib${v&&J.length?'':' pri'}" data-csa="prop">${v&&(J.length||v.auto)?'Proponer de nuevo':'Proponer sectores'}</button>${v&&J.length?' <span class="note">Vuelve a calcular las juntas (pierdes los ajustes a mano; hay Deshacer).</span>':''}`:''}</div>`;
    const vAvg=E&&E.dig&&E.n>1?E.dig.reduce((s,m)=>s+m.ver.conc,0)/E.n:0;const vHi=m=>vAvg>0&&m.ver.conc>vAvg*1.5&&m.ver.conc-vAvg>1;
    /* balance de la alternativa: diferencia entre el sector más cargado y el más liviano, sobre el promedio */
    const spr=g=>{const A=E.dig.map(g);const a=A.reduce((x,y)=>x+y,0)/A.length;return a>0?(Math.max(...A)-Math.min(...A))/a:null};const bch=(t,x,tt)=>x==null?'':`<span title="${tt}">${t} <span class="csbal ${csBalCls(x/2)}">${Math.round(x*100)} %</span></span>`;
    const bal=E&&E.dig&&E.n>1?`<p class="mu csfemp" id="csabal">Diferencia entre el sector más cargado y el más liviano: ${[bch('techo',spr(m=>m.hor),'Concreto de losa y vigas'),bch('encofrado',spr(m=>m.vig.enc+m.los.enc),'Encofrado de losa y vigas'),bch('verticales',spr(m=>m.ver.conc),'Concreto de columnas y placas')].filter(Boolean).join(' · ')}</p>`:'';
    const VD=E&&E.dig?E.sec.map(q=>csaVoid(D,csgFlat(q.P))):[];
    if(E&&E.dig){side+=`<div class="csfsec"><div class="csfsh"><b>Sectores</b><span class="mu">${E.n} · del plano</span></div><div class="csaop"><label>Ver en el plano</label><span class="seg" role="group" id="csalbl">${[['a','m²','Área efectiva de losa y vigas'],['c','m³ techo','Concreto de losa y vigas: lo que se vacía junto'],['e','Encofrado','Encofrado de losa y vigas'],['v','m³ vert.','Concreto de columnas y placas']].map(([k,t,tt])=>`<button type="button" data-csa="lbl:${k}" class="${lbl===k?'on':''}" title="${tt}">${t}</button>`).join('')}</span></div>${bal}<table class="t csfst cstab"><thead><tr><th></th><th>Sector</th><th class="n" title="Área efectiva en planta: losa y vigas, sin escaleras, ductos ni vacíos">m²</th><th class="n" title="Escaleras, ductos y vacíos dentro del sector: ya están descontados del m² y del metrado">Huecos</th><th class="n" title="Concreto de columnas y placas">m³ vert.</th><th class="n" title="Concreto de losa y vigas: lo que se vacía junto">m³ techo</th><th class="n" title="Encofrado de losa y vigas">Encof.</th><th class="n">Bal.</th></tr></thead><tbody>
        ${E.sec.map((s,i)=>i).sort((a,b)=>csCodeCmp(E.sec[a].n,E.sec[b].n)||a-b).map(i=>{const s=E.sec[i];const m=E.dig[i];const vh=vHi(m);const over=f.vac>0&&m.hor>f.vac*1.001;return`<tr class="${i===selS||i===CSA.s2?'on':''}" data-cszs="${i}"><td><i class="csdot" style="--c:${CS_SCOL[i%CS_SCOL.length]}"></i></td><td><b>${esc(s.n)}</b>${ed?` <button type="button" class="ab" data-csa="ren:${i}" title="Cambiar el nombre del sector" aria-label="Cambiar el nombre de ${esc(s.n)}">✎</button>`:''}</td><td class="n">${n2(arS(m))}</td><td class="n mu">${VD[i]>0.05?n2(VD[i]):'—'}</td><td class="n${vh?' csszbad':''}"${vh?` title="Bastante más columnas y placas que el promedio de los sectores"`:''}>${n2(m.ver.conc)}</td><td class="n${over?' csszbad':''}"${over?` title="Pasa la capacidad de vaciado (${f.vac} m³/día)"`:''}>${n2(m.hor)}</td><td class="n">${n2(m.vig.enc+m.los.enc)}</td><td class="n">${E.n>1?`<span class="csbal ${csBalCls(dev[i])}">${pc(dev[i])}</span>`:''}</td></tr>`}).join('')}</tbody>
        <tfoot><tr><th></th><th>Total</th><th class="n">${n2(E.dig.reduce((s,m)=>s+arS(m),0))}</th><th class="n">${n2(VD.reduce((a,b)=>a+b,0))}</th><th class="n">${n2(E.dig.reduce((s,m)=>s+m.ver.conc,0))}</th><th class="n">${n2(E.dig.reduce((s,m)=>s+m.hor,0))}</th><th class="n">${n2(E.dig.reduce((s,m)=>s+m.vig.enc+m.los.enc,0))}</th><th></th></tr></tfoot></table>${(()=>{const L=E.sec.filter((s,i)=>vHi(E.dig[i])).map(s=>esc(s.n));return L.length?`<p class="mu csfemp"><b>${L.join(', ')}</b> ${L.length>1?'tienen':'tiene'} bastante más columnas y placas que el promedio (más de 1,5 veces): su encofrado y acero vertical pueden no cerrar en el ciclo. Mueve una junta o refuerza la cuadrilla de verticales en ${L.length>1?'esos sectores':'ese sector'}.</p>`:''})()}</div>`;
      if(J.length){const QJ=J.map(j=>{const vt=csaVert(j);return csaQ(D.M,P,vt,(vt?j[0]:j[1])/D.f,csaRg(j,D.f))});const nSd=Math.max(0,...QJ.map(q=>q.sd));
        side+=`<div class="csfsec"><div class="csfsh"><b>Juntas</b><span class="mu">E.060 6.4.4 (tercio central) y 6.4.5</span></div><table class="t csfst cstab"><tbody>${J.map((j,i)=>{const q=QJ[i];const st=q.apo||q.vol||q.bad>q.good?'bad':q.viol?'warn':'good';
        const d=[q.good+q.bad?`${q.good} de ${q.good+q.bad} viga(s) en su tercio central`:'no cruza vigas',q.lg+q.lb?`${q.lg} de ${q.lg+q.lb} paño(s) de losa en su tercio`:'',q.apo?`<b>pisa ${q.apo} columna(s) o placa(s)</b>`:'',q.cer?`<b title="E.060 6.4.5: la junta va a no menos de 2 veces el ancho de la viga que cruza, medido desde su cara">muy cerca de ${q.cer} viga(s) paralela(s)</b>`:'',q.vol?`<b title="Un voladizo no tiene zona de cortante bajo: se vacía con el tramo del que nace">corta ${q.vol} voladizo(s)</b>`:'',q.sd?`${q.sd} paño(s) sin tipo de losa`:''].filter(Boolean).join(' · ');
        return`<tr class="${i===selJ?'on':''}" data-csaj="${i}"><td><i class="csszd ${st}"></i></td><td><b>J${i+1}</b></td><td><b class="csaver ${csaVer(q).c}">${csaVer(q).t}</b><br><span class="mu">${d}</span></td>${ed?`<td class="csszmv c"><button type="button" class="ab" data-csa="jm:${i}:-1" title="Mover 25 cm" aria-label="Mover la junta ${i+1} hacia atrás">◀</button><button type="button" class="ab" data-csa="jm:${i}:1" title="Mover 25 cm" aria-label="Mover la junta ${i+1} hacia adelante">▶</button><button type="button" class="ab" data-csa="jx:${i}" title="Quitar la junta: los dos sectores se unen" aria-label="Quitar la junta ${i+1}">×</button></td>`:''}</tr>`}).join('')}</tbody></table>
        ${QJ.some(q=>q.viol)?'<p class="mu csfemp">La norma vigente no prevé excepciones al tercio central: una junta que no cumple se consulta con el proyectista. Toca la junta para ver en rojo lo que incumple.</p>':''}${nSd?`<p class="mu csfemp" id="csasd"><b>Falta decir si la losa es maciza o aligerada</b> en paños que cruzan las juntas: sin eso no se revisa su tercio. ${typeof pdgCan==='function'&&pdgCan(p,plSpecOf(p))?`<button type="button" class="ib" data-csz="digopen" data-plb="${esc(p.id)}">Indicarlo en Digitalizar</button>`:'Se indica en Planos › Digitalizar › Losas y huecos.'}</p>`:''}</div>`}
      side+=csSemTable(E);
      const real=E.cats.filter(c=>csaCatK(c));
      side+=`<details class="csfsec" data-cszo="met"${CSZ.om?' open':''}><summary><b>Por partida</b><span class="mu">metrado de cada sector</span></summary><div class="tscroll"><table class="t csmet"><thead><tr><th>Partida</th>${E.sec.map(s=>`<th>${esc(s.n)}</th>`).join('')}<th>Origen</th></tr></thead><tbody>${E.cats.map(c=>`<tr><td>${esc(c.name)} <span class="mu">${esc(c.und)}</span></td>${E.sec.map((_,i)=>`<td class="mono">${E.met[c.id][i]||'—'}</td>`).join('')}<td class="mu">${csaCatK(c)?'del plano':c.rat>0?'incidencia × área':'sin dato'}</td></tr>`).join('')}</tbody></table></div><p class="note">${real.length} partida(s) salen del plano digitalizado. El acero y las instalaciones siguen por incidencia (Configuración › Casco) hasta que se detallen en Metrados.</p></details>`}
    side+=csDigSec(f,lam,C,X.ref);
    const cats=csCats('E').filter(c=>c.rend>0);const cua=f.cua||{};const L=niveles();
    side+=`<details class="csfsec" data-cszo="fr"${CSA.ofr?' open':''}><summary><b>Datos y cuadrillas de ${esc(f.name)}</b></summary><div class="csgf"><label>Nombre<input data-csfr="name" value="${esc(f.name||'')}"${dis}></label><label>Letra de sus sectores<input data-csfr="code" value="${esc(f.code||'')}" maxlength="3"${dis}></label>
      <label>Desde<select data-csfr="from"${dis}>${L.map(q=>`<option value="${q.id}"${q.id===f.from?' selected':''}>${esc(q.name)}</option>`).join('')}</select></label><label>Hasta<select data-csfr="to"${dis}>${L.map(q=>`<option value="${q.id}"${q.id===f.to?' selected':''}>${esc(q.name)}</option>`).join('')}</select></label>
      <label>Color<input type="color" data-csfr="color" value="${esc(f.color||'#1D9E75')}"${dis}></label></div>
      ${cats.length?`<table class="t csfst"><thead><tr><th>Partida</th><th>Rend.</th><th title="Personas que este frente tiene para la partida">Personas</th></tr></thead><tbody>${cats.map(c=>`<tr><td>${esc(c.name)}</td><td class="mono mu">${c.rend} ${esc(c.und||'')}</td><td><input class="ci csn" type="number" min="0" step="1" data-csfc="${esc(c.id)}" value="${cua[c.id]??''}" aria-label="Personas de ${esc(c.name)}"${dis}></td></tr>`).join('')}</tbody></table>`:''}
      ${ed?'<button type="button" class="ib" data-csz="frdel">Eliminar el frente</button>':''}</details>`}
  csSet('csszside',side);
  csSet('csszf',`<span id="csatip" class="mu csatip"></span>${v&&v.ap?'<span class="mu">Sectorización vigente de este nivel</span>':''}${f&&C&&C.pts?'<button type="button" class="ib" data-csa="exp" title="Descarga la sectorización de este nivel en PDF o DXF">⬇ Exportar…</button>':''}${ed&&f&&v&&v.ap&&csaEmptyLv(f,X.ref).length?`<button type="button" class="ib" data-csa="many" title="Lleva estos sectores a los niveles del frente que todavía no tienen (planta típica)">⧉ Copiar a los demás niveles…</button>`:''}${ed&&E&&E.n?'<button type="button" class="ib pri" data-csa="apply">Aplicar a este nivel…</button>':''}`);
  document.getElementById('csszb').classList.remove('noside');
  /* plano */
  const shapes=[];for(const x of csFrs()){const c=csFrCL(x,X.ref);if(c&&c.pts&&c.ref===X.ref&&(x.id!==CSZ.fr||!E||!E.n||CSA.adj))shapes.push({id:'f:'+x.id,kind:'s',pts:c.pts,c:x.color||'#888',label:x.name+(frA(x)!=null?` · ${n0(frA(x))} m²`:''),sel:x.id===CSZ.fr})}
  if(E&&!CSA.adj)E.sec.forEach((s,i)=>shapes.push({id:'s'+i,kind:'a',pts:csgFlat(s.P),c:CS_SCOL[i%CS_SCOL.length],label:s.n+(E.dig?(lbl==='a'?` · ${n2(E.dig[i].los.a+E.dig[i].vig.fon)} m²`:lbl==='e'?` · ${n2(E.dig[i].vig.enc+E.dig[i].los.enc)} m² enc.`:lbl==='v'?` · ${n2(E.dig[i].ver.conc)} m³ vert.`:` · ${n2(E.dig[i].hor)} m³`):''),sel:(CSZ.sel&&CSZ.sel.k==='s'&&CSZ.sel.i===i)||CSA.s2===i,op:.26,sop:.45}));
  if(selJ>=0&&C&&C.pts){const j=J[selJ],vt=csaVert(j);(csaQ(D.M,C.pts.map(x=>x/D.f),vt,(vt?j[0]:j[1])/D.f,csaRg(j,D.f),true).F||[]).forEach((Q,k)=>shapes.push({id:'x'+k,kind:'a',pts:Q.map(v=>Math.round(v*D.f*10)/10),c:'#D32F2F',label:'⚠',op:.4,sop:.4}))}
  const ter=selJ>=0&&C&&C.pts?csaTer(D,C.pts.map(x=>x/D.f),csaVert(J[selJ]),csaRg(J[selJ],D.f)):null;
  const lines=J.map((j,i)=>({id:'j'+i,pts:j,c:'#111',sel:CSZ.sel&&CSZ.sel.k==='j'&&CSZ.sel.i===i}));
  const om={pid:X.ref,vista:lam.id,shapes,lines,canUp:false,paths:csDigPaths(D),snapPts:ter?(CSA.snap?ter.snap:null):(adjOn||CSA.neu)&&CSA.snap?csaSnapPts(D):null,guides:ter?ter.guides:null,draw:CSA.neu==='rect'&&ed?'rect':(CSA.neu==='poly'||CSA.split)&&ed?'poly':null,tmp:CSA.split||CSA.neu==='poly'?CSZ.tmp:null,ortho:true,edit:selJ>=0?{pts:J[selJ],faces:true}:adjOn?{pts:C.pts,faces:true}:null,
    onDrawn:pts=>{CSA.neu=false;csaNew(pts)},
    onEdit:pts=>{if(selJ<0){/* contorno del frente: se guarda y, si ya tenía sectores, se vuelven a proponer con las mismas opciones */const had=!!(CSZ.v&&CSZ.v.fr===f.id&&(CSZ.v.jun||[]).length);csaFset(f,csaCpatch(f,X.ref,C.vista||lam.id,pts),had);if(had)csaPropose();return}const i=selJ,vt=csaVert(J[i]);const Q=csUnflat(pts);const s0=(vt?(Q[0].x+Q[1].x)/2:(Q[0].y+Q[1].y)/2)/D.f;const best=s0;   /* la junta queda donde se suelta: mientras se arrastra ya se pegó a un tercio (o.snapPts), salvo con Alt o sin la casilla */
      csSzEdit(x=>{x.jun=csaMove(x.jun,i,best*D.f)})},
    onPoly:pt=>{CSZ.tmp=[...CSZ.tmp,pt];if(CSA.split&&CSZ.tmp.length===2){const[a,b]=CSZ.tmp;CSZ.tmp=[];CSA.split=false;csaSplit(a,b);return}csaDraw()},onPolyClose:()=>{const T=CSZ.tmp;CSZ.tmp=[];if(CSA.neu==='poly'&&T.length>=3){const pts=csgFlat(T).map(v=>Math.round(v*10)/10);const redo=CSA.redo;CSA.neu=false;CSA.redo=false;
        if(redo&&f){const had=!!(C&&CSZ.v&&CSZ.v.fr===f.id&&(CSZ.v.jun||[]).length);csaFset(f,csaCpatch(f,X.ref,(C&&C.vista)||lam.id,pts),had);if(had)csaPropose()}else csaNew(pts);return}csaDraw()},
    onPick:(hit,w)=>{const z=host._v&&host._v.z||1;let best=-1,bd=14/z;J.forEach((j,i)=>{const d=csgDS(w,{x:j[0],y:j[1]},{x:j[2],y:j[3]});if(d<bd){bd=d;best=i}});
      if(best>=0)CSZ.sel={k:'j',i:best};else if(hit&&/^s\d+$/.test(hit)){const i=+hit.slice(1);if(CSA.ck&&CSZ.sel&&CSZ.sel.k==='s'&&CSZ.sel.i!==i)CSA.s2=i;else{CSZ.sel={k:'s',i};CSA.s2=-1}}else if(hit&&hit.startsWith('f:')&&hit.slice(2)!==CSZ.fr){if(CSZ.dirty)csSzSave(true);CSZ.fr=hit.slice(2);CSZ.v=null;CSZ.vid='';CSZ.sel=null}else CSZ.sel=null;csaDraw()}};
  API.ambMap(host,om);if(host._img!==lam.id){host._img=lam.id;API.imgURL(lam,'f').then(()=>{if(document.getElementById('csszmap')===host)csSzDraw()}).catch(()=>{})}
  const t=CSA.neu==='poly'?(CSA.redo?'Traza el contorno nuevo de este frente':'Traza el contorno del frente nuevo')+' punto a punto: cada toque es una esquina (ortogonal; Mayúscula: libre). Doble clic o toca la primera esquina para cerrar. Esc para salir.':CSA.neu?'Arrastra un rectángulo sobre la planta: es el contorno del frente nuevo. Esc para salir.':CSA.adj?'Arrastra la barra de una cara para mover el borde del frente. Los sectores se vuelven a proponer. Esc para salir.':CSA.split?(CSZ.tmp.length?'Toca el segundo punto de la junta entre frentes.':'Toca dos puntos de la junta que separa los frentes: se prolonga sola hasta el borde. Esc para salir.'):!f?'':!v||!J.length&&!(v&&v.auto)?'Elige el criterio y pulsa «Proponer sectores». Para cambiar el tamaño del frente, arrastra la barra de una de sus caras.':selJ>=0?(CSA.snap?'Arrastra la barra de la junta: se pega a los tercios de las vigas y losas (marcas verdes; Alt la suelta). Al soltar, la tabla se recalcula.':'Arrastra la barra de la junta: queda donde la sueltas y la tabla se recalcula. Las marcas verdes son el tercio central de cada viga y losa.')+' Supr la quita.':ed&&CSZ.sel&&CSZ.sel.k==='s'?(CSA.s2>=0?'Dos sectores elegidos: «⊕ Unir» (arriba) quita la junta entre ellos.':'Sector elegido: «✂ Partir en 2» (arriba) le agrega una junta solo a él. Con Ctrl+clic en un sector vecino los puedes unir.'):ed&&J.length?'Toca un sector para partirlo en dos, o toca una junta y arrastra su barra para moverla: el metrado de los sectores se recalcula al soltar.':'';
  /* el aviso flota sobre el plano solo mientras se dibuja (contorno o junta nueva); el resto del tiempo va discreto en el pie (06-12-2026, pedido del dueño: tapaba el plano) */
  const fl=!!(CSA.neu||CSA.split);const tip=document.getElementById('csatip');if(tip)tip.textContent=fl?'':t;
  hint.innerHTML=esc(fl?t:'');hint.hidden=!(fl&&t);host.classList.toggle('csadraw',!!(ed&&(CSA.neu||CSA.split)))}

function csaClick(e){const root=document.getElementById('cssz');if(!root||root.dataset.v!=='pl')return false;const t=e.target;const jr=t.closest('[data-csaj]');const b=t.closest('[data-csa]');
  if(!b){if(jr&&!t.closest('button')){CSZ.sel={k:'j',i:+jr.dataset.csaj};csaDraw();return true}const sr=t.closest('[data-cszs]');if(sr){const i=+sr.dataset.cszs;if((e.ctrlKey||e.metaKey)&&CSZ.sel&&CSZ.sel.k==='s'&&CSZ.sel.i!==i)CSA.s2=i;else{CSZ.sel={k:'s',i};CSA.s2=-1}csaDraw();return true}return false}if(b.tagName==='INPUT')return false;const[k,a,c]=b.dataset.csa.split(':');
  if(k==='georetry'){const X=csaCtx();const p=X.lam&&X.lam.plb&&PLB.get(X.lam.plb.id);if(p&&typeof plGeoRetry==='function')plGeoRetry(plSpecOf(p));csaDraw();return true}
  if(k==='use'){const API=window.__plano;if(!API||!API.lamFromPlb||CSA.busy||!csEd())return true;CSA.busy=true;csaDraw();toast('Vinculando la planta…');
    API.lamFromPlb(c,a,{quiet:true}).then(()=>toast('Planta vinculada al nivel')).catch(err=>toast('No se pudo vincular: '+(err&&err.message||err))).finally(()=>{CSA.busy=false;csSzDraw()});return true}
  if(k==='moveref'){const f=csSzFr();if(!f||!csEd())return true;uiAsk({title:`Pasar ${f.name} a la planta digitalizada`,text:'Se quita el contorno que el frente tiene sobre la otra planta. Los sectores ya aplicados a los niveles no cambian.',ok:'Pasar',cancel:'Volver',tone:'warn'}).then(ok=>{if(!ok)return;CSZ.v=null;CSZ.vid='';csFrSet({cE:null})});return true}
  if(k==='ren'){const i=+a;const f=csSzFr();const L=CSZ.v&&f?csSzSectors(CSZ.v,f):[];if(!L[i]||!csEd())return true;
    uiAsk({title:'Nombre del sector',text:`Hoy se llama «${L[i].n}». Si escribes el nombre de otro sector, los dos intercambian nombre. Déjalo vacío para volver al automático.`,input:{label:'Nombre nuevo',value:L[i].n},ok:'Guardar',cancel:'Volver'}).then(r=>{if(r===false||r==null)return;const t=String(r===true?'':r).trim().slice(0,12);
      const o=t?L.findIndex((s,j)=>j!==i&&s.n.toLowerCase()===t.toLowerCase()):-1;   /* el nombre ya es de otro sector: intercambian nombre (antes había que pasar por un nombre temporal) */
      csSzEdit(x=>{const nm={...(x.nm||{})};if(t)nm[i]=t;else delete nm[i];if(o>=0)nm[o]=L[i].n;x.nm=Object.keys(nm).length?nm:null});if(o>=0)toast(`${L[i].n} y ${L[o].n} intercambiaron nombre.`)});return true}
  if(k==='exp'){if(typeof csxPop==='function')csxPop(b);return true}
  if(k==='lbl'){CSA.lbl=a;csaDraw();return true}if(k==='cut'){csaCut(+a);return true}if(k==='join'){if(CSZ.sel&&CSZ.sel.k==='s'&&CSA.s2>=0)csaJoin(CSZ.sel.i,CSA.s2);return true}if(k==='undo'){csaUndo();return true}if(k==='copy'){csaCopyPop(b);return true}if(k==='many'){csaCopyMany();return true}if(k==='apply'){csSzApply(csaCtx().ref).then(()=>csSzDraw());return true}
  if(k==='lvctn'){const X=csaCtx();const ct=X.D&&X.D.M.ctn;if(X.f&&X.lam&&ct&&Array.isArray(ct.P)&&ct.P.length>=6&&csEd()){const had=!!(X.C&&CSZ.v&&CSZ.v.fr===X.f.id&&(CSZ.v.jun||[]).length);csaFset(X.f,csaCpatch(X.f,X.ref,X.lam.id,ct.P.map(v=>Math.round(v*X.D.f*10)/10)),had);if(had)csaPropose()}return true}
  if(k==='start')csaStart();else if(k==='prop')csaPropose();else if(k==='crit'||k==='dir'){const X=csaCtx();if(X.f&&X.C&&X.C.pts)csaPropose({[k]:a})}
  else if(k==='neu'||k==='redo'){const go=(m,r)=>{CSA.neu=m;CSA.redo=!!r;CSA.split=false;CSA.adj=false;CSZ.tmp=[];CSZ.sel=null;csaDraw()};if(CSA.neu){go(false);return true}
    if(k==='redo')go('poly',true);else openPop(b,'<button data-do="r">▭ Rectángulo (arrastrar)</button><button data-do="p">⬠ Polígono punto a punto</button>',{r:()=>go('rect'),p:()=>go('poly')})}
  else if(k==='adj'){CSA.adj=!CSA.adj;CSA.split=false;CSA.neu=false;CSZ.tmp=[];CSZ.sel=null;csaDraw()}
  else if(k==='split'){CSA.neu=false;CSA.adj=false;CSA.split=!CSA.split;CSZ.tmp=[];CSZ.sel=null;csaDraw()}
  else if(k==='alb'){U.csSzV='sec';CSZ.fg='A';CSZ.v=null;CSZ.vid='';saveUI();render()}
  else if(k==='jm'||k==='jx'){const X=csaCtx(),v=CSZ.v,i=+a;if(!v||!X.D||!(v.jun||[])[i])return true;
    if(k==='jx'){CSZ.sel=null;csSzEdit(x=>{x.jun=x.jun.filter((_,q)=>q!==i);x.ord=null;if(x.auto)x.auto={...x.auto,crit:'n',n:x.jun.length+1}})}
    else{const j=v.jun[i],vt=csaVert(j);const s=(vt?j[0]:j[1])/X.D.f+(+c)*.25/X.D.M.mpp;CSZ.sel={k:'j',i};csSzEdit(x=>{x.jun=csaMove(x.jun,i,s*X.D.f)})}}
  return true}
function csaChange(e){const root=document.getElementById('cssz');if(!root||root.dataset.v!=='pl')return false;const t=e.target;if(t.tagName==='DETAILS')return false;const k=t.dataset&&t.dataset.csa;if(!k)return false;
  if(k==='snap'){CSA.snap=!!t.checked;csaDraw();return true}
  if(k==='am'){csaPropose({crit:'area',am:Math.max(10,+t.value||200)});return true}
  if(k==='n'){csaPropose({crit:'n',n:Math.max(1,Math.min(40,Math.round(+t.value)||1))});return true}
  if(k==='vac'){const f=csSzFr();if(!f)return true;const val=t.value===''?null:Math.max(0,+t.value);csFrSet({vac:val});if(val>0)csaPropose({crit:'cap'});return true}
  return false}
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!(CSA.split||CSA.neu||CSA.adj))return;const root=document.getElementById('cssz');if(!root||root.dataset.v!=='pl')return;CSA.split=false;CSA.neu=false;CSA.redo=false;CSA.adj=false;CSZ.tmp=[];csaDraw()});
