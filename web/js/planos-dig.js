"use strict";
/* LPS 911 · Planos › Digitalizar la planta (06-12-2026, etapa 1 de «Estructuras: hasta dónde digitalizar la planta», decidido con el
   dueño; docs/ia/planos.md). Pantalla propia por pasos sobre una planta de estructuras en DXF:
     1 Datos generales · 2 Ejes y escala · 3 Apoyos · 4 Vigas (planos-vig.js) · 5 Losas y huecos · 6 Resumen y metrado (5–6: etapas siguientes).
   - No es un modo del visor: tiene su propio visor de mosaicos (`plTiles`) y su capa `#pdg`; al abrir se cierra el visor y al salir se
     reabre en el mismo encuadre (así Medir, Marcar, Vínculos y Alistar no se pelean los toques).
   - **Todo se corrige aquí, sin salir a Alistar** (06-12-2026, pedido del dueño: «Alistar ya no debería existir»): el paso 2 muestra la
     misma verificación de Alistar (`palCheck`) con sus acciones, y tocar un eje o un trazo lo corrige (`palPick`, `palSelAct`, `palEnd`);
     trazar el contorno, un eje o una columna usa Medir sobre este visor (`plmV()`), y «Recalcular el calce» está a la vista cuando el
     plano tiene PDF + DXF. Se reutiliza el código de planos-alistar.js (`palDg()` le dice que manda esta pantalla); los datos son los
     mismos (`fix`, `alc`, `ctn`, `ok`). El paso 3 se abre con escala, ejes y malla bien (`ok2`), aunque falte marcar el plano listo.
   - Funciones puras (sin pantalla; también las usa `plDxfLam`):
       dxfDatos(G)               lo que el plano trae escrito: membrete (lámina, plano, especialidad, escala, fecha, archivo), título de la
                                 planta con sus NFP, losa y sobrecarga;
       dxfApoyos(R, mpp)         cada figura de la capa de columnas con su clase (columna / placa / muro), sección y cruce de ejes.
                                 Es una vista derivada: `dxfRoles` y `R.col` no cambian (Alistar y Casco siguen igual);
       dxfLuzLibre(ej, A, mpp)   vanos entre caras de apoyos consecutivos sobre cada eje, con su luz libre: de ahí sale el tercio
                                 central que Sectorización de Casco muestra como sugerencia (casco-niv.js `csThirdsLL`).
   - Se guarda en `plb.dg {rev, cod, tit, disc, esc, fecha, arch, titp, nfp, losa, sc, by, byN, t, apo?:{by, byN, t, n, v, fx}}`: la confirmación
     del paso 1 (con lo leído ese día) y la del paso 3. Sin coordenadas; vale solo para su revisión; pasa al historial (`PLH_K`).
     Confirmar el paso 1 marca también el «Datos del plano» de Alistar (`alc.chk.datos`) si el plano aún no está listo.
   - Digitalizan los mismos que alistan (`plAlEd`: administrador y Oficina Técnica); los demás solo miran. No en el celular. */

const DXF_PLACA=1.5,DXF_PLACA_K=4,DXF_MURO=20;   /* m: placa si el lado mayor ≥ 1,5 m o ≥ 4× el menor (aprobado por el dueño); muro si pasa de 20 m o forma un anillo */
const DXF_APO_EJE=0.30;                         /* m: un apoyo cuenta para un eje si lo toca o queda a esta distancia */
const DXF_LUZ0=1,DXF_LUZ1=20;                   /* m: luces libres que se consideran un vano */

/* ---------- 1 · datos generales ---------- */
/** textos de la geometría, limpios */
function dxfTexts(G){const T=[];for(const o of(G&&G.L)||[])for(const t of o.t||[]){const s=String(t[0]==null?'':t[0]).replace(/\s+/g,' ').trim();if(s)T.push({s,x:+t[1]||0,y:+t[2]||0,h:+t[3]||0,l:o.n})}return T}
const dxfNum=s=>{const v=parseFloat(String(s).replace(/\s+/g,'').replace('±','').replace(',','.'));return isFinite(v)?v:null};
/** lo que el plano trae escrito (cada campo '' si no se encontró) */
function dxfDatos(G){const T=dxfTexts(G);const lbl=s=>/:\s*$/.test(s);
  const inl=re=>{for(const t of T){const m=re.exec(t.s);if(m&&m[1]&&m[1].trim())return m[1].trim()}return''};
  /* valor de una etiqueta suelta («LÁMINA:»): el texto que cumple `ok` más cercano, de su misma capa */
  const near=(re,ok)=>{const L=T.find(t=>re.test(t.s));if(!L)return'';let b=null,bd=Infinity;for(const t of T){if(t===L||t.l!==L.l||lbl(t.s)||!ok(t.s))continue;const d=Math.hypot(t.x-L.x,t.y-L.y);if(d<bd){bd=d;b=t}}return b?b.s:''};
  const cod=inl(/^L[ÁA]MINA\s*:\s*(\S.*)$/i)||near(/^L[ÁA]MINA\s*:?$/i,s=>/^[A-Z]{1,4}[-. ]?\d{1,3}[A-Za-z]?$/.test(s));
  const disc=inl(/^ESPECIALIDAD\s*:\s*(\S.*)$/i)||near(/^ESPECIALIDAD\s*:?$/i,s=>/^(ESTRUCTURAS?|ARQUITECTURA|INSTALACIONES[A-ZÁÉÍÓÚÑ ]*|SANITARIAS|EL[ÉE]CTRICAS|MEC[ÁA]NICAS|COMUNICACIONES)$/i.test(s));
  const tit=inl(/^PLANO\s*:\s*(\S.*)$/i)||near(/^PLANO\s*:?$/i,s=>s.length>=6&&s.length<=90&&s!==disc&&s!==cod&&!/^(ARQ|ING)\.|C\.[AI]\.P|^(NOMBRE|ESC|FECHA|REVISI|DESCRIP)/i.test(s));
  /* título de la planta: el texto más grande que nombra la planta (con sus NFP si los trae) */
  const esT=s=>/^(ENCOFRADO|PLANTA|TECHO|CIMENTACI[ÓO]N|LOSA)\b/i.test(s)&&!/^ENCOFRADO DE$/i.test(s)&&!/^LOSA\s+(MACIZA|ALIGERADA)/i.test(s);
  const TP=T.filter(t=>esT(t.s)&&t.s.length<=90&&t.s!==tit).sort((a,b)=>(/N\.?F\.?P/i.test(b.s)-/N\.?F\.?P/i.test(a.s))||b.h-a.h)[0];
  const reN=/N\.?\s*F\.?\s*P\.?\s*([+\-±]?\s*\d+(?:[.,]\d+)?)/gi;const nums=s=>{const o=[];let m;reN.lastIndex=0;while((m=reN.exec(s)))o.push((/^\s*[+\-±]/.test(m[1])?'':'+')+m[1].replace(/\s+/g,''));return o};
  let nfp=TP?nums(TP.s):[];if(!nfp.length){const c=new Map();for(const t of T)for(const v of nums(t.s))c.set(v,(c.get(v)||0)+1);nfp=[...c].sort((a,b)=>b[1]-a[1]).slice(0,4).map(a=>a[0])}
  const lo=new Map();for(const t of T){const m=/LOSA\s+(MACIZA|ALIGERADA)(?:\s+DE)?\s*h\s*\.?\s*=\s*([.,\d]+)/i.exec(t.s);if(m){const h=dxfNum(m[2].replace(/^[.,]/,'0.'));if(h>0&&h<2){const k=m[1].toUpperCase()+'|'+h;lo.set(k,(lo.get(k)||0)+1)}}}
  const losa=[...lo].sort((a,b)=>b[1]-a[1]).map(([k])=>{const[t,h]=k.split('|');return{tipo:t==='MACIZA'?'maciza':'aligerada',h:+h}});
  return{cod,tit,disc,esc:inl(/^ESC(?:ALA)?S?\.?\s*:\s*(\S.*)$/i),fecha:inl(/^FECHA\s*:\s*(\S.*)$/i),arch:inl(/^NOMBRE DEL ARCHIVO\s*:\s*(\S.*)$/i).replace(/\.$/,''),titp:TP?TP.s:'',nfp,losa,sc:inl(/^S\/C\s*=\s*(\S.*)$/i)}}
const pdgNorm=s=>String(s||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9]/g,'');
const pdgLosaTxt=L=>(L||[]).map(l=>`${l.tipo} h = ${pal2(l.h)} m`).join(' · ');

/* ---------- 3 · apoyos ---------- */
const dxfBB=P=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i+1<P.length;i+=2){if(P[i]<x0)x0=P[i];if(P[i]>x1)x1=P[i];if(P[i+1]<y0)y0=P[i+1];if(P[i+1]>y1)y1=P[i+1]}return[x0,y0,x1,y1]};
/** apoyos de la planta: [{i (índice en R.col), p, cls:'col'|'pla'|'mur', b, h (m, lado menor y mayor), a (m²), x, y (centro), eje ('C-7' o '')}] */
function dxfApoyos(R,mpp){const X=typeof palCross==='function'?palCross(R.ej||[]):[];const near=1/mpp;
  const A=(R.col||[]).map((q,i)=>{const z=dxfSz(q.p,mpp),c=dxfCen(q.p),bb=dxfBB(q.p);const cls=z[1]>DXF_MURO?'mur':(z[1]>=DXF_PLACA||z[1]>=DXF_PLACA_K*z[0])?'pla':'col';
    let eje='';if(cls!=='mur'){let bd=near;for(const k of X){const d=Math.hypot(k.x-c.x,k.y-c.y);if(d<bd){bd=d;eje=k.h+'-'+k.v}}}
    return{i,p:q.p,cls,b:z[0],h:z[1],a:Math.round(dxfAreaP(q.p)*mpp*mpp*100)/100,x:c.x,y:c.y,eje,bb,...(q.add?{add:1}:{})}});
  /* anillo: dos figuras grandes, una dentro de la otra a menos de 1 m por lado (las dos caras de un muro: sótano, cisterna) */
  const big=A.filter(a=>a.h>=4),t=1/mpp;for(const a of big)for(const b of big){if(a===b)continue;const p=a.bb,q=b.bb;
    if(q[0]>=p[0]&&q[1]>=p[1]&&q[2]<=p[2]&&q[3]<=p[3]&&q[0]-p[0]<=t&&q[1]-p[1]<=t&&p[2]-q[2]<=t&&p[3]-q[3]<=t&&(q[0]-p[0]+p[2]-q[2])>0){a.cls='mur';b.cls='mur';a.eje='';b.eje=''}}
  return A}
const PDG_CLS={col:['Columnas','columna'],pla:['Placas','placa'],mur:['Muros','muro']};
const pdgSec=a=>a.cls==='mur'?'':`${pal2(a.b)} × ${pal2(a.h)}`;

/** vanos entre apoyos consecutivos sobre cada eje: [{eje, a:[x,y], b:[x,y] (caras, sobre el eje), L (luz libre, m), de, a2 (clases de los apoyos)}] */
function dxfLuzLibre(ej,A,mpp){const out=[];const tol=DXF_APO_EJE/mpp;
  for(const e of ej||[]){const p=e.p;const dx=p[2]-p[0],dy=p[3]-p[1],len=Math.hypot(dx,dy);if(!(len>0))continue;const ux=dx/len,uy=dy/len;const S=(x,y)=>(x-p[0])*ux+(y-p[1])*uy,D=(x,y)=>(x-p[0])*uy-(y-p[1])*ux;const I=[];
    for(const a of A||[]){const P=a.p,n=P.length/2;if(n<3)continue;
      if(a.cls==='mur'){   /* un muro largo: solo donde el eje cruza su borde (no su caja, que abarca media planta) */
        for(let i=0;i<n;i++){const j=(i+1)%n;const d1=D(P[2*i],P[2*i+1]),d2=D(P[2*j],P[2*j+1]);if((d1>0)===(d2>0)||d1===d2)continue;const t=d1/(d1-d2);const s=S(P[2*i]+(P[2*j]-P[2*i])*t,P[2*i+1]+(P[2*j+1]-P[2*i+1])*t);I.push([s,s,a.cls])}continue}
      let s0=Infinity,s1=-Infinity,d0=Infinity,d1=-Infinity;for(let i=0;i<n;i++){const s=S(P[2*i],P[2*i+1]),d=D(P[2*i],P[2*i+1]);if(s<s0)s0=s;if(s>s1)s1=s;if(d<d0)d0=d;if(d>d1)d1=d}
      if(d0<=tol&&d1>=-tol)I.push([s0,s1,a.cls])}
    I.sort((a,b)=>a[0]-b[0]);const M=[];const gap=0.6/mpp;   /* se unen los tramos macizos a menos de 0,60 m (las dos caras de un muro) */
    for(const v of I){const l=M[M.length-1];if(l&&v[0]<=l[1]+(l[2]==='mur'&&v[2]==='mur'?gap:0.02/mpp)){if(v[1]>l[1])l[1]=v[1]}else M.push(v.slice())}
    for(let i=0;i+1<M.length;i++){const L=(M[i+1][0]-M[i][1])*mpp;if(L<DXF_LUZ0||L>DXF_LUZ1)continue;const s0=M[i][1],s1=M[i+1][0];
      out.push({eje:e.n,a:[p[0]+ux*s0,p[1]+uy*s0],b:[p[0]+ux*s1,p[1]+uy*s1],L:Math.round(L*100)/100,de:M[i][2],a2:M[i+1][2]})}}
  return out}
/** tramo del tercio central de un vano: [x1,y1,x2,y2] */
const dxfTercio=v=>[v.a[0]+(v.b[0]-v.a[0])/3,v.a[1]+(v.b[1]-v.a[1])/3,v.a[0]+(v.b[0]-v.a[0])*2/3,v.a[1]+(v.b[1]-v.a[1])*2/3];

/* ---------- pantalla ---------- */
const PDG={on:false,id:'',step:1,tv:null,box:null,G:null,R:null,A:null,K:null,LL:null,D:null,VG:null,sel:-1,grp:'',vs:'',vdes:false,ter:true,back:null,sig:'',key:''};
/** lo que el paso 2 dibuja de la verificación (el dibujo es `palDraw`, el mismo de Alistar) */
const PDG_SHOW={ej:true,ctn:true,iss:true,col:false,vig:false,tx:false,amb:false};
const PDG_STEPS=[[1,'Datos generales'],[2,'Ejes y escala'],[3,'Apoyos'],[4,'Vigas'],[5,'Losas y huecos'],[6,'Resumen y metrado']];
const pdgP=()=>PDG.on?PLB.get(PDG.id):null;
const pdgDg=p=>p&&p.dg&&p.dg.rev===(p.rev||1)?p.dg:null;
/** ¿se ofrece Digitalizar en este plano? (planta de estructuras en DXF, revisión vigente, no en el celular) */
/** firma de las correcciones de Alistar: si cambia después de «Apoyos revisados», la revisión ya no vale */
const pdgFxSig=p=>palFix(p).L.filter(f=>!/^(vg|ls)/.test(String(f.k))).map(f=>f.id).join(',');   /* las decisiones de vigas (vg…) y de losas (ls…) no cambian los apoyos */
const pdgApoOld=(p,dg)=>!!(dg&&dg.apo&&(dg.apo.fx||'')!==pdgFxSig(p));
const pdgCan=(p,sp)=>!!p&&!!sp&&!!sp.dxf&&!!sp.cur&&!p.eto&&p.disc==='EST'&&!plPhone();
function pdgOpen(id){const p=PLB.get(id);if(!p||!p.dxf)return;const view=typeof PLV!=='undefined'&&PLV&&PLV.id===id&&PLV.tv?PLV.tv.getView():null;const list=typeof PLV!=='undefined'&&PLV?PLV.list:null;const opt=typeof PLV!=='undefined'&&PLV?{dock:PLV.canDock,tab:PLV.tab,hq:PLV.hq,piso:PLV.piso0}:null;
  if(typeof PLV!=='undefined'&&PLV)plClose(true);pdgClose(true);
  const box=document.createElement('div');box.className='pdg';box.id='pdg';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Digitalizar la planta');box.tabIndex=-1;
  box.innerHTML='<div class="pdgh"></div><div class="pdgw"><nav class="pdgr" aria-label="Pasos"></nav><div class="pdgm"><div class="pdgt"></div><div class="pdgc"></div></div><aside class="pdgs"></aside></div>';
  document.body.appendChild(box);Object.assign(PDG,{on:true,id,step:pdgDg(p)?(plUsable(p)?3:2):1,box,mbox:box.querySelector('.pdgm'),G:null,R:null,A:null,LL:null,D:null,VG:null,sel:-1,grp:'',vs:'',vm:new Set(),vmm:false,vmod:false,vdes:false,LS:null,LG:null,lgk:'',lsk:'',lmk:'',lcv:null,lsel:'',lm:new Set(),un:[],re:[],unB:false,back:{id,list,view,opt},base:p.base,sig:'',key:''});
  PDG.tv=plTiles(box.querySelector('.pdgc'),{...plSpecOf(p),view});PDG.tv.al=pdgDraw;PDG.tv.onTap=pdgTap;pdgVgHooks();
  box.addEventListener('click',pdgClick);box.addEventListener('change',e=>{if(e.target.closest('.pdgs'))palChange(e)});
  /* con qué teclas se hizo el toque (Ctrl+clic en Vigas elige varias): el visor no pasa el evento a `onTap` */
  box.addEventListener('pointerdown',e=>{PDG.vmod=!!(e.ctrlKey||e.metaKey||e.shiftKey)},true);
  box.addEventListener('keydown',e=>{e.stopPropagation();
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key==='z'||e.key==='Z'||e.key==='y'||e.key==='Y')&&!PLM.on&&!document.querySelector('#lqm .lqc,.uask')&&!(e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]'))){e.preventDefault();pdgUndo(e.key==='y'||e.key==='Y'||e.shiftKey);return}if(typeof pdgVgKey==='function'&&pdgVgKey(e))return;if(typeof pdgLsKey==='function'&&pdgLsKey(e))return;if(e.key==='Escape'&&!document.querySelector('#lqm .lqc,.uask')){e.preventDefault();if(!pop.hidden){closePop();return}if(PLM.on){plmToggle();return}pdgClose()}});
  box.focus();pdgRender()}
/** salir: vuelve al visor en el mismo plano y encuadre (quiet: sin reabrirlo) */
function pdgClose(quiet){if(!PDG.on)return;if(PLM.on){PLM.on=false;PLM.L=plmNew();PLM.drag=-1;plmBarOff()}Object.assign(PAL,{sel:null,prev:null,trace:'',ctn:false,C:null});const b=PDG.back;const v=PDG.tv?PDG.tv.getView():null;if(PDG.tv)PDG.tv.destroy();if(PDG.box)PDG.box.remove();Object.assign(PDG,{on:false,tv:null,box:null,mbox:null,G:null,R:null,A:null,LL:null,D:null,VG:null,LS:null,LG:null,lcv:null,lgk:'',lsk:'',lmk:'',back:null});
  if(!quiet&&b&&PLB.has(b.id)){closePop();plOpen(b.id,b.list||undefined,b.opt||undefined);if(v)requestAnimationFrame(()=>{if(PLV&&PLV.tv&&PLV.id===b.id&&!PDG.on)PLV.tv.setView(v)})}}   /* plTiles encuadra en el cuadro siguiente: el encuadre guardado va después */
/* ---------- Ctrl+Z / Ctrl+Y en Digitalizar (06-12-2026, pedido del dueño) ----------
   Cada escritura que solo cambia las correcciones (`fix`: decisiones de vigas y losas, ejes, columnas…) guarda antes la lista anterior, mientras la
   pantalla está abierta. Deshacer repone esa lista si nadie más la cambió entre medio. Las escrituras que además tocan `ok`, el contorno o la
   revisión no entran (se deshacen desde «Correcciones» o con su propio botón). */
function pdgUndoPush(p,o){if(!PDG.on||!p||p.id!==PDG.id||!o||!o.fix||Object.keys(o).length!==1)return;const sig=L=>L.map(f=>f.id).join(',');
  if(PDG.unB){PDG.unB=false;return}(PDG.un=PDG.un||[]).push({a:palFix(p).L.slice(),b:sig(o.fix.L),bL:o.fix.L.slice()});if(PDG.un.length>60)PDG.un.shift();PDG.re=[]}
async function pdgUndo(redo){const p=pdgP();if(!p||!plAlEd(p))return;const S=redo?PDG.re:PDG.un;const u=S&&S[S.length-1];if(!u){toast(redo?'No hay nada que rehacer.':'No hay nada que deshacer.');return}
  const cur=palFix(p).L.map(f=>f.id).join(',');const from=redo?u.a.map(f=>f.id).join(','):u.b;
  if(cur!==from){PDG.un=[];PDG.re=[];toast('Las correcciones cambiaron entre medio: no se puede '+(redo?'rehacer':'deshacer')+'.');pdgRender();return}
  S.pop();(redo?PDG.un:(PDG.re=PDG.re||[])).push(u);PDG.unB=true;PDG.lkeep=null;await palSet(p,{fix:{rev:p.rev||1,L:redo?u.bL:u.a}},redo?'Rehecho.':'Deshecho.');PDG.unB=false}
/** al salir de trazar (Medir): los toques vuelven a elegir */
/** arrastrar los extremos de una viga (planos-vig.js): Medir se lleva estos ganchos mientras traza */
function pdgVgHooks(){if(PDG.tv&&typeof pdgVgDown==='function'){const ls=typeof pdgLsDown==='function';PDG.tv.onDown=(x,y)=>pdgVgDown(x,y)||(ls&&pdgLsDown(x,y));PDG.tv.onDrag=(x,y,e)=>{pdgVgMove(x,y,e);if(ls)pdgLsMove(x,y,e)};PDG.tv.onUp=()=>{pdgVgUp();if(ls)pdgLsUp()}}}
function pdgHook(){if(!PDG.on||!PDG.tv||PLM.on)return;PDG.tv.onTap=pdgTap;pdgVgHooks();PAL.trace='';PAL.ctn=false;pdgRender()}
/** al llegar cambios de la base: solo el panel, sin tocar el visor */
function pdgSync(){if(!PDG.on)return;const p=pdgP();if(!p){pdgClose(true);return}
  /* el plano dejó de servir (archivado, revisión sin DXF…) o cambió de base (otra revisión, «Unir…»): no se dibuja la geometría nueva sobre los mosaicos viejos */
  if(p.arch||!pdgCan(p,plSpecOf(p))){pdgClose();toast('El plano cambió: se cerró Digitalizar.');return}
  if(p.base!==PDG.base){const id=PDG.id,b=PDG.back;pdgClose(true);pdgOpen(id);if(PDG.on)PDG.back=b;return}
  if(palSig(p)+'|'+palCtx(p).key!==PDG.sig)pdgRender()}
/** geometría, roles (con las correcciones de Alistar), apoyos y luces: se rehacen solo si cambió lo que los afecta */
function pdgCalc(p,G){const fx=palFix(p);const key=[plGeoKey(plSpecOf(p)),JSON.stringify(p.dxf.lay||{}),p.dxf.mpp,fx.L.map(f=>f.id).join(',')].join('|');if(PDG.key===key&&PDG.G===G)return;
  PDG.key=key;PDG.G=G;PDG.R=dxfRolesFix(G,p.dxf.lay||{},p.dxf.mpp,fx);PDG.A=dxfApoyos(PDG.R,p.dxf.mpp);PDG.LL=dxfLuzLibre(PDG.R.ej,PDG.A,p.dxf.mpp);PDG.D=dxfDatos(G);PDG.K=pdgGk(PDG.A);PDG.sel=-1;if(PDG.step<4)PDG.grp='';
  PDG.VG=typeof dxfVigas==='function'?dxfVigas(PDG.R,PDG.A,p.dxf.mpp,fx.L):null}
async function pdgRender(){const p=pdgP();if(!p)return;const box=PDG.box,sp=plSpecOf(p);const ed=plAlEd(p),ok=plUsable(p),dg=pdgDg(p);
  const hd=(extra)=>shx(box.querySelector('.pdgh'),`<button type="button" class="ib" data-pdg="x" title="Volver al visor del plano">‹ Plano</button><div class="pdgtt"><b class="mono">${esc(p.cod)}</b> <span>${esc(p.tit||'')}</span><small>Estructuras · Rev. ${p.rev||1} · Digitalizar la planta</small></div><span class="pdgsp"></span>${ed&&PDG.step>=2?`<button type="button" class="ib" data-pdg="undo" title="Deshacer la última corrección (Ctrl+Z)"${PDG.un&&PDG.un.length?'':' disabled'}>↶ Deshacer</button><button type="button" class="ib" data-pdg="redo" title="Rehacer (Ctrl+Y)" aria-label="Rehacer"${PDG.re&&PDG.re.length?'':' disabled'}>↷</button>`:''}${extra||''}<button type="button" class="ib" data-pdg="x" aria-label="Cerrar">✕</button>`);
  let e=GEO.get(plGeoKey(sp));if(!e||!e.g){hd('');shx(box.querySelector('.pdgs'),'<p class="mu">Cargando la geometría del DXF…</p>');try{await plGeoGet(sp)}catch(err){shx(box.querySelector('.pdgs'),`<p class="note">No se pudo leer la geometría: ${esc(err.message||err)}</p>`);return}if(!PDG.on||PDG.box!==box||PDG.id!==p.id)return;e=GEO.get(plGeoKey(sp));if(!e||!e.g)return}
  pdgCalc(p,e.g);const A=PDG.A,n=k=>A.filter(a=>a.cls===k).length;
  /* la misma verificación de Alistar; queda en PAL.C para que sus acciones (elegir, mover un eje, marcar listo) trabajen desde aquí */
  const C0=palCheck(p,e.g);const C={...C0,it:C0.it.slice()};PAL.dif=null;if(palAmbOf(p))palAmbItem(p,C,ed);PAL.C=C;PAL.G=e.g;if(PAL.LG!==e.g){PAL.LG=e.g;PAL.Ls=dxfLayers(dxfGeoF(e.g))}if(PAL.sel&&PAL.sel.k==='raw'&&!e.g.L.includes(PAL.sel.o))PAL.sel=null;
  const S=palState(C.it,palAlc(p).chk);const st2=S.L.filter(x=>['escala','ejes','malla'].includes(x.id));const ok2=ok||st2.every(x=>x.ef==='ok'||x.ef==='conf');
  const lock=!ok2;if(PDG.step>=3&&lock)PDG.step=2;const hasLs=typeof pdgS5==='function';const hasRs=hasLs&&typeof pdgS6==='function';if(PDG.step>6||(PDG.step>=4&&!PDG.VG)||(PDG.step>=5&&!hasLs)||(PDG.step===6&&!hasRs))PDG.step=3;if(PDG.step>=5)pdgLsCalc(p);const VT=PDG.VG?PDG.VG.T:[],vn=k=>VT.filter(t=>t.st===k).length;
  const done={1:!!dg,2:ok,3:!!(dg&&dg.apo&&!pdgApoOld(p,dg)),4:!!(dg&&dg.vig&&PDG.VG&&!pdgVgOld(p,dg)),5:!!(hasLs&&dg&&dg.los&&!pdgLsOld(p,dg)),6:!!(hasRs&&dg&&dg.res&&!pdgResOld(p,dg))};
  const sub={1:dg?`${esc(dg.cod||p.cod)} · ${esc(plLvName(plLvOf(p))||'sin nivel')}`:'por confirmar',2:ok?`${PDG.R.ej.length} ejes · plano listo`:ok2?`${PDG.R.ej.length} ejes · falta marcarlo listo`:'por verificar',3:lock?'primero verifica ejes y escala':`${n('col')} columnas · ${n('pla')} placas${n('mur')?` · ${n('mur')} muros`:''}`,4:lock?'primero verifica ejes y escala':!PDG.VG?'próximamente':`${vn('ok')} listas${vn('rev')?` · ${vn('rev')} por revisar`:''}`,5:lock?'primero verifica ejes y escala':!PDG.VG||!hasLs?'próximamente':dg&&dg.los?`${dg.los.a} m² de losa`:PDG.LS?`${PDG.LS.Z.filter(z=>z.tp==='los').length} paño(s)${PDG.LS.Z.some(z=>z.st==='rev')?` · ${PDG.LS.Z.filter(z=>z.st==='rev').length} por revisar`:''}`:'paños entre vigas y apoyos',6:lock?'primero verifica ejes y escala':!PDG.VG||!hasRs?'próximamente':dg&&dg.res?`${dg.res.conc} m³ · ${dg.res.enc} m²`:'concreto y encofrado de la planta'};
  shx(box.querySelector('.pdgr'),`<h4>Digitalizar la planta</h4>${PDG_STEPS.map(([i,t])=>{const off=(i>=3&&lock)||(i>=4&&!PDG.VG)||(i>=5&&!hasLs)||(i===6&&!hasRs);return`<button type="button" class="pdgst${PDG.step===i?' on':''}${done[i]?' ok':''}${off?' off':''}" data-pdg="st:${i}"${off?' disabled':''}${PDG.step===i?' aria-current="step"':''}><span class="pdgn" aria-hidden="true">${done[i]?'✓':i}</span><span><b>${t}</b><small>${sub[i]}</small></span></button>`}).join('')}
    <p class="note pdgnote">El metrado por sector lo tomará Casco de esta planta digitalizada.</p>`);
  const nxt=PDG.step===1?(dg?'Siguiente: Ejes y escala ›':''):PDG.step===2?(ok2?'Siguiente: Apoyos ›':''):PDG.step===3&&PDG.VG?'Siguiente: Vigas ›':PDG.step===4&&hasLs?'Siguiente: Losas y huecos ›':PDG.step===5&&hasRs?'Siguiente: Resumen y metrado ›':'';hd(nxt?`<button type="button" class="ib pri" data-pdg="st:${PDG.step+1}">${nxt}</button>`:'');
  shx(box.querySelector('.pdgt'),PDG.step===6?'<span class="pdgleg"><i class="c"></i>Columna o placa</span><span class="pdgleg"><i class="vo"></i>Viga</span><span class="pdgleg"><i class="zl"></i>Losa</span><span class="pdgleg"><i class="ze"></i>Escalera</span><span class="pdgleg"><i class="zd"></i>Ducto</span><span class="pdgleg"><i class="zv"></i>Vacío</span><span class="pdgsp"></span><button type="button" class="ib" data-pdg="fit">Ver todo</button>':PDG.step===5?pdgLsBar(ed):PDG.step===4?pdgVgBar(ed):PDG.step===3?`<span class="pdgleg"><i class="c"></i>Columna</span><span class="pdgleg"><i class="p"></i>Placa</span><span class="pdgleg"><i class="m"></i>Muro</span><span class="pdgleg"><i class="t"></i>Tercio central de la luz libre</span><span class="pdgsp"></span><button type="button" class="plchip${PDG.ter?' on':''}" data-pdg="ter" aria-pressed="${PDG.ter}">Tercios</button><button type="button" class="ib" data-pdg="fit">Ver todo</button>`:`<span class="mu">${PDG.step===1?'Compara lo que dice la ficha con lo que el plano trae escrito.':ed?'Toca un eje o cualquier trazo del plano para corregirlo aquí mismo.':'Ejes y escala del plano.'}</span><span class="pdgsp"></span><button type="button" class="ib" data-pdg="fit">Ver todo</button>`);
  shx(box.querySelector('.pdgs'),PDG.step===1?pdgS1(p,ed,dg):PDG.step===2?pdgS2(p,ed,ok,S,ok2):PDG.step===6?pdgS6(p,ed,dg):PDG.step===5?pdgS5(p,ed,dg):PDG.step===4?pdgS4(p,ed,dg):pdgS3(p,ed,dg));
  {const fxd=box.querySelector('.pdgs .palfx');if(fxd)fxd.addEventListener('toggle',()=>{PAL.fxo=fxd.open})}
  PDG.sig=palSig(p)+'|'+palCtx(p).key;if(PDG.tv)PDG.tv.tick();
  /* paso 4: el teclado (Enter, Supr, →) llega a la pantalla aunque el botón tocado se haya redibujado */
  if(PDG.step>=4&&!box.contains(document.activeElement)&&!document.querySelector('#lqm .lqc,.uask'))box.focus()}
/* paso 1 */
function pdgRows(p){const D=PDG.D||{};const lv=plLvName(plLvOf(p));const esc1=p.dxf&&p.dxf.esc?'1/'+p.dxf.esc:'';const eq=(a,b)=>!a||!b||pdgNorm(a)===pdgNorm(b)||pdgNorm(b).includes(pdgNorm(a))||pdgNorm(a).includes(pdgNorm(b));
  return[['Código',p.cod,D.cod,eq(p.cod,D.cod)],['Nombre',p.tit,D.tit,eq(p.tit,D.tit)],['Especialidad','Estructuras',D.disc,!D.disc||/^ESTRUCT/i.test(D.disc)],['Nivel',lv||'',D.titp,true,!lv],['Tipo',p.tipo||'','',true,!p.tipo],['Revisión','Rev. '+(p.rev||1),'',true],
    ['Escala',esc1,D.esc,!esc1||!D.esc||pdgNorm(D.esc).includes(pdgNorm(esc1))],['Fecha del plano','',D.fecha,true],['Archivo de origen',p.dfname||p.fname||'',D.arch,true],['Niveles (NFP)','',(D.nfp||[]).join(' y '),true],['Losa','',pdgLosaTxt(D.losa),true],['Sobrecarga','',D.sc?'S/C = '+D.sc:'',true]]}
function pdgS1(p,ed,dg){const R=pdgRows(p);const dif=R.filter(r=>!r[3]).length,falta=R.filter(r=>r[4]).length;
  return`<h4>1 · Datos generales</h4><div class="pdgst1 ${dg?'ok':dif||falta?'warn':'info'}">${dg?`<b>✓ Confirmado</b> · ${esc(dg.byN||dg.by||'')} · ${esc(fmtD(ldt(dg.t)))}`:dif||falta?`<b>${dif+falta} dato(s) por revisar</b>: la ficha y el plano no dicen lo mismo, o falta el dato.`:'<b>La ficha coincide con el plano.</b> Confírmalo para seguir.'}</div>
   <table class="pdgtb"><thead><tr><th></th><th>En la ficha</th><th>Leído del plano</th></tr></thead><tbody>${R.map(r=>`<tr class="${r[3]&&!r[4]?'':'dif'}"><th scope="row">${r[0]}</th><td>${r[1]?esc(r[1]):r[4]?'<span class="pdgfal">falta</span>':'<span class="mu">—</span>'}</td><td>${r[2]?esc(r[2]):'<span class="mu">—</span>'}</td></tr>`).join('')}</tbody></table>
   <p class="note">Lo de «Leído del plano» sale del membrete, del título de la planta y de las notas del DXF. Si un dato de la ficha está mal, corrígelo; lo que el plano no trae (por ejemplo la altura de entrepiso) se pedirá cuando el metrado lo necesite.</p>
   ${ed?`<div class="lqbtns"><button type="button" class="ib" data-pdg="edit">Corregir datos</button><button type="button" class="ib pri" data-pdg="ok1"${falta?' disabled title="Completa el dato que falta en la ficha"':''}>${dg?'Confirmar de nuevo':'Confirmar datos'}</button></div>`:'<p class="note">Lo confirman el administrador y Oficina Técnica.</p>'}`}
/* paso 2 */
function pdgS2(p,ed,ok,S,ok2){const ico={ok:'✓',conf:'☑',warn:'⚠',err:'✕'};const A=palAlc(p),FX=palFix(p).L,M=plMalla(),mp=p.dxf.map;
  const nE=S.L.filter(x=>x.ef==='err').length,nW=S.L.filter(x=>x.ef==='warn').length;const rest=ed&&!ok?palRest(p,S):[];
  const actB={edit:'Corregir datos',lay:'◇ Capas…',ctn:palCtn(p)?'Ajustar contorno':'Trazar contorno',hueco:'+ Agregar hueco',ctnauto:'Usar el propuesto',ejAdd:'+ Agregar eje',colAdd:'+ Agregar columna',ambAdd:'+ Agregar ambiente'};
  /* plano con PDF + DXF: si el dibujo del DXF quedó corrido del PDF, todo lo leído (ejes, columnas) se ve corrido */
  const cal=p.dxf.sobre?`<li class="palit ${mp?'ok':'warn'}"><div class="paltop"><span class="palic" aria-hidden="true">${mp?'✓':'⚠'}</span><b>Calce con el PDF</b></div><p>${mp?`Las líneas del DXF quedan a ${esc(String(mp.med))} mm de las del PDF (${Math.round((mp.en1||0)*100)} % a menos de 1 mm).`:'Este plano se unió con su PDF antes del calce por dibujo: puede estar corrido.'} Si los ejes y las columnas se ven corridos respecto del dibujo, recalcula el calce (mueve juntos la geometría, las correcciones y el contorno).</p>${ed&&plEdOf(p)?'<div class="palac"><button type="button" class="ib" data-pdg="recal">Recalcular el calce</button></div>':''}</li>`:'';
  return`<h4>2 · Ejes y escala</h4><div class="pdgst1 ${ok?'ok':nE?'err':'warn'}">${ok?`<b>✓ Plano listo</b> · ${esc(p.ok.byN||p.ok.by||'')} · ${esc(fmtD(ldt(p.ok.t)))}${palEsMalla(M,p)?' · fija la malla de ejes':''}`:nE?`<b>${nE} punto(s) por resolver</b>${nW?` y ${nW} por confirmar`:''}`:nW?`<b>${nW} punto(s) por confirmar</b>`:'<b>Todo revisado</b>: ya puedes marcarlo como listo'}</div>
   ${palSelHtml(p,ed)}${palCarryHtml(p,ed)}
   ${ed?`<p class="note palhint">Toca un eje en el plano para moverlo, enderezarlo, renombrarlo o quitarlo; una línea sin nombre, para nombrarla como eje. Cualquier otro trazo muestra su capa.${ok?' El plano sigue listo mientras la verificación siga pasando.':''}</p><div class="palac"><button type="button" class="ib" data-pal="lay">◇ Capas y unidades…</button></div>`:''}
   <ol class="plall">${cal}${S.L.map(x=>`<li class="palit ${x.ef}"><div class="paltop"><span class="palic" aria-hidden="true">${ico[x.ef]}</span><b>${esc(x.t)}</b>${x.pts.length?`<button type="button" class="ab palgo" data-pal="go:${x.id}" title="Ver en el plano">◎ Ver</button>`:''}</div><p>${esc(x.msg)}</p>
     ${x.html||''}${x.det.length?`<details><summary>Detalle</summary><ul>${x.det.map(d=>`<li>${esc(d)}</li>`).join('')}</ul></details>`:''}
     ${ed&&(x.act.length||x.btn.length||(x.st==='warn'&&!ok))?`<div class="palac">${x.btn.map(b=>`<button type="button" class="ib pri" data-pal="${esc(b.a)}">${esc(b.t)}</button>`).join('')}${x.act.filter(a=>actB[a]).map(a=>`<button type="button" class="ib" data-pal="${a}">${actB[a]}</button>`).join('')}${x.st==='warn'&&!ok?`<label class="chk"><input type="checkbox" data-palc="${x.id}"${A.chk[x.id]?' checked':''}> Revisado</label><input class="tin paln" data-paln="${x.id}" placeholder="Nota (opcional)" value="${esc((A.chk[x.id]&&A.chk[x.id].n)||'')}" aria-label="Nota de ${esc(x.t)}">`:''}</div>`:''}
     ${!ed&&A.chk[x.id]&&A.chk[x.id].n?`<p class="mu">Nota: ${esc(A.chk[x.id].n)}</p>`:''}</li>`).join('')}</ol>
   ${FX.length?`<details class="palfx"${PAL.fxo?' open':''}><summary><b>Correcciones (${FX.length})</b> <span class="mu">hechas en el sistema; el DXF no cambia</span></summary><ol>${FX.map(f=>`<li><span>${esc(palFixTxt(f,p.dxf.mpp))}</span><small class="mu">${esc(f.byN||f.by||'')} · ${esc(fmtD(ldt(f.t)))}${f.de?` · ${f.de.rev===(p.rev||1)?'del DXF anterior':'de la Rev. '+f.de.rev}`:''}${f.nota?' · '+esc(f.nota):''}</small>${ed?`<button type="button" class="ab" data-pal="fxdel:${esc(f.id)}" title="Deshacer esta corrección">↶</button>`:''}</li>`).join('')}</ol></details>`:''}
   ${rest.length?`<div class="palrest"><button type="button" class="ib" data-pal="chkall">Revisé lo demás (${rest.length})</button><span class="mu">${esc(rest.map(x=>x.t).join(' · '))}.</span></div>`:''}
   ${ed?`<div class="lqbtns">${ok?`<button type="button" class="ib" data-pal="undo">Volver a revisar</button>${me.role==='admin'&&M&&!palEsMalla(M,p)?`<button type="button" class="ib" data-pal="malla">${M.id===p.id?`Actualizar la malla con la Rev. ${p.rev||1}`:'Usar como malla de ejes'}</button>`:''}`:`<button type="button" class="ib pri" data-pal="ok"${S.ready?'':' disabled'}>Marcar como listo</button>`}</div>`:'<p class="note">Lo verifican el administrador y Oficina Técnica.</p>'}
   <p class="note">${ok?'':ok2?'Ejes y escala están bien: ya puedes seguir con los apoyos. ':''}Hasta que esté listo, este plano no se puede vincular a Sectorización, Plan diario ni Metrados.</p>`}
/* paso 3 */
/** grupo de cada apoyo: columnas por sección (las secciones con una sola columna van juntas), placas y muros en un grupo cada uno */
function pdgGk(A){const c=new Map();for(const a of A)if(a.cls==='col')c.set(pdgSec(a),(c.get(pdgSec(a))||0)+1);return A.map(a=>a.cls!=='col'?a.cls+'|':c.get(pdgSec(a))>1?'col|'+pdgSec(a):'col|otras')}
function pdgGroups(A,K){const G=new Map();A.forEach((a,i)=>{const k=K[i];let g=G.get(k);if(!g)G.set(k,g={k,cls:a.cls,sec:k.split('|')[1],n:0,sin:0,ss:new Set()});g.n++;g.ss.add(pdgSec(a));if(a.cls==='col'&&!a.eje)g.sin++});
  const ord={col:0,pla:1,mur:2};return[...G.values()].sort((a,b)=>ord[a.cls]-ord[b.cls]||(a.sec==='otras')-(b.sec==='otras')||b.n-a.n)}
function pdgS3(p,ed,dg){const A=PDG.A,LL=PDG.LL;const Gs=pdgGroups(A,PDG.K);const cnt=k=>A.filter(a=>a.cls===k).length;const s=PDG.sel>=0?A[PDG.sel]:null;const sin=A.filter(a=>a.cls==='col'&&!a.eje).length;
  const luz=LL.map(v=>v.L).sort((a,b)=>a-b);const ap=dg&&dg.apo;const old=pdgApoOld(p,dg);
  const card=s?`<div class="pdgcard"><h5>${PDG_CLS[s.cls][1][0].toUpperCase()+PDG_CLS[s.cls][1].slice(1)}${s.eje?' '+esc(s.eje):''}</h5><dl><dt>Sección</dt><dd>${s.cls==='mur'?'muro de '+pal2(s.h)+' m de largo':esc(pdgSec(s))+' m'}</dd><dt>Área</dt><dd>${pal2(s.a)} m²</dd><dt>Cruce de ejes</dt><dd>${s.eje?esc(s.eje):'fuera de un cruce'}</dd><dt>Clase</dt><dd>${PDG_CLS[s.cls][1]} <span class="mu">(${s.cls==='mur'?'pasa de '+DXF_MURO+' m o forma un anillo':s.cls==='pla'?'lado mayor ≥ '+pal2(DXF_PLACA)+' m o ≥ '+DXF_PLACA_K+' veces el menor':'por su tamaño'})</span></dd></dl>${ed&&PAL.sel&&PAL.sel.k==='col'?`<div class="palac"><button type="button" class="ib" data-pal="sel:cdel">No es ${PDG_CLS[s.cls][1]}</button>${s.cls==='col'?`<button type="button" class="ib" data-pal="sel:csz">Ninguna de ${esc(pdgSec(s))}</button>`:''}</div>`:''}</div>`:'<p class="mu pdghint">Toca un apoyo en el plano para ver sus datos, o un grupo para resaltarlo.</p>';
  return`<h4>3 · Apoyos</h4><div class="pdgst1 ${old?'warn':ap?'ok':'info'}">${old?`<b>Los apoyos cambiaron desde la revisión</b> (hubo correcciones). Revísalos de nuevo. Antes: ${esc(ap.byN||ap.by||'')} · ${esc(fmtD(ldt(ap.t)))}`:ap?`<b>✓ Revisado</b> · ${esc(ap.byN||ap.by||'')} · ${esc(fmtD(ldt(ap.t)))}`:`<b>${A.length} apoyos reconocidos</b>: ${cnt('col')} columnas, ${cnt('pla')} placas${cnt('mur')?` y ${cnt('mur')} muros`:''}.`}</div>
   ${card}
   <div class="pdgg" role="list">${Gs.map(g=>`<button type="button" role="listitem" class="pdggr ${g.cls}${PDG.grp===g.k?' on':''}" data-pdg="grp:${esc(g.k)}" aria-pressed="${PDG.grp===g.k}"><span class="pdgcn">${g.n}</span><span><b>${PDG_CLS[g.cls][0]}${g.sec==='otras'?' de otras secciones':g.sec?' de '+esc(g.sec):''}</b>${g.cls==='pla'||g.sec==='otras'?`<small class="mu">${esc([...g.ss].filter(Boolean).slice(0,6).join(' · '))}${g.ss.size>6?' …':''}</small>`:''}${g.sin?`<small>${g.sin} fuera de un cruce de ejes</small>`:''}</span></button>`).join('')}</div>
   <h4>Luces libres</h4><p class="pdgp">${LL.length?`<b>${LL.length} vanos</b> entre caras de apoyos sobre los ejes${luz.length?` (de ${pal2(luz[0])} a ${pal2(luz[luz.length-1])} m)`:''}. La franja verde es el <b>tercio central</b> de cada uno: Sectorización de Casco la muestra como sugerencia para ubicar las juntas.`:'No se encontraron vanos entre apoyos sobre los ejes.'}</p>
   <p class="note">La franja aparece en todos los vanos entre apoyos, haya viga o no (las vigas se revisan en el paso 4).${sin?` ${sin} columna(s) quedan fuera de un cruce de ejes: revísalas.`:''} Si sobra un apoyo, tócalo y elige «No es…»; si falta, agrégalo trazando sus esquinas.</p>
   ${ed?`<div class="lqbtns"><button type="button" class="ib" data-pal="colAdd">+ Agregar columna</button><button type="button" class="ib pri" data-pdg="ok3">${ap?'Marcar revisado de nuevo':'Apoyos revisados'}</button></div>`:''}`}
async function pdgClick(e){if(e.target.closest('[data-pal]')){await palClick(e);return}   /* acciones de Alistar (planos-alistar.js), aquí mismo */
  const b=e.target.closest('[data-pdg]');if(!b||b.disabled)return;const k=b.dataset.pdg;const p=pdgP();if(!p)return;
  if(k==='x'){pdgClose();return}
  if(k==='undo'||k==='redo'){await pdgUndo(k==='redo');return}
  if(k==='fit'){PDG.tv&&PDG.tv.fitView(true);return}
  if(k==='ter'){PDG.ter=!PDG.ter;pdgRender();return}
  if(k.startsWith('st:')){const i=+k.slice(3);if(i>=1&&i<=6){if(PLM.on)plmToggle();PDG.step=i;PDG.sel=-1;PDG.grp='';PDG.vs='';PDG.lsel='';PDG.vdes=false;if(PDG.vm)PDG.vm.clear();if(PDG.lm)PDG.lm.clear();PAL.sel=null;PAL.prev=null;pdgRender()}return}
  if(k.startsWith('grp:')){const g=k.slice(4);PDG.grp=PDG.grp===g?'':g;PDG.sel=-1;PAL.sel=null;pdgRender();return}
  if(k==='recal'){if(!plAlEd(p)||!plEdOf(p))return;if(!await uiAsk({title:'¿Recalcular el calce con el PDF?',text:'Se vuelve a calzar el dibujo del DXF sobre el PDF y se mueven con él las correcciones y el contorno. Tarda unos segundos.',ok:'Recalcular'}))return;await plDxfRecalceRun(p);return}
  if(k==='edit'){plEdit(p,b);return}
  if(k.startsWith('vg:')||k==='ok4'){await pdgVgClick(k,p,b);return}
  if(k.startsWith('ls:')||k==='ok5'){await pdgLsClick(k,p,b);return}
  if(k.startsWith('rs:')||k==='ok6'){await pdgResClick(k,p);return}
  if(!plAlEd(p))return;
  if(k==='ok1'){const D=PDG.D||{};const who={by:me.email,byN:me.name||me.email,t:NOW()};const old=pdgDg(p);
    const o={dg:{rev:p.rev||1,cod:D.cod||'',tit:D.tit||'',disc:D.disc||'',esc:D.esc||'',fecha:D.fecha||'',arch:D.arch||'',titp:D.titp||'',nfp:D.nfp||[],losa:D.losa||[],sc:D.sc||'',...who,...(old&&old.apo?{apo:old.apo}:{}),...(old&&old.vig?{vig:old.vig}:{}),...(old&&old.los?{los:old.los}:{}),...(old&&old.hp?{hp:old.hp}:{}),...(old&&old.res?{res:old.res}:{})}};
    if(!plUsable(p)){const A=palAlc(p);o.alc={rev:p.rev||1,chk:{...A.chk,datos:{n:(A.chk.datos&&A.chk.datos.n)||'',t:who.t,by:who.by}}}}
    await palSet(p,o,'Datos generales confirmados.');return}
  if(k==='ok3'){const dg=pdgDg(p);if(!dg){toast('Primero confirma los datos generales (paso 1).');return}const A=PDG.A;const n={};for(const a of A)n[a.cls]=(n[a.cls]||0)+1;
    await palSet(p,{'dg.apo':{by:me.email,byN:me.name||me.email,t:NOW(),n,v:PDG.LL.length,fx:pdgFxSig(p)}},'Apoyos revisados.');return}}
/** toque en el plano. Paso 2: elige un eje, una línea sin nombre o cualquier trazo (como en Alistar). Paso 3: el apoyo más chico que
    contiene el punto, o el más cercano a 12 px */
function pdgTap(cx,cy){if(!PDG.on||PLM.on)return;const v=PDG.tv;const w=v.toWorld(cx,cy);const a0=v.toScreen(0,0),a1=v.toScreen(1,0);const zz=Math.hypot(a1.x-a0.x,a1.y-a0.y)||1;
  if(PDG.step===2){if(!PAL.C)return;PAL.sel=palPick(PAL.C,w,14/zz);PAL.prev=null;pdgRender();return}
  if(PDG.step===4){pdgVgTap(w,6/zz);return}
  if(PDG.step===5){pdgLsTap(w);return}
  if(PDG.step!==3||!PDG.A)return;const tol=12/zz;let best=-1,ba=Infinity;
  PDG.A.forEach((a,i)=>{if(a.cls==='mur')return;if(w.x<a.bb[0]-tol||w.x>a.bb[2]+tol||w.y<a.bb[1]-tol||w.y>a.bb[3]+tol)return;const ar=(a.bb[2]-a.bb[0])*(a.bb[3]-a.bb[1]);if(ar<ba){ba=ar;best=i}});
  if(best<0){let bd=tol;PDG.A.forEach((a,i)=>{if(a.cls!=='mur')return;const P=a.p,n=P.length/2;for(let j=0;j<n;j++){const q=(j+1)%n;const x1=P[2*j],y1=P[2*j+1],dx=P[2*q]-x1,dy=P[2*q+1]-y1,l2=dx*dx+dy*dy||1;const t=Math.max(0,Math.min(1,((w.x-x1)*dx+(w.y-y1)*dy)/l2));const d=Math.hypot(w.x-x1-t*dx,w.y-y1-t*dy);if(d<bd){bd=d;best=i}}})}
  PDG.sel=best;PDG.grp='';const a=best>=0?PDG.A[best]:null;
  /* la misma selección que usa Alistar, para «No es columna» desde la ficha */
  /* el punto de la corrección tiene que caer dentro de la figura (una placa en L tiene el centro afuera) y solo en ella: `colDel` quita
     todas las figuras que lo contienen (dentro de un muro en anillo se llevaría también el muro) */
  let q=null;if(a&&a.cls!=='mur'){q=palPip(a.p,w.x,w.y)?{x:w.x,y:w.y}:palInPt(a.p,[]);if(!q||!palPip(a.p,q.x,q.y)||PDG.R.col.filter(c=>palPip(c.p,q.x,q.y)).length!==1)q=null}
  PAL.sel=q?{k:'col',p:a.p,x:q.x,y:q.y,add:!!a.add}:null;pdgRender()}
/** dibujo encima del plano: solo lo del paso */
function pdgDraw(g,V){const p=pdgP();if(!p||!p.dxf||!PDG.R)return;const s=V.toScreen.bind(V);const lt=(P,cl)=>{g.beginPath();for(let i=0;i+1<P.length;i+=2){const q=s(P[i],P[i+1]);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)}if(cl)g.closePath()};
  const a0=s(0,0),a1=s(1,0);const z=Math.hypot(a1.x-a0.x,a1.y-a0.y)||1;const mpp=p.dxf.mpp;
  if(PDG.step===2&&PAL.C){const sh=PAL.show;PAL.show=PDG_SHOW;try{palDraw(g,V)}finally{PAL.show=sh}g.setLineDash([]);g.globalAlpha=1;return}
  if(PDG.step>=2){g.setLineDash([14,4,3,4]);g.lineWidth=1.4;g.strokeStyle=PDG.step===2?'#C2410C':'rgba(194,65,12,.45)';g.font='600 12px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
    for(const e of PDG.R.ej){lt(e.p,false);g.stroke();const q=s(e.p[0],e.p[1]);g.setLineDash([]);g.fillStyle=PDG.step===2?'#C2410C':'rgba(194,65,12,.7)';g.beginPath();g.arc(q.x,q.y,10,0,2*Math.PI);g.fill();g.fillStyle='#fff';g.fillText(e.n,q.x,q.y);g.setLineDash([14,4,3,4])}g.setLineDash([])}
  if(PDG.step===4){pdgVgDraw(g,s,z);return}
  if(PDG.step>=5){pdgLsDraw(g,s,z);return}
  if(PDG.step!==3)return;
  if(PDG.ter){g.lineCap='butt';g.strokeStyle='rgba(31,157,99,.5)';g.lineWidth=Math.max(5,Math.min(26,0.5/mpp*z));for(const v of PDG.LL){const t=dxfTercio(v);const a=s(t[0],t[1]),b=s(t[2],t[3]);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}}
  const col={col:['rgba(51,65,85,.82)','#1E293B'],pla:['rgba(112,72,232,.6)','#5B34C9'],mur:['rgba(112,72,232,0)','#5B34C9']};
  PDG.A.forEach((a,i)=>{const dim=PDG.grp&&PDG.grp!==PDG.K[i];lt(a.p,true);g.globalAlpha=dim?.25:1;if(a.cls!=='mur'){g.fillStyle=col[a.cls][0];g.fill()}g.lineWidth=a.cls==='mur'?3:1.2;g.strokeStyle=col[a.cls][1];g.stroke();
    if(a.cls==='col'&&!a.eje&&!dim){const c=s(a.x,a.y);g.lineWidth=2;g.strokeStyle='#D97706';g.beginPath();g.arc(c.x,c.y,Math.max(9,a.h/mpp*z*.9),0,2*Math.PI);g.stroke()}
    if(i===PDG.sel||(PDG.grp&&!dim)){g.globalAlpha=1;lt(a.p,true);g.lineWidth=i===PDG.sel?4:2.5;g.strokeStyle='#EAB308';g.stroke()}});g.globalAlpha=1}
