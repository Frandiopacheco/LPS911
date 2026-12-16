"use strict";
/* escribir solo si cambió: reescribir lo mismo en cada dibujo hace parpadear la barra en la tablet */
const stx=(el,v)=>{if(typeof el==='string')el=document.querySelector(el);if(el&&el.textContent!==v)el.textContent=v};
const shx=(el,h)=>{if(typeof el==='string')el=document.querySelector(el);if(el&&el._h!==h){el.innerHTML=h;el._h=h}};
/* LPS 911 · Utilidades, estado, escritura con deshacer, conexión, inicio de sesión, menús y dibujo principal.
   Parte de la app: index.html carga los archivos de js/ en orden y todos comparten las mismas variables globales. */
/* ---------- utilidades ---------- */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MES=['ene','feb','mar','abr','may','jun','jul','ago','set','oct','nov','dic'];
const DL=['L','M','M','J','V','S'];
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))};
const iso=d=>d.toISOString().slice(0,10);
const addD=(s,n)=>{const d=pd(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
let SKEW=(()=>{try{return +localStorage.getItem('lps.skew')||0}catch(e){return 0}})();const NOW=()=>Date.now()+SKEW;
/* fechas en hora de Lima (UTC−5, sin horario de verano), como el servidor: un equipo con otra zona horaria no cambia de día antes de tiempo */
const LIMA_OFF=5*3600e3;
const ldt=t=>iso(new Date(t-LIMA_OFF));
const todayIso=()=>ldt(NOW());
const fmtD=s=>{if(!s)return'';const d=pd(s);return String(d.getUTCDate()).padStart(2,'0')+' '+MES[d.getUTCMonth()]};
const fmtS=s=>{if(!s)return'';const d=pd(s);return String(d.getUTCDate()).padStart(2,'0')+'/'+String(d.getUTCMonth()+1).padStart(2,'0')};
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const uid=p=>p+'-'+NOW().toString(36)+Math.random().toString(36).slice(2,6);
const byOrder=(a,b)=>(a.order??0)-(b.order??0)||String(a.id).localeCompare(String(b.id));
const pct=v=>v==null?'—':Math.round(v*100)+'%';
function lum(hex){const h=(hex||'#888').replace('#','');const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255;return .2126*r+.7152*g+.0722*b}
/* Módulo Casco (docs/ia/casco.md): el mismo motor de Last Planner con sus propias colecciones (prefijo cs_). Se elige con el
   selector de módulos; cambiar entre Last Planner y Casco recarga la página (goMod), así nunca se mezclan los datos de ambos */
const DNS=(()=>{try{return localStorage.getItem('lps.ns')==='cs'?'cs_':''}catch(e){return''}})();
const CS=()=>DNS==='cs_';
/* compartidas entre módulos (mismo nombre en Last Planner y Casco): equipo, tareo, módulo Planos y avisos. La misma lista está en
   scripts/reglas-casco.mjs (reglas) y functions/index.js (servidor) */
const DSHARED=new Set(['members','inv','clock','push','pushp','pushlog','plb','plh','eto','p3d','hhpc','tareo','tfot','tpub','tpubidx','tpexc','tpauto','tper','tperbk','tperp','tpc','tpcbk','tcfg','avp','avm','ava']);
const store={get(k,d){try{const v=localStorage.getItem('lps911.'+(CS()?'cs.':'')+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('lps911.'+(CS()?'cs.':'')+k,JSON.stringify(v))}catch(e){}}};

/* ---------- estado ---------- */
let FDB=null;/* todas las rutas de datos pasan por aquí (preparación multiempresa: luego será obras/<id>/<colección>) */
/** nombre real de la colección en la base (con cs_ en Casco, salvo las compartidas): lo usa también la carga por la API REST */
const fcolName=n=>DNS&&!DSHARED.has(n)?DNS+n:n;
const fcol=n=>(db||FDB).collection(fcolName(n));
/** colección de Last Planner (sin prefijo) aunque se esté en Casco: la entrega de un sector a Arquitectura escribe sus hitos */
const fcolLp=n=>(db||FDB).collection(n);
const PLANO_SRC='plano.js?v=33';
const ARCH={pis:new Map(),sec:new Map(),amb:new Map(),act:new Map(),res:new Map(),con:new Map()};
const COLS={meta:'meta',pisos:'pis',contractors:'con',sectors:'sec',ambientes:'amb',acts:'act',weeks:'wk',restr:'res'};
const S={meta:new Map(),pis:new Map(),con:new Map(),sec:new Map(),amb:new Map(),act:new Map(),wk:new Map(),res:new Map(),tper:new Map(),tpc:new Map(),tcfg:new Map(),loaded:{}};
const U=Object.assign({mod:'lps',tab:'look',week:null,win:6,qmode:'dias',piso:'',sector:'',sc:'',q:'',onlyWin:false,onlyRestr:false,onlyObs:false,changes:false,meeting:false,collapsed:[],rfilter:'pend',day:'',wkF:0,indMode:'dia',pdfPh:false,pdfSkip:true,acts:[],rgrp:''},store.get('ui',{}));if(!Array.isArray(U.acts))U.acts=[];U.indDate=null;
U.q='';if(CS()&&!U.lkV)U.lkV='tren';if(CS()&&U.mod==='lps')U.mod='cas';if(!CS()&&U.mod==='cas')U.mod='lps';
const saveUI=()=>store.set('ui',{mod:U.mod==='tar'||U.mod==='pla'||U.mod==='ava'?U.mod:LPM(),avP:U.avP||'',avPct:!!U.avPct,avWrap:!!U.avWrap,pisoAll:!!U.pisoAll,lbMore:false,legOff:!!U.legOff,tab:U.tab,win:U.win,pvV:U.pvV||'sc',pcAll:!!U.pcAll,lkV:U.lkV==='flujo'||U.lkV==='tren'?U.lkV:'grid',flOpen:Array.isArray(U.flOpen)?U.flOpen:[],qmode:U.qmode,piso:U.piso,sector:U.sector,sc:U.sc,grp:U.grp||'',pdHi:U.pdHi,onlyWin:U.onlyWin,showPast:!!U.showPast,showDone:!!U.showDone,lkGh:!!U.lkGh,onlyRestr:U.onlyRestr,onlyObs:U.onlyObs,changes:U.changes,meeting:U.meeting,collapsed:U.collapsed,rfilter:U.rfilter,rView:U.rView==='resp'?'resp':'',rBy:U.rBy==='sc'?'sc':'',indMode:U.indMode,pdfPh:U.pdfPh,pdfSkip:U.pdfSkip,acts:U.acts,rgrp:U.rgrp,libV:U.libV,teamOpen:U.teamOpen,teamV:U.teamV||'per',cfgV:U.cfgV||'sc',mxRecSug:!!U.mxRecSug,mxAct:U.mxAct||'',mxActDone:!!U.mxActDone,mxFalta:!!U.mxFalta,mxAll:!!U.mxAll,mxZ:U.mxZ,mxOrd:U.mxOrd,mxF:U.mxF||'',mxV:U.mxV||'mat',mxPlSc:U.mxPlSc||'',mxPlCat:U.mxPlCat||'',mxPlOb:!!U.mxPlOb,mxPlEd:!!U.mxPlEd,mxPlObL:!!U.mxPlObL,mxSc:Array.isArray(U.mxSc)?U.mxSc:[],planV:U.planV==='amb'?'amb':'sc',cliv:!!U.cliv,csSzV:U.csSzV||'',kmV:U.kmV||'',kmSec:U.kmSec||'',kmVt:U.kmVt||'',kvMode:U.kvMode||''});
/* Zona general (`pisos.zg`, 11-11-2026, decidido con el dueño): Fachadas, Exteriores… no son niveles del edificio sino zonas para programar.
   Siguen siendo «pisos» (lookahead, PPC, restricciones, plan diario igual), pero van siempre al final de las listas, aparte de los niveles,
   y no cuentan como nivel en Casco ni en «Niveles del edificio». */
const isZG=p=>!!(p&&p.zg);
const pisos=()=>[...S.pis.values()].sort((a,b)=>(isZG(a)-isZG(b))||byOrder(a,b));
/** solo los niveles (sin las zonas generales): la secuencia de abajo hacia arriba */
const niveles=()=>pisos().filter(p=>!isZG(p));
/** opciones de piso para un selector: los niveles y, aparte, las zonas generales */
function pisoOptsZG(ps,sel){const o=p=>`<option value="${p.id}"${sel===p.id?' selected':''}>${esc(p.code)} · ${esc(p.name)}</option>`;const Z=ps.filter(isZG);
  return ps.filter(p=>!isZG(p)).map(o).join('')+(Z.length?`<optgroup label="Zonas generales">${Z.map(o).join('')}</optgroup>`:'')}
const firstPiso=()=>(pisos()[0]||{}).id||'';
const pisoOfSecObj=s=>s&&s.pisoId&&(S.pis.has(s.pisoId)||ARCH.pis.has(s.pisoId))?s.pisoId:firstPiso();
const pisoOfAmb=id=>{const a=S.amb.get(id)||ARCH.amb.get(id);return a?pisoOfSecObj(S.sec.get(a.sectorId)||ARCH.sec.get(a.sectorId)):''};
const pisoOfAct=id=>{const x=(typeof actInt==='function'?actInt():S.act).get(id)||ARCH.act.get(id)||S.act.get(id);return x?pisoOfAmb(x.ambId):''};
const visPisos=()=>pisos().filter(p=>!U.piso||p.id===U.piso);
/** pisos para los indicadores históricos: con «Todos los pisos» incluye los archivados (sus semanas evaluadas siguen contando) */
const histPisoSet=()=>new Set(U.piso?[U.piso]:[...S.pis.keys(),...ARCH.pis.keys()]);
const wkId=(n,p)=>n+'_'+p;
let db=null,auth=null,rtdb=null,presRef=null,conRef=null,presAll=null,me=null,isAdmin=false,canWrite=false,ready=false,myAct=null,peerEdits=[],unsubs=[],lastPres='';
const PRES=new Map(),MEM=new Map();
const memScs=m=>Array.isArray(m&&m.scs)&&m.scs.length?m.scs:(m&&m.sc?[m.sc]:[]);
const ROLE={admin:'Administrador',editor:'Editor',campo:'Campo',sc:'Subcontratista',capataz:'Capataz',area:'Área de apoyo',veedor:'Veedor',planner:'Planner',lector:'Lector',tcap:'Capataz (tareo)',tasis:'Asistente de tareo',tcos:'Costos',trh:'RR.HH.'};
/* Módulo Tareo (docs/ia/tareo.md): roles que solo usan el Tareo (no cargan nada de Last Planner), quién ve el módulo y quién lo edita */
/* trh (RR.HH., 20-10-2026): como costos, solo lee; su inicio es la pestaña RR.HH. */
const TAR_ROLES=['tcap','tasis','tcos','trh'];
const TAR_TABS=['tdia','tpub','tcos','trh','tper','tpc','tcfg'];
const TAR_ONLY=()=>!!me&&TAR_ROLES.includes(me.role);
/* asistente de tareo: el rol tasis o un ingeniero de campo con la casilla «Asistente de tareo» (members.tasis, 20-10-2026: así también
   reporta en Campo de Last Planner). Todo lo del tareo que era del asistente pregunta TASIS(), no me.role==='tasis'. */
const TASIS=()=>!!me&&(me.role==='tasis'||(me.role==='campo'&&me.tasis===true));
const canTar=()=>!!me&&(TAR_ONLY()||TASIS()||me.role==='admin'||(me.role==='editor'&&me.tpub===true));
const canLps=()=>!!me&&!TAR_ONLY();
const tarEdit=()=>!!me&&(me.role==='admin'||TASIS());
/* Módulo Planos (docs/ia/planos.md): biblioteca de planos del proyecto. La ve el equipo de Last Planner, también el capataz de un SC
   (11-11-2026, pedido del dueño: consulta los planos en obra; los ETO solo de su partida); cargan y editan los planos el administrador, los editores y Oficina Técnica */
const PLA_TABS=['pbib','pcar','p3d'];
/* Módulos por rol (Equipo › Módulos, solo el administrador; docs/ia/interfaz.md «Módulos por rol», 25-11-2026, pedido del dueño para
   pasar módulos nuevos a la obra apagados): meta/mods de Last Planner = {ava:[roles], cas:[roles], pla:[roles]}.
   - El administrador siempre ve todo. Avance y Casco NACEN APAGADOS (sin dato = nadie más); Planos, sin dato, sigue como siempre.
   - Se suma a lo que ya limita cada módulo (p. ej. el capataz nunca ve Avance ni Casco); no lo reemplaza.
   - Las reglas también lo exigen (modOn en firestore.rules): Avance, para leer y escribir; Casco, para leer todo cs_. Planos es solo
     visibilidad del menú (sus láminas se usan dentro de Last Planner).
   - Se lee con modSub() también dentro de Casco (allí S.meta es cs_meta) y se guarda una copia en el equipo (lps.mods) para que
     al recargar no se rebote a Last Planner antes de que llegue el dato. */
const MOD_ROLES=['editor','campo','sc','capataz','area','veedor','lector'],MOD_DEF={ava:[],cas:[],pla:null};
let MODCFG=null;try{MODCFG=JSON.parse(localStorage.getItem('lps.mods')||'null')}catch(e){MODCFG=null}
/** roles que ven el módulo; null = todos los que ya podían */
const modList=m=>{const c=MODCFG&&MODCFG[m];return Array.isArray(c)?c:(m in MOD_DEF?MOD_DEF[m]:null)};
const modRole=m=>{if(!me)return false;if(me.role==='admin')return true;const l=modList(m);return l===null||l.includes(me.role)};
function modSub(){let un=null;const open=()=>{un=fcolLp('meta').doc('mods').onSnapshot(d=>{/* sin conexión y sin copia local del documento: no es «apagado», todavía no se sabe (se conserva lo último conocido) */
      if(d&&!d.exists&&d.metadata&&d.metadata.fromCache)return;
      const v=d&&d.exists?(d.data()||{}):{};MODCFG={ava:v.ava,cas:v.cas,pla:v.pla};try{localStorage.setItem('lps.mods',JSON.stringify(MODCFG))}catch(e){}
      /* si a este rol le acaban de habilitar Casco, la lectura del arranque fue denegada: se vuelve a mirar si la obra tiene Casco */
      if(!CASCO_ON)cascoProbe();
      /* dentro de Casco nada más lo revisa: si a este rol se le quitó Casco, vuelve a Last Planner */
      if(CS()&&me&&!modOk('cas')){let ok=false;try{localStorage.removeItem('lps.ns');ok=localStorage.getItem('lps.ns')!=='cs'}catch(e){}
        if(ok)setTimeout(()=>location.reload(),1500);/* un momento, para que termine de guardarse lo que estuviera en curso; si no se pudo cambiar de espacio no se recarga (sería un bucle) */return}
      /* si a este rol se le quitó Avance, se cierran sus escuchas (las reglas las cortarían y quedaría reintentando) */
      if(me&&!canAva()&&typeof avStop==='function')avStop();
      modselApply();if(ready)requestRender()},()=>{un=null})};open();unsubs.push(()=>{if(un)un();un=null})}
const canPla=()=>canLps();
/* Oficina Técnica (área de apoyo «OT» u «Oficina Técnica») también carga: maneja las revisiones (decidido con el dueño, oct 2026) */
const isOTArea=()=>!!me&&me.role==='area'&&/^\s*(o\.?\s*t\.?|oficina\s+t[eé]cnica.*)\s*$/i.test(me.area||'');
const plaEd=()=>!!me&&(me.role==='admin'||me.role==='editor'||isOTArea());
/* Módulo Avance (docs/ia/avance.md): avance físico de partidas de acabados por ambiente. Usa los pisos y ambientes de Last Planner,
   por eso no se ofrece dentro de Casco. Configuran (partidas, metrado) administrador y editores; registran además los de campo */
const AVA_TABS=['areg','ares'];
const canAva=()=>canLps()&&!CS()&&me.role!=='capataz'&&modRole('ava');
const avaCfg=()=>!!me&&canAva()&&(me.role==='admin'||me.role==='editor');
const avaReg=()=>!!me&&canAva()&&(me.role==='admin'||me.role==='editor'||me.role==='campo');
/* módulos de la app: [id, nombre] de los que este usuario puede abrir (el selector aparece si hay más de uno) */
/* Casco: lo ve quien ve Last Planner (menos el capataz) cuando la obra ya tiene Casco (cs_meta/project, CASCO_ON); el administrador siempre, para crearlo */
let CASCO_ON=CS();
/** ¿la obra ya tiene Casco? Se mira al entrar y otra vez cuando «Módulos por rol» habilita Casco a este rol con la sesión abierta */
function cascoProbe(){if(!db||!me||CS()||!canLps()||me.role==='capataz'||!modRole('cas'))return;fcolLp('cs_meta').doc('project').get().then(d=>{const on=!!(d&&d.exists);if(on!==CASCO_ON){CASCO_ON=on;modselApply()}}).catch(()=>{})}
const LPM=()=>CS()?'cas':'lps';
/* Planos: el control por rol va aquí y no en canPla(), que también habilita las láminas dentro de Last Planner (▦ del Lookahead, Capas del Plan diario) */
const modOk=m=>m==='tar'?canTar():m==='pla'?canPla()&&modRole('pla'):m==='ava'?canAva():m==='cas'?canLps()&&me.role!=='capataz'&&(CASCO_ON||me.role==='admin')&&modRole('cas'):canLps();
const MODS=()=>[['lps','Last Planner'],['cas','Casco'],['tar','Tareo'],['pla','Planos'],['ava','Avance']].filter(x=>modOk(x[0]));
const tabMod=t=>TAR_TABS.includes(t)?'tar':PLA_TABS.includes(t)?'pla':AVA_TABS.includes(t)?'ava':LPM();
const modHome=m=>m==='tar'?'tdia':m==='pla'?'pbib':m==='ava'?'areg':'hoy';
/** ¿se está en un módulo distinto de Last Planner? (sin piso, semana, deshacer ni exportes de LPS) */
const offLps=()=>U.mod==='tar'||U.mod==='pla'||U.mod==='ava';
/** cambia de módulo (selector de la barra o «Más» del celular): lleva a la pestaña inicial del módulo */
function goMod(m){if(!modOk(m))return;closePop();const sh=$('#msheet');if(sh)sh.remove();
  /* Last Planner ↔ Casco: otro juego de datos; se recarga la página en el otro espacio (cs_) */
  if((m==='cas'&&!CS())||(m==='lps'&&CS())){try{localStorage.setItem('lps.ns',m==='cas'?'cs':'');const k='lps911.'+(m==='cas'?'cs.':'')+'ui';let o={};try{o=JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){}localStorage.setItem(k,JSON.stringify({...o,mod:m,tab:'hoy'}))}catch(e){}location.reload();return}
  if(U.mod===m&&tabMod(U.tab)===m)return;U.mod=m;U.tab=modHome(m);U.tab=tabAllowed(U.tab)?U.tab:tabHome();saveUI();sendPresence();render()}
let canDaily=false;
const OWNER=()=>String(window.ADMIN_EMAIL||'').trim().toLowerCase();
const isOwnerEmail=e=>!!OWNER()&&String(e||'').toLowerCase()===OWNER();
/* "Ver como": el administrador prueba la app con otro rol (solo en la copia de prueba; lo que guarde se guarda con su usuario) */
const VA_OK=()=>window.LPS_ENV==='pruebas';
let VA=(()=>{try{return VA_OK()?JSON.parse(sessionStorage.getItem('lps.va')||'null'):null}catch(e){return null}})();
const roleSig=m=>[m.role||'',m.sc||'',memScs(m).join(),m.area||'',m.cli===true?'c':'',m.tpub===true?'t':'',m.tasis===true?'a':''].join('|');
function vaApply(md){if(!VA||!me||!(md.role==='admin'||isOwnerEmail(me.email)))return md;return{...md,role:VA.role,sc:VA.sc||'',scs:VA.sc?[VA.sc]:[],area:VA.area||'',cli:!!VA.cli,tpub:!!VA.tpub,tasis:!!VA.tasis}}
function vaSet(v){try{if(v)sessionStorage.setItem('lps.va',JSON.stringify(v));else sessionStorage.removeItem('lps.va')}catch(e){}location.reload()}
const PALETTE=['#1f5f7a','#b5651d','#6a4c93','#2e7d4f','#c0392b','#00838f','#8d6e00','#ad1457'];
const hashStr=s=>{let h=5381;for(const c of String(s))h=((h*33)^c.charCodeAt(0))>>>0;return h.toString(36)};
/* color para un subcontratista nuevo: el primero de la paleta que nadie usa (antes todos nacían con el mismo y en el lookahead no se distinguían) */
const PALETTE2=PALETTE.concat(['#5A7D9A','#7a8f2e','#d17a00','#3f51b5','#795548','#00695c','#9c27b0','#546e7a']);
function conFreeColor(used){used=used||new Set([...S.con.values()].map(c=>String(c.color||'').toLowerCase()));return PALETTE2.find(c=>!used.has(c.toLowerCase()))||PALETTE2[used.size%PALETTE2.length]}
const colorOf=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return PALETTE[h%PALETTE.length]};
const nameOf=e=>{const m=MEM.get(e);return(m&&m.name)||String(e||'').split('@')[0]||'Alguien'};
const safeColor=c=>c;
function sendPresence(force){if(!presRef||!me)return;const d={name:me.name||'',eh:hashStr(me.email),piso:U.piso||'',tab:U.tab,act:myAct||'',ns:DNS};const k=JSON.stringify(d);if(!force&&k===lastPres)return;lastPres=k;presRef.set({...d,ts:firebase.database.ServerValue.TIMESTAMP}).catch(()=>{})}
function renderWho(){
  const list=[...PRES.entries()].filter(([,p])=>p&&typeof p==='object'&&(p.ns||'')===DNS).map(([uid,p])=>({...p,uid,isMe:!!me&&uid===me.uid})).sort((a,b)=>(b.isMe?1:0)-(a.isMe?1:0));
  const el=$('#who');
  if(el)el.innerHTML=list.slice(0,6).map(p=>{const full=String(p.name||'Alguien');const nm=p.isMe?'Tú':full;const pc=S.pis.get(p.piso)?.code||'Todos';
    return `<span class="who-c" title="${esc(full)} · ${esc(S.pis.get(p.piso)?.name||'Todos los pisos')}" style="--pc:${colorOf(p.uid)}"><span>${esc(nm.split(' ')[0])}</span><b>${esc(pc)}</b></span>`}).join('')+(list.length>6?`<span class="who-c">+${list.length-6}</span>`:'');
  peerEdits=list.filter(p=>!p.isMe&&typeof p.act==='string'&&p.act).map(p=>({act:p.act,name:String(p.name||'Alguien'),color:colorOf(p.uid)}));
  markPeers();
}
function markPeers(){const g=$('#grid');if(!g)return;if(typeof lkHlPaint==='function')lkHlPaint();g.querySelectorAll('tr.peer').forEach(tr=>{tr.classList.remove('peer');tr.removeAttribute('title')});
  for(const e of peerEdits){const tr=g.querySelector(`tr[data-a="${CSS.escape(e.act)}"]`);if(tr){tr.classList.add('peer');tr.style.setProperty('--pc',e.color);tr.title=e.name+' está editando esta fila'}}}
function saveBlob(name,blob){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
/* Cuadro de causas de no cumplimiento (formato de la empresa): código, nombre, qué incluye y si por defecto es imputable al SC */
const CNC_STD=[
  {c:'PROG',n:'Programación',d:['Error en la programación.'],i:false},
  {c:'MAT',n:'Materiales',d:['Falta de materiales.'],i:true},
  {c:'QA/QC',n:'Control de calidad',d:['Demoras en la liberación de calidad.','Procesos no previstos de gestión de calidad.'],i:false},
  {c:'EXT',n:'Externo',d:['Factores externos a obra (meteorológico, social, sindical, etc.).'],i:false},
  {c:'CLI',n:'Cliente - Supervisión',d:['Falta de información por parte del cliente.','Modificación de proyecto.','Demoras en respuesta a consultas (RFI).'],i:false},
  {c:'EJEC',n:'Errores de ejecución',d:['Mala ejecución de trabajos.'],i:true},
  {c:'SC',n:'Subcontratas',d:['Incumplimiento de subcontratista de proyecto.'],i:true},
  {c:'EQ',n:'Equipos y herramientas',d:['Falta de equipos operativos.','Falta de herramientas en buen estado.'],i:true},
  {c:'ADM',n:'Administrativos',d:['Demoras en la gestión documentaria para ingreso de personal.','Paralización por gestión de permisos.','Demora en pagos a subcontratistas.'],i:false},
  {c:'DIS',n:'Diseño',d:['Omisiones en revisión de incompatibilidades de proyecto.','Demoras en envío/respuesta de RFI.'],i:false},
  {c:'OT',n:'Otros',d:['No contempladas en los ítems anteriores.'],i:true}];
const CNC_STD_V=1;
/* tipo de restricción según la causa (código del cuadro): el de la lista del proyecto que le corresponde, o vacío.
   Misma tabla que el servidor (functions/lib.js RT_RX). */
/* hora de la publicación automática del plan del día siguiente (Configuración › Proyecto; como el servidor: por defecto 21:00, máx. 23:30) */
/* hora de corte del cierre de jornada del SC/capataz (Configuración › Proyecto, closeCutHH; por defecto 17:00, entre 12:00 y 21:00).
   Misma regla que functions/lib.js closeCutHH */
function closeCutHH(){const v=P().closeCutHH;return typeof v==='string'&&/^\d\d:\d\d$/.test(v)&&v>='12:00'&&v<='21:00'?v:'17:00'}
/* Cierre del ingeniero (tanda 1, 23/10/2026; Configuración › Proyecto engCutHH, solo el administrador): del corte del SC hasta esta hora
   solo los ingenieros registran o corrigen; a esta hora el servidor registra los cierres del SC y el «Sin cierre», y el registro diario
   de ese día (y de los pasados) queda cerrado para todos, también para el administrador (reglas de daily y live con la hora del
   servidor). Entre 18:00 y 23:00 y después del corte del SC; si no, 21:00 (22:00 si el corte del SC es 21:00). Misma regla en
   functions/lib.js engCutHH y firestore.rules engHH. */
function engCutHH(){const c=closeCutHH();const v=P().engCutHH;return typeof v==='string'&&/^\d\d:\d\d$/.test(v)&&v>='18:00'&&v<='23:00'&&v>c?v:(c<'21:00'?'21:00':'22:00')}
/* ¿el registro diario del día d ya cerró? (días pasados: siempre; hoy: desde el Cierre del ingeniero). Hora corregida (NOW). */
function nowHHMM(){const n=new Date(NOW()-LIMA_OFF);return String(n.getUTCHours()).padStart(2,'0')+':'+String(n.getUTCMinutes()).padStart(2,'0')}
function dayShut(d){if(!d)return false;const t=todayIso();return d<t||(d===t&&nowHHMM()>=engCutHH())}
const shutMsg=d=>`El registro del ${d===todayIso()?'día de hoy':fmtD(d)} ya cerró (Cierre del ingeniero, ${hhLabel(engCutHH())}): no se puede cambiar.`
/* «17:00» → «5 pm», «16:30» → «4:30 pm» */
function hhLabel(v){const[h,m]=String(v).split(':').map(Number);const h12=h%12||12;return`${h12}${m?':'+String(m).padStart(2,'0'):''} ${h<12?'am':'pm'}`}
function planCutHH(){const v=P().planCutHH;return typeof v==='string'&&/^\d\d:\d\d$/.test(v)&&v<='23:30'?v:'21:00'}
const RT_RX=[['PROG',/program/i],['MAT',/materi/i],['QA/QC',/calidad|qa|qc/i],['EXT',/extern|clim/i],['CLI',/client|supervis/i],['EQ',/equipo|herramient/i],['DIS',/dise[ñn]o|ingenier/i],['SC',/subcontrat|personal|mano de obra/i],['ADM',/administr|permis/i],['EJEC',/ejecuci/i],['OT',/otro/i]];
function restrTypeFor(code,types){const rx=(RT_RX.find(([c])=>c===code)||[])[1];if(!rx)return'';return(types||(typeof P==='function'?P().restrTypes:[])||[]).find(t=>typeof t==='string'&&rx.test(t))||''}
/* código de una causa: la del cuadro por nombre; las antiguas, por parecido */
const CNC_GUESS=[[/program|previa|interfer|frente|secuencia/i,'PROG'],[/material|insumo|log[ií]st/i,'MAT'],[/calidad|liberaci|qa|qc/i,'QA/QC'],[/clima|lluvia|extern|sindic|social|huelga/i,'EXT'],[/client|supervis|rfi|modificaci/i,'CLI'],[/ejecuci|retrabajo|rehacer/i,'EJEC'],[/subcontrat|mano de obra|personal|cuadrilla|\bsc\b/i,'SC'],[/equipo|herramient/i,'EQ'],[/admin|permis|pago|document/i,'ADM'],[/dise[nñ]o|plano|incompatib|ingenier/i,'DIS']];
function cncStd(c){if(!c)return null;const k=String(c).trim().toLowerCase();return CNC_STD.find(o=>o.n.toLowerCase()===k||o.c.toLowerCase()===k)||null}
function cncCode(c){if(!c)return'';const o=cncStd(c);if(o)return o.c;const g=CNC_GUESS.find(([re])=>re.test(c));return g?g[1]:'OT'}
/** etiqueta para listas: «PROG · Programación» */
const cncLabel=c=>{const o=cncStd(c);return o?o.c+' · '+o.n:c};
const cncTip=c=>{const o=cncStd(c);return o?o.d.join(' '):''};
/* campos de meta/project que solo cambia el administrador (SEG-01; los mismos en firebase/firestore.rules) */
const META_ADM=['refWeek','refDate','propCutDow','propCutHH','frzCutDow','frzCutHH','planCutHH','closeCutHH','engCutHH','rstHasta','finObra'];
const P_DEF={refWeek:58,refDate:'2026-09-28',cnc:CNC_STD.map(o=>o.n),restrTypes:[],templates:[],propCutDow:6,propCutHH:'13:00',planCutHH:'21:00',closeCutHH:'17:00',engCutHH:'21:00'};let P_SRC=null,P_VAL=P_DEF;
/* siempre con los datos mínimos (un proyecto nuevo puede tener meta/project a medias) */
const P=()=>{const s=S.meta.get('project');if(s!==P_SRC){P_SRC=s;P_VAL=s?{...P_DEF,...s}:P_DEF;if(!P_VAL.refDate||!P_VAL.refWeek)P_VAL={...P_VAL,refDate:P_VAL.refDate||P_DEF.refDate,refWeek:P_VAL.refWeek||P_DEF.refWeek}}return P_VAL};
/* imputabilidad de la causa al subcontratista: editable en Configuración; por defecto según el nombre */
const IMP_NO=/previa|dise[nñ]o|informaci|clima|lluvia|client|supervis|programaci|permis|interferencia/i;
function cncImp(c){const m=P().cncImp||{};if(c&&m[c]!=null)return!!m[c];if(!c)return true;const o=cncStd(c);if(o)return o.i;return!IMP_NO.test(c)}
function impOf(rc){if(!rc||!rc.status||rc.status==='ok')return null;return rc.imp!=null?!!rc.imp:cncImp(rc.cnc)}
const pscOf=o=>{const den=o.ver-(o.nimp||0);return den>0?o.ok/den:null};
const weekStart=n=>addD(P().refDate,(n-P().refWeek)*7);
const weekOf=s=>P().refWeek+Math.floor((pd(s)-pd(P().refDate))/864e5/7);
const weekDays=n=>{const a=weekStart(n);return[0,1,2,3,4,5].map(i=>addD(a,i))};
const curWeek=()=>weekOf(addD(todayIso(),1));
const winDays=()=>{const o=[];for(let w=U.week;w<U.week+U.win;w++)weekDays(w).forEach((d,i)=>o.push({d,w,i}));return o};
/* SC archivado (C-28/DAT-01, oct 2026): «×» en Configuración lo manda a la Papelera (ARCH.con); sale de las listas para elegir
   (S.con), pero conOf/conHas lo siguen resolviendo para el historial (semanas congeladas, Campo, restricciones…) */
const conOf=id=>S.con.get(id)||ARCH.con.get(id)||{name:'—',color:'#9AA0A6'};
const conHas=id=>!!id&&(S.con.has(id)||ARCH.con.has(id));
/* «Sin asignar» (oct 2026, pedido del dueño): «POR DEFINIR» no es un subcontratista, es que todavía no se sabe quién
   hará el trabajo. Marcado con `tbd` en Configuración › Subcontratistas, se programa y se ve como siempre, pero queda
   fuera de todo lo que mide a un SC (PPC por subcontratista, rankings y avance del Tablero): no se le puede exigir
   cumplimiento a nadie. En su lugar, el Tablero avisa cuánto trabajo sigue sin dueño. */
const scTBD=id=>!!(S.con.get(id)||ARCH.con.get(id)||{}).tbd;
const scReal=id=>!!id&&!scTBD(id);
const r2=v=>Math.round((+v||0)*100)/100;
const hasM=x=>typeof x.metrado==='number'&&x.metrado>0;
const progSum=x=>r2(Object.values(x.qty||{}).reduce((s,v)=>s+(+v||0),0));
const fq=v=>{v=r2(v);if(Math.abs(v)>=10000)return(Math.round(v/100)/10)+'k';if(Math.abs(v)>=1000)return String(Math.round(v));return String(v)};
/* reprogramación de lo no cumplido: última falla antes de 'upTo' que aún no tiene un día posterior */
function failInfo(x,upTo,back=10){const rt=recOf(upTo,x.id);if(rt&&rt.status==='ok'&&rt.late)return null;let f=null;for(let d=addD(upTo,-1);d>=addD(upTo,-back);d=addD(d,-1)){const r=recOf(d,x.id);if(!r)continue;if(r.status==='ok')return null;f={d,r};break}
  if(!f||(x.days||[]).some(d=>d>f.d)||x.noRep===f.d)return null;const dn=DONE.get(x.id);if(dn&&dn>=f.d)return null;return f}
function repSaldo(x,fd){if(!hasM(x))return null;const r=recOf(fd,x.id);const prog=r&&r.prog!=null?r.prog:(x.qty||{})[fd];if(prog==null)return null;const rem=r2(prog-(+(r&&r.exec)||0));return rem>0?rem:prog}
function reprogAct(aid,d,fd,after){const x=S.act.get(aid);if(!x||!canWrite)return;let nx={...x,days:[...new Set([...(x.days||[]),d])].sort()};
  /* el saldo pasa al día nuevo y el día fallido queda con lo ejecutado (0 si no se hizo nada): el metrado no se duplica.
     El compromiso original sigue en el registro diario (prog) y en la semana congelada */
  const sal=repSaldo(x,fd);if(sal!=null){const r=recOf(fd,aid);const ex=r&&r.exec!=null?+r.exec||0:0;const q={...(nx.qty||{})};if(fd&&q[fd]!=null)q[fd]=r2(Math.min(ex,+q[fd]));q[d]=r2((+q[d]||0)+sal);nx={...nx,qty:q}}
  /* si estaba marcada terminada antes del día nuevo, se reabre: si no, el día reprogramado saldría «liberado» (rayado) y no contaría */
  const dn=DONE.get(aid);const reo=!!(dn&&d>dn&&canDaily);
  /* true = se aplicó; false = el día está cerrado (lockGuard lo rechazó): no se reabre nada (auditoría LOG-01) */
  return apply([op('acts',aid,nx)],`Reprogramada para el ${DOWN[(pd(d).getUTCDay()+6)%7].toLowerCase()} ${fmtD(d)}${sal!=null?` (${fq(sal)} ${x.und||''})`:''}${reo?` · estaba terminada el ${fmtD(dn)}: se reabrió`:''}`,()=>{if(reo)reopenDone(aid,true);if(after)after()})!==false}
function markExec(aid,ed,fd){const x=S.act.get(aid);if(!x||!canDaily)return;const cur=recOf(ed,aid);const late=!(x.days||[]).includes(ed);
  writeDaily(ed,pisoOfAct(aid),{recs:{[aid]:{...baseRec(ed,x,cur),status:'ok',late:late||!!(cur&&cur.late),cnc:'',imp:null,note:(cur&&cur.note)||(late?`Ejecutada sin estar programada${fd?' (no cumplida el '+fmtD(fd)+')':''}`:'')}}});
  toast(`“${x.name}” registrada como ejecutada el ${fmtD(ed)}`)}
function execPop(btn,aid,fd){const t0=todayIso();openPop(btn,`<div class="ph">¿Qué día se ejecutó?</div><div class="qrow"><input type="date" id="exdt" min="${fd}" max="${t0}" value="${t0}"></div><button data-do="ok" class="pri">Marcar como ejecutada</button><button data-do="no">Cancelar</button>`,
  {no:()=>{},ok:()=>{const v=($('#exdt')||{}).value;if(!v){toast('Elige la fecha.');return}if(v<=fd||v>t0){toast('La fecha debe ser posterior al día no cumplido y no futura.');return}markExec(aid,v,fd)}})}
function dismissRep(aid,fd){const x=S.act.get(aid);if(x&&canWrite)apply([op('acts',aid,{...x,noRep:fd})],'Quitada de “sin reprogramar”')}
function withQty(x,d,v){const q={...(x.qty||{})};const days=new Set(x.days||[]);if(v!=null&&v>0){q[d]=r2(v);days.add(d)}else{delete q[d];days.delete(d)}return{...x,qty:q,days:[...days].sort()}}
function actStats(a){const ds=(a.days||[]).slice().sort();return{n:ds.length,ini:ds[0]||'',fin:ds[ds.length-1]||''}}
const GRP_AREA=/dise[nñ]o|plano|informaci|rfi|permis|contrat|compra|log[ií]st|adquisi|calidad|ssoma|cliente|supervis|aprobaci|ingenier|\bot\b|presupuest|administr/i;
const restrAreasL=()=>{const a=P().restrAreas;return a&&a.length?a:['OT','Ingeniería','Logística','Calidad','SSOMA','Planificación','Cliente / Supervisión','Administración']};
const typeGrp=t=>{const m=P().restrGrp||{};return t in m?m[t]:(GRP_AREA.test(t||'')?'area':'campo')};
const grpOf=r=>r.grp||typeGrp(r.type);
const GRPN={campo:'Operativa de campo',area:'Otras áreas'};
/* restricciones pendientes por actividad: índice que se rehace solo cuando cambian los datos (DV) */
let RPK=-1,RPM=new Map();
const restrPend=aid=>{if(RPK!==DV){RPK=DV;RPM=new Map();for(const r of S.res.values())if(r.actId&&r.status!=='lib'){const L=RPM.get(r.actId);if(L)L.push(r);else RPM.set(r.actId,[r])}}return RPM.get(aid)||[]};
const rTxt=r=>`${GRPN[grpOf(r)]}${grpOf(r)==='area'&&r.area?' · '+r.area:''} — ${r.type||'Restricción'}${r.desc?': '+r.desc:''}${r.resp?' (resp. '+r.resp+')':''}`;
const doneOf=x=>DONE.get(x.id)||null;
const libDay=(x,d)=>{const dn=DONE.get(x.id);return!!(dn&&d>dn&&(x.days||[]).includes(d))};
const schedOn=(x,d)=>(x.days||[]).includes(d)&&!libDay(x,d);
/* «Terminada» pide confirmar (oct 2026): un error aquí libera los días que faltan; en la Matriz queda por validar */
const DONE_TXT='Revisa que no falte nada en el ambiente (por ejemplo, una luminaria). Se liberan los días que le quedan en el lookahead; en la Matriz queda como aviso para que un ingeniero lo confirme (el estado de la obra lo dice la Matriz).';
async function askDone(aid,d){const x=S.act.get(aid);if(!x||!canDaily)return false;const a=S.amb.get(x.ambId);
  const ok=await uiAsk({title:`¿«${x.name}» está terminada en todo el ambiente${a?' '+a.code:''}?`,text:DONE_TXT,ok:'Sí, terminada',tone:'ok'});if(ok){markDone(aid,d);await doneGuard(aid,d)}return!!ok}
/* C-09 (tanda 1, resguardo): al marcar «Terminada» (Campo, En obra, Plan diario) una actividad que ya está en un plan diario publicado
   (dplan) de un día posterior, se avisa y se ofrece sacarla de ese plan como «No va · terminada»: pdz kind:'nova' con id fijo
   nv_<fecha>_<actId>, sin reprogramar, causa no imputable (fin:true). Decidida antes de ese día, no cuenta en el PPC diario (nvRec 'out')
   y el servidor no le registra «Sin cierre». Quien marca decide; sacarla la puede quien publica el plan del piso (administrador o
   editor responsable, reglas de pdz); a los demás solo se les avisa. */
async function doneGuard(aid,d){const x=S.act.get(aid);if(!x||!db)return;const pid=pisoOfAct(aid);const L=[];
  for(const[k,v]of DPL){if(!v||!v.ids||!(aid in v.ids))continue;const dd=v.date||k.slice(0,10);if(dd>d&&(v.pisoId||k.slice(11))===pid)L.push(dd)}
  if(!L.length)return;L.sort();const fl=L.map(fmtD).join(', ');
  if(!(canWrite&&typeof isPisoResp==='function'&&isPisoResp(pid))){toast(`«${x.name}» sigue en el plan publicado del ${fl}: avisa al ingeniero de producción del piso para sacarla como «No va · terminada».`);return}
  const ok=await uiAsk({title:'¿Sacarla del plan ya publicado?',text:`«${x.name}» está en el plan diario publicado del ${fl}. Si ya está terminada, sácala de ese plan como «No va · terminada»: no se le pide cierre ese día y no cuenta en el PPC diario (no es imputable al SC).`,ok:'Sí, sacarla del plan',cancel:'Dejarla',tone:'warn'});
  if(!ok)return;const cnc=(P().cnc||[]).find(c=>cncCode(c)==='PROG')||'Programación';let n=0;
  for(const dd of L){const ref=fcol('pdz').doc('nv_'+dd+'_'+aid);
    try{const w=await db.runTransaction(async tx=>{const s0=await tx.get(ref);if(s0.exists&&!(s0.data()||{}).arch)return false;
        tx.set(ref,{date:dd,pisoId:pid,sc:x.sc||'',kind:'nova',actId:aid,ambId:x.ambId||'',motivo:`Terminada el ${fmtD(d)}`,repTo:'',fin:true,cnc,imp:false,eng:true,by:me.email,byName:me.name||me.email,ts:NOW()});return true});if(w)n++}
    catch(e){toast('No se pudo sacar del plan del '+fmtD(dd)+': '+(e.code==='permission-denied'?'solo el responsable del piso o el administrador.':(e.code||e.message)));return}}
  toast(n?`«${x.name}» salió del plan del ${fl} (No va · terminada).`:'Ya estaba fuera de ese plan.')}
function markDone(aid,d,keepR){if(typeof cliTabOn==='function'&&cliTabOn())return;const x=S.act.get(aid);if(!x||!canDaily)return;const cur=DAY.get(dayId(d,pisoOfAct(aid)))?.recs?.[aid]||null;
  const left=(x.days||[]).filter(y=>y>d).length;
  /* las marcas de «terminada» anteriores a la reapertura siguen sin contar: solo se baja la reapertura si la nueva fecha es anterior */
  if(!keepR&&REOP.has(aid)&&d<=REOP.get(aid)){const nr=addD(d,-1);REOP.set(aid,nr);didxWrite(pisoOfAct(aid),{[aid]:nr},'r')}
  writeDaily(d,pisoOfAct(aid),{recs:{[aid]:{...baseRec(d,x,cur&&cur.status?cur:null),status:(cur&&cur.status)||'ok',done:true,note:(cur&&cur.note)||''}}});
  toast(`“${x.name}” terminada el ${fmtD(d)}${left?` · se liberan ${left} día${left>1?'s':''} programado${left>1?'s':''}`:''}`)}
/** fechas en que alguna fuente (índice o registro diario) la marca terminada (el cierre del capataz/SC ya no: tanda 1) */
function doneDates(aid){const o=[];const a=DIDX.get(aid);if(a)o.push(a);for(const doc of DAY.values()){const r=doc.recs&&doc.recs[aid];if(r&&r.done)o.push(doc.date)}
  return o}
/** Reabre una actividad marcada terminada: sus días siguientes vuelven a contar. Lo puede hacer quien registra el avance
 *  (administrador, editor o campo) y queda registrado como reapertura, para que ni el cierre del capataz la vuelva a terminar. */
function reopenDone(aid,quiet){if(typeof cliTabOn==='function'&&cliTabOn())return;const x=S.act.get(aid);if(!x||!canDaily)return;const dn=DONE.get(aid);
  const ds=doneDates(aid);const upto=ds.length?ds.reduce((m,d)=>d>m?d:m):dn;const pid=pisoOfAct(aid);const prevR=REOP.get(aid)||null;
  if(upto){REOP.set(aid,upto);didxWrite(pid,{[aid]:upto},'r')}
  if(DIDX.has(aid)){DIDX.delete(aid);didxWrite(pid,{[aid]:null})}
  /* tanda 1: un día ya cerrado (Cierre del ingeniero) no se reescribe; la reapertura (doneidx r) ya anula esa «terminada» */
  for(const doc of DAY.values()){const r=doc.recs&&doc.recs[aid];if(r&&r.done&&!dayShut(doc.date))writeDaily(doc.date,doc.pisoId,{recs:{[aid]:{...r,done:false}}})}
  doneRebuild();requestRender();
  if(!quiet)toast(`“${x.name}” reabierta: puedes seguir programándola`,dn?'Deshacer':'',dn?()=>{/* deshacer: vuelve la reapertura que había antes (o ninguna) */if(prevR){REOP.set(aid,prevR);didxWrite(pid,{[aid]:prevR},'r')}else{REOP.delete(aid);didxWrite(pid,{[aid]:null},'r')}markDone(aid,dn,true)}:null)}
function pendRestr(){const m=new Map();for(const r of S.res.values())if(r.status!=='lib'&&r.actId){m.set(r.actId,(m.get(r.actId)||0)+1)}return m}

/* ---------- escritura con cola por documento ---------- */
let pending=0,lastErr=null;const chains={};
let SESS=0,SNAPPD=false;const SNAPBAD=new Map();/* suscripciones caídas que se están reintentando: clave → {n: intentos, t: temporizador} (snapFail) */
function setStatus(){const el=$('#status');el.classList.toggle('busy',pending>0||SNAPBAD.size>0);el.classList.toggle('err',!!lastErr||!db);
  const off=navigator.onLine===false;el.classList.toggle('err',!!lastErr||!db||off);
  el.lastElementChild.textContent=!db?'Sin conexión':off?(pending?'Sin internet · '+pending+' cambio(s) por subir':'Sin internet'):lastErr?lastErr:pending>0?'Guardando…':SNAPBAD.size?'Datos desactualizados · reintentando…':(typeof PM==='function'&&PM()?'Modo propuesta · guardado':canWrite||canDaily||(me&&['capataz','sc','area','veedor','tcap','tasis'].includes(me.role))?'Guardado':'Solo lectura')}
addEventListener('online',()=>{lastErr=null;setStatus()});addEventListener('offline',()=>setStatus());
function strip(o){const c={...o};delete c.id;return c}
/* los días de una actividad se guardan con arrayUnion/arrayRemove (fsDiff): al leerlos se dejan ordenados y sin repetir */
function actNorm(o){const ds=o&&o.days;if(Array.isArray(ds))for(let i=1;i<ds.length;i++)if(!(ds[i-1]<ds[i])){o.days=[...new Set(ds)].sort();break}return o}
async function dbCall(fn){try{return await fn()}catch(e){if(e&&e.code==='unavailable'){await new Promise(r=>setTimeout(r,400+Math.random()*700));return await fn()}throw e}}
let DV=0; /* sube con cada cambio de datos (para cachés) */
/* Escrituras al SDK al instante (auditoría C1, oct 2026): cada cambio se entrega a Firestore en el mismo momento, sin esperar
   a que el servidor confirme el anterior del mismo documento. Firestore respeta el orden de las escrituras de este equipo y,
   sin señal, las guarda en su cola local (IndexedDB): si se cierra o recarga la página, salen al volver a abrirla.
   Antes cada escritura esperaba la confirmación de la anterior: sin señal, la segunda en adelante solo vivía en la memoria de
   la página y se perdía al cerrarla. Lo que queda por documento es solo contabilidad (pendientes, barra, errores).
   QK: durante QKMS ms después de escribir, una foto de la base para ese documento pudo armarse antes de la escritura (vieja):
   no pisa la local; se guarda la última que llegó y se aplica al vencer el plazo (qkFlush), así nunca queda algo viejo pegado. */
const QK={};const QKMS=1500;
function qkMark(col,id){const k=COLS[col];if(!k)return;const key=col+'/'+id;const o=QK[key]||(QK[key]={col,id,has:false,v:null,t:0});clearTimeout(o.t);o.t=setTimeout(()=>qkFlush(key),QKMS)}
/** ¿la foto que llega para col/id debe esperar? (hay una escritura propia reciente): se guarda la última (v = datos o null si ya no está) */
function qkHold(col,id,v){const o=QK[col+'/'+id];if(!o)return false;o.has=true;o.v=v;return true}
function qkFlush(key){const o=QK[key];if(!o)return;delete QK[key];if(!o.has)return;const k=COLS[o.col];const ov=k==='act'&&S.act&&S.act._cli&&typeof cliBaseSet==='function';const src=ov?actInt():S[k];const cur=src.get(o.id)||(ARCH[k]&&ARCH[k].get(o.id))||null;
  if(canon(cur)===canon(o.v))return;
  /* con la capa del cliente puesta (pestaña Cliente), lo que llega va al lookahead interno, nunca a la capa */
  if(ov){const nb=new Map(src);if(ARCH[k])ARCH[k]=new Map(ARCH[k]);const AR=ARCH[k];if(!o.v){nb.delete(o.id);if(AR)AR.delete(o.id)}else if(o.v.arch&&AR){nb.delete(o.id);AR.set(o.id,o.v)}else{if(AR)AR.delete(o.id);nb.set(o.id,o.v)}cliBaseSet(nb)}
  else if(k==='act'&&S.act&&S.act._pm&&ACT_OFF){S.act=new Map(ACT_OFF);if(ARCH[k])ARCH[k]=new Map(ARCH[k]);colSet(k,o.id,o.v);ACT_OFF=S.act;pmSync()}
  else{S[k]=new Map(S[k]);if(ARCH[k])ARCH[k]=new Map(ARCH[k]);colSet(k,o.id,o.v)}DV++;if(ready)requestRender()}
/** pone (o quita, v=null) un documento en S/ARCH según su archivo */
function colSet(k,id,v){const AR=ARCH[k];if(!v){S[k].delete(id);if(AR)AR.delete(id);return}if(v.arch&&AR){S[k].delete(id);AR.set(id,v)}else{if(AR)AR.delete(id);S[k].set(id,v)}}
/* para la carga entera de una colección (primera foto): lo que tiene escritura propia reciente se queda con la versión local */
function keepQueued(col,mp){const k=COLS[col];if(!k)return;const pre=col+'/';const src=k==='act'&&typeof actInt==='function'?actInt():S[k];for(const key in QK){if(!key.startsWith(pre))continue;const id=key.slice(pre.length);qkHold(col,id,mp.get(id)||null);const cur=src.get(id)||(ARCH[k]&&ARCH[k].get(id));if(cur)mp.set(id,cur);else mp.delete(id)}}
/* último contenido completo que este equipo escribió en cada documento (solo mientras hay escrituras sin confirmar):
   si el servidor dice que el documento ya no existe (not-found), se vuelve a crear con lo último, no con una versión intermedia */
const WLAST={};
/** entrega la escritura al SDK en este mismo instante; un error de validación inmediato se trata como rechazo */
function fsNow(fn){try{return Promise.resolve(fn())}catch(e){return Promise.reject(e)}}
function put(col,id,data){DV++;const scR=col==='restr'&&typeof SCK==='function'&&(SCK()||AREA());
  /* pestaña Cliente: todo va a la capa del cliente (cliente.js), nunca al lookahead interno */
  if(!scR&&typeof cliPut==='function'&&cliPut(col,id,data))return Promise.resolve();
  if(!scR&&typeof propPut==='function'&&propPut(col,id,data))return Promise.resolve();
  const k=COLS[col];const prev=getDoc(col,id);
  /* SEG-01: lo de Configuración › Proyecto reservado al administrador queda como está en la base cuando guarda un editor
     (P() lo completa con valores por defecto que el documento quizá no tiene, y las reglas rechazarían toda la escritura) */
  if(col==='meta'&&id==='project'&&data&&!isAdmin){data={...data};for(const f of META_ADM){if(prev&&f in prev)data[f]=prev[f];else delete data[f]}}
  colSet(k,id,data?{...clone(data),id}:null);
  if(!db||(!canWrite&&!scR))return Promise.resolve();
  const body=data?strip(clone(data)):null;const args=body&&prev?fsDiff(strip(prev),body,col):null;
  if(args&&!args.length)return Promise.resolve();
  const key=col+'/'+id;const ref=fcol(col).doc(id);qkMark(col,id);const w=WLAST[key]||(WLAST[key]={n:0,b:null});const my=++w.n;w.b=body;
  /* mover días (args.then): quitar y agregar van en UN lote (batch), en ese orden: el documento nunca existe «con el día quitado y el
     nuevo sin poner», ni en este equipo ni en el de los demás. Antes eran dos escrituras sueltas y, al mover muchas actividades a la vez
     (correr el tren, mover en bloque), la foto intermedia llegaba pasado el plazo de QK y las celdas parpadeaban una por una (07-12-2026). */
  const p=!body?fsNow(()=>ref.delete()):args?fsNow(()=>{if(!args.then)return ref.update(...args);const b=db.batch();b.update(ref,...args);b.update(ref,...args.then);return b.commit()}):fsNow(()=>ref.set(body));
  return bgWrite(p.catch(e=>{const c=e&&e.code;const last=WLAST[key]&&WLAST[key].b;
      /* el documento no existe en el servidor (lo borraron) o un fallo de red raro: se reescribe entero con lo último de este equipo */
      if((c==='not-found'||c==='unavailable')&&last)return fsNow(()=>ref.set(last));throw e})
    .finally(()=>{const o=WLAST[key];if(o&&o.n===my)delete WLAST[key]}));
}
function fsArgs(partial){const a=[];for(const[k,v]of Object.entries(partial)){if(v&&typeof v==='object'&&!Array.isArray(v))for(const[k2,v2]of Object.entries(v))a.push(new firebase.firestore.FieldPath(k,k2),v2);else a.push(k,v)}return a}
function patch(col,id,partial,localApply){
  if(localApply)localApply();
  if(!db||!canWrite)return;
  qkMark(col,id);bgWrite(fsNow(()=>fcol(col).doc(id).update(...fsArgs(partial))));
}
function handleWriteErr(e){const c=e&&e.code;
  /* tanda 1: el registro de un día ya cerrado (Cierre del ingeniero) no se guardó: la página vuelve a lo que tiene la base */
  if(e&&e.shut){lastErr='Día cerrado';toast(`No se guardó: ${shutMsg(e.shut)} Lo que marcaste sin señal llegó tarde.`);if(typeof requestRender==='function')requestRender()}
  else if(c==='permission-denied'&&typeof AREA==='function'&&AREA()){lastErr='Sin permiso';toast('No se pudo guardar: solo puedes registrar y resolver las restricciones de '+(me.area||'tu área')+'.')}
  else if(c==='permission-denied'&&typeof SCK==='function'&&SCK()&&U.tab==='restr'){lastErr='Sin permiso';toast('No se pudo guardar la restricción: solo puedes crear o cambiar las tuyas, de actividades de tu partida y sin liberar.')}
  /* un rechazo suelto no quita la edición de toda la sesión (antes dejaba todo en solo lectura por un solo documento):
     si el rol de verdad cambió, lo corrige la suscripción a members (startSession) */
  else if(c==='permission-denied'){lastErr='Sin permiso';toast('No se pudo guardar este cambio (permiso). Recarga la página; si sigue, revisa tu rol.')}
  else if(c==='resource-exhausted'){lastErr='Cuota diaria agotada';toast('Se alcanzó el límite diario del plan gratuito de Firebase. Los cambios se guardarán cuando se renueve la cuota.')}
  else{lastErr='Error al guardar';toast('No se pudo guardar un cambio ('+(c||'error')+'). Revisa tu conexión y vuelve a intentarlo.')}
  setStatus();
}
/* escritura suelta, fuera de la cola por documento (historial, índice de terminadas, responsables, registro del día cerrado):
   no frena nada, pero cuenta en «Guardando…» y, si falla, se ve en la barra como cualquier otra */
function bgWrite(p){pending++;setStatus();return Promise.resolve(p).then(()=>{lastErr=null},e=>handleWriteErr(e)).finally(()=>{pending--;setStatus()})}

/* ---------- suscripciones que se reabren solas ----------
   Un onSnapshot que falla (señal, cuota, permiso) queda cerrado para siempre: se vuelve a abrir con espera creciente
   (2 s, 5 s, 15 s y luego cada 30 s) y mientras tanto la barra dice «Datos desactualizados · reintentando…».
   Sin avisos repetidos: solo uno si es falta de permiso. */
function snapFail(key,err,reopen){const o=SNAPBAD.get(key)||{n:0,t:0};clearTimeout(o.t);const w=[2e3,5e3,15e3,3e4][Math.min(o.n,3)];o.n++;const tk=SESS;
  o.t=setTimeout(()=>{if(tk!==SESS||!db)return;try{reopen()}catch(e){console.error(e)}},w);SNAPBAD.set(key,o);
  if(o.n===1)console.warn('LPS: se cayó la suscripción «'+key+'» ('+(err&&err.code||err)+'); se reintenta sola');
  if(err&&err.code==='permission-denied'&&!SNAPPD){SNAPPD=true;toast('Tu cuenta no tiene acceso a parte de los datos. Si sigue, pide acceso al administrador.')}
  setStatus()}
function snapOk(key){const o=SNAPBAD.get(key);if(!o)return;clearTimeout(o.t);SNAPBAD.delete(key);setStatus()}
/* ---- lectura por partida del subcontratista (SEG-05, paso 1; ver docs/ia/seg05-paso2.md) ----
   El SC (rol `sc`) pide solo lo de SU partida en nprog, lhphist, mcatp y mlog: una consulta por partida (me.scs) con
   where('sc','==',s) delante de los demás filtros (`more(q,s)`). Así funciona con las reglas de hoy y con las del paso 2
   (que solo dejan leer al SC documentos con sc en scsOf()). Si falta el índice compuesto (failed-precondition, índice en
   construcción) se repite con solo where('sc','==',s), que no necesita índice, y el resto lo filtra la página (`keep`).
   Ninguna de estas colecciones está en COLS: no frenan el arranque («Conectando…»). Sin partidas responde al momento con []. */
const scList=()=>(me&&Array.isArray(me.scs)?me.scs:[]).filter(Boolean);
/** suscripción por partida: cb(docs juntos de todas las partidas, foto que llegó o null); onErr(err) si una se cae */
function scSubs(col,more,keep,cb,onErr){const scs=scList();const got=new Map(),offs=new Map();let dead=false;
  if(!scs.length){setTimeout(()=>{if(!dead)cb([],null)},0);return()=>{dead=true}}
  const emit=sn=>{if(dead)return;const L=[];for(const s of scs)L.push(...(got.get(s)||[]));cb(L,sn)};
  const open=(s,plain)=>{let q=fcol(col).where('sc','==',s);if(!plain&&more)q=more(q,s);
    offs.set(s,q.onSnapshot(sn=>{got.set(s,sn.docs.map(d=>({...d.data(),id:d.id})).filter(x=>!plain||!keep||keep(x,s)));emit(sn)},
      err=>{if(dead)return;if(!plain&&more&&err&&err.code==='failed-precondition'){console.warn('LPS: falta el índice de «'+col+'» por partida; se lee toda la partida y se filtra aquí');open(s,true);return}if(onErr)onErr(err)}))};
  scs.forEach(s=>open(s,false));
  return()=>{dead=true;offs.forEach(f=>{try{f()}catch(e){}});offs.clear()}}
/** lectura suelta por partida (mismas reglas que scSubs): devuelve los documentos juntos */
async function scGet(col,more,keep){const out=[];
  for(const s of scList()){let sn;try{sn=await(more?more(fcol(col).where('sc','==',s),s):fcol(col).where('sc','==',s)).get();sn.docs.forEach(d=>out.push({...d.data(),id:d.id}))}
    catch(err){if(!(more&&err&&err.code==='failed-precondition'))throw err;
      sn=await fcol(col).where('sc','==',s).get();sn.docs.forEach(d=>{const x={...d.data(),id:d.id};if(!keep||keep(x,s))out.push(x)})}}
  return out}
function snapReset(){SESS++;for(const o of SNAPBAD.values())clearTimeout(o.t);SNAPBAD.clear();SNAPPD=false}

/* ---------- deshacer / rehacer ---------- */
const undoS=[],redoS=[];
const op=(col,id,after)=>({col,id,before:clone(getDoc(col,id)),after:after?clone(after):null});
/* after: se llama cuando el cambio se aplica de verdad (al momento, o después si el administrador confirma un día cerrado) */
function apply(ops,label,after){ops=ops.filter(Boolean);if(!ops.length)return;const CLM=typeof cliTabOn==='function'&&cliTabOn();
  /* pestaña Cliente: solo actividades (lo demás lo rechaza cliPut con aviso; no entra al deshacer) */
  if(CLM){ops=ops.filter(o=>o.col==='acts');if(!ops.length){toast('En la versión cliente solo se cambian las actividades: pisos, sectores y ambientes vienen del lookahead interno.');requestRender();return}}
  if(!CLM&&typeof lockGuard==='function'&&!lockGuard(ops,()=>apply(ops,label,after)))return false;ops.forEach(o=>put(o.col,o.id,o.after));ops.label=label||'';ops.strict=U.tab==='look';if(!CLM&&typeof lhLog==='function')ops.lid=lhLog(ops,label);undoS.push(ops);if(undoS.length>150)undoS.shift();redoS.length=0;updUndo();requestRender();if(label)toast(label,'Deshacer',()=>{if((typeof cliTabOn==='function'&&cliTabOn())!==CLM){toast('Ese cambio es de la otra pestaña (Lookahead / Cliente): vuelve a ella para deshacerlo.');return}undo()});if(!CLM&&typeof mxApplyWarn==='function')mxApplyWarn(ops);if(after)after()}
function canon(o){if(o==null)return'null';if(Array.isArray(o))return'['+o.map(canon).join(',')+']';if(typeof o==='object')return'{'+Object.keys(o).filter(k=>k!=='id').sort().map(k=>JSON.stringify(k)+':'+canon(o[k])).join(',')+'}';return JSON.stringify(o)}
function replay(g,from,to,done){let skipped=0;for(const o of g){const cur=getDoc(o.col,o.id);if(canon(cur)!==canon(o[from])){skipped++;continue}put(o.col,o.id,o[to]);if(done)done.push({col:o.col,id:o.id,before:o[from],after:o[to]})}return skipped}
/* deshacer y rehacer también quedan en el historial (solo lo que de verdad se revirtió), con referencia al cambio original */
function replayLog(g,dn,undoing){if(!dn.length||typeof lhLog!=='function')return;lhLog(dn,(undoing?'Deshacer':'Rehacer')+(g.label?': '+g.label:''),{[undoing?'undo':'redo']:g.lid||''})}
function undo(){if(!canWrite){toast('No puedes deshacer aquí: la edición está bloqueada.');return}const g=undoS.pop();if(!g)return;
  /* oct 2026: una decisión de propuesta que aún se está guardando: se deshace apenas se confirme (antes quedaba la base a medias) */
  if(g.wait&&!g.done){undoS.push(g);g.wait.then(()=>{g.done=true;if(undoS[undoS.length-1]===g)undo()});return}
  /* deshacer tampoco cambia un día ya cerrado (publicado) sin aviso: pasa por el mismo control que cualquier cambio */
  if(typeof lockGuard==='function'&&!lockGuard(g.map(o=>({col:o.col,id:o.id,before:o.after,after:o.before})),()=>undo(),g.strict)){undoS.push(g);return}const dn=[];const sk=replay(g.slice().reverse(),'after','before',dn);if(!(typeof cliTabOn==='function'&&cliTabOn()))replayLog(g,dn,true);redoS.push(g);updUndo();requestRender();
  toast(sk?`Deshecho en parte: ${sk} cambio(s) no se revirtieron porque otra persona los modificó después`:'Cambio deshecho','Rehacer',redo);
  /* una propuesta aceptada vuelve a pendientes al deshacer (propuestas.js) */
  if((g.prop||g.props)&&!sk&&typeof propUndoHook==='function')propUndoHook(g,true)}
function redo(){if(!canWrite)return;const g=redoS.pop();if(!g)return;if(typeof lockGuard==='function'&&!lockGuard(g,()=>redo(),g.strict)){redoS.push(g);return}const dn=[];const sk=replay(g,'before','after',dn);if(!(typeof cliTabOn==='function'&&cliTabOn()))replayLog(g,dn,false);undoS.push(g);updUndo();requestRender();if(sk)toast(`${sk} cambio(s) no se rehicieron porque otra persona los modificó`);if((g.prop||g.props)&&!sk&&typeof propUndoHook==='function')propUndoHook(g,false)}
function updUndo(){$('#bundo').disabled=!undoS.length||!canWrite;$('#bredo').disabled=!redoS.length||!canWrite}

/* ---------- toast & popover ---------- */
let tT;
/* Ventana de confirmación propia (reemplaza confirm/prompt del navegador). Devuelve una promesa:
   true/false, o el texto escrito si lleva `input` (null si cancela).
   uiAsk({title, text, html, list:[...], note, ok:'Aceptar', cancel:'Cancelar', tone:'info'|'warn'|'danger'|'ok', input:{label, value, placeholder, required}}) */
let UASK=null;
function uiAsk(o){o=typeof o==='string'?{text:o}:o||{};
  /* pruebas automáticas (window.__uiAskNative, lo pone el Firebase falso): se usa el diálogo del navegador para que Playwright lo conteste */
  if(window.__uiAskNative&&!window.__uiAskReal){const msg=[o.title,o.text,o.html&&o.html.replace(/<[^>]+>/g,''),(o.list||[]).filter(Boolean).map(x=>'· '+x).join('\n'),o.note,o.input&&o.input.label].filter(Boolean).join('\n\n');
    if(o.input){const v=prompt(msg,o.input.value||'');return Promise.resolve(v==null?null:v.trim())}return Promise.resolve(confirm(msg))}
  if(UASK)UASK.done(o.input?null:false);
  return new Promise(res=>{const el=document.createElement('div');el.className='uask';el.id='uask';
    const tone=o.tone||'info';const ico={info:'i',warn:'!',danger:'!',ok:'✓'}[tone]||'i';
    const inp=o.input?`<label class="uain"><span>${esc(o.input.label||'')}</span><textarea rows="3" placeholder="${esc(o.input.placeholder||'')}">${esc(o.input.value||'')}</textarea></label>`:'';
    el.innerHTML=`<div class="uac t-${tone}" role="alertdialog" aria-modal="true" aria-labelledby="uat"><div class="uah"><i aria-hidden="true">${ico}</i><b id="uat">${esc(o.title||'¿Confirmas?')}</b></div>
      ${o.text?`<div class="uat">${esc(o.text).replace(/\n/g,'<br>')}</div>`:''}${o.html?`<div class="uat">${o.html}</div>`:''}
      ${o.list&&o.list.length?`<ul class="ual">${o.list.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${o.note?`<div class="uan">${esc(o.note)}</div>`:''}${inp}
      <div class="uab">${o.cancel===false?'':`<button class="ib" data-ua="no">${esc(o.cancel||'Cancelar')}</button>`}<button class="ib pri${tone==='danger'?' bad':''}" data-ua="si">${esc(o.ok||'Aceptar')}</button></div></div>`;
    document.body.appendChild(el);const ta=el.querySelector('textarea');const okB=el.querySelector('[data-ua="si"]');
    const val=()=>ta?ta.value.trim():true;const can=()=>!(o.input&&o.input.required&&!val());
    const sync=()=>{okB.disabled=!can()};sync();if(ta)ta.oninput=sync;
    const done=v=>{if(!UASK||UASK.el!==el)return;UASK=null;document.removeEventListener('keydown',key,true);el.remove();res(v)};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(o.input?null:false)}else if(e.key==='Enter'&&!e.shiftKey&&can()){e.preventDefault();e.stopPropagation();done(val())}};
    document.addEventListener('keydown',key,true);
    el.onclick=e=>{const b=e.target.closest('[data-ua]');if(b){if(b.dataset.ua==='si'){if(can())done(val())}else done(o.input?null:false)}else if(e.target===el)done(o.input?null:false)};
    UASK={el,done};setTimeout(()=>(ta||okB).focus(),30)})}
function toast(msg,btn,fn){const t=$('#toast');t.innerHTML='<span>'+esc(msg)+'</span>'+(btn?'<button type="button">'+esc(btn)+'</button>':'');t.hidden=false;if(btn)t.querySelector('button').onclick=()=>{t.hidden=true;fn()};clearTimeout(tT);tT=setTimeout(()=>t.hidden=true,btn?6500:3200)}
const pop=$('#pop');let popFor=null;
function popPlace(){const anchor=popFor;if(!anchor||pop.hidden)return;const r=anchor.getBoundingClientRect();const w=pop.offsetWidth,h=pop.offsetHeight;
  let x=Math.min(r.left,innerWidth-w-8),y=r.bottom+4;if(y+h>innerHeight-8)y=Math.max(8,r.top-h-4);pop.style.left=Math.max(8,x)+'px';pop.style.top=y+'px'}
/* la ventanita sigue a su botón al desplazar; si el botón sale de la vista (o se redibujó), se cierra */
/* auditoría EJE-07: si la fila se redibujó por datos de otro usuario, el botón es otro elemento: se busca el mismo (por id o data-*) y la
   ventanita se ancla a él; antes, el primer desplazamiento (o el ajuste del navegador al cambiar las filas) la cerraba a mitad de decidir */
function popSel(el){for(const at of el.attributes||[]){if(at.name==='id')return'#'+CSS.escape(at.value);if(at.name.startsWith('data-'))return`${el.tagName}[${at.name}="${CSS.escape(at.value)}"]`}return null}
function popReanchor(a){const own=a&&popSel(a);if(!own)return null;const Q=[own];for(let p=a.parentElement;p;p=p.parentElement){const s=popSel(p);if(s){Q.push(s+' '+own);if(p.id)break}}
  for(const q of Q){let L;try{L=document.querySelectorAll(q)}catch(e){continue}if(L.length===1&&!pop.contains(L[0]))return L[0]}return null}
addEventListener('scroll',e=>{if(pop.hidden||!popFor||(e.target&&e.target.nodeType===1&&pop.contains(e.target)))return;let a=popFor;
  if(!a.isConnected){a=popReanchor(a);if(!a){closePop();return}popFor=a}const r=a.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||(!r.width&&!r.height)){closePop();return}popPlace()},true);
function openPop(anchor,html,handlers){pop.innerHTML=html;pop.hidden=false;popFor=anchor;popPlace();
  pop.onclick=e=>{const b=e.target.closest('button[data-do]');if(!b)return;closePop();handlers[b.dataset.do]&&handlers[b.dataset.do](b.dataset)};
  const f=pop.querySelector('button');f&&f.focus();}
function closePop(){pop.hidden=true;popFor=null}
document.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&e.target!==popFor)closePop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){closePop()}});

/* ---------- render scheduling ---------- */
let rq=false,deferred=false;
function isDirtyFocus(){const a=document.activeElement;return a&&a.classList&&a.classList.contains('ci')&&a.dataset.o!==undefined&&a.value!==a.dataset.o}
/* Mientras alguien elige en una lista desplegable o arrastra sobre un plano, los cambios que llegan de otros usuarios
   esperan: redibujar en ese momento cerraba la lista o borraba el rectángulo que se está dibujando. */
let SEL_T=0,PDOWN=false,dTimer=0,DRAGGING=false;/* DRAGGING: arrastre nativo en curso (Liberaciones › Bandeja) */
/* IMPORTING: mientras se carga un archivo de datos no se redibuja (cada lote recalculaba toda la pantalla); al terminar, un solo dibujo */
let IMPORTING=false;
const uiBusy=()=>{const a=document.activeElement;return IMPORTING||PDOWN||DRAGGING||(PRESS&&performance.now()-PRESS_T<1500)||(!!a&&a.tagName==='SELECT'&&performance.now()-SEL_T<20000)||(!!a&&a.classList&&a.classList.contains('qin'))};/* qin: cantidad del día escribiéndose dentro de la celda del lookahead */
document.addEventListener('pointerdown',e=>{const t=e.target;if(!t||!t.closest)return;if(t.closest('select'))SEL_T=performance.now();if(t.closest('.pv'))PDOWN=true},true);
/* 28-10-2026: seleccionar texto en un campo y soltar el mouse fuera del formulario contaba como clic en el fondo oscuro y lo cerraba
   (el navegador manda el clic al ancestro común). Un clic en un fondo (elemento fijo que cubre la pantalla) solo vale si también empezó ahí. */
{let DN=null;document.addEventListener('pointerdown',e=>{DN=e.target},true);
  document.addEventListener('click',e=>{const t=e.target,d=DN;if(!d||d===t||!t||!t.contains||!t.contains(d))return;
    let fx=false;try{const cs=getComputedStyle(t);if(cs.position==='fixed'){const r=t.getBoundingClientRect();fx=r.width>=innerWidth*.9&&r.height>=innerHeight*.9}}catch(er){}
    if(fx){e.stopImmediatePropagation();e.preventDefault()}},true)}
document.addEventListener('keydown',e=>{if(e.target&&e.target.tagName==='SELECT')SEL_T=performance.now()},true);
/* 11-11-2026: mientras se aprieta un botón o una casilla, el dibujo que pidan los datos que llegan espera a que se suelte: si la vista
   se redibujaba entre el pointerdown y el click, el botón se reemplazaba y el clic se perdía («+ Obrero» o la casilla de Personal no
   respondían). Tope de 1,5 s por si el pointerup no llega (toque largo). */
let PRESS=false,PRESS_T=0;document.addEventListener('pointerdown',e=>{if(e.button)return;PRESS=true;PRESS_T=performance.now()},true);
{const rel=()=>{const p=PDOWN||PRESS;PDOWN=false;if(p)setTimeout(()=>{PRESS=false;flushDeferred()},0)};document.addEventListener('pointerup',rel,true);document.addEventListener('pointercancel',rel,true)}
{const done=e=>{if(e.target&&e.target.tagName==='SELECT'){SEL_T=0;setTimeout(flushDeferred,0)}};document.addEventListener('change',done,true);document.addEventListener('focusout',done,true)}
function requestRender(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;if(paint||isDirtyFocus()||uiBusy()){deferred=true;if(!dTimer)dTimer=setTimeout(()=>{dTimer=0;flushDeferred()},700);return}render()})}
/* auditoría 09/10 (datos reales): lo que llega de otros usuarios (snapshots) redibuja con requestRemoteRender. En las vistas
   pesadas (Plan semanal o Matriz con todos los pisos: 0,5–1 s por dibujo en PC) se agrupa: como mucho un dibujo cada
   5× lo que tardó el último (1–4 s), para que la tablet no quede congelada con cada cambio ajeno. Lo que hace el propio usuario
   sigue usando requestRender (inmediato). */
const RCOST={};let RLAST=0,rrT=0;
function requestRemoteRender(){const c=RCOST[U.tab]||0;if(c<120){requestRender();return}if(rrT)return;
  const gap=Math.min(4000,Math.max(1000,c*5));rrT=setTimeout(()=>{rrT=0;requestRender()},Math.max(0,RLAST+gap-performance.now()))}
/* foto de Firestore (auditoría REN-02): lo escrito en este equipo (hasPendingWrites) se dibuja al momento; lo de otros usuarios
   se agrupa en las vistas pesadas como el resto de las suscripciones. Sin foto (error de la suscripción): al momento.
   La primera foto de una suscripción (todo «added»: recién abierta o reabierta) y la de un solo documento (libm, cli/buf: configuración,
   cambia poco) también van al momento: si no, abrir la Matriz en una vista pesada esperaba 1–4 s a sus datos. */
function snapRender(sn){if(!sn||(sn.metadata&&sn.metadata.hasPendingWrites)||typeof sn.docChanges!=='function'){requestRender();return}
  let first=false;try{const ch=sn.docChanges();first=ch.length===sn.size&&ch.every(c=>c.type==='added')}catch(e){}
  if(first)requestRender();else requestRemoteRender()}
function flushDeferred(){if(deferred){deferred=false;requestRender()}}

/* ---------- conexión ---------- */
function fatal(msg){const l=$('#loading');if(l)l.innerHTML='<b>'+esc(msg)+'</b>';setStatus()}
if(window.LPS_ENV==='pruebas'){document.body.classList.add('env-pruebas');document.title='[PRUEBAS] '+document.title}
async function capJoin(fdb,u){const ref=fcol('members').doc('u_'+u.uid);let m=null;try{m=await ref.get()}catch(e){}
  if(m&&m.exists){clearInv();return true}
  if(!invCode){me=null;pendingMsg='Tu acceso como capataz ya no está activo en este celular. Pide un enlace nuevo al ingeniero.';await auth.signOut();return false}
  let iv=null;try{iv=await fcol('inv').doc(invCode).get()}catch(e){}const d=iv&&iv.exists?iv.data():null;
  const tcap=!!d&&d.role==='tcap';/* invitación del tareo (consorcio): capataz sin partida (docs/ia/tareo.md) */
  if(!d||!d.active||!(d.exp>NOW())||(!tcap&&!(d.scs||[]).length)){clearInv();me=null;pendingMsg='Este enlace ya venció o fue desactivado. Pide uno nuevo al ingeniero.';try{await u.delete()}catch(e){await auth.signOut()}return false}
  let name='';try{name=joinName||localStorage.getItem('lps.jname')||''}catch(e){name=joinName}name=(name||'Capataz').slice(0,60);
  try{await ref.set(tcap?{role:'tcap',name,inv:invCode,added:NOW()}:{role:'capataz',name,scs:d.scs,sc:d.scs[0],inv:invCode,added:NOW()})}catch(err){me=null;pendingMsg='No se pudo registrar ('+(err.code||err.message)+'). Avisa al administrador: puede que falten las reglas nuevas de Firestore.';await auth.signOut();return false}
  clearInv();setTimeout(()=>toast('¡Listo, '+name.split(' ')[0]+(tcap?'! Ya puedes llenar el tareo de tu cuadrilla.':'! Ya puedes reportar el avance de tu partida.')),1500);return true}
/* con poca señal, leer members del servidor puede tardar mucho (quedaba en «Conectando…»): a los 2 s se usa la copia guardada
   en el equipo, si la hay, y se sigue; la suscripción a members (startSession) corrige el rol o cierra la sesión al llegar la del servidor.
   Sin copia guardada se sigue esperando al servidor, como antes. */
/* auditoría REN-04: con la ficha del usuario guardada en el equipo se entra al momento (las suscripciones dan su primera foto desde
   la copia); ya no se esperan hasta 2 s al servidor. Cuando el servidor contesta, si el rol o la partida cambiaron se recarga la página
   para abrir las suscripciones de ese rol (la recarga ya lee la ficha nueva); si lo quitaron o lo desactivaron, memCb cierra la sesión.
   Mientras tanto las reglas de Firestore siguen mandando en lo que se lee y escribe del servidor. */
function memVerify(srv,c){const s0=c.data()||{};srv.then(s=>{if(!me||!s||!s.exists)return;const d=s.data()||{};if(d.off===true)return;
  if(roleSig(d)!==roleSig(s0)){toast('Tu rol cambió. Recargando…');setTimeout(()=>location.reload(),800)}},()=>{})}
async function memFirst(ref){const srv=ref.get({source:'server'});
  try{const c=await ref.get({source:'cache'});if(c&&c.exists){memVerify(srv,c);return c}}catch(e){}
  const r=await Promise.race([srv.then(s=>({s}),e=>({e})),new Promise(ok=>setTimeout(()=>ok({t:true}),2000))]);
  if(r.s)return r.s;
  if(r.t){try{const c=await ref.get({source:'cache'});if(c&&c.exists)return c}catch(e){}
    try{return await srv}catch(e){}}
  try{return await ref.get()}catch(e){return null}}
/* suscripción a una colección entera (COLS de Last Planner, TCOLS del tareo); si se cae, se reabre sola (snapFail) */
function subCol(col,k,lps){let un=null;const key='col:'+col;
  const mk=d=>lps&&col==='acts'?actNorm({...d.data(),id:d.id}):{...d.data(),id:d.id};
  /* fotos incrementales (auditoría C4/L11, oct 2026): la primera foto carga todo; después solo se procesa lo que cambió
     (snap.docChanges()). Con 2000 actividades, cada cambio ya no vuelve a leer y normalizar todas. Los Map se copian (su
     identidad cambia como antes: cachés como cliActs comparan S.act===…), pero los objetos de lo que no cambió son los mismos. */
  const open=()=>{let first=true;un=fcol(col).onSnapshot(snap=>{
      if(first){first=false;const mp=new Map();snap.docs.forEach(d=>mp.set(d.id,mk(d)));if(lps)keepQueued(col,mp);setColData(k,mp)}
      else{const ch=snap.docChanges();if(!ch.length){snapOk(key);return}
        const ov=k==='act'&&S.act&&S.act._cli&&typeof cliBaseSet==='function';/* oct 2026: con el SC en modo propuesta, S.act es lo oficial + sus borradores: se actualiza lo oficial (ACT_OFF), no la superposición (antes los borradores quedaban como si fueran oficiales) */const pm=!ov&&k==='act'&&S.act&&S.act._pm&&ACT_OFF;const nk=new Map(ov?actInt():pm?ACT_OFF:S[k]),AR=ARCH[k],na=AR?new Map(AR):null;
        for(const c of ch){const id=c.doc.id;const v=c.type==='removed'?null:mk(c.doc);if(lps&&qkHold(col,id,v))continue;
          nk.delete(id);if(na)na.delete(id);if(v){if(v.arch&&na)na.set(id,v);else nk.set(id,v)}}
        if(ov)cliBaseSet(nk);else if(pm){ACT_OFF=nk;S.act=nk;pmSync()}else S[k]=nk;if(na)ARCH[k]=na;DV++}
      S.loaded[k]=true;snapOk(key);onData()},
    err=>{un=null;snapFail(key,err,open)})};
  open();unsubs.push(()=>{if(un)un();un=null})}
const memOffMsg=d=>d&&d.movTo?'Tu usuario de este celular se pasó a una cuenta con DNI y contraseña: entra con tu DNI y la contraseña que te dio la oficina.':'Tu cuenta está desactivada. Habla con la oficina.';
async function startSession(u,fdb){
  stopSession();
  const anon=!!u.isAnonymous;
  if(anon){me={uid:u.uid,email:'u_'+u.uid,anon:true};if(!(await capJoin(fdb,u)))return}
  else if(invCode){clearInv();setTimeout(()=>toast('Ese enlace es para registrar capataces: ábrelo en el celular del capataz (aquí ya tienes tu sesión).'),2500)}
  if(!anon&&!u.emailVerified){showLogin(`Confirma tu correo: te enviamos un enlace a ${u.email}. Ábrelo y luego pulsa “Ya confirmé mi correo”. Revisa también la carpeta de spam.`,true);return}
  if(!anon)me={uid:u.uid,email:String(u.email||'').toLowerCase()};
  const ref=fcol('members').doc(me.email);let m=await memFirst(ref);
  if((!m||!m.exists)&&isOwnerEmail(me.email)){try{await ref.set({role:'admin',name:me.email.split('@')[0],added:NOW()});m=await ref.get()}catch(e){}}
  if(!m||!m.exists){const em=me.email;me=null;pendingMsg=tCtaEs(em)?`Tu usuario ${em.split('@')[0]} ya no tiene acceso. Habla con la oficina.`:`El correo ${em} todavía no está autorizado. Pide al administrador que te agregue en la pestaña Equipo y vuelve a ingresar.`;await auth.signOut();return}
  /* cuenta desactivada (members.off) o enlace de capataz pasado a una cuenta con DNI (movTo): docs/ia/tareo.md */
  if(m.data().off===true&&!isOwnerEmail(me.email)){const d=m.data();me=null;pendingMsg=memOffMsg(d);if(d.movTo)lcapSet(true);await auth.signOut();return}
  me.rsig=roleSig(m.data());me.realAdmin=m.data().role==='admin'||isOwnerEmail(me.email);const md=vaApply(m.data());me.role=(md.role==='planner'?'lector':md.role)||'lector';/* planner: rol del plan maestro (retirado, oct 2026): ve como lector */me.sc=md.sc||'';me.scs=memScs(md);me.area=md.area||'';me.cli=md.cli===true;me.tpub=md.tpub===true;me.tasis=md.tasis===true;if(me.role!=='capataz')U.tab='hoy';{const ht=location.hash.slice(1);if(['hoy','dash','look','pull','mat','restr','plan','mapa','campo','cap','lib','ind','prod','planos','cfg','team'].includes(ht)){U.tab=ht;U.mod=LPM()}else if(TAR_TABS.includes(ht)){U.tab=ht;U.mod='tar'}}
  /* módulo: el de solo tareo siempre en Tareo; el resto vuelve al último que usó si puede verlo (render() lleva a la pestaña inicial) */
  if(TAR_ONLY())U.mod='tar';else if(!offLps()||!modOk(U.mod))U.mod=LPM();isAdmin=me.role==='admin';canWrite=isAdmin||me.role==='editor';canDaily=canWrite||me.role==='campo';if(location.hash==='#plano')U.tab='mapa';if(me.role==='capataz')U.tab='cap';document.body.classList.toggle('cap-mode',me.role==='capataz');
  db=fdb;hideLogin();if(!TAR_ONLY())modSub();cascoProbe();$('#blogout').hidden=false;$('#tabTeam').hidden=false;
  $('#meBox').textContent=(md.name||me.email)+' · '+(ROLE[me.role]||me.role)+(me.role==='campo'&&me.tasis?' y asistente de tareo':'');
  /* los roles de solo tareo no cargan nada de Last Planner (en el celular pesa y las reglas no se lo permiten) */
  if(!TAR_ONLY()){for(const[col,k]of Object.entries(COLS))subCol(col,k,true);
  ensureDaily(addD(todayIso(),me.role==='capataz'?-7:-14));ensureDoneIdx();if(me.role!=='capataz')ensureLib();}
  if(canTar()&&typeof TCOLS!=='undefined')for(const[col,k]of Object.entries(TCOLS))subCol(col,k,false);
  if(canTar()&&typeof tPrivOk==='function'&&tPrivOk())subCol('tperp','tperp',false);/* AFP e hijos: no los lee el capataz (auditoría 21-10-2026) */
  /* el asistente de tareo necesita la lista del equipo (asignar obreros a capataces) */
  const memQ=canDaily||TASIS()?fcol('members'):fcol('members').doc(me.email);
  const memCb=snap=>{snapOk('members');MEM.clear();let rch=false;(snap.docs||(snap.exists?[snap]:[])).forEach(d=>MEM.set(d.id,d.data()));
    const mine=me&&MEM.get(me.email);
    if(mine){if(mine.name&&mine.name!==me.name){me.name=mine.name;lastPres='';sendPresence(true)}
    if(roleSig(mine)!==me.rsig){const tk=TAR_ONLY()+'|'+canTar()+'|'+TASIS();const sk0=me.role==='sc'?scList().join():'-';me.rsig=roleSig(mine);me.realAdmin=mine.role==='admin'||isOwnerEmail(me.email);const v=vaApply(mine);me.area=v.area||'';me.cli=v.cli===true;me.tpub=v.tpub===true;me.tasis=v.tasis===true;me.role=v.role;
    /* si cambia lo que hay que cargar (solo tareo, ve el Tareo, lista del equipo), se vuelve a abrir con las suscripciones correctas */
    /* SEG-05: las suscripciones del SC van por partida (scSubs): si entra o sale del rol sc, o cambian sus partidas, se reabre todo */
    const sk1=v.role==='sc'?memScs(v).filter(Boolean).join():'-';
    if(tk!==TAR_ONLY()+'|'+canTar()+'|'+TASIS()||sk0!==sk1){toast('Tu rol cambió a '+(ROLE[me.role]||me.role)+'. Recargando…');setTimeout(()=>location.reload(),1200);return}me.sc=v.sc||'';me.scs=memScs(v);isAdmin=me.role==='admin';canWrite=isAdmin||me.role==='editor';canDaily=canWrite||me.role==='campo';$('#meBox').textContent=(mine.name||me.email)+' · '+(ROLE[me.role]||me.role);if(typeof cliStop==='function'&&!canCli())cliStop();gridRows=null;rch=true;if(!VA)toast('Tu rol cambió a '+(ROLE[me.role]||me.role)+'.')}}
    else if(me&&!isOwnerEmail(me.email)){pendingMsg='Tu acceso fue retirado por el administrador.';auth.signOut();return}
    if(mine&&mine.off===true&&me&&!isOwnerEmail(me.email)){pendingMsg=memOffMsg(mine);if(mine.movTo)lcapSet(true);auth.signOut();return}
    /* cambio de rol: al momento; lo demás (nombres, responsables de otros) se agrupa como los otros cambios ajenos (auditoría REN-02) */
    renderWho();if(typeof respSync==='function')respSync();if(ready){if(rch)requestRender();else snapRender(snap)}};
  let memUn=null;const memOpen=()=>{memUn=memQ.onSnapshot(memCb,err=>{memUn=null;snapFail('members',err,memOpen)})};memOpen();unsubs.push(()=>{if(memUn)memUn();memUn=null});
  me.name=md.name||(me.anon?'Capataz':me.email.split('@')[0]);
  if(rtdb&&!TAR_ONLY()){presRef=rtdb.ref('presence/'+me.uid);conRef=rtdb.ref('.info/connected');
    conRef.on('value',s=>{if(s.val()===true&&presRef)presRef.onDisconnect().remove().then(()=>sendPresence(true)).catch(()=>{})});
    presAll=rtdb.ref('presence');presAll.on('value',s=>{PRES.clear();const v=s.val()||{};for(const[k,d]of Object.entries(v))PRES.set(k,d);renderWho();if(U.tab==='team'&&ready&&!isDirtyFocus())requestRender()},()=>{});}
  setStatus();updUndo();
}
const DAY=new Map(),FOTO=new Map(),DONE=new Map(),LIVE=new Map();let liveSub=null,liveFrom=null,liveErr=null;
/* ya llegó la primera foto de los reportes en vivo (la ficha del aviso de detención no dice «sin novedad» antes de tiempo) */
let LIVE_OK=false;
let DONEV=0; /* sube cada vez que se recalcula DONE (para cachés) */
function doneRebuild(){if(typeof withInt==='function'&&S.act&&S.act._cli)return withInt(doneRebuild0);return doneRebuild0()}
function doneRebuild0(){DONEV++;DONE.clear();const R=typeof REOP!=='undefined'?REOP:new Map();const add=(id,d)=>{const z=R.get(id);if(z&&d<=z)return;const c=DONE.get(id);if(!c||d<c)DONE.set(id,d)};
  for(const[a,dt]of DIDX)add(a,dt);for(const doc of DAY.values())for(const[id,r]of Object.entries(doc.recs||{}))if(r&&r.done)add(id,doc.date);
  /* tanda 1 (decisión del dueño): el check «Terminada» del SC/capataz (live.close.done) ya no cuenta como terminada; solo la del ingeniero */}
/** el ingeniero quitó el registro de ese día («Quitar registro»): el cierre del capataz o del SC ya no cuenta, tampoco como terminada */
function recClr(d,aid){const doc=DAY.get(dayId(d,pisoOfAct(aid)));const r=doc&&doc.recs&&doc.recs[aid];return!!(r&&r.clr)}
/** el reporte en vivo es de la partida (y el piso) de su actividad: si no, no cuenta (lo pudo escribir otra partida) */
/* C-30/DAT-04 (oct 2026): se compara con el SC de ESE día, no con el actual de la fila. Si después se pasó la fila a otro SC,
   el cierre sigue contando cuando lv.sc era su SC ese día: el del plan publicado (dplan.who) o, en un día pasado sin plan, el
   propio lv.sc (las reglas solo dejan al capataz/SC escribir con el SC que la actividad tenía en ese momento, liveActOk).
   Ojo: el servidor (aceptarCierres → closesToAccept) aún compara con el SC actual. */
function liveOwn(lv){const x=lv&&((typeof actInt==='function'?actInt():S.act).get(lv.actId)||ARCH.act.get(lv.actId));if(!x)return false;const p=pisoOfAmb(x.ambId);if(lv.pisoId&&p&&p!==lv.pisoId)return false;
  const ls=lv.sc||'';if((x.sc||'')===ls)return true;if(!ls||!lv.date)return false;
  const dp=dplanOf(lv.date,lv.pisoId||p);const w=dp&&dp.who&&dp.who[lv.actId];if(w)return(w.sc||'')===ls;return lv.date<todayIso()}let daySub=null,dayFrom=null,dayErr=null;
function ensureLive(from){if(!db)return;const lim=addD(todayIso(),me&&me.role==='capataz'?-2:-7);const f=from<lim?lim:from;if(liveFrom&&f>=liveFrom)return;if(liveSub)liveSub();liveFrom=f;LIVE_OK=false;
  /* cada inicio/pausa del capataz llega aquí: en el Lookahead solo se redibuja si cambió algo que muestra (los cierres, liveSig) */
  /* includeMetadataChanges: «⏳ sin enviar» (_pend, En obra) se quita cuando el servidor confirma. Una foto que solo cambia eso
     no vuelve a leer los datos ni recalcula las terminadas (C4): solo actualiza _pend de ese documento */
  let first=true;
  liveSub=fcol('live').where('date','>=',f).onSnapshot({includeMetadataChanges:true},sn=>{let data=true;
      if(first){first=false;LIVE.clear();sn.docs.forEach(d=>LIVE.set(d.id,liveDoc(d)));LIVE_OK=true}
      else{const all=sn.docChanges({includeMetadataChanges:true});if(!all.length&&!liveErr){snapOk('live');return}
        const dch=new Set(sn.docChanges().map(c=>c.doc.id));data=dch.size>0;
        for(const c of all){const id=c.doc.id;if(c.type==='removed'){LIVE.delete(id);data=true;continue}
          const cur=LIVE.get(id);if(dch.has(id)||!cur){LIVE.set(id,liveDoc(c.doc));data=true}else{const p=!!(c.doc.metadata&&c.doc.metadata.hasPendingWrites);if(cur._pend!==p)LIVE.set(id,{...cur,_pend:p})}}}
      if(data)doneRebuild();
      const sg=liveSig();const same=sg===LIVE_SIG&&!liveErr;LIVE_SIG=sg;liveErr=null;snapOk('live');if(ready&&!(same&&U.tab==='look'))requestRemoteRender()},
    err=>{liveErr=err&&err.code||'error';liveSub=null;snapFail('live',err,()=>{liveFrom=null;ensureLive(f)});if(ready)requestRender()});
  if(!unsubs.includes(stopLive))unsubs.push(stopLive)}
/* lo que el Lookahead usa de los reportes en vivo: los cierres (estado, terminada, causa, quién) y de quién es el reporte; no inicio/pausa */
let LIVE_SIG=null;
function liveSig(){let s='';for(const[id,lv]of LIVE){const c=lv.close;if(c)s+=id+'|'+(lv.sc||'')+'|'+(lv.pisoId||'')+'|'+(lv.actId||'')+'|'+(lv.photos||[]).length+'|'+JSON.stringify(c)+'\n'}return s}
const liveDoc=d=>({...d.data(),id:d.id,_pend:!!(d.metadata&&d.metadata.hasPendingWrites)});
function stopLive(){if(liveSub)liveSub();liveSub=null;liveFrom=null;LIVE.clear();LIVE_SIG=null;LIVE_OK=false}
let dayP=Promise.resolve();
/* Ventana viva + rangos antiguos (auditoría C8/P8, oct 2026): daily y dplan se escuchan en vivo como mucho desde hace DAYWIN
   días; lo anterior que pida una pantalla (volver semanas atrás) se lee UNA vez con get(), desde el lunes de esa semana hasta
   donde ya hay datos, y se junta en los mismos Map (OLDR guarda desde dónde hay). Antes cada paso hacia atrás reabría la
   suscripción desde una fecha más temprana y volvía a bajar todo. Lo antiguo no se actualiza en vivo (sí lo que escribe este equipo). */
const DAYWIN=21;
const monOf=d=>addD(d,-((pd(d).getUTCDay()+6)%7));
const OLDR={daily:{cov:null,p:Promise.resolve(),gen:0},dplan:{cov:null,p:Promise.resolve(),gen:0}};
let DAYWN=0;const DAYW=new Map();/* registros del día escritos aquí (writeDaily): una lectura antigua que llega después no los pisa */
function oldFetch(col,M,from,to,done){const o=OLDR[col];const a=monOf(from);const top=o.cov&&o.cov<to?o.cov:to;if(a>=top)return o.p;
  const g=o.gen,wn=DAYWN;o.cov=a;
  const p=fcol(col).where('date','>=',a).where('date','<',top).get().then(sn=>{if(g!==o.gen)return;
      for(const d of sn.docs){const v={...d.data(),id:d.id};const cur=M.get(d.id);
        if(col==='daily'&&cur&&(DAYW.get(d.id)||0)>wn)v.recs={...(v.recs||{}),...(cur.recs||{})};M.set(d.id,v)}
      /* sin señal la lectura sale de la copia del equipo (puede estar incompleta): ese rango se vuelve a pedir la próxima vez */
      if(sn.metadata&&sn.metadata.fromCache&&o.cov===a)o.cov=top;done()},
    err=>{if(g===o.gen&&o.cov===a)o.cov=top;console.warn('LPS: no se pudo leer '+col+' anterior al '+top+' ('+(err&&err.code||err)+'); se reintenta al volver a pedirlo')});
  o.p=Promise.all([o.p,p]);return o.p}
function ensureDaily(from){ensureLive(from);ensureDplan(from);if(typeof ensureNP==='function')ensureNP(from);if(!db||(dayFrom&&from>=dayFrom))return dayP;
  /* hacia atrás, la suscripción baja de una vez hasta el tope (DAYWIN): así se reabre como mucho una vez */
  const lim=addD(todayIso(),-DAYWIN);const f=dayFrom||from<lim?lim:from;if(!dayFrom||f<dayFrom)daySubOpen(f);
  if(from>=dayFrom)return dayP;
  oldFetch('daily',DAY,from,dayFrom,()=>{doneRebuild();if(ready)requestRender()});
  return Promise.race([Promise.all([dayP,OLDR.daily.p]),new Promise(r=>setTimeout(r,8000))])}
function daySubOpen(f){if(daySub)daySub();dayFrom=f;let ok;dayP=new Promise(r=>ok=r);setTimeout(()=>ok(),8000);
  let first=true;/* la primera foto carga todo su rango (lo antiguo leído con get() se queda); después solo lo que cambió (C4) */
  daySub=fcol('daily').where('date','>=',f).onSnapshot(sn=>{
      if(first){first=false;for(const[id,v]of DAY)if(!(v&&v.date<f))DAY.delete(id);sn.docs.forEach(d=>DAY.set(d.id,{...d.data(),id:d.id}))}
      else{const ch=sn.docChanges();if(!ch.length){snapOk('daily');ok();return}for(const c of ch){if(c.type==='removed')DAY.delete(c.doc.id);else DAY.set(c.doc.id,{...c.doc.data(),id:c.doc.id})}}
      doneRebuild();dayErr=null;snapOk('daily');ok();if(ready)requestRemoteRender()},
    err=>{dayErr=err&&err.code;daySub=null;snapFail('daily',err,()=>{dayFrom=null;daySubOpen(f)});ok();if(ready&&U.tab==='campo')requestRender()});
  if(!unsubs.includes(stopDaily))unsubs.push(stopDaily)}
function stopDaily(){if(daySub)daySub();daySub=null;dayFrom=null;dayP=Promise.resolve();DAY.clear();FOTO.clear();DAYW.clear();const o=OLDR.daily;o.gen++;o.cov=null;o.p=Promise.resolve()}
const dayId=(d,pid)=>d+'_'+pid;
/* ---------- Plan del día cerrado (dplan/<fecha>_<piso>) ----------
   El plan de un día se cierra al publicarlo en la reunión del día anterior (o solo a la hora de cierre, por defecto 21:00, si nadie lo publicó: tarea
   cerrarPlan del servidor). La foto {ids:{actId:cantidad|null}} es el compromiso del día: contra ella se mide el PPC diario.
   Hoy y los días pasados siempre están cerrados. Un día cerrado no se reprograma (lookahead ni plan diario), salvo lo que ya
   tiene registro de campo (cerrar el día: saldo, terminada). El administrador puede reabrirlo con un motivo (reo; queda en log). */
const DPL=new Map();let dplSub=null,dplFrom=null;
function ensureDplan(from){if(!db||(dplFrom&&from>=dplFrom))return;
  const lim=addD(todayIso(),-DAYWIN);const f=dplFrom||from<lim?lim:from;if(!dplFrom||f<dplFrom)dplSubOpen(f);
  /* lo anterior a la ventana viva: una lectura por rango (ver ensureDaily) */
  if(from<dplFrom)oldFetch('dplan',DPL,from,dplFrom,()=>{DV++;if(ready)requestRender()})}
function dplSubOpen(f){if(dplSub)dplSub();dplFrom=f;
  let first=true;/* la primera foto carga todo su rango (lo antiguo leído con get() se queda); después solo lo que cambió (C4) */
  dplSub=fcol('dplan').where('date','>=',f).onSnapshot(sn=>{
      if(first){first=false;for(const[id,v]of DPL)if(!(v&&v.date<f))DPL.delete(id);sn.docs.forEach(d=>DPL.set(d.id,{...d.data(),id:d.id}))}
      else{const ch=sn.docChanges();if(!ch.length){snapOk('dplan');return}for(const c of ch){if(c.type==='removed')DPL.delete(c.doc.id);else DPL.set(c.doc.id,{...c.doc.data(),id:c.doc.id})}}
      DV++;snapOk('dplan');if(ready)requestRemoteRender()},
    err=>{dplSub=null;snapFail('dplan',err,()=>{dplFrom=null;dplSubOpen(f)})});
  if(!unsubs.includes(stopDplan))unsubs.push(stopDplan)}
function stopDplan(){if(dplSub)dplSub();dplSub=null;dplFrom=null;DPL.clear();const o=OLDR.dplan;o.gen++;o.cov=null;o.p=Promise.resolve()}
const dplanOf=(d,pid)=>DPL.get(d+'_'+pid)||null;
/* lookahead y propuestas: hoy y los días futuros cerrados (los pasados se pueden corregir: el PPC se mide contra las fotos) */
function dayLocked(d,pid){if(!d||!pid)return false;ensureDplan(addD(todayIso(),-7));const o=dplanOf(d,pid);if(o&&o.reo)return false;const t=todayIso();if(d<t)return false;if(d===t)return true;return!!(o&&o.ids)}
/* plan diario: además, los días pasados no se replanifican */
function planLocked(d,pid){if(!d||!pid)return false;const o=dplanOf(d,pid);if(o&&o.reo)return false;return d<todayIso()||dayLocked(d,pid)}
/* primer día desde `from` que no está cerrado en ese piso (mover en bloque no toca lo cerrado) */
function firstOpen(from,pid){let f=from;for(let i=0;i<40&&dayLocked(f,pid);i++)f=addD(f,1);return f}
/** razón legible de por qué un día está cerrado */
function lockWhy(d,pid){const o=dplanOf(d,pid);if(d<todayIso())return'ya pasó';if(d===todayIso())return'es hoy: solo se registra el cumplimiento';return o&&o.auto?`se publicó solo a las ${planCutHH()}`:'ya se publicó'}
/* lo que toca un cambio del lookahead en días cerrados (días o cantidades), sin contar los días que ya tienen registro de campo */
/* oct 2026 (decidido con el dueño): desde la pestaña Lookahead, hoy y los días pasados solo los cambia el administrador (strict),
   aunque ya tengan registro de campo. Campo y el Plan diario siguen con la regla de antes (reprogramar un «No va», pasar el saldo). */
function lockHits(ops,strict){const H=[];const t=todayIso();for(const o of ops){if(!o||o.col!=='acts')continue;const b=o.before||{},a=o.after||{};const pid=pisoOfAmb(a.ambId||b.ambId);if(!pid)continue;
    /* Casco (auditoría 09-12-2026): archivar una actividad es sacarla de sus días; si alguno ya está publicado en el Plan diario, pasa
       por el mismo control que quitar ese día (antes se archivaba sin aviso y Campo dejaba de ofrecerla). Lo pasado no entra aquí, y hoy
       solo si el plan de hoy está publicado (sin publicar se archiva como en Last Planner). */
    const gone=CS()&&!!a.arch&&!b.arch;
    /* Casco (asesor, 16-12-2026): reponer una actividad de la cola (archivada al escribir otro sector encima) no toca el día que tenía al archivarse */
    const back=CS()&&!!b.arch&&!!b.arch.cola&&!a.arch;
    const bd=new Set(back?[]:b.days||[]),ad=new Set(gone?[]:a.days||[]);const T=new Set();ad.forEach(d=>{if(!bd.has(d))T.add(d)});bd.forEach(d=>{if(!ad.has(d))T.add(d)});
    const bq=back?{}:b.qty||{},aq=a.qty||{};new Set([...Object.keys(bq),...Object.keys(aq)]).forEach(d=>{if(canon(bq[d]??null)!==canon(aq[d]??null))T.add(d)});
    for(const d of T){if(gone&&d===t&&!(dplanOf(d,pid)||{}).ids)continue;if((strict&&!gone&&d<=t)||(dayLocked(d,pid)&&!recReal(d,o.id)))H.push({d,pid,id:o.id})}}return H}
/* se llama desde apply: false = no se aplica. El administrador puede seguir (queda registrado en el día). */
let LKOK=false;
function lockGuard(ops,retry,strict){if(!me)return true;if(typeof cliTabOn==='function'&&cliTabOn())return true;/* en modo propuesta el SC solo arma su propuesta: el cierre se revisa al aceptarla */if(typeof PM==='function'&&PM())return true;/* strict: un cambio nacido en el Lookahead conserva esa protección al deshacerlo o rehacerlo desde otra pestaña */const H=lockHits(ops,strict||U.tab==='look');if(!H.length)return true;const ds=[...new Set(H.map(h=>h.d))].sort();const lab=ds.map(d=>fmtD(d)).join(', ');
  if(isAdmin){if(!LKOK){uiAsk({title:`El plan del ${lab} ya está cerrado`,text:`${lockWhy(ds[0],H[0].pid)}.`,note:'Como administrador puedes cambiarlo igual: quedará registrado en el día. El PPC del día se sigue midiendo contra lo que se publicó.',ok:'Cambiarlo igual',tone:'warn'}).then(ok=>{if(ok&&retry){LKOK=true;try{retry()}finally{LKOK=false}}});return false}
    for(const k of new Set(H.map(h=>h.d+'_'+h.pid))){const[d,pid]=[k.slice(0,10),k.slice(11)];dplanLog(d,pid,{t:NOW(),by:me.email,n:me.name||me.email,what:'cambio en el lookahead'})}return true}
  toast(`El plan del ${lab} ya está cerrado (${lockWhy(ds[0],H[0].pid)}): no se reprograma. ${ds[0]>todayIso()?'Para corregirlo, deshaz la publicación en el Plan diario.':'Registra el cumplimiento en Campo y reprograma desde mañana. En el lookahead, hoy y los días pasados solo los cambia un administrador.'}`);return false}
function dplanLog(d,pid,e){if(!db)return;const ref=fcol('dplan').doc(d+'_'+pid);bgWrite(ref.set({date:d,pisoId:pid,log:firebase.firestore.FieldValue.arrayUnion(e)},{merge:true}))}
/** foto de lo programado un día en un piso (lo que el plan diario deja comprometido): {actId: cantidad del día | null} */
/** terminada antes de ese día (no por un cierre de ese mismo día): ya no se le pide nada ese día */
function doneBefore(aid,d){const t=typeof DONE!=='undefined'&&DONE.get(aid);return!!t&&t<d}
/** estaba en el plan publicado (foto) de ese día, aunque después haya salido del lookahead: se puede registrar y cuenta en el PPC */
function inSnap(x,d){if(!x)return false;const sn=dplanOf(d,pisoOfAct(x.id));return!!(sn&&sn.ids&&x.id in sn.ids)&&!doneBefore(x.id,d)}
const schedOrSnap=(x,d)=>schedOn(x,d)||inSnap(x,d);
/** SC y ambiente de cada compromiso de la foto (hallazgo 6): el historial no se reasigna si después cambian */
function dplanWho(ids,acts){const o={};const M=acts||S.act;for(const id of Object.keys(ids||{})){const x=M.get(id);if(x)o[id]={sc:x.sc||'',amb:x.ambId||''}}return o}
function dplanIds(d,pid,acts){const o={};for(const x of(acts||S.act).values()){if(!(x.days||[]).includes(d)||libDay(x,d)||pisoOfAmb(x.ambId)!==pid)continue;const q=(x.qty||{})[d];o[x.id]=q!=null?+q:null}return o}
function recReal(d,aid){const doc=DAY.get(dayId(d,pisoOfAct(aid)));const r=doc&&doc.recs&&doc.recs[aid];return r&&r.status?r:null}
/* registro del día: el del ingeniero; si no hay, el cierre del SC/capataz (cuenta tal como lo marcó, tanda 1; su «Terminada» no se
   aplica: done:false, queda en prop.done) */
function recOf(d,aid){const r=recReal(d,aid);if(r)return r;
  /* «Quitar registro» deja una marca: el cierre del capataz ya no vuelve a contar */
  {const doc=DAY.get(dayId(d,pisoOfAct(aid)));const rr=doc&&doc.recs&&doc.recs[aid];if(rr&&rr.clr)return null}
  const lv=LIVE.get(d+'_'+aid);const c=lv&&lv.close;if(!c||!c.status||!liveOwn(lv))return null;
  return{status:c.status,cnc:c.cnc||'',note:c.note||'',exec:null,prog:null,und:'',imp:null,photos:lv.photos||[],done:false,late:false,by:c.by||'',byName:c.n||'',ts:c.t||0,_prop:true,...(lv.sc?{sc:lv.sc}:{}),prop:{status:c.status,cnc:c.cnc||'',done:!!c.done,by:c.by||'',byName:c.n||'',ts:c.t||0}}}
const ST={ok:{t:'Cumplido',i:'✓',c:'ok'},partial:{t:'Parcial',i:'½',c:'pa'},no:{t:'No cumplido',i:'✗',c:'no'}};
/* solo se envían los campos que cambian de cada registro: si otro ingeniero cambió otro campo (foto, nota, estado),
   una copia local atrasada no lo pisa */
function dailyPatch(cur,recs){const out={};for(const[aid,r]of Object.entries(recs||{})){const c=(cur.recs||{})[aid];if(!r||!c||typeof r!=='object'){out[aid]=r;continue}
  const p={};for(const[k,v]of Object.entries(r))if(canon(v)!==canon(c[k]))p[k]=v;
  /* fotos que solo se agregan: arrayUnion (otro usuario pudo agregar la suya al mismo tiempo) */
  const FVd=typeof firebase!=='undefined'&&firebase.firestore&&firebase.firestore.FieldValue;
  if(p.photos&&Array.isArray(p.photos)&&Array.isArray(c.photos)&&FVd&&FVd.arrayUnion&&c.photos.every(f=>p.photos.includes(f))){const add=p.photos.filter(f=>!c.photos.includes(f));if(add.length)p.photos=FVd.arrayUnion(...add);else delete p.photos}
  if(Object.keys(p).length)out[aid]=p}return out}
/* el avance de un día que aún no llega no se registra (se puede consultar; lo que no irá se maneja en el Plan diario) */
function futRec(d,obj){if(d<=todayIso())return false;return Object.values(obj.recs||{}).some(r=>r&&typeof r==='object'&&(r.status||r.exec!=null||r.done))}
function writeDaily(d,pid,obj){if(typeof cliTabOn==='function'&&cliTabOn()){toast('En la versión cliente no se registra avance: hazlo en Campo.');return false}if(futRec(d,obj)){toast('No se puede registrar avance de un día que aún no llega.');return false}
  /* tanda 1: pasado el Cierre del ingeniero el día queda cerrado para todos (las reglas lo rechazan con la hora del servidor) */
  if(dayShut(d)){toast(shutMsg(d));return false}const id=dayId(d,pid);DAYW.set(id,++DAYWN);const cur=DAY.get(id)||{date:d,pisoId:pid,recs:{},extra:{}};
  /* cumplido sin cantidad ejecutada = lo programado (si no, el PPC semanal lo sugería como no cumplido); un registro nuevo borra la marca de «quitado» */
  for(const[aid,r]of Object.entries(obj.recs||{})){if(!r||typeof r!=='object')continue;if(r.status==='ok'&&r.exec==null&&r.prog!=null)r.exec=r.prog;if(r.status&&(cur.recs||{})[aid]&&cur.recs[aid].clr)r.clr=false;
    /* registro reescrito por una pantalla que no conoce la marca de la «no va» (Campo, En obra…): deja de ser «de la no va» también en la base
       (dailyPatch solo envía las claves presentes; sin esto viaNova:true quedaba pegado y «Vuelve a ir» borraba la verificación; auditoría LOG-04) */
    if(!('viaNova'in r)&&(cur.recs||{})[aid]&&cur.recs[aid].viaNova)r.viaNova=false}const sendRecs=obj.recs?dailyPatch(cur,obj.recs):null;
  DAY.set(id,{...cur,recs:{...(cur.recs||{}),...(obj.recs||{})},extra:{...(cur.extra||{}),...(obj.extra||{})}});
  if(db&&canDaily&&obj.recs)didxFromDaily(d,pid,obj.recs);doneRebuild();requestRender();
  /* al SDK en este mismo instante (C1): sin señal queda en la cola local de Firestore y no se pierde al cerrar la página */
  if(!db||!canDaily)return;const ref=fcol('daily').doc(id);
  bgWrite(fsNow(()=>ref.set({date:d,pisoId:pid,...obj,...(sendRecs?{recs:sendRecs}:{})},{merge:true})).catch(e=>{
    /* escritura que llegó tarde (sin señal) a un día ya cerrado: aviso claro (handleWriteErr) */
    if(e&&e.code==='permission-denied'&&dayShut(d)){e.shut=d;throw e}
    /* fallo de red raro: se reenvían completos los registros tocados, como están ahora en este equipo (no una versión intermedia) */
    if(!(e&&e.code==='unavailable'))throw e;const now=DAY.get(id)||{};const rr={};for(const aid of Object.keys(obj.recs||{}))if(now.recs&&aid in now.recs)rr[aid]=now.recs[aid];
    return fsNow(()=>ref.set({date:d,pisoId:pid,...obj,...(obj.recs?{recs:rr}:{})},{merge:true}))}))}
function stopSession(){snapReset();for(const k in QK){clearTimeout(QK[k].t);delete QK[k]}unsubs.forEach(f=>{try{f()}catch(e){}});unsubs=[];try{if(presRef)presRef.remove();if(conRef)conRef.off();if(presAll)presAll.off()}catch(e){}presRef=conRef=presAll=null;ready=false;db=null;me=me&&me.uid?me:null;
  for(const k of Object.values(COLS))S[k]=new Map();if(typeof TCOLS!=='undefined')for(const k of Object.values(TCOLS))S[k]=new Map();S.tperp=new Map();for(const m of Object.values(ARCH))m.clear();S.loaded={};PRES.clear();MEM.clear();lastPres='';gridRows=null;undoS.length=0;redoS.length=0;
  const m=$('#main');m.dataset.view='';m.innerHTML='<div class="loading" id="loading"><b>Conectando…</b></div>';$('#who').innerHTML='';$('#meBox').textContent='';$('#blogout').hidden=true;$('#tabTeam').hidden=true;me=null;setStatus()}
function onData(){
  if(!ready&&TAR_ONLY()){/* solo tareo: listo cuando cargan sus colecciones (nada de Last Planner) */
    if(typeof TCOLS==='undefined'||!Object.values(TCOLS).every(k=>S.loaded[k]))return;ready=true;clockSync();swWarm()}
  if(!ready){if(!Object.values(COLS).every(k=>S.loaded[k]))return;ready=true;clockSync();brandSync();if(U.week==null)U.week=curWeek();pickPiso();ensureVers();setTimeout(autoVersion,2500);setTimeout(didxMigrate,4000);bkRemind();swWarm();}
  if(typeof respSync==='function')respSync();requestRemoteRender();
}
/* ---------- login ---------- */
let lmode='in',pendingMsg='';
/* enlace que manda la oficina al capataz (?dni=…): abre directo «Soy capataz» con su DNI escrito */
const LCAP_DNI=(()=>{try{const sp=new URLSearchParams(location.search),d=sp.get('dni');if(d){localStorage.setItem('lps.lcap','1');sp.delete('dni');history.replaceState(null,'',location.pathname+(sp.toString()?'?'+sp:'')+location.hash)}return d||''}catch(e){return''}})();
let invCode=(()=>{try{const sp=new URLSearchParams(location.search),q=sp.get('inv');if(q){localStorage.setItem('lps.inv',q);localStorage.setItem('lps.invm',sp.get('m')||'');history.replaceState(null,'',location.pathname+location.hash)}return localStorage.getItem('lps.inv')||''}catch(e){return''}})();
/* el enlace de un capataz del tareo lleva &m=tar: antes de entrar no se puede leer la invitación, así que el texto sale del enlace */
const invTar=()=>{try{return!!invCode&&localStorage.getItem('lps.invm')==='tar'}catch(e){return false}};
let joinName='';
function clearInv(){invCode='';try{localStorage.removeItem('lps.inv');localStorage.removeItem('lps.invm')}catch(e){}}
/* «Soy capataz» (cuenta DNI + contraseña del tareo, docs/ia/tareo.md): se recuerda en el equipo para volver a esa pantalla */
const lcapOn=()=>{try{return localStorage.getItem('lps.lcap')==='1'}catch(e){return false}};
function lcapSet(v){try{if(v)localStorage.setItem('lps.lcap','1');else localStorage.removeItem('lps.lcap')}catch(e){}}
function showLogin(msg,verify){$('#login').hidden=false;const jn=!!invCode&&!verify;const cp=!jn&&!verify&&lcapOn();$('#lform').hidden=jn||cp;$('#ljoin').hidden=!jn;$('#lcap').hidden=!cp;
  if(cp){$('#cmsg').textContent=msg||'';$('#csubmit').disabled=false;return}if(jn){$('#jmsg').textContent=msg||'';$('#jsubmit').disabled=false;const t=invTar(),h=$('#ljoin .lhint'),b=$('#ljoin .lbrand');
    if(h){h.dataset.def=h.dataset.def||h.textContent;h.textContent=t?'Te invitaron a llenar el tareo diario de tu cuadrilla desde este celular. Solo escribe tu nombre.':h.dataset.def}if(b){b.dataset.def=b.dataset.def||b.textContent;b.textContent=t?'Tareo de personal obrero':b.dataset.def}return}$('#lmsg').textContent=msg||'';$('#lverify').hidden=!verify;$('#lresend').hidden=!verify;setLMode(lmode)}
function hideLogin(){$('#login').hidden=true}
function setLMode(m){lmode=m;$('#ltitle').textContent=m==='up'?'Crear mi cuenta':'Ingresar';$('#lsubmit').textContent=m==='up'?'Crear cuenta':'Ingresar';$('#lmode').textContent=m==='up'?'Ya tengo cuenta: ingresar':'¿Primera vez? Crear mi cuenta';$('#lpass').autocomplete=m==='up'?'new-password':'current-password';$('#lhint').hidden=m!=='up'}
function authMsg(e){const c=e&&e.code||'';return({'auth/invalid-email':'El correo no es válido.','auth/missing-email':'Escribe tu correo.','auth/missing-password':'Escribe tu contraseña.','auth/user-not-found':'No existe una cuenta con ese correo. Usa “¿Primera vez? Crear mi cuenta”.','auth/wrong-password':'Contraseña incorrecta.','auth/invalid-credential':'Correo o contraseña incorrectos.','auth/invalid-login-credentials':'Correo o contraseña incorrectos.','auth/email-already-in-use':'Ese correo ya tiene cuenta. Usa “Ingresar”.','auth/weak-password':'La contraseña debe tener al menos 6 caracteres.','auth/too-many-requests':'Demasiados intentos. Espera unos minutos y vuelve a intentar.','auth/network-request-failed':'Sin conexión a internet.','auth/operation-not-allowed':'El ingreso con correo no está activado en Firebase (paso 3 de la guía).','auth/unauthorized-domain':'Este dominio no está autorizado en Firebase (paso 7 de la guía).'})[c]||('No se pudo completar ('+(c||'error')+').')}
function setupLogin(){
  $('#jcancel').onclick=()=>{clearInv();lcapSet(false);showLogin('')};
  $('#jcap').onclick=()=>{clearInv();lcapSet(true);showLogin('')};
  if(LCAP_DNI){const c=$('#cdni');if(c&&!c.value)c.value=LCAP_DNI}
  $('#lcapgo').onclick=()=>{lcapSet(true);showLogin('');setTimeout(()=>$('#cdni').focus(),30)};
  $('#cback').onclick=()=>{lcapSet(false);showLogin('')};
  $('#lcap').onsubmit=async ev=>{ev.preventDefault();const d=tCtaDni($('#cdni').value),p=$('#cpass').value;
    if(!d){$('#cmsg').textContent='Escribe tu DNI (8 dígitos).';return}if(!p){$('#cmsg').textContent='Escribe tu contraseña.';return}
    $('#csubmit').disabled=true;$('#cmsg').textContent='Entrando…';
    try{await auth.signInWithEmailAndPassword(tCtaMail(d),p);lcapSet(true)}
    catch(err){const c=err&&err.code||'';$('#cmsg').textContent=['auth/invalid-credential','auth/invalid-login-credentials','auth/wrong-password','auth/user-not-found','auth/invalid-email'].includes(c)?'DNI o contraseña incorrectos. Pide a la oficina que te la cambie.':c==='auth/user-disabled'?'Tu cuenta está desactivada. Habla con la oficina.':authMsg(err)}
    finally{$('#csubmit').disabled=false}};
  $('#ljoin').onsubmit=async ev=>{ev.preventDefault();const n=$('#jname').value.trim();if(n.length<3){$('#jmsg').textContent='Escribe tu nombre y apellido.';return}
    joinName=n;try{localStorage.setItem('lps.jname',n)}catch(e){}$('#jsubmit').disabled=true;$('#jmsg').textContent='Entrando…';
    try{await auth.signInAnonymously()}catch(err){$('#jsubmit').disabled=false;$('#jmsg').textContent=err&&err.code==='auth/operation-not-allowed'?'El administrador debe activar el ingreso “Anónimo” en Firebase (Authentication → Sign-in method).':authMsg(err)}};
  $('#lmode').onclick=()=>{setLMode(lmode==='up'?'in':'up');$('#lmsg').textContent='';$('#lverify').hidden=true;$('#lresend').hidden=true};
  $('#lforgot').onclick=async()=>{const e=$('#lemail').value.trim();if(!e){$('#lmsg').textContent='Escribe tu correo arriba y vuelve a pulsar “Olvidé mi contraseña”.';return}
    try{await auth.sendPasswordResetEmail(e);$('#lmsg').textContent='Si el correo tiene cuenta, te llegará un enlace para crear una nueva contraseña. Revisa también el spam.'}catch(err){$('#lmsg').textContent=authMsg(err)}};
  $('#lverify').onclick=async()=>{const u=auth.currentUser;if(!u){$('#lmsg').textContent='Ingresa con tu correo y contraseña.';return}
    try{await u.reload();if(auth.currentUser.emailVerified){await auth.currentUser.getIdToken(true);startSession(auth.currentUser,firebase.firestore())}else $('#lmsg').textContent='Tu correo aún no figura como confirmado. Abre el enlace del correo que te enviamos y vuelve a pulsar.'}catch(err){$('#lmsg').textContent=authMsg(err)}};
  $('#lresend').onclick=async()=>{const u=auth.currentUser;if(!u)return;try{await u.sendEmailVerification();$('#lmsg').textContent='Correo de confirmación reenviado a '+u.email+'.'}catch(err){$('#lmsg').textContent=authMsg(err)}};
  $('#lform').onsubmit=async ev=>{ev.preventDefault();const e=$('#lemail').value.trim().toLowerCase(),p=$('#lpass').value;if(!e||!p){$('#lmsg').textContent='Escribe tu correo y tu contraseña.';return}
    /* 20-10-2026: los capataces escribían su DNI aquí («El correo no es válido»): un DNI sin @ entra como cuenta de capataz */
    if(lmode!=='up'&&!e.includes('@')&&typeof tCtaDni==='function'&&tCtaDni(e)){$('#cdni').value=tCtaDni(e);$('#cpass').value=p;lcapSet(true);showLogin('');$('#lcap').requestSubmit();return}
    $('#lsubmit').disabled=true;$('#lmsg').textContent='';
    try{if(lmode==='up'){const cr=await auth.createUserWithEmailAndPassword(e,p);try{await cr.user.sendEmailVerification()}catch(x){}lmode='in'}else await auth.signInWithEmailAndPassword(e,p)}
    catch(err){$('#lmsg').textContent=authMsg(err)}finally{$('#lsubmit').disabled=false}};
  $('#blogout').onclick=async()=>{try{if(presRef)await presRef.remove()}catch(e){}auth.signOut()};
}

/* ---------- celular: menú inferior ---------- */
const MOBQ=matchMedia('(max-width:760px)');const isMob=()=>MOBQ.matches;
MOBQ.addEventListener('change',()=>{const m=$('#main');if(m){m.dataset.view='';m.dataset.built=''}const sh=$('#msheet');if(sh)sh.remove();if(ready)render()});
/* tablet vertical (≤ 900 px): las listas anchas (Restricciones) se muestran como tarjetas */
const TABQ=matchMedia('(max-width:900px)');const isNarrow=()=>TABQ.matches;TABQ.addEventListener('change',()=>{if(ready&&U.tab==='restr')render()});
const SVG=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const BNI={campo:SVG('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),mapa:SVG('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>'),
  ind:SVG('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),cap:SVG('<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/>'),restr:SVG('<path d="M4 21V4h11l-1 4h6v9h-9l1-4H4"/>'),more:SVG('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')};
const tabName=t=>{const b=$(`#tabs [data-tab="${t}"]`);return b?b.firstChild.textContent.trim():t};
/* «Cliente» es el Lookahead con la capa del cliente (U.cliv): la pestaña cli no tiene vista propia */
const tabKey=()=>U.tab==='look'&&U.cliv?'cli':U.tab;
function goTab(t){if(t==='mapa'&&U.tab!=='mapa'&&window.__plano&&window.__plano.pfReset)window.__plano.pfReset();if(t==='cli'){U.tab='look';U.cliv=true;U.cliVer='';U.ver=''}else{if(t==='look'||U.cliv)U.cliv=false;U.tab=t}if(U.tab==='look')gridRows=null;saveUI();sendPresence();render()}
function renderBnav(){const b=$('#bnav');if(!b)return;const pr=offLps()?0:restrInScope().filter(rOpenC).length;const BNT=bnavItems().map(t=>[t,t==='tper'&&me&&me.role==='tcap'?'Mi cuadrilla':t==='tdia'&&me&&me.role==='tcap'?'Tareo':TAB_SHORT[t]]);const more=!BNT.some(x=>x[0]===tabKey());
  const h=BNT.map(([t,l])=>`<button data-bt="${t}" class="${tabKey()===t?'on':''}" aria-label="${esc(tabName(t))}">${BNI[t]||BNI.more}<span>${l}${t==='restr'&&pr?` <b class="bc">${pr}</b>`:''}</span></button>`).join('')+`<button data-bt="more" class="${more?'on':''}">${BNI.more}<span>${more?esc(TAB_SHORT[tabKey()]||tabName(tabKey())):'Más'}</span></button>`;
  if(b.dataset.h!==h){b.innerHTML=h;b.dataset.h=h}}
function moreSheet(){const ex=$('#msheet');if(ex){ex.remove();return}
  const items=bnavMore();
  const sh=document.createElement('div');sh.className='msheet';sh.id='msheet';
  sh.innerHTML=`<div class="msc" role="dialog" aria-label="Más secciones"><div class="msh">Más secciones</div>${items.map(t=>`<button data-bt="${t}" class="${tabKey()===t?'on':''}">${esc(tabName(t))}</button>`).join('')}
    ${MODS().length>1?`<div class="msmod"><span>Módulo</span>${modSegHtml()}</div>`:''}
    ${offLps()?'<hr>':`<p class="note" style="margin:2px 10px 4px">El lookahead y el plan semanal se editan mejor desde una PC.</p><hr>
    <button data-act="xls">Exportar Excel del lookahead</button>${typeof pushRole==='function'&&pushRole()?'<button data-push="open">🔔 Avisos de detenciones</button>':''}<button data-act="help">? Ayuda: cómo funciona</button>`}<div class="msme">${esc($('#meBox').textContent||'')}</div><button data-act="out">Salir</button></div>`;
  sh.onclick=e=>{if(e.target===sh){sh.remove();return}const b=e.target.closest('button');if(!b)return;if(b.dataset.mod){goMod(b.dataset.mod);return}sh.remove();if(b.dataset.bt)goTab(b.dataset.bt);else if(b.dataset.act==='xls'){if(ready)exportXlsx()}else if(b.dataset.act==='help')ayOpen();else if(b.dataset.act==='out')$('#blogout').click()};
  document.body.appendChild(sh)}
$('#bnav').onclick=e=>{const b=e.target.closest('[data-bt]');if(!b)return;if(b.dataset.bt==='more'){moreSheet();return}const sh=$('#msheet');if(sh)sh.remove();goTab(b.dataset.bt)};

/* ---------- barra superior ---------- */
/** selector de módulo (barra superior y «Más» del celular): solo para quien usa los dos */
const modSegHtml=()=>`<span class="seg modseg" role="group" aria-label="Módulo">${MODS().map(([m,l])=>`<button type="button" data-mod="${m}" class="${U.mod===m?'on':''}" aria-pressed="${U.mod===m}">${l}</button>`).join('')}</span>`;
function modselApply(){const el=$('#modsel');document.body.classList.toggle('ns-cs',CS());document.body.classList.toggle('mod-tar',U.mod==='tar');document.body.classList.toggle('mod-pla',U.mod==='pla');document.body.classList.toggle('mod-ava',U.mod==='ava');if(!el)return;const ms=MODS(),show=ms.length>1;if(el.hidden!==!show)el.hidden=!show;
  if(!show)return;const sig=ms.map(x=>x[0]).join();if(el.dataset.sig!==sig){el.dataset.sig=sig;el.innerHTML=ms.map(([m,l])=>`<button type="button" data-mod="${m}">${l}</button>`).join('')}
  el.querySelectorAll('[data-mod]').forEach(b=>{const on=b.dataset.mod===U.mod;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
$('#modsel').onclick=e=>{const b=e.target.closest('[data-mod]');if(b)goMod(b.dataset.mod)};
function renderTop(){
  modselApply();
  if(offLps()){/* Tareo y Planos: sin piso, semana, deshacer ni exportes de Last Planner (los oculta también el CSS con body.mod-tar / mod-pla) */
    let pn=P().name||'';if(!pn)try{pn=localStorage.getItem('lps.pname')||''}catch(e){}const pl=U.mod==='pla',av=U.mod==='ava';
    stx('#pname',av?'Avance de partidas':pl?'Planos del proyecto':'Tareo de personal obrero');$('#pname').title='';stx('#pcode',(pn?pn+' · ':'')+(av?'Avance':pl?'Planos':'Tareo'));
    $$('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tabKey()));
    navApply();topDateApply();topToolsApply();updUndo();setStatus();renderBnav();return}
  const p=P();stx('#pname',p.name||'Proyecto');$('#pname').title=p.fullName||'';
  stx('#pcode',(p.code||'')+' · Last Planner System');
  const wd=weekDays(U.week);if(typeof dateMode!=='function'||dateMode()==='week'){stx('#wnum','Semana '+U.week);stx('#wdates',fmtD(wd[0])+' – '+fmtD(wd[5]))}
  $$('#tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tabKey()));
  const ps=pisos();if(U.piso&&!S.pis.has(U.piso))U.piso='';
  shx('#fpiso','<option value="">'+(CS()?'Todos los niveles':'Todos los pisos')+'</option>'+pisoOptsZG(ps,U.piso));
  const pr=restrInScope().filter(rOpenC).length;const rc=$('#rcount');rc.hidden=!pr;stx(rc,String(pr));
  {const lc=$('#lqcount');if(lc){const vs=new Set(visPisos().map(p=>p.id));/* Calidad: lo que debe programar; el SC: sus observadas por levantar */const n=isCal()?[...LIB.values()].filter(l=>(l.st==='sol'||l.st==='lev')&&vs.has(l.pisoId)).length:SCK()?[...LIB.values()].filter(l=>l.st==='obs'&&vs.has(l.pisoId)&&myScsI().includes(l.sc)).length:0;lc.hidden=!n;stx(lc,String(n))}}
  $('#wtoday').disabled=U.week===curWeek();
  navApply();topDateApply();topToolsApply();
  brandSync();
  updUndo();setStatus();renderBnav();
}
$('#fpiso').onchange=e=>{U.piso=e.target.value;U.pisoAll=!e.target.value;U.sector='';saveUI();sendPresence();render()};
$('#wprev').onclick=()=>{U.week--;render()};
$('#wnext').onclick=()=>{U.week++;render()};
$('#wtoday').onclick=()=>{U.week=curWeek();render()};
$('#tabs').onclick=e=>{const b=e.target.closest('button[data-tab]');if(!b)return;goTab(b.dataset.tab)};
$('#bundo').onclick=undo;$('#bredo').onclick=redo;
$('#bexport').onclick=()=>{if(ready)exportXlsx()};
document.addEventListener('keydown',e=>{
  if(offLps())return;/* deshacer/rehacer es del lookahead: en el Tareo no debe tocar nada */
  /* solo donde está el botón de deshacer (Lookahead/Cliente, Plan semanal, Restricciones, Configuración, Sectorización): en otra
     pestaña Ctrl+Z deshacía sin aviso el último cambio del Lookahead; el Plan diario tiene su propio deshacer (plano.js) */
  if(typeof UNDO_TABS!=='undefined'&&!UNDO_TABS.includes(U.tab))return;
  const inField=e.target.closest&&e.target.closest('input,textarea,select');
  if((e.ctrlKey||e.metaKey)&&!inField&&e.key.toLowerCase()==='z'&&!e.shiftKey){e.preventDefault();undo()}
  else if((e.ctrlKey||e.metaKey)&&!inField&&(e.key.toLowerCase()==='y'||(e.key.toLowerCase()==='z'&&e.shiftKey))){e.preventDefault();redo()}
});

/* ---------- render principal ---------- */
/* transición suave al cambiar de pestaña (solo opacidad: no mueve nada ni afecta a lo que está fijo en pantalla) */
function viewIn(el){el.classList.remove('vin');void el.offsetWidth;el.classList.add('vin')}
/* El Lookahead armado (miles de filas) no se destruye al cambiar de pestaña: su <main> se aparta, oculto con
   content-visibility:hidden (el navegador guarda su estilo y su diseño ya calculados), y otro <main> muestra la pestaña
   nueva. Al volver, se intercambian: no hay que volver a armar ni a calcular miles de filas, solo las que cambiaron. */
let LOOK_KEEP=null;
function leaveView(main){
  if(main.dataset.view==='look'&&main.dataset.built==='1'&&!isMob()){const r=main.getBoundingClientRect();
    /* solo cambia su id y una clase sin nada heredable: tocar algo heredable obligaría a recalcular el estilo de miles de filas */
    main.id='mainLook';main.classList.add('lkeep');main.style.cssText=`position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    const nm=document.createElement('main');nm.id='main';main.before(nm);LOOK_KEEP=main;return nm}
  main.innerHTML='';return main}
function enterView(main){
  if(U.tab==='look'&&LOOK_KEEP){const k=LOOK_KEEP;LOOK_KEEP=null;
    if(isMob()){k.remove()}else{main.remove();k.id='main';k.classList.remove('lkeep');k.style.cssText='';k.dataset.view='look';return k}}
  /* la entrada suave solo en páginas livianas: en el Lookahead y el Plan diario costaría más de lo que aporta */
  if(!['look','mapa','dash'].includes(U.tab))viewIn(main);return main}
/* lo que render() hace antes de la vista (barra superior, modo propuesta, aviso de «Ver como»…): si algo de eso falla,
   la pestaña se dibuja igual (antes un error ahí dejaba la pantalla sin redibujar). El error se anota una vez por pieza. */
const RERR=new Set();
function rSafe(tag,fn){try{fn()}catch(err){if(!RERR.has(tag)){RERR.add(tag);console.error('render › '+tag,err)}}}
function render(){
  if(!ready)return;
  if(me&&TAR_ONLY())U.mod='tar';else if(me&&offLps()&&!modOk(U.mod))U.mod=LPM();
  /* cada módulo tiene sus pestañas: una de otro módulo lleva a la inicial del actual */
  if(me&&tabMod(U.tab)!==U.mod)U.tab=modHome(U.mod);
  if(me&&!tabAllowed(U.tab))U.tab=tabHome();
  if(U.tab!=='look'&&U.cliv)U.cliv=false;if(typeof cliSync==='function')rSafe('cliSync',cliSync);
  if(typeof dayAuto==='function')rSafe('dayAuto',dayAuto);
  let main=$('#main');rSafe('renderTop',renderTop);if(U.tab!=='look'&&typeof rvPanelSync==='function')rvPanelSync();
  if(offLps()){document.body.classList.remove('cap-mode','v-dash','dash-tv');if(LKP)rSafe('presStop',presStop);rSafe('vaBanner',vaBanner)}else{
  if(me&&me.role==='capataz')U.tab='cap';else if(U.tab==='cap'&&!SCK())U.tab='look';if(me&&me.role==='sc')canWrite=PM();if(LKP&&LKP.lock)canWrite=false;if(LKP&&U.tab!=='look')rSafe('presStop',presStop);if(U.tab==='look'||(me&&me.role==='sc'))rSafe('ensureProp',ensureProp);rSafe('pmSync',pmSync);document.body.classList.toggle('cap-mode',!!(me&&me.role==='capataz'));
  if(U.tab==='dash'&&!canDash())U.tab='look';document.body.classList.toggle('v-dash',U.tab==='dash');if(U.tab!=='dash')document.body.classList.remove('dash-tv');
  if(U.tab!=='mapa'&&window.__plano&&window.__plano.zcClose)rSafe('zcClose',()=>window.__plano.zcClose());rSafe('vaBanner',vaBanner);}
  const views={hoy:renderHoy,dash:renderDash,cap:renderCap,look:renderLook,pull:renderPull,mat:renderMat,campo:renderCampo,mapa:renderMapaTab,plan:renderPlan,restr:renderRestr,lib:renderLib,ind:renderInd,prod:renderProd,planos:renderPlanos,met:renderMet,cfg:renderCfg,team:renderTeam,tdia:renderTDia,tper:renderTPer,tpc:renderTPc,tcfg:renderTCfg,tpub:renderTPub,tcos:renderTCos,trh:renderTRh,pbib:renderPBib,pcar:renderPCar,p3d:renderP3d,areg:renderAReg,ares:renderARes};document.body.classList.toggle('v-campo',U.tab==='campo');if(typeof LKFS!=='undefined'&&LKFS&&U.tab!=='look')lkFs(false);if(typeof PLV!=='undefined'&&PLV&&PLV.dock&&U.tab!==PLV.tab)plClose(true);if(U.tab!=='mat'&&document.body.classList.contains('mxfs')&&typeof mxFsSet==='function')mxFsSet(false);document.body.classList.toggle('v-mapa',U.tab==='mapa');if(!views[U.tab])U.tab=!offLps()?'look':modHome(U.mod);
  let st=null,fk=null,ss=null,se=null;
  if(main.dataset.view===U.tab&&U.tab!=='look'){const sc=main.querySelector('.scroll');st=sc?sc.scrollTop:null;const ae=document.activeElement;if(ae&&main.contains(ae)&&ae.dataset&&ae.dataset.fk){fk=ae.dataset.fk;ss=ae.selectionStart;se=ae.selectionEnd}}
  if(main.dataset.view!==U.tab){main=leaveView(main);main.dataset.view=U.tab;main.dataset.built='';main=enterView(main)}
  main.__own=false;const rt0=performance.now();try{views[U.tab](main)}catch(err){console.error(err);main.dataset.view='';main.dataset.built='';main.dataset.lqv='';
    main.innerHTML=`<div class="scroll"><div class="wrap"><div class="callout warnc"><b>No se pudo mostrar “${esc(tabName(U.tab))}”.</b> Vuelve a intentarlo o recarga la página; si se repite, envía este detalle al administrador: <span class="mono">${esc(String(err&&err.message||err).slice(0,200))}</span><div style="margin-top:8px"><button class="ib pri" onclick="location.reload()">Recargar la página</button></div></div></div></div>`}
  if(st!=null&&!main.__own){const sc=main.querySelector('.scroll');if(sc)sc.scrollTop=st}/* __own: la vista repone su posición (Plan semanal) */
  if(fk){const el=main.querySelector(`[data-fk="${CSS.escape(fk)}"]`);if(el){el.focus({preventScroll:true});el.dataset.o=el.value;try{if(ss!=null)el.setSelectionRange(ss,se)}catch(e){}}}
  RLAST=performance.now();RCOST[U.tab]=RLAST-rt0;
  if(typeof dashPopRefresh==='function')dashPopRefresh();
}


/* iPhone (22-10-2026): la app ocupa la pantalla con body sin desplazamiento, pero Safari corre igual la página entera (al abrir el teclado,
   con scrollIntoView, etc.) y no siempre la devuelve. Con la página corrida, los toques sobre lo fijo (hojas, menú «Más», barra de abajo)
   caen en otro lugar: «Listo» sumaba ½, la ✕ no cerraba y «Salir» no respondía. Se la devuelve a su sitio cuando no se está escribiendo. */
const isTyping=()=>{const a=document.activeElement;return!!a&&(a.isContentEditable||(a.tagName==='INPUT'&&!/^(checkbox|radio|button|submit|range|color|file)$/i.test(a.type))||a.tagName==='TEXTAREA'||a.tagName==='SELECT')};
function pageHome(){if((window.scrollY||window.scrollX)&&!isTyping())window.scrollTo(0,0)}
window.addEventListener('scroll',pageHome,{passive:true});
document.addEventListener('focusout',()=>setTimeout(pageHome,120));
if(window.visualViewport)visualViewport.addEventListener('resize',()=>setTimeout(pageHome,120));
