"use strict";
/* LPS 911 · Plan diario › Reunión › «Mapa mental»: de cada ambiente del plano sale una línea curva hacia el costado y se abre en
   sus actividades (nombre y partida), para leer el plan sin buscar números en la leyenda (docs/ia/plan-diario.md «Mapa mental»).
   Aquí va el acomodo (funciones puras, en píxeles de pantalla) y el dibujo; plano.js arma los datos y decide cuándo se ve.
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales. */

/** medidas según el ancho del plano: C = ancho de la columna de textos, F = tramo donde se abren las ramas, s = escala de la letra */
function pdmDim(W){const s=Math.max(.84,Math.min(1.1,W/1800));return{s,C:Math.round(Math.max(215,Math.min(350,W*.175))),F:Math.round(38*s),pad:12}}
let PDM_CX=null;
/** renglones que ocupa un texto en `max` píxeles (parte por palabras, tope 4) */
function pdmLines(t,px,max){if(!PDM_CX){PDM_CX=document.createElement('canvas').getContext('2d');PDM_CX.ff=getComputedStyle(document.body).fontFamily||'sans-serif'}
  PDM_CX.font=`600 ${px}px ${PDM_CX.ff}`;const w=s=>PDM_CX.measureText(s).width,M_=max*.97;let n=1,l='';for(const p of String(t).split(/\s+/)){const q=l?l+' '+p:p;if(w(q)<=M_||!l){l=q;n+=l===p?Math.floor(w(p)/M_):0}else{n++;l=p}}return Math.min(4,n)}
/** tramos de una horizontal que caen dentro del polígono: [[x0,x1],…] */
function pdmSpans(P,y){const X=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];if((a.y<=y)!==(b.y<=y))X.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y))}
  X.sort((p,q)=>p-q);const o=[];for(let i=0;i+1<X.length;i+=2)o.push([X[i],X[i+1]]);return o}
/** punto del ambiente de donde sale la línea hacia su costado: el que menos pisa otros ambientes y no coincide con otra línea */
function pdmAnchor(b,L,B,W,used){const P=b.polys[0];const ys=P.map(p=>p.y),y0=Math.min(...ys),h=Math.max(...ys)-y0;let best=null;
  for(const f of[.5,.3,.7,.12,.88]){const y=y0+h*f;const S_=pdmSpans(P,y);if(!S_.length)continue;const sp=L?S_[0]:S_[S_.length-1];const w=sp[1]-sp[0];const m=Math.min(w/2,Math.max(16,w*.2));const x=L?sp[0]+m:sp[1]-m;
    let cost=Math.abs(f-.5)*60;for(const o of B){if(o===b)continue;for(const Q of o.polys)for(const s of pdmSpans(Q,y)){const a=Math.max(s[0],L?0:x),z=Math.min(s[1],L?x:W);if(z>a)cost+=(z-a)*.4}}
    for(const u of used)if(Math.abs(u-y)<20)cost+=80;
    if(!best||cost<best.cost)best={x,y,cost}}
  if(!best){const n=P.length;best={x:P.reduce((a,p)=>a+p.x,0)/n,y:P.reduce((a,p)=>a+p.y,0)/n}}
  return{x:best.x,y:best.y}}
const pdmBez=(ax,ay,f,fy)=>{const d=(f-ax)*.55;return[[ax,ay],[ax+d,ay],[f-d,fy],[f,fy]]};
/** ¿se cruzan dos líneas del mismo costado? (compara su altura a lo largo del tramo común) */
function pdmCross(p,q){const at=(c,x)=>{let a=0,b=1;const g=(t,k)=>{const u=1-t;return u*u*u*c[0][k]+3*u*u*t*c[1][k]+3*u*t*t*c[2][k]+t*t*t*c[3][k]};const up=c[3][0]>c[0][0];for(let i=0;i<14;i++){const m=(a+b)/2;if((g(m,0)<x)===up)a=m;else b=m}return g((a+b)/2,1)};
  const lo=Math.max(Math.min(p[0][0],p[3][0]),Math.min(q[0][0],q[3][0])),hi=Math.min(Math.max(p[0][0],p[3][0]),Math.max(q[0][0],q[3][0]));if(hi<=lo)return false;
  let s=0;for(let i=0;i<=8;i++){const x=lo+(hi-lo)*i/8,d=at(p,x)-at(q,x);if(Math.abs(d)<1)continue;const g=Math.sign(d);if(s&&g!==s)return true;s=g}return false}
/** Acomodo. B: [{id, polys:[[{x,y}…]…], name, rows:[{t}]}]; o: {W,H,pin}. Agrega a cada ambiente side, y, h, fy, a (ancla), fold.
    Niveles si no cabe: 0 nombre completo (hasta 4 renglones) + partida · 1 hasta 2 renglones · 2 uno + partida · 3 solo uno · y luego se
    pliegan los ambientes con más actividades. `more` = ambientes que ni así caben (se avisa cuántos). */
function pdmLayout(B,o){const D=pdmDim(o.W),{s,C,F,pad}=D,H=o.H-2*pad,hd=Math.round(23*s),fs=Math.round(16.5*s*10)/10;const tw=C-14-Math.round(26*s)-9;
  for(const b of B)for(const r of b.rows)r.ln=pdmLines(r.t,fs,tw);
  const rh=(r,lv)=>Math.round((lv===3?27:(lv===2?1:lv===1?Math.min(2,r.ln):r.ln)*20+21)*s);
  const hs=(b,lv)=>b.fold?hd+4:hd+b.rows.reduce((a,r)=>a+rh(r,lv),0);
  const bx=b=>{const X=b.polys[0].map(p=>p.x);return(Math.min(...X)+Math.max(...X))/2};
  const gap=lv=>Math.round((lv===3?9:18)*s);const sum=(L,lv)=>L.reduce((a,b)=>a+hs(b,lv),0)+Math.max(0,L.length-1)*gap(lv);
  /* al costado más cercano; si uno se llena, pasan al otro los ambientes más próximos al centro */
  const split=lv=>{const S_=[...B].sort((a,b)=>bx(a)-bx(b));let k=S_.findIndex(b=>bx(b)>=o.W/2);if(k<0)k=S_.length;
    for(;;){const l=sum(S_.slice(0,k),lv),r=sum(S_.slice(k),lv);if(Math.max(l,r)<=H)break;const n=l>r?k-1:k+1;if(n<0||n>S_.length)break;if(Math.max(sum(S_.slice(0,n),lv),sum(S_.slice(n),lv))>=Math.max(l,r))break;k=n}
    return[S_.slice(0,k),S_.slice(k)]};
  B.forEach(b=>{b.fold=false;b.out=false});let lv=0,LR;for(;;lv++){LR=split(lv);if(lv===3||(sum(LR[0],lv)<=H&&sum(LR[1],lv)<=H))break}
  let more=0;const res=[];
  LR.forEach((L,si)=>{const left=!si;
    while(sum(L,lv)>H){const c=L.filter(b=>!b.fold&&b.id!==o.pin).sort((a,b)=>b.rows.length-a.rows.length)[0];if(!c)break;c.fold=true}
    const used=[];for(const b of L){b.side=left?'L':'R';b.a=pdmAnchor(b,left,B,o.W,used);used.push(b.a.y)}
    L.sort((p,q)=>p.a.y-q.a.y);
    while(L.length>1&&sum(L,lv)>H){const i=L.findLastIndex(b=>b.id!==o.pin);L.splice(i,1)[0].out=true;more++}
    const f=left?C+F:o.W-C-F,g=gap(lv);
    const place=()=>{const K=[];for(const b of L){b.h=hs(b,lv);const c={o:[b.a.y-b.h/2],h:b.h};c.y=c.o[0];K.push(c);
        while(K.length>1&&K[K.length-2].y+K[K.length-2].h+g>K[K.length-1].y){const q=K.pop(),p=K.pop();const O=[...p.o,...q.o.map(v=>v-p.h-g)];K.push({o:O,h:p.h+g+q.h,y:O.reduce((a,v)=>a+v,0)/O.length})}}
      let i=0;const Y=[];for(const c of K){let y=c.y;for(const _ of c.o){Y[i]=y;y+=L[i].h+g;i++}}
      let lo=pad;for(i=0;i<L.length;i++){Y[i]=Math.max(Y[i],lo);lo=Y[i]+L[i].h+g}let hi=o.H-pad;for(i=L.length-1;i>=0;i--){Y[i]=Math.min(Y[i],hi-L[i].h);hi=Y[i]-g}
      L.forEach((b,j)=>{b.y=Math.round(Y[j]);b.fy=b.fold?b.y+hd/2:b.y+hd+(b.h-hd)/2})};
    place();const cv=b=>pdmBez(b.a.x,b.a.y,f,b.fy);
    /* si dos vecinas se cruzan y cambiarlas de orden lo evita, se cambian */
    for(let n=0;n<3;n++){let ch=false;for(let i=0;i+1<L.length;i++){const p=L[i],q=L[i+1];if(!pdmCross(cv(p),cv(q)))continue;L[i]=q;L[i+1]=p;place();if(pdmCross(cv(p),cv(q))){L[i]=p;L[i+1]=q;place()}else ch=true}if(!ch)break}
    for(const b of L){let y=b.y+hd;b.rows.forEach(r=>{r.h=rh(r,lv);r.cy=y+r.h/2;y+=r.h});res.push(b)}});
  return{...D,lv,fs,hd,more,B:res,W:o.W,H:o.H}}
/** textos de los costados */
function pdmHtml(L,o){const one=b=>`<div class="pdmb ${b.side}${b.fold?' fold':''}" data-b="${esc(b.id)}" style="top:${b.y}px;height:${b.h}px"><div class="pdma" data-mb="${esc(b.id)}" style="height:${L.hd}px" title="${esc(b.name)}"><span>${esc(b.name)}</span>${b.cx?`<i class="pdmx" data-mcx="${esc(b.zs.join(','))}" role="button" title="Dos partidas en el mismo lugar: tocar para revisar">⚠</i>`:''}${b.fold?`<em>${b.rows.length} actividad${b.rows.length>1?'es':''} ▸</em>`:''}</div>${b.fold?'':b.rows.map(r=>`<div class="pdmr${r.np?' np':''}" data-z="${esc(r.id)}" title="${esc(r.tip)}" style="height:${r.h}px;--c:${r.c};--f:${r.f}"><i>${esc(r.n)}</i><div><b${L.lv<2?` class="w2${L.lv&&r.ln>2?' cut':''}" style="-webkit-line-clamp:${L.lv?2:4}"`:''}>${esc(r.t)}</b>${L.lv<3?`<small>${esc(r.sc)}${r.cq?` · cuadrilla ${esc(r.cq)}`:''}${r.st.map(t=>` · <em>${esc(t)}</em>`).join('')}</small>`:r.st.length?`<small class="s1" aria-label="${esc(r.st.join(' · '))}"><em>⛔</em></small>`:''}</div></div>`).join('')}</div>`;
  const col=k=>`<div class="pdmc ${k}" style="width:${L.C}px">${L.B.filter(b=>b.side===k).map(one).join('')}</div>`;
  const m=[L.more?`＋ ${L.more} ambiente${L.more>1?'s':''} más que no caben: elige una partida arriba para verlos`:'',o&&o.sin?`${o.sin} actividad${o.sin>1?'es':''} del día sin ubicar en este plano`:''].filter(Boolean);
  return col('L')+col('R')+(m.length?`<div class="pdmm">${m.join(' · ')}</div>`:'')}
/** líneas: del ambiente (coordenadas del plano → pantalla con `ts`) al punto donde se abren las ramas, y las ramas */
function pdmSvg(L,ts){let h='';const x0=L.C,x1=L.W-L.C;
  for(const b of L.B){const l=b.side==='L',f=l?L.C+L.F:L.W-L.C-L.F,e=l?L.C-2:L.W-L.C+2;let t='',vis=false;
    for(const w of b.aw){const p=ts(w);if(p.x<x0+4||p.x>x1-4||p.y<0||p.y>L.H)continue;vis=true;const c=pdmBez(p.x,p.y,f,b.fy).map(q=>q.map(v=>Math.round(v*10)/10));const d=`M${c[0]}C${c[1]} ${c[2]} ${c[3]}`;
      t+=`<path d="${d}" stroke="#fff" stroke-width="6.5"/><path d="${d}" stroke="${b.c}" stroke-width="2.6"/><path class="hit" data-mb="${esc(b.id)}" d="${d}" stroke="transparent" stroke-width="16"/><circle cx="${p.x}" cy="${p.y}" r="6.5" fill="${b.c}" stroke="#fff" stroke-width="2.5"/>`}
    const m=(e-f)/2;const R=b.fold?[{cy:b.fy,c:b.c}]:b.rows;
    h+=`<g data-b="${esc(b.id)}"${vis?'':' class="off"'}>${t}${R.map(r=>`<path d="M${f} ${b.fy}C${f+m} ${b.fy} ${e-m} ${r.cy} ${e} ${r.cy}" stroke="${r.c}" stroke-width="3.2" stroke-linecap="round"/>`).join('')}</g>`}
  return h}
