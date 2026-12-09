"use strict";
/* Casco › Sectorización › Sectorizar: exportar la sectorización del nivel (06-12-2026, pedido del dueño; `docs/ia/casco.md` «Exportar la sectorización»).
   - `csxData()`: todos los frentes con contorno en el nivel que se ve, cada uno con su alternativa (la que está en pantalla; de los demás, la
     vigente o la última), sus sectores, su metrado del plano digitalizado y el veredicto de sus juntas.
   - `csxPdf()`: A3 apaisado. Página 1: la lámina recortada al conjunto de frentes con los sectores pintados, las juntas y los rótulos;
     página 2: tablas de sectores y de juntas (E.060 6.4.4 y 6.4.5).
   - `csxDxf()`: DXF R12 en metros (Y hacia arriba), con capas propias: frentes, sectores, juntas, textos y, de referencia, ejes, columnas,
     vigas y contorno de la planta. De fondo va todo el dibujo del plano DXF original (capas `PLANO-<capa>`, en gris). El origen es el cruce del primer eje vertical con el primer eje horizontal (si no hay ejes, la esquina
     inferior izquierda del conjunto): no son las coordenadas del DXF original, que la app no guarda. Solo lectura: no escribe nada. */

const csxAlt=f=>{if(f.id===CSZ.fr&&CSZ.v&&CSZ.v.fr===f.id)return CSZ.v;const L=csSzAlts(f,'E').map(csSzNorm);return L.find(q=>q.ap)||L[L.length-1]||null};
function csxData(){const X=csaCtx();if(!X.D||!X.lam||!X.ref)return null;const D=X.D;const FR=[];
  for(const f of csFrs()){const c=csFrCL(f,X.ref);if(!c||!c.pts||c.ref!==X.ref)continue;const v=csxAlt(f);const sec=v?csSzSectors(v,f):[];const J=v&&v.mode!=='f'?(v.jun||[]):[];const P=c.pts.map(q=>q/D.f);
    FR.push({f,c,v,sec,J,dig:sec.map(s=>csDigMet(D,csgFlat(s.P))),vd:sec.map(s=>csaVoid(D,csgFlat(s.P))),tot:csDigMet(D,c.pts),QJ:J.map(j=>{const vt=csaVert(j);return csaQ(D.M,P,vt,(vt?j[0]:j[1])/D.f,csaRg(j,D.f))})})}
  return{X,D,FR,lv:S.pis.get(X.ref)||{name:''},p:D.p}}
const csxAr=m=>m.los.a+m.vig.fon;
const csxN=x=>(+x||0).toLocaleString('es-PE',{minimumFractionDigits:1,maximumFractionDigits:1});
const csxFile=(R,ext)=>`Sectorizacion_${String(R.lv.name||'nivel').replace(/[^\w\-]+/g,'_')}_${todayIso()}.${ext}`;
const csxJd=q=>[q.good+q.bad?`${q.good} de ${q.good+q.bad} viga(s) en su tercio central`:'no cruza vigas',q.lg+q.lb?`${q.lg} de ${q.lg+q.lb} paño(s) de losa en su tercio`:'',q.apo?`pisa ${q.apo} columna(s) o placa(s)`:'',q.cer?`muy cerca de ${q.cer} viga(s) paralela(s)`:'',q.vol?`corta ${q.vol} voladizo(s)`:'',q.sd?`${q.sd} paño(s) sin tipo de losa`:''].filter(Boolean).join(' · ');

async function csxPdf(){const R=csxData();if(!R||!R.FR.length){toast('No hay frentes con contorno en este nivel.');return}toast('Generando el PDF…');
  try{await loadPdf();const{jsPDF}=window.jspdf;const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a3'});const W=420,H=297,Mg=12;const lam=R.X.lam;
    /* si la imagen de la lámina no se puede leer (sin internet y sin copia en el equipo), el plano sale con la estructura digitalizada de fondo */
    let im=null;try{const url=await window.__plano.imgURL(lam,'f');im=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error('sin imagen'));i.src=url})}catch(e){im=null}
    const k=im?im.naturalWidth/lam.w:1;const LH=im?im.naturalHeight/k:lam.h;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const F of R.FR)for(let i=0;i+1<F.c.pts.length;i+=2){x0=Math.min(x0,F.c.pts[i]);x1=Math.max(x1,F.c.pts[i]);y0=Math.min(y0,F.c.pts[i+1]);y1=Math.max(y1,F.c.pts[i+1])}
    const mg=Math.max(x1-x0,y1-y0)*.06;x0=Math.max(0,x0-mg);y0=Math.max(0,y0-mg);x1=Math.min(lam.w,x1+mg);y1=Math.min(LH,y1+mg);
    const cw=Math.round(Math.min(4400,Math.max(2400,(x1-x0)*k))),s=cw/(x1-x0),ch=Math.round((y1-y0)*s);const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const g=cv.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,cw,ch);if(im)g.drawImage(im,x0*k,y0*k,(x1-x0)*k,(y1-y0)*k,0,0,cw,ch);
    const path=P=>{g.beginPath();for(let i=0;i+1<P.length;i+=2){const x=(P[i]-x0)*s,y=(P[i+1]-y0)*s;if(i)g.lineTo(x,y);else g.moveTo(x,y)}g.closePath()};const fs=Math.max(18,Math.round(cw/120));
    const tag=(t,x,y,c)=>{g.font=`700 ${fs}px sans-serif`;const w=g.measureText(t).width+fs*.9,h=fs*1.55;g.fillStyle=c;g.beginPath();g.roundRect?g.roundRect(x-w/2,y-h/2,w,h,h*.25):g.rect(x-w/2,y-h/2,w,h);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y+1)};
    if(!im){const M=R.D.M,f=R.D.f;g.lineWidth=2;g.strokeStyle='#9aa3ab';for(const t of M.T||[])if(t.st==='ok'&&t.P){path(t.P.map(v=>v*f));g.stroke()}g.fillStyle='#6b7480';for(const a of M.A||[])if(a.p){path(a.p.map(v=>v*f));g.fill()}}
    for(const F of R.FR){const col=F.f.color||'#888';if(!F.sec.length){path(F.c.pts);g.globalAlpha=.22;g.fillStyle=col;g.fill();g.globalAlpha=1}
      F.sec.forEach((q,i)=>{path(csgFlat(q.P));g.globalAlpha=.3;g.fillStyle=CS_SCOL[i%CS_SCOL.length];g.fill();g.globalAlpha=1});
      g.setLineDash([fs*.7,fs*.45]);g.lineWidth=Math.max(3,fs*.18);g.strokeStyle='#111';for(const j of F.J){g.beginPath();g.moveTo((j[0]-x0)*s,(j[1]-y0)*s);g.lineTo((j[2]-x0)*s,(j[3]-y0)*s);g.stroke()}g.setLineDash([]);
      path(F.c.pts);g.lineWidth=Math.max(4,fs*.22);g.strokeStyle=col;g.stroke();
      F.sec.forEach((q,i)=>{const c=csgCen(q.P);tag(`${q.n} · ${csxN(csxAr(F.dig[i]))} m²`,(c.x-x0)*s,(c.y-y0)*s,CS_SCOL[i%CS_SCOL.length])});
      if(!F.sec.length){const c=csgCen(csUnflat(F.c.pts));tag(`${F.f.name} · ${csxN(csxAr(F.tot))} m²`,(c.x-x0)*s,(c.y-y0)*s,col)}}
    /* página 1: plano */
    const pr=P();doc.setTextColor(20);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text(`Sectorización · ${R.lv.name||''}`,Mg,16);
    doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(80);doc.text(`${pr.fullName||pr.name||''} · planta ${R.p.cod} rev. ${R.p.rev||1} · ${R.FR.map(F=>`${F.f.name}: ${F.sec.length||1} sector(es), ${csxN(csxAr(F.tot))} m²`).join(' · ')}`.replace(/^ · /,''),Mg,22,{maxWidth:W-2*Mg});
    const aw=W-2*Mg,ah=H-30-Mg;const r=Math.min(aw/cw,ah/ch);const iw=cw*r,ih=ch*r;doc.addImage(cv.toDataURL('image/jpeg',.9),'JPEG',Mg+(aw-iw)/2,28,iw,ih);doc.setDrawColor(190);doc.rect(Mg+(aw-iw)/2,28,iw,ih);
    doc.setFontSize(8);doc.setTextColor(120);doc.text(`m²: área efectiva de losa y vigas, sin escaleras, ductos ni vacíos · línea punteada: junta de construcción · generado el ${fmtD(todayIso())} · LPS 911`,Mg,H-5);
    /* página 2: tablas */
    doc.addPage();doc.setTextColor(20);doc.setFont('helvetica','bold');doc.setFontSize(14);doc.text('Sectores',Mg,16);const body=[];
    for(const F of R.FR){F.sec.forEach((q,i)=>{const m=F.dig[i];body.push([F.f.name,q.n,csxN(csxAr(m)),F.vd[i]>0.05?csxN(F.vd[i]):'—',csxN(m.ver.conc),csxN(m.hor),csxN(m.vig.enc+m.los.enc)])});
      const m=F.tot;body.push([{content:`Total ${F.f.name}`,colSpan:2,styles:{fontStyle:'bold'}},...[csxAr(m),null,m.ver.conc,m.hor,m.vig.enc+m.los.enc].map(x=>({content:x==null?'':csxN(x),styles:{fontStyle:'bold'}}))])}
    doc.autoTable({startY:20,margin:{left:Mg,right:Mg},head:[['Frente','Sector','m²','Huecos m²','m³ verticales','m³ techo','Encofrado m²']],body,styles:{fontSize:9,cellPadding:1.6},headStyles:{fillColor:[28,74,94]},columnStyles:{2:{halign:'right'},3:{halign:'right'},4:{halign:'right'},5:{halign:'right'},6:{halign:'right'}},didParseCell:d=>{if(d.section==='head'&&d.column.index>=2)d.cell.styles.halign='right'}});
    const jb=[];for(const F of R.FR)F.J.forEach((j,i)=>{const q=F.QJ[i];jb.push([F.f.name,'J'+(i+1),csaVer(q).t,csxJd(q)])});
    if(jb.length){let y=doc.lastAutoTable.finalY+12;if(y>H-40){doc.addPage();y=16}doc.setFont('helvetica','bold');doc.setFontSize(14);doc.text('Juntas · E.060 6.4.4 (tercio central) y 6.4.5',Mg,y);
      doc.autoTable({startY:y+4,margin:{left:Mg,right:Mg},head:[['Frente','Junta','Veredicto','Detalle']],body:jb,styles:{fontSize:9,cellPadding:1.6},headStyles:{fillColor:[28,74,94]},didParseCell:d=>{if(d.section==='body'&&d.column.index===2)d.cell.styles.textColor=/^Cumple/.test(d.cell.raw)?[21,128,61]:[185,28,28]}})}
    doc.save(csxFile(R,'pdf'));toast('PDF descargado')}catch(e){toast('No se pudo generar el PDF: '+(e&&e.message||e))}}

/** texto del DXF (R12, solo ASCII; metros, Y hacia arriba). Devuelve {txt, org} */
function csxDxfText(R){const D=R.D,M=D.M,mpp=M.mpp,f=D.f;const G=typeof plDxfLam==='function'?plDxfLam(R.X.lam):null;const EJ=(G&&G.ej)||[];
  /* origen: cruce del primer eje vertical (más a la izquierda) con el primer eje horizontal (más abajo) */
  let ox=null,oy=null,org='';const ver=EJ.filter(e=>Math.abs(e.p[2]-e.p[0])<Math.abs(e.p[3]-e.p[1])).sort((a,b)=>a.p[0]-b.p[0])[0],hor=EJ.filter(e=>Math.abs(e.p[2]-e.p[0])>=Math.abs(e.p[3]-e.p[1])).sort((a,b)=>b.p[1]-a.p[1])[0];
  /* el cruce de las dos rectas (con ejes inclinados, el punto medio de cada una no es el cruce y todo el DXF salía corrido) */
  const cx=ver&&hor?(()=>{const p=ver.p,q=hor.p,d1x=p[2]-p[0],d1y=p[3]-p[1],d2x=q[2]-q[0],d2y=q[3]-q[1],den=d1x*d2y-d1y*d2x;if(Math.abs(den)<1e-9)return null;const t=((q[0]-p[0])*d2y-(q[1]-p[1])*d2x)/den;return{x:p[0]+d1x*t,y:p[1]+d1y*t}})():null;
  if(cx){ox=cx.x;oy=cx.y;org=`cruce de los ejes ${ver.n} y ${hor.n}`}
  else{ox=Infinity;oy=-Infinity;for(const F of R.FR)for(let i=0;i+1<F.c.pts.length;i+=2){ox=Math.min(ox,F.c.pts[i]);oy=Math.max(oy,F.c.pts[i+1])}org='esquina inferior izquierda del conjunto de frentes'}
  const k=mpp/f;const r=v=>(Math.round(v*1000)/1000).toString();const X=x=>r((x-ox)*k),Y=y=>r((oy-y)*k);const asc=t=>String(t==null?'':t).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/²/g,'2').replace(/³/g,'3').replace(/[^\x20-\x7E]/g,'');
  const LY=[['CSZ-FRENTE',5],['CSZ-SECTOR',3],['CSZ-JUNTA',1],['CSZ-TEXTO',7],['REF-EJES',8],['REF-COLUMNAS',8],['REF-VIGAS',9],['REF-CONTORNO',8]];const o=[];const w=(...a)=>{for(let i=0;i<a.length;i+=2)o.push(String(a[i]),String(a[i+1]))};
  /* fondo: todo el dibujo del plano DXF original, cada capa con su nombre y el prefijo PLANO- (gris), para que la sectorización resalte */
  const GG=G&&G.sp&&typeof plGeoNow==='function'?plGeoNow(G.sp):null;const fg=GG?R.X.lam.w/G.sp.W:1;const BG=[];const used=new Set(LY.map(q=>q[0]));
  if(GG)for(const q of GG.L||[]){if(!(q.l.length||q.p.length||q.c.length||q.t.length))continue;let n=('PLANO-'+asc(q.n).toUpperCase().replace(/[^A-Z0-9_$-]/g,'_')).slice(0,31),b=n,i=2;while(used.has(n))n=b.slice(0,28)+'_'+i++;used.add(n);LY.push([n,8]);BG.push([n,q])}
  w(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,6,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,LY.length);for(const[n,c]of LY)w(0,'LAYER',2,n,70,0,62,c,6,'CONTINUOUS');w(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
  const pl=(ly,P,closed,col)=>{if(P.length<4)return;if(P.length===4&&!closed){ln(ly,P);return}w(0,'POLYLINE',8,ly,66,1,70,closed?1:0);if(col)w(62,col);for(let i=0;i+1<P.length;i+=2)w(0,'VERTEX',8,ly,10,X(P[i]),20,Y(P[i+1]),30,0);w(0,'SEQEND',8,ly)};
  const ln=(ly,a)=>w(0,'LINE',8,ly,10,X(a[0]),20,Y(a[1]),30,0,11,X(a[2]),21,Y(a[3]),31,0);const tx=(ly,t,x,y,h)=>w(0,'TEXT',8,ly,10,X(x),20,Y(y),30,0,40,h,1,asc(t),72,1,11,X(x),21,Y(y),31,0);
  for(const[n,q]of BG){const S=A=>A.map(v=>v*fg);for(let i=0;i+3<q.l.length;i+=4)ln(n,S(q.l.slice(i,i+4)));for(const a of q.p)pl(n,S(a.slice(1)),!!a[0]);
    for(let i=0;i+2<q.c.length;i+=3)w(0,'CIRCLE',8,n,10,X(q.c[i]*fg),20,Y(q.c[i+1]*fg),30,0,40,r(q.c[i+2]*fg*k));
    for(const t of q.t){const a=asc(t[0]);if(!a.trim())continue;const x=X(t[1]*fg),y=Y(t[2]*fg);w(0,'TEXT',8,n,10,x,20,y,30,0,40,r(Math.max(.02,t[3]*fg*k)),1,a,50,+t[4]||0,72,1,73,2,11,x,21,y,31,0)}}
  const F2=A=>A.map(v=>v*f);   /* la planta digitalizada está en px del plano; lo demás, en px de la lámina */
  if(M.ctn&&Array.isArray(M.ctn.P))pl('REF-CONTORNO',F2(M.ctn.P),true);for(const e of EJ){ln('REF-EJES',e.p);tx('REF-EJES',e.n,e.p[0],e.p[1],0.3)}
  for(const a of M.A||[])if(a.p)pl('REF-COLUMNAS',F2(a.p),true);for(const t of M.T||[])if(t.st==='ok'&&t.P)pl('REF-VIGAS',F2(t.P),true);
  const ACI=[3,30,200,1,5,82,40,6,4,2];
  for(const F of R.FR){pl('CSZ-FRENTE',F.c.pts,true);F.sec.forEach((q,i)=>{pl('CSZ-SECTOR',csgFlat(q.P),true,ACI[i%ACI.length]);const c=csgCen(q.P);tx('CSZ-TEXTO',`${q.n} - ${csxN(csxAr(F.dig[i]))} m2`,c.x,c.y,0.4)});
    for(const j of F.J)ln('CSZ-JUNTA',j);if(!F.sec.length){const c=csgCen(csUnflat(F.c.pts));tx('CSZ-TEXTO',`${F.f.name} - ${csxN(csxAr(F.tot))} m2`,c.x,c.y,0.5)}}
  w(0,'ENDSEC',0,'EOF');return{txt:o.join('\r\n')+'\r\n',org,bg:BG.length}}
function csxDxf(){const R=csxData();if(!R||!R.FR.length){toast('No hay frentes con contorno en este nivel.');return}const d=csxDxfText(R);saveBlob(csxFile(R,'dxf'),new Blob([d.txt],{type:'application/dxf'}));toast(`DXF descargado: en metros, con origen en el ${d.org}${d.bg?'':'. Sin el dibujo del plano de fondo: la planta no viene de un DXF o aún se está cargando'}.`)}
/** menú «Exportar» del pie de Sectorizar */
function csxPop(btn){openPop(btn,'<button data-do="p">PDF: plano sectorizado y tablas (A3)</button><button data-do="d">DXF: sectores y juntas en metros</button>',{p:()=>csxPdf(),d:()=>csxDxf()})}
