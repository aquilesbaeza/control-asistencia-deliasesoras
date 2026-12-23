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
let DATOS={asesoras:[],marcas:{},est:{},notas:{},visitas:{},puntos:{},ptoDia:{}};
let AS=[], AX=[], BAJAS=[], INGRESOS=[], COMS=[], FERIADOS=[], OCULTOS=[];
const claveMes=()=>`${ANIO}-${String(MES+1).padStart(2,"0")}`;
const notasDe=k=>DATOS.notas[k]??={inc:{baja:false,ing:false,aus:false,tard:false,feri:false,incap:false,com:false},bajas:[],ingresos:[],coms:[],incaps:[],feriados:[],fex:{}};
const notasMes=()=>notasDe(claveMes());
const ESTATUS={1:"Asistencia",2:"Ausencia",3:"Incapacidad",4:"Libre",5:"Vacaciones"};
let PUNTOS=[];
const TRASH='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
/* Nombre en Tipo Título solo para mostrar (Marcas, hoja y Excel de la semana); lo guardado no cambia. */
const tit=s=>String(s).toLowerCase().replace(/(^|[\s-])(\p{L})/gu,(_,a,b)=>a+b.toUpperCase());
const nomT=a=>esc(tit(a.nombre));
/* Punto y nombre en 2 líneas parejas, cortadas por palabras. */
const dos=s=>{const w=String(s||"").trim().split(/\s+/).filter(Boolean);let r=[w.join(" "),""],m=1e9;for(let i=1;i<w.length;i++){const a=w.slice(0,i).join(" "),b=w.slice(i).join(" "),x=Math.max(a.length,b.length);if(x<m){m=x;r=[a,b]}}return r};
const d2=s=>dos(s).filter(Boolean).map(esc).join("<br>");
const nom2=a=>a.baja?`<span class="bj" style="color:#9AA3A8;font-weight:500" title="Baja: ${esc(a.baja)}">${d2(tit(a.nombre))}</span>`:d2(tit(a.nombre));
const nomX=a=>a.nombre+(a.bk?" BK":"");
const ptoX=a=>(a.punto||"");
const isoDow=f=>new Date(f+"T00:00:00Z").getUTCDay();
const histEn=(arr,f)=>{let r=null;if(arr)for(const x of arr)if(x.d<=f)r=x;return r};
const libreDe=(a,f)=>{const h=histEn(a.lh,f);return h?h.w:a.libre};
/* Toda la planilla hace jornadas de 9 horas: la salida es la entrada + 9. */
const mas9=e=>{const[H,M]=e.split(":").map(Number);return `${String((H+9)%24).padStart(2,"0")}:${String(M).padStart(2,"0")}`};
/* Horario de la semana de f: el último cambio semanal (hh, con fecha de lunes) que empieza en o antes de f.
   Una asesora nueva queda sin horario ("") hasta que Nuria lo pone: entonces no se evalúan tardías ni salidas. */
const horSem=(a,f)=>{const h=histEn(a.hh,f);return h?{e:h.e||"",s:h.s||""}:{e:a.hent||"",s:a.hsal||(a.hent?mas9(a.hent):"")}};
/* Horario de un día: el especial de ese día (hx) si lo hay; si no, el de su semana. */
const horasDe=(a,f)=>{const x=a.hx&&a.hx[f];return x?{e:x.e||"",s:x.s||""}:horSem(a,f)};
/* Horario especial solo de un día: no pasa a otros días ni semanas. */
const quitarEspecial=(a,f)=>{if(a.hx){delete a.hx[f];if(!Object.keys(a.hx).length)delete a.hx}};
/* Pone entrada y salida especiales de un día; lo que no venga se toma del horario de su semana. */
const ponerHorasEspecial=(a,f,e,s)=>{const w=horSem(a,f);(a.hx??={})[f]={e:e||w.e,s:s||w.s}};
const libreAuto=(a,f)=>isoDow(f)===libreDe(a,f)&&(!a.ingreso||f>=a.ingreso);
/* Horario semanal: f es el lunes de la semana vista; vale toda esa semana y las siguientes hasta el próximo cambio ya guardado.
   Si ya hay un cambio esa semana se reemplaza; si queda igual al anterior, se quita. hent/hsal = el vigente hoy. */
const cambiarHorarioDesde=(a,f,k,v)=>{a.hh??=[{d:"0000-00-00",e:a.hent||"",s:a.hsal||(a.hent?mas9(a.hent):"")}];let u=a.hh.find(x=>x.d===f);if(!u){u={...histEn(a.hh,f),d:f};a.hh.push(u);a.hh.sort((x,y)=>x.d<y.d?-1:1)}u[k]=v;if(k==="e")u.s=mas9(v);const o=[];a.hh.forEach(x=>{const p=o[o.length-1];if(!p||p.e!==x.e||p.s!==x.s)o.push(x)});const z=histEn(o,HOY_ISO)||o[0];a.hent=z.e;a.hsal=z.s;if(o.length>1)a.hh=o;else delete a.hh};
/* Una sola vez: el historial de horario por día pasa a semanal.
   Fijas: cada cambio vale desde el lunes de su semana (si hay dos en la misma semana, gana el último), salvo los días ya marcados antes del cambio.
   Backups: horario de la semana = el vigente hoy; los días ya marcados que tenían otro horario quedan como especiales de ese día. */
const migrarHorarioSemanal=ax=>{const dias=Object.keys(DATOS.marcas||{}).sort();ax.forEach(a=>{if(!a.hh||!a.hh.length)return;
  const antes={};dias.forEach(f=>{const m=DATOS.marcas[f]&&DATOS.marcas[f][a.id];if((m&&(m.e||m.s))||(DATOS.est&&DATOS.est[f]&&DATOS.est[f][a.id]!=null))antes[f]=horSem(a,f)});
  const viejo=a.hh.slice();
  const lun=d=>d==="0000-00-00"?d:semanaIso(d)[0],por={};
  const fuente=a.bk?[{...(histEn(a.hh,HOY_ISO)||a.hh[0]),d:"0000-00-00"},...a.hh.filter(x=>x.d>HOY_ISO)]:a.hh;
  fuente.forEach(x=>{const d=lun(x.d);por[d]={d,e:x.e||"",s:x.s||""}});
  const o=[];Object.values(por).sort((x,y)=>x.d<y.d?-1:1).forEach(x=>{const q=o[o.length-1];if(!q||q.e!==x.e||q.s!==x.s)o.push(x)});
  if(o[0].d!=="0000-00-00")o[0]={...o[0],d:"0000-00-00"};
  const z=histEn(o,HOY_ISO)||o[0];a.hent=z.e;a.hsal=z.s;if(o.length>1)a.hh=o;else delete a.hh;
  const guarda=(f,h)=>{const n=horasDe(a,f);if(n.e!==h.e||n.s!==h.s)(a.hx??={})[f]={e:h.e,s:h.s}};
  if(a.bk)Object.entries(antes).forEach(([f,h])=>guarda(f,h));
  /* Fijas: los días ya marcados de esa semana antes del cambio conservan su horario anterior (especial de ese día).
     El cambio fechado el 11/12 la usuaria confirmó que empezó el jueves 10/12. */
  else viejo.forEach(x=>{if(x.d==="0000-00-00")return;const L=lun(x.d),C=x.d==="2026-12-11"?"2026-12-10":x.d;Object.entries(antes).forEach(([f,h])=>{if(f>=L&&f<C)guarda(f,h)})})})};
const semanaIso=f=>{const d=new Date(f+"T00:00:00Z"),w=d.getUTCDay(),l=d.getTime()-(w===0?6:w-1)*864e5;return [...Array(7)].map((_,i)=>new Date(l+i*864e5).toISOString().slice(0,10))};
const tieneMarca=(id,f)=>{const m=DATOS.marcas[f]&&DATOS.marcas[f][id];return !!(m&&(m.e||m.s))};
const rangoIso=(f1,f2)=>{const r=[];let t=new Date(f1+"T00:00:00Z"),e=new Date(f2+"T00:00:00Z");for(let n=0;t<=e&&n<62;n++){r.push(t.toISOString().slice(0,10));t=new Date(t.getTime()+864e5)}return r};
const agregarIngreso=(n,p,f,bk,he)=>{n=n.toUpperCase();const d=Number(f.slice(8)),nid=DATOS.asesoras.length;notasDe(f.slice(0,7)).ingresos.push({n:n+(bk?" BK":""),d,p,id:nid});DATOS.asesoras.push({id:nid,nombre:n,punto:p,punto0:p,hent:he||"",hsal:he?mas9(he):"",libre:2,ingreso:f,...(bk?{bk:true}:{})});reconstruir()};
/* Las backup tienen un punto independiente por día (DATOS.ptoDia[fecha][id]); sin asignar = sin punto. Las fijas siguen su historial. */
const puntoDe=(a,f)=>{if(a.bk)return (DATOS.ptoDia&&DATOS.ptoDia[f]&&DATOS.ptoDia[f][a.id])||"";const h=histEn(a.ph,f);return h?h.p:a.punto};
const setPtoDia=(a,f,p)=>{const o=(DATOS.ptoDia[f]??={});if(p)o[a.id]=p;else delete o[a.id]};
const sigDia=f=>{const d=new Date(f+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)};
/* Puntos distintos (en orden) en que estuvo una persona entre dos fechas. */
const puntosEn=(a,f1,f2)=>{const r=[];for(let f=f1;f<=f2;f=sigDia(f)){const p=puntoDe(a,f)||"";if(!r.includes(p))r.push(p)}return r};
const ptoLista=(ps,sep)=>ps.filter(Boolean).join(sep);
/* "de A a B" sin texto para el punto vacío. */
const deA=(p1,p2)=>[p1&&"de "+p1,p2&&"a "+p2].filter(Boolean).join(" ");
/* Pone a la persona en el punto np desde "desde"; con "hasta" vuelve al punto que tenía después. Todo queda con fecha. */
const asignarPunto=(a,np,desde,hasta)=>{
  a.ph??=[{d:"0000-00-00",p:a.punto}];const ph=a.ph,fin=hasta?sigDia(hasta):null,despues=fin?(histEn(ph,fin)||ph[0]).p:null;
  const base=ph.filter(x=>x.d<desde),resto=ph.filter(x=>fin?x.d>=fin:x.d>desde);
  let nl=[...base,{d:desde,p:np}];if(fin&&!resto.some(x=>x.d===fin))nl.push({d:fin,p:despues});
  nl=[...nl,...resto].sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);
  const o=[];nl.forEach(x=>{if(!o.length||o[o.length-1].p!==x.p)o.push(x)});
  if(o.length>1)a.ph=o;else delete a.ph;
  a.punto=(histEn(o,HOY_ISO)||o[0]).p};
const quitarMarca=(id,f)=>{if(DATOS.marcas[f])delete DATOS.marcas[f][id]};
/* Si otro día de la semana ya está en Libre, el libre fijo no se pinta solo (evita dos libres pintados). */
const libreResuelto=(a,f)=>semanaIso(f).some(x=>x!==f&&DATOS.est[x]&&DATOS.est[x][a.id]===4);
const cambiosLista=(f1,f2)=>{const r=[],dd=d=>`${Number(d.slice(8))}/${Number(d.slice(5,7))}`;AS.forEach(a=>{
  (a.bk?[]:a.ph||[]).forEach((x,i)=>{if(i&&x.d>=f1&&x.d<=f2)r.push(`Punto – ${nomX(a)}: ${deA(a.ph[i-1].p,x.p)} desde el ${dd(x.d)}`)});
  (a.lh||[]).forEach((x,i)=>{if(i&&x.d>=f1&&x.d<=f2)r.push(`Libre – ${nomX(a)}: de ${SEMLARGO[a.lh[i-1].w]} a ${SEMLARGO[x.w]} desde el ${dd(x.d)}`)});
  (a.hh||[]).forEach((x,i)=>{if(i&&x.d>=f1&&x.d<=f2){const q=a.hh[i-1],t=[],hd=[x.e?ampm(x.e):"",x.s?ampm(x.s):""].filter(Boolean).join(" a ");
    /* Primera vez que se define: solo lo definido, sin "—". */
    if((!q.e||!q.s)&&hd)t.push(`queda definido ${hd}`);else{if(q.e!==x.e)t.push(`entrada ${ampm(q.e)} a ${ampm(x.e)}`);if(q.s!==x.s)t.push(`salida ${ampm(q.s)} a ${ampm(x.s)}`)}if(t.length)r.push(`Horario – ${nomX(a)}: ${t.join(", ")} desde el ${dd(x.d)}`)}});
  /* Días especiales: solo de las fijas (las backup cambian casi a diario y llenarían la lista). */
  if(!a.bk)Object.keys(a.hx||{}).sort().forEach(f=>{if(f>=f1&&f<=f2){const x=a.hx[f];r.push(`Horario – ${nomX(a)}: especial solo el ${dd(f)}, de ${ampm(x.e)} a ${ampm(x.s)}`)}})});return r};
/* Personas: baja (se puede quitar), corregir nombre y eliminar (se oculta: sus marcas se conservan y se puede recuperar). */
const quitarBaja=id=>{delete AX[id].baja;Object.values(DATOS.notas).forEach(m=>{if(m.bajas)m.bajas=m.bajas.filter(b=>b.id!==id)})};
const darBaja=(id,f,m)=>{quitarBaja(id);notasDe(f.slice(0,7)).bajas.push({id,n:AX[id].nombre,p:puntoDe(AX[id],f)||"",d:Number(f.slice(8)),m});AX[id].baja=f};
const renombrarPersona=(id,n)=>{const a=AX[id];a.nombre=n;Object.values(DATOS.notas).forEach(m=>{(m.bajas||[]).forEach(b=>{if(b.id===id)b.n=n});(m.ingresos||[]).forEach(b=>{if(b.id===id)b.n=nomX(a)})})};
const vivos=l=>l.filter(x=>!(x.id!=null&&AX[x.id]&&AX[x.id].oculta));
/* Puntos de una persona: lista de tramos {d desde, p punto}. */
const tramosPto=a=>a.ph&&a.ph.length?a.ph:[{d:"0000-00-00",p:a.punto||""}];
const fijarTramos=(a,l)=>{const o=[];l.forEach(x=>{if(!o.length||o[o.length-1].p!==x.p)o.push(x)});if(o[0].d!=="0000-00-00")o[0]={...o[0],d:"0000-00-00"};
  if(o.length>1)a.ph=o;else delete a.ph;a.punto=(histEn(o,HOY_ISO)||o[0]).p};
/* De "desde" en adelante queda en np. desde=null: siempre estuvo ahí (corrige un error y borra los puntos anteriores). */
const moverPersona=(a,np,desde)=>{tramosPto(a).forEach(x=>{if(x.p)(DATOS.puntos??={})[x.p]=1});
  if(desde==null){a.punto0=np;fijarTramos(a,[{d:"0000-00-00",p:np}])}
  else fijarTramos(a,[...tramosPto(a).filter(x=>x.d<desde),{d:desde,p:np}])};
const programado=a=>a.bk?null:tramosPto(a).find(x=>x.d>HOY_ISO)||null;
const activa=a=>!a.oculta&&(!a.baja||a.baja>=HOY_ISO);
/* Quiénes están (o van a estar) en un punto. */
const enPunto=p=>AX.filter(a=>activa(a)&&!a.bk&&(puntoDe(a,HOY_ISO)===p||tramosPto(a).some(x=>x.d>HOY_ISO&&x.p===p)));
const usaPunto=p=>{if(!p)return;if(DATOS.puntosX)delete DATOS.puntosX[p];(DATOS.puntos??={})[p]=1};
/* Corregir el nombre de un punto lo cambia en todas partes; si el nombre ya existe, los dos quedan unidos. */
const renombrarPunto=(p,n)=>{const c=x=>x===p?n:x;
  AX.forEach(a=>{a.punto0=c(a.punto0);if(a.ph)fijarTramos(a,a.ph.map(x=>({...x,p:c(x.p)})));else a.punto=c(a.punto)});
  Object.values(DATOS.ptoDia||{}).forEach(o=>Object.keys(o).forEach(i=>{o[i]=c(o[i])}));
  Object.values(DATOS.notas).forEach(m=>[...(m.bajas||[]),...(m.ingresos||[])].forEach(x=>{x.p=c(x.p)}));
  delete DATOS.puntos[p];usaPunto(n)};
/* Elimina un punto. Quienes están ahí pasan a dest. siempre: además se borra de los días anteriores (era un error). */
const borrarPunto=(p,dest,siempre)=>{
  AX.forEach(a=>{const l=tramosPto(a);if(!l.some(x=>x.p===p)){if(a.punto0===p)a.punto0=a.punto;return}
    if(siempre){const otro=dest||(l.find(x=>x.p!==p)||{p:""}).p;fijarTramos(a,l.map(x=>x.p===p?{...x,p:otro}:x));if(a.punto0===p)a.punto0=otro}
    else if(activa(a)&&!a.bk){const hoyP=histEn(l,HOY_ISO).p;fijarTramos(a,[...l.filter(x=>x.d<HOY_ISO),{d:HOY_ISO,p:hoyP===p?dest:hoyP},...l.filter(x=>x.d>HOY_ISO).map(x=>x.p===p?{...x,p:dest}:x)])}});
  Object.entries(DATOS.ptoDia||{}).forEach(([f,o])=>{if(siempre||f>=HOY_ISO)Object.keys(o).forEach(i=>{if(o[i]===p){if(dest)o[i]=dest;else delete o[i]}})});
  if(siempre)Object.values(DATOS.notas).forEach(m=>[...(m.bajas||[]),...(m.ingresos||[])].forEach(x=>{if(x.p===p)x.p=(x.id!=null&&AX[x.id]&&AX[x.id].punto)||dest||""}));
  delete DATOS.puntos[p];(DATOS.puntosX??={})[p]=1};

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
  BAJAS=n.bajas;INGRESOS=n.ingresos;COMS=n.coms;FERIADOS=n.feriados;OCULTOS=n.ocultos??=[];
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
  DATOS.ptoDia??={};
  /* Quita de los comentarios del mes los avisos automáticos que quedaron guardados (cambios de horario, punto o libre, tardías, salidas). */
  if(!DATOS.mig9){const auto=/^(Horario|Punto|Libre) – |^Falta la salida de |^Llegó tarde: |^Salida anticipada[: –]/;const fl=x=>{if(x)for(let i=x.length-1;i>=0;i--)if(auto.test(String(x[i])))x.splice(i,1)};Object.values(DATOS.notas).forEach(m=>{fl(m.coms);fl(m.ocultos)});DATOS.mig9=1}
  /* Las backup pasan a punto por día: cada cambio con fecha real queda solo en esa fecha. */
  if(!DATOS.mig10){migrarHorarioSemanal(AX);DATOS.mig10=1}
  if(!DATOS.mig8){AX.forEach(a=>{if(a.bk)(a.ph||[]).forEach(x=>{if(x.d!=="0000-00-00"&&x.p)(DATOS.ptoDia[x.d]??={})[a.id]=x.p})});DATOS.mig8=1}
  /* Un cambio de punto programado entra en vigor solo al llegar su fecha. */
  AX.forEach(a=>{if(a.ph)a.punto=(histEn(a.ph,HOY_ISO)||a.ph[0]).p});
  const pos=a=>a.orden??a.id;
  const r0={};AX.forEach(a=>{const k=a.punto||"#"+a.id;if(r0[k]==null||pos(a)<r0[k])r0[k]=pos(a)});
  AS=AX.filter(a=>!a.oculta&&(!a.baja||a.baja.slice(0,7)>=cm)).sort((x,y)=>r0[x.punto||"#"+x.id]-r0[y.punto||"#"+y.id]||pos(x)-pos(y));
  DATOS.puntos??={};
  PUNTOS=[...new Set(AX.filter(a=>!a.oculta).flatMap(a=>[a.punto0,a.punto,...tramosPto(a).map(x=>x.p)]).concat(Object.keys(DATOS.puntos)))].filter(p=>p&&!(DATOS.puntosX&&DATOS.puntosX[p])).sort();
  const def=(a,k,v)=>Object.defineProperty(a,k,{value:v,enumerable:false,writable:true,configurable:true});
  AS.forEach(a=>{
    const marcas={},estatus={};
    for(let d=1;d<=DIAS_MES;d++){
      const i=iso(ANIO,MES,d), m=DATOS.marcas[i]&&DATOS.marcas[i][a.id];
      if(m&&(m.e||m.s))marcas[d]=m;
      let c=DATOS.est[i]&&DATOS.est[i][a.id];
      if(c==null){if(marcas[d])c=1;else if(libreAuto(a,i)&&!libreResuelto(a,i))c=4}
      if(c)estatus[d]=c; // 0 = Blanco: el día queda vacío, sin libre automático
    }
    def(a,"marcas",marcas);def(a,"estatus",estatus);def(a,"parcial",{});
  });
}
const setMarca=(id,f,tipo,h)=>{const m=((DATOS.marcas[f]??={})[id]??={});if(h){m[tipo]=h;const e=DATOS.est[f];if(e&&e[id]!=null&&e[id]!==1)delete e[id]}else delete m[tipo]};
/* Estatus de un día cualquiera (también fuera del mes visto): el puesto a mano, 1 si hay marca, o el libre automático. */
const estDia=(a,f)=>{const e=DATOS.est[f]&&DATOS.est[f][a.id];if(e!=null)return e;if(tieneMarca(a.id,f))return 1;return libreAuto(a,f)&&!libreResuelto(a,f)?4:null};
const setEst=(id,f,c)=>{const e=(DATOS.est[f]??={});if(c==null)delete e[id];else e[id]=c};
const idsPunto=()=>PUNTOS;
/* Lista de puntos para cualquier select: vacío (quita el punto), todos los puntos y al final "＋ Nuevo punto". */
const optsPunto=v=>`<option value="" ${v?"":"selected"}></option>${(v&&!PUNTOS.includes(v)?[v,...PUNTOS]:PUNTOS).map(x=>`<option value="${esc(x)}" ${x===v?"selected":""}>${esc(x)}</option>`).join("")}<option value="__nuevo">＋ Punto nuevo</option>`;
/* Limpia lo escrito y, si ese punto ya existe (sin importar tildes), usa el que hay. */
const limpio=t=>String(t||"").trim().replace(/\s+/g," ").toUpperCase();
const mismoPunto=v=>PUNTOS.find(x=>norm(x)===norm(v))||v;
/* El punto en 2 líneas con la lista transparente encima (un select no parte líneas). t = texto visible (por defecto el punto). */
const ptoSel=(dat,p,lab,t=p)=>`<label class="vp"><span>${d2(t)}</span><select class="psel" ${dat} data-v="${esc(p)}" aria-label="${lab}">${optsPunto(p)}</select></label>`;
/* Punto de una asesora fija: al tocarlo sale el mismo menú que al tocar el nombre. */
const ptoBtn=(a,p)=>`<button class="vp" data-pto="${a.id}" aria-label="Punto de ${nomT(a)}"><span>${p?d2(p):"Sin punto"}</span></button>`;
/* Ancho que necesita el texto más largo de la lista en 2 líneas. anchoPto: ancho estándar de una celda con punto. */
const anchoTxt=(xs,font)=>{const c=(anchoTxt.c??=document.createElement("canvas").getContext("2d"));c.font=font+' "Plus Jakarta Sans",system-ui,sans-serif';return Math.ceil(Math.max(30,...xs.flatMap(p=>dos(p).map(l=>c.measureText(l).width)))*1.08)};
const anchoPto=()=>anchoTxt(PUNTOS,"500 9px")+8;
/* Columnas fijas Punto y Nombre lo más angostas posible (up = nombres en mayúscula, como en Reporte). */
const anchos=up=>({pw:anchoPto()+4,nw:Math.min(up&&innerWidth<600?124:150,anchoTxt(AS.map(a=>up?a.nombre:tit(a.nombre)),up?"600 10px":"700 11px")+14)});
let SEL=HOY_ISO===iso(ANIO,MES,hoyD.getDate())?hoyD.getDate():1, ACSEL={}, EJ={};
const hh=m=>`${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;

/* ---------- Estado de la pantalla ---------- */
let vista="bit", COLA=[], pos=0, form={}, resultado=[], FECHA_CAP=HOY_ISO, progreso={i:0,n:0,msg:""}, lector=null;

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
  lupa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  fer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="m12 12.300 1.100 2.200 2.400.350-1.750 1.700.400 2.400L12 17.800l-2.150 1.150.400-2.400-1.750-1.700 2.400-.350z" fill="currentColor" stroke-width="1"/></svg>',
  next:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
};

/* ---------- Cálculos ---------- */
const totales=a=>{const t={1:0,2:0,3:0,4:0,5:0};Object.values(a.estatus).forEach(c=>t[c]++);return t};
const hoyTrabajando=()=>AS.filter(a=>a.marcas[HOY]).length;
const sinSalida=()=>AS.filter(a=>a.marcas[HOY]&&a.marcas[HOY].e&&!a.marcas[HOY].s);
const libresHoy=()=>AS.filter(a=>a.estatus[HOY]===4).length;
/* ---------- Pantallas ---------- */
const top=(t1,t2,atras)=>`<header class="top">${atras?`<button class="back" data-go="${atras}" aria-label="Volver">${I.back}</button>`:`<img src="logo.png" alt="TRIXO">`}<div><div class="t1">${t1}</div><div class="t2">${t2}</div></div></header>`;
const nav=a=>`<nav class="nav" aria-label="Secciones">${[["bit","Marcas",I.list],["vis","Visitas",I.pin],["rep","Reporte",I.xls]].map(([k,l,ic])=>`<button data-go="${k}" ${a===k?'aria-current="page"':""}>${ic}${l}</button>`).join("")}</nav>`;

/* ---------- Fotos: subir, leer y revisar una por una ---------- */
const mins=h=>{const[H,M]=h.split(":").map(Number);return H*60+M};
/* Las únicas dos reglas de rojo (Marcas y Excel de la semana):
   tardía = entrada más de 10 minutos después de su hora de entrada (10:00 → rojo desde 10:11);
   salida anticipada = salida antes de su hora de salida (sin margen), siempre que sea después de la entrada. */
const tarde=(a,e,f)=>{const h=horasDe(a,f||HOY_ISO).e;return !!(h&&e&&mins(e)>mins(h)+10)};
const salioAntes=(a,m,f)=>{const h=horasDe(a,f).s;return !!(h&&m&&m.s&&mins(m.s)<mins(h)&&(!m.e||mins(m.s)>mins(m.e)))};
/* Tardía y salida anticipada de una marca, con su comentario. */
const avisosMarca=(a,m,f)=>{const h=horasDe(a,f),r=[];if(!m)return r;
  if(m.e&&tarde(a,m.e,f))r.push(`Llegó tarde: entró a las ${ampm(m.e)} y su horario es a las ${ampm(h.e)}`);
  if(salioAntes(a,m,f))r.push(`Salida anticipada: salió a las ${ampm(m.s)} y su horario termina a las ${ampm(h.s)}`);
  return r};
/* Tardías y salidas anticipadas de los días dados (del mes visto), en el orden de la lista. Solo van al Excel de la semana, no al del mes. */
const avisosDias=(lista,dias)=>{const r=[];lista.forEach(a=>dias.forEach(d=>{if(d<1||d>DIAS_MES)return;avisosMarca(a,a.marcas[d],iso(ANIO,MES,d)).forEach(t=>r.push([tit(a.nombre)+(a.bk?" BK":""),`${DS[(dow(d)+6)%7]} ${fd(d)}`,t]))}));return r};
const listaMotor=()=>AS.map(a=>({id:String(a.id),nombre:a.nombre.replace(/^BK\s+/i,"").replace(/\s+BK$/i,""),punto:a.punto}));
const ctxMotor=()=>{const m={},h={};AS.forEach(a=>{const x=DATOS.marcas[FECHA_CAP]&&DATOS.marcas[FECHA_CAP][a.id];if(x)m[a.id]={entrada:x.e,salida:x.s};else if([3,4,5].includes(estDia(a,FECHA_CAP)))m[a.id]={entrada:"00:00",salida:"00:00"};const he=horasDe(a,FECHA_CAP).e;if(he)h[a.id]={entrada:he}});return{fecha:FECHA_CAP,marcasHoy:m,horarios:h}};
const fdd=f=>`${Number(f.slice(8))}/${Number(f.slice(5,7))}`;

function vLeyendo(){
  const p=progreso.n?Math.round((progreso.i/progreso.n)*100):5;
  return top("Leyendo fotos","Esto toma un rato")+`<div class="scroll"><div class="card fin"><div class="chip">${esc(progreso.msg||`Leyendo foto ${Math.min(progreso.i+1,progreso.n)} de ${progreso.n}…`)}</div><div class="prog" style="width:100%"><i style="width:${Math.max(p,5)}%"></i></div><p class="mut">No cierres la app. La primera vez baja unos archivos del lector.</p></div></div>`;
}

/* Avisos de color: rojo = error, ámbar = dudoso. Nada bloquea: al confirmar, la marca de la foto escribe encima. */
function anomalias(f,sel,hora,fecha){
  const l=f.l, r={nombre:null,hora:null,fecha:null};
  if(sel==null)r.nombre={n:"rev",t:l&&l.candidatas&&l.candidatas.length?"Dos asesoras se parecen: toca la correcta.":"No se reconoció a la asesora: elígela."};
  else if(l&&l.nombreEstado==="sugerida"&&form.asesora==null)r.nombre={n:"rev",t:"Es una sugerencia: confirma que sea ella."};
  if(fecha!==FECHA_CAP||(l&&l.fechaEstado==="distinta"&&form.fecha==null))r.fecha={n:"bad",t:l&&l.fechaLeida&&l.fechaLeida!==FECHA_CAP?`La foto dice ${fdd(l.fechaLeida)}, pero estás capturando el ${fdd(FECHA_CAP)}.`:`Distinta a la fecha que se está capturando (${fdd(FECHA_CAP)}).`};
  if(!hora){r.hora={n:"rev",t:"No se alcanzó a leer la hora. Míralo en el reloj y escríbela."};return r}
  const h=mins(hora), ent=h<12*60, a=sel!=null?AX[sel]:null, ex=a&&DATOS.marcas[fecha]&&DATOS.marcas[fecha][a.id];
  if(a&&ex&&((ent&&ex.e)||(!ent&&ex.s))){r.hora={n:"warn",t:`Ya tiene ${ent?"entrada":"salida"} guardada (${ampm(ent?ex.e:ex.s)}). Al confirmar se reemplaza.`};return r}
  if(a&&!ent&&ex&&ex.e&&h<=mins(ex.e)){r.hora={n:"bad",t:"La salida es antes que la entrada."};return r}
  if(h<5*60||h>=23*60){r.hora={n:"bad",t:"Hora fuera de lo normal."};return r}
  if(a&&!ent&&!(ex&&ex.e)){r.hora={n:"warn",t:"Es una salida y no hay entrada guardada ese día."};return r}
  if(a&&ent&&tarde(a,hora,fecha)){r.hora={n:"warn",t:`Llegada tarde (su hora de entrada es ${ampm(horasDe(a,fecha).e)}).`};return r}
  if(l&&form.hora==null&&(l.horaEstado==="inferida"||l.horaEstado==="ambigua")){r.hora={n:"warn",t:"La app dedujo si es de la mañana o de la tarde: confírmalo en la foto."};return r}
  return r;
}
let QF="", QB="";
/* Buscador con el mismo diseño de los botones (gris, lupa y texto blancos). */
const buscador=()=>`<label class="bq">${I.lupa}<input class="busq" type="search" autocomplete="off" placeholder="Nombre o punto" aria-label="Buscar por nombre, apellido o punto" value="${esc(QB)}"></label>`;
const llave=a=>{const s=vista==="vis"||vista==="rep"?[iso(ANIO,MES,1),iso(ANIO,MES,DIAS_MES)]:semanaIso(iso(ANIO,MES,SEL));return esc(norm(a.nombre+" "+a.punto+" "+puntosEn(a,s[0],s[s.length-1]).join(" ")))};
/* Oculta las filas que no coinciden con lo escrito en el buscador, y las zonas que quedan vacías. */
const filtrar=()=>{const q=norm(QB).split(/\s+/).filter(Boolean);document.querySelectorAll("[data-q]").forEach(el=>{el.style.display=q.every(w=>el.dataset.q.includes(w))?"":"none"});
  document.querySelectorAll("tr[data-z]").forEach(z=>{let n=z.nextElementSibling,v=false;while(n&&!n.dataset.z){if(n.style.display!=="none")v=true;n=n.nextElementSibling}z.style.display=v?"":"none"})};
/* Hora en formato de reloj (nunca 19:00). Guarda en 24 h por dentro.
   modo "e" (entrada): siempre de mañana, 1–12 → 01:00–12:00 (el 12 es mediodía). modo "s" (salida): siempre de tarde,
   1–11 → 13:00–23:00 y el 12 es 12:00. Sin modo (revisión de fotos): con selector AM/PM, porque ahí decide si es entrada o salida. */
const h24=(h,modo)=>{h=Number(h);return modo==="s"?(h===12?12:h%12+12):h};
const selHora=(key,val,modo)=>{const H=val?Number(val.split(":")[0]):null,M=val?Number(val.split(":")[1]):null,h12=H==null?"":(H%12||12),ap=H==null?"":(H>=12?"PM":"AM");
  const o=(v,t,sel)=>`<option value="${v}" ${sel?"selected":""}>${t}</option>`;
  /* Una hora ya guardada que no sigue la regla (p. ej. una salida de mañana) se avisa tal cual, sin cambiarla. */
  const rara=modo&&H!=null&&h24(h12,modo)!==H;
  return `<span class="h3" id="${key}" data-h3="${key}"${modo?` data-hmodo="${modo}"`:""}><select data-hh aria-label="Hora">${o("","--",h12==="")}${[...Array(12)].map((_,i)=>o(i+1,i+1,h12===i+1)).join("")}</select>:<select data-hm aria-label="Minutos">${o("","--",H==null)}${[...Array(60)].map((_,i)=>{const t=String(i).padStart(2,"0");return o(t,t,H!=null&&M===i)}).join("")}</select>${modo?"":`<select data-hap aria-label="AM o PM">${o("","--",ap==="")}${o("AM","AM",ap==="AM")}${o("PM","PM",ap==="PM")}</select>`}</span>${rara?`<small class="hrara">Guardada: ${ampm(val)}</small>`:""}`};
const valHora=el=>{const h=el.querySelector("[data-hh]").value,m=el.querySelector("[data-hm]").value,modo=el.dataset.hmodo;if(!h)return null;
  if(modo)return `${String(h24(h,modo)).padStart(2,"0")}:${m||"00"}`;
  const a=el.querySelector("[data-hap]").value;if(!a)return null;return `${String((Number(h)%12)+(a==="PM"?12:0)).padStart(2,"0")}:${m||"00"}`};
/* Lupa: filtra por cualquier parte del nombre, apellido o punto (sin importar tildes ni mayúsculas). */
function resultadosBusqueda(cand){
  const q=norm(QF).split(/\s+/).filter(Boolean);
  const hit=q.length?AS.filter(a=>{const t=norm(a.nombre+" "+a.punto);return q.every(w=>t.includes(w))}):(cand?cand.map(i=>AX[i]):[]);
  if(!hit.length)return q.length?'<span class="mut" style="padding:10px 12px;display:block">Sin coincidencias. Prueba con otra parte del nombre.</span>':"";
  return hit.slice(0,8).map(a=>`<button data-pickf="${a.id}"><b>${esc(a.nombre)}</b><small>${esc(a.punto)}</small></button>`).join("");
}
function vRevisar(){
  const f=COLA[pos], n=COLA.length, l=f.l;
  const cab=top("Revisar foto",`Foto ${pos+1} de ${n}`,"bit");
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
  const listo=sel!=null&&hora;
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
    <button class="btn" data-go="rep">Reporte</button></div>`+nav("bit");
}
async function procesarArchivos(files){
  if(!files.length)return;
  COLA=[];resultado=[];pos=0;form={};progreso={i:0,n:files.length,msg:lector?"":"Preparando el lector (primera vez)…"};
  vista="leyendo";pintar();
  try{
    if(!lector){const{crearAdaptadorNavegador}=await import("../lectura/adaptador-navegador");lector=await crearAdaptadorNavegador()}
  }catch(e){toast("No se pudo preparar el lector. Revisa la conexión.");vista="bit";pintar();return}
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
/* ---------- Reporte del mes: secciones debajo del Excel (las mismas en la app y en el Excel) ---------- */
const frMes=()=>HOY_ISO.slice(0,7)===claveMes()?HOY_ISO:iso(ANIO,MES,DIAS_MES);
const ptoMes=a=>ptoLista(puntosEn(a,iso(ANIO,MES,1),iso(ANIO,MES,DIAS_MES))," / ");
/* Mismo orden que Marcas: por zona y después las backup. */
const ordenRep=()=>[...porZona(frMes()).map(x=>x.a),...AS.filter(a=>a.bk)];
const ptoDias=(a,ds)=>ptoLista([...new Set(ds.map(d=>puntoDe(a,iso(ANIO,MES,d))||""))]," / ");
const ausencias=()=>ordenRep().map(a=>{const l=Object.keys(a.estatus).map(Number).filter(d=>a.estatus[d]===2);return l.length?{a,n:l.length,l:l.map(fd).join(", "),p:ptoDias(a,l)}:null}).filter(Boolean);
/* Tramos seguidos de un estatus (3 Incapacidad, 5 Vacaciones) dentro del mes: Del – Hasta. */
const tramos=k=>{const r=[];ordenRep().forEach(a=>{let d1=0;for(let d=1;d<=DIAS_MES+1;d++){const on=d<=DIAS_MES&&a.estatus[d]===k;if(on&&!d1)d1=d;if(!on&&d1){r.push([ptoDias(a,[...Array(d-d1)].map((_,i)=>d1+i)),a.nombre,fd(d1),fd(d-1)]);d1=0}}});return r};
const laboraron=d=>ordenRep().filter(a=>a.marcas[d]||a.estatus[d]===1);
const comAuto=()=>comAutoRaw().filter(t=>!OCULTOS.includes(t));
/* En el Reporte (pantalla y Excel del mes) lo automático es solo Ausencias, Vacaciones, Incapacidades, Ingresos y Bajas (sus secciones).
   Cambios de horario/punto/libre, tardías y salidas anticipadas van solo en Marcas (Excel de la semana). */
const comAutoRaw=()=>[];
/* [clave, título, color, encabezados, filas]. Ausencia, Incapacidad y Vacaciones con el color de su estatus. */
const SECS=()=>[
  ["aus","Ausencias","F6B9A2",["Punto","Nombre","Días","Fechas"],ausencias().map(x=>[x.p,x.a.nombre,String(x.n),x.l])],
  ["vac","Vacaciones","7FD3F0",["Punto","Nombre","Del","Hasta"],tramos(5)],
  ["incap","Incapacidades","FFE24A",["Punto","Nombre","Del","Hasta"],tramos(3)],
  ["ing","Ingresos","CFE8C4",["Punto","Nombre","Fecha de ingreso"],vivos(INGRESOS).map(x=>[x.p||(AX[x.id]&&puntoDe(AX[x.id],iso(ANIO,MES,x.d)))||"",x.n,fd(x.d)])],
  ["baja","Bajas","C9CACC",["Punto","Nombre","Fecha","Motivo"],vivos(BAJAS).map(b=>[b.p||"",b.n,fd(b.d),b.m||""])],
  ["feri","Feriado: laboraron","DCD0F5",["Punto","Nombre","Feriado","Marcas"],FERIADOS.flatMap(d=>laboraron(d).map(a=>{const m=a.marcas[d];return [puntoDe(a,iso(ANIO,MES,d))||"",a.nombre,fd(d),m?`${m.e?hcorta(m.e):"—"} – ${m.s?hcorta(m.s):"—"}`:"Asistencia"]}))],
  ["com","Comentarios","E3ECEF",["Comentario"],[...comAuto(),...COMS].map(t=>[t])]];
const del=(t,i)=>`<button class="x" data-del="${t}:${i}" aria-label="Quitar">✕</button>`;
const wkNav=(l0)=>{const ini=Math.max(l0,1),fin=Math.min(l0+6,DIAS_MES);return `<div class="wkn"><button data-wk="-7" aria-label="Semana anterior">${I.prev}</button><button class="wkl" data-datebtn>${ini}–${fin} ${MESES[MES].slice(0,3).toLowerCase()}</button><input type="date" class="dj" data-jump tabindex="-1" aria-hidden="true" value="${ANIO}-${String(MES+1).padStart(2,"0")}-${String(SEL).padStart(2,"0")}"><button data-wk="7" aria-label="Semana siguiente">${I.next}</button></div>`};
/* Lo que va a la derecha de cada fila en la app. */
const dato=(k,f)=>k==="vac"||k==="incap"?`${f[2]} – ${f[3]}`:k==="aus"?`${f[2]} ${f[2]==="1"?"día":"días"} · ${f[3]}`:f.slice(2).filter(Boolean).join(" · ");
/* Reporte del mes: la tabla principal por zona, debajo la de Backups (el punto en cada celda) y los comentarios. */
function vRep(){
  const fr=frMes(),dias=[...Array(DIAS_MES)].map((_,i)=>i+1),W=Math.max(44,anchoPto()),{pw,nw}=anchos(1);let zp=null;
  const tab=`<table style="width:${pw+nw+140+W*DIAS_MES}px;--pw:${pw}px">${colsTabla([pw,nw,...dias.map(()=>W),...Array(5).fill(28)])}`;
  /* Encabezado; en Backups el Nombre ocupa Punto + Nombre. Totales con las 2 primeras letras del estatus y su color. */
  const cab=pto=>`<thead><tr>${pto?'<th class="pt">PUNTO</th><th class="n">NOMBRE</th>':'<th class="n nbk" colspan="2">NOMBRE</th>'}${dias.map(d=>`<th${d===HOY?' class="hoy"':""}>${d}</th>`).join("")}${[1,2,3,4,5].map(k=>`<th class="t" style="background:var(--s${k});color:var(--s${k}i)">${ESTATUS[k].slice(0,2)}</th>`).join("")}</tr><tr class="l2">${pto?`<th class="pt"></th><th class="n">${MESES[MES].toUpperCase()}</th>`:'<th class="n nbk" colspan="2">BACKUPS</th>'}${dias.map(d=>`<th>${DL[(dow(d)+6)%7]}</th>`).join("")}<th colspan="5">Totales</th></tr></thead>`;
  const tots=a=>{const t=totales(a);return [1,2,3,4,5].map(k=>`<td class="t s${k}">${t[k]}</td>`).join("")};
  const filas=porZona(fr).map(({a,z})=>{const zr=z!==zp?`<tr class="zn"><th colspan="${DIAS_MES+7}"><span>${esc(z)}</span></th></tr>`:"";zp=z;
    return zr+`<tr><td class="pt">${d2(ptoMes(a))}</td><td class="n" data-nm="${a.id}">${d2(a.nombre)}</td>${dias.map(d=>{const c=a.estatus[d];return c?`<td style="background:var(--s${c});color:var(--s${c})">${c}</td>`:"<td></td>"}).join("")}${tots(a)}</tr>`}).join("");
  /* Backups: solo el color del estatus; el punto se ve solo en Asistencia. Tocar la celda abre la lista de puntos (cambia solo ese día). */
  const bks=AS.filter(a=>a.bk).map(a=>`<tr><td class="n nbk" colspan="2" data-nm="${a.id}">${d2(a.nombre)}</td>${dias.map(d=>{const c=a.estatus[d],f=iso(ANIO,MES,d),p=puntoDe(a,f)||"";
    return `<td class="bd"${c?` style="background:var(--s${c})"`:""}>${ptoSel(`data-pdd="${a.id}:${f}"`,p,`Punto de ${nomT(a)} el día ${d}`,c===1?p:"")}</td>`}).join("")}${tots(a)}</tr>`).join("");
  const autos=comAuto(),src={ing:INGRESOS,baja:BAJAS};
  /* Comentarios del mes: los mismos del Excel, solo los que tienen datos; Comentarios siempre, para escribir. */
  const secs=SECS().filter(([k,,,,fs])=>fs.length||k==="com").map(([k,t,,,fs])=>`<section class="rs ${k}"><div class="rsh"><b>${t}</b>${fs.length?`<em>${fs.length}</em>`:""}</div>
      <div class="rsl">${fs.map((f,i)=>{const o=src[k]&&vivos(src[k])[i],q=o&&o.id!=null&&AX[o.id];return `<div class="rsf"${q?` data-nm="${o.id}" role="button"`:""}><div>${k==="com"?`<span>${esc(f[0])}</span>`:`${f[0]?`<small>${esc(f[0])}</small>`:""}<b>${esc(f[1])}</b>`}</div>${f.length>2?`<span class="rsd">${esc(dato(k,f))}</span>`:""}${q?`<span class="ir">›</span>`:o?del(k,src[k].indexOf(o)):""}${k!=="com"?"":i<autos.length?`<em class="auto">automático</em><button class="x" data-oc="${i}" aria-label="Quitar nota" title="Quitar nota">✕</button>`:`<button class="x" data-edcom="${i-autos.length}" aria-label="Editar" title="Editar">✎</button>${del("com",i-autos.length)}`}</div>`}).join("")}</div>
      ${k==="com"?`<div class="sb"><div class="campo"><label for="cm">Nuevo comentario</label><input id="cm" placeholder="Escribe lo que quieras"></div><button class="btn" data-act="addcom">Agregar</button>${OCULTOS.length?`<button class="btn" data-restoc="1">Restaurar ocultas (${OCULTOS.length})</button>`:""}</div>`:""}</section>`).join("");
  return top("Reporte",`${MESES[MES]} ${ANIO}`)+`<div class="scroll">
    <div class="card">
      <div class="rtop"><div class="wkn"><button data-mes="-1" aria-label="Mes anterior">${I.prev}</button><span class="wkl">${MESES[MES]} ${ANIO}</span><button data-mes="1" aria-label="Mes siguiente">${I.next}</button></div><button class="btn" data-act="bajar" aria-label="Descargar Excel del mes" title="Descargar Excel del mes">${I.xls}Excel</button></div>
      <div class="prev mes" tabindex="0" aria-label="Reporte del mes">${tab}${cab(1)}<tbody>${filas}</tbody></table></div>
      ${bks?`<b class="sub">Backups</b><div class="prev mes" tabindex="0" aria-label="Backups del mes">${tab}${cab(0)}<tbody>${bks}</tbody></table></div>`:""}</div>
    ${secs}
  </div>`+nav("rep");
}
const DL=["L","K","M","J","V","S","D"]; // lunes primero (K = martes)
const DS=["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
const lunesDe=d=>{const w=dow(d);return d-(w===0?6:w-1)};
const hcorta=h=>{const[H,M]=h.split(":").map(Number);return `${H%12||12}:${String(M).padStart(2,"0")}`};
/* ---------- Marcas: tabla de la semana por zona; las backup en tabla aparte ---------- */
const ZONAS=[["San José Norte",["coronado","guadalupe"]],["San José Este",["curridabat","guayabos","sabanilla","san gerardo"]],["San José Sur",["san sebastian"]],["San José Oeste",["escazu","guachipelin","santa ana","ciudad colon"]],["Heredia",["santo domingo","san pablo","heredia","san isidro"]],["Alajuela",["alajuela","san ramon","ciudad quesada"]],["Cartago",["tejar","cartago"]],["Guanacaste",["liberia","guanacaste"]],["Puntarenas",["jaco","puntarenas"]],["Limón",["limon"]]];
const ZORD=[...ZONAS.map(z=>z[0]),"Sin clasificar","Otros"];
/* Zona de un punto: la clave más larga que aparezca como palabras en el nombre. */
const zonaDe=p=>{if(!p)return"Otros";const t=` ${norm(p).replace(/[^a-z0-9]+/g," ")} `;let z="Sin clasificar",n=0;ZONAS.forEach(([zn,ks])=>ks.forEach(k=>{if(k.length>n&&t.includes(` ${k} `)){z=zn;n=k.length}}));return z};
/* Semana vista y fecha de referencia para zona, punto y horario: hoy si cae en la semana; si no, el domingo. */
const semVista=()=>{const sem=semanaIso(iso(ANIO,MES,SEL)),l0=lunesDe(SEL);return{sem,l0,dias:sem.map((_,i)=>l0+i),fr:sem.includes(HOY_ISO)?HOY_ISO:sem[6]}};
/* Sin backups, por zona y luego por punto; dentro del punto, el orden de siempre. */
const porZona=fr=>{const l=AS.filter(a=>!a.bk),p=a=>puntoDe(a,fr)||"",pi={};l.forEach((a,i)=>{pi[p(a)]??=i});return l.map((a,i)=>({a,i,z:zonaDe(p(a))})).sort((x,y)=>ZORD.indexOf(x.z)-ZORD.indexOf(y.z)||pi[p(x.a)]-pi[p(y.a)]||x.i-y.i)};
const ptoSem=(a,sem,fr)=>{const ps=puntosEn(a,sem[0],sem[6]);return ps.length>1?ptoLista(ps," → "):puntoDe(a,fr)||""};
const esFer=d=>d>=1&&d<=DIAS_MES&&FERIADOS.includes(d);
/* Celdas de un día: el fondo es el estatus; tardía o salida anticipada solo pintan el texto. */
/* Día con estatus Ausencia, Incapacidad, Libre o Vacaciones (puesto o automático): sin horario especial. */
const conEstatus=(a,d)=>{const c=a.estatus[d];return c>=2&&c<=5};
function celda(a,d){
  if(d<1||d>DIAS_MES)return `<td class="fuera" colspan="2"></td>`;
  const m=a.marcas[d], c=a.estatus[d], f=iso(ANIO,MES,d), x=!conEstatus(a,d)&&a.hx&&a.hx[f], at=`data-cel="${a.id}:${d}"${x?' data-esp-dia="1" title="Horario especial este día"':""}`;
  /* Día especial: su hora de entrada chica en la mitad Entrada y la de salida en la mitad Salida. */
  const he=x?`<small class="hxl">${x.e?hcorta(x.e):"—"}</small>`:"",hs=x?`<small class="hxl">${x.s?hcorta(x.s):"—"}</small>`:"";
  if(m){const bg=`style="background:var(--s${c||1})"`;return `<td ${at} ${bg} class="${m.e&&tarde(a,m.e,f)?"tarde":""}">${m.e?hcorta(m.e):"—"}${he}</td><td ${at} ${bg} class="${salioAntes(a,m,f)?"tarde":""}">${m.s?hcorta(m.s):"—"}${hs}</td>`}
  if(c)return `<td ${at} colspan="2" class="st" style="background:var(--s${c})">${{1:"Asistencia",2:"Ausencia",3:"Incapac.",4:"Libre",5:"Vacac."}[c]}</td>`;
  const v=d<=HOY&&!(DATOS.est[f]&&DATOS.est[f][a.id]===0)?"—":"";const k=esFer(d)?"vac fe":"vac";return `<td ${at} class="${k}">${v}${he}</td><td ${at} class="${k}">${v}${hs}</td>`;
}
const horario=(a,lu,rs)=>{const h=horSem(a,lu),c=x=>x?hcorta(x):"—";return `<td class="hr" data-hor="${a.id}"${rs}>${c(h.e)}</td><td class="hr" data-hor="${a.id}"${rs}>${c(h.s)}</td>`};
/* Anchos fijos por columna: la tabla Backups queda del mismo ancho que la principal y los días alineados. */
const colsTabla=ws=>`<colgroup>${ws.map(w=>`<col style="width:${w}px">`).join("")}</colgroup>`;
/* Punto y Nombre fijos y angostos: en el celular (390 px) se ve también el día de hoy completo. */
const tabMk=()=>{const{pw,nw}=anchos(),c=[pw,nw,56,56,...Array(14).fill(Math.max(46,Math.ceil(anchoPto()/2)))];return `<table style="min-width:${c.reduce((a,b)=>a+b)}px;--pw:${pw}px">${colsTabla(c)}`};
const cabSem=(dias,pto)=>`<thead><tr>${pto?'<th class="pt" rowspan="2">Punto</th><th class="nm" rowspan="2">Nombre</th>':'<th class="nm nbk" colspan="2" rowspan="2">Nombre</th>'}<th colspan="2">Horario</th>${dias.map((d,i)=>`<th colspan="2" class="${d===SEL?"sel":""}${d===HOY?" hoy":""}${esFer(d)?" fe":""}" data-sel="${d>=1&&d<=DIAS_MES?d:""}">${DS[i]} <b>${new Date(Date.UTC(ANIO,MES,d)).getUTCDate()}</b></th>`).join("")}</tr><tr class="h2r">${"<th>Entrada</th><th>Salida</th>".repeat(8)}</tr></thead>`;
function vBit(){
  const {sem,l0,dias,fr}=semVista(),fsel=sem[0];let zp=null;
  const filas=porZona(fr).map(({a,z})=>{const zr=z!==zp?`<tr class="zn" data-z="1"><th colspan="18"><span>${esc(z)}</span></th></tr>`:"";zp=z;
    return zr+`<tr data-q="${llave(a)}"><td class="pt">${ptoBtn(a,puntoDe(a,fr)||"")}</td><th class="nm" data-nm="${a.id}">${nom2(a)}</th>${horario(a,fsel,"")}${dias.map(d=>celda(a,d)).join("")}</tr>`}).join("");
  const bks=AS.filter(a=>a.bk).map(a=>{const q=`data-q="${llave(a)}"`;
    return `<tr ${q}><th class="nm nbk" colspan="2" rowspan="2" data-nm="${a.id}">${nom2(a)}</th>${horario(a,fsel,' rowspan="2"')}${dias.map((d,i)=>d<1||d>DIAS_MES?'<td class="fuera" colspan="2"></td>':`<td colspan="2" class="bp">${ptoSel(`data-pdd="${a.id}:${sem[i]}"`,puntoDe(a,sem[i])||"",`Punto del día ${d}`)}</td>`).join("")}</tr><tr ${q}>${dias.map(d=>celda(a,d)).join("")}</tr>`}).join("");
  return top("Marcas",`${SEMLARGO[hoyD.getDay()]} ${hoyD.getDate()} de ${MESES[hoyD.getMonth()].toLowerCase()} de ${hoyD.getFullYear()}`)+`<div class="scroll">
    <div style="display:flex;gap:8px;align-items:center"><button class="btn" data-act="leer" aria-label="Subir fotos">${I.cam}Subir</button><button class="btn" data-act="bajarsemana" aria-label="Exportar marcas de la semana a Excel" title="Exportar marcas de la semana a Excel">${I.xls}</button><button class="btn" data-act="feri" aria-label="Feriados del mes" title="Feriados del mes">${I.fer}</button>${buscador()}</div>
    <button class="btn pyp" data-h="lista">${I.list}Personas y puntos</button>
    <input id="archivos" type="file" accept="image/*" multiple hidden>
    ${wkNav(l0)}
    <div class="wk mk" tabindex="0" aria-label="Marcas de la semana">${tabMk()}${cabSem(dias,1)}<tbody>${filas}</tbody></table></div>
    <b class="sub">Backups</b><div class="wk mk" tabindex="0" aria-label="Backups de la semana">${tabMk()}${cabSem(dias,0)}<tbody>${bks}</tbody></table></div>
  </div>`+nav("bit");
}

/* ---------- Visitas: mismo diseño que Marcas, todo el mes; Nuria toca el día en que visitó: la celda queda verde ---------- */
const visitada=(id,f)=>!!(DATOS.visitas[f]&&DATOS.visitas[f][id]);
/* Domingo = libre de Nuria: gris con "Libre" (en backups en lugar del punto); igual se puede marcar la visita. */
const celVis=(a,d,f,bk,cl)=>{const v=visitada(a.id,f),p=puntoDe(a,f)||"",dom=isoDow(f)===0,t=dom?"Libre":bk?d2(p):"";
  return `<td data-vis="${a.id}:${d}" class="vd${cl}${dom?" dom":""}${v?" visto":""}" role="button" aria-pressed="${v}" aria-label="${nomT(a)}, día ${d}">${t?`<span class="vt">${t}</span>`:""}</td>`};
function vVis(){
  /* Compacta: días angostos en la principal (solo color y "Libre"); en Backups el ancho del punto más largo en 2 líneas. Filas de ~32 px. */
  const fs=[...Array(DIAS_MES)].map((_,i)=>iso(ANIO,MES,i+1)),fr=fs.includes(HOY_ISO)?HOY_ISO:fs[fs.length-1],sv=semanaIso(HOY_ISO),W=34,WB=Math.max(34,anchoPto()-4),pw=anchoTxt(porZona(fr).map(({a})=>puntoDe(a,fr)||""),"500 9px")+10,nw=Math.min(innerWidth<600?112:140,anchoTxt(AS.map(a=>tit(a.nombre)),"600 9.5px")+12);let zp=null;
  /* ws = empieza semana (lunes): borde grueso; wv = semana vigente. */
  const cl=fs.map((f,i)=>`${isoDow(f)===1&&i?" ws":""}${sv.includes(f)?" wv":""}`);
  const tab=w=>`<table style="width:${pw+nw+w*fs.length}px;--pw:${pw}px">${colsTabla([pw,nw,...fs.map(()=>w)])}`;
  const cab=pto=>`<thead><tr>${pto?'<th class="pt">Punto</th><th class="nm">Nombre</th>':'<th class="nm nbk" colspan="2">Nombre</th>'}${fs.map((f,i)=>`<th class="vd${cl[i]}${f===HOY_ISO?" sel hoy":""}">${DS[(isoDow(f)+6)%7]}<b>${i+1}</b></th>`).join("")}</tr></thead>`;
  const filas=porZona(fr).map(({a,z})=>{const zr=z!==zp?`<tr class="zn" data-z="1"><th colspan="${2+fs.length}"><span>${esc(z)}</span></th></tr>`:"";zp=z;
    return zr+`<tr data-q="${llave(a)}"><td class="pt">${ptoBtn(a,puntoDe(a,fr)||"")}</td><th class="nm" data-nm="${a.id}">${nom2(a)}</th>${fs.map((f,i)=>celVis(a,i+1,f,0,cl[i])).join("")}</tr>`}).join("");
  const bks=AS.filter(a=>a.bk).map(a=>`<tr data-q="${llave(a)}"><th class="nm nbk" colspan="2" data-nm="${a.id}">${nom2(a)}</th>${fs.map((f,i)=>celVis(a,i+1,f,1,cl[i])).join("")}</tr>`).join("");
  return top("Visitas",`${MESES[MES]} ${ANIO}`)+`<div class="scroll">
    <p class="mut">Toca el día en que visitaste el punto: la celda queda en verde. Toca otra vez para quitarlo. En las backup se ve el punto de cada día; se cambia en Marcas o en Reporte.</p>
    ${buscador()}
    <div class="wkn"><button data-mes="-1" aria-label="Mes anterior">${I.prev}</button><span class="wkl">${MESES[MES]} ${ANIO}</span><button data-mes="1" aria-label="Mes siguiente">${I.next}</button></div>
    <div class="wk mk vk" tabindex="0" aria-label="Visitas del mes">${tab(W)}${cab(1)}<tbody>${filas}</tbody></table></div>
    ${bks?`<b class="sub">Backups</b><div class="wk mk vk" tabindex="0" aria-label="Visitas de las backup">${tab(WB)}${cab(0)}<tbody>${bks}</tbody></table></div>`:""}</div>`+nav("vis");
}

/* ---------- Hoja: menú del nombre, horario y nuevo ingreso ---------- */
let HOJA=null;
const XCL=`<div class="asa"></div><button class="btn xcl" data-act="cerrarhoja" aria-label="Cerrar" title="Cerrar">✕</button>`;
/* Todas las hojas de Personas y de Puntos usan las mismas piezas, en el mismo orden. */
const fila=(h,t,sub,cl="")=>`<button class="fh ${cl}" data-h="${h}"><span><b>${t}</b>${sub?`<small>${sub}</small>`:""}</span><i>›</i></button>`;
const cabH=(t,sub)=>`${XCL}${HOJA.prev?`<button class="volv" data-h="volver">‹ Volver</button>`:""}<h2 class="h2">${t}</h2>${sub?`<p class="mut">${sub}</p>`:""}`;
const pieH=(h,t,rojo)=>`<button class="${rojo?"rojo":"btn"} anc" data-h="${h}">${t}</button>`;
const campoPunto=(id,lab,v)=>`<div class="campo"><label for="${id}">${lab}</label><select id="${id}" data-np><option value="" ${v?"":"selected"}>Elige el punto</option>${PUNTOS.map(x=>`<option value="${esc(x)}" ${x===v?"selected":""}>${esc(x)}</option>`).join("")}<option value="__nuevo">＋ Punto nuevo</option></select><input id="${id}n" hidden placeholder="Nombre del punto nuevo" autocomplete="off"></div>`;
const leePunto=id=>{const v=$(id).value;return v==="__nuevo"?mismoPunto(limpio($(id+"n").value)):v};
const op=(n,v,t,sub,on,ex="")=>`<label class="op"><input type="radio" name="${n}" value="${v}" ${on?"checked":""}><span><b>${t}</b>${sub?`<small>${sub}</small>`:""}</span>${ex}</label>`;
const lunesProx=()=>{const d=new Date(semanaIso(HOY_ISO)[0]+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+7);return d.toISOString().slice(0,10)};
const plural=(n,a,b)=>`${n} ${n===1?a:b}`;
/* Lista de Personas o de Puntos: se escribe para buscar y, si no existe, para agregar. */
function resLista(){const q=norm(HOJA.q||"").trim(),pal=q.split(/\s+/).filter(Boolean),va=t=>pal.every(w=>norm(t).includes(w)),n=esc(limpio(HOJA.q)),per=HOJA.tab!=="pto";
  const items=per?AX.filter(a=>!a.oculta&&va(a.nombre+" "+(a.punto||""))).sort((x,y)=>!!x.baja-!!y.baja||(x.nombre<y.nombre?-1:1)).map(a=>fila(`persona:${a.id}`,nomT(a)+(a.bk?'<i class="bkc">BK</i>':""),a.baja?`Baja desde el ${fdd(a.baja)}`:a.bk?"Backup: punto por día":esc(a.punto||"Sin punto"),a.baja?"gris":""))
    :PUNTOS.map((p,i)=>[p,i]).filter(([p])=>va(p)).map(([p,i])=>{const l=enPunto(p);return fila(`punto:${i}`,esc(p),l.length?l.map(nomT).join(", "):"Nadie asignado")});
  const ya=per?AX.some(a=>!a.oculta&&norm(a.nombre)===q):PUNTOS.some(p=>norm(p)===q);
  const eli=per?AX.filter(a=>a.oculta&&va(a.nombre)).map(a=>[`recper:${a.id}`,nomT(a)]):Object.keys(DATOS.puntosX||{}).filter(va).map(p=>[`recpto:${esc(p)}`,esc(p)]);
  return (q&&!ya?`<button class="fh mas" data-h="${per?"nuevaper":"nuevopto"}"><span><b>＋ Agregar ${n}</b><small>${per?"Persona nueva":"Punto nuevo"}</small></span></button>`:"")+items.join("")+
    (eli.length?`<details class="eli"><summary>${per?"Eliminadas":"Eliminados"} (${eli.length})</summary>${eli.map(([h,t])=>fila(h,t,"Toca para recuperar","gris")).join("")}</details>`:"")}
function formHoja(){
  const t=HOJA.tipo;
  if(t==="lista"){const per=HOJA.tab!=="pto";return `${XCL}<h2 class="h2">Personas y puntos</h2>
    <div class="tabs" role="tablist"><button role="tab" aria-selected="${per}" data-h="tab:per">Personas</button><button role="tab" aria-selected="${!per}" data-h="tab:pto">Puntos</button></div>
    <div class="campo"><input id="lq" type="search" autocomplete="off" aria-label="Buscar o agregar" placeholder="${per?"Busca o escribe un nombre nuevo":"Busca o escribe un punto nuevo"}" value="${esc(HOJA.q||"")}"></div>
    <div class="fhs" id="lres">${resLista()}</div>`}
  if(t==="ing")return `${cabH("Agregar persona")}
    <div class="campo"><label for="gn2">Nombre completo</label><input id="gn2" placeholder="Nombre y apellidos" autocomplete="off" value="${esc(HOJA.n||"")}"></div>
    ${campoPunto("gp2","Punto",HOJA.p||"")}
    <div class="campo"><label for="gf2">Fecha de ingreso</label><input id="gf2" type="date" value="${HOJA.fecha||HOY_ISO}"></div>
    <label class="op"><input id="gb2" type="checkbox"><span><b>Es backup</b><small>Su punto se elige día por día</small></span></label>
    ${pieH("ok:ing","Agregar")}`;
  if(t==="punto"){const l=enPunto(HOJA.p);return `${cabH(esc(HOJA.p),l.length?`Aquí ${l.length===1?"está":"están"}: ${l.map(nomT).join(", ")}`:"Nadie asignado")}<div class="mn">
    ${fila("ir:renpto","Editar","Nombre del punto")}${fila("ir:elipto","Eliminar","Quitarlo de la lista","rj")}</div>`}
  if(t==="renpto"){const l=enPunto(HOJA.p);return `${cabH("Editar punto",esc(HOJA.p))}<div class="campo"><label for="rn">Nombre correcto</label><input id="rn" autocomplete="off" value="${esc(HOJA.p)}"></div>
    <p class="mut">Se corrige en todas partes${l.length?`, para ${l.map(nomT).join(", ")}`:""}. Si el nombre ya existe, los dos puntos se unen.</p>${pieH("ok:renpto","Guardar")}`}
  if(t==="elipto"){const p=HOJA.p,l=enPunto(p);return `${cabH("Eliminar punto",esc(p))}
    ${l.length?`<p class="mut">Primero elige a dónde ${l.length===1?"pasa":"pasan"} ${l.map(nomT).join(", ")}.</p>${campoPunto("dp",l.length===1?"Pasa a":"Pasan a","").replace(`<option value="${esc(p)}" >${esc(p)}</option>`,"")}`:""}
    <div class="ops">${op("cu","hoy","Desde hoy","Los días anteriores no cambian",true)}${op("cu","siempre","Era un error","También se quita de los días anteriores")}</div>${pieH("ok:elipto","Eliminar",1)}`}
  if(t==="ptodia"){const a=AX[HOJA.pre];return `${cabH("Punto nuevo",`${nomT(a)}, solo el ${fdd(HOJA.f)}`)}<div class="campo"><label for="rn">Nombre del punto</label><input id="rn" autocomplete="off"></div>${pieH("ok:ptodia","Guardar")}`}
  if(t==="com")return `${cabH("Editar comentario")}<div class="campo"><input id="rn" aria-label="Comentario" value="${esc(COMS[HOJA.i])}"></div>${pieH("ok:com","Guardar")}`;
  /* Feriados del mes: calendario; cada día se marca o desmarca al tocarlo. */
  if(HOJA.tipo==="fer")return `${XCL}<h2 class="h2">Feriados de ${MESES[MES].toLowerCase()}</h2><p class="mut">Toca el día feriado; tócalo otra vez si no lo es.</p>
    <div class="cg fcal">${DL.map(x=>`<span class="cdh">${x}</span>`).join("")}${"<span></span>".repeat((dow(1)+6)%7)}${[...Array(DIAS_MES)].map((_,i)=>`<button class="cd${FERIADOS.includes(i+1)?" fe":""}" data-fer="${i+1}" aria-pressed="${FERIADOS.includes(i+1)}">${i+1}</button>`).join("")}</div>`;
  const a=AX[HOJA.pre];
  /* Horario de la semana: vale toda la semana vista (lunes a domingo) y las siguientes hasta el próximo cambio. */
  if(HOJA.tipo==="hor"){const f=HOJA.f,h=horSem(a,f),sem=semanaIso(f),sg=(a.hh||[]).find(x=>x.d>f),dm=x=>x.slice(5,7)===sem[0].slice(5,7)?String(Number(x.slice(8))):fdd(x);
    return `${XCL}<h2 class="h2">${nomT(a)}</h2><p class="mut"><b>Toda la semana del ${dm(sem[0])} al ${dm(sem[6])}${sem[6].slice(5,7)!==sem[0].slice(5,7)?"":" de "+MESES[Number(sem[0].slice(5,7))-1].toLowerCase()}</b> y las siguientes${sg?` (hasta el cambio del lunes ${fdd(sg.d)})`:""}.</p>${h.e||h.s?"":`<p class="mut">Todavía no tiene horario: mientras no lo pongas no se revisan tardías ni salidas.</p>`}
    <div class="dos" style="margin-top:10px"><div class="mini">Entrada${selHora(`hd:e:${a.id}:${f}`,h.e,"e")}</div><div class="mini">Salida${selHora(`hd:s:${a.id}:${f}`,h.s,"s")}</div></div>
    <p class="mut" style="margin-top:10px;font-size:12.5px">Para un horario distinto solo un día, toca la celda de ese día.</p>`}
  if(t==="mover"){const pr=programado(a),lp=lunesProx();return `${cabH("Mover",`${nomT(a)} está en ${esc(puntoDe(a,HOY_ISO)||"ningún punto")}`)}
    ${campoPunto("mp","Pasa a",pr?pr.p:"")}
    <div class="ops">${op("cu","hoy","Desde hoy","",!pr)}${op("cu","lunes",`Desde el lunes ${fdd(lp)}`,"")}${op("cu","otra","Desde otra fecha","",!!pr,`<input id="mf" type="date" aria-label="Fecha del cambio" value="${pr?pr.d:HOY_ISO}">`)}</div>
    ${pieH("ok:mover","Guardar")}`}
  if(t==="editar"){const ant=[...new Set(tramosPto(a).filter(x=>x.d<=HOY_ISO).map(x=>x.p))].filter(p=>p&&p!==puntoDe(a,HOY_ISO));
    return `${cabH("Editar",nomT(a))}<div class="campo"><label for="rn">Nombre</label><input id="rn" autocomplete="off" value="${esc(a.nombre)}"></div>
    ${a.bk?"":campoPunto("ep","Punto",puntoDe(a,HOY_ISO)||"")}
    ${!a.bk&&ant.length?`<label class="op"><input id="es" type="checkbox"><span><b>Dejar solo este punto</b><small>Quita del reporte: ${esc(ant.join(", "))}</small></span></label>`:""}
    <label class="op"><input id="eb" type="checkbox" ${a.bk?"checked":""}><span><b>Es backup</b><small>Cubre un punto distinto cada día</small></span></label>
    ${a.bk?"":'<p class="mut">Editar corrige un error. Si de verdad cambia de punto, usa Mover.</p>'}${pieH("ok:editar","Guardar")}`}
  if(t==="baja")return `${cabH("Dar de baja",nomT(a))}<div class="campo"><label for="bf2">Fecha de la baja</label><input id="bf2" type="date" value="${a.baja||HOY_ISO}"></div><div class="campo"><label for="bm2">Motivo (opcional)</label><input id="bm2" placeholder="Ej. renuncia"></div>
    <p class="mut">Queda en gris hasta que termine el mes y luego sale sola de la lista. Si te equivocas, se puede quitar la baja.</p>${pieH("ok:baja","Dar de baja",1)}`;
  if(t==="eliper")return `${cabH("Eliminar persona",nomT(a))}<p class="mut">Sale de todas las listas y reportes, también de los meses anteriores.${a.baja?" Si solo esperas a que salga por la baja, no hace falta: sale sola al terminar el mes.":" Si ya no trabaja aquí, mejor usa Dar de baja: así sigue en el reporte del mes."}</p>${pieH("ok:eliper","Eliminar",1)}`;
  /* Menú único: sale igual al tocar el nombre o el punto. Mover = cambio real con fecha; Editar = corregir un error. */
  const pr=programado(a);
  return `${cabH(nomT(a)+(a.bk?'<i class="bkc">BK</i>':""),a.baja?`Baja desde el ${fdd(a.baja)}`:a.bk?"Backup: su punto se elige día por día":esc(puntoDe(a,HOY_ISO)||"Sin punto"))}
    ${pr?`<div class="prg"><span>Desde el ${fdd(pr.d)} pasa a <b>${esc(pr.p||"ningún punto")}</b></span><button data-h="quitarprog">Quitar</button></div>`:""}<div class="mn">
    ${a.bk||a.baja?"":fila(`ir:mover:${a.id}`,"Mover","A otro punto")}
    ${fila("ir:editar","Editar","Nombre o punto")}
    ${a.baja?fila("quitarbaja","Quitar baja","Vuelve a la lista"):fila("ir:baja","Baja","Ya no trabaja aquí")}
    ${fila("ir:eliper","Eliminar","Se agregó por error","rj")}</div>`;
}
const alternarBk=q=>{
      /* Backup a fija: su punto es el último asignado hasta hoy (si no hay, el base). */
      if(q.bk){const ds=Object.keys(DATOS.ptoDia).filter(f=>f<=HOY_ISO&&DATOS.ptoDia[f][q.id]).sort(),u=ds.length?DATOS.ptoDia[ds[ds.length-1]][q.id]:q.punto;delete q.bk;if((puntoDe(q,HOY_ISO)||"")!==(u||""))asignarPunto(q,u||"",HOY_ISO)}
      /* Fija a backup: los días de este mes antes de hoy que ya tienen marca conservan su punto. */
      else{rangoIso(HOY_ISO.slice(0,8)+"01",HOY_ISO).filter(f=>f<HOY_ISO&&tieneMarca(q.id,f)&&!(DATOS.ptoDia[f]&&DATOS.ptoDia[f][q.id])).forEach(f=>{const p=puntoDe(q,f);if(p)setPtoDia(q,f,p)});q.bk=true}};
/* Tras guardar se vuelve a la lista si se venía de ahí; si no, se cierra. */
const abrirH=h=>{HOJA={...h,prev:HOJA};pintarHoja();$("hoja").scrollTop=0};
const cerrarH=()=>{let h=HOJA;while(h&&h.tipo!=="lista")h=h.prev;HOJA=h?{...h,q:""}:null;pintarHoja()};
/* Aplica un cambio y deja "Deshacer" a mano. Deshacer revierte solo ese cambio, no lo que se haya guardado después. */
const cambiar=(msg,fn)=>{const antes=JSON.stringify(DATOS);fn();reconstruir();const desp=JSON.stringify(DATOS);pintar();cerrarH();guardarSiCambio();
  toast(msg,()=>{DATOS=fundir(JSON.parse(desp),JSON.parse(antes),JSON.parse(JSON.stringify(DATOS)));HOJA=null;pintarHoja();reconstruir();pintar();guardarSiCambio();toast("Listo, quedó como antes")})};
const cuando=()=>{const v=(document.querySelector('#hoja [name="cu"]:checked')||{}).value;return v==="siempre"?null:v==="lunes"?lunesProx():v==="otra"?$("mf").value:HOY_ISO};
function accionHoja(h){
  const [k,x,y]=h.split(":"),resto=h.slice(k.length+1),id=HOJA&&HOJA.pre,a=id!=null?AX[id]:null;
  if(k==="lista"){HOJA={tipo:"lista",tab:"per"};return pintarHoja()}
  if(k==="tab"){HOJA={tipo:"lista",tab:x};return pintarHoja()}
  if(k==="volver"){HOJA=HOJA.prev;return pintarHoja()}
  if(k==="persona")return abrirH({tipo:"nombre",pre:Number(x)});
  if(k==="punto")return abrirH({tipo:"punto",p:PUNTOS[x]});
  if(k==="nuevaper")return abrirH({tipo:"ing",n:limpio(HOJA.q)});
  if(k==="nuevopto"){const n=limpio(HOJA.q);return cambiar(`Punto agregado: ${n}`,()=>usaPunto(n))}
  if(k==="recper")return cambiar("Persona recuperada",()=>{delete AX[x].oculta});
  if(k==="recpto")return cambiar("Punto recuperado",()=>usaPunto(resto));
  if(k==="ir")return abrirH({tipo:x,pre:y!=null?Number(y):id,p:HOJA.p});
  if(k==="quitarbaja")return cambiar("Baja quitada",()=>quitarBaja(id));
  if(k==="quitarprog")return cambiar("Cambio programado quitado",()=>fijarTramos(a,tramosPto(a).filter(t=>t.d<=HOY_ISO)));
  if(k!=="ok")return;
  if(x==="mover"){const p=leePunto("mp"),f=cuando();if(!p)return toast("Elige el punto");if(f==="")return toast("Elige la fecha");
    return cambiar(`${tit(a.nombre)} pasa a ${p} desde ${f===HOY_ISO?"hoy":"el "+fdd(f)}`,()=>{usaPunto(p);moverPersona(a,p,f)})}
  if(x==="editar"){const n=limpio($("rn").value),bk=$("eb").checked,p=a.bk?"":leePunto("ep"),hoyP=puntoDe(a,HOY_ISO)||"",solo=$("es")&&$("es").checked;if(!n)return toast("Escribe el nombre");
    if(!a.bk&&$("ep").value==="__nuevo"&&!p)return toast("Escribe el nombre del punto");
    if(AX.some(q=>q!==a&&!q.oculta&&norm(q.nombre)===norm(n)))return toast("Ya hay una persona con ese nombre");
    return cambiar("Cambios guardados",()=>{if(n!==a.nombre)renombrarPersona(id,n);
      if(!a.bk&&p&&(solo||p!==hoyP)){usaPunto(p);if(solo)moverPersona(a,p,null);else{if(hoyP)DATOS.puntos[hoyP]=1;const l=tramosPto(a),v=histEn(l,HOY_ISO);if(l[0]===v)a.punto0=p;fijarTramos(a,l.map(q=>q===v?{...q,p}:q))}}
      if(bk!==!!a.bk)alternarBk(a)})}
  if(x==="baja"){const f=$("bf2").value,m=$("bm2").value.trim();if(!f)return toast("Elige la fecha");return cambiar("Baja guardada",()=>darBaja(id,f,m))}
  if(x==="eliper")return cambiar("Persona eliminada",()=>{a.oculta=true});
  if(x==="renpto"){const p=HOJA.p,n0=limpio($("rn").value);if(!n0)return toast("Escribe el nombre");const n=PUNTOS.find(q=>q!==p&&norm(q)===norm(n0))||n0;if(n===p)return cerrarH();
    return cambiar(PUNTOS.includes(n)?`Los puntos quedaron unidos en ${n}`:"Nombre corregido",()=>renombrarPunto(p,n))}
  if(x==="elipto"){const p=HOJA.p,hay=enPunto(p).length,d=hay?leePunto("dp"):"";if(hay&&(!d||d===p))return toast("Elige a dónde pasan");const f=cuando();
    return cambiar("Punto eliminado",()=>{usaPunto(d);borrarPunto(p,d,f==null)})}
  if(x==="ptodia"){const p=mismoPunto(limpio($("rn").value)),f=HOJA.f;if(!p)return toast("Escribe el nombre");return cambiar("Punto guardado",()=>{usaPunto(p);setPtoDia(a,f,p)})}
  if(x==="com"){const v=$("rn").value.trim(),i=HOJA.i;if(!v)return;return cambiar("Comentario guardado",()=>{COMS[i]=v})}
  if(x==="ing"){const n=limpio($("gn2").value),bk=$("gb2").checked,p=leePunto("gp2"),f=$("gf2").value,rev=HOJA.rev,nid=AX.length;if(!n)return toast("Escribe el nombre completo");if(!f)return toast("Elige la fecha");
    if($("gp2").value==="__nuevo"&&!p)return toast("Escribe el nombre del punto");
    if(AX.some(q=>!q.oculta&&norm(q.nombre)===norm(n)))return toast("Ese nombre ya está en la lista");
    if(rev){form.asesora=nid;form.corr=false;QF=""}
    return cambiar(rev?"Agregada: confirma su marca":"Persona agregada",()=>{usaPunto(p);agregarIngreso(n,p,f,bk)})}
}
function pintarHoja(){
  const h=$("hoja");if(!HOJA){h.classList.remove("on");$("vel").classList.remove("on");return}
  h.innerHTML=formHoja();h.classList.add("on");$("vel").classList.add("on");
}
/* ---------- Desplegable del día: se abre pegado a la celda (hacia arriba si cabe). Cada opción se aplica y guarda al momento. ---------- */
let POP=null;
const popHTML=()=>{const{id,f}=POP,m=(DATOS.marcas[f]&&DATOS.marcas[f][id])||{},e=DATOS.est[f]&&DATOS.est[f][id],c=AX[id].estatus[Number(f.slice(8))];
  return `<div class="pph">${DS[(isoDow(f)+6)%7]} ${Number(f.slice(8))}<button class="ppx" data-ppx aria-label="Cerrar" title="Cerrar">✕</button></div>${conEstatus(AX[id],Number(f.slice(8)))?"":(()=>{const a=AX[id],x=a.hx&&a.hx[f],h=horasDe(a,f);
      return `<div class="pphx${x?" on":""}"><div class="ppt">Horario especial de este día${x?`<button class="ppq" data-act="quitaresp" title="Vuelve al horario de la semana">Quitar</button>`:""}</div>
      <div class="pphd"><div><div class="ppl">Entra</div>${selHora("xe",h.e,"e")}</div><div><div class="ppl">Sale</div>${selHora("xs",h.s,"s")}</div></div>${x?"":`<div class="ppn">Ahora: el de la semana</div>`}</div>`})()}
    <div class="ppt">Marca</div><div class="ppl">Entrada</div>${selHora("pe",m.e||"","e")}<div class="ppl">Salida</div>${selHora("ps",m.s||"","s")}
    <div class="ppo">${[2,3,4,5].map(k=>{const b=`<button class="s${k}" data-pst="${k}" aria-pressed="${c===k}">${k} ${ESTATUS[k]}</button>`;if(k!==3&&k!==5)return b;
      /* Incapacidad y Vacaciones: fechas Del y Hasta dentro de su color. */
      const r=POP.rg&&POP.rg.k===k?POP.rg:{d1:f,d2:f};
      return `<div class="ppb s${k}${c===k?" on":""}">${b}<div class="ppr"><label>Del<input type="date" data-rg="${k}:d1" value="${r.d1}"></label><label>Hasta<input type="date" data-rg="${k}:d2" value="${r.d2}"></label></div></div>`}).join("")}<button class="s0" data-pst="0" aria-pressed="${e===0}">Blanco</button></div>`};
const posPop=()=>{const p=$("pop"),c=POP&&document.querySelector(`[data-cel="${POP.id}:${Number(POP.f.slice(8))}"]`);if(!p||!c)return;
  const r=c.getBoundingClientRect(),W=innerWidth,H=innerHeight,w=p.offsetWidth,h=p.offsetHeight;
  let t=r.top-h-6;if(t<8)t=r.bottom+6;if(t+h>H-8)t=Math.max(8,H-h-8);
  p.style.left=Math.min(Math.max(8,r.left+r.width/2-w/2),W-w-8)+"px";p.style.top=t+"px"};
const pintarPop=()=>{let p=$("pop");if(!POP){if(p)p.remove();return}
  if(!p){p=document.createElement("div");p.id="pop";p.className="pop";p.setAttribute("role","dialog");document.body.appendChild(p)}
  p.innerHTML=popHTML();posPop()};
/* Tramo continuo de un mismo estatus (puesto a mano) alrededor de un día. */
const antDia=f=>{const d=new Date(f+"T00:00:00Z");d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)};
const tramo=(id,f,k)=>{const es=x=>DATOS.est[x]&&DATOS.est[x][id]===k;let d1=f,d2=f;while(es(antDia(d1)))d1=antDia(d1);while(es(sigDia(d2)))d2=sigDia(d2);return{k,d1,d2}};
const abrirPop=(id,d)=>{const f=iso(ANIO,MES,d),e=DATOS.est[f]&&DATOS.est[f][id];POP={id,f,rg:e===3||e===5?tramo(id,f,e):null};pintarPop()};
/* Cambiar Del o Hasta aplica el rango al momento; lo que queda fuera del rango anterior (con ese estatus) pasa a Blanco. */
const ponerRango=(k,d1,d2)=>{const{id}=POP;if(!d1||!d2)return;if(d2<d1)d2=d1;const nu=rangoIso(d1,d2),old=POP.rg&&POP.rg.k===k?rangoIso(POP.rg.d1,POP.rg.d2):[];
  old.filter(x=>!nu.includes(x)&&DATOS.est[x]&&DATOS.est[x][id]===k).forEach(x=>setEst(id,x,0));
  nu.forEach(x=>{quitarMarca(id,x);setEst(id,x,k)});POP.rg={k,d1,d2};reconstruir();pintar();pintarPop();guardarSiCambio()};
const cerrarPop=()=>{POP=null;pintarPop()};
/* Lo último que se pone gana: 2–5 borran las marcas; Blanco deja el día vacío (0 = sin libre automático). */
const ponerEstatus=k=>{const{id,f}=POP;if(k!==1)quitarMarca(id,f);setEst(id,f,k);reconstruir();
  if(k===3||k===5){POP.rg={k,d1:f,d2:f};pintar();pintarPop()}else{cerrarPop();pintar()}guardarSiCambio()};


/* ---------- Excel ---------- */
async function bajarSemana(){
  await guardarSiCambio();
  const {sem,dias,fr}=semVista(),L=["L","K","M","J","V","S","D"],fh=h=>h?hcorta(h):"";
  const nm=d=>new Date(Date.UTC(ANIO,MES,d)).getUTCDate();
  /* Igual que la tabla de Marcas: horas sin AM/PM, estatus por color, tardía y salida anticipada en la letra. */
  const fila=a=>{const h=horSem(a,sem[0]);return{nombre:tit(a.nombre),he:h.e?fh(h.e):"—",hs:h.s?fh(h.s):"—",celdas:dias.map(d=>{const en=d>=1&&d<=DIAS_MES,m=en?a.marcas[d]:null,f=iso(ANIO,MES,d);return{e:m&&m.e?fh(m.e):"",s:m&&m.s?fh(m.s):"",codigo:en?(a.estatus[d]??null):null,tardia:!!(m&&m.e&&tarde(a,m.e,f)),sant:!!(m&&salioAntes(a,m,f))}})}};
  const cuerpo={tipo:"semana",titulo:`Marcas ${nm(dias[0])}–${nm(dias[6])} ${MESES[new Date(Date.UTC(ANIO,MES,dias[6])).getUTCMonth()].slice(0,3).toLowerCase()} ${ANIO}`,
    dias:dias.map((d,i)=>`${DS[i]} ${nm(d)}`),
    filas:porZona(fr).map(({a,z})=>({...fila(a),zona:z,punto:ptoSem(a,sem,fr)})),
    fer:dias.map(d=>d>=1&&d<=DIAS_MES&&FERIADOS.includes(d)),
    bk:AS.filter(a=>a.bk).map(a=>({...fila(a),puntos:dias.map((d,i)=>d>=1&&d<=DIAS_MES?puntoDe(a,sem[i])||"":"")})),
    /* Debajo de las tablas: las tardías y salidas anticipadas de la semana con su comentario. */
    avisos:avisosDias([...porZona(fr).map(x=>x.a),...AS.filter(a=>a.bk)],dias),
    /* Y los cambios de horario, punto o libre que empiezan en esta semana (ya no van al Reporte del mes). */
    cambios:cambiosLista(sem[0],sem[6])};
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
  /* Principal por zona; Backups con el punto de cada día (sin horas); Visitas; y las secciones incluidas. */
  const cuerpo={bk:AS.filter(a=>a.bk).map(a=>({nombre:a.nombre,codigos:dias.map((_,i)=>a.estatus[i+1]??null),puntos:dias.map((_,i)=>puntoDe(a,iso(ANIO,MES,i+1))||"")})),titulo:`${MESES[MES]} ${ANIO}`,diasMes:DIAS_MES,letras:dias.map((_,i)=>L[dow(i+1)]),
    visitas:(()=>{const f=dias.map((_,i)=>iso(ANIO,MES,i+1)),fr=f.includes(HOY_ISO)?HOY_ISO:f[f.length-1],vs=a=>f.map(x=>visitada(a.id,x));
      return{dias:f.map(x=>DS[(isoDow(x)+6)%7]),filas:porZona(fr).map(({a,z})=>({zona:z,punto:ptoLista(puntosEn(a,f[0],f[f.length-1])," / "),nombre:tit(a.nombre),dias:vs(a)})),
        bk:AS.filter(a=>a.bk).map(a=>({nombre:tit(a.nombre),puntos:f.map(x=>puntoDe(a,x)||""),dias:vs(a)}))}})(),
    filas:porZona(frMes()).map(({a,z})=>({zona:z,punto:ptoMes(a),nombre:nomX(a),codigos:dias.map((_,i)=>a.estatus[i+1]??null)})),
    secciones:SECS().filter(([,,,,fs])=>fs.length).map(([,titulo,color,cab,filas])=>({titulo,color,cab,filas}))};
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
const leerServidor=async()=>Object.assign({asesoras:[],marcas:{},est:{},notas:{},visitas:{},puntos:{},ptoDia:{}},await (await fetch("/api/estado",{cache:"no-store"})).json()||{});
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
  if(guardando||HOJA||POP||vista==="leyendo"||vista==="revisar"||JSON.stringify(DATOS)!==ultimoGuardado)return;
  try{const {v}=await (await fetch("/api/estado?soloV=1",{cache:"no-store"})).json();if(v>vServer)await cargar();reconstruir();pintar()}catch(e){}
}
async function sondear(){
  const ae=document.activeElement;
  if(guardando||HOJA||POP||vista==="leyendo"||vista==="revisar"||(ae&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)))return;
  if(JSON.stringify(DATOS)!==ultimoGuardado)return;
  try{const r=await fetch("/api/estado?soloV=1",{cache:"no-store"}),{v}=await r.json();if(v>vServer){await cargar();pintar()}}catch(e){}
}

/* ---------- Motor ---------- */
function pintar(){
  let k=vista;if(!AS.length&&k==="rep")k="bit";
  const v={leyendo:vLeyendo,revisar:vRevisar,fin:vFin,rep:vRep,bit:vBit,vis:vVis}[k]();
  const s=document.querySelector(".scroll"), y=s?s.scrollTop:0, clave=k+"|"+claveMes()+"|"+(k==="bit"?lunesDe(SEL):""), sx=[...document.querySelectorAll(".wk,.prev")].map(w=>[w.scrollLeft,w.scrollTop]);
  $("app").innerHTML=v;
  const n=document.querySelector(".scroll"); if(n)n.scrollTop=clave===prevVista?y:0;
  /* Al repintar se conserva el desplazamiento de las tablas; al entrar (Marcas, Visitas, Reporte) el día de hoy queda justo después de las columnas fijas. */
  const ws=[...document.querySelectorAll(".wk,.prev")];
  if(clave===prevVista)ws.forEach((w,i)=>{if(sx[i]){w.scrollLeft=sx[i][0];w.scrollTop=sx[i][1]}});
  else ws.forEach(w=>{const c=w.querySelector("thead th.hoy");if(c)w.scrollLeft+=c.getBoundingClientRect().left-[...w.querySelectorAll("thead th.nm,thead th.pt,thead th.n")].filter(x=>getComputedStyle(x).left!=="auto").reduce((t,x)=>Math.max(t,x.getBoundingClientRect().right),w.getBoundingClientRect().left)});
  prevVista=clave;
  filtrar();
}
let prevVista="";
const ir=v=>{vista=v;pintar()};
/* Repinta la pantalla y, si está abierta, la hoja de la persona. */
const repintar=()=>{pintar();if(HOJA&&HOJA.tipo)pintarHoja()};
/* Con "deshacer" el aviso dura más y trae el botón. */
function toast(t,des){const e=$("toast");e.innerHTML=`<span>${esc(t)}</span>${des?'<button id="desh">Deshacer</button>':""}`;e.classList.toggle("acc2",!!des);if(des)$("desh").onclick=ev=>{ev.stopPropagation();des()};
  e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),des?9000:2800)}
function irAFecha(y,m,d){ANIO=y;MES=m;reconstruir();SEL=d}
function moverSel(dl){const x=new Date(Date.UTC(ANIO,MES,SEL+dl));irAFecha(x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate())}

document.addEventListener("click",e=>{
  if(POP){if(e.target.closest("[data-ppx]")){cerrarPop();return}const ps=e.target.closest("[data-pst]");if(ps){ponerEstatus(Number(ps.dataset.pst));return}
    if(!e.target.closest("#pop")&&!e.target.closest("[data-cel]")){cerrarPop();return}}
  const go=e.target.closest("[data-go]");
  if(go){ir(go.dataset.go);refrescar();return}
  if(e.target.id==="vel"){HOJA=null;pintarHoja();return}
  const db=e.target.closest("[data-datebtn]");if(db){const i=db.parentElement.querySelector("[data-jump]");try{i.showPicker()}catch(_){i.focus();i.click()}return}
  if(e.target.closest("[data-zoomf]")){COLA[pos].z=!COLA[pos].z;pintar();return}
  const pf=e.target.closest("[data-pickf]");if(pf){form.asesora=Number(pf.dataset.pickf);form.corr=false;QF="";pintar();return}
  const hp2=e.target.closest("[data-hp2]");if(hp2){form.hora=hp2.dataset.hp2;pintar();return}
  const oc=e.target.closest("[data-oc]");if(oc){const t=comAuto()[+oc.dataset.oc];if(t&&confirm("¿Quitar esta nota automática de la lista?"))OCULTOS.push(t);pintar();return}
  const ec=e.target.closest("[data-edcom]");if(ec){HOJA=null;abrirH({tipo:"com",i:+ec.dataset.edcom});return}
  if(e.target.closest("[data-restoc]")){OCULTOS.length=0;pintar();return}
  const hz=e.target.closest("[data-h]");if(hz){accionHoja(hz.dataset.h);return}
  /* Tocar el punto abre el mismo menú que tocar el nombre. */
  const pb=e.target.closest("[data-pto]");if(pb){const id=Number(pb.dataset.pto);HOJA={tipo:"nombre",pre:id};pintarHoja();$("hoja").scrollTop=0;return}
  const nm=e.target.closest("[data-nm]");if(nm){HOJA={tipo:"nombre",pre:Number(nm.dataset.nm)};$("hoja").scrollTop=0;pintarHoja();return}
  const hr=e.target.closest("[data-hor]");if(hr){HOJA={tipo:"hor",pre:Number(hr.dataset.hor),f:semVista().sem[0]};pintarHoja();return}
  const vi=e.target.closest("[data-vis]");if(vi&&!e.target.closest("select")){const[i,d]=vi.dataset.vis.split(":").map(Number),f=iso(ANIO,MES,d),v=(DATOS.visitas[f]??={});
    if(v[i])delete v[i];else v[i]=1;vi.classList.toggle("visto",!!v[i]);vi.setAttribute("aria-pressed",!!v[i]);guardarSiCambio();return}
  const cel=e.target.closest("[data-cel]");if(cel){const[i,d]=cel.dataset.cel.split(":").map(Number);abrirPop(i,d);return}
  const ms=e.target.closest("[data-mes]");if(ms){const x=new Date(Date.UTC(ANIO,MES+Number(ms.dataset.mes),1));irAFecha(x.getUTCFullYear(),x.getUTCMonth(),1);if(HOY>0&&HOY<99)SEL=HOY;pintar();return}
  const sd=e.target.closest("[data-sel]");if(sd&&sd.dataset.sel){SEL=Number(sd.dataset.sel);pintar();return}
  const wk=e.target.closest("[data-wk]");if(wk){moverSel(Number(wk.dataset.wk));pintar();return}
  const pk=e.target.closest("[data-pick]");if(pk){const[k,id]=pk.dataset.pick.split(":");ACSEL[k]=+id;pintar();return}
  const dl=e.target.closest("[data-del]");if(dl){const[t,i]=dl.dataset.del.split(":");cambiar("Quitado",()=>{({baja:BAJAS,ing:INGRESOS,com:COMS})[t].splice(+i,1)});return}
  /* Feriados: tocar un día lo marca o lo desmarca. */
  const fe=e.target.closest("[data-fer]");if(fe){const d=+fe.dataset.fer,k=FERIADOS.indexOf(d);if(k<0){FERIADOS.push(d);FERIADOS.sort((x,y)=>x-y)}else FERIADOS.splice(k,1);repintar();guardarSiCambio();return}
  const act=e.target.closest("[data-act]");if(!act)return;
  switch(act.dataset.act){
    case"leer":$("archivos").click();break;
    case"corr":form.corr=true;QF="";pintar();break;
    case"saltar":avanzar("saltada");break;
    case"confirmar":{const f=COLA[pos],id=form.asesora!==undefined?form.asesora:Number(f.l.asesoraId),h=form.hora!==undefined?form.hora:f.l.hora,fecha=form.fecha||FECHA_CAP;
      setMarca(id,fecha,mins(h)<720?"e":"s",h);reconstruir();toast("Marca guardada");avanzar("ok");break}
    case"cerrarhoja":HOJA=null;pintarHoja();break;
    case"quitaresp":if(POP){quitarEspecial(AX[POP.id],POP.f);reconstruir();toast("Vuelve al horario de la semana");pintar();pintarPop();guardarSiCambio()}break;
    case"nuevoing":{let o={tipo:"ing"};if(vista==="revisar")o={tipo:"ing",rev:true,fecha:form.fecha||FECHA_CAP};HOJA=o;pintarHoja();break}
    case"addcom":{const t=$("cm").value.trim();if(!t)break;COMS.push(t);toast("Comentario agregado");pintar();break}
    case"feri":HOJA={tipo:"fer"};pintarHoja();break;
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
    /* Marca desde el desplegable: guarda al momento, quita cualquier estatus 2–5 o Blanco y deja abierto para la salida. */
    else if((k==="xe"||k==="xs")&&POP){const pe=document.querySelector('[data-h3="xe"]'),ps=document.querySelector('[data-h3="xs"]'),e=k==="xe"?v:(pe&&valHora(pe)),s=k==="xs"?v:(k==="xe"?mas9(v):ps&&valHora(ps));
      ponerHorasEspecial(AX[POP.id],POP.f,e,s);reconstruir();pintar();pintarPop();toast("Horario especial guardado")}
    else if((k==="pe"||k==="ps")&&POP){setMarca(POP.id,POP.f,k==="pe"?"e":"s",v);reconstruir();pintar();pintarPop()}
    else if(k.startsWith("hd:")){const[,c,i,f]=k.split(":");cambiarHorarioDesde(AX[i],f,c,v);reconstruir();toast("Horario guardado para toda la semana");repintar()}
    guardarSiCambio();return}
  if("np" in ds){const n=$(t.id+"n");n.hidden=t.value!=="__nuevo";if(!n.hidden)n.focus();return}
  if(t.id==="mf"){t.closest(".op").querySelector("input[type=radio]").checked=true;return}
  if(t.id==="lq"||t.name==="cu")return;
  /* Backup: el punto cambia solo ese día. */
  if(ds.pdd){const[i,f]=ds.pdd.split(":");if(t.value==="__nuevo"){t.value=ds.v||"";HOJA=null;abrirH({tipo:"ptodia",pre:Number(i),f});return}setPtoDia(AX[i],f,t.value);reconstruir();toast("Punto guardado");pintar();guardarSiCambio();return}
  if(ds.rg&&POP){const k=Number(ds.rg.split(":")[0]),b=t.closest(".ppb");ponerRango(k,b.querySelector('[data-rg$=":d1"]').value,b.querySelector('[data-rg$=":d2"]').value);return}
  if(t.id==="archivos"){const fs=[...t.files];t.value="";procesarArchivos(fs);return}
  if(t.id==="fcap"&&t.value){FECHA_CAP=t.value;pintar();return}
  if("jump"in ds&&t.value){const[y,m,d]=t.value.split("-").map(Number);irAFecha(y,m-1,d);pintar();return}
  if(t.id==="fa"){form.asesora=t.value===""?null:Number(t.value);pintar()}
  if(t.id==="ffe"){form.fecha=t.value;pintar()}
  guardarSiCambio();
});
document.addEventListener("input",e=>{if(e.target.id==="lq"){HOJA.q=e.target.value;$("lres").innerHTML=resLista();return}if(e.target.classList.contains("busq")){QB=e.target.value;filtrar();return}if(e.target.id==="fq"){QF=e.target.value;const l=COLA[pos]&&COLA[pos].l,c=l&&l.candidatas&&l.candidatas.length?l.candidatas.map(x=>Number(x.id)):null;$("fres").innerHTML=resultadosBusqueda(c);return}const k=e.target.dataset&&e.target.dataset.ac;if(!k)return;ACSEL[k]=null;const q=norm(e.target.value).split(/\s+/).filter(Boolean);const box=$("sug-"+k);
  const hit=q.length?AS.filter(a=>{const w=norm(a.nombre).split(" ");return q.every(t=>w.some(x=>x.startsWith(t)))}).slice(0,4):[];
  box.innerHTML=hit.map(a=>`<button data-pick="${k}:${a.id}"><b>${esc(a.nombre)}</b><small>${esc(a.punto)}</small></button>`).join("")||(q.length?'<span class="mut" style="padding:8px 12px;display:block">Sin coincidencias</span>':"")});
const entrar=()=>{$("splash").classList.add("off")};
$("entrar").addEventListener("click",entrar);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&POP)cerrarPop()});
document.addEventListener("scroll",()=>{if(POP)posPop()},true);
addEventListener("resize",()=>{if(POP)posPop()});

(async()=>{
  try{await cargar()}catch(e){reconstruir()}
  SEL=HOY>0&&HOY<99?HOY:1;vista="bit";pintar();
  setInterval(guardarSiCambio,2500);setInterval(sondear,5000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refrescar()});
})();
}
