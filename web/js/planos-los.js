"use strict";
/* Planos › Digitalizar la planta › paso 5 «Losas y huecos» (etapa 3 de `docs/ia/planos.md` «Estructuras: hasta dónde digitalizar la planta»).

   La app encuentra sola las zonas cerradas de la planta y el usuario revisa las dudosas:
   - `dxfLosaGeo(R, A, T, mpp)` (pura): cuadrícula de 5 cm sobre la planta; se bloquean los apoyos, las vigas vivas (listas y por revisar) y
     las líneas de la capa de caras (`R.ln`); cada grupo de celdas libres conectadas es una zona. La zona que toca el borde de la cuadrícula es
     el exterior y no cuenta; tampoco las rendijas (ancho medio < 12 cm: líneas dobles del dibujo). Las zonas chicas (< 0,80 m²) vecinas,
     separadas solo por una línea, se juntan: tres o más juntas son los pasos de una escalera.
   - `dxfLosas(geo, opt)` (pura): clasifica cada zona y aplica las decisiones del usuario. Tipos: `los` paño de losa, `esc` escalera, `duc`
     ducto, `vac` vacío o tragaluz, `no` no cuenta. Sola: ≥ 1 m² sin nada raro → paño de losa (lista); un texto de adentro (ESCALERA, DUCTO,
     VACÍO…) o un hueco del contorno (`ctn.H`) → ese tipo; fuera del contorno → no cuenta; chica → por revisar (se sugiere ducto); pasos de
     escalera → por revisar (se sugiere escalera). Espesor: el de la nota general del plano (`dg.losa`) salvo «h=…» escrito adentro; nivel: el
     NFP escrito adentro o el primero del título.
   - Decisiones en `plb.fix.L` (como todo en Digitalizar; no desalistan el plano): `lsTp {x,y,tp}`, `lsH {x,y,h}`, `lsNfp {x,y,n}` y `lsBox {x,y,b:[x0,y0,x1,y1]}`
     (borde ajustado arrastrando los controles de la zona elegida), ancladas a un punto de adentro de la zona.
   - «Losas revisadas» guarda `dg.los {by, byN, t, n, a, fx}`; si después cambian las correcciones, pide revisar de nuevo.
   No es de Casco: vive en Planos y puede pasar a la obra sin `casco*.js`. */

const DXF_LS={res:0.05,max:6e6,min:0.05,sliver:0.12,chica:1,paso:0.8,esc:3};
const DXF_LS_ARM={mac:'maciza',ah:'aligerada, viguetas ↔',av:'aligerada, viguetas ↕'};
const DXF_LS_TP={los:'paño de losa',esc:'escalera',duc:'ducto',vac:'vacío o tragaluz',no:'no cuenta'};
/** zonas cerradas de la planta → {x0,y0,c (px por celda),W,H,res,zc:Int32Array (zona + 1 de cada celda; 0 = ninguna),
    Z:[{i,a (m²),x,y (punto de adentro, px),bb:[x0,y0,x1,y1] px,n (componentes juntadas),box?,dead?}]}; boxes = correcciones `lsBox` */
function dxfLosaGeo(R,A,T,mpp,boxes){const P=[];for(const e of R.ej||[])P.push(e.p[0],e.p[1],e.p[2],e.p[3]);for(const a of A||[])P.push(a.bb[0],a.bb[1],a.bb[2],a.bb[3]);for(const t of T||[])for(const v of t.P)P.push(v);
  const ln=R.ln||[];for(let i=0;i<ln.length;i++)P.push(ln[i]);if(P.length<4)return{x0:0,y0:0,c:1,W:0,H:0,res:DXF_LS.res,zc:new Int32Array(0),Z:[]};
  let bx0=Infinity,by0=Infinity,bx1=-Infinity,by1=-Infinity;for(let i=0;i+1<P.length;i+=2){if(P[i]<bx0)bx0=P[i];if(P[i]>bx1)bx1=P[i];if(P[i+1]<by0)by0=P[i+1];if(P[i+1]>by1)by1=P[i+1]}
  let res=DXF_LS.res;while(((bx1-bx0)*mpp/res+4)*((by1-by0)*mpp/res+4)>DXF_LS.max)res*=2;const c=res/mpp;const x0=bx0-2*c,y0=by0-2*c;const W=Math.ceil((bx1-bx0)/c)+4,H=Math.ceil((by1-by0)/c)+4;
  const G=new Uint8Array(W*H);
  /* relleno de un polígono por filas (par-impar): las celdas cuyo centro queda adentro */
  const fill=Q=>{const n=Q.length/2;let ya=Infinity,yb=-Infinity;for(let i=0;i<n;i++){const y=Q[2*i+1];if(y<ya)ya=y;if(y>yb)yb=y}
    const j0=Math.max(0,Math.floor((ya-y0)/c-.5)),j1=Math.min(H-1,Math.ceil((yb-y0)/c-.5));const X=[];
    for(let j=j0;j<=j1;j++){const y=y0+(j+.5)*c;X.length=0;for(let i=0,k=n-1;i<n;k=i++){const yi=Q[2*i+1],yk=Q[2*k+1];if((yi>y)!==(yk>y))X.push(Q[2*i]+(y-yi)*(Q[2*k]-Q[2*i])/(yk-yi))}
      X.sort((a,b)=>a-b);for(let q=0;q+1<X.length;q+=2){const i0=Math.max(0,Math.ceil((X[q]-x0)/c-.5)),i1=Math.min(W-1,Math.floor((X[q+1]-x0)/c-.5));for(let i=i0;i<=i1;i++)G[j*W+i]=1}}};
  const line=(xa,ya,xb,yb)=>{const n=Math.max(1,Math.ceil(Math.hypot(xb-xa,yb-ya)/(c/2)));for(let k=0;k<=n;k++){const i=Math.floor((xa+(xb-xa)*k/n-x0)/c),j=Math.floor((ya+(yb-ya)*k/n-y0)/c);if(i>=0&&j>=0&&i<W&&j<H&&!G[j*W+i])G[j*W+i]=2}};
  for(const a of A||[]){if(a.cls==='mur'){const Q=a.p,n=Q.length/2;for(let i=0;i<n;i++){const k=(i+1)%n;line(Q[2*i],Q[2*i+1],Q[2*k],Q[2*k+1])}}else fill(a.p)}
  for(const t of T||[])if(t.st==='ok'||t.st==='rev')fill(t.P);
  for(let i=0;i+3<ln.length;i+=4)line(ln[i],ln[i+1],ln[i+2],ln[i+3]);
  /* componentes de celdas libres (4 vecinos) */
  const lab=new Int32Array(W*H);const st=new Int32Array(W*H);const C=[null];
  for(let s=0;s<W*H;s++){if(G[s]||lab[s])continue;const id=C.length;const o={n:0,per:0,edge:false,i0:W,j0:H,i1:0,j1:0,sx:0,sy:0,f:s};C.push(o);let sp=0;st[sp++]=s;lab[s]=id;
    while(sp){const q=st[--sp];const i=q%W,j=(q-i)/W;o.n++;o.sx+=i;o.sy+=j;if(i<o.i0)o.i0=i;if(i>o.i1)o.i1=i;if(j<o.j0)o.j0=j;if(j>o.j1)o.j1=j;
      if(i===0||j===0||i===W-1||j===H-1)o.edge=true;
      if(i>0){const r=q-1;if(G[r])o.per++;else if(!lab[r]){lab[r]=id;st[sp++]=r}}else o.per++;
      if(i<W-1){const r=q+1;if(G[r])o.per++;else if(!lab[r]){lab[r]=id;st[sp++]=r}}else o.per++;
      if(j>0){const r=q-W;if(G[r])o.per++;else if(!lab[r]){lab[r]=id;st[sp++]=r}}else o.per++;
      if(j<H-1){const r=q+W;if(G[r])o.per++;else if(!lab[r]){lab[r]=id;st[sp++]=r}}else o.per++}}
  const r2=res*res;const vale=o=>!o.edge&&o.n*r2>=DXF_LS.min&&2*o.n*r2/(o.per*res)>=DXF_LS.sliver;
  /* las chicas separadas por una sola línea se juntan (los pasos de una escalera) */
  const par=C.map((o,i)=>i);const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i};const chica=i=>i>0&&vale(C[i])&&C[i].n*r2<DXF_LS.paso;
  for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const q=j*W+i;if(G[q]!==2)continue;let a=lab[q-1],b=lab[q+1];if(a!==b&&chica(a)&&chica(b))par[find(a)]=find(b);a=lab[q-W];b=lab[q+W];if(a!==b&&chica(a)&&chica(b))par[find(a)]=find(b)}
  const map=new Int32Array(C.length);const Z=[];const byRoot=new Map();
  for(let id=1;id<C.length;id++){const o=C[id];if(!vale(o))continue;const r=find(id);let z=byRoot.get(r);if(!z){z={i:Z.length,n:0};byRoot.set(r,z);Z.push(z)}z.n++;map[id]=z.i+1}
  /* zona de cada celda (zona + 1; 0 = ninguna) */
  const zc=new Int32Array(W*H);for(let q=0;q<W*H;q++)zc[q]=map[lab[q]];
  const meas=()=>{for(const z of Z){z.cells=0;z.sx=0;z.sy=0;z.i0=W;z.j0=H;z.i1=-1;z.j1=-1;z.f=-1}
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){const v=zc[j*W+i];if(!v)continue;const z=Z[v-1];z.cells++;z.sx+=i;z.sy+=j;if(i<z.i0)z.i0=i;if(i>z.i1)z.i1=i;if(j<z.j0)z.j0=j;if(j>z.j1)z.j1=j;if(z.f<0)z.f=j*W+i}};
  meas();
  /* bordes ajustados a mano (`lsBox {x,y,b}`): la zona gana lo que el rectángulo nuevo cubre fuera de su caja de antes (menos vigas y apoyos) y
     pierde lo que quedó fuera de él; adentro de la caja de antes no cambia (un paño en L sigue en L). Una zona tragada casi entera desaparece */
  const cell=(x,y)=>{const i=Math.floor((x-x0)/c),j=Math.floor((y-y0)/c);return i<0||j<0||i>=W||j>=H?-1:j*W+i};
  const BX=(boxes||[]).filter(f=>f&&((f.k==='lsBox'&&Array.isArray(f.b)&&f.b.length===4&&typeof f.x==='number')||(f.k==='lsAdd'&&Array.isArray(f.p)&&f.p.length>=6)));
  if(BX.length){const c0=Z.map(z=>z.cells);
    for(const f of BX){
      /* zona trazada a mano (`lsAdd {p, tp}`): todo lo que cae dentro del polígono, menos vigas y apoyos, pasa a una zona nueva */
      if(f.k==='lsAdd'){const Q=f.p,n=Q.length/2;let ya=Infinity,yb=-Infinity;for(let i=0;i<n;i++){const y=Q[2*i+1];if(y<ya)ya=y;if(y>yb)yb=y}const id=Z.length+1;let any=false;const X=[];
        for(let j=Math.max(0,Math.floor((ya-y0)/c-.5)),j1=Math.min(H-1,Math.ceil((yb-y0)/c-.5));j<=j1;j++){const y=y0+(j+.5)*c;X.length=0;for(let i=0,k=n-1;i<n;k=i++){const yi=Q[2*i+1],yk=Q[2*k+1];if((yi>y)!==(yk>y))X.push(Q[2*i]+(y-yi)*(Q[2*k]-Q[2*i])/(yk-yi))}
          X.sort((a,b)=>a-b);for(let q=0;q+1<X.length;q+=2)for(let i=Math.max(0,Math.ceil((X[q]-x0)/c-.5)),i1=Math.min(W-1,Math.floor((X[q+1]-x0)/c-.5));i<=i1;i++)if(G[j*W+i]!==1){zc[j*W+i]=id;any=true}}
        if(any){Z.push({i:id-1,n:1,add:1,fid:f.id||'',atp:f.tp||'los'});c0.push(0);meas()}continue}
      const q0=cell(f.x,f.y);const zi=q0<0?-1:zc[q0]-1;if(zi<0)continue;const z=Z[zi];if(z.i1<0)continue;const a0=Math.max(0,Math.round((Math.min(f.b[0],f.b[2])-x0)/c)),a1=Math.min(W-1,Math.round((Math.max(f.b[0],f.b[2])-x0)/c)-1),b0=Math.max(0,Math.round((Math.min(f.b[1],f.b[3])-y0)/c)),b1=Math.min(H-1,Math.round((Math.max(f.b[1],f.b[3])-y0)/c)-1);
      if(a1<a0||b1<b0)continue;const o=[z.i0,z.j0,z.i1,z.j1];
      for(let j=o[1];j<=o[3];j++)for(let i=o[0];i<=o[2];i++){if(i>=a0&&i<=a1&&j>=b0&&j<=b1)continue;if(zc[j*W+i]===zi+1)zc[j*W+i]=0}
      for(let j=b0;j<=b1;j++)for(let i=a0;i<=a1;i++){if(i>=o[0]&&i<=o[2]&&j>=o[1]&&j<=o[3])continue;if(G[j*W+i]!==1)zc[j*W+i]=zi+1}
      z.box=1;z.ax=f.x;z.ay=f.y;meas()}
    for(const z of Z)if(!z.box&&!z.add&&z.cells<c0[z.i]*.15){for(let j=z.j0;j<=z.j1;j++)for(let i=z.i0;i<=z.i1;i++)if(zc[j*W+i]===z.i+1)zc[j*W+i]=0;z.cells=0}}
  /* la celda de una línea es mitad de cada lado: sin esto cada paño perdía una franja de 5 cm en todo su borde (≈ 3 % en un paño de 6 × 4 m) */
  const ex=new Float64Array(Z.length);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const q=j*W+i;if(G[q]!==2||zc[q])continue;const l=zc[q-1],r=zc[q+1],u=zc[q-W],d=zc[q+W];
    if((l&&l===r)||(u&&u===d)){ex[(l&&l===r?l:u)-1]+=1;continue}const S=[];for(const v of[l,r,u,d])if(v&&!S.includes(v))S.push(v);if(!S.length)continue;const w=S.length===1?.5:1/S.length;for(const v of S)ex[v-1]+=w}
  /* punto de adentro: el ancla del ajuste a mano si sigue adentro; si no, en la fila del centro, el medio del tramo más largo */
  const out=Z.map(z=>{if(!z.cells)return{i:z.i,n:z.n,a:0,x:0,y:0,bb:[0,0,0,0],dead:1};const id=z.i+1;let px,py;
    if(z.box&&cell(z.ax,z.ay)>=0&&zc[cell(z.ax,z.ay)]===id){px=z.ax;py=z.ay}else{const j=Math.round(z.sy/z.cells);let bi=-1,bl=0;for(let i=z.i0,run=0;i<=z.i1+1;i++){if(i<=z.i1&&zc[j*W+i]===id)run++;else{if(run>bl){bl=run;bi=i-run}run=0}}
      let ci,cj;if(bl){ci=bi+(bl-1)/2;cj=j}else{ci=z.f%W;cj=(z.f-ci)/W}px=x0+(Math.floor(ci)+.5)*c;py=y0+(cj+.5)*c}
    return{i:z.i,n:z.n,box:z.box?1:0,add:z.add?1:0,fid:z.fid||'',atp:z.atp||'',a:Math.round((z.cells+ex[z.i])*r2*100)/100,x:px,y:py,bb:[x0+z.i0*c,y0+z.j0*c,x0+(z.i1+1)*c,y0+(z.j1+1)*c]}});
  return{x0,y0,c,W,H,res,zc,Z:out}}
/** la zona (índice) que contiene el punto, o -1 */
function dxfLosaAt(geo,x,y){if(!geo||!geo.W)return-1;const i=Math.floor((x-geo.x0)/geo.c),j=Math.floor((y-geo.y0)/geo.c);if(i<0||j<0||i>=geo.W||j>=geo.H)return-1;return geo.zc[j*geo.W+i]-1}
/** zonas clasificadas → {Z:[{k,i,a,x,y,bb,n,tp ('' si falta decidir),sug,st:'ok'|'rev',g,man,h,hman,nfp,nman,txt}]}
    opt: {tx:[{s,x,y}], ctn:{P,H}|null, h0, nfp0, fixL} */
function dxfLosas(geo,opt){const o=opt||{};const Z=geo.Z.filter(z=>!z.dead).map(z=>({...z,k:'z:'+Math.round(z.x)+','+Math.round(z.y),tp:'',sug:'',st:'ok',g:'',man:0,h:o.h0||null,hman:0,nfp:o.nfp0||'',nman:0,txt:''}));
  const ctn=o.ctn&&Array.isArray(o.ctn.P)&&o.ctn.P.length>=6?o.ctn:null;const HH=ctn&&Array.isArray(ctn.H)?ctn.H.filter(h=>h&&Array.isArray(h.p)&&h.p.length>=6):[];
  for(const z of Z){if(z.add){z.tp=DXF_LS_TP[z.atp]?z.atp:'los';z.man=1;z.g='man';z.txt='trazada por ti'}else if(z.n>=DXF_LS.esc){z.sug='esc';z.st='rev';z.g='esc'}else if(ctn&&!dxfPip(ctn.P,z.x,z.y)){z.tp='no';z.g='fuera'}else if(HH.some(h=>dxfPip(h.p,z.x,z.y))){z.tp='vac';z.g='hue';z.txt='hueco del contorno'}
    else if(z.a<DXF_LS.chica){z.sug='duc';z.st='rev';z.g='chica'}else{z.tp='los';z.g='ok'}}
  const ZI=[];for(const z of Z)ZI[z.i]=z;
  /* lo escrito adentro: tipo de hueco, espesor y nivel */
  for(const t of o.tx||[]){const zi=dxfLosaAt(geo,t.x,t.y);if(zi<0)continue;const z=ZI[zi];if(!z)continue;const s=String(t.s||'');
    const tp=/ESCALERA/i.test(s)?'esc':/\bDUCTO|MONTANTE/i.test(s)?'duc':/VAC[IÍ]O|TRAGALUZ|DOBLE ALTURA/i.test(s)?'vac':'';if(tp&&z.g!=='fuera'&&!z.add){z.tp=tp;z.sug='';z.st='ok';z.g='hue';z.txt=s.slice(0,40)}
    let m=/N\.?\s*F\.?\s*P\.?\s*[=:]?\s*([+\-±]?\s*\d+(?:[.,]\d+)?)/i.exec(s);if(m)z.nfp=(/^\s*[+\-±]/.test(m[1])?'':'+')+m[1].replace(/\s+/g,'');
    m=/\bh\s*\.?\s*=\s*([.,]?\d+(?:[.,]\d+)?)/i.exec(s);if(m){const h=parseFloat(m[1].replace(',','.').replace(/^\./,'0.'));if(h>=0.05&&h<=1.5)z.h=h}}
  /* tipo de losa de cada paño (para las juntas de Sectorización, E.060 6.4.4): 'mac' maciza, 'ah' aligerada con viguetas horizontales en el plano, 'av' verticales; '' = falta decirlo. Sola: la nota general del plano si dice MACIZA */
  const a0=o.arm0==='maciza'?'mac':'';for(const z of Z)z.arm=a0;
  for(const f of o.fixL||[]){if(!f||typeof f.k!=='string'||!f.k.startsWith('ls')||typeof f.x!=='number')continue;const zi=dxfLosaAt(geo,f.x,f.y);if(zi<0)continue;const z=ZI[zi];if(!z)continue;
    if(f.k==='lsTp'&&DXF_LS_TP[f.tp]){z.tp=f.tp;z.st='ok';z.man=1;z.g=f.tp==='no'?'no':'man'}else if(f.k==='lsH'&&f.h>0){z.h=+f.h;z.hman=1}else if(f.k==='lsNfp'&&f.n){z.nfp=String(f.n);z.nman=1}else if(f.k==='lsArm'&&DXF_LS_ARM[f.a]){z.arm=f.a;z.aman=1}}
  const band=1/((geo.res/geo.c)||1);Z.sort((p,q)=>Math.round(p.y/band)-Math.round(q.y/band)||p.x-q.x);return{Z}}
/** totales: paños de losa (área, concreto, m² sin espesor) y huecos por tipo */
function pdgLsTot(Z){const t={n:0,a:0,vol:0,sin:0,esc:0,duc:0,vac:0};for(const z of Z){if(z.st!=='ok')continue;if(z.tp==='los'){t.n++;t.a+=z.a;if(z.h)t.vol+=z.a*z.h;else t.sin+=z.a}else if(t[z.tp]!=null)t[z.tp]+=z.a}return t}

/* ---------- pantalla: paso 5 ---------- */
const PLS_G=[['ok','Paños de losa','zonas de 1 m² o más entre vigas y apoyos','vok'],['esc','Posibles escaleras','varios pasos juntos','vrev'],['chica','Zonas chicas','menos de 1 m²: ducto, vacío o parte de la losa','vrev'],
  ['hue','Huecos leídos del plano','por su texto o por el contorno','vok'],['man','Decididas por ti','','vok'],['fuera','Fuera del contorno','no cuentan','vdes'],['no','No cuentan (por ti)','','vdes']];
const PLS_COL={los:[37,99,235,90],esc:[124,58,237,110],duc:[13,148,136,120],vac:[219,39,119,95],no:[100,116,139,60],rev:[217,119,6,125]};
const pdgLsSel=()=>PDG.LS&&PDG.lsel?PDG.LS.Z.find(z=>z.k===PDG.lsel)||null:null;
const pdgLsMulti=()=>PDG.LS&&PDG.lm&&PDG.lm.size?PDG.LS.Z.filter(z=>PDG.lm.has(z.k)):[];
const pdgLsVis=z=>z.tp!=='no'||PDG.vdes||PDG.grp===z.g||z.k===PDG.lsel||(PDG.lm&&PDG.lm.has(z.k));
const pdgLsSig=p=>palFix(p).L.filter(f=>f.k!=='lsArm').map(f=>f.id).join(',');   /* decir el tipo de losa de un paño (lsArm) no pide revisar las zonas de nuevo */
const pdgLsOld=(p,dg)=>!!(dg&&dg.los&&(dg.los.fx||'')!==pdgLsSig(p)&&(dg.los.fx||'')!==palFix(p).L.map(f=>f.id).join(','));
/** zonas del plano: la cuadrícula se rehace solo si cambió la geometría (no con cada decisión de losas) */
function pdgLsCalc(p){if(!PDG.VG||!PDG.R){PDG.LS=null;return}const fx=palFix(p);const gk=PDG.key.split('|').slice(0,3).join('|')+'|'+fx.L.filter(f=>!String(f.k).startsWith('ls')||f.k==='lsBox'||f.k==='lsAdd').map(f=>f.id).join(',');   /* de las decisiones de losas, solo el borde ajustado (lsBox) y las zonas trazadas (lsAdd) cambian la cuadrícula */
  if(PDG.lgk!==gk||!PDG.LG){PDG.lgk=gk;PDG.LG=dxfLosaGeo(PDG.R,PDG.A,PDG.VG.T,p.dxf.mpp,fx.L.filter(f=>f.k==='lsBox'||f.k==='lsAdd'));PDG.lsk=''}
  const dg=pdgDg(p);const D=PDG.D||{};const lo=(dg&&dg.losa&&dg.losa[0])||(D.losa&&D.losa[0])||null;const nf=(dg&&dg.nfp&&dg.nfp[0])||(D.nfp&&D.nfp[0])||'';const ct=palCtn(p);
  const sk=gk+'|'+fx.L.map(f=>f.id).join(',')+'|'+(lo?lo.h+(lo.tipo||''):'')+'|'+nf+'|'+(ct?JSON.stringify([ct.P,ct.H||[]]):'');
  if(PDG.lsk===sk&&PDG.LS)return;PDG.lsk=sk;PDG.LS=dxfLosas(PDG.LG,{tx:dxfTexts(PDG.G),ctn:ct,h0:lo?lo.h:null,nfp0:nf,arm0:lo?lo.tipo:'',fixL:fx.L});PDG.lmk='';
  if(PDG.lkeep){const zi=dxfLosaAt(PDG.LG,PDG.lkeep.x,PDG.lkeep.y);const z=PDG.LS.Z.find(q=>q.i===zi);if(z)PDG.lsel=z.k;PDG.lkeep=null}}
function pdgS5(p,ed,dg){const LS=PDG.LS;if(!LS)return'<h4>5 · Losas y huecos</h4><p class="mu">Sin geometría.</p>';const Z=LS.Z;const n=g=>Z.filter(z=>z.g===g).length;const nRev=Z.filter(z=>z.st==='rev').length;const tot=pdgLsTot(Z);
  const s=pdgLsSel();const ls=dg&&dg.los;const old=pdgLsOld(p,dg);const MS=pdgLsMulti();
  const tpB=(pre,cur)=>[['los','Losa'],['esc','Escalera'],['duc','Ducto'],['vac','Vacío o tragaluz'],['no','No cuenta']].map(([k,t])=>`<button type="button" class="ib${cur===k?' pri':''}" data-pdg="${pre}${k}">${t}</button>`).join('');
  const armB=(pre,cur)=>Object.keys(DXF_LS_ARM).map(k=>`<button type="button" class="ib${cur===k?' pri':''}" data-pdg="${pre}${k}" title="${k==='mac'?'Losa maciza':'Losa aligerada: hacia dónde van las viguetas en el plano'}">${k==='mac'?'Maciza':k==='ah'?'Aligerada ↔':'Aligerada ↕'}</button>`).join('');const nArm=Z.filter(z=>z.tp==='los'&&z.st==='ok'&&!z.arm).length;
  const askArm=ed&&nArm?`<div class="callout" id="pdgarm"><b>¿La losa es maciza o aligerada?</b> ${nArm} paño${nArm>1?'s':''} no lo dice${nArm>1?'n':''}. Sectorización lo usa para revisar las juntas.<div class="palac"><button type="button" class="ib" data-pdg="ls:ag:mac">Todos macizos</button><button type="button" class="ib" data-pdg="ls:ag:ah">Todos aligerados ↔</button><button type="button" class="ib" data-pdg="ls:ag:av">Todos aligerados ↕</button></div><span class="mu">La flecha es la dirección de las viguetas en el plano. Si hay de varios tipos, elige los paños con Ctrl+clic y márcalos.</span></div>`:'';
  const card=MS.length?`<div class="pdgcard"><h5>${MS.length} zona${MS.length>1?'s':''} elegida${MS.length>1?'s':''}</h5><p class="mu pdghint">${pal2(MS.reduce((a,z)=>a+z.a,0))} m² en total. Sigue con <kbd>Ctrl</kbd>+clic para sumar o quitar.</p>${ed?`<div class="palac">${tpB('ls:m:','')}</div>${MS.some(z=>z.tp==='los')?`<div class="palac">${armB('ls:am:','')}</div>`:''}`:''}<div class="palac"><button type="button" class="ib" data-pdg="ls:mx" title="Esc">Quitar selección</button></div></div>`
    :s?`<div class="pdgcard"><h5>${s.tp?DXF_LS_TP[s.tp][0].toUpperCase()+DXF_LS_TP[s.tp].slice(1):'Zona por revisar'}</h5><dl><dt>Estado</dt><dd><b>${s.st==='rev'?'por revisar':s.man?'decidida por ti':'lista'}</b>${s.st==='rev'?`<br><span class="mu">${s.g==='esc'?`${s.n} pasos juntos: parece una escalera`:'zona chica: di qué es'}</span>`:s.txt?`<br><span class="mu">${esc(s.txt)}</span>`:''}</dd>
       <dt>Área</dt><dd>${pal2(s.a)} m²</dd>${s.tp==='los'?`<dt>Espesor</dt><dd>${s.h?pal2(s.h)+' m'+(s.hman?' <span class="mu">(a mano)</span>':''):'<span class="pdgfal">falta</span>'}</dd><dt>Nivel</dt><dd>${s.nfp?'NFP '+esc(s.nfp)+(s.nman?' <span class="mu">(a mano)</span>':''):'<span class="mu">—</span>'}</dd><dt>Concreto</dt><dd>${s.h?pal2(s.a*s.h)+' m³':'—'}</dd><dt>Tipo</dt><dd>${s.arm?esc(DXF_LS_ARM[s.arm])+(s.aman?' <span class="mu">(a mano)</span>':''):'<span class="pdgfal">falta: maciza o aligerada</span>'}</dd>`:''}</dl>
       ${ed?`<div class="palac">${tpB('ls:t:',s.tp||s.sug)}</div><div class="palac">${s.tp==='los'?'<button type="button" class="ib" data-pdg="ls:h">Espesor…</button><button type="button" class="ib" data-pdg="ls:nfp">Nivel…</button>':''}${s.tp==='los'?armB('ls:a:',s.arm):''}${s.add?'<button type="button" class="ib" data-pdg="ls:del">Quitar esta zona</button>':s.man||s.hman||s.nman||s.aman||s.box?'<button type="button" class="ib" data-pdg="ls:rst" title="Vuelve a lo que la app leyó">↶ Deshacer</button>':''}</div><p class="mu pdghint">${s.box?'Borde ajustado por ti. ':''}Arrastra los círculos de los bordes para ampliarla o reducirla: se pegan al dibujo (con <kbd>Alt</kbd>, libre). Lo que cubra pasa a esta zona; si se traga a otra, esa desaparece.</p>`:''}</div>`
    :`<p class="mu pdghint">Toca una zona en el plano para ver sus datos. ${ed?'Con «Siguiente dudosa» recorres las que hay que revisar: <kbd>Enter</kbd> acepta lo sugerido, <kbd>Supr</kbd> la deja en «no cuenta», <kbd>→</kbd> pasa a la siguiente. Con <kbd>Ctrl</kbd>+clic eliges varias.':''}</p>`;
  const g=PLS_G.find(x=>x[0]===PDG.grp);const gn=g?n(g[0]):0;const bulk=ed&&g&&gn&&(g[0]==='esc'||g[0]==='chica')?`<p class="mu pdghint">Las ${gn} de este grupo son:</p><div class="palac">${tpB('ls:g:','')}</div>`:'';
  return`<h4>5 · Losas y huecos</h4><div class="pdgst1 ${old?'warn':ls?'ok':nRev?'warn':'info'}">${old?`<b>Las zonas cambiaron desde la revisión</b> (hubo correcciones). Revísalas de nuevo. Antes: ${esc(ls.byN||ls.by||'')} · ${esc(fmtD(ldt(ls.t)))}`:ls?`<b>✓ Revisado</b> · ${esc(ls.byN||ls.by||'')} · ${esc(fmtD(ldt(ls.t)))}`:`<b>${tot.n} paño${tot.n===1?'':'s'} de losa</b> (${pal2(tot.a)} m²)${nRev?` y <b>${nRev} zonas por revisar</b>`:''}.`}</div>
   ${askArm}${card}
   <div class="pdgg" role="list">${PLS_G.filter(x=>n(x[0])).map(x=>`<button type="button" role="listitem" class="pdggr ${x[3]}${PDG.grp===x[0]?' on':''}" data-pdg="grp:${x[0]}" aria-pressed="${PDG.grp===x[0]}"><span class="pdgcn">${n(x[0])}</span><span><b>${x[1]}</b>${x[2]?`<small class="mu">${x[2]}</small>`:''}</span></button>`).join('')}</div>
   ${bulk}
   <h4>Totales</h4><p class="pdgp">Losa: <b>${pal2(tot.a)} m²</b> en ${tot.n} paño${tot.n===1?'':'s'} · concreto ≈ <b>${pal2(tot.vol)} m³</b>${tot.sin>0.005?` (${pal2(tot.sin)} m² sin espesor)`:''} · encofrado de fondo ≈ <b>${pal2(tot.a)} m²</b>.${tot.esc+tot.duc+tot.vac>0.005?`<br>Huecos: escaleras ${pal2(tot.esc)} m² · ductos ${pal2(tot.duc)} m² · vacíos ${pal2(tot.vac)} m².`:''}</p>
   <p class="note">Cada paño es la zona libre entre caras de vigas y apoyos, medida en una cuadrícula de ${Math.round(PDG.LG.res*100)} cm (el área puede variar hasta 1 %). Si dos paños salen juntos es porque al dibujo le falta una línea entre ellos; si una viga no cierra, revísala en el paso 4. El metrado por sector llega con el paso 6.</p>
   ${ed?`<h4>Agregar a mano</h4><p class="mu pdghint">Traza la zona tocando sus esquinas (se pega al dibujo). Lo que cubra pasa a ser:</p><div class="palac"><button type="button" class="ib" data-pdg="ls:add:los">+ Losa</button><button type="button" class="ib" data-pdg="ls:add:esc">+ Escalera</button><button type="button" class="ib" data-pdg="ls:add:duc">+ Ducto</button><button type="button" class="ib" data-pdg="ls:add:vac">+ Vacío</button></div>`:''}
   ${ed?`<div class="lqbtns"><button type="button" class="ib pri" data-pdg="ok5"${nRev?` disabled title="Quedan ${nRev} por revisar"`:''}>${ls&&!old?'Marcar revisado de nuevo':'Losas revisadas'}</button></div>`:'<p class="note">Las revisan el administrador y Oficina Técnica.</p>'}`}
function pdgLsBar(ed){const nRev=PDG.LS?PDG.LS.Z.filter(z=>z.st==='rev').length:0;
  return`<span class="pdgleg"><i class="zl"></i>Losa</span><span class="pdgleg"><i class="vr"></i>Por revisar</span><span class="pdgleg"><i class="ze"></i>Escalera</span><span class="pdgleg"><i class="zd"></i>Ducto</span><span class="pdgleg"><i class="zv"></i>Vacío</span><span class="pdgsp"></span>${nRev?`<button type="button" class="ib pri" data-pdg="ls:next" title="→">Siguiente dudosa (${nRev}) ›</button>`:''}${ed?`<button type="button" class="plchip${PDG.vmm?' on':''}" data-pdg="ls:mm" aria-pressed="${!!PDG.vmm}" title="Cada toque suma o quita una zona de la selección (igual que Ctrl+clic)">Elegir varias</button>`:''}<button type="button" class="plchip${PDG.vdes?' on':''}" data-pdg="ls:des" aria-pressed="${!!PDG.vdes}">No cuentan</button><button type="button" class="ib" data-pdg="fit">Ver todo</button>`}
/** la máscara de color de las zonas (una celda = un píxel); se rehace solo si cambia lo que se ve */
function pdgLsMask(){const geo=PDG.LG,LS=PDG.LS;if(!geo||!LS||!geo.W)return null;const key=[PDG.lsk,PDG.grp,PDG.lsel,[...(PDG.lm||[])].join(';'),PDG.vdes].join('§');if(PDG.lmk===key&&PDG.lcv)return PDG.lcv;
  const cv=PDG.lcv&&PDG.lcv.width===geo.W&&PDG.lcv.height===geo.H?PDG.lcv:document.createElement('canvas');cv.width=geo.W;cv.height=geo.H;const g=cv.getContext('2d');const im=g.createImageData(geo.W,geo.H);const d=im.data;
  const col=new Array(geo.Z.length).fill(null);for(const z of LS.Z){if(!pdgLsVis(z))continue;const hi=z.k===PDG.lsel||(PDG.lm&&PDG.lm.has(z.k));const c=hi?[234,179,8,170]:PLS_COL[z.st==='rev'?'rev':z.tp]||PLS_COL.no;const dim=!hi&&PDG.grp&&PDG.grp!==z.g;col[z.i]=dim?[c[0],c[1],c[2],Math.round(c[3]*.3)]:c}
  const zc=geo.zc;for(let q=0,n=geo.W*geo.H;q<n;q++){const zi=zc[q];if(!zi)continue;const c=col[zi-1];if(!c)continue;const o=q*4;d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=c[3]}
  g.putImageData(im,0,0);PDG.lcv=cv;PDG.lmk=key;return cv}
function pdgLsDraw(g,s,z){const geo=PDG.LG,LS=PDG.LS;if(!geo||!LS)return;const cv=pdgLsMask();
  if(cv){const o=s(geo.x0,geo.y0),ux=s(geo.x0+geo.c,geo.y0),uy=s(geo.x0,geo.y0+geo.c);g.save();g.transform(ux.x-o.x,ux.y-o.y,uy.x-o.x,uy.y-o.y,o.x,o.y);g.imageSmoothingEnabled=false;g.drawImage(cv,0,0);g.restore()}
  const poly=P=>{g.beginPath();for(let i=0;i+1<P.length;i+=2){const q=s(P[i],P[i+1]);i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)}g.closePath()};
  g.fillStyle='rgba(51,65,85,.45)';for(const a of PDG.A){if(a.cls==='mur')continue;poly(a.p);g.fill()}
  g.fillStyle='rgba(31,157,99,.22)';for(const t of PDG.VG.T){if(t.st!=='ok'&&t.st!=='rev')continue;poly(t.P);g.fill()}
  /* área de cada paño, si cabe */
  g.font='600 12px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  for(const q of LS.Z){if(!pdgLsVis(q)||q.tp==='no')continue;const w=(q.bb[2]-q.bb[0])*z,h=(q.bb[3]-q.bb[1])*z;const hi=q.k===PDG.lsel||(PDG.lm&&PDG.lm.has(q.k));
    if(hi){const a=s(q.bb[0],q.bb[1]),b=s(q.bb[2],q.bb[3]);g.setLineDash([6,4]);g.lineWidth=2;g.strokeStyle='#A16207';g.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));g.setLineDash([])}
    if(w<54||h<20)continue;const c=s(q.x,q.y);const tx=pal2(q.a)+' m²'+(q.tp==='los'&&q.arm==='ah'?' ↔':q.tp==='los'&&q.arm==='av'?' ↕':'');g.lineWidth=3.5;g.strokeStyle='rgba(255,255,255,.9)';g.strokeText(tx,c.x,c.y);g.fillStyle=q.st==='rev'?'#92400E':'#1E3A8A';g.fillText(tx,c.x,c.y)}
  /* controles de los cuatro bordes de la zona elegida; mientras se arrastra, el rectángulo como quedaría */
  const t=pdgLsSel(),p=pdgP();if(!t||!p||!plAlEd(p)||PLM.on||pdgLsMulti().length)return;const D=PDG.ldrag&&PDG.ldrag.k===t.k?PDG.ldrag:null;const b=D?D.b:t.bb;
  if(D&&D.mv){const a=s(b[0],b[1]),e=s(b[2],b[3]);g.fillStyle='rgba(234,88,12,.2)';g.fillRect(a.x,a.y,e.x-a.x,e.y-a.y);g.setLineDash([6,4]);g.lineWidth=2;g.strokeStyle='#EA580C';g.strokeRect(a.x,a.y,e.x-a.x,e.y-a.y);g.setLineDash([])}
  pdgLsHPts(b).forEach((q,i)=>{const c=s(q[0],q[1]);g.beginPath();g.arc(c.x,c.y,D&&D.e===i?9:7,0,2*Math.PI);g.fillStyle='#fff';g.fill();g.lineWidth=3;g.strokeStyle=D&&D.e===i?'#EA580C':'#A16207';g.stroke()})}
/* ---------- ampliar o reducir una zona arrastrando sus bordes (como los extremos de una viga) ---------- */
/** el punto medio de cada borde de la caja: izquierda, arriba, derecha, abajo */
const pdgLsHPts=b=>[[b[0],(b[1]+b[3])/2],[(b[0]+b[2])/2,b[1]],[b[2],(b[1]+b[3])/2],[(b[0]+b[2])/2,b[3]]];
function pdgLsDown(cx,cy){const t=pdgLsSel(),p=pdgP();if(PDG.step!==5||PLM.on||!t||!p||!plAlEd(p)||pdgLsMulti().length)return false;const v=PDG.tv,r=v.cv.getBoundingClientRect();let e=-1,bd=18;
  pdgLsHPts(t.bb).forEach((q,i)=>{const c=v.toScreen(q[0],q[1]);const d=Math.hypot(r.left+c.x-cx,r.top+c.y-cy);if(d<bd){bd=d;e=i}});if(e<0)return false;PDG.ldrag={k:t.k,e,b:t.bb.slice(),mv:false};return true}
function pdgLsMove(cx,cy,ev){const D=PDG.ldrag,t=pdgLsSel(),p=pdgP();if(!D||!t||t.k!==D.k||!p)return;const v=PDG.tv,w=v.toWorld(cx,cy);const a0=v.toScreen(0,0),a1=v.toScreen(1,0);const z=Math.hypot(a1.x-a0.x,a1.y-a0.y)||1;
  const hz=D.e%2===0;let sv=hz?w.x:w.y;if(!(ev&&ev.altKey)){const q=typeof plGeoSnap==='function'&&PDG.G?plGeoSnap(PDG.G,w,12/z):null;if(q)sv=hz?q.x:q.y}
  const min=0.2/p.dxf.mpp;if(D.e===0)D.b[0]=Math.min(sv,D.b[2]-min);else if(D.e===1)D.b[1]=Math.min(sv,D.b[3]-min);else if(D.e===2)D.b[2]=Math.max(sv,D.b[0]+min);else D.b[3]=Math.max(sv,D.b[1]+min);D.mv=true;v.tick()}
async function pdgLsUp(){const D=PDG.ldrag;if(!D)return;const t=pdgLsSel(),p=pdgP();const c=PDG.LG?PDG.LG.c:1;
  if(!D.mv||!t||t.k!==D.k||!p||!plAlEd(p)||D.b.every((v,i)=>Math.abs(v-t.bb[i])<c*.5)){PDG.ldrag=null;PDG.lmk='';if(PDG.tv)PDG.tv.tick();return}
  const geo=PDG.LG;const F=palFix(p);const old=F.L.find(f=>f.k==='lsBox'&&dxfLosaAt(geo,f.x,f.y)===t.i);const L=F.L.filter(f=>f!==old);
  const ax=old?old.x:plr2(t.x),ay=old?old.y:plr2(t.y);L.push({k:'lsBox',x:ax,y:ay,b:D.b.map(plr2),id:uid('fx'),by:me.email,byN:me.name||me.email,t:NOW()});
  /* la zona conserva su ancla: sigue elegida aunque cambie su punto de adentro */
  PDG.lkeep={x:ax,y:ay};await palSet(p,{fix:{rev:p.rev||1,L}},'Borde de la zona ajustado.');PDG.ldrag=null;PDG.lmk='';if(PDG.tv)PDG.tv.tick()}
/** toque en el plano: la zona de ese punto (Ctrl/Mayús o «Elegir varias» suman a la selección) */
function pdgLsTap(w){if(!PDG.LS||!PDG.LG)return;const zi=dxfLosaAt(PDG.LG,w.x,w.y);let z=zi>=0?PDG.LS.Z.find(q=>q.i===zi)||null:null;if(z&&!pdgLsVis(z))z=null;
  if(PDG.vmod||PDG.vmm){if(!z)return;if(!PDG.lm.size&&PDG.lsel&&PDG.lsel!==z.k)PDG.lm.add(PDG.lsel);if(PDG.lm.has(z.k))PDG.lm.delete(z.k);else PDG.lm.add(z.k);PDG.lsel='';pdgRender();return}
  PDG.lm.clear();PDG.lsel=z?z.k:'';pdgRender()}
const pdgLsAfter=skip=>{const Z=PDG.LS.Z.filter(z=>z.st==='rev'&&!(skip||[]).includes(z));if(!Z.length)return null;const i=Z.findIndex(z=>z.k===PDG.lsel);return Z[(i+1)%Z.length]};
function pdgLsGo(z){PDG.lsel=z.k;PDG.lm.clear();const v=PDG.tv;if(v){const k=v.getView().k;v.setView({nx:z.x/v.W,ny:z.y/v.H,k:k>=3?k:5})}}
/** guarda una decisión para varias zonas en una sola escritura; k = '' quita todas las decisiones de esas zonas */
async function pdgLsPut(p,zs,k,extra,msg){const geo=PDG.LG;const F=palFix(p);const who={by:me.email,byN:me.name||me.email,t:NOW()};const ids=new Set(zs.map(z=>z.i));
  const L=F.L.filter(f=>{if(!f||typeof f.k!=='string'||!f.k.startsWith('ls')||(k&&f.k!==k))return true;return!ids.has(dxfLosaAt(geo,f.x,f.y))});
  if(k)for(const z of zs)L.push({k,x:plr2(z.x),y:plr2(z.y),...(extra||{}),id:uid('fx'),...who});
  await palSet(p,{fix:{rev:p.rev||1,L}},msg)}
async function pdgLsClick(k,p,b){const ed=plAlEd(p);const LS=PDG.LS;if(!LS)return;const s=pdgLsSel();if(b&&PDG.box)PDG.box.focus();
  if(k==='ls:des'){PDG.vdes=!PDG.vdes;pdgRender();return}
  if(k==='ls:mm'){PDG.vmm=!PDG.vmm;if(!PDG.vmm)PDG.lm.clear();pdgRender();return}
  if(k==='ls:mx'){PDG.lm.clear();pdgRender();return}
  if(k==='ls:next'){const z=pdgLsAfter();if(z)pdgLsGo(z);else toast('No quedan zonas por revisar.');pdgRender();return}
  if(k==='ok5'){if(!ed)return;const dg=pdgDg(p);if(!dg){toast('Primero confirma los datos generales (paso 1).');return}if(LS.Z.some(z=>z.st==='rev')){toast('Todavía quedan zonas por revisar.');return}
    const n={};for(const z of LS.Z)n[z.tp]=(n[z.tp]||0)+1;const tot=pdgLsTot(LS.Z);await palSet(p,{'dg.los':{by:me.email,byN:me.name||me.email,t:NOW(),n,a:Math.round(tot.a*100)/100,v:Math.round(tot.vol*100)/100,fx:pdgLsSig(p)}},'Losas y huecos revisados.');return}
  if(!ed)return;
  if(k.startsWith('ls:t:')||k.startsWith('ls:m:')||k.startsWith('ls:g:')){const tp=k.slice(5);if(!DXF_LS_TP[tp])return;const zs=k[3]==='t'?(s?[s]:[]):k[3]==='m'?pdgLsMulti():LS.Z.filter(z=>z.g===PDG.grp);if(!zs.length)return;
    const nx=k[3]==='t'&&s.st==='rev'?pdgLsAfter([s]):null;if(k[3]==='m')PDG.lm.clear();
    await pdgLsPut(p,zs,'lsTp',{tp},zs.length>1?`${zs.length} zonas: ${DXF_LS_TP[tp]}.`:`Zona: ${DXF_LS_TP[tp]}.`);if(nx)pdgLsGo(nx);else if(tp==='no'&&!PDG.vdes&&k[3]==='t')PDG.lsel='';pdgRender();return}
  if(k.startsWith('ls:a:')||k.startsWith('ls:am:')||k.startsWith('ls:ag:')){const[,w,a]=k.split(':');if(!DXF_LS_ARM[a])return;const zs=(w==='a'?(s?[s]:[]):w==='am'?pdgLsMulti():LS.Z.filter(z=>z.st==='ok'&&!z.arm)).filter(z=>z.tp==='los');if(!zs.length)return;if(w==='am')PDG.lm.clear();
    await pdgLsPut(p,zs,'lsArm',{a},zs.length>1?`${zs.length} paños: losa ${DXF_LS_ARM[a]}.`:`Losa ${DXF_LS_ARM[a]}.`);pdgRender();return}
  if(k.startsWith('ls:add:')){const tp=k.slice(7);if(!DXF_LS_TP[tp])return;PDG.ladd=tp;PDG.lsel='';PDG.lm.clear();palTraceStart('lsAdd');return}
  if(k==='ls:del'){if(!s||!s.add)return;const geo=PDG.LG;const L=palFix(p).L.filter(f=>f.id!==s.fid&&!(String(f.k).startsWith('ls')&&typeof f.x==='number'&&dxfLosaAt(geo,f.x,f.y)===s.i));PDG.lsel='';await palSet(p,{fix:{rev:p.rev||1,L}},'Zona quitada.');return}
  if(k==='ls:rst'){if(!s)return;await pdgLsPut(p,[s],'',null,'Vuelve a lo que la app leyó.');return}
  if(k==='ls:h'){if(!s)return;const v=await uiAsk({title:'Espesor de la losa',text:`Paño de ${pal2(s.a)} m². Escribe el espesor en metros, como en el plano.`,input:{label:'Espesor (p. ej. .20)',required:true,value:s.h?String(s.h):''},ok:'Guardar'});if(!v)return;
    const h=parseFloat(String(v).replace(',','.').replace(/^\s*\./,'0.'));if(!(h>=0.05&&h<=1.5)){toast('Escribe el espesor en metros, entre 0.05 y 1.50.');return}await pdgLsPut(p,[s],'lsH',{h:Math.round(h*1000)/1000},`Espesor: ${pal2(h)} m.`);return}
  if(k==='ls:nfp'){if(!s)return;const v=await uiAsk({title:'Nivel del paño',text:'Nivel de fondo o de piso terminado, como está escrito en el plano.',input:{label:'NFP (p. ej. +4.25)',required:true,value:s.nfp||''},ok:'Guardar'});if(!v)return;
    const m=/^\s*([+\-±]?)\s*(\d+(?:[.,]\d+)?)\s*$/.exec(String(v));if(!m){toast('Escribe el nivel como +4.25 o -1.20.');return}await pdgLsPut(p,[s],'lsNfp',{n:(m[1]||'+')+m[2].replace(',','.')},'Nivel guardado.');return}}
/** zona trazada a mano con Medir (`palCtnSave`): se guarda como `lsAdd {p, tp}` y queda elegida */
async function pdgLsAdd(p,P){const tp=DXF_LS_TP[PDG.ladd]?PDG.ladd:'los';const a=dxfAreaP(P)*p.dxf.mpp*p.dxf.mpp;if(a<0.02){toast('La zona trazada es demasiado chica.');return}
  let cx=0,cy=0;for(let i=0;i<P.length;i+=2){cx+=P[i];cy+=P[i+1]}PDG.lkeep={x:cx/(P.length/2),y:cy/(P.length/2)};
  const L=[...palFix(p).L,{k:'lsAdd',p:P.map(plr2),tp,id:uid('fx'),by:me.email,byN:me.name||me.email,t:NOW()}];await palSet(p,{fix:{rev:p.rev||1,L}},`Zona agregada: ${DXF_LS_TP[tp]} de ${pal2(a)} m².`)}
/** teclado en el paso 5: Enter acepta lo sugerido, Supr «no cuenta», → siguiente dudosa, Esc quita la selección múltiple */
function pdgLsKey(e){if(PDG.step!==5||PLM.on||e.ctrlKey||e.metaKey||e.altKey)return false;const dlg=document.querySelector('#lqm .lqc,.uask');if(e.key==='Escape'&&pdgLsMulti().length&&!dlg){e.preventDefault();PDG.lm.clear();pdgRender();return true}
  if(dlg||(e.target.closest&&e.target.closest('input,textarea,select,button,[contenteditable]')))return false;const p=pdgP();if(!p)return false;
  if(e.key==='ArrowRight'||e.key==='n'||e.key==='N'){e.preventDefault();pdgLsClick('ls:next',p,null);return true}
  const M=pdgLsMulti(),s=pdgLsSel();
  if(e.key==='Delete'){if(M.length){e.preventDefault();pdgLsClick('ls:m:no',p,null);return true}if(!s||s.tp==='no')return false;e.preventDefault();pdgLsClick('ls:t:no',p,null);return true}
  if(e.key==='Enter'){if(M.length||!s||s.st!=='rev'||!s.sug)return false;e.preventDefault();pdgLsClick('ls:t:'+s.sug,p,null);return true}
  return false}
