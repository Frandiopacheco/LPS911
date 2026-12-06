"use strict";
/* LPS 911 · Planos › láminas en DXF (31-10-2026, decidido con el dueño; docs/ia/planos.md «Láminas en DXF»).
   - Una revisión puede ser un DXF en vez de un PDF (las plantas: así tienen geometría). Un plano por archivo; el dibujo puede estar en el
     espacio modelo o en una presentación (layout) con ventanas al modelo: se elige solo (la presentación con ventanas, si la hay).
   - Se lee en la PC de quien carga y se dibuja a 300 ppp (modelo: como si fuera 1/100; presentación: el papel a tamaño real) en los mismos
     mosaicos que un PDF. Más simple que el ploteo (una fuente, grises), con la geometría exacta. La calibración (`cal`) sale del DXF.
   - Se suben también el DXF comprimido (`orig.dxf.gz`), la geometría por capa en píxeles del nivel de detalle (`geo.json.gz`) y el índice de
     texto (Buscar en el contenido). La geometría la usan Medir (se pega a líneas y esquinas) y Casco (ejes, columnas y caras, casco-dxf.js).
   - No depende de un proyectista: capas por función (sugeridas por nombre y contenido, se corrigen en «Capas del DXF…»), unidades por la
     separación de los ejes o por las medidas del dibujo, objetos lejanos fuera de la lámina. */

const DXF_MIN_COL=0.30;      /* columnas: lo menor (m) se ignora */
const DXF_SEC=/\(\s*\.?\d+(?:[.,]\d+)?\s*[xX×]\s*(?:\.?\d+(?:[.,]\d+)?|var\.?)\s*\)/i;
const DXF_NAME=/^V[A-Z]{0,3}\s*-?\s*\d+[A-Z']*$/i;
const DXF_PXM=300/25.4*10;   /* px por metro a 1/100 y 300 ppp (118,1): 1 m = 10 mm de papel */
const DXF_ROLES=[['ej','Ejes (líneas con su burbuja)'],['col','Columnas y placas'],['mur','Muros'],['amb','Ambientes (polilíneas cerradas)'],['tx','Rótulos de sección «(.50x.65)»']];

/* ---------- lector (funciones puras) ---------- */
/** texto de AutoCAD sin formato: %%c → Ø, códigos de MTEXT fuera; \P separa renglones (lines=true: lista) */
function dxfTxt(s,lines){const t=String(s||'').replace(/\\S([^;]*);/g,(m,a)=>a.replace(/[\^#]/g,'/')).replace(/\\[ACFHQTWfp][^;]*;/g,'').replace(/\\[LlOoKkNX~]/g,'').replace(/[{}]/g,'')
  .replace(/%%[cC]/g,'Ø').replace(/%%[dD]/g,'°').replace(/%%[pP]/g,'±').replace(/%%[uUoO]/g,'');const L=t.split(/\\P/).map(x=>x.replace(/\s+/g,' ').trim());return lines?L.filter(Boolean):L.filter(Boolean).join(' ')}
const DXF_KEEP=new Set(['LINE','LWPOLYLINE','POLYLINE','CIRCLE','ARC','ELLIPSE','SPLINE','TEXT','MTEXT','INSERT','DIMENSION','HATCH','SOLID','LEADER','VIEWPORT']);
const DXF_RAW=new Set(['HATCH','SPLINE','LEADER']);
/** DXF de texto → {ver, ins ($INSUNITS), layers: Map(nombre → {c, off, frz, np, lt, lw}), blocks: Map(nombre → {x,y,ents}), ents (modelo), paper (presentación activa)} */
function dxfParse(txt){if(/^AutoCAD Binary DXF/.test(txt.slice(0,22)))throw new Error('El DXF está en formato binario: guárdalo como DXF de texto (ASCII).');
  const L=txt.split(/\r\n|\n|\r/);const out={ver:'',ins:0,layers:new Map(),blocks:new Map(),ents:[],paper:[]};
  let sec='',hv='',cur=null,blk=null,par=null;
  const fin=()=>{const e=cur;cur=null;if(!e)return;const t=e.t;
    if(t==='LAYER'&&sec==='TABLES'){if(e.n)out.layers.set(e.n,{c:Math.abs(e.col||7),off:(e.col||0)<0,frz:!!((e.fl||0)&1),np:e.c290===0,lt:e.lt||'',lw:e.lw>0?e.lw:null});return}
    if(t==='BLOCK'){blk={n:e.n||'',x:e.x||0,y:e.y||0,ents:[]};out.blocks.set(blk.n,blk);return}
    if(t==='ENDBLK'){blk=null;return}
    if(t==='VERTEX'){if(par&&par.t==='POLYLINE'){if(!((e.fl||0)&16))par.P.push(e.x||0,e.y||0);par.B.push(e.b||0)}return}
    if(t==='ATTRIB'){if(par&&par.t==='INSERT'&&!((e.fl||0)&1))par.att.push(e);return}
    if(t==='SEQEND'){par=null;return}
    if(!DXF_KEEP.has(t))return;if(sec!=='ENTITIES'&&!(sec==='BLOCKS'&&blk))return;
    if(blk&&sec==='BLOCKS')blk.ents.push(e);else(e.ps?out.paper:out.ents).push(e);if(t==='POLYLINE'||(t==='INSERT'&&e.af))par=e};
  for(let i=0;i+1<L.length;i+=2){const c=+L[i];const v=L[i+1];
    if(c===0){fin();if(v==='EOF')break;cur={t:v};if(v==='LWPOLYLINE'||v==='POLYLINE'){cur.P=[];cur.B=[]}if(v==='INSERT')cur.att=[];if(DXF_RAW.has(v))cur.raw=[];continue}
    if(!cur)continue;const t=cur.t;
    if(t==='SECTION'){if(c===2)sec=v.trim();continue}
    if(sec==='HEADER'){if(c===9)hv=v.trim();else if(hv==='$INSUNITS'&&c===70)out.ins=+v;else if(hv==='$LWDISPLAY'&&c===290)out.lwd=+v;else if(hv==='$ACADVER'&&c===1)out.ver=v.trim();continue}
    if(cur.stop)continue;if(c===101){cur.stop=true;continue}   /* «Embedded Object» de MTEXT (AutoCAD 2018): repite 10/11/40 y pisaría los verdaderos */
    if(c>=1000||c===100||c===102||c===5||c===330||c===360)continue;
    if(cur.raw)cur.raw.push([c,v]);
    switch(c){case 8:cur.l=v.trim();break;case 67:cur.ps=+v===1;break;case 62:cur.col=+v;break;case 6:cur.lt=v.trim();break;case 370:cur.lw=+v;break;case 290:cur.c290=+v;break;
      case 10:if(t==='LWPOLYLINE'){cur.P.push(+v,0);cur.B.push(0)}else cur.x=+v;break;
      case 20:if(t==='LWPOLYLINE')cur.P[cur.P.length-1]=+v;else cur.y=+v;break;
      case 11:cur.x2=+v;break;case 21:cur.y2=+v;break;case 12:cur.x3=+v;break;case 22:cur.y3=+v;break;case 13:cur.x4=+v;break;case 23:cur.y4=+v;break;case 14:cur.x5=+v;break;case 24:cur.y5=+v;break;
      case 40:cur.r=+v;break;case 41:cur.sx=+v;break;case 42:if(t==='LWPOLYLINE')cur.B[cur.B.length-1]=+v;else if(t==='VERTEX')cur.b=+v;else if(t==='DIMENSION')cur.m=+v;else cur.sy=+v;break;
      case 44:cur.c44=+v;break;case 45:cur.c45=+v;break;case 50:cur.a=+v;break;case 51:cur.a1=+v;break;
      case 68:cur.c68=+v;break;case 69:cur.c69=+v;break;case 70:cur.fl=+v;break;case 66:cur.af=+v===1;break;
      case 71:cur.at=+v;break;case 72:cur.h72=+v;break;case 73:cur.v73=+v;break;case 74:cur.v74=+v;break;
      case 1:cur.s=(cur.s3||'')+v;break;case 3:cur.s3=(cur.s3||'')+v;break;case 2:cur.n=v.trim();break;case 230:cur.ez=+v;break}}
  fin();return out}
/** puntos de un arco de polilínea (bulge) de a a b, sin el primero */
function dxfBulgePts(ax,ay,bx,by,b){if(!b)return[bx,by];const th=4*Math.atan(b),d=Math.hypot(bx-ax,by-ay);if(d<1e-12)return[bx,by];
  const r=d/(2*Math.sin(th/2)),h=r*Math.cos(th/2);const cx=(ax+bx)/2-(by-ay)/d*h,cy=(ay+by)/2+(bx-ax)/d*h;const R=Math.abs(r),a0=Math.atan2(ay-cy,ax-cx);
  const n=Math.max(2,Math.ceil(Math.abs(th)/(Math.PI/18)));const o=[];for(let k=1;k<n;k++){const a=a0+th*k/n;o.push(cx+R*Math.cos(a),cy+R*Math.sin(a))}o.push(bx,by);return o}
/** polilínea con arcos → solo vértices */
function dxfPolyPts(P,B,closed){const n=P.length/2;if(!B||!B.some(Boolean))return P.slice();const o=[P[0],P[1]];
  for(let i=0;i<n-(closed?0:1);i++){const j=(i+1)%n;o.push(...dxfBulgePts(P[2*i],P[2*i+1],P[2*j],P[2*j+1],B[i]||0))}if(closed)o.splice(-2,2);return o}
/** arco (centro, radio, ángulos en grados de a0 a a1 antihorario; cw: medidos en sentido horario, como algunos bordes de achurado) → puntos */
function dxfArcPts(cx,cy,r,a0,a1,cw){let A=a0*Math.PI/180,B=a1*Math.PI/180;while(B<=A)B+=2*Math.PI;const n=Math.max(4,Math.ceil((B-A)/(Math.PI/18)));const s=cw?-1:1;const o=[];
  for(let k=0;k<=n;k++){const a=s*(A+(B-A)*k/n);o.push(cx+r*Math.cos(a),cy+r*Math.sin(a))}return o}
/** elipse (centro, eje mayor relativo, razón, parámetros en radianes) → puntos */
function dxfEllPts(cx,cy,mx,my,ra,t0,t1,cw){let B=t1;while(B<=t0)B+=2*Math.PI;const n=Math.max(8,Math.ceil((B-t0)/(Math.PI/24)));const s=cw?-1:1;const o=[];
  for(let k=0;k<=n;k++){const t=s*(t0+(B-t0)*k/n);o.push(cx+mx*Math.cos(t)-my*ra*Math.sin(t),cy+my*Math.cos(t)+mx*ra*Math.sin(t))}return o}
/** spline: De Boor con sus nudos; si no cuadran, los puntos de ajuste o el polígono de control */
function dxfSplinePts(R){const g=c=>R.filter(p=>p[0]===c).map(p=>+p[1]);const deg=g(71)[0]||3,K=g(40),cx=g(10),cy=g(20),W=g(41),fx=g(11),fy=g(21);
  const n=cx.length;if(n>deg&&K.length===n+deg+1){const o=[];const t0=K[deg],t1=K[n];const N=Math.max(8,n*8);
    for(let s=0;s<=N;s++){let t=t0+(t1-t0)*s/N;if(s===N)t=t1-1e-9;let k=deg;while(k<n-1&&!(t>=K[k]&&t<K[k+1]))k++;
      const d=[];for(let j=0;j<=deg;j++){const i=k-deg+j,w=W[i]||1;d.push([cx[i]*w,cy[i]*w,w])}
      for(let r=1;r<=deg;r++)for(let j=deg;j>=r;j--){const i=k-deg+j;const a=(t-K[i])/((K[i+deg-r+1]-K[i])||1);for(let q=0;q<3;q++)d[j][q]=(1-a)*d[j-1][q]+a*d[j][q]}
      o.push(d[deg][0]/d[deg][2],d[deg][1]/d[deg][2])}return o}
  if(fx.length>1)return fx.flatMap((x,i)=>[x,fy[i]]);return cx.flatMap((x,i)=>[x,cy[i]])}
/** bordes de un achurado → lazos (puntos) en su sistema; solid: relleno sólido */
function dxfHatch(R){let i=R.findIndex(p=>p[0]===91);const out={loops:[],solid:R.some(p=>p[0]===70&&+p[1]===1),pat:(R.find(p=>p[0]===2)||[0,''])[1].trim()};if(i<0)return out;const np=+R[i][1];i++;
  const at=c=>i<R.length&&R[i][0]===c;const nx=c=>{while(i<R.length&&R[i][0]!==c){if(R[i][0]===92&&c!==92)return NaN;i++}return i<R.length?+R[i++][1]:NaN};
  for(let k=0;k<np;k++){const fl=nx(92);if(Number.isNaN(fl))break;let P=[];
    if(fl&2){const hb=nx(72),cl=nx(73),m=nx(93);const Q=[],B=[];for(let j=0;j<m;j++){Q.push(nx(10),nx(20));let b=0;if(hb&&at(42)){b=+R[i][1];i++}B.push(b)}P=dxfPolyPts(Q,B,true)}
    else{const ne=nx(93);for(let j=0;j<ne;j++){const ty=nx(72);
      if(ty===1){const a=[nx(10),nx(20),nx(11),nx(21)];if(!P.length)P.push(a[0],a[1]);P.push(a[2],a[3])}
      else if(ty===2){const x=nx(10),y=nx(20),r=nx(40),a0=nx(50),a1=nx(51),ccw=nx(73);P.push(...dxfArcPts(x,y,r,a0,a1,!ccw))}
      else if(ty===3){const x=nx(10),y=nx(20),mx=nx(11),my=nx(21),ra=nx(40),a0=nx(50)*Math.PI/180,a1=nx(51)*Math.PI/180,ccw=nx(73);P.push(...dxfEllPts(x,y,mx,my,ra,a0,a1,!ccw))}
      else if(ty===4){nx(94);nx(73);nx(74);const nk=nx(95),nc=nx(96);for(let q=0;q<nk;q++)nx(40);for(let q=0;q<nc;q++){P.push(nx(10),nx(20));if(at(42))i++}if(at(97)){const nf=nx(97);for(let q=0;q<nf;q++){nx(11);nx(21)}}}
      else break}}
    if(P.length>=6&&P.every(Number.isFinite))out.loops.push(P)}
  return out}
const dxfLtOf=s=>/HIDDEN|OCULT|DASHED|TRAZOS|^DASH$|DASH\d|SEGM/i.test(s)?'h':/CENTER|CENTRO|EJE|DASHDOT|PHANTOM|DIVIDE|BORDER/i.test(s)?'c':/DOT|PUNT/i.test(s)?'d':'';
/** bloques explotados (escala, giro, simetría, matrices) con su estilo efectivo → lista plana en coordenadas del dibujo:
    {k:'l', p} · {k:'p', P, c (cerrada)} · {k:'c', x,y,r} · {k:'f', R:[lazos], so (sólido)} · {k:'t', t, L (renglones), x,y (centro), h, r (°)}; todos con l, ci, lt, lw.
    Se saltan las capas apagadas, congeladas, que no se plotean y Defpoints. */
function dxfFlat(D,ents,M0){const out=[];const LY=D.layers;const ap=(M,x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]];
  const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
  const hid=l=>{const y=LY.get(l);return/^defpoints$/i.test(l)||!!(y&&(y.off||y.frz||y.np))};
  const tr=(M,mir,P)=>{const o=[];for(let i=0;i+1<P.length;i+=2)o.push(...ap(M,mir?-P[i]:P[i],P[i+1]));return o};
  const txt=(e,M,mir,st,l)=>{const Ls=dxfTxt(e.s,true);if(!Ls.length)return;const h=e.r>0?e.r:0.2;const nl=Ls.length,len=Math.max(...Ls.map(s=>s.length));const w=h*0.62*len,hh=h*(1+(nl-1)*1.6);
    const R=e.t==='MTEXT'&&e.x2!=null&&e.y2!=null?Math.atan2(e.y2,e.x2):(e.a||0)*Math.PI/180;let ax=e.x||0,ay=e.y||0,dx,dy;
    if(e.t==='MTEXT'){const at=e.at||1;const col=(at-1)%3,row=Math.floor((at-1)/3);dx=[w/2,0,-w/2][col];dy=[-hh/2,0,hh/2][row]}
    else{const H=e.h72||0,V=e.t==='ATTRIB'?(e.v74||0):(e.v73||0);
      if((H||V)&&e.x2!=null){if(H===3||H===5){ax=(ax+e.x2)/2;ay=(ay+(e.y2??ay))/2;dx=0;dy=h/2}else{ax=e.x2;ay=e.y2;dx=H===1||H===4?0:H===2?-w/2:w/2;dy=H===4?0:V===3?-h/2:V===2?0:h/2}}
      else{dx=w/2;dy=h/2}}
    const cx=ax+dx*Math.cos(R)-dy*Math.sin(R),cy=ay+dx*Math.sin(R)+dy*Math.cos(R);const p=ap(M,mir?-cx:cx,cy);const k=Math.hypot(M[0],M[1]);const rot=Math.atan2(M[1],M[0])+(mir?Math.PI-R:R);
    out.push({k:'t',...st,l,t:Ls.join(' '),L:Ls,x:p[0],y:p[1],h:h*k,r:Math.round(rot*180/Math.PI)})};
  const walk=(ents,M,lay,inh,d)=>{for(const e of ents){const l=(!e.l||e.l==='0')&&lay?lay:(e.l||'0');if(hid(l))continue;
    const y=LY.get(l)||{};let ci=e.col;if(ci==null||ci===256)ci=y.c;else if(ci===0)ci=inh.ci;let lt=e.lt;if(!lt||/^bylayer$/i.test(lt))lt=y.lt;else if(/^byblock$/i.test(lt))lt=inh.lt;
    let lw=e.lw;if(lw==null||lw===-1)lw=y.lw;else if(lw===-2)lw=inh.lw;else if(lw<0)lw=null;const st={ci:Math.abs(ci||7),lt:dxfLtOf(lt||''),lw:lw>0?lw:null};const mir=e.ez<0;
    switch(e.t){case'LINE':out.push({k:'l',...st,l,p:[...ap(M,e.x||0,e.y||0),...ap(M,e.x2||0,e.y2||0)]});break;
      case'LWPOLYLINE':case'POLYLINE':{const c=!!((e.fl||0)&1);const P=tr(M,mir,dxfPolyPts(e.P,e.B,c));if(P.length>=4)out.push({k:'p',...st,l,P,c});break}
      case'CIRCLE':{const c=ap(M,mir?-(e.x||0):(e.x||0),e.y||0);const s=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]));out.push({k:'c',...st,l,x:c[0],y:c[1],r:(e.r||0)*s});break}
      case'ARC':{const P=tr(M,mir,dxfArcPts(e.x||0,e.y||0,e.r||0,e.a||0,e.a1||360));out.push({k:'p',...st,l,P,c:false});break}
      case'ELLIPSE':{const P=tr(M,mir,dxfEllPts(e.x||0,e.y||0,e.x2||0,e.y2||0,e.r||1,e.sx||0,e.sy??2*Math.PI));out.push({k:'p',...st,l,P,c:false});break}
      case'SPLINE':{const P=tr(M,false,dxfSplinePts(e.raw));if(P.length>=4)out.push({k:'p',...st,l,P,c:!!((e.fl||0)&1)});break}
      case'LEADER':{const P=tr(M,false,e.raw.filter(p=>p[0]===10||p[0]===20).map(p=>+p[1]));if(P.length>=4)out.push({k:'p',...st,l,P,c:false});break}
      case'SOLID':{const P=tr(M,mir,[e.x||0,e.y||0,e.x2||0,e.y2||0,e.x4??e.x3??0,e.y4??e.y3??0,e.x3||0,e.y3||0]);out.push({k:'f',...st,l,R:[P],so:true});break}
      case'HATCH':{const H=dxfHatch(e.raw);if(H.loops.length)out.push({k:'f',...st,l,R:H.loops.map(P=>tr(M,mir,P)),so:H.solid,pat:H.pat});break}
      case'TEXT':case'MTEXT':case'ATTRIB':txt(e,M,mir,st,l);break;
      case'DIMENSION':{const B=D.blocks.get(e.n);if(B&&d<8)walk(B.ents,M,l,st,d+1);
        /* la cota en sí (para verificar la escala, planos-alistar.js): medida real, texto escrito a mano y el que muestra, puntos medidos */
        if(e.m>0&&e.x4!=null&&e.x5!=null&&((e.fl||0)&7)<2){const tb=B&&B.ents.find(q=>q.t==='MTEXT'||q.t==='TEXT');out.push({k:'d',...st,l,m:e.m,s:e.s&&!e.s.includes('<>')?dxfTxt(e.s):'',sh:tb?dxfTxt(tb.s):'',p:[...ap(M,e.x4,e.y4),...ap(M,e.x5,e.y5)],sc:Math.hypot(M[0],M[1])})}break}
      case'INSERT':{const B=D.blocks.get(e.n);if(!B||d>8)break;const sx=e.sx||1,sy=e.sy||sx,r=(e.a||0)*Math.PI/180,co=Math.cos(r),si=Math.sin(r);const nc=Math.max(1,Math.min(50,e.fl||1)),nr=Math.max(1,Math.min(50,e.at||1));
        for(let rr=0;rr<nr;rr++)for(let cc=0;cc<nc;cc++){const ox=cc*(e.c44||0),oy=rr*(e.c45||0);let T=[co*sx,si*sx,-si*sy,co*sy,0,0];T[4]=(e.x||0)+co*ox-si*oy-(T[0]*B.x+T[2]*B.y);T[5]=(e.y||0)+si*ox+co*oy-(T[1]*B.x+T[3]*B.y);if(mir)T=mul([-1,0,0,1,0,0],T);
          walk(B.ents,mul(M,T),l,st,d+1)}
        for(const a of e.att||[])walk([a],M,l,st,d+1);break}}}};
  walk(ents,M0||[1,0,0,1,0,0],'',{ci:7,lt:'',lw:null},0);return out}
/** caja de una entidad plana (para extensiones) */
function dxfBox(e){if(e.k==='l'||e.k==='d')return[Math.min(e.p[0],e.p[2]),Math.min(e.p[1],e.p[3]),Math.max(e.p[0],e.p[2]),Math.max(e.p[1],e.p[3])];
  if(e.k==='c')return[e.x-e.r,e.y-e.r,e.x+e.r,e.y+e.r];
  if(e.k==='t'){const L=e.L||[e.t||''];const w=e.h*0.62*Math.max(1,...L.map(s=>s.length))/2,h=e.h*(1+(L.length-1)*1.6)/2;const a=(e.r||0)*Math.PI/180,c=Math.abs(Math.cos(a)),si=Math.abs(Math.sin(a));const X=w*c+h*si,Y=w*si+h*c;return[e.x-X,e.y-Y,e.x+X,e.y+Y]}
  const A=e.k==='f'?e.R.flat():e.P;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i+1<A.length;i+=2){if(A[i]<x0)x0=A[i];if(A[i]>x1)x1=A[i];if(A[i+1]<y0)y0=A[i+1];if(A[i+1]>y1)y1=A[i+1]}return[x0,y0,x1,y1]}
/** extensión robusta: los objetos lejanos (sueltos, invisibles a la vista) quedan fuera; cercas a 3 rangos intercuartiles de los centros.
    Devuelve {box, keep (lista), far (cuántos)} */
function dxfExt(F){if(!F.length)return{box:[0,0,1,1],keep:[],far:0};const B=F.map(dxfBox);const cx=B.map(b=>(b[0]+b[2])/2).sort((a,b)=>a-b),cy=B.map(b=>(b[1]+b[3])/2).sort((a,b)=>a-b);
  const q=(A,p)=>A[Math.min(A.length-1,Math.max(0,Math.round(p*(A.length-1))))];const fence=A=>{const a=q(A,.25),b=q(A,.75),r=Math.max(b-a,(A[A.length-1]-A[0])*0.02,1e-9);return[a-3*r,b+3*r]};
  const[lx,hx]=fence(cx),[ly,hy]=fence(cy);
  const keep=[],box=[Infinity,Infinity,-Infinity,-Infinity];F.forEach((e,i)=>{const b=B[i],x=(b[0]+b[2])/2,y=(b[1]+b[3])/2;if(x<lx||x>hx||y<ly||y>hy)return;keep.push(e);box[0]=Math.min(box[0],b[0]);box[1]=Math.min(box[1],b[1]);box[2]=Math.max(box[2],b[2]);box[3]=Math.max(box[3],b[3])});
  if(!keep.length)return{box:[0,0,1,1],keep:[],far:F.length};return{box,keep,far:F.length-keep.length}}
/** capas con lo que tienen (para el diálogo) */
function dxfLayers(F){const m=new Map();for(const e of F){let o=m.get(e.l);if(!o)m.set(e.l,o={n:e.l,l:0,p:0,c:0,t:0,s:0,cl:0});if(e.k==='l')o.l++;else if(e.k==='p'){o.p++;if(e.c)o.cl++}else if(e.k==='c')o.c++;else if(e.k==='t'){o.t++;if(DXF_SEC.test(e.t))o.s++}}
  return[...m.values()].sort((a,b)=>a.n.localeCompare(b.n))}
/** capas sugeridas por su nombre y su contenido (sirven para cualquier proyectista; se corrigen a mano) */
function dxfGuess(Ls){const by=(A,k)=>A.slice().sort((a,b)=>b[k]-a[k])[0];
  const ej=by(Ls.filter(x=>/EJE|GRID|AXIS/i.test(x.n)&&!/TEXT|COTA/i.test(x.n)),'c')||by(Ls.filter(x=>x.c>4&&x.t>4&&x.l>2),'c');
  const col=by(Ls.filter(x=>/COLUM|PLACA|COLUMN/i.test(x.n)&&!/TEXT|NOMB|ACHUR/i.test(x.n)),'p');
  const mur=by(Ls.filter(x=>/MURO|WALL|TABIQ|ALBA/i.test(x.n)&&!/TEXT|COTA|ACHUR/i.test(x.n)),'l');
  const amb=by(Ls.filter(x=>/AMBIENT|AREA|ÁREA|ROOM|ESPACIO/i.test(x.n)&&x.cl>0),'cl');
  /* caras: capas de trazo con líneas de verdad; una capa con muy pocas (p. ej. «A-TRAZO» con las 2 bandas de contracción de la E-19) no entra */
  const vc=Ls.filter(x=>/TRAZO|VIGA|BEAM|CONTORNO/i.test(x.n)&&!/VIGUETA|TEXT|COTA|ACERO/i.test(x.n)&&(x.l+x.p));const vmx=Math.max(0,...vc.map(x=>x.l+x.p));
  const vig=vc.filter(x=>x.l+x.p>=vmx*0.05).map(x=>x.n);
  const tx=by(Ls.filter(x=>x.s>0),'s');return{ej:ej?ej.n:'',col:col?col.n:'',mur:mur?mur.n:'',amb:amb?amb.n:'',vig,tx:tx?tx.n:''}}
/** ejes de la capa: cada línea con el nombre de su burbuja (círculo con un texto adentro; si no hay, el texto en la prolongación de la línea).
    Líneas del mismo nombre en la misma recta se juntan. En las unidades de F. */
function dxfEjes(F,lay){const Ls=[],C=[],T=[],S=[];if(!lay)return{E:[],sin:0,dup:[],S};for(const e of F){if(e.l!==lay)continue;if(e.k==='l')Ls.push(e.p);else if(e.k==='p'&&e.P.length===4)Ls.push(e.P.slice());else if(e.k==='c')C.push(e);else if(e.k==='t')T.push(e)}
  const nm=s=>String(s).trim().toUpperCase().replace(/\s+/g,'').slice(0,4);
  const B=C.map(c=>{let b=null,bd=c.r*1.25;for(const t of T){const d=Math.hypot(t.x-c.x,t.y-c.y);if(d<bd&&nm(t.t)){bd=d;b=t}}return b?{x:c.x,y:c.y,r:c.r,n:nm(b.t)}:null}).filter(Boolean);
  const out=new Map(),dup=new Set();let sin=0;
  for(const p of Ls){const L=Math.hypot(p[2]-p[0],p[3]-p[1]);if(!(L>0))continue;const ux=(p[2]-p[0])/L,uy=(p[3]-p[1])/L;let n='',bd=Infinity;
    for(const c of B){const dx=c.x-p[0],dy=c.y-p[1];const t=dx*ux+dy*uy,d=Math.abs(dx*uy-dy*ux);if(d>c.r*.6||t<-8*c.r||t>L+8*c.r||(t>L*.2+c.r&&t<L*.8-c.r))continue;const end=Math.min(Math.abs(t),Math.abs(t-L));if(end<bd){bd=end;n=c.n}}
    if(!n)for(const x of T){const h=x.h||1;const dx=x.x-p[0],dy=x.y-p[1];const t=dx*ux+dy*uy,d=Math.abs(dx*uy-dy*ux);if(d>h*1.2||!(t<0||t>L)||Math.min(Math.abs(t),Math.abs(t-L))>h*6||!nm(x.t)||nm(x.t).length>3)continue;const end=Math.min(Math.abs(t),Math.abs(t-L));if(end<bd){bd=end;n=nm(x.t)}}
    if(!n){sin++;S.push({p:p.slice()});continue}
    const o=out.get(n);if(!o){out.set(n,p.slice());continue}
    const OL=Math.hypot(o[2]-o[0],o[3]-o[1])||1,ox=(o[2]-o[0])/OL,oy=(o[3]-o[1])/OL;const off=q=>Math.abs((q[0]-o[0])*oy-(q[1]-o[1])*ox);
    if(off([p[0],p[1]])>L*.01+1e-6||off([p[2],p[3]])>L*.01+1e-6){dup.add(n);S.push({p:p.slice(),dup:n});continue}const s=[0,OL,(p[0]-o[0])*ox+(p[1]-o[1])*oy,(p[2]-o[0])*ox+(p[3]-o[1])*oy];const a=Math.min(...s),b=Math.max(...s);
    out.set(n,[o[0]+ox*a,o[1]+oy*a,o[0]+ox*b,o[1]+oy*b])}
  return{E:[...out].map(([n,p])=>({n,p})),sin,dup:[...dup],S}}   /* S: líneas de la capa sin nombre o con un nombre repetido (para corregirlas en Alistar) */
/** metros por unidad por la separación típica entre ejes paralelos (2–12 m): 1, 0.01 o 0.001; 0 si no hay ejes paralelos */
function dxfUnitK(E){const isV=p=>Math.abs(p[2]-p[0])<Math.abs(p[3]-p[1]);const gaps=[];
  for(const v of[true,false]){const c=E.filter(e=>isV(e.p)===v).map(e=>v?(e.p[0]+e.p[2])/2:(e.p[1]+e.p[3])/2).sort((a,b)=>a-b);for(let i=1;i<c.length;i++)if(c[i]-c[i-1]>1e-9)gaps.push(c[i]-c[i-1])}
  if(!gaps.length)return 0;gaps.sort((a,b)=>a-b);const g=gaps[Math.floor(gaps.length/2)];return g<50?1:g<1500?0.01:0.001}
/** unidades del modelo (m por unidad): por los ejes; si no, $INSUNITS en mm/cm/m; si no, por el tamaño del dibujo */
function dxfUnits(D,Fm,box){const map=dxfGuess(dxfLayers(Fm));if(map.ej){const k=dxfUnitK(dxfEjes(Fm,map.ej).E);if(k)return{k,how:'ejes'}}
  const u={4:0.001,5:0.01,6:1}[D.ins];if(u)return{k:u,how:'unidades'};const S=Math.max(box[2]-box[0],box[3]-box[1]);return{k:S<2000?1:S<20000?0.01:0.001,how:'tamaño'}}

/** marco de la lámina, o null. Candidatos: polilíneas de 4 lados horizontales y verticales (cerradas, o abiertas de 5 puntos que vuelven
    al inicio) y rectángulos armados con 4 líneas sueltas (marcos «explotados»). Manda el rectángulo más grande que ocupa ≥ 50 % del dibujo;
    si ninguno (11-11-2026: un objeto suelto lejos agrandaba el dibujo y la lámina salía chica en una esquina), el que contiene ≥ 90 % de
    lo dibujado (entre los que contienen casi lo mismo, el más grande: el borde de la hoja y no el margen interior). */
function dxfFrame(F,box){const A=(box[2]-box[0])*(box[3]-box[1]);const R=[];const ax=(dx,dy)=>Math.min(dx,dy)<=Math.max(dx,dy)*0.002;
  for(const e of F){if(e.k!=='p')continue;let P=e.P,c=e.c;
    if(P.length===10&&Math.hypot(P[8]-P[0],P[9]-P[1])<=Math.hypot(P[2]-P[0],P[3]-P[1])*0.002){P=P.slice(0,8);c=true}
    if(!c||P.length!==8)continue;let ok=true;for(let i=0;i<4&&ok;i++){const j=(i+1)%4;ok=ax(Math.abs(P[2*j]-P[2*i]),Math.abs(P[2*j+1]-P[2*i+1]))}
    if(ok)R.push(dxfBox({k:'p',P}))}
  /* 4 líneas: dos horizontales y dos verticales largas que se tocan en las esquinas */
  const span=Math.max(box[2]-box[0],box[3]-box[1]),H=[],V=[];
  for(const e of F){if(e.k!=='l')continue;const p=e.p,dx=Math.abs(p[2]-p[0]),dy=Math.abs(p[3]-p[1]);if(Math.max(dx,dy)<span*0.2||!ax(dx,dy))continue;
    if(dx>dy)H.push([Math.min(p[0],p[2]),Math.max(p[0],p[2]),(p[1]+p[3])/2]);else V.push([Math.min(p[1],p[3]),Math.max(p[1],p[3]),(p[0]+p[2])/2])}
  const lg=(L,k)=>L.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])).slice(0,k);lg(H,40);lg(V,40);
  for(let a=0;a<H.length;a++)for(let b=a+1;b<H.length;b++){const h0=H[a][2]<H[b][2]?H[a]:H[b],h1=h0===H[a]?H[b]:H[a];const t=Math.max(h0[1]-h0[0],h1[2]-h0[2])*0.005;
    if(h1[2]-h0[2]<span*0.1||Math.abs(h0[0]-h1[0])>t||Math.abs(h0[1]-h1[1])>t)continue;const x0=(h0[0]+h1[0])/2,x1=(h0[1]+h1[1])/2;
    const has=x=>V.some(v=>Math.abs(v[2]-x)<=t&&Math.abs(v[0]-h0[2])<=t&&Math.abs(v[1]-h1[2])<=t);if(has(x0)&&has(x1))R.push([x0,h0[2],x1,h1[2]])}
  if(!R.length)return null;
  let best=null,ba=A*0.5;for(const b of R){const a=(b[2]-b[0])*(b[3]-b[1]);if(a>ba){ba=a;best=b}}if(best)return best;
  const C=F.map(e=>{const b=dxfBox(e);return[(b[0]+b[2])/2,(b[1]+b[3])/2]});const n=b=>C.reduce((s,c)=>s+(c[0]>=b[0]&&c[0]<=b[2]&&c[1]>=b[1]&&c[1]<=b[3]?1:0),0);
  const S=R.map(b=>({b,n:n(b),a:(b[2]-b[0])*(b[3]-b[1])})).filter(o=>o.n>=F.length*0.9);if(!S.length)return null;const mx=Math.max(...S.map(o=>o.n));
  return S.filter(o=>o.n>=mx*0.98).sort((p,q)=>q.a-p.a)[0].b}
/** recorta la lista al marco: queda lo que lo toca; la caja es el marco */
function dxfCrop(P,fr){return P.filter(e=>{const b=dxfBox(e);return!(b[2]<fr[0]||b[0]>fr[2]||b[3]<fr[1]||b[1]>fr[3])})}
/* ---------- la lámina: modelo o presentación ---------- */
/** {src:'modelo'|'presentación', P (entidades en unidades de la hoja), vps [{x0,y0,x1,y1,s}], box, ppu (px por unidad), W, H, mm, k, how, mpp, far, crop}
    o.crop (por defecto sí): recortar al marco de la lámina si lo tiene, como los PDF */
function dxfSheet(D,o){o=o||{};const Fm=dxfFlat(D,D.ents);
  /* presentaciones con ventanas al modelo (id 1 es la de la hoja) */
  const lays=[];if(D.paper.length)lays.push({n:'',E:D.paper});for(const[n,B]of D.blocks)if(/^\*Paper_Space\d+$/i.test(n)&&B.ents.length)lays.push({n,E:B.ents});
  let best=null;for(const L of lays){const V=L.E.filter(e=>e.t==='VIEWPORT'&&e.c69!==1&&(e.c68==null||e.c68!==0)&&e.r>0&&e.sx>0&&e.c45>0);const a=V.reduce((s,v)=>s+v.r*v.sx,0);if(V.length&&(!best||a>best.a))best={L,V,a}}
  if(best){const Fp=dxfFlat(D,best.L.E.filter(e=>e.t!=='VIEWPORT'));const vps=[];const P=[];
    best.V.forEach((v,i)=>{const s=v.sx/v.c45,tw=(v.a1||0)*Math.PI/180,co=Math.cos(tw)*s,si=Math.sin(tw)*s;const vx=v.x3||0,vy=v.y3||0;
      const M=[co,si,-si,co,(v.x||0)-(co*vx-si*vy),(v.y||0)-(si*vx+co*vy)];const R={x0:v.x-v.r/2,y0:v.y-v.sx/2,x1:v.x+v.r/2,y1:v.y+v.sx/2,s};vps.push(R);
      for(const e of dxfFlat(D,D.ents,M)){const b=dxfBox(e);if(b[2]<R.x0||b[0]>R.x1||b[3]<R.y0||b[1]>R.y1)continue;e.v=i;P.push(e)}});
    const X=dxfExt(Fp.length?Fp:P);let paper=Fp.length?X.keep:[];let box=X.box.slice();for(const R of vps){box[0]=Math.min(box[0],R.x0);box[1]=Math.min(box[1],R.y0);box[2]=Math.max(box[2],R.x1);box[3]=Math.max(box[3],R.y1)}
    const fr=o.crop!==false&&dxfFrame(paper,box);if(fr){paper=dxfCrop(paper,fr);box=fr.slice()}
    const span=Math.max(box[2]-box[0],box[3]-box[1]);const inch=span<100;let ppu=inch?300:300/25.4;if(span*ppu>PL_MAXPX)ppu=PL_MAXPX/span;
    const main=vps.reduce((a,b)=>(b.x1-b.x0)*(b.y1-b.y0)>(a.x1-a.x0)*(a.y1-a.y0)?b:a);const U=dxfUnits(D,Fm,dxfExt(Fm).box);
    const W=Math.ceil((box[2]-box[0])*ppu),H=Math.ceil((box[3]-box[1])*ppu);const mmk=inch?25.4:1;
    return{src:'presentación',P:[...P,...paper],vps,box,ppu,W,H,mm:[Math.round((box[2]-box[0])*mmk),Math.round((box[3]-box[1])*mmk)],k:U.k,how:U.how,mpp:U.k/(main.s*ppu),pmm:ppu/mmk,lwd:D.lwd,far:X.far,crop:!!fr}}
  const X=dxfExt(Fm);let box=X.box,keep=X.keep;const U=dxfUnits(D,keep,box);const fr=o.crop!==false&&dxfFrame(keep,box);if(fr){keep=dxfCrop(keep,fr);box=fr.slice()}const span=Math.max(box[2]-box[0],box[3]-box[1])||1;const esc=dxfEscala(keep,U.k,fr?[(box[2]-box[0])*U.k*1000,(box[3]-box[1])*U.k*1000]:null,o.hojas);let ppu=DXF_PXM*U.k*100/esc;   /* 300 ppp en la hoja a su escala real (11-11-2026: a 1/50 salía a 150 ppp, borroso) */
  if(span*ppu>PL_MAXPX)ppu=PL_MAXPX/span;if(span*ppu<3000)ppu=3000/span;const W=Math.ceil((box[2]-box[0])*ppu),H=Math.ceil((box[3]-box[1])*ppu);
  return{src:'modelo',P:keep,vps:[],box,ppu,W,H,mm:[Math.round(W/(300/25.4)),Math.round(H/(300/25.4))],k:U.k,how:U.how,mpp:U.k/ppu,pmm:esc*ppu/(1000*U.k),esc,lwd:D.lwd,far:X.far,crop:!!fr}}
/** escala de impresión de un plano dibujado en el modelo (1/esc), para el grosor de las líneas y los trazos (pmm = px por mm de papel).
    11-11-2026: se suponía siempre 1/100 y una planta de arquitectura a 1/50 salía con las líneas el doble de gruesas. Se deduce de la
    altura de los textos: en el papel miden ~2,5 mm (mediana de al menos 8 textos); sin textos suficientes, 1/100. */
const DXF_ESC=[10,20,25,50,75,100,125,150,200,250,500];
/* hojas: las ISO (A0–A4) más los formatos de los PDF del proyecto (p. ej. 1100 × 700 y 1200 × 900) */
const DXF_HOJAS=[[1189,841],[841,594],[594,420],[420,297],[297,210]];
/** escala 1/esc. 11-11-2026, con los planos reales del dueño: los textos miden 2 mm en el papel (no 2,5) y daban 1/75 en planos a 1/100.
    Primero manda el marco: la escala con la que el marco (en mm reales, frameMm) mide lo mismo que una hoja conocida (±1 %); si no hay
    marco o no calza ninguna hoja, los textos (mediana de ≥ 8, ~2 mm en el papel); sin textos, 1/100. */
function dxfEscala(F,k,frameMm,hojas){const H=[...DXF_HOJAS,...(hojas||[])];
  if(frameMm){const ok=DXF_ESC.filter(x=>{const w=frameMm[0]/x,h=frameMm[1]/x;return H.some(([a,b])=>Math.abs(w-a)/a<0.01&&Math.abs(h-b)/b<0.01||Math.abs(w-b)/b<0.01&&Math.abs(h-a)/a<0.01)});if(ok.length)return ok.includes(100)?100:ok[0]}
  const h=F.filter(e=>e.k==='t'&&e.h>0).map(e=>e.h*k*1000).sort((a,b)=>a-b);if(h.length<8)return 100;
  const s=h[h.length>>1]/2;return DXF_ESC.reduce((b,x)=>Math.abs(Math.log(x/s))<Math.abs(Math.log(b/s))?x:b,100)}
/** pasa la hoja a píxeles del nivel de detalle (y hacia abajo) */
function dxfToPx(S){const[x0,,,y1]=S.box,k=S.ppu;const X=x=>(x-x0)*k,Y=y=>(y1-y)*k;const A=P=>{const o=new Array(P.length);for(let i=0;i+1<P.length;i+=2){o[i]=X(P[i]);o[i+1]=Y(P[i+1])}return o};
  for(const e of S.P){if(e.k==='l'||e.k==='d')e.p=A(e.p);else if(e.k==='p')e.P=A(e.P);else if(e.k==='f')e.R=e.R.map(A);else{e.x=X(e.x);e.y=Y(e.y);if(e.r!=null&&e.k==='c')e.r*=k;if(e.k==='t')e.h*=k}}
  S.vps=S.vps.map(R=>({...R,px:[X(R.x0),Y(R.y1),X(R.x1),Y(R.y0)]}));S.px=true;return S}
const DXF_GRAY={8:'#808080',9:'#c0c0c0',250:'#333',251:'#505050',252:'#696969',253:'#828282',254:'#bebebe',255:'#fff'};
/** dibuja la hoja (ya en px) en g desde la fila oy: rellenos, luego líneas (por estilo) y textos; cada ventana recortada a su marco */
function dxfPaint(g,S,oy,sc){sc=sc||1;g.save();g.setTransform(sc,0,0,sc,0,-oy*sc);g.lineCap='round';g.lineJoin='round';const pm=S.pmm;
  /* $LWDISPLAY = 0 (el proyectista no muestra grosores, como en la pantalla de AutoCAD): todo fino, 0,13 mm. 11-11-2026: la AG03 tiene
     A-MUROS a 0,60 mm y en su PDF los muros salen finos (los imprime con su estilo de impresión, que no viene en el DXF) */
  const lw=S.lwd===0?()=>Math.max(1,0.13*pm):e=>Math.max(1,(e.lw||18)/100*pm);const dash=e=>e.lt==='h'?[2*pm,1*pm]:e.lt==='c'?[6*pm,1*pm,1*pm,1*pm]:e.lt==='d'?[0.3*pm,1*pm]:null;
  const groups=[{clip:null,v:undefined}].concat(S.vps.map((R,i)=>({clip:R.px,v:i})));const y0=oy,y1=oy+g.canvas.height/sc;
  const inV=b=>!(b[3]<y0||b[1]>y1);
  for(const G of groups.slice(1).concat(groups.slice(0,1))){const P=S.P.filter(e=>e.v===G.v);if(!P.length)continue;g.save();if(G.clip){const c=G.clip;g.beginPath();g.rect(c[0],c[1],c[2]-c[0],c[3]-c[1]);g.clip()}
    for(const e of P){if(e.k!=='f')continue;const b=e._b||(e._b=dxfBox(e));if(!inV(b))continue;g.beginPath();for(const R of e.R){g.moveTo(R[0],R[1]);for(let i=2;i<R.length;i+=2)g.lineTo(R[i],R[i+1]);g.closePath()}
      g.fillStyle=e.so?(DXF_GRAY[e.ci]||'#555'):'rgba(0,0,0,.13)';g.fill('evenodd')}
    const by=new Map();for(const e of P){if(e.k==='f'||e.k==='t'||e.k==='d')continue;const b=e._b||(e._b=dxfBox(e));if(!inV(b))continue;const key=[lw(e).toFixed(1),DXF_GRAY[e.ci]||'#000',e.lt].join('|');let pa=by.get(key);if(!pa){pa={p:new Path2D(),e};by.set(key,pa)}
      if(e.k==='l'){pa.p.moveTo(e.p[0],e.p[1]);pa.p.lineTo(e.p[2],e.p[3])}else if(e.k==='p'){pa.p.moveTo(e.P[0],e.P[1]);for(let i=2;i<e.P.length;i+=2)pa.p.lineTo(e.P[i],e.P[i+1]);if(e.c)pa.p.closePath()}else if(e.k==='c'){pa.p.moveTo(e.x+e.r,e.y);pa.p.arc(e.x,e.y,e.r,0,2*Math.PI)}}
    for(const[key,pa]of by){const[w,c]=key.split('|');g.lineWidth=+w;g.strokeStyle=c;g.setLineDash(dash(pa.e)||[]);g.stroke(pa.p)}g.setLineDash([]);
    for(const e of P){if(e.k!=='t'||e.h<1.5)continue;const b=e._b||(e._b=dxfBox(e));if(!inV(b))continue;g.save();g.translate(e.x,e.y);g.rotate(-e.r*Math.PI/180);g.fillStyle=DXF_GRAY[e.ci]||'#000';g.font=`${e.h.toFixed(1)}px Arial,Helvetica,sans-serif`;g.textAlign='center';g.textBaseline='middle';
      const n=e.L.length;e.L.forEach((s,i)=>g.fillText(s,0,(i-(n-1)/2)*e.h*1.6));g.restore()}
    g.restore()}
  g.restore()}
/** geometría por capa para Medir y Casco (px del nivel de detalle): {v, W, H, mpp, k, src, L:[{n, l:[x1,y1,x2,y2,…], p:[[cerrada, x,y,…]], c:[x,y,r,…], t:[[texto,x,y,h,r]],
    d:[[medida (unidades del dibujo), texto escrito a mano, texto que muestra, x1,y1,x2,y2]] (cotas lineales, v2)}]} */
function dxfGeoOf(S){const r=v=>Math.round(v*100)/100;   /* 0,01 px (~0,1 mm a 1/100): las distancias entre ejes salen al milímetro */const L=new Map();const lay=n=>{let o=L.get(n);if(!o)L.set(n,o={n,l:[],p:[],c:[],t:[],d:[]});return o};const main=S.vps.length?S.vps.indexOf(S.vps.reduce((a,b)=>(b.x1-b.x0)*(b.y1-b.y0)>(a.x1-a.x0)*(a.y1-a.y0)?b:a)):-1;
  for(const e of S.P){if(main>=0&&e.v!==undefined&&e.v!==main)continue;const o=lay(e.l);
    if(e.k==='l')o.l.push(...e.p.map(r));else if(e.k==='p')o.p.push([e.c?1:0,...e.P.map(r)]);else if(e.k==='c')o.c.push(r(e.x),r(e.y),r(e.r));else if(e.k==='f'){for(const R of e.R)o.p.push([1,...R.map(r)])}else if(e.k==='t')o.t.push([e.t,r(e.x),r(e.y),r(e.h),e.r]);else if(e.k==='d')o.d.push([Math.round(e.m*e.sc*1e4)/1e4,e.s,e.sh,...e.p.map(r)])}
  return{v:2,W:S.W,H:S.H,mpp:S.mpp,k:S.k,src:S.src,L:[...L.values()]}}
/** índice de texto (planos-texto.js) desde los textos del DXF */
function dxfTxIdx(S){const T=[];for(const e of S.P){if(e.k!=='t')continue;const s=e.t.replace(/\s+/g,' ').trim();if(!s||!plTxC(s))continue;const w=e.h*0.62*Math.max(...e.L.map(x=>x.length)),h=e.h*(1+(e.L.length-1)*1.6);
    const a=-e.r*Math.PI/180,c=Math.cos(a),si=Math.sin(a);const xs=[],ys=[];for(const[u,v]of[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]){xs.push(e.x+u*c-v*si);ys.push(e.y+u*si+v*c)}
    const n=(v,d)=>Math.max(0,Math.min(PLTX_K,Math.round(v/d*PLTX_K)));T.push([s,n(Math.min(...xs),S.W),n(Math.min(...ys),S.H),n(Math.max(...xs),S.W),n(Math.max(...ys),S.H)])}
  return{v:PLTX_V,T}}
async function dxfGz(data,type){if(window.CompressionStream)try{return{b:await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).blob(),z:1,type:'application/gzip'}}catch(e){}return{b:new Blob([data],{type}),z:0,type}}
async function dxfUnGz(b){if(window.DecompressionStream)try{return await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text()}catch(e){}return b.text()}

/* ---------- carga en Planos (la llama plProcess) ---------- */
/** {W, H, mm, mpp, draw(g, oy), txo, orig, geo, meta}: todo lo que plProcess necesita de un DXF */
/** formatos de hoja de los PDF del proyecto (mm), para deducir la escala de un DXF por su marco */
const plHojas=()=>typeof PLB==='undefined'?[]:[...new Set([...PLB.values()].filter(p=>!p.arch&&!p.eto&&p.mm&&p.mm[0]>0&&plHasPdf(p)).map(p=>p.mm.join('x')))].map(s=>s.split('x').map(Number));
async function plDxfPrep(it,say){say('Leyendo el DXF…');const txt=await it.file.text();const D=dxfParse(txt);say('Armando la lámina…');const S=dxfToPx(dxfSheet(D,{crop:it.crop!==false,hojas:plHojas()}));
  if(!S.P.length)throw new Error('El DXF no tiene dibujo visible (capas apagadas o vacío).');if(!(S.W>0&&S.H>0))throw new Error('No se pudo medir el dibujo del DXF.');
  const G=dxfGeoOf(S);const Fg=dxfGeoF(G);const Ls=dxfLayers(Fg);let lay=dxfGuess(Ls);
  /* capas del proyecto: las de la última lámina ya revisada de la misma especialidad (el mismo proyectista repite sus nombres de capa) */
  const mem=dxfLayMem(it.m&&it.m.disc,Ls,lay,it.id);if(mem)lay=mem.lay;
  const geo=await dxfGz(JSON.stringify(G),'application/json');const orig=await dxfGz(txt,'application/dxf');
  let txo=null;try{txo=dxfTxIdx(S)}catch(e){console.error('índice de texto DXF',e)}
  const meta={v:1,src:S.src,k:S.k,how:S.how,mpp:S.mpp,...(S.esc?{esc:S.esc}:{}),lay,...(mem?{layFrom:mem.from}:{}),gz:geo.z,oz:orig.z,far:S.far,crop:!!S.crop,n:S.P.length};
  return{W:S.W,H:S.H,mm:S.mm,mpp:S.mpp,crop:S.crop,draw:(g,oy)=>dxfPaint(g,S,oy),txo,orig,geo,meta,S}}
/** vista previa de una fila de la carga (lado mayor PLP_PX) */
async function plDxfPrev(it){if(it._pv)return it._pv;const D=dxfParse(await it.file.text());const S=dxfToPx(dxfSheet(D,{crop:store.get('plcrop',true)!==false}));const sc=Math.min(1,PLP_PX/Math.max(S.W,S.H));
  const c=plCanvas(Math.max(1,Math.floor(S.W*sc)),Math.max(1,Math.floor(S.H*sc)));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);dxfPaint(g,S,0,sc);it._pv=c;return c}
/* `gv`: versión de la geometría cuando se rehace en el mismo lugar (Recalcular el calce): nombre nuevo, porque los equipos guardan los archivos por su ruta */
const plGeoName=d=>`geo${d&&d.gv?'.'+d.gv:''}.json${d&&d.gz===0?'':'.gz'}`;
/** la geometría de una revisión DXF (caché en memoria; sin conexión, de la caché del equipo) */
const GEO=new Map();
const plGeoKey=sp=>sp.base+'/'+plGeoName(sp.dxf);
function plGeoGet(sp){if(!sp||!sp.dxf)return Promise.resolve(null);const k=plGeoKey(sp);let e=GEO.get(k);if(e)return e.pr;
  e={g:null};e.pr=(async()=>{const b=await plGet(sp.base+'/'+plGeoName(sp.dxf));const G=JSON.parse(sp.dxf.gz===0?await b.text():await dxfUnGz(b));e.g=G;return G})();e.pr.catch(x=>{e.err=String((x&&x.message)||x||'error')});GEO.set(k,e);return e.pr}
/** si la geometría no se pudo bajar: el motivo (y `plGeoRetry` la vuelve a pedir) */
const plGeoErr=sp=>{const e=sp&&sp.dxf?GEO.get(plGeoKey(sp)):null;return e&&e.err||''};
function plGeoRetry(sp){if(sp&&sp.dxf){const k=plGeoKey(sp),e=GEO.get(k);if(e&&e.err)GEO.delete(k)}}
/** ya cargada (o null; si no, la pide y redibuja al llegar) */
function plGeoNow(sp){if(!sp||!sp.dxf)return null;const e=GEO.get(plGeoKey(sp));if(e&&e.g)return e.g;if(!e)plGeoGet(sp).then(()=>requestRender()).catch(()=>requestRender());return null}
/** geometría → entidades planas (para buscar capas y ejes con las mismas funciones) */
function dxfGeoF(G){const F=[];for(const o of G.L){const l=o.n;for(let i=0;i+3<o.l.length;i+=4)F.push({k:'l',l,p:o.l.slice(i,i+4)});for(const p of o.p)F.push({k:'p',l,c:!!p[0],P:p.slice(1)});
  for(let i=0;i+2<o.c.length;i+=3)F.push({k:'c',l,x:o.c[i],y:o.c[i+1],r:o.c[i+2]});for(const t of o.t)F.push({k:'t',l,t:t[0],x:t[1],y:t[2],h:t[3],r:t[4]})}return F}
/** por función (px del nivel de detalle): ejes con nombre, columnas (cerradas, ≥ 0,30 m), caras (líneas de las capas de trazo y de columnas abiertas), rótulos.
    Solo dentro de los ejes + 1,5 m si hay ejes (los detalles quedan fuera); si no, todo. */
function dxfRoles(G,lay,mpp){const F=dxfGeoF(G);const{E,sin,dup,S}=dxfEjes(F,lay.ej);const cnt={ej:E.length,ejSin:sin,dup:dup||[],col:0,chico:0,ln:0,tx:0};
  let inR=()=>true;if(E.length){const xs=E.flatMap(e=>[e.p[0],e.p[2]]),ys=E.flatMap(e=>[e.p[1],e.p[3]]);const mg=1.5/mpp;const x0=Math.min(...xs)-mg,x1=Math.max(...xs)+mg,y0=Math.min(...ys)-mg,y1=Math.max(...ys)+mg;inR=(x,y)=>x>=x0&&x<=x1&&y>=y0&&y<=y1}
  const col=[],ln=[],seen=new Set();const seg=(a,b,c,d)=>{if(Math.hypot(c-a,d-b)*mpp<0.01)return;const k=a<c||(a===c&&b<=d)?[a,b,c,d].join(','):[c,d,a,b].join(',');if(seen.has(k))return;seen.add(k);ln.push(a,b,c,d)};
  const vig=new Set(lay.vig||[]);
  for(const e of F){
    if(lay.col&&e.l===lay.col&&e.k==='p'){let A=e.P.slice();const n=A.length;const cl=e.c||Math.hypot(A[0]-A[n-2],A[1]-A[n-1])*mpp<0.02;if(!e.c&&cl&&n>=6)A=A.slice(0,-2);
      let cx=0,cy=0;for(let i=0;i<A.length;i+=2){cx+=A[i];cy+=A[i+1]}cx/=A.length/2;cy/=A.length/2;if(!inR(cx,cy))continue;
      if(cl&&A.length>=6){const ax=A.filter((v,i)=>!(i%2)),ay=A.filter((v,i)=>i%2);if(Math.max(Math.max(...ax)-Math.min(...ax),Math.max(...ay)-Math.min(...ay))*mpp<DXF_MIN_COL){cnt.chico++;continue}col.push({p:A});continue}
      for(let i=0;i+3<A.length;i+=2)seg(A[i],A[i+1],A[i+2],A[i+3]);continue}
    if(lay.col&&e.l===lay.col&&e.k==='l'){if(inR((e.p[0]+e.p[2])/2,(e.p[1]+e.p[3])/2))seg(...e.p);continue}
    if(vig.has(e.l)){if(e.k==='l'){if(inR((e.p[0]+e.p[2])/2,(e.p[1]+e.p[3])/2))seg(...e.p)}
      else if(e.k==='p'){const A=e.P,n=A.length;for(let i=0;i+3<n;i+=2)if(inR((A[i]+A[i+2])/2,(A[i+1]+A[i+3])/2))seg(A[i],A[i+1],A[i+2],A[i+3]);if(e.c&&n>=6&&inR((A[0]+A[n-2])/2,(A[1]+A[n-1])/2))seg(A[n-2],A[n-1],A[0],A[1])}}}
  const tx=lay.tx?F.filter(e=>e.l===lay.tx&&e.k==='t'&&inR(e.x,e.y)&&(DXF_SEC.test(e.t)||DXF_NAME.test(e.t))).slice(0,3000).map(e=>({t:e.t,x:e.x,y:e.y,r:e.r})):[];
  /* ambientes (ARQ): polilíneas cerradas de su capa, con el nombre del texto de adentro más cercano al centro */
  const T=F.filter(e=>e.k==='t');const amb=lay.amb?F.filter(e=>e.l===lay.amb&&e.k==='p'&&e.c&&e.P.length>=6).map(q=>{const c=dxfCen(q.P);const nm=T.filter(t=>dxfPip(q.P,t.x,t.y)).sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y))[0];return{p:q.P,n:nm?nm.t:''}}):[];
  cnt.col=col.length;cnt.ln=ln.length/4;cnt.tx=tx.length;cnt.amb=amb.length;return{ej:E,col,ln,tx,amb,S,cnt}}
const dxfCen=P=>{let x=0,y=0;const n=P.length/2;for(let i=0;i<P.length;i+=2){x+=P[i];y+=P[i+1]}return{x:x/n,y:y/n}};
function dxfPip(P,x,y){let c=false;for(let i=0,n=P.length/2,j=n-1;i<n;j=i++){const xi=P[2*i],yi=P[2*i+1],xj=P[2*j],yj=P[2*j+1];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
const dxfSz=(P,mpp)=>{const xs=P.filter((v,i)=>!(i%2)),ys=P.filter((v,i)=>i%2);const w=Math.round((Math.max(...xs)-Math.min(...xs))*mpp*100)/100,h=Math.round((Math.max(...ys)-Math.min(...ys))*mpp*100)/100;return[Math.min(w,h),Math.max(w,h)]};
/** lo leído del DXF con las correcciones de Alistar encima (`plb.fix.L`, en orden; el DXF original no se toca). Tipos:
    ejRen {n,a} renombrar · ejDel {n} quitar · ejSet {n,p} recta nueva (enderezar, mover) · ejAdd {n,p} agregar (también nombrar una línea sin nombre) ·
    linIgn {p} la línea no es eje · colDel {x,y} no es columna · colDelSz {w,h} ninguna de ese tamaño · colAdd {p} · txDel {x,y} · ambRen {x,y,a} · ambDel {x,y} · ambAdd {p,a} */
const dxfAreaP=P=>{let s=0;for(let i=0,n=P.length/2;i<n;i++){const j=(i+1)%n;s+=P[2*i]*P[2*j+1]-P[2*j]*P[2*i+1]}return Math.abs(s)/2};
const dxfAmbAt=(amb,x,y)=>amb.filter(a=>dxfPip(a.p,x,y)).sort((a,b)=>dxfAreaP(a.p)-dxfAreaP(b.p))[0]||null;
function dxfRolesFix(G,lay,mpp,fix){const R=dxfRoles(G,lay,mpp);const L=fix&&Array.isArray(fix.L)?fix.L:[];if(!L.length)return R;
  let E=R.ej.map(e=>({...e})),col=R.col.slice(),tx=R.tx.slice(),amb=R.amb.map(a=>({...a})),ln=R.ln,F=null;const near=(p,q,t)=>Math.abs(p[0]-q[0])<t&&Math.abs(p[1]-q[1])<t&&Math.abs(p[2]-q[2])<t&&Math.abs(p[3]-q[3])<t||Math.abs(p[0]-q[2])<t&&Math.abs(p[1]-q[3])<t&&Math.abs(p[2]-q[0])<t&&Math.abs(p[3]-q[1])<t;
  const done=[];const tol=0.05/mpp;
  for(const f of L){switch(f.k){
    case'ejRen':E.forEach(e=>{if(e.n===f.n)e.n=f.a});break;
    case'ejDel':E=E.filter(e=>e.n!==f.n);break;
    case'ejSet':E=E.map(e=>e.n===f.n?{...e,p:f.p.slice()}:e);break;
    case'ejAdd':E=E.filter(e=>e.n!==f.n);E.push({n:f.n,p:f.p.slice()});done.push(f.p);break;
    case'linIgn':done.push(f.p);break;
    case'colDel':col=col.filter(q=>!dxfPip(q.p,f.x,f.y));break;
    case'colDelSz':col=col.filter(q=>{const z=dxfSz(q.p,mpp);return!(Math.abs(z[0]-f.w)<0.006&&Math.abs(z[1]-f.h)<0.006)});break;
    case'colAdd':col.push({p:f.p.slice(),add:1});break;
    case'txDel':tx=tx.filter(t=>Math.hypot(t.x-f.x,t.y-f.y)>tol);break;
    /* renombrar o quitar toca solo el ambiente más chico que contiene el punto (un SH metido en una sala no arrastra a la sala) */
    case'ambRen':{const a=dxfAmbAt(amb,f.x,f.y);if(a)a.n=f.a;break}
    case'ambDel':{const a=dxfAmbAt(amb,f.x,f.y);if(a)amb=amb.filter(o=>o!==a);break}
    case'ambAdd':amb.push({p:f.p.slice(),n:f.a||'',add:1});break;
    /* reglas aceptadas desde las sugerencias por la forma (planos-forma.js) */
    case'colLin':case'colLay':case'clsVig':case'vigLay':{if(typeof dxfRegla!=='function')break;F=F||dxfGeoF(G);const o={ej:E,col,ln};dxfRegla(f,o,F,mpp,lay);col=o.col;ln=o.ln;break}}}
  /* las líneas sin nombre o repetidas que ya se nombraron o se descartaron dejan de avisar */
  const S=R.S.filter(l=>!done.some(q=>near(l.p,q,1)));const cnt={...R.cnt,ej:E.length,ejSin:S.filter(l=>!l.dup).length,dup:[...new Set(S.filter(l=>l.dup).map(l=>l.dup))],col:col.length,ln:ln.length/4,tx:tx.length,amb:amb.length};
  return{...R,ej:E,col,ln,tx,amb,S,cnt}}
/** punto más cercano para pegarse (px del plano): vértice o cruce a menos de tol; si no, la proyección sobre una línea a menos de tol */
function plGeoSnap(G,w,tol){if(!G)return null;let bp=null,bd=tol;const pt=(x,y)=>{const d=Math.hypot(x-w.x,y-w.y);if(d<bd){bd=d;bp={x,y,k:'pt'}}};
  const ln=[];for(const o of G.L){for(let i=0;i+3<o.l.length;i+=4){const a=o.l;if(Math.min(a[i],a[i+2])>w.x+tol||Math.max(a[i],a[i+2])<w.x-tol||Math.min(a[i+1],a[i+3])>w.y+tol||Math.max(a[i+1],a[i+3])<w.y-tol)continue;pt(a[i],a[i+1]);pt(a[i+2],a[i+3]);ln.push([a[i],a[i+1],a[i+2],a[i+3]])}
    for(const p of o.p){for(let i=1;i+1<p.length;i+=2){pt(p[i],p[i+1]);const j=i+2<p.length?i+2:(p[0]?1:0);if(j&&j!==i&&(Math.min(p[i],p[j])<=w.x+tol&&Math.max(p[i],p[j])>=w.x-tol&&Math.min(p[i+1],p[j+1])<=w.y+tol&&Math.max(p[i+1],p[j+1])>=w.y-tol))ln.push([p[i],p[i+1],p[j],p[j+1]])}}
    for(let i=0;i+2<o.c.length;i+=3)pt(o.c[i],o.c[i+1])}
  if(bp)return bp;bd=tol;for(const s of ln){const dx=s[2]-s[0],dy=s[3]-s[1],l2=dx*dx+dy*dy;if(!l2)continue;const t=Math.max(0,Math.min(1,((w.x-s[0])*dx+(w.y-s[1])*dy)/l2));const x=s[0]+t*dx,y=s[1]+t*dy;const d=Math.hypot(x-w.x,y-w.y);if(d<bd){bd=d;bp={x,y,k:'ln'}}}
  return bp}
/** el trazo del DXF más cercano al toque, de cualquier capa (como mirar la capa en AutoCAD): {l (capa), o (la capa en G), k (l/p/c/t/d), p, cl, t} o null */
function dxfRawPick(G,w,tol){if(!G)return null;let best=null,bd=tol;
  const sd=(a,b,c,d)=>{const dx=c-a,dy=d-b,l2=dx*dx+dy*dy;const t=l2?Math.max(0,Math.min(1,((w.x-a)*dx+(w.y-b)*dy)/l2)):0;return Math.hypot(a+t*dx-w.x,b+t*dy-w.y)};
  for(const o of G.L){const A=o.l;for(let i=0;i+3<A.length;i+=4){if(Math.min(A[i],A[i+2])>w.x+bd||Math.max(A[i],A[i+2])<w.x-bd||Math.min(A[i+1],A[i+3])>w.y+bd||Math.max(A[i+1],A[i+3])<w.y-bd)continue;const d=sd(A[i],A[i+1],A[i+2],A[i+3]);if(d<bd){bd=d;best={o,k:'l',p:A.slice(i,i+4)}}}
    for(const q of o.p){const P=q.slice(1),n=P.length;const m=q[0]&&n>=6?n:n-2;for(let i=0;i<m;i+=2){const j=(i+2)%n;const d=sd(P[i],P[i+1],P[j],P[j+1]);if(d<bd){bd=d;best={o,k:'p',p:P,cl:!!q[0]}}}}
    for(let i=0;i+2<o.c.length;i+=3){const d=Math.abs(Math.hypot(o.c[i]-w.x,o.c[i+1]-w.y)-o.c[i+2]);if(d<bd){bd=d;best={o,k:'c',x:o.c[i],y:o.c[i+1],r:o.c[i+2]}}}
    for(const t of o.t){const a=-(t[4]||0)*Math.PI/180,c=Math.cos(a),si=Math.sin(a);const dx=w.x-t[1],dy=w.y-t[2];const u=dx*c+dy*si,v=-dx*si+dy*c;
      const d=Math.max(0,Math.abs(u)-t[3]*0.31*String(t[0]).length,Math.abs(v)-t[3]*0.6);if(d<bd){bd=d;best={o,k:'t',x:t[1],y:t[2],t:String(t[0])}}}
    for(const q of o.d||[]){const P=q.slice(3);for(let i=0;i+3<P.length;i+=4){const d=sd(P[i],P[i+1],P[i+2],P[i+3]);if(d<bd){bd=d;best={o,k:'d',p:P.slice(i,i+4),t:String(q[0])}}}}}
  return best?{...best,l:best.o.n,d:bd}:null}
/** funciones que tiene la capa n en lay */
const DXF_FN={ej:'ejes',col:'columnas',vig:'caras de vigas',tx:'rótulos',mur:'muros',amb:'ambientes'};
function dxfLayFn(lay,n){lay=lay||{};const o=['ej','col','mur','amb','tx'].filter(k=>lay[k]===n);if((lay.vig||[]).includes(n))o.push('vig');return o}
/** capas recordadas del proyecto para un DXF nuevo: las de la lámina más reciente de la misma especialidad ya alistada (o con sus capas
    revisadas a mano en «◇ Capas»), si sus nombres están en este DXF. {lay, from (código)} o null */
function dxfLayMem(disc,Ls,lay,skip){if(typeof PLB==='undefined'||!disc)return null;const names=new Set(Ls.map(x=>x.n));let best=null,bt=-1;
  for(const p of PLB.values()){if(p.arch||p.eto||!p.dxf||!p.dxf.lay||p.id===skip||p.disc!==disc)continue;
    const t=p.ok&&p.ok.rev===(p.rev||1)?1e15+(p.ok.t||0):p.dxf.layH?(p.dxf.layH.t||0):-1;if(t<0)continue;const L=p.dxf.lay;
    if(!(['ej','col','mur','amb','tx'].some(k=>L[k]&&names.has(L[k]))||(L.vig||[]).some(n=>names.has(n))))continue;if(t>bt){bt=t;best=p}}
  if(!best)return null;const L=best.dxf.lay;const o={...lay};for(const k of['ej','col','mur','amb','tx'])if(L[k]&&names.has(L[k]))o[k]=L[k];
  const v=(L.vig||[]).filter(n=>names.has(n));if(v.length)o.vig=v;return{lay:o,from:best.cod}}
/** guardar las capas (u otros campos de dxf) a mano: quedan como capas revisadas del proyecto; un plano ya alistado vuelve a «Por alistar» */
async function plDxfLaySet(p,up,msg){const was=typeof plUsable==='function'&&plUsable(p);up={...up,'dxf.layH':{by:me.email,t:NOW()}};if(was)up.ok=firebase.firestore.FieldValue.delete();if(typeof plMallaKeep==='function')up=plMallaKeep(p,up);
  try{await plCol(p).doc(p.id).update(up);toast(was?`${msg} El plano volvió a «Por alistar»: revísalo de nuevo.`:msg);return true}catch(err){toast('No se pudo guardar: '+(err.code||err.message||err));return false}}
/* ---------- geometría de una lámina vinculada a un plano DXF alistado (17-11-2026: salió de casco-dxf.js para que no dependa de Casco) ---------- */
/** geometría DXF de la lámina l (Casco o Last Planner, con `l.plb {id, rev}` y `l.w`), en coordenadas de esa lámina, con las correcciones de Alistar: {ej, col, ln, tx, cnt, p (plano), sp (revisión), mpp} o null (sin DXF o aún cargando) */
const PLDXL=new Map();
function plDxfLam(l){if(!l||!l.plb||typeof PLB==='undefined')return null;const p=PLB.get(l.plb.id);if(!p)return null;const sp=plSpecOf(p,l.plb.rev);if(!sp.dxf||!(sp.W>0)||!(l.w>0)||!plRevOk(p,sp.rev)||sp.hl)return null;   /* solo alistado (y con su historial leído) */
  const G=plGeoNow(sp);if(!G)return null;const lay=sp.dxf.lay||{},mpp=sp.dxf.mpp;const fx=sp.fix||null;const key=[plGeoKey(sp),JSON.stringify(lay),mpp,l.w,fx?fx.L.length+':'+((fx.L[fx.L.length-1]||{}).id||''):'',p.amb?p.amb.rev+':'+(p.amb.t||0):''].join('|');const c=PLDXL.get(l.id);if(c&&c.key===key)return c.v;
  const R=dxfRolesFix(G,lay,mpp,fx);const f=l.w/sp.W;   /* con las correcciones de Alistar */const S=A=>A.map(v=>Math.round(v*f*10)/10);
  const v={ej:R.ej.map(e=>({n:e.n,p:S(e.p)})),amb:(()=>{const I=typeof plAmbIds==='function'?plAmbIds(p,sp,R.amb||[]):null;return(R.amb||[]).map(a=>({n:a.n,p:S(a.p),...(I&&I.get(a)?{id:I.get(a)}:{})}))})(),col:R.col.map(q=>({p:S(q.p)})),apo:typeof dxfApoyos==='function'?dxfApoyos(R,mpp).map(a=>({cls:a.cls,b:a.b,h:a.h,eje:a.eje,p:S(a.p)})):[],ln:S(R.ln),tx:R.tx.map(t=>({...t,x:t.x*f,y:t.y*f})),cnt:R.cnt,p,sp,mpp:mpp/f};
  PLDXL.set(l.id,{key,v});return v}
/* ---------- de cada plano listo a la malla de ejes del proyecto (17-11-2026, etapa 2 de «Planta digitalizada», docs/ia/planos.md) ----------
   Una sola alineación por plano: px de su revisión vigente → metros de la malla. La usan la capa del Plan diario (pd-capas.js) y Casco
   (csMap) para alinear dos planos sin marcar puntos: B⁻¹ ∘ A. Semejanzas {a,b,e,f}: x' = a·x − b·y + e, y' = b·x + a·y + f. */
const simAp=(T,q)=>({x:T.a*q.x-T.b*q.y+T.e,y:T.b*q.x+T.a*q.y+T.f});
const simInv=T=>{const k2=T.a*T.a+T.b*T.b||1,a=T.a/k2,b=-T.b/k2;return{a,b,e:-(a*T.e-b*T.f),f:-(b*T.e+a*T.f)}};
/** M ∘ T (primero T) */
const simCmp=(M,T)=>({a:M.a*T.a-M.b*T.b,b:M.a*T.b+M.b*T.a,e:M.a*T.e-M.b*T.f+M.e,f:M.b*T.e+M.a*T.f+M.f});
const simOk=T=>!!T&&['a','b','e','f'].every(k=>typeof T[k]==='number'&&isFinite(T[k]))&&T.a*T.a+T.b*T.b>0;
const PLPXM=new Map();
/** px de la revisión vigente del plano p → metros de la malla, o null (sin malla, no está listo, girado o aún cargando la geometría).
    El plano de la malla: solo la escala. Los demás: la semejanza que calculó Alistar al marcarlo listo (`ok.fit`, de la malla `de`/`dr`)
    o, si no la guardó (listos antes del 17-11-2026), la misma verificación de Alistar sobre su geometría. */
function plPxMalla(p,o){if(!p||p.eto||!p.dxf||!(p.dxf.mpp>0)||typeof plMalla!=='function'||!plUsable(p)||((p.giro&&p.giro.q)||0))return null;
  const M=plMalla();if(!M)return null;const mpp=p.dxf.mpp,S={a:mpp,b:0,e:0,f:0};
  const ft=p.ok&&p.ok.fit;if(plFitOk(ft,M,p))return simCmp(ft,S);   /* antes que el atajo de la malla: tras «Recalcular el calce» la malla queda corrida */
  if(palEsMalla(M,p))return S;
  if(o&&o.sinGeo)return null;   /* listas: sin traer geometrías ni verificar */
  const sp=plSpecOf(p);const G=plGeoNow(sp);if(!G)return null;const fx=palFix(p);
  const key=[plGeoKey(sp),JSON.stringify(p.dxf.lay||{}),mpp,fx.L.length,(fx.L[fx.L.length-1]||{}).id||'',M.id,M.rev,M.t].join('|');const c=PLPXM.get(p.id);if(c&&c.key===key)return c.T;
  /* solo si calza: con la malla en ✕ (escala distinta, cruces lejos) no se alinea solo y queda la alineación a mano */
  let T=null;try{const C=dxfCheck({p,G,lay:p.dxf.lay||{},mpp,malla:M,ctn:null,fix:fx});const mi=C.it.find(x=>x.id==='malla');if(simOk(C.fit)&&mi&&mi.st!=='err')T=simCmp(C.fit,S)}catch(e){console.warn('plPxMalla',e)}
  PLPXM.set(p.id,{key,T});return T}
/** la alineación guardada `ok.fit` vale para la malla M: de esa malla (`de`) y de esa fijación (`dt` = M.t); las antiguas sin `dt`,
    si no son de otra revisión de la malla y el plano se marcó listo después de fijarla */
function plFitOk(ft,M,p){if(!simOk(ft)||!M||ft.de!==M.id)return false;if(ft.dt!=null)return ft.dt===M.t;return(ft.dr==null||ft.dr===M.rev)&&((p&&p.ok&&p.ok.t)||0)>=(M.t||0)}
/** tras mover la geometría de un plano (px' = f·px + o, mpp' = mpp/f: «Recalcular el calce», unir con el PDF) el marco en metros se corre
    d = o·mpp': su alineación con la malla se corrige igual; si es el plano de la malla, se guarda esa traslación (la malla no se toca) */
function plOkShift(p,ok,ox,oy,mpp){if(!ok)return ok;const dx=(ox||0)*mpp,dy=(oy||0)*mpp;if(!dx&&!dy)return ok;const ft=ok.fit;
  if(simOk(ft))return{...ok,fit:{...ft,e:ft.e-(ft.a*dx-ft.b*dy),f:ft.f-(ft.b*dx+ft.a*dy)}};
  const M=typeof plMalla==='function'&&plMalla();if(M&&palEsMalla(M,p))return{...ok,fit:{a:1,b:0,e:-dx,f:-dy,de:M.id,dr:M.rev,dt:M.t}};return ok}
/** coordenadas de una lámina vinculada a un plano (`l.plb {id, rev}`, ancho `l.w`) → metros de la malla; solo con la revisión vigente */
function plLamMalla(l,o){if(!l||!l.plb||!(l.w>0)||typeof PLB==='undefined')return null;const p=PLB.get(l.plb.id);if(!p||(l.plb.rev||1)!==(p.rev||1))return null;
  const sp=plSpecOf(p);if(!(sp.W>0&&sp.H>0))return null;
  /* la lámina tiene que ser la hoja entera (misma proporción): una armada antes de girar o recortar el plano no */
  if(l.h>0&&Math.abs((l.w/l.h)/(sp.W/sp.H)-1)>0.004)return null;const S=plPxMalla(p,o);return S?simCmp(S,{a:sp.W/l.w,b:0,e:0,f:0}):null}
/** de la lámina ref a la lámina lam por la malla (semejanza en coordenadas de lámina) o null */
function plLamT(ref,lam){const A=plLamMalla(ref),B=plLamMalla(lam);return A&&B?{...simCmp(simInv(B),A),malla:1}:null}
/** carga la geometría de los planos que la necesitan para plPxMalla (listos antes de guardar `ok.fit`) */
function plPxMallaPrep(L){return Promise.all(L.filter(p=>p&&p.dxf).map(p=>{const sp=plSpecOf(p);return plGeoNow(sp)?null:plGeoGet(sp).catch(()=>null)}))}
/** textos cortos de una revisión DXF para los vínculos (planos-vinculos.js) */
async function plGeoTexts(sp){const G=await plGeoGet(sp);if(!G)return[];const out=[];for(const o of G.L)for(const t of o.t){const s=String(t[0]).trim();if(s&&s.length<=8)out.push({x:t[1],y:t[2],h:t[3],n:s.length})}return out}

/* ---------- Capas del DXF (visor › ⋯) ---------- */
async function plDxfLay(p){if(!p||!p.dxf||!plEdOf(p))return;const sp=plSpecOf(p,p.rev);let G;try{G=await plGeoGet(sp)}catch(e){toast('No se pudo leer la geometría del DXF.');return}
  const Ls=dxfLayers(dxfGeoF(G));let lay={...(p.dxf.lay||{})},k=p.dxf.k||1;
  const draw=()=>{const R=dxfRoles(G,lay,(p.dxf.mpp||1)*k/(p.dxf.k||1));const c=R.cnt;const o=(sel,f)=>`<option value="">— ninguna —</option>${Ls.filter(f||(()=>true)).map(x=>`<option value="${esc(x.n)}"${x.n===sel?' selected':''}>${esc(x.n)}</option>`).join('')}`;
    lqModal(`<div class="lqtop"><b>Capas del DXF · ${esc(p.cod)}</b><button class="kx" data-lqx aria-label="Cerrar">&times;</button></div>
      <p class="mu">Qué capa es cada cosa. ${p.dxf.layFrom?`Al cargarlo se tomaron las de <b>${esc(p.dxf.layFrom)}</b> (misma especialidad, ya revisada) y el resto por su nombre y contenido`:'Vienen sugeridas por su nombre y su contenido'}; todas son opcionales. Lo usan Casco (ejes, columnas, caras de vigas) y lo que venga después.</p>
      <p class="note">Para saber de qué capa es un trazo, abre «Alistar» y tócalo en el plano: se resalta toda su capa y ahí mismo le cambias la función.</p>
      <div class="dxff">${DXF_ROLES.map(([r,t])=>`<label class="kmfl">${t}<select class="ci" data-dxl="${r}">${o(lay[r],r==='tx'?(x=>x.t):null)}</select></label>`).join('')}
        <label class="kmfl">Unidades del dibujo<select class="ci" data-dxl="k">${[[1,'metros'],[0.01,'centímetros'],[0.001,'milímetros']].map(([v,t])=>`<option value="${v}"${v===k?' selected':''}>${t}</option>`).join('')}</select></label></div>
      <div class="kmfl">Caras de vigas (líneas de trazo)</div><div class="dxfl">${Ls.filter(x=>x.l+x.p).sort((a,b)=>(lay.vig||[]).includes(b.n)-(lay.vig||[]).includes(a.n)).map(x=>`<label class="chk"><input type="checkbox" data-dxv="${esc(x.n)}"${(lay.vig||[]).includes(x.n)?' checked':''}> ${esc(x.n)} <span class="mu">${x.l+x.p}</span></label>`).join('')}</div>
      <div class="callout"><b>Con estas capas:</b> ${c.ej} ejes${c.ej?` (${esc(R.ej.map(e=>e.n).join(', '))})`:''} · ${c.col} columnas · ${c.ln} líneas de caras · ${c.tx} rótulos.${c.chico?` <span class="mu">Se ignoran ${c.chico} figura(s) menores de ${DXF_MIN_COL.toFixed(2)} m de la capa de columnas.</span>`:''}</div>
      <p class="note">Las unidades se dedujeron ${p.dxf.how==='ejes'?'por la separación de los ejes':p.dxf.how==='unidades'?'por las unidades del archivo':'por el tamaño del dibujo'}; cambiarlas cambia la escala (calibración) de la lámina.</p>
      <div class="lqbtns"><button type="button" class="ib" data-lqx>Cancelar</button><button type="button" class="ib pri" data-dxa="ok">Guardar</button></div>`,
      async e=>{const b=e.target.closest('[data-dxa]');if(!b)return;const mpp=(p.dxf.mpp||0)*k/(p.dxf.k||1);const up={'dxf.lay':lay,'dxf.k':k,'dxf.mpp':mpp,'dxf.how':k===p.dxf.k?p.dxf.how:'a mano'};
        if(k!==p.dxf.k)up.cal={mpp,rev:p.rev||1,dxf:1,by:me.email,byN:me.name||me.email,ts:NOW()};
        /* cambiar capas o unidades de un plano ya alistado lo devuelve a «Por alistar» (planos-alistar.js) */
        if(await plDxfLaySet(p,up,'Capas del DXF guardadas.'))lqClose()},
      e=>{const t=e.target;if(t.dataset.dxl){if(t.dataset.dxl==='k')k=+t.value;else lay={...lay,[t.dataset.dxl]:t.value}}else if(t.dataset.dxv!=null){const v=new Set(lay.vig||[]);if(t.checked)v.add(t.dataset.dxv);else v.delete(t.dataset.dxv);lay={...lay,vig:[...v]}}else return;draw()})};
  draw()}

/* ---------- Plano con PDF y DXF (11-11-2026, decidido con el dueño) ----------
   Una sola ficha por plano: el PDF es lo que se ve (calidad de impresión, nitidez) y el DXF es su capa de datos (escala exacta sin
   calibrar, ejes, columnas, caras, ambientes, «pegarse» al medir y trazar, Alistar). Los dos van recortados al marco de la hoja, así que se
   corresponden con una sola escala: la geometría del DXF se guarda ya llevada a los píxeles del PDF (`dxfGeoScale`) y todo lo que la usa
   (Alistar, Medir, Casco, Sectorización) funciona igual. `plb.dxf.sobre = 'pdf'` marca la revisión con PDF + DXF.
   - Carga: un DXF cuyo código coincide con un PDF ya cargado (mismo código sin guiones, espacios ni ceros a la izquierda: E-01 = E01)
     se agrega a esa revisión (`plDxfAttach`); un PDF cuyo código coincide con un plano solo DXF pasa a ser su imagen (`plDxfJoin`).
   - Fichas duplicadas de antes (PDF «E-01» y DXF «E01»): «Unir con su PDF…» en ✎ Datos del plano (`plDxfJoin`; la ficha DXF se archiva). */
const plHasPdf=sp=>!!sp&&(!sp.dxf||!!sp.dxf.sobre);
const plCodK=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/([A-Z])0+(\d)/g,'$1$2');
/** el plano de la misma especialidad y el mismo código (comparado sin signos ni ceros), distinto de `id` */
function plTwinOf(disc,cod,id){const k=plCodK(cod);if(!k||typeof PLB==='undefined')return null;return[...PLB.values()].find(p=>!p.arch&&!p.eto&&p.id!==id&&p.disc===disc&&plCodK(p.cod)===k)||null}
/** la geometría del DXF llevada a otra lámina (factor f): coordenadas y alturas de texto por f; las medidas reales de las cotas no cambian */
function dxfGeoScale(G,f,ox,oy,W,H){ox=ox||0;oy=oy||0;const s=v=>Math.round(v*f*100)/100,X=v=>Math.round((v*f+ox)*100)/100,Y=v=>Math.round((v*f+oy)*100)/100,xy=(A,i0)=>A.map((v,i)=>i<i0?v:((i-i0)%2?Y(v):X(v)));
  return{...G,W:W||Math.round(G.W*f),H:H||Math.round(G.H*f),mpp:G.mpp/f,
  L:G.L.map(o=>({...o,l:xy(o.l,0),p:o.p.map(q=>xy(q,1)),c:o.c.map((v,i)=>i%3===0?X(v):i%3===1?Y(v):s(v)),t:o.t.map(t=>[t[0],X(t[1]),Y(t[2]),s(t[3]),t[4]]),d:(o.d||[]).map(d=>xy(d,3))}))}}
/** correcciones de Alistar y contorno llevados por el mismo factor */
function plFixScale(fix,f,ox,oy){if(!fix||!Array.isArray(fix.L))return fix;const o=[ox||0,oy||0];const s=(v,i)=>typeof v==='number'?Math.round((v*f+o[i%2])*100)/100:v;
  return{...fix,L:fix.L.map(x=>{const y={...x};if(Array.isArray(y.p))y.p=y.p.map(s);if(typeof y.x==='number')y.x=s(y.x,0);if(typeof y.y==='number')y.y=s(y.y,1);return y})}}
function plCtnScale(c,f,ox,oy){if(!c||!Array.isArray(c.P))return c;const o=[ox||0,oy||0];const s=(v,i)=>Math.round((v*f+o[i%2])*10)/10;return{...c,P:c.P.map(s),H:(c.H||[]).map(h=>({p:h.p.map(s)}))}}
/** puntos del dibujo del DXF (px de su hoja) para calzarlo: a lo largo de líneas, polilíneas, rellenos y círculos cada `st` px;
    hasta N repartidos al azar (siempre los mismos: semilla fija). Los textos no (la letra del PDF no es la del DXF). */
function plDxfPts(G,st,N){const o=[];const seg=(x1,y1,x2,y2)=>{const n=Math.max(1,Math.floor(Math.hypot(x2-x1,y2-y1)/st));for(let i=0;i<=n;i++){const t=i/n;o.push(x1+(x2-x1)*t,y1+(y2-y1)*t)}};
  for(const L of G.L){for(let i=0;i+3<L.l.length;i+=4)seg(L.l[i],L.l[i+1],L.l[i+2],L.l[i+3]);
    for(const q of L.p){for(let i=1;i+3<q.length;i+=2)seg(q[i],q[i+1],q[i+2],q[i+3]);if(q[0]&&q.length>4)seg(q[q.length-2],q[q.length-1],q[1],q[2])}
    for(let i=0;i+2<L.c.length;i+=3){const x=L.c[i],y=L.c[i+1],r=L.c[i+2],n=Math.min(64,Math.max(8,Math.ceil(2*Math.PI*r/st)));for(let k=0;k<n;k++){const a=2*Math.PI*k/n;o.push(x+r*Math.cos(a),y+r*Math.sin(a))}}}
  const m=o.length>>1;if(m<=N)return o;let z=12345;const R=[];for(let i=0;i<N;i++){z=(z*1103515245+12345)&0x7fffffff;const j=(z%m)*2;R.push(o[j],o[j+1])}return R}
/** distancia (px) de cada píxel a la tinta más cercana: transformada de chaflán 3-4 en dos pasadas */
function plDxfDT(ink,w,h){const D=new Float32Array(w*h),B=1e9;for(let i=0;i<D.length;i++)D[i]=ink[i]?0:B;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let d=D[i];if(!d)continue;if(x>0)d=Math.min(d,D[i-1]+3);if(y>0){d=Math.min(d,D[i-w]+3);if(x>0)d=Math.min(d,D[i-w-1]+4);if(x<w-1)d=Math.min(d,D[i-w+1]+4)}D[i]=d}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;let d=D[i];if(!d)continue;if(x<w-1)d=Math.min(d,D[i+1]+3);if(y<h-1){d=Math.min(d,D[i+w]+3);if(x<w-1)d=Math.min(d,D[i+w+1]+4);if(x>0)d=Math.min(d,D[i+w-1]+4)}D[i]=d}
  for(let i=0;i<D.length;i++)D[i]/=3;return D}
/** calce por contenido (11-11-2026, analizado con los planos reales del dueño: el marco solo no basta; la E-15 no tiene marco en el PDF y
    en la AG03 el marco quedaba 1 mm corrido). Se dibuja la tinta del PDF, y para cada candidato (la hoja entera, el marco que encuentra
    plFrame, el borde de lo dibujado) se ajustan escala y desplazamiento hasta que las líneas del DXF caigan sobre las del PDF (descenso
    por coordenadas sobre la distancia a la tinta más cercana). Gana el de menor distancia. Devuelve la transformación del DXF (px de su
    hoja) a px del dibujo del PDF y la calidad en mm de papel: {s, tx, ty, med, en1}. Función pura (se prueba con imágenes sintéticas). */
function plDxfFitInk(DT,w,h,a,pts,cands){const n=pts.length>>1;
  const at=(x,y)=>{x-=0.5;y-=0.5;   /* el píxel i cubre [i, i+1): su centro está en i + 0,5 */if(!(x>=0&&y>=0&&x<w-1&&y<h-1))return 1e9;const i=x|0,j=y|0,fx=x-i,fy=y-j,k=j*w+i;return(DT[k]*(1-fx)+DT[k+1]*fx)*(1-fy)+(DT[k+w]*(1-fx)+DT[k+w+1]*fx)*fy};
  const cost=(t,cap)=>{let c=0;for(let i=0;i<pts.length;i+=2)c+=Math.min(cap,at(pts[i]*t[0]+t[1],pts[i+1]*t[0]+t[2]));return c/n};
  const refine=(t,cap,d0,stop)=>{t=t.slice();let best=cost(t,cap),d=d0,ds=d0/Math.max(w,h);
    for(let it=0;it<400&&d>=stop;it++){let imp=false;for(const[k,st]of[[0,ds*t[0]],[1,d],[2,d]])for(const sg of[1,-1]){const u=t.slice();u[k]+=sg*st;const c=cost(u,cap);if(c<best-1e-9){best=c;t=u;imp=true;break}}
      if(!imp){d/=2;ds/=2}}return{t,c:best}};
  let win=null;for(const t0 of cands){let r=refine(t0,8*a,2*a,0.25*a);r=refine(r.t,2*a,0.5*a,0.02*a);if(!win||r.c<win.c)win=r}
  if(!win)return null;const t=win.t;const ds=[];for(let i=0;i<pts.length;i+=2)ds.push(at(pts[i]*t[0]+t[1],pts[i+1]*t[0]+t[2])/a);ds.sort((x,y)=>x-y);
  return{s:t[0],tx:t[1],ty:t[2],med:ds[ds.length>>1],en1:ds.filter(v=>v<=1).length/ds.length}}
/** cómo se lleva el DXF (px de su hoja, recortada al marco) a los píxeles del PDF (mosaicos): {f, ox, oy, esc}. Se dibuja el PDF original
    y se calza por contenido (plDxfFitInk). Si no calza (otra lámina u otra versión), error con lo medido. */
async function plDxfMap(P,W,H,dxfCrop,G0,ident){if(!dxfCrop)throw new Error('El DXF no encontró el marco de la hoja: no se puede calzar con el PDF.');
  await plPdfJs();let pdf=null;try{const b=await plGet(P.base+'/orig.pdf');pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await b.arrayBuffer())}).promise;const pg=await pdf.getPage(1);
    const v1=pg.getViewport({scale:1}),mmW=v1.width*25.4/72,mmH=v1.height*25.4/72;
    /* tinta del PDF a ≤ 3 px/mm y ≤ 12 Mpx (celular) */
    const a=Math.min(3,Math.sqrt(12e6/(mmW*mmH))),k=a*25.4/72,vp=pg.getViewport({scale:k}),w=Math.floor(vp.width),h=Math.floor(vp.height);
    const c=plCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,w,h);await pg.render({canvasContext:g,viewport:vp}).promise;
    const d=g.getImageData(0,0,w,h).data;c.width=c.height=0;const ink=new Uint8Array(w*h);for(let i=0,j=0;i<ink.length;i++,j+=4)ink[i]=Math.min(d[j],d[j+1],d[j+2])<200?1:0;
    const DT=plDxfDT(ink,w,h);
    /* candidatos (en puntos del PDF): la hoja, el marco, el borde de lo dibujado y, si la lámina se recortó al cargarla, ese recorte */
    const B=[{x0:0,y0:0,x1:v1.width,y1:v1.height}];if(P.crop)B.push(P.crop);try{const f=await plFrame(pg);if(f)B.push(f)}catch(e){}try{const f=await plInkBox(pg);if(f)B.push(f)}catch(e){}
    const cands=B.map(r=>{const bw=(r.x1-r.x0)*k,bh=(r.y1-r.y0)*k,s=Math.min(bw/W,bh/H);return[s,r.x0*k+(bw-W*s)/2,r.y0*k+(bh-H*s)/2]});
    const c0=P.crop||{x0:0,y0:0,x1:v1.width,y1:v1.height},m=P.W/(c0.x1-c0.x0)/k;
    if(ident)cands.unshift([1/m,c0.x0*k,c0.y0*k]);   /* recalcular: la geometría ya está en px de los mosaicos; se parte de donde quedó */
    const G=G0||{L:[]};const pts=plDxfPts(G,W/1500,6000);if(pts.length<200)throw new Error('El DXF tiene muy poco dibujo para calzarlo con el PDF.');
    const q=plDxfFitInk(DT,w,h,a,pts,cands);
    if(!q||q.med>0.5||q.en1<0.6)throw new Error(`El DXF no calza con el PDF ${P.cod||''}: sus líneas quedan a ${q?q.med.toFixed(1):'?'} mm de las del PDF (${q?Math.round(q.en1*100):0} % a menos de 1 mm). ¿Es la misma lámina y la misma revisión?`);
    /* px del dibujo del PDF → px de los mosaicos (con recorte: el origen es la esquina del recorte) */
    const esc=dxfEscOf(W*q.s/a,G0);
    return{f:q.s*m,ox:q.tx*m-c0.x0*k*m,oy:q.ty*m-c0.y0*k*m,med:Math.round(q.med*100)/100,en1:Math.round(q.en1*100)/100,...(esc?{esc}:{})}}finally{if(pdf)try{pdf.destroy()}catch(e){}}}
/** ✎ Datos del plano › «Recalcular el calce» (plano con PDF y DXF unido antes del calce por contenido, 11-11-2026): se vuelve a calzar la
    geometría guardada sobre el PDF y se corrigen con la misma transformación las correcciones de Alistar, el contorno y la escala. */
async function plDxfRecalce(P){const sp=plSpecOf(P);if(!sp.dxf||!sp.dxf.sobre)throw new Error('Este plano no tiene PDF y DXF unidos.');
  const G0=await plGeoGet(sp);if(!G0)throw new Error('No se pudo leer la geometría del DXF.');const M=await plDxfMap(P,P.W,P.H,true,G0,true);const{f,ox,oy}=M;
  const G=dxfGeoScale(G0,f,ox,oy,P.W,P.H);const gz=await dxfGz(JSON.stringify(G),'application/json');const gv=NOW().toString(36);await plPut(`${P.base}/${plGeoName({gz:gz.z,gv})}`,gz.b,gz.type);
  const rv=P.rev||1,mpp=P.dxf.mpp/f;const u={dxf:{...P.dxf,...plMapMeta(M),mpp,gz:gz.z,gv},cal:{...(P.cal||{}),mpp,rev:rv,dxf:1,by:me.email,byN:me.name||me.email,ts:NOW()}};
  if(P.fix&&P.fix.rev===rv)u.fix={...plFixScale(P.fix,f,ox,oy),rev:rv};if(P.ctn&&P.ctn.rev===rv)u.ctn={...plCtnScale(P.ctn,f,ox,oy),rev:rv};for(const k of['amb','amd'])if(P[k]&&P[k].rev===rv)u[k]=plAmbScale(P[k],f,ox,oy);if(P.ok&&P.ok.rev===rv){const ok={...P.ok};if(ok.mpp)ok.mpp=ok.mpp/f;u.ok=plOkShift(P,ok,ox,oy,mpp)}
  await plCol(P).doc(P.id).update(u);return M}
async function plDxfRecalceRun(P){toast('Calzando el DXF con el PDF…');try{const M=await plDxfRecalce(P);requestRender();
    toast(`${P.cod}: calce corregido (${Math.abs(M.f-1)<1e-4&&Math.hypot(M.ox,M.oy)<1?'ya estaba bien':`se movió ${(Math.hypot(M.ox,M.oy)*P.dxf.mpp/(M.f||1)*1000/((M.esc||100))).toFixed(1)} mm en el papel`}; líneas a ${M.med} mm de las del PDF)`)}catch(e){toast('No se pudo recalcular: '+e.message)}}
/** lo que queda guardado del calce: la calidad (mm de papel) y la escala exacta */
const plMapMeta=M=>({map:{med:M.med,en1:M.en1},...(M.esc?{esc:M.esc}:{})});
/** escala exacta (1/esc) de un DXF ya calzado: ancho de su hoja en metros reales / ancho en el papel del PDF (mm); si cae a ±2 % de una normal */
function dxfEscOf(mmPapel,G){if(!G||!G.mpp||!G.W||!(mmPapel>0))return 0;const e=G.W*G.mpp*1000/mmPapel;const x=DXF_ESC.find(v=>Math.abs(v-e)/v<0.02);return x||0}
/** carga: el DXF se agrega como datos de la revisión vigente de un plano en PDF (no hace revisión nueva; la imagen sigue siendo el PDF) */
async function plDxfAttach(it,P,say){const dx=await plDxfPrep(it,say);say('Calzando el DXF con el PDF…');const G0=JSON.parse(await dxfUnGz(dx.geo.b));const M=await plDxfMap(P,dx.W,dx.H,dx.crop,G0);const{f,ox,oy}=M;
  const G=dxfGeoScale(G0,f,ox,oy,P.W,P.H);const gz=await dxfGz(JSON.stringify(G),'application/json');
  /* otro DXF para la misma revisión: archivo de geometría con otro nombre (gv), así ningún equipo sigue usando el anterior de su caché */
  const gv=P.dxf?NOW().toString(36):0;
  say('Subiendo el DXF y su geometría…');if(dx.orig.z)await plPut(`${P.base}/orig.dxf.gz`,dx.orig.b,dx.orig.type);await plPut(`${P.base}/${plGeoName({gz:gz.z,gv})}`,gz.b,gz.type);
  const D=firebase.firestore.FieldValue.delete();const mpp=dx.meta.mpp/f;
  /* otro DXF en la misma revisión: lo de Alistar del anterior se copia al historial (antes se perdía) y pasa al nuevo con las mismas
     coordenadas (el PDF es el mismo); una revisión nueva del PDF toma lo de la última revisión con correcciones, por los ejes (planos-rev.js) */
  /* `dxfH` enlaza la copia: si el traspaso falla, Alistar ofrece reintentarlo (planos-rev.js palCarryHtml) */
  const same=plHistOf(P);const B=db.batch();const hid=same?plHistPut(B,P,'dxf'):'';
  B.update(plCol(P).doc(P.id),plMallaKeep(P,{dxf:{...dx.meta,...plMapMeta(M),mpp,gz:gz.z,...(gv?{gv}:{}),sobre:'pdf',dfname:plItName(it),dfsize:it.file.size,dts:NOW(),dby:me.email},cal:{mpp,rev:P.rev||1,dxf:1,by:me.email,byN:me.name||me.email,ts:NOW()},ok:D,fix:D,alc:D,ctn:D,amb:D,amd:D,dg:D,dxfH:hid?{h:hid,rev:P.rev||1}:D}));await B.commit();
  try{const r=await palCarry(P.id,same?{same}:null);const t=palCarryMsg(P.cod,r);if(t){it.carry=t;toast(t)}}catch(e){console.warn('pasar correcciones',e)}
  return{id:P.id,rev:P.rev||1,att:true,mm:P.mm,crop:true,dxf:{...dx.meta,mpp}}}
/** une un plano solo DXF (o la revisión DXF anterior) con un plano en PDF: la geometría, las capas, las correcciones de Alistar, el contorno y
    el «Listo» pasan a la revisión vigente del PDF; la ficha DXF (si es otra) se archiva. Lo ya vinculado a la ficha DXF sigue funcionando. */
async function plDxfJoin(Dp,dsp,P,arch,M){if(!dsp||!dsp.dxf)throw new Error('Ese plano no tiene DXF.');if(P.dxf)throw new Error(`${P.cod} ya tiene su DXF.`);
  const G0=await plGeoGet(dsp);if(!G0)throw new Error('No se pudo leer la geometría del DXF.');M=M||await plDxfMap(P,dsp.W,dsp.H,dsp.dxf.crop!==false,G0);const{f,ox,oy}=M;
  const G=dxfGeoScale(G0,f,ox,oy,P.W,P.H);const gz=await dxfGz(JSON.stringify(G),'application/json');await plPut(`${P.base}/${plGeoName({gz:gz.z})}`,gz.b,gz.type);
  if(dsp.dxf.oz){try{await plPut(`${P.base}/orig.dxf.gz`,await plGet(dsp.base+'/orig.dxf.gz'),'application/gzip')}catch(e){console.warn('DXF original',e)}}
  const rv=dsp.rev,rp=P.rev||1,mpp=dsp.dxf.mpp/f;const u={dxf:{...dsp.dxf,...plMapMeta(M),mpp,gz:gz.z,gv:0,sobre:'pdf',dfname:dsp.fname||'',dts:NOW(),dby:me.email,de:Dp.id},cal:{mpp,rev:rp,dxf:1,by:me.email,byN:me.name||me.email,ts:NOW()}};
  const sr=dsp.cur?null:((Dp.revs||[]).find(r=>r.rev===rv)||{});const src=dsp.cur?Dp:{...sr,...((await plRevData(sr))||{})};
  if(src.fix&&src.fix.rev===rv)u.fix={...plFixScale(src.fix,f,ox,oy),rev:rp};if(src.ctn&&src.ctn.rev===rv)u.ctn={...plCtnScale(src.ctn,f,ox,oy),rev:rp};
  if(src.alc&&src.alc.rev===rv)u.alc={...src.alc,rev:rp};for(const k of['amb','amd'])if(src[k]&&src[k].rev===rv)u[k]={...plAmbScale(src[k],f,ox,oy),rev:rp};if(src.ok&&src.ok.rev===rv)u.ok={...src.ok,rev:rp,...(src.ok.mpp?{mpp:src.ok.mpp/f}:{})};
  /* la malla de ejes del proyecto (si salió de este DXF) pasa con él a la revisión del PDF. Los ejes (m) no se tocan: las reglas solo dejan
     al administrador cambiarlos, y el corrimiento del calce (milímetros) lo absorbe la comparación por semejanza (palFit). La copia de la
     ficha DXF archivada se queda (borrarla también es solo del administrador); gana esta por ser la última (mt). */
  const ml=typeof plMallaOf==='function'&&plMallaOf(Dp);const mlOwn=ml&&ml.rev===rv;
  const dx=(ox||0)*mpp,dy=(oy||0)*mpp;
  if(mlOwn){const{legacy,...m}=ml;const mt=NOW();u.malla={...m,rev:rp,base:P.base||'',mt};
    /* los ejes de la malla quedan en el marco del DXF: la alineación del plano de la malla es esa traslación (plPxMalla la mira antes que el atajo) */
    if(u.ok){u.ok.malla=true;u.ok.fit={a:1,b:0,e:-dx,f:-dy,de:P.id,dr:rp,dt:mt}}}
  else if(u.ok&&simOk(u.ok.fit)){const ft=u.ok.fit;u.ok.fit={...ft,e:ft.e-(ft.a*dx-ft.b*dy),f:ft.f-(ft.b*dx+ft.a*dy)}}
  await plCol(P).doc(P.id).update(u);
  if(arch&&Dp.id!==P.id)await plCol(Dp).doc(Dp.id).update({arch:{t:NOW(),by:me.email,n:me.name||me.email,unido:P.id},...(mlOwn&&Dp.ok&&Dp.ok.malla?{'ok.malla':false}:{})});
  return u}
/** ✎ Datos del plano › «Unir con su PDF…» (plano solo DXF) */
async function plDxfJoinAsk(Dp){const dsp=plSpecOf(Dp);const tw=plTwinOf(Dp.disc,Dp.cod,Dp.id);
  const C=[...PLB.values()].filter(p=>!p.arch&&!p.eto&&p.id!==Dp.id&&p.disc===Dp.disc&&!p.dxf).sort((a,b)=>(b===tw)-(a===tw)||String(a.cod).localeCompare(String(b.cod)));
  {const own=plJoinPend().find(x=>x.D.id===Dp.id&&x.r);if(own&&!tw){plJoinRun(Dp.id);return}}
  if(!C.length){toast(`No hay planos en PDF de ${PL_DN[Dp.disc]||Dp.disc} para unir.`);return}
  lqModal(`<div class="lqtop"><b>Unir ${esc(Dp.cod)} (DXF) con su PDF</b><button class="kx" data-lqx aria-label="Cerrar">&times;</button></div>
    <p class="note">El PDF queda como lo que se ve y el DXF como su capa de datos (escala exacta sin calibrar, ejes, ambientes, Alistar). Esta ficha DXF se archiva (se recupera desde «Archivados»); lo ya vinculado a ella sigue funcionando.</p>
    <label class="lqlab">Plano en PDF<select class="tin" id="pljs">${C.map(p=>`<option value="${esc(p.id)}">${esc(p.cod)} · ${esc(p.tit||'')} · Rev. ${p.rev||1}${p===tw?' (mismo código)':''}</option>`).join('')}</select></label>
    <p class="lqmsg bad" id="pljm"></p><div class="lqbtns"><button class="ib" data-lqx>Cancelar</button><button class="ib pri" id="pljok">Unir</button></div>`,
    async e=>{if(e.target.id!=='pljok')return;const P=PLB.get($('#pljs').value);if(!P)return;e.target.disabled=true;$('#pljm').textContent='Uniendo…';
      try{await plDxfJoin(Dp,dsp,P,true);lqClose();plClose();toast(`${Dp.cod} quedó como los datos del PDF ${P.cod}${plRevOk(Dp,dsp.rev)?'':' (por alistar)'}`)}catch(err){e.target.disabled=false;$('#pljm').textContent='No se pudo unir: '+err.message}})}
/** planos con el PDF y el DXF por separado (para el aviso de la biblioteca): ficha solo DXF con su gemela en PDF, o con el PDF en una
    revisión anterior de la misma ficha (p. ej. AG03: se cargó el PDF y después el DXF con el mismo código) */
function plJoinPend(){if(typeof PLB==='undefined')return[];const out=[];
  for(const D of PLB.values()){if(D.arch||D.eto||!D.dxf||D.dxf.sobre)continue;const tw=plTwinOf(D.disc,D.cod,D.id);
    if(tw&&!tw.dxf){out.push({D,P:tw});continue}const r=(D.revs||[]).slice().reverse().find(x=>!x.dxf&&x.base);if(r)out.push({D,r:r.rev})}
  return out.sort((a,b)=>String(a.D.cod).localeCompare(String(b.D.cod)))}
/** misma ficha: revisión nueva con la imagen del PDF de la revisión `rv` y los datos del DXF vigente (nada se borra: todo queda en el historial) */
async function plJoinOwn(D,rv){const r=(D.revs||[]).find(x=>x.rev===rv&&!x.dxf);if(!r)throw new Error(`La Rev. ${rv} no es un PDF.`);const dsp=plSpecOf(D);const rc=D.rev||1;
  const G0=await plGeoGet(dsp);if(!G0)throw new Error('No se pudo leer la geometría del DXF.');
  const M=await plDxfMap({...r,cod:D.cod},dsp.W,dsp.H,dsp.dxf.crop!==false,G0);   /* comprueba antes de escribir nada */
  const cur={rev:rc,base:D.base,W:D.W,H:D.H,Z:D.Z,mm:D.mm||null,crop:D.crop||null,fname:D.fname||'',ts:D.ts||0,byN:D.byN||'',dxf:D.dxf,...(D.ok&&D.ok.rev===rc?{ok:D.ok}:{})};
  const B=db.batch();const hid=plHistPut(B,D,'join');if(hid){cur.h=hid;if(cur.ok)cur.ok=plHistOk(cur.ok,hid)}
  const X=firebase.firestore.FieldValue.delete();const nw={rev:rc+1,base:r.base,W:r.W,H:r.H,Z:r.Z,T:PL_T,mm:r.mm||null,crop:r.crop||null,fname:r.fname||'',ts:NOW(),by:me.email,byN:me.name||me.email,revs:[...(D.revs||[]),cur]};
  B.update(plCol(D).doc(D.id),plMallaKeep(D,{...nw,dxf:X,cal:X,ok:X,fix:X,alc:X,ctn:X,amb:X,amd:X,dg:X,tx:X}));await B.commit();
  await plDxfJoin(D,dsp,{...D,...nw,dxf:null,id:D.id},false,M);return rc+1}
/** aviso de la biblioteca: un botón por plano con el PDF y el DXF por separado */
function plJoinCallout(){const J=plJoinPend().filter(x=>plEdOf(x.D));if(!J.length)return'';
  return`<div class="callout pljc"><b>${J.length} plano(s) tienen el PDF y el DXF por separado.</b> Únelos para ver el PDF y usar el DXF como sus datos (escala exacta, Alistar, ambientes). <span class="pljcb">${J.map(x=>`<button type="button" class="ib" data-pljoin="${esc(x.D.id)}">Unir ${esc(x.D.cod)}${x.P?` con ${esc(x.P.cod)}`:` (PDF de la Rev. ${x.r})`}</button>`).join('')}</span></div>`}
async function plJoinRun(id){const x=plJoinPend().find(o=>o.D.id===id);if(!x)return;const D=x.D;
  if(!await uiAsk({title:`¿Unir ${D.cod}${x.P?` con ${x.P.cod}`:` con su PDF (Rev. ${x.r})`}?`,text:x.P?`Queda una sola ficha (${x.P.cod}): se ve el PDF y el DXF pasa a ser sus datos. La ficha ${D.cod} se archiva (se recupera desde «Archivados»).`:`Se crea la Rev. ${(D.rev||1)+1} con la imagen del PDF de la Rev. ${x.r} y los datos del DXF vigente. Las revisiones anteriores quedan en el historial.`,ok:'Unir',tone:'info'}))return;
  toast('Uniendo…');try{if(x.P)await plDxfJoin(D,plSpecOf(D),x.P,true);else await plJoinOwn(D,x.r);toast(`${D.cod}: listo, una sola ficha con el PDF y sus datos DXF`)}catch(e){toast('No se pudo unir: '+e.message)}}
/** borde de todo lo dibujado en la hoja del PDF (en puntos, coordenadas de la vista a escala 1): filas y columnas con algo de tinta */
async function plInkBox(pg){const v1=pg.getViewport({scale:1}),a=2400/Math.max(v1.width,v1.height),vp=pg.getViewport({scale:a});
  const w=Math.floor(vp.width),h=Math.floor(vp.height),c=plCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,w,h);
  await pg.render({canvasContext:g,viewport:vp}).promise;const d=g.getImageData(0,0,w,h).data;c.width=c.height=0;
  const R=new Uint32Array(h),C=new Uint32Array(w);for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4)if(d[j]*0.3+d[j+1]*0.59+d[j+2]*0.11<200){R[y]++;C[x]++}
  const mn=Math.max(2,Math.round(Math.min(w,h)*0.002));let y0=0,y1=h-1,x0=0,x1=w-1;while(y0<h&&R[y0]<mn)y0++;while(y1>y0&&R[y1]<mn)y1--;while(x0<w&&C[x0]<mn)x0++;while(x1>x0&&C[x1]<mn)x1--;
  if(x1-x0<w*0.3||y1-y0<h*0.3)return null;return{x0:x0/a,y0:y0/a,x1:(x1+1)/a,y1:(y1+1)/a}}
