// @ts-nocheck -- interfaz portada de la maqueta aprobada (JavaScript sin tipos); el motor de lectura sí está tipado.
import { leerFoto } from "../lectura/motor";

let iniciado = false;
export function iniciarApp() {
if (iniciado) return;
iniciado = true;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- Fecha y datos ---------- */
const MESES=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Setiembre","Octubre","Noviembre","Diciembre"];
const SEMLARGO=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
const iso=(y,m,d)=>`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
const hoyD=new Date(), HOY_ISO=iso(hoyD.getFullYear(),hoyD.getMonth(),hoyD.getDate());
let ANIO=hoyD.getFullYear(), MES=hoyD.getMonth(), HOY=0, DIAS_MES=31;
const dow=d=>new Date(Date.UTC(ANIO,MES,d)).getUTCDay();
const ampm=h=>{if(!h)return"—";const[H,M]=h.split(":").map(Number);return`${H%12||12}:${String(M).padStart(2,"0")} ${H>=12?"p. m.":"a. m."}`};

/* DATOS es lo único que se guarda: lista de asesoras, marcas por fecha, estatus puestos a mano y notas del mes. */
let DATOS={asesoras:[],marcas:{},est:{},notas:{},visitas:{}};
let AS=[], AX=[], BAJAS=[], INGRESOS=[], COMS=[], INCAPS=[], FERIADOS=[], FEX={}, INC={}, OCULTOS=[];
const claveMes=()=>`${ANIO}-${String(MES+1).padStart(2,"0")}`;
const notasMes=()=>DATOS.notas[claveMes()]??={inc:{baja:false,ing:false,aus:false,tard:false,feri:false,incap:false,com:false},bajas:[],ingresos:[],coms:[],incaps:[],feriados:[],fex:{}};
const ESTATUS={1:"Asistencia",2:"Ausencia",3:"Incapacidad",4:"Libre",5:"Vacaciones"};
let PUNTOS=[];
const TRASH='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
const ES_BK=a=>!!a.bk;
const nomH=a=>esc(a.nombre)+(a.bk?'<i class="bkc">BK</i>':"");
const ptoH=a=>esc(a.punto||"");
const nomX=a=>a.nombre+(a.bk?" BK":"");
const ptoX=a=>(a.punto||"");
const isoDow=f=>new Date(f+"T00:00:00Z").getUTCDay();
const histEn=(arr,f)=>{let r=null;if(arr)for(const x of arr)if(x.d<=f)r=x;return r};
const libreDe=(a,f)=>{const h=histEn(a.lh,f);return h?h.w:a.libre};
/* Toda la planilla hace jornadas de 9 horas: la salida es la entrada + 9. */
const mas9=e=>{const[H,M]=e.split(":").map(Number);return `${String((H+9)%24).padStart(2,"0")}:${String(M).padStart(2,"0")}`};
const horasDe=(a,f)=>{const h=histEn(a.hh,f);return h?{e:h.e,s:h.s}:{e:a.hent,s:a.hsal||mas9(a.hent)}};
const libreAuto=(a,f)=>isoDow(f)===libreDe(a,f)&&(!a.ingreso||f>=a.ingreso);
const cambiarHorario=(a,k,v)=>{a.hh??=[{d:"0000-00-00",e:a.hent,s:a.hsal||mas9(a.hent)}];let u=a.hh[a.hh.length-1];if(u.d!==HOY_ISO){u={...u,d:HOY_ISO};a.hh.push(u)}u[k]=v;if(k==="e")u.s=mas9(v);const n=a.hh.length;if(n>=2&&a.hh[n-1].e===a.hh[n-2].e&&a.hh[n-1].s===a.hh[n-2].s)a.hh.pop();const z=a.hh[a.hh.length-1];a.hent=z.e;a.hsal=z.s;if(a.hh.length===1)delete a.hh};
const cambiarLibre=(a,w)=>{if(w===libreDe(a,HOY_ISO))return;a.lh??=[{d:"0000-00-00",w:a.libre}];const u=a.lh[a.lh.length-1];if(u.d===HOY_ISO)u.w=w;else a.lh.push({d:HOY_ISO,w});const n=a.lh.length;if(n>=2&&a.lh[n-1].w===a.lh[n-2].w)a.lh.pop();if(a.lh.length===1)delete a.lh;a.libre=w};
/* Horario de una backup desde un día: se mantiene en los siguientes hasta el próximo cambio. */
const cambiarHorarioDesde=(a,f,k,v)=>{a.hh??=[{d:"0000-00-00",e:a.hent,s:a.hsal||mas9(a.hent)}];let u=a.hh.find(x=>x.d===f);if(!u){u={...histEn(a.hh,f),d:f};a.hh.push(u);a.hh.sort((x,y)=>x.d<y.d?-1:1)}u[k]=v;if(k==="e")u.s=mas9(v);const o=[];a.hh.forEach(x=>{const p=o[o.length-1];if(!p||p.e!==x.e||p.s!==x.s)o.push(x)});const z=histEn(o,HOY_ISO)||o[0];a.hent=z.e;a.hsal=z.s;if(o.length>1)a.hh=o;else delete a.hh};
/* Semana de una backup: punto y horario día por día. */
const semanaBK=a=>`<span class="mut cb">Punto y horario por día. Si un día no lo cambias, sigue el último.</span>${wkNav(lunesDe(SEL))}${semanaIso(iso(ANIO,MES,SEL)).map(f=>{const p=puntoDe(a,f)||"",h=horasDe(a,f),lista=p&&!PUNTOS.includes(p)?[p,...PUNTOS]:PUNTOS;
  return `<div class="bkd ${f===HOY_ISO?"hoy":""}"><div class="bkp"><b>${SEMLARGO[isoDow(f)].slice(0,3)} ${Number(f.slice(8))}</b><select data-pdd="${a.id}:${f}" aria-label="Punto del ${SEMLARGO[isoDow(f)]}"><option value="" ${p?"":"selected"}>(Sin punto)</option>${lista.map(x=>`<option value="${esc(x)}" ${x===p?"selected":""}>${esc(x)}</option>`).join("")}<option value="__nuevo">＋ Punto nuevo…</option></select></div><div class="bkh"><div class="hq"><small>Entrada</small>${selHora(`hd:e:${a.id}:${f}`,h.e)}</div><div class="hq"><small>Salida</small>${selHora(`hd:s:${a.id}:${f}`,h.s)}</div></div></div>`}).join("")}`;
const semanaIso=f=>{const d=new Date(f+"T00:00:00Z"),w=d.getUTCDay(),l=d.getTime()-(w===0?6:w-1)*864e5;return [...Array(7)].map((_,i)=>new Date(l+i*864e5).toISOString().slice(0,10))};
const tieneMarca=(id,f)=>{const m=DATOS.marcas[f]&&DATOS.marcas[f][id];return !!(m&&(m.e||m.s))};
const diasLibreValidos=(a,f)=>semanaIso(f).filter(x=>x===f||(!tieneMarca(a.id,x)&&![2,3,4,5].includes(DATOS.est[x]&&DATOS.est[x][a.id])));
const rangoIso=(f1,f2)=>{const r=[];let t=new Date(f1+"T00:00:00Z"),e=new Date(f2+"T00:00:00Z");for(let n=0;t<=e&&n<62;n++){r.push(t.toISOString().slice(0,10));t=new Date(t.getTime()+864e5)}return r};
const agregarIngreso=(n,p,f,bk,he)=>{n=n.toUpperCase();const d=Number(f.slice(8)),nid=DATOS.asesoras.length;INGRESOS.push({n:n+(bk?" BK":""),d,p,id:nid});DATOS.asesoras.push({id:nid,nombre:n,punto:p,punto0:p,hent:he||"10:00",hsal:mas9(he||"10:00"),libre:2,ingreso:f,...(bk?{bk:true}:{})});reconstruir()};
const puntoDe=(a,f)=>{const h=histEn(a.ph,f);return h?h.p:a.punto};
const sigDia=f=>{const d=new Date(f+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)};
/* Puntos distintos (en orden) en que estuvo una persona entre dos fechas. */
const puntosEn=(a,f1,f2)=>{const r=[];for(let f=f1;f<=f2;f=sigDia(f)){const p=puntoDe(a,f)||"";if(!r.includes(p))r.push(p)}return r};
const ptoLista=(ps,sep)=>ps.length===1&&!ps[0]?"":ps.map(x=>x||"sin punto").join(sep);
/* Pone a la persona en el punto np desde "desde"; con "hasta" vuelve al punto que tenía después. Todo queda con fecha. */
const asignarPunto=(a,np,desde,hasta)=>{
  a.ph??=[{d:"0000-00-00",p:a.punto}];const ph=a.ph,fin=hasta?sigDia(hasta):null,despues=fin?(histEn(ph,fin)||ph[0]).p:null;
  const base=ph.filter(x=>x.d<desde),resto=ph.filter(x=>fin?x.d>=fin:x.d>desde);
  let nl=[...base,{d:desde,p:np}];if(fin&&!resto.some(x=>x.d===fin))nl.push({d:fin,p:despues});
  nl=[...nl,...resto].sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);
  const o=[];nl.forEach(x=>{if(!o.length||o[o.length-1].p!==x.p)o.push(x)});
  if(o.length>1)a.ph=o;else delete a.ph;
  a.punto=(histEn(o,HOY_ISO)||o[0]).p};
const cambiarPunto=(a,np)=>{if(np===a.punto)return;a.ph??=[{d:"0000-00-00",p:a.punto}];const u=a.ph[a.ph.length-1];if(u.d===HOY_ISO)u.p=np;else a.ph.push({d:HOY_ISO,p:np});const n=a.ph.length;if(n>=2&&a.ph[n-1].p===a.ph[n-2].p)a.ph.pop();if(a.ph.length===1)delete a.ph;a.punto=np};
const comPuntos=()=>{const m1=iso(ANIO,MES,1),mN=iso(ANIO,MES,DIAS_MES),r=[];AS.forEach(a=>{if(!a.ph||a.ph.length<2)return;const t=[];a.ph.forEach((x,i)=>{const nx=a.ph[i+1];if(nx&&nx.d<=m1)return;if(x.d>mN)return;const d1=x.d<=m1?1:Number(x.d.slice(8)),d2=nx?(nx.d>mN?DIAS_MES:Number(nx.d.slice(8))-1):DIAS_MES;if(d2>=d1)t.push(`del ${d1} al ${d2} en ${x.p||"sin punto"}`)});if(t.length>1)r.push(`Cambio de punto – ${nomX(a)}: ${t.join(" · ")}`)});return r};
const quitarMarca=(id,f)=>{if(DATOS.marcas[f])delete DATOS.marcas[f][id]};
const libreResuelto=(a,f)=>semanaIso(f).some(x=>x!==f&&DATOS.est[x]&&DATOS.est[x][a.id]===4);
/* La semana tiene libre si algún día está en Libre (o su día libre fijo quedó vacío); o si toda la semana es incapacidad/vacaciones. */
const libreOk=(a,f)=>{const sem=semanaIso(f),es=x=>DATOS.est[x]&&DATOS.est[x][a.id];
  if(sem.some(x=>es(x)===4||(libreAuto(a,x)&&!tieneMarca(a.id,x)&&es(x)==null)))return true;
  return sem.filter(x=>!libreAuto(a,x)&&(x<=HOY_ISO||es(x)!=null||tieneMarca(a.id,x))).every(x=>(es(x)===3||es(x)===5)&&!tieneMarca(a.id,x))};
const libreFalta=(a,f)=>semanaIso(f)[0]===semanaIso(HOY_ISO)[0]&&libreAuto(a,f)&&!libreOk(a,f);
const libreTrabajado=(a,f,sm)=>sm?(libreAuto(a,f)&&!libreResuelto(a,f)):(libreFalta(a,f)&&tieneMarca(a.id,f));
/* Una sola persona libre por semana: deja un solo día libre (n) y el resto trabajado. */
const fijarLibre=(a,n)=>{semanaIso(n).forEach(x=>{const e=(DATOS.est[x]??={}),v=e[a.id];
  if(x===n){if(libreAuto(a,x))delete e[a.id];else e[a.id]=4}
  else if(v===4)delete e[a.id]})};
const choquesLibre=()=>{const r=[];AS.forEach(a=>{for(let d=1;d<=DIAS_MES;d++)if(libreFalta(a,iso(ANIO,MES,d)))r.push({a,d})});return r};
let CAMB_AB=false;
const cambiosLista=(f1,f2)=>{const r=[],dd=d=>`${Number(d.slice(8))}/${Number(d.slice(5,7))}`;AS.forEach(a=>{
  (a.ph||[]).forEach((x,i)=>{if(i&&x.d>=f1&&x.d<=f2)r.push(`Punto – ${nomX(a)}: de ${a.ph[i-1].p||"sin punto"} a ${x.p||"sin punto"} desde el ${dd(x.d)}`)});
  (a.lh||[]).forEach((x,i)=>{if(i&&x.d>=f1&&x.d<=f2)r.push(`Libre – ${nomX(a)}: de ${SEMLARGO[a.lh[i-1].w]} a ${SEMLARGO[x.w]} desde el ${dd(x.d)}`)});
  (a.hh||[]).forEach((x,i)=>{if(i&&x.d>=f1&&x.d<=f2){const q=a.hh[i-1],t=[];if(q.e!==x.e)t.push(`entrada ${ampm(q.e)} a ${ampm(x.e)}`);if(q.s!==x.s)t.push(`salida ${ampm(q.s)} a ${ampm(x.s)}`);if(t.length)r.push(`Horario – ${nomX(a)}: ${t.join(", ")} desde el ${dd(x.d)}`)}})});return r};
const avisoCambios=()=>{const sw=semanaIso(HOY_ISO),c=cambiosLista(sw[0],sw[6]);return c.length?`<div class="card" style="padding:0;margin:8px 0;overflow:hidden"><button data-cambab="1" aria-expanded="${CAMB_AB}" style="all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:9px 14px;font-weight:700;font-size:13px;color:#57585A"><span>Cambios de la semana</span><span><b style="color:#1AB5D0">${c.length}</b> ${CAMB_AB?"▲":"▼"}</span></button>${CAMB_AB?`<div style="padding:0 14px 10px;font-size:12.5px;color:#57585A;display:grid;gap:4px">${c.map(x=>`<div>${esc(x)}</div>`).join("")}</div>`:""}</div>`:""};
const darBaja=(id,f,m)=>{BAJAS.push({id,n:AX[id].nombre,p:AX[id].punto,d:Number(f.slice(8)),m});AX[id].baja=f;reconstruir()};

/* Lista oficial (9 dic 2026): orden, ortografía de puntos y nombres, y dos puntos corregidos. */
function listaOficial(ax,notas){
  const k=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
  const orden=["NAZARET CAMPOS","BARBERENA","CAMPOS ULLOA","REINA ISABEL","MARITZA","AURA LILA","HANNIA CHANTO","CRISTY","HANI LIMBERG","YORLENY","EVANY","LUISA","TAINA","MARIA BELEN","KATTIA","SILVIA","YORLYN","SOLANO","HEIDY","KATHERINE","YAMILETH","URANIA","JACKELINE","MARTINEZ LOPEZ","MARA JESUS","MASIS","ANDREINA","JIMENA","CAROLINA"];
  const fx=x=>typeof x==="string"?x.replace(/SANTO DOMINDO/gi,"SANTO DOMINGO").replace(/MXMSAN/gi,"MXM SAN"):x;
  ax.forEach(a=>{const i=orden.findIndex(o=>k(a.nombre).includes(o));if(i>=0)a.orden=i;
    a.nombre=a.nombre.toUpperCase().replace(/^ANGUIE /,"ANGIE ");a.punto=fx(a.punto);a.punto0=fx(a.punto0);if(a.ph)a.ph.forEach(h=>h.p=fx(h.p))});
  Object.values(DATOS.notas).forEach(m=>{(m.ingresos||[]).forEach(x=>{x.n=x.n.toUpperCase();x.p=fx(x.p)});(m.bajas||[]).forEach(x=>x.p=fx(x.p))});
  const mover=(clave,punto)=>{const a=ax.find(a=>k(a.nombre).includes(clave));if(a){a.punto=a.punto0=punto;delete a.ph}};
  mover("MARA JESUS","MXM ESCAZU");mover("MARIA BELEN","MXM SAN GERARDO");
}

/* Corrige lo que quedó de las pruebas y pone los horarios de toda la planilla (9 dic 2026). */
function ajustesPlanilla(ax){
  const k=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
  const de=c=>ax.find(a=>k(a.nombre).includes(c));
  const punto=(c,p)=>{const a=de(c);if(a){a.punto=a.punto0=p;delete a.ph}};
  punto("NAZARET CAMPOS","MXM SAN RAMON");punto("MARA JESUS","MXM ESCAZU");punto("MARIA BELEN","MXM SAN GERARDO");
  const h=de("HANNIA CHANTO");if(h)Object.values(DATOS.est).forEach(e=>{if(e[h.id]===5)delete e[h.id]});
  const nueve=["HANNIA CHANTO","CRISTY","TAINA","MARA JESUS","KATTIA","YAMILETH","URANIA"],ocho=["ANDREINA"];
  ax.forEach(a=>{const n=k(a.nombre),e=ocho.some(c=>n.includes(c))?"08:00":nueve.some(c=>n.includes(c))?"09:00":"10:00";a.hent=e;a.hsal=mas9(e);delete a.hh});
}

/* Quita restos: estatus encima de una marca, y "asistencias" sin marca que dejó un cambio de libre. */
function limpiarRestos(ax){
  Object.entries(DATOS.est).forEach(([f,e])=>Object.keys(e).forEach(id=>{const a=ax[id];if(!a)return;
    if(e[id]>1&&tieneMarca(a.id,f))delete e[id];
    else if(e[id]===1&&!tieneMarca(a.id,f)&&libreAuto(a,f)&&libreResuelto(a,f))delete e[id]}));
}

/* Las que estaban libres el miércoles 9 dic tienen el miércoles como día libre fijo. */
function libresMiercoles(ax){
  const k=t=>String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
  ["BARBERENA","AURA LILA","EVANY","YORLYN"].forEach(c=>{const a=ax.find(a=>k(a.nombre).includes(c));if(!a)return;a.libre=3;delete a.lh;
    const e=DATOS.est["2026-12-08"];if(e&&e[a.id]===1&&!tieneMarca(a.id,"2026-12-08"))delete e[a.id]});
}

function reconstruir(){
  DIAS_MES=new Date(Date.UTC(ANIO,MES+1,0)).getUTCDate();
  const cm=claveMes(), hm=HOY_ISO.slice(0,7);
  HOY=cm===hm?Number(HOY_ISO.slice(8)):(cm<hm?99:0);
  const n=notasMes();
  n.inc.no??={};n.inc.abre??={};INC=n.inc;BAJAS=n.bajas;INGRESOS=n.ingresos;COMS=n.coms;INCAPS=n.incaps;FERIADOS=n.feriados;FEX=n.fex;OCULTOS=n.ocultos??=[];
  DATOS.visitas??={};
  AX=DATOS.asesoras;
  AX.forEach(a=>{if(/^BK\s+/i.test(a.nombre)||/\s+BK$/i.test(a.nombre)){a.nombre=a.nombre.replace(/^BK\s+/i,"").replace(/\s+BK$/i,"").trim();a.bk=true}});
  if(!DATOS.mig1){const l=AX.find(a=>a.id===9&&/LUISA ARCIA/i.test(a.nombre));if(l){l.punto="";l.punto0=""}DATOS.mig1=1}
  if(!DATOS.mig2){const fx=x=>typeof x==="string"?x.replace(/GERERDO/gi,"GERARDO"):x;AX.forEach(a=>{a.punto=fx(a.punto);a.punto0=fx(a.punto0);if(a.ph)a.ph.forEach(h=>h.p=fx(h.p))});DATOS.mig2=1}
  if(!DATOS.mig3){AX.forEach(a=>{if(/^BACKUP/i.test(a.punto||"")){a.punto="";a.punto0="";a.bk=true}});DATOS.mig3=1}
  if(!DATOS.mig4){listaOficial(AX,n);DATOS.mig4=1}
  if(!DATOS.mig5){ajustesPlanilla(AX);DATOS.mig5=1}
  limpiarRestos(AX);
  if(!DATOS.mig7){libresMiercoles(AX);DATOS.mig7=1}
  const pos=a=>a.orden??a.id;
  const r0={};AX.forEach(a=>{const k=a.punto||"#"+a.id;if(r0[k]==null||pos(a)<r0[k])r0[k]=pos(a)});
  AS=AX.filter(a=>!a.oculta&&(!a.baja||a.baja.slice(0,7)>=cm)).sort((x,y)=>r0[x.punto||"#"+x.id]-r0[y.punto||"#"+y.id]||pos(x)-pos(y));
  PUNTOS=[...new Set(AS.map(a=>a.punto0||a.punto).concat(AS.map(a=>a.punto)))].filter(Boolean).sort();
  const def=(a,k,v)=>Object.defineProperty(a,k,{value:v,enumerable:false,writable:true,configurable:true});
  AS.forEach(a=>{
    const marcas={},estatus={};
    for(let d=1;d<=DIAS_MES;d++){
      const i=iso(ANIO,MES,d), m=DATOS.marcas[i]&&DATOS.marcas[i][a.id];
      if(m&&(m.e||m.s))marcas[d]=m;
      let c=DATOS.est[i]&&DATOS.est[i][a.id];
      if(c==null){if(marcas[d])c=1;else if(libreAuto(a,i)&&!libreResuelto(a,i))c=4}
      if(c!=null)estatus[d]=c;
    }
    def(a,"marcas",marcas);def(a,"estatus",estatus);def(a,"parcial",{});
  });
}
const setMarca=(id,f,tipo,h)=>{const m=((DATOS.marcas[f]??={})[id]??={});if(h){m[tipo]=h;const e=DATOS.est[f];if(e&&e[id]>1)delete e[id]}else delete m[tipo]};
const setEst=(id,f,c)=>{const e=(DATOS.est[f]??={});if(c==null)delete e[id];else e[id]=c};
const idsPunto=()=>PUNTOS;
let SEL=HOY_ISO===iso(ANIO,MES,hoyD.getDate())?hoyD.getDate():1, BV="dia", CAMB={}, ACSEL={}, EJ={};
const hh=m=>`${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;

/* ---------- Estado de la pantalla ---------- */
let vista="fot", COLA=[], pos=0, form={}, resultado=[], FECHA_CAP=HOY_ISO, progreso={i:0,n:0,msg:""}, lector=null;

/* ---------- Iconos ---------- */
const I={
  cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.500" r="3.500"/></svg>',
  home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
  cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  xls:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12l5 6M14 12l-5 6"/></svg>',
  warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.500 20h19z"/><path d="M12 10v4.500M12 17.500v.01"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>',
  back:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
  chev:'<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/></svg>',
  prev:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
  next:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
};

/* ---------- Cálculos ---------- */
const totales=a=>{const t={1:0,2:0,3:0,4:0,5:0};Object.values(a.estatus).forEach(c=>t[c]++);return t};
const hoyTrabajando=()=>AS.filter(a=>a.marcas[HOY]).length;
const sinSalida=()=>AS.filter(a=>a.marcas[HOY]&&a.marcas[HOY].e&&!a.marcas[HOY].s);
const libresHoy=()=>AS.filter(a=>a.estatus[HOY]===4).length;
/* ---------- Pantallas ---------- */
const top=(t1,t2,atras)=>`<header class="top">${atras?`<button class="back" data-act="${atras}" aria-label="Volver">${I.back}</button>`:`<img src="logo.png" alt="TRIXO">`}<div><div class="t1">${t1}</div><div class="t2">${t2}</div></div></header>`;
const nav=a=>`<nav class="nav" aria-label="Secciones">${[["fot","Fotos",I.cam],["bit","Marcas",I.list],["vis","Visitas",I.pin],["rep","Reporte",I.xls]].map(([k,l,ic])=>`<button data-go="${k}" ${a===k?'aria-current="page"':""}>${ic}${l}</button>`).join("")}</nav>`;

/* ---------- Fotos: subir, leer y revisar una por una ---------- */
const mins=h=>{const[H,M]=h.split(":").map(Number);return H*60+M};
const tarde=(a,e,f)=>mins(e)>mins(horasDe(a,f||HOY_ISO).e)+10;
const salioAntes=(a,m,f)=>!!(m&&m.s&&mins(m.s)<mins(horasDe(a,f).s)-10&&(!m.e||mins(m.s)>mins(m.e)));
/* Avisos de una celda con marca: libre trabajado, cambio de punto, tardía y salida anticipada. k=clave, c=etiqueta corta, t=mensaje para Nuria. */
const alertasCelda=(a,d)=>{
  const m=a.marcas[d];if(!m)return[];
  const f=iso(ANIO,MES,d),h=horasDe(a,f),r=[],dd=x=>`${Number(x.slice(8))}/${Number(x.slice(5,7))}`;
  if(libreTrabajado(a,f))r.push({k:"libre",c:"Asignar libre",t:`Nuria, ${a.nombre} trabajó el ${dd(f)}, que era su día libre. Por favor asígnale otro día libre de esta misma semana en el que no haya marcado. Gracias.`});
  (a.bk?[]:a.ph||[]).forEach((x,i)=>{if(!i||x.d>f||x.d<iso(ANIO,MES,1))return;for(let g=Number(x.d.slice(8));g<d;g++)if(a.marcas[g])return;r.push({k:"punto",c:"Nuevo punto",t:`Nuria, desde el ${dd(x.d)} ${a.nombre} pasó de ${a.ph[i-1].p||"sin punto"} a ${x.p||"sin punto"}.`})});
  if(m.e&&tarde(a,m.e,f))r.push({k:"tarde",c:"Tardía",t:`Llegó tarde: entró a las ${ampm(m.e)} y su horario es a las ${ampm(h.e)}`});
  if(salioAntes(a,m,f))r.push({k:"sal",c:"Salió antes",t:`Salida anticipada: salió a las ${ampm(m.s)} y su horario termina a las ${ampm(h.s)}`});
  return r};
const salidasAnt=()=>{const r=[];AS.forEach(a=>Object.keys(a.marcas).forEach(d=>{const x=alertasCelda(a,Number(d)).find(y=>y.k==="sal");if(x)r.push(`Salida anticipada – ${nomX(a)} (${fd(Number(d))}): ${x.t.replace("Salida anticipada: ","")}`)}));return r};
const listaMotor=()=>AS.map(a=>({id:String(a.id),nombre:a.nombre.replace(/^BK\s+/i,"").replace(/\s+BK$/i,""),punto:a.punto}));
const ctxMotor=()=>{const m={},h={};AS.forEach(a=>{const x=DATOS.marcas[FECHA_CAP]&&DATOS.marcas[FECHA_CAP][a.id];if(x)m[a.id]={entrada:x.e,salida:x.s};h[a.id]={entrada:horasDe(a,FECHA_CAP).e}});return{fecha:FECHA_CAP,marcasHoy:m,horarios:h}};
const fdd=f=>`${Number(f.slice(8))}/${Number(f.slice(5,7))}`;

const estatusDe=(a,f)=>{const e=DATOS.est[f]&&DATOS.est[f][a.id];if(e!=null)return e;if(tieneMarca(a.id,f))return 1;return libreAuto(a,f)&&!libreResuelto(a,f)?4:null};
function tablaFotos(){
  const dm=DATOS.marcas[FECHA_CAP]||{}, st=a=>{const c=estatusDe(a,FECHA_CAP);return c!=null&&c!==1?c:null};
  const sin=a=>st(a)!=null&&!tieneMarca(a.id,FECHA_CAP);
  const ne=AS.filter(a=>!sin(a)&&!(dm[a.id]&&dm[a.id].e)).length,ns=AS.filter(a=>!sin(a)&&!(dm[a.id]&&dm[a.id].s)).length;
  const bx=ok=>ok?`<span style="display:inline-grid;place-items:center;width:20px;height:20px;border-radius:5px;background:#1AB5D0;color:#fff;font-weight:800;font-size:14px">✓</span>`:`<span style="display:inline-block;width:20px;height:20px;border-radius:5px;border:2px solid #57585A;box-sizing:border-box"></span>`;
  const guion=`<span style="color:#9AA3A8;font-weight:700">—</span>`;
  return `<div class="card" style="padding:0;margin-top:10px;overflow:hidden"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#57585A;color:#fff;text-align:center"><th style="text-align:left;padding:8px 10px">Asesora</th><th style="padding:8px 6px">Entrada<br><small>faltan ${ne}</small></th><th style="padding:8px 6px">Salida<br><small>faltan ${ns}</small></th></tr></thead><tbody>${AS.map(a=>{const m=dm[a.id]||{},c=st(a),x=sin(a);return `<tr data-q="${llave(a)}" style="border-top:1px solid #e6e8ea"><td style="padding:7px 10px">${nomH(a)}${c?`<i class="stb" style="background:var(--s${c})">${ESTATUS[c]}</i>`:""}<small style="display:block;color:#57585A;font-size:11.5px">${esc(puntoDe(a,FECHA_CAP)||"")||(a.bk?"Sin punto asignado":"&nbsp;")}</small></td><td style="text-align:center">${x?guion:bx(!!m.e)}</td><td style="text-align:center">${x?guion:bx(!!m.s)}</td></tr>`}).join("")}</tbody></table></div>`;
}
function vFot(){
  return top("Fotos","")+`<div class="scroll">
    <button class="btn" data-act="leer" aria-label="Subir fotos">${I.cam}Subir</button>
    <input id="archivos" type="file" accept="image/*" multiple hidden>
    <input class="busq" type="search" autocomplete="off" placeholder="🔍 Buscar por nombre, apellido o punto" value="${esc(QB)}">
    ${tablaFotos()}
    <div><button class="btn" data-act="nuevoing"><b>＋</b> Ingreso</button></div>
  </div>`+nav("fot");
}
function vLeyendo(){
  const p=progreso.n?Math.round((progreso.i/progreso.n)*100):5;
  return top("Leyendo fotos","Esto toma un rato")+`<div class="scroll"><div class="card fin"><div class="chip">${esc(progreso.msg||`Leyendo foto ${Math.min(progreso.i+1,progreso.n)} de ${progreso.n}…`)}</div><div class="prog" style="width:100%"><i style="width:${Math.max(p,5)}%"></i></div><p class="mut">No cierres la app. La primera vez baja unos archivos del lector.</p></div></div>`;
}

/* Avisos de color: rojo = error o conflicto, ámbar = dudoso. */
function anomalias(f,sel,hora,fecha){
  const l=f.l, r={nombre:null,hora:null,fecha:null,conflicto:false};
  if(sel==null)r.nombre={n:"rev",t:l&&l.candidatas&&l.candidatas.length?"Dos asesoras se parecen: toca la correcta.":"No se reconoció a la asesora: elígela."};
  else if(l&&l.nombreEstado==="sugerida"&&form.asesora==null)r.nombre={n:"rev",t:"Es una sugerencia: confirma que sea ella."};
  if(fecha!==FECHA_CAP||(l&&l.fechaEstado==="distinta"&&form.fecha==null))r.fecha={n:"bad",t:l&&l.fechaLeida&&l.fechaLeida!==FECHA_CAP?`La foto dice ${fdd(l.fechaLeida)}, pero estás capturando el ${fdd(FECHA_CAP)}.`:`Distinta a la fecha que se está capturando (${fdd(FECHA_CAP)}).`};
  if(!hora){r.hora={n:"rev",t:"No se alcanzó a leer la hora. Míralo en el reloj y escríbela."};return r}
  const h=mins(hora), ent=h<12*60, a=sel!=null?AX[sel]:null, ex=a&&DATOS.marcas[fecha]&&DATOS.marcas[fecha][a.id];
  if(a&&ex&&((ent&&ex.e)||(!ent&&ex.s))){r.conflicto=true;r.hora={n:"bad",t:`Ya tiene ${ent?"entrada":"salida"} guardada (${ampm(ent?ex.e:ex.s)}). No se cambia desde aquí; edítala en Marcas.`};return r}
  if(a&&!ent&&ex&&ex.e&&h<=mins(ex.e)){r.hora={n:"bad",t:"La salida es antes que la entrada."};return r}
  if(h<5*60||h>=23*60){r.hora={n:"bad",t:"Hora fuera de lo normal."};return r}
  if(a&&libreTrabajado(a,fecha,1)){r.hora={n:"warn",t:"Marca en su día libre. Avísale a Nuria para definir el libre en Marcas."};return r}
  if(a&&!ent&&!(ex&&ex.e)){r.hora={n:"warn",t:"Es una salida y no hay entrada guardada ese día."};return r}
  if(a&&ent&&tarde(a,hora,fecha)){r.hora={n:"warn",t:`Llegada tarde (su hora de entrada es ${ampm(horasDe(a,fecha).e)}).`};return r}
  if(l&&form.hora==null&&(l.horaEstado==="inferida"||l.horaEstado==="ambigua")){r.hora={n:"warn",t:"La app dedujo si es de la mañana o de la tarde: confírmalo en la foto."};return r}
  return r;
}
let QF="", QB="", HEXP=new Set();
const llave=a=>esc(norm(a.nombre+" "+a.punto+" "+(puntoDe(a,iso(ANIO,MES,SEL))||"")));
/* Oculta las filas que no coinciden con lo escrito en el buscador. */
const filtrar=()=>{const q=norm(QB).split(/\s+/).filter(Boolean);document.querySelectorAll("[data-q]").forEach(el=>{el.style.display=q.every(w=>el.dataset.q.includes(w))?"":"none"})};
/* Hora en formato de reloj: hora, minutos y AM/PM (nunca 19:00). Guarda en 24 h por dentro. */
const selHora=(key,val)=>{const H=val?Number(val.split(":")[0]):null,M=val?Number(val.split(":")[1]):null,h12=H==null?"":(H%12||12),ap=H==null?"":(H>=12?"PM":"AM");
  const o=(v,t,sel)=>`<option value="${v}" ${sel?"selected":""}>${t}</option>`;
  return `<span class="h3" id="${key}" data-h3="${key}"><select data-hh aria-label="Hora">${o("","--",h12==="")}${[...Array(12)].map((_,i)=>o(i+1,i+1,h12===i+1)).join("")}</select>:<select data-hm aria-label="Minutos">${o("","--",H==null)}${[...Array(60)].map((_,i)=>{const t=String(i).padStart(2,"0");return o(t,t,H!=null&&M===i)}).join("")}</select><select data-hap aria-label="AM o PM">${o("","--",ap==="")}${o("AM","AM",ap==="AM")}${o("PM","PM",ap==="PM")}</select></span>`};
const valHora=el=>{const h=el.querySelector("[data-hh]").value,m=el.querySelector("[data-hm]").value,a=el.querySelector("[data-hap]").value;if(!h||!a)return null;return `${String((Number(h)%12)+(a==="PM"?12:0)).padStart(2,"0")}:${m||"00"}`};
/* Lupa: filtra por cualquier parte del nombre, apellido o punto (sin importar tildes ni mayúsculas). */
function resultadosBusqueda(cand){
  const q=norm(QF).split(/\s+/).filter(Boolean);
  const hit=q.length?AS.filter(a=>{const t=norm(a.nombre+" "+a.punto);return q.every(w=>t.includes(w))}):(cand?cand.map(i=>AX[i]):[]);
  if(!hit.length)return q.length?'<span class="mut" style="padding:10px 12px;display:block">Sin coincidencias. Prueba con otra parte del nombre.</span>':"";
  return hit.slice(0,8).map(a=>`<button data-pickf="${a.id}"><b>${esc(a.nombre)}</b><small>${esc(a.punto)}</small></button>`).join("");
}
function vRevisar(){
  const f=COLA[pos], n=COLA.length, l=f.l;
  const cab=top("Revisar foto",`Foto ${pos+1} de ${n}`,"fot");
  const prog=`<div class="prog"><i style="width:${(pos/n)*100}%"></i></div>`;
  const foto=`<button class="fotoreal ${f.z?"full":""}" data-zoomf aria-label="${f.z?"Reducir la foto":"Ver la foto completa"}"><img src="${f.url}" alt="Foto de la marca"><span>${f.z?"Toca para reducir":"Toca para ver completa"}</span></button>`;
  const sel=form.asesora!==undefined?form.asesora:(l.asesoraId!=null?Number(l.asesoraId):null);
  const hora=form.hora!==undefined?form.hora:(l.hora||"");
  const fecha=form.fecha||FECHA_CAP;
  const an=anomalias(f,sel,hora,fecha);
  const msg=x=>x?`<span class="msg ${x.n}">${esc(x.t)}</span>`:"";
  const cls=x=>x?(x.n==="bad"?"bad":x.n==="warn"?"warn":"rev"):"";
  const cand=l.candidatas&&l.candidatas.length?l.candidatas.map(c=>Number(c.id)):null;
  const opts=(cand&&form.asesora==null&&!form.todas?cand:AS.map(a=>a.id)).map(id=>`<option value="${id}" ${sel===id?"selected":""}>${esc(AX[id].nombre)} · ${esc(AX[id].punto)}</option>`).join("");
  const tipo=hora?(mins(hora)<12*60?"e":"s"):null;
  const posibles=(l.horasPosibles||[]).filter(h=>h!==hora).slice(0,4);
  const bloqueNombre=sel!=null&&!form.corr&&!an.nombre
    ?`<div class="campo"><span class="et">Asesora y punto <span class="est ok">Reconocida en la lista</span></span><div class="pred"><div><b>${esc(AX[sel].nombre)}</b><small>${esc(AX[sel].punto)}</small></div><button class="btn chico" data-act="corr">Corregir</button></div></div>`
    :`<div class="campo busca ${cls(an.nombre)}"><label for="fq">Asesora <span class="est ${an.nombre?"rev":"ok"}">${an.nombre?"Buscar":"Corrigiendo"}</span></label>
      <input id="fq" type="search" autocomplete="off" placeholder="🔍 Escribe nombre, apellido o punto" value="${esc(QF)}">
      <div class="res" id="fres">${resultadosBusqueda(cand)}</div>${msg(an.nombre)}</div>${sel!=null?`<div class="campo"><span class="et">Punto <span class="est ok">Según la lista</span></span><div class="mut" style="font-size:16px;font-weight:700;color:#1D2326">${esc(AX[sel].punto)}</div></div>`:""}`;
  const listo=sel!=null&&hora&&!an.conflicto;
  return cab+`<div class="scroll">${prog}<div class="rv"><div>${foto}</div><div class="rvc">
    ${l.estado==="ilegible"?`<div class="alerta bad">${I.warn}<div>No se pudo leer nada de esta foto. Mírala y llena los datos a mano, o salta la foto.</div></div>`:""}
    ${bloqueNombre}
    <div><button class="btn" data-act="nuevoing"><b>＋</b> Ingreso</button> <span class="mut">si no está en la lista</span></div>
    <div class="dos">
      <div class="campo ${cls(an.fecha)}"><label for="ffe">Fecha <span class="est ${an.fecha?"rev":"ok"}">${an.fecha?"Revisar":"Capturando"}</span></label><input id="ffe" type="date" value="${fecha}"></div>
      <div class="campo ${cls(an.hora)}"><label for="fh">Hora <span class="est ${an.hora?"rev":"ok"}">${an.hora?"Revisar":"Leída"}</span></label>${selHora("fh",hora)}</div>
    </div>
    ${msg(an.fecha)}${msg(an.hora)}
    ${posibles.length?`<div class="marcas"><span class="mut">Horas vistas en la foto:</span>${posibles.map(h=>`<button class="chip" data-hp2="${h}">${ampm(h)}</button>`).join("")}</div>`:""}
    ${tipo?`<div class="tipo ${tipo} ${an.hora&&an.hora.n==="bad"?"malo":""}">${tipo==="e"?"Entrada":"Salida"} · ${ampm(hora)}<small>${tipo==="e"?"hora de mañana":"hora de tarde"}</small></div>`:""}
    <div class="row" style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn" data-act="saltar">Saltar</button>
      <button class="btn" data-act="confirmar" ${listo?"":"disabled"}>Confirmar</button>
    </div></div></div></div>`;
}
function vFin(){
  const guard=resultado.filter(r=>r==="ok").length, salt=resultado.length-guard;
  return top("Listo","Fotos procesadas")+`<div class="scroll"><div class="card fin"><div class="ok">${I.check.replace("<svg",'<svg width="38" height="38"')}</div>
    <h2 class="h2" style="font-size:22px">${guard} marcas guardadas</h2>
    <p class="mut">${salt?`${salt} foto${salt>1?"s":""} se saltó. Puedes volver a subirla${salt>1?"s":""}.`:"Todo quedó guardado."}</p></div>
    <button class="btn" data-go="bit">Marcas</button>
    <button class="btn" data-go="rep">Reporte</button></div>`+nav("fot");
}
async function procesarArchivos(files){
  if(!files.length)return;
  COLA=[];resultado=[];pos=0;form={};progreso={i:0,n:files.length,msg:lector?"":"Preparando el lector (primera vez)…"};
  vista="leyendo";pintar();
  try{
    if(!lector){const{crearAdaptadorNavegador}=await import("../lectura/adaptador-navegador");lector=await crearAdaptadorNavegador()}
  }catch(e){toast("No se pudo preparar el lector. Revisa la conexión.");vista="fot";pintar();return}
  progreso.msg="";
  for(let i=0;i<files.length;i++){
    progreso.i=i;pintar();
    const file=files[i];let l;
    try{l=await leerFoto(file,lector.adaptador,listaMotor(),ctxMotor())}
    catch(e){l={estado:"ilegible",asesoraId:null,nombreEstado:"ninguna",candidatas:[],hora:null,horasPosibles:[],horaEstado:"falta",tipo:null,fechaEstado:"no_leida",fechaLeida:null,avisos:[]}}
    COLA.push({file,url:URL.createObjectURL(file),l,z:false});
  }
  pos=0;form={};vista="revisar";pintar();
}
function avanzar(r){resultado.push(r);pos++;form={};if(pos>=COLA.length){vista="fin";COLA.forEach(c=>URL.revokeObjectURL(c.url))}pintar()}

const fd=d=>`${d}/${MES+1}`;
const nc=a=>a.nombre.split(" ").slice(0,3).join(" ");
const norm=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const tardias=()=>{const m={};AS.forEach(a=>Object.entries(a.marcas).forEach(([d,x])=>{if(x.e&&tarde(a,x.e,iso(ANIO,MES,Number(d))))(m[a.id]??=[]).push([Number(d),x.e])}));return Object.entries(m).map(([id,l])=>({a:AX[id],n:l.length,l:l.map(([d,e])=>`${fd(d)} (${ampm(e)})`).join(" · ")}))};
const anticipadas=()=>{const m={};AS.forEach(a=>Object.entries(a.marcas).forEach(([d,x])=>{const f=iso(ANIO,MES,Number(d));if(salioAntes(a,x,f))(m[a.id]??=[]).push([Number(d),x.s,horasDe(a,f).s])}));return Object.entries(m).map(([id,l])=>({a:AX[id],n:l.length,l:l.map(([d,t,h])=>`${fd(d)} (${ampm(t)} en vez de ${ampm(h)})`).join(" · ")}))};
const ausencias=()=>{const m={};AS.forEach(a=>Object.entries(a.estatus).forEach(([d,c])=>{if(c===2)(m[a.id]??=[]).push(Number(d))}));return Object.entries(m).map(([id,l])=>({a:AX[id],n:l.length,l:l.map(fd).join(", ")}))};
const noTrabajaron=d=>AS.filter(a=>!a.marcas[d]&&![3,4,5].includes(a.estatus[d]));
const ac=(k,ph)=>`<div class="ac"><input data-ac="${k}" autocomplete="off" placeholder="${ph||"Escribe nombre o apellido"}" value="${ACSEL[k]!=null?esc(AX[ACSEL[k]].nombre):""}"><div class="sug" id="sug-${k}"></div>${ACSEL[k]!=null?`<span class="mut">Punto: <b>${esc(AX[ACSEL[k]].punto)}</b> (de la lista)</span>`:""}</div>`;
const tabla=(cab,filas,vacio,cols)=>filas.length?`<div class="mt"><div class="mr h" ${cols?`style="grid-template-columns:${cols}"`:""}>${cab.map(c=>`<span>${c}</span>`).join("")}</div>${filas.map(f=>`<div class="mr" ${cols?`style="grid-template-columns:${cols}"`:""}>${f.map(c=>`<span>${c}</span>`).join("")}</div>`).join("")}</div>`:`<p class="mut">${vacio}</p>`;
const np=(n,pt)=>`<b>${esc(n)}</b><small class="pp">${esc(pt||"")}</small>`;
const npA=a=>np(a.nombre,a.punto);
const wkNav=(l0)=>{const ini=Math.max(l0,1),fin=Math.min(l0+6,DIAS_MES);return `<div class="wkn"><button data-wk="-7" aria-label="Semana anterior">${I.prev}</button><button class="wkl" data-datebtn>${ini}–${fin} ${MESES[MES].slice(0,3).toLowerCase()}</button><input type="date" class="dj" data-jump tabindex="-1" aria-hidden="true" value="${ANIO}-${String(MES+1).padStart(2,"0")}-${String(SEL).padStart(2,"0")}"><button data-wk="7" aria-label="Semana siguiente">${I.next}</button></div>`};
const del=(t,i)=>`<button class="x" data-del="${t}:${i}" aria-label="Quitar">✕</button>`;
const ORIGEN={auto:["a","De la app"],man:["m","Nuria"],mix:["x","App + Nuria"]};
const sec=(k,titulo,sub,cuerpo,n=0,tipo="man")=>{const on=n>0&&!INC.no[k],ab=!!INC.abre[k],[oc,ot]=ORIGEN[tipo];
  return `<section class="card sc ${on?"on":""}"><div class="sh2"><button class="sh" data-ab="${k}" aria-expanded="${ab}"><span class="st2"><b>${titulo}</b><small>${sub}</small></span><span class="orig ${oc}">${ot}</span>${n?`<em class="pill">${n}</em>`:""}${I.chev}</button><button class="ck" data-ck="${k}" role="checkbox" aria-checked="${on}" aria-label="Incluir en el Excel" ${n?"":"disabled"}>${on?I.check:""}</button></div>${ab?`<div class="sb">${cuerpo}</div>`:""}</section>`};

const activa=k=>{const n={baja:BAJAS.length,ing:INGRESOS.length,aus:ausencias().length,tard:tardias().length,sant:anticipadas().length,feri:FERIADOS.length,incap:INCAPS.length,com:comAuto().length+COMS.length}[k];return n>0&&!INC.no[k]};
const comAuto=()=>comAutoRaw().filter(t=>!OCULTOS.includes(t));
const comAutoRaw=()=>[...sinSalida().map(a=>`Falta la salida de ${a.nombre} (${fd(HOY)})`),...comPuntos(),...cambiosLista(iso(ANIO,MES,1),iso(ANIO,MES,DIAS_MES)).filter(x=>!x.startsWith("Punto")),...choquesLibre().map(x=>`Falta definir el libre de la semana: ${nomX(x.a)} (${fd(x.d)}).`)];
function notasExcel(){
  const bl=(t,ls)=>`<div class="xh">${t}</div>${ls.map(x=>`<div class="xl2">${x}</div>`).join("")}`;
  let h="";
  if(activa("baja"))h+=bl("BAJAS",BAJAS.map(b=>`${esc(b.n)} · ${esc(b.p||"")} · baja ${fd(b.d)}${b.m?" · "+esc(b.m):""}`));
  if(activa("ing"))h+=bl("INGRESOS",INGRESOS.map(x=>`${esc(x.n)} · ingreso ${fd(x.d)} · ${esc(x.p)}`));
  if(activa("aus"))h+=bl("AUSENCIAS",ausencias().map(x=>`${esc(x.a.nombre)} · ${esc(x.a.punto)} · total ${x.n} · ${x.l}`));
  if(activa("sant"))h+=bl("SALIDAS ANTICIPADAS",anticipadas().map(x=>`${esc(x.a.nombre)} · ${esc(x.a.punto)} · total ${x.n} · ${x.l}`));
  if(activa("tard"))h+=bl("TARDÍAS",tardias().map(x=>`${esc(x.a.nombre)} · ${esc(x.a.punto)} · total ${x.n} · ${x.l}`));
  if(activa("feri"))h+=FERIADOS.map(d=>bl(`FERIADO NO TRABAJARON (${fd(d)})`,[...noTrabajaron(d),...(FEX[d]||[]).map(i=>AX[i])].sort((x,y)=>AS.indexOf(x)-AS.indexOf(y)).map(a=>`${esc(a.nombre)} · ${esc(a.punto)}`)));
  if(activa("incap"))h+=bl("INCAPACIDADES",INCAPS.slice().sort((x,y)=>AS.indexOf(x)-AS.indexOf(y)).map(x=>`${esc(AX[x.id].nombre)} · ${esc(AX[x.id].punto)} · ${fd(x.del)} al ${fd(x.al)}${x.m?" · "+esc(x.m):""}`));
  if(activa("com"))h+=bl("COMENTARIOS",[...comAuto(),...COMS].map(esc));
  return h||'<p class="mut" style="padding:10px">Todavía no hay notas para incluir.</p>';
}
function vRep(){
  const l0=lunesDe(SEL), dias=[0,1,2,3,4,5,6].map(i=>l0+i), fin=Math.min(l0+6,DIAS_MES), ini=Math.max(l0,1);
  const cab1=dias.map((d,i)=>`<th>${d>=1&&d<=DIAS_MES?d:""}</th>`).join(""), cab2=dias.map((d,i)=>`<th>${DL[i]}</th>`).join("");
  const filas=AS.filter(a=>!a.bk).map(a=>{const t=totales(a);let r=`<tr data-q="${llave(a)}"><td class="n">${esc(a.nombre)}</td>`;
    dias.forEach(d=>{const c=d>=1&&d<=DIAS_MES?a.estatus[d]:0;r+=c?`<td style="background:var(--s${c});color:var(--s${c})">${c}</td>`:"<td></td>"});
    return r+[1,2,3,4,5].map(k=>`<td class="t s${k}">${t[k]}</td>`).join("")+"</tr>"}).join("");
  const nIn=["baja","ing","aus","tard","sant","feri","incap","com"].filter(activa).length;
  const baja=tabla(["Nombre completo y punto","Fecha","Motivo",""],BAJAS.map((b,i)=>[np(b.n,b.p),fd(b.d),esc(b.m||"—"),del("baja",i)]),"Todavía no hay bajas.")+
    `<b class="sub">Agregar baja</b>${ac("baja")}<div class="dos"><div class="campo"><label for="bf">Fecha</label><input id="bf" type="date" value="${HOY_ISO}"></div><div class="campo"><label for="bm">Motivo</label><input id="bm" placeholder="Ej. renuncia"></div></div><button class="btn" data-act="addbaja">Agregar</button>`;
  const ing=tabla(["Nombre completo y punto","Fecha",""],INGRESOS.map((x,i)=>[np(x.n,x.p),fd(x.d),del("ing",i)]),"Todavía no hay ingresos.");
  const aus=`<p class="mut">Se toma del Excel. Cambia un día en el Excel y aquí se actualiza.</p>`+tabla(["Nombre completo y punto","Total","Fechas"],ausencias().map(x=>[npA(x.a),`<b>${x.n}</b>`,x.l]),"Sin ausencias este mes.","1.5fr 46px 1.3fr");
  const tar=`<p class="mut">Se toma de las marcas: más de 10 minutos después de la hora de entrada de cada persona.</p>`+tabla(["Nombre completo y punto","Total","Fechas y hora"],tardias().map(x=>[npA(x.a),`<b>${x.n}</b>`,x.l]),"Sin tardías este mes.","1.5fr 46px 1.5fr");
  const sant=`<p class="mut">Se toma de las marcas: salida más de 10 minutos antes de la hora de salida de cada persona.</p>`+tabla(["Nombre completo y punto","Total","Fechas y hora"],anticipadas().map(x=>[npA(x.a),`<b>${x.n}</b>`,x.l]),"Sin salidas anticipadas este mes.","1.5fr 46px 1.5fr");
  const feri=FERIADOS.map(d=>{const auto=noTrabajaron(d),man=FEX[d]||[];
    return `<div class="fer"><div class="ferh"><b>Feriado ${fd(d)}</b></div><p class="mut">No trabajaron:</p><div class="chips lista">${[...auto.map(a=>({a,au:1})),...man.map((id,i)=>({a:AX[id],i}))].sort((x,y)=>x.a.id-y.a.id).map(x=>`<div class="chip">${npA(x.a)}${x.au?"<i>según marcas</i>":del("fx"+d,x.i)}</div>`).join("")}${auto.length+man.length?"":'<span class="mut">Todas trabajaron.</span>'}</div>${ac("fe"+d,"Agregar a mano: nombre o apellido")}</div>`}).join("");
  const feria=`<div style="display:flex;gap:8px;align-items:center"><div class="campo" style="flex:1;min-width:0;margin:0"><input id="ff" type="date" aria-label="Fecha del feriado" value="${claveMes()}-01"></div><button class="btn" data-act="addferi">Agregar</button><button class="btn" data-act="quitarferi">Quitar</button></div>`+(feri||`<p class="mut">Todavía no hay feriados.</p>`);
  const inc=tabla(["Nombre completo y punto","Del – al","Motivo",""],INCAPS.map((x,i)=>[npA(AX[x.id]),`${fd(x.del)} – ${fd(x.al)}`,esc(x.m||"—"),del("inc",i)]),"Todavía no hay incapacidades.")+
    `<b class="sub">Agregar incapacidad</b>${ac("inc")}<div class="dos"><div class="campo"><label for="id1">Del</label><input id="id1" type="date" value="${HOY_ISO}"></div><div class="campo"><label for="id2">Al</label><input id="id2" type="date" value="${HOY_ISO}"></div></div><div class="campo"><label for="im">Motivo</label><input id="im" placeholder="Ej. gripe"></div><button class="btn" data-act="addinc">Agregar</button>`;
  const autos=comAuto();
  const com=`<p class="mut">Notas libres para todo lo que no sea bajas, ingresos, ausencias, tardías, feriados o incapacidades. Escribe lo que quieras.</p><div class="mt">${autos.map((t,i)=>`<div class="mr cm" style="grid-template-columns:1fr auto auto"><span>${esc(t)}</span><em class="auto">automático</em><button class="x" data-oc="${i}" aria-label="Quitar nota" title="Quitar nota">✕</button></div>`).join("")}${COMS.map((t,i)=>`<div class="mr cm" style="grid-template-columns:1fr auto auto"><span>${esc(t)}</span><button class="x" data-edcom="${i}" aria-label="Editar" title="Editar">✎</button>${del("com",i)}</div>`).join("")}${autos.length+COMS.length?"":'<div class="mr"><span class="mut">Sin comentarios.</span></div>'}</div><div class="campo"><label for="cm">Nuevo comentario</label><input id="cm" placeholder="Escribe lo que quieras"></div><button class="btn" data-act="addcom">Agregar</button>${OCULTOS.length?`<button class="btn" data-restoc="1" style="margin-left:8px">Restaurar ocultas (${OCULTOS.length})</button>`:""}`;
  return top("Reporte",`${MESES[MES]} ${ANIO}`)+`<div class="scroll">
    <p class="mut">Todo lo que tenga datos sale solo debajo del Excel; quita el check de lo que no quieras. <b>De la app</b> se calcula solo, <b>Nuria</b> lo escribes tú.</p>
    ${sec("baja","Bajas","Nombre, fecha y motivo",baja,BAJAS.length,"man")}
    ${sec("ing","Ingresos","Persona nueva: nombre, fecha y punto",ing,INGRESOS.length,"man")}
    ${sec("aus","Ausencias","Días marcados como Ausencia",aus,ausencias().length,"auto")}
    ${sec("tard","Tardías","Sale de las marcas",tar,tardias().length,"auto")}
    ${sec("sant","Salidas anticipadas","Sale de las marcas",sant,anticipadas().length,"auto")}
    ${sec("feri","Feriado no trabajaron","Según las marcas, o a mano",feria,FERIADOS.length,"mix")}
    ${sec("incap","Incapacidades","Nombre, fechas y motivo",inc,INCAPS.length,"man")}
    ${sec("com","Comentarios","Notas libres de Nuria",com,autos.length+COMS.length,"mix")}
    <div class="card">
      ${wkNav(l0)}
      <div class="ley1">${[1,2,3,4,5].map(k=>`<span><span class="dot s${k}">${k}</span>${["","Asist.","Ausenc.","Incap.","Libre","Vac."][k]}</span>`).join("")}</div>
      <input class="busq" type="search" autocomplete="off" placeholder="🔍 Buscar por nombre, apellido o punto" value="${esc(QB)}">
      <div class="prev sem" tabindex="0" aria-label="Vista previa del Excel por semana"><table><thead><tr><th class="n">NOMBRE</th>${cab1}<th class="t">1</th><th class="t">2</th><th class="t">3</th><th class="t">4</th><th class="t">5</th></tr><tr class="l2"><th class="n">${MESES[MES].toUpperCase()}</th>${cab2}<th colspan="5">Totales del mes</th></tr></thead><tbody>${filas}</tbody></table></div>
      <p class="mut" style="margin:8px 0 0">El Excel trae además las pestañas <b>Backups</b> (las backup salen solo ahí) y <b>Visitas</b>.</p>
      <div class="xnotas"><div class="xt">Debajo del Excel</div>${notasExcel()}</div></div>
    <button class="btn" data-act="bajar" data-n="Asistencia ${MESES[MES]} ${ANIO}.xlsx" aria-label="Descargar Excel" title="Descargar Excel">${I.xls}</button>
  </div>`+nav("rep");
}
const DL=["L","K","M","J","V","S","D"]; // lunes primero (K = martes)
const lunesDe=d=>{const w=dow(d);return d-(w===0?6:w-1)};
const hcorta=h=>{const[H,M]=h.split(":").map(Number);return `${H%12||12}:${String(M).padStart(2,"0")}`};
function celda(a,d,mp){
  if(d<1||d>DIAS_MES)return `<td class="fuera"></td>`;
  const sel=d===SEL?" sel":"", m=a.marcas[d], c=a.estatus[d], at=`data-cel="${a.id}:${d}"`;
  if(m){const al=alertasCelda(a,d),tt=al.some(x=>x.k==="tarde"),sa=al.some(x=>x.k==="sal");
    return `<td ${at} class="${sel}${tt?" tard":""}${sa?" sant":""}" style="background:var(--s1)"><b>${m.e?hcorta(m.e):"—"}</b><i>${m.s?hcorta(m.s):"—"}</i>${mp?`<u class="ptc">${esc(puntoDe(a,iso(ANIO,MES,d))||"sin punto")}</u>`:""}${al.filter(x=>x.k!=="libre").map(x=>x.k==="tarde"?"<u>Tardía</u>":x.k==="sal"?"<u>Salió antes</u>":`<u class="lcx">${x.c}</u>`).join("")}</td>`}
  if(c&&c!==1){const t={2:"Ausencia",3:"Incapac.",4:"Libre",5:"Vacac."}[c];return `<td ${at} class="${sel} st" style="background:var(--s${c})">${t}</td>`}
  return `<td ${at} class="${sel} vac">${d<=HOY?"—":""}</td>`;
}
function vBit(){
  const seg=`<div class="seg"><button data-bv="dia" aria-pressed="${BV==="dia"}">Marcas de la semana</button><button data-bv="hor" aria-pressed="${BV==="hor"}">Horarios y puntos</button></div>`;
  let cuerpo;
  if(BV==="dia"){
    const l0=lunesDe(SEL), dias=[0,1,2,3,4,5,6].map(i=>l0+i);
    const fecha=d=>new Date(Date.UTC(ANIO,MES,d)).getUTCDate();
    const mesDe=d=>d<1?"nov":d>DIAS_MES?"ene":"";
    const cab=dias.map((d,i)=>`<th class="${d===SEL?"sel":""}${d===HOY?" hoy":""}" data-sel="${d>=1&&d<=DIAS_MES?d:""}"><span>${DL[i]}</span><b>${fecha(d)}</b></th>`).join("");
    const pend=choquesLibre(),sem=semanaIso(iso(ANIO,MES,SEL)),filas=AS.map(a=>{const pl=pend.find(x=>x.a===a&&dias.includes(x.d)),ps=puntosEn(a,sem[0],sem[6]),mp=a.bk||ps.length>1;return `<tr data-q="${llave(a)}"><th class="nm" data-nm="${a.id}"><b>${nomH(a)}</b><small>${esc(puntoDe(a,iso(ANIO,MES,SEL))||"")||(a.bk?"Sin punto asignado":"")}</small>${pl?`<u class="alb" data-al="${a.id}:${pl.d}">Asignar libre</u>`:""}</th>${dias.map(d=>celda(a,d,mp)).join("")}</tr>`}).join("");
    const fin=Math.min(l0+6,DIAS_MES), ini=Math.max(l0,1);
    cuerpo=`<input class="busq" type="search" autocomplete="off" placeholder="🔍 Buscar por nombre, apellido o punto" value="${esc(QB)}">${avisoCambios()}${wkNav(l0)}
    <div class="wk" tabindex="0" aria-label="Bitácora de la semana"><table><thead><tr><th class="nm">Nombre y punto</th>${cab}</tr></thead><tbody>${filas}</tbody></table></div>
    `;
  }else{
    cuerpo=`<input class="busq" type="search" autocomplete="off" placeholder="🔍 Buscar por nombre, apellido o punto" value="${esc(QB)}"><p class="mut">Horario por defecto: lunes a domingo, con el martes libre. Toca una persona para corregir entrada, salida y libre (la salida es 9 horas después de la entrada). Va en el orden de las zonas.</p>
    ${AS.map(a=>{const bk=ES_BK(a),cam=CAMB[a.id],ab=HEXP.has(a.id);
      const lista=(a.punto&&!PUNTOS.includes(a.punto))?[a.punto,...PUNTOS]:PUNTOS;
      const pts=`<option value="" ${a.punto?"":"selected"}>(Sin punto)</option>`+lista.map(x=>`<option value="${esc(x)}" ${x===a.punto?"selected":""}>${esc(x)}</option>`).join("")+`<option value="__nuevo">＋ Agregar punto nuevo…</option>`;
      return `<div data-q="${llave(a)}" class="card hf3 ${ab?"ab":""}"><div class="hrow"><button class="hn" data-hx="${a.id}" aria-expanded="${ab}"><b>${nomH(a)}</b>${I.chev}</button><button class="btn" data-cp="${a.id}" aria-label="Cambiar punto">Cambiar</button><button class="rojo ico" data-act="nuevabaja" data-pre="${a.id}" aria-label="Dar de baja" title="Dar de baja">${TRASH}</button></div>
      ${ab?`<div class="hc">${bk?semanaBK(a):""}<div class="hl4">${bk?"":`
        <div class="hq p"><small>Punto</small><span class="ptx">${esc(a.punto)||"Sin punto"}</span></div>
        <div class="hq t"><small>Entrada</small>${selHora("he:"+a.id,horasDe(a,HOY_ISO).e)}</div>
        <div class="hq t"><small>Salida</small>${selHora("hs:"+a.id,horasDe(a,HOY_ISO).s)}</div>`}
        <div class="hq lib"><small>Libre</small><select data-hl="${a.id}" aria-label="Día libre">${SEMLARGO.map((n,i)=>`<option value="${i}" ${libreDe(a,HOY_ISO)===i?"selected":""}>${n}</option>`).join("")}</select></div></div>
        ${(()=>{const x=semanaIso(HOY_ISO).find(f=>DATOS.est[f]&&DATOS.est[f][a.id]===4&&isoDow(f)!==libreDe(a,f));return x?`<span class="mut cb">Esta semana libre: ${SEMLARGO[isoDow(x)]} ${Number(x.slice(8))}</span>`:""})()}
        ${a.ph&&a.ph.length>1?`<span class="mut cb">Cambió de punto el ${a.ph[a.ph.length-1].d.slice(8)}/${a.ph[a.ph.length-1].d.slice(5,7)} (antes: ${esc(a.ph[a.ph.length-2].p)||"sin punto"})</span>`:""}
        <label style="display:flex;gap:10px;align-items:center;font-weight:700;font-size:14px"><input type="checkbox" data-hbk="${a.id}" ${a.bk?"checked":""} style="width:22px;height:22px"> Es backup <i class="bkc">BK</i></label>
        <div><button class="btn" data-rename="${a.id}">Corregir nombre</button></div></div>`:""}</div>`
    }).join("")}`;
  }
  return top("Marcas",`${SEMLARGO[hoyD.getDay()]} ${hoyD.getDate()} de ${MESES[hoyD.getMonth()].toLowerCase()} de ${hoyD.getFullYear()}`)+`<div class="scroll">
    ${BV==="dia"?`<div style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0">${seg}</div><button class="btn" data-act="bajarsemana" aria-label="Exportar marcas de la semana a Excel" title="Exportar marcas de la semana a Excel" style="align-self:center">${I.xls}</button></div>`:seg}${cuerpo}</div>`+nav("bit");
}

/* ---------- Visitas: Nuria toca la celda del día en que visitó a cada persona en su punto ---------- */
const visitada=(id,f)=>!!(DATOS.visitas[f]&&DATOS.visitas[f][id]);
const visDentro=(a,d)=>{const f=iso(ANIO,MES,d);return (visitada(a.id,f)?"<b>1</b>":"")+(a.bk?`<u class="ptc">${esc((puntoDe(a,f)||"sin punto").replace(/^MXM\s+/i,""))}</u>`:"")};
function vVis(){
  const l0=lunesDe(SEL), dias=[0,1,2,3,4,5,6].map(i=>l0+i), dentro=d=>d>=1&&d<=DIAS_MES;
  const cab=dias.map((d,i)=>`<th class="${d===SEL?"sel":""}${d===HOY?" hoy":""}" data-sel="${dentro(d)?d:""}"><span>${DL[i]}</span><b>${new Date(Date.UTC(ANIO,MES,d)).getUTCDate()}</b></th>`).join("");
  const filas=AS.map(a=>`<tr data-q="${llave(a)}"><th class="nv"><b>${nomH(a)}</b><small>${esc(puntoDe(a,iso(ANIO,MES,SEL))||"")||(a.bk?"Sin punto asignado":"")}</small></th>${dias.map(d=>dentro(d)?`<td data-vis="${a.id}:${d}" class="${visitada(a.id,iso(ANIO,MES,d))?"visto":""}" role="button" aria-pressed="${visitada(a.id,iso(ANIO,MES,d))}" aria-label="${esc(a.nombre)}, día ${d}">${visDentro(a,d)}</td>`:'<td class="fuera"></td>').join("")}</tr>`).join("");
  return top("Visitas",`${MESES[MES]} ${ANIO}`)+`<div class="scroll">
    <p class="mut">Toca el día en que visitaste el punto: la celda queda en verde con un 1. Toca otra vez para quitarlo.</p>
    <input class="busq" type="search" autocomplete="off" placeholder="🔍 Buscar por nombre, apellido o punto" value="${esc(QB)}">${wkNav(l0)}
    <div class="wk vis" tabindex="0" aria-label="Visitas de la semana"><table><thead><tr><th class="nm">Nombre y punto</th>${cab}</tr></thead><tbody>${filas}</tbody></table></div></div>`+nav("vis");
}

/* ---------- Hoja para corregir un día (marca o estatus) ---------- */
let HOJA=null;
function leerHoja(){
  if(!HOJA||HOJA.id==null)return;
  const ce=$("ce"),cs=$("cs");if(ce)HOJA.e=valHora(ce)||"";if(cs)HOJA.s=valHora(cs)||"";
  const g=i=>$(i)?$(i).value:"";if(g("r1"))HOJA.f1=g("r1");if(g("r2"))HOJA.f2=g("r2");if(g("rl"))HOJA.fl=g("rl");if($("pdia"))HOJA.pt=$("pdia").value;
}
function formHoja(){
  const btn=a=>`<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn" data-act="${a}">Guardar</button></div>`;
  if(HOJA.tipo==="ing")return `<div class="asa"></div><button class="btn xcl" data-act="cerrarhoja" aria-label="Cerrar" title="Cerrar">✕</button><h2 class="h2">Nuevo ingreso</h2>
    <div class="campo"><label for="gn2">Nombre completo</label><input id="gn2" placeholder="Nombre y apellidos"></div>
    <div class="dos"><div class="campo"><label for="gf2">Fecha de ingreso</label><input id="gf2" type="date" value="${HOJA.fecha||HOY_ISO}"></div><div class="campo"><label for="gp2">Punto</label><select id="gp2"><option value="">(Sin punto)</option>${PUNTOS.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div></div>
    <div class="campo"><label for="gp3">O escribe un punto nuevo</label><input id="gp3" placeholder="Ej. WALMART ESCAZU"></div>
    <div class="campo"><span class="et">Hora de entrada (sale 9 horas después)</span>${selHora("gh",HOJA.he||"10:00")}</div>
    <label style="display:flex;gap:10px;align-items:center;margin:10px 0;font-weight:700"><input id="gb2" type="checkbox" style="width:22px;height:22px"> Es backup <i class="bkc">BK</i></label>
    ${btn("guardaring")}`;
  if(HOJA.tipo==="punto"){const q=AX[HOJA.pre];
    return `<div class="asa"></div><button class="btn xcl" data-act="cerrarhoja" aria-label="Cerrar" title="Cerrar">✕</button><h2 class="h2">${nomH(q)}</h2><p class="mut">Punto ahora: <b>${esc(q.punto||"sin punto")}</b></p>
    <div class="campo"><label for="pp1">Pasa a (de la lista)</label><select id="pp1"><option value="">(Sin punto)</option>${PUNTOS.map(x=>`<option>${esc(x)}</option>`).join("")}</select></div>
    <div class="campo"><label for="pp2">O escribe un punto nuevo</label><input id="pp2" placeholder="Ej. WALMART ESCAZU"></div>
    <div class="dos"><div class="campo"><label for="pd1">Desde</label><input id="pd1" type="date" value="${HOY_ISO}"></div><div class="campo"><label for="pd2">Hasta (opcional)</label><input id="pd2" type="date"></div></div>
    <p class="mut" style="margin:4px 0">Con “Hasta”, después de esa fecha vuelve al punto que tenía. Sin “Hasta”, se queda ahí hasta el próximo cambio. Los días anteriores no se tocan.</p>
    ${btn("guardarpunto")}`}
  const q=HOJA.pre!=null?AX[HOJA.pre]:null;
  return `<div class="asa"></div><button class="btn xcl" data-act="cerrarhoja" aria-label="Cerrar" title="Cerrar">✕</button><h2 class="h2">${q?nomH(q):"Dar de baja"}</h2>${q?`<p class="mut">${ptoH(q)}</p>`:""}
    ${q?"":`<div class="campo"><label for="bj2">Asesora</label><select id="bj2"><option value="">Elige…</option>${AS.map(a=>`<option value="${a.id}">${esc(a.nombre)}${a.bk?" BK":""}</option>`).join("")}</select></div>`}
    <div class="dos"><div class="campo"><label for="bf2">Fecha de la baja</label><input id="bf2" type="date" value="${HOY_ISO}"></div><div class="campo"><label for="bm2">Motivo</label><input id="bm2" placeholder="Ej. renuncia"></div></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="rojo" data-act="guardarbaja">${TRASH}Baja</button></div>`;
}
function pintarHoja(){
  const h=$("hoja");if(!HOJA){h.classList.remove("on");$("vel").classList.remove("on");return}
  if(HOJA.tipo){h.innerHTML=formHoja();h.classList.add("on");$("vel").classList.add("on");return}
  const a=AX[HOJA.id],m=(DATOS.marcas[HOJA.f]&&DATOS.marcas[HOJA.f][HOJA.id])||{},c=HOJA.c;
  const fT=`${SEMLARGO[isoDow(HOJA.f)]} ${HOJA.d} de ${MESES[MES].toLowerCase()}`;
  const horas=(c==null||c===1)?`<div class="dos"><div class="mini">Entrada${selHora("ce",HOJA.e!==undefined?HOJA.e:(m.e||""))}</div><div class="mini">Salida${selHora("cs",HOJA.s!==undefined?HOJA.s:(m.s||""))}</div></div><p class="mut" style="margin:6px 0">Lo que cambies aquí queda como lo dejaste: las fotos nuevas no lo pisan.</p>`:"";
  let det="";
  if(c===2)det=`<p class="mut" style="margin:6px 0"><b>Ausencia:</b> ${fT}.</p>`;
  else if(c===3||c===5)det=`<div class="dos"><div class="campo"><label for="r1">Del</label><input id="r1" type="date" value="${HOJA.f1||HOJA.f}"></div><div class="campo"><label for="r2">Hasta</label><input id="r2" type="date" value="${HOJA.f2||HOJA.f1||HOJA.f}"></div></div>`;
  else if(c===4){const op=diasLibreValidos(a,HOJA.f),cho=m.e||m.s,pend=libreFalta(a,HOJA.f);
    if(cho&&!pend)det=`<p class="mut" style="margin:6px 0">Este día tiene marca. Al guardar queda como Libre.</p>`;
    else det=`<div class="campo"><label for="rl">${pend?"Asigna el libre (misma semana)":"Día libre (misma semana)"}</label><select id="rl">${pend&&cho?`<option value="">Elige el día…</option>`:""}${op.map(x=>`<option value="${x}" ${(HOJA.fl||(pend&&cho?"":HOJA.f))===x?"selected":""}>${SEMLARGO[isoDow(x)]} ${Number(x.slice(8))}${x===HOJA.f?(cho?" (este día, reemplaza la marca)":" (este día)"):""}</option>`).join("")}</select></div>`}
  const avs=alertasCelda(a,HOJA.d).map(x=>`<div class="avs">${esc(x.t)}</div>`).join("");
  h.innerHTML=`<div class="asa"></div><button class="btn xcl" data-act="cerrarhoja" aria-label="Cerrar" title="Cerrar">✕</button><h2 class="h2">${nomH(a)}</h2><p class="mut">${esc(puntoDe(a,HOJA.f)||"")} · ${fT}</p>
    ${avs}${a.bk?`<div class="campo"><label for="pdia">Punto desde este día</label><select id="pdia"><option value="">(Sin punto)</option>${PUNTOS.map(x=>`<option ${(HOJA.pt??(puntoDe(a,HOJA.f)||""))===x?"selected":""}>${esc(x)}</option>`).join("")}</select></div>`:""}${horas}${det}
    <div class="opc opc2">${[1,2,3,4,5].map(k=>`<button class="s${k}" data-st="${k}" aria-pressed="${c===k}"><span class="dot">${k}</span>${ESTATUS[k]}</button>`).join("")}
    <button data-st="0" aria-pressed="${c==null}" style="background:#EEF4F6"><span class="dot">A</span>Automático</button></div>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-act="borrarcel" aria-label="Borrar lo de este día" title="Borrar lo de este día" style="margin-right:auto">${TRASH}</button><button class="btn" data-act="guardarcel">Guardar</button></div>`;
  h.classList.add("on");$("vel").classList.add("on");
}
function abrirCelda(id,d){const f=iso(ANIO,MES,d),e=DATOS.est[f]&&DATOS.est[f][id],au=AX[id].estatus&&AX[id].estatus[d];HOJA={id,d,f,c0:e==null?null:e,c:libreFalta(AX[id],f)?4:(e!=null?e:((au===4||libreAuto(AX[id],f))?4:null))};pintarHoja()}

/* ---------- Excel ---------- */
const hz=h=>h?ampm(h):"";
function notasDatos(){
  const o=[],b=(t,l)=>{if(l.length||true)o.push({titulo:t,lineas:l})};
  if(activa("baja"))b("BAJAS",BAJAS.map(x=>`${x.n} · ${x.p||""} · baja ${fd(x.d)}${x.m?" · "+x.m:""}`));
  if(activa("ing"))b("INGRESOS",INGRESOS.map(x=>`${x.n} · ingreso ${fd(x.d)} · ${x.p}`));
  if(activa("aus"))b("AUSENCIAS",ausencias().map(x=>`${x.a.nombre} · ${x.a.punto} · total ${x.n} · ${x.l}`));
  if(activa("sant"))b("SALIDAS ANTICIPADAS",anticipadas().map(x=>`${x.a.nombre} · ${x.a.punto} · total ${x.n} · ${x.l}`));
  if(activa("tard"))b("TARDÍAS",tardias().map(x=>`${x.a.nombre} · ${x.a.punto} · total ${x.n} · ${x.l}`));
  if(activa("feri"))FERIADOS.forEach(d=>b(`FERIADO NO TRABAJARON (${fd(d)})`,[...noTrabajaron(d),...(FEX[d]||[]).map(i=>AX[i])].sort((x,y)=>AS.indexOf(x)-AS.indexOf(y)).map(a=>`${a.nombre} · ${a.punto}`)));
  if(activa("incap"))b("INCAPACIDADES",INCAPS.slice().sort((x,y)=>AS.indexOf(x)-AS.indexOf(y)).map(x=>`${AX[x.id].nombre} · ${AX[x.id].punto} · ${fd(x.del)} al ${fd(x.al)}${x.m?" · "+x.m:""}`));
  if(activa("com"))b("COMENTARIOS",[...comAuto(),...COMS]);
  {const ob=[];AS.forEach(a=>Object.keys(a.marcas).forEach(d=>alertasCelda(a,Number(d)).forEach(x=>ob.push(`${nomX(a)} · ${fd(Number(d))} · ${x.t}`))));if(ob.length)b("OBSERVACIONES DE LAS MARCAS",ob)}
  return o;
}
/* Las backup van en su pestaña: igual que las demás, más el punto de cada día. */
const puntoDia=(a,f)=>puntoDe(a,f)||"";
const horaDia=(a,f,k)=>{const m=DATOS.marcas[f]&&DATOS.marcas[f][a.id];return m&&m[k]?ampm(m[k]):""};
async function bajarSemana(){
  await guardarSiCambio();
  const l0=lunesDe(SEL),dias=[0,1,2,3,4,5,6].map(i=>l0+i),L=["L","K","M","J","V","S","D"];
  const fh=h=>h?ampm(h).replace(" a. m."," AM").replace(" p. m."," PM"):"";
  const nm=d=>new Date(Date.UTC(ANIO,MES,d)).getUTCDate();
  const cuerpo={tipo:"semana",titulo:`Marcas ${nm(dias[0])}–${nm(dias[6])} ${MESES[new Date(Date.UTC(ANIO,MES,dias[6])).getUTCMonth()].slice(0,3).toLowerCase()} ${ANIO}`,
    dias:dias.map((d,i)=>`${L[i]} ${nm(d)}`),
    filas:AS.map(a=>({bk:!!a.bk,puntos:dias.map(d=>puntoDia(a,iso(ANIO,MES,d))),punto:ptoLista(puntosEn(a,iso(ANIO,MES,dias[0]),iso(ANIO,MES,dias[6]))," → "),nombre:nomX(a),celdas:dias.map(d=>{const m=d>=1&&d<=DIAS_MES?a.marcas[d]:null;return{e:m&&m.e?fh(m.e):"",s:m&&m.s?fh(m.s):"",codigo:d>=1&&d<=DIAS_MES?(a.estatus[d]??null):null,tardia:!!(m&&m.e&&tarde(a,m.e,iso(ANIO,MES,d))),avisos:d>=1&&d<=DIAS_MES?[...(m&&puntosEn(a,iso(ANIO,MES,dias[0]),iso(ANIO,MES,dias[6])).length>1?[`Punto ese día: ${puntoDe(a,iso(ANIO,MES,d))||"sin punto"}`]:[]),...alertasCelda(a,d).map(x=>x.t)]:[]}})}))};
  cuerpo.bk=cuerpo.filas.filter(x=>x.bk);cuerpo.filas=cuerpo.filas.filter(x=>!x.bk);
  try{
    const r=await fetch("/api/excel",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(cuerpo)});
    if(!r.ok)throw new Error();
    const url=URL.createObjectURL(await r.blob()),a=document.createElement("a");
    a.href=url;a.download=`Asistencia ${cuerpo.titulo}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    toast("Excel de la semana descargado");
  }catch(e){toast("No se pudo crear el Excel. Intenta otra vez.")}
}
async function bajarExcel(){
  await guardarSiCambio();
  const L=["D","L","K","M","J","V","S"], dias=[...Array(DIAS_MES)];
  const cuerpo={bk:AS.filter(a=>a.bk).map(a=>{const f=dias.map((_,i)=>iso(ANIO,MES,i+1));return{punto:ptoLista(puntosEn(a,f[0],f[f.length-1])," / "),nombre:nomX(a),codigos:dias.map((_,i)=>a.estatus[i+1]??null),puntos:f.map(x=>puntoDia(a,x)),e:f.map(x=>horaDia(a,x,"e")),s:f.map(x=>horaDia(a,x,"s"))}}),titulo:`${MESES[MES]} ${ANIO}`,diasMes:DIAS_MES,letras:dias.map((_,i)=>L[dow(i+1)]),
    visitas:AS.map(a=>({punto:ptoLista(puntosEn(a,iso(ANIO,MES,1),iso(ANIO,MES,DIAS_MES))," / "),nombre:nomX(a),dias:dias.map((_,i)=>visitada(a.id,iso(ANIO,MES,i+1))?(a.bk?puntoDe(a,iso(ANIO,MES,i+1))||"sin punto":""):null)})),
    filas:AS.filter(a=>!a.bk).map(a=>({punto:ptoLista(puntosEn(a,iso(ANIO,MES,1),iso(ANIO,MES,DIAS_MES))," / "),nombre:nomX(a),codigos:dias.map((_,i)=>a.estatus[i+1]??null)})),notas:notasDatos()};
  try{
    const r=await fetch("/api/excel",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(cuerpo)});
    if(!r.ok)throw new Error();
    const url=URL.createObjectURL(await r.blob()),a=document.createElement("a");
    a.href=url;a.download=`Asistencia ${cuerpo.titulo}.xlsx`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    toast("Excel descargado");
  }catch(e){toast("No se pudo crear el Excel. Intenta otra vez.")}
}

/* ---------- Guardado compartido (Netlify Blobs) ---------- */
let ultimoGuardado="", vServer=0, guardando=false;
/* Junta lo cambiado aquí (mio) con lo que otro dispositivo guardó (suyo), comparando contra lo último guardado (base). */
const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function fundir(base,mio,suyo){
  if(igual(mio,base))return suyo;if(igual(suyo,base)||suyo===undefined)return mio;
  const obj=x=>x!==null&&typeof x==="object";
  if(!obj(mio)||!obj(suyo))return mio;
  if(Array.isArray(mio)&&!(mio[0]&&"punto" in mio[0]))return mio;
  const r=Array.isArray(mio)?[]:{};
  new Set([...Object.keys(mio),...Object.keys(suyo)]).forEach(k=>{const v=fundir(obj(base)?base[k]:undefined,mio[k],suyo[k]);if(v!==undefined)r[k]=v});
  return r;
}
const leerServidor=async()=>Object.assign({asesoras:[],marcas:{},est:{},notas:{},visitas:{}},await (await fetch("/api/estado",{cache:"no-store"})).json()||{});
let cargado=false;
async function cargar(){
  const d=await leerServidor();
  if(cargado&&JSON.stringify(DATOS)!==ultimoGuardado)return; // hay cambios sin guardar: no pisarlos
  DATOS=d;cargado=true;
  vServer=DATOS.v||0;ultimoGuardado=JSON.stringify(DATOS);reconstruir();
}
let otraVez=false;
async function guardarSiCambio(){
  if(guardando){otraVez=true;return}
  if(JSON.stringify(DATOS)===ultimoGuardado)return;
  guardando=true;
  try{
    const {v}=await (await fetch("/api/estado?soloV=1",{cache:"no-store"})).json();
    if(v>vServer&&ultimoGuardado){const suyo=await leerServidor();DATOS=fundir(JSON.parse(ultimoGuardado),DATOS,suyo);reconstruir();pintar()}
    const s=JSON.stringify(DATOS);
    const j=await (await fetch("/api/estado",{method:"PUT",headers:{"content-type":"application/json"},body:s})).json();
    vServer=j.v;DATOS.v=j.v;ultimoGuardado=JSON.stringify({...JSON.parse(s),v:j.v});
  }catch(e){toast("Sin conexión: se guardará cuando vuelva")}
  guardando=false;
  if(otraVez){otraVez=false;guardarSiCambio()}
}
/* Al entrar a una pestaña o volver a la app: guarda lo pendiente y trae lo último. */
async function refrescar(){
  await guardarSiCambio();
  if(guardando||HOJA||vista==="leyendo"||vista==="revisar"||JSON.stringify(DATOS)!==ultimoGuardado)return;
  try{const {v}=await (await fetch("/api/estado?soloV=1",{cache:"no-store"})).json();if(v>vServer)await cargar();reconstruir();pintar()}catch(e){}
}
async function sondear(){
  const ae=document.activeElement;
  if(guardando||HOJA||vista==="leyendo"||vista==="revisar"||(ae&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)))return;
  if(JSON.stringify(DATOS)!==ultimoGuardado)return;
  try{const r=await fetch("/api/estado?soloV=1",{cache:"no-store"}),{v}=await r.json();if(v>vServer){await cargar();pintar()}}catch(e){}
}

/* ---------- Motor ---------- */
function pintar(){
  let k=vista;if(!AS.length&&k==="rep")k="fot";if(!AS.length&&k==="bit")BV="hor";
  const v={fot:vFot,leyendo:vLeyendo,revisar:vRevisar,fin:vFin,rep:vRep,bit:vBit,vis:vVis}[k]();
  const s=document.querySelector(".scroll"), y=s?s.scrollTop:0;
  $("app").innerHTML=v;
  const n=document.querySelector(".scroll"); if(n)n.scrollTop=k===prevVista?y:0; prevVista=k;
  filtrar();
}
let prevVista="";
const ir=v=>{vista=v;pintar()};
function toast(t){const e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),2800)}
function irAFecha(y,m,d){ANIO=y;MES=m;reconstruir();SEL=d}
function moverSel(dl){const x=new Date(Date.UTC(ANIO,MES,SEL+dl));irAFecha(x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate())}

document.addEventListener("click",e=>{
  const go=e.target.closest("[data-go]");
  if(go){ir(go.dataset.go);refrescar();return}
  if(e.target.id==="vel"){HOJA=null;pintarHoja();return}
  const db=e.target.closest("[data-datebtn]");if(db){const i=db.parentElement.querySelector("[data-jump]");try{i.showPicker()}catch(_){i.focus();i.click()}return}
  if(e.target.closest("[data-zoomf]")){COLA[pos].z=!COLA[pos].z;pintar();return}
  const pf=e.target.closest("[data-pickf]");if(pf){form.asesora=Number(pf.dataset.pickf);form.corr=false;QF="";pintar();return}
  const hx=e.target.closest("[data-hx]");if(hx){const i=Number(hx.dataset.hx);HEXP.has(i)?HEXP.delete(i):HEXP.add(i);pintar();return}
  const hp2=e.target.closest("[data-hp2]");if(hp2){form.hora=hp2.dataset.hp2;pintar();return}
  const st=e.target.closest("[data-st]");if(st&&HOJA&&HOJA.id!=null){const k=Number(st.dataset.st);leerHoja();HOJA.c=k||null;pintarHoja();return}
  const oc=e.target.closest("[data-oc]");if(oc){const t=comAuto()[+oc.dataset.oc];if(t&&confirm("¿Quitar esta nota automática de la lista?"))OCULTOS.push(t);pintar();return}
  const ec=e.target.closest("[data-edcom]");if(ec){const i=+ec.dataset.edcom,v=prompt("Editar comentario",COMS[i]);if(v!=null&&v.trim())COMS[i]=v.trim();pintar();return}
  if(e.target.closest("[data-restoc]")){OCULTOS.length=0;pintar();return}
  const rn=e.target.closest("[data-rename]");if(rn){const q=AX[rn.dataset.rename],v=prompt("Corregir nombre",q.nombre);if(v!=null&&v.trim()){q.nombre=v.trim().toUpperCase();reconstruir();toast("Nombre corregido")}pintar();return}
  if(e.target.closest("[data-cambab]")){CAMB_AB=!CAMB_AB;pintar();return}
  const al=e.target.closest("[data-al]");if(al){const[i,d]=al.dataset.al.split(":").map(Number);abrirCelda(i,d);return}
  const nm=e.target.closest("[data-nm]");if(nm){HOJA={tipo:"baja",pre:Number(nm.dataset.nm)};pintarHoja();return}
  const vi=e.target.closest("[data-vis]");if(vi){const[i,d]=vi.dataset.vis.split(":").map(Number),f=iso(ANIO,MES,d),v=(DATOS.visitas[f]??={});
    if(v[i])delete v[i];else v[i]=1;vi.classList.toggle("visto",!!v[i]);vi.setAttribute("aria-pressed",!!v[i]);vi.innerHTML=visDentro(AX[i],d);guardarSiCambio();return}
  const cel=e.target.closest("[data-cel]");if(cel){const[i,d]=cel.dataset.cel.split(":").map(Number);abrirCelda(i,d);return}
  const sd=e.target.closest("[data-sel]");if(sd&&sd.dataset.sel){SEL=Number(sd.dataset.sel);pintar();return}
  const wk=e.target.closest("[data-wk]");if(wk){moverSel(Number(wk.dataset.wk));pintar();return}
  const cp=e.target.closest("[data-cp]");if(cp){HOJA={tipo:"punto",pre:Number(cp.dataset.cp)};pintarHoja();return}
  const bv=e.target.closest("[data-bv]");if(bv){BV=bv.dataset.bv;pintar();return}
  const ab=e.target.closest("[data-ab]");if(ab){INC.abre[ab.dataset.ab]=!INC.abre[ab.dataset.ab];pintar();return}
  const ck=e.target.closest("[data-ck]");if(ck&&!ck.disabled){INC.no[ck.dataset.ck]=!INC.no[ck.dataset.ck];pintar();return}
  const pk=e.target.closest("[data-pick]");if(pk){const[k,id]=pk.dataset.pick.split(":");const fx=k.match(/^fe(\d+)$/);if(fx){const d=Number(fx[1]);(FEX[d]??=[]).includes(+id)||FEX[d].push(+id);ACSEL[k]=null}else ACSEL[k]=+id;pintar();return}
  const dl=e.target.closest("[data-del]");if(dl){const[t,i]=dl.dataset.del.split(":");if(t==="baja"){const b=BAJAS[+i];if(b&&b.id!=null&&AX[b.id])delete AX[b.id].baja;BAJAS.splice(+i,1);reconstruir()}else if(t==="ing"){const b=INGRESOS[+i];if(b&&b.id!=null&&AX[b.id]){const tm=Object.values(DATOS.marcas).some(m=>m[b.id]&&(m[b.id].e||m[b.id].s));if(!confirm(tm?"¿Quitar a esta persona y sus marcas?":"¿Quitar a esta persona de las listas?"))return;Object.values(DATOS.marcas).forEach(m=>{delete m[b.id]});Object.values(DATOS.est).forEach(m=>{delete m[b.id]});AX[b.id].oculta=true}INGRESOS.splice(+i,1);reconstruir()}else if(t==="com")COMS.splice(+i,1);else if(t==="inc")INCAPS.splice(+i,1);else if(t==="fer"){const m=(FEX[i]||[]).length;if(m&&!confirm(`¿Quitar el feriado ${fd(+i)}? También se borra la lista de ${m} persona${m>1?"s":""} que agregaste a mano.`))return;const k=FERIADOS.indexOf(+i);if(k>=0)FERIADOS.splice(k,1);delete FEX[i];toast("Feriado quitado")}else FEX[t.slice(2)].splice(+i,1);pintar();return}
  const act=e.target.closest("[data-act]");if(!act)return;
  switch(act.dataset.act){
    case"leer":$("archivos").click();break;
    case"corr":form.corr=true;QF="";pintar();break;
    case"saltar":avanzar("saltada");break;
    case"confirmar":{const f=COLA[pos],id=form.asesora!==undefined?form.asesora:Number(f.l.asesoraId),h=form.hora!==undefined?form.hora:f.l.hora,fecha=form.fecha||FECHA_CAP;
      setMarca(id,fecha,mins(h)<720?"e":"s",h);reconstruir();toast(libreTrabajado(AX[id],fecha)?"Guardada. Marcó en su día libre: Nuria debe definir el libre":"Marca guardada");avanzar("ok");if(libreTrabajado(AX[id],fecha)&&fecha.slice(0,7)===claveMes())abrirCelda(id,Number(fecha.slice(8)));break}
    case"cerrarhoja":HOJA=null;pintarHoja();break;
    case"guardarcel":{leerHoja();const{id,f,c,pt}=HOJA,a=AX[id];
      if(a.bk&&pt!=null&&pt!==(puntoDe(a,f)||""))asignarPunto(a,pt,f);
      if(c==null||c===1){setMarca(id,f,"e",HOJA.e||"");setMarca(id,f,"s",HOJA.s||"");setEst(id,f,c)}
      else if(c===2){quitarMarca(id,f);setEst(id,f,2)}
      else if(c===3||c===5){const f1=HOJA.f1||f,f2=HOJA.f2||f1;if(f2<f1){toast("La fecha final es antes que la inicial");break}rangoIso(f1,f2).forEach(x=>{quitarMarca(id,x);setEst(id,x,c)})}
      else if(c===4){const cho=tieneMarca(id,f),pend=libreFalta(a,f);
        if(cho&&pend&&!HOJA.fl){toast("Elige el día libre de esa semana");break}
        const n=(cho&&!pend)?f:(HOJA.fl||f);
        if(n===f)quitarMarca(id,f);
        fijarLibre(a,n)}
      if(DATOS.marcas[f]&&DATOS.marcas[f][id]&&!DATOS.marcas[f][id].e&&!DATOS.marcas[f][id].s)delete DATOS.marcas[f][id];
      HOJA=null;pintarHoja();reconstruir();toast(libreFalta(a,f)?"Guardado. Falta asignar el libre de esa semana":"Guardado");pintar();break}
    case"borrarcel":{leerHoja();const{id,f,c}=HOJA,f1=HOJA.f1||f,f2=HOJA.f2||f1;if((c===3||c===5)&&f2>f1){const fx=x=>`${Number(x.slice(8))}/${Number(x.slice(5,7))}`;if(!confirm(`¿Borrar ${ESTATUS[c]} del ${fx(f1)} al ${fx(f2)}?`))break;rangoIso(f1,f2).forEach(x=>{if(DATOS.est[x]&&DATOS.est[x][id]===c)delete DATOS.est[x][id]});HOJA=null;pintarHoja();reconstruir();toast("Borrado");pintar();break}if(!confirm("¿Borrar la marca y el estatus de este día?"))break;if(DATOS.marcas[f])delete DATOS.marcas[f][id];if(DATOS.est[f])delete DATOS.est[f][id];HOJA=null;pintarHoja();reconstruir();toast("Borrado");pintar();break}
    case"guardarpunto":{const a=AX[HOJA.pre],np=($("pp2").value.trim().toUpperCase())||$("pp1").value,d1=$("pd1").value,d2=$("pd2").value||null;
      if(!d1){toast("Pon la fecha desde");break}if(d2&&d2<d1){toast("“Hasta” es antes que “Desde”");break}
      if(np===(puntoDe(a,d1)||"")&&!d2){toast("Ya está en ese punto en esa fecha");break}
      asignarPunto(a,np,d1,d2);HOJA=null;pintarHoja();reconstruir();toast("Punto guardado");pintar();break}
    case"nuevoing":{let o={tipo:"ing"};if(vista==="revisar"){const c=COLA[pos],h=form.hora!==undefined?form.hora:c.l.hora;o={tipo:"ing",rev:true,fecha:form.fecha||FECHA_CAP};if(h&&mins(h)<720){const H=Number(h.slice(0,2));o.he=`${String(H>=10?10:H+1).padStart(2,"0")}:00`}}HOJA=o;pintarHoja();break}
    case"nuevabaja":HOJA={tipo:"baja",pre:act.dataset.pre!=null?Number(act.dataset.pre):null};pintarHoja();break;
    case"guardaring":{const n=$("gn2").value.trim();if(!n){toast("Escribe el nombre completo");break}const rev=HOJA.rev,nid=DATOS.asesoras.length;
      agregarIngreso(n,$("gp3").value.trim().toUpperCase()||$("gp2").value,$("gf2").value,$("gb2").checked,valHora($("gh"))||"10:00");
      HOJA=null;pintarHoja();if(rev){form.asesora=nid;form.corr=false;QF=""}toast(rev?"Agregada: confirma su marca":"Ingreso agregado");pintar();break}
    case"guardarbaja":{const i=HOJA.pre!=null?HOJA.pre:$("bj2").value;if(i===""){toast("Elige una asesora primero");break}darBaja(Number(i),$("bf2").value,$("bm2").value.trim());HOJA=null;pintarHoja();toast("Baja agregada");pintar();break}
    case"addbaja":{const i=ACSEL.baja,v=$("bf").value;if(i==null){toast("Elige una asesora primero");break}darBaja(i,v,$("bm").value.trim());ACSEL.baja=null;toast("Baja agregada");pintar();break}
    case"addinc":{const i=ACSEL.inc;if(i==null){toast("Elige una asesora primero");break}INCAPS.push({id:i,del:Number($("id1").value.slice(8)),al:Number($("id2").value.slice(8)),m:$("im").value.trim()});ACSEL.inc=null;toast("Incapacidad agregada");pintar();break}
    case"adding":{const n=$("gn").value.trim();if(!n){toast("Escribe el nombre completo");break}agregarIngreso(n,$("gp").value,$("gf").value,$("gb").checked);toast("Ingreso agregado");pintar();break}
    case"addcom":{const t=$("cm").value.trim();if(!t)break;COMS.push(t);toast("Comentario agregado");pintar();break}
    case"quitarferi":{const d=Number($("ff").value.slice(8)),k=FERIADOS.indexOf(d);if(k<0){toast("Ese día no está como feriado");break}const q=(FEX[d]||[]).length;if(q&&!confirm(`¿Quitar el feriado ${fd(d)}? También se borra la lista de ${q} persona${q>1?"s":""} que agregaste a mano.`))break;FERIADOS.splice(k,1);delete FEX[d];toast("Feriado quitado");pintar();break}
    case"addferi":{const d=Number($("ff").value.slice(8));if(d&&!FERIADOS.includes(d))FERIADOS.push(d);FERIADOS.sort((x,y)=>x-y);toast("Feriado agregado");pintar();break}
    case"bajar":bajarExcel();break;
    case"bajarsemana":bajarSemana();break;
  }
  guardarSiCambio();
});
document.addEventListener("change",e=>{
  const t=e.target, ds=t.dataset||{};
  const h3=t.closest&&t.closest("[data-h3]");
  if(h3){const k=h3.dataset.h3,v=valHora(h3);if(v==null)return;
    if(k==="fh"){form.hora=v;pintar()}
    else if(k.startsWith("he:")){cambiarHorario(AX[k.slice(3)],"e",v);reconstruir();toast("Horario guardado desde hoy")}
    else if(k.startsWith("hd:")){const[,c,i,f]=k.split(":");cambiarHorarioDesde(AX[i],f,c,v);reconstruir();toast("Horario guardado");pintar()}
    else if(k.startsWith("hs:")){cambiarHorario(AX[k.slice(3)],"s",v);reconstruir();toast("Horario guardado desde hoy")}
    guardarSiCambio();return}
  if(t.id==="archivos"){const fs=[...t.files];t.value="";procesarArchivos(fs);return}
  if(t.id==="fcap"&&t.value){FECHA_CAP=t.value;pintar();return}
  if("jump"in ds&&t.value){const[y,m,d]=t.value.split("-").map(Number);irAFecha(y,m-1,d);pintar();return}
  if(ds.hp){let nv=t.value;if(nv==="__nuevo"){nv=(prompt("Nombre del punto nuevo")||"").trim().toUpperCase();if(!nv){pintar();return}}cambiarPunto(AX[ds.hp],nv);CAMB[ds.hp]=false;reconstruir();toast("Punto cambiado");pintar();return}
  if(ds.pdd){const[i,f]=ds.pdd.split(":");let nv=t.value;if(nv==="__nuevo"){nv=(prompt("Nombre del punto nuevo")||"").trim().toUpperCase();if(!nv){pintar();return}}asignarPunto(AX[i],nv,f);reconstruir();toast("Punto guardado");pintar();guardarSiCambio();return}
  if(ds.hbk){const q=AX[ds.hbk];if(t.checked)q.bk=true;else delete q.bk;reconstruir();toast("Guardado");pintar();return}
  if(ds.hl){cambiarLibre(AX[ds.hl],Number(t.value));reconstruir();toast("Libre guardado desde hoy")}
  if(t.id==="fa"){form.asesora=t.value===""?null:Number(t.value);pintar()}
  if(t.id==="ffe"){form.fecha=t.value;pintar()}
  guardarSiCambio();
});
document.addEventListener("input",e=>{if(e.target.classList.contains("busq")){QB=e.target.value;filtrar();return}if(e.target.id==="fq"){QF=e.target.value;const l=COLA[pos]&&COLA[pos].l,c=l&&l.candidatas&&l.candidatas.length?l.candidatas.map(x=>Number(x.id)):null;$("fres").innerHTML=resultadosBusqueda(c);return}const k=e.target.dataset&&e.target.dataset.ac;if(!k)return;ACSEL[k]=null;const q=norm(e.target.value).split(/\s+/).filter(Boolean);const box=$("sug-"+k);
  const hit=q.length?AS.filter(a=>{const w=norm(a.nombre).split(" ");return q.every(t=>w.some(x=>x.startsWith(t)))}).slice(0,4):[];
  box.innerHTML=hit.map(a=>`<button data-pick="${k}:${a.id}"><b>${esc(a.nombre)}</b><small>${esc(a.punto)}</small></button>`).join("")||(q.length?'<span class="mut" style="padding:8px 12px;display:block">Sin coincidencias</span>':"")});
const entrar=()=>{$("splash").classList.add("off")};
$("entrar").addEventListener("click",entrar);

(async()=>{
  try{await cargar()}catch(e){reconstruir()}
  SEL=HOY>0&&HOY<99?HOY:1;vista="fot";pintar();
  setInterval(guardarSiCambio,2500);setInterval(sondear,5000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refrescar()});
})();
}
