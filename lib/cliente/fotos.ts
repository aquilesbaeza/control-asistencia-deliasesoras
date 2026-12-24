/** Fotos de marcas: subir una o muchas, leerlas, corregir con la foto ampliada y guardar. Las fotos no salen del dispositivo ni se guardan. */
import { DIAS, GRACIA, S, claveFalta, corta, delMes, dow, falta as faltaDe, hcorta, horarioDia, leerHora, marca, mesDe, mins, persona, ponMarca, puntoDe, titulo } from "./datos";
import { leerFoto, soltar } from "../lectura/leer";
import { I, esc, guia } from "./vistas";

interface Foto { n: number; archivo: File; url: string; mini: string; leida: boolean; id: number | null; parecidas: number[]; f: string; h: string; k: "e" | "s"; vista: boolean; nota: string; giro: number }
let cola: Foto[] = [], serie = 0, leyendo = false, total = 0, on = false, act: Foto | null = null, detalle = false;
let resumen: Set<string> | null = null;
const dias = new Set<string>();
const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;

/** Lo conecta app.ts: aplica un cambio, repinta, guarda y ofrece Deshacer. */
let cambiar: (msg: string, fn: () => void) => void, avisar: (t: string) => void, irAMarca: (id: number, f: string, k: "e" | "s") => void;
export const conectar = (c: typeof cambiar, a: typeof avisar, m: typeof irAMarca) => { cambiar = c; avisar = a; irAMarca = m; };
export const abierta = () => on;
export const hay = () => cola.length > 0;

/* ---------- Qué le falta a cada una ---------- */
const guardada = (x: Foto) => (x.id != null && x.f ? marca(persona(x.id), x.f)?.[x.k] : undefined);
function falta(x: Foto): string {
  if (!x.leida) return "";
  if (x.nota) return x.nota;
  if (x.id == null) return "Falta el nombre";
  if (!x.h) return "Falta la hora";
  if (!x.f) return "Falta el día";
  if (x.vista) return "";
  const ya = guardada(x), otra = cola.find((y) => y !== x && y.id === x.id && y.f === x.f && y.k === x.k && y.h && y.h !== x.h);
  return ya && ya !== x.h ? `Ya tiene ${hcorta(ya)}` : otra ? `Otra foto dice ${hcorta(otra.h)}` : "";
}
const lista = (x: Foto) => x.leida && !falta(x);
/** Llega tarde o sale antes, según el horario de ese día. */
const fuera = (x: Foto) => { const h = x.id != null && x.f && x.h ? horarioDia(persona(x.id), x.f)[x.k] : ""; return h ? (x.k === "e" ? mins(x.h) > mins(h) + GRACIA : mins(x.h) < mins(h)) : false; };
const diaTxt = (f: string) => `${DIAS[(dow(f) + 6) % 7]} ${corta(f)}`;

/* ---------- Leer ---------- */
async function miniatura(b: Blob) {
  const m = await createImageBitmap(b, { resizeWidth: 144, resizeQuality: "medium" }), c = document.createElement("canvas");
  c.width = m.width; c.height = m.height;
  c.getContext("2d")!.drawImage(m, 0, 0); m.close();
  return c.toDataURL("image/jpeg", 0.75);
}
/** Endereza la foto (solo para verla; el archivo no cambia). */
async function girar(x: Foto, g: number) {
  try {
    const i = new Image(); i.src = x.url; await i.decode();
    const c = document.createElement("canvas"), t = c.getContext("2d")!, de = g % 180 !== 0;
    c.width = de ? i.naturalHeight : i.naturalWidth; c.height = de ? i.naturalWidth : i.naturalHeight;
    t.translate(c.width / 2, c.height / 2); t.rotate((g * Math.PI) / 180); t.drawImage(i, -i.naturalWidth / 2, -i.naturalHeight / 2);
    const b = await new Promise<Blob | null>((si) => c.toBlob(si, "image/jpeg", 0.92));
    if (!b) return;
    URL.revokeObjectURL(x.url); x.url = URL.createObjectURL(b); x.mini = await miniatura(b);
  } catch { /* se queda como venía */ }
}
export function subir(fs: FileList | File[]) {
  const l = [...fs].filter((f) => f.type.startsWith("image/") && !cola.some((x) => x.archivo.name === f.name && x.archivo.size === f.size));
  if (!l.length) return cola.length ? abrir() : undefined;
  if (!leyendo) total = 0;
  total += l.length;
  resumen = null;
  l.forEach((archivo) => cola.push({ n: ++serie, archivo, url: URL.createObjectURL(archivo), mini: "", leida: false, id: null, parecidas: [], f: "", h: "", k: "e", vista: false, nota: "", giro: 0 }));
  void leer();
  abrir();
}
async function leer() {
  if (leyendo) return;
  leyendo = true;
  for (let x; (x = cola.find((y) => !y.leida)); ) {
    x.mini = await miniatura(x.archivo).catch(() => "");
    pintarLista();
    try {
      const gente = delMes(mesDe(S.hoy)).concat(S.datos.asesoras.filter((a) => a.baja && !a.oculta && mesDe(a.baja) < mesDe(S.hoy)));
      const r = await leerFoto(x.archivo, gente, S.hoy, (id, f) => horarioDia(persona(id), f));
      Object.assign(x, { id: r.id, parecidas: r.parecidas, f: r.fecha ?? S.sel, h: r.hora ?? "", k: r.k ?? "e", giro: r.giro, nota: r.fecha || r.id == null || !r.hora ? "" : `¿Es del ${corta(S.sel)}?` });
    } catch { Object.assign(x, { f: S.sel, nota: "No se pudo leer" }); }
    x.leida = true;
    if (x.giro) await girar(x, x.giro);
    pintarLista();
    if (act === x) pintarFoto();
  }
  leyendo = false;
  if (!act && innerWidth >= 900) elegir(cola.find((x) => falta(x)) ?? cola[0]);
  pintarLista();
}

/* ---------- Pantalla ---------- */
export function abrir() { if (!on) history.pushState(null, ""); on = true; detalle = false; pintar(); }
/** El botón Atrás del celular regresa a la lista o cierra, sin salir de la app ni perder las fotos. */
function atras() { if (!on) return; if (detalle && innerWidth < 900) { history.pushState(null, ""); detalle = false; $("fotos").classList.remove("det"); } else salir(); }
export function cerrar() { if (on) history.back(); }
function salir() { on = false; if (!cola.length) { soltar(); resumen = null; dias.clear(); act = null; } pintar(); }
function pintar() {
  const el = $<HTMLElement>("fotos");
  el.classList.toggle("on", on);
  el.inert = !on;
  S.fotos = cola.length;
  const b = document.querySelector<HTMLElement>("[data-act=fotos]");
  if (b) b.dataset.n = cola.length ? String(cola.length) : "";
  if (!on) return;
  el.className = `on${resumen ? " res" : detalle ? " det" : ""}`;
  el.innerHTML = resumen ? verResumen() : `<section class="fls"><header><h2>Fotos</h2><button class="ic" data-f="mas" aria-label="Agregar fotos">${I.mas}</button><button class="ic" data-f="cerrar" aria-label="Cerrar">${I.x}</button></header><div class="barra"><i></i></div><div class="fl" id="fl"></div><footer id="ff"></footer></section><section class="fd" id="fd"></section>`;
  if (!resumen) { pintarLista(); pintarFoto(); }
}
function pintarLista() {
  const el = $<HTMLElement>("fl");
  S.fotos = cola.length;
  if (!on || !el) return;
  const y = el.scrollTop, listas = cola.filter(lista), rev = cola.filter((x) => falta(x)), van = total - cola.filter((x) => !x.leida).length, b = document.querySelector<HTMLElement>("#fotos .barra")!;
  b.classList.toggle("fin", !leyendo);
  (b.firstElementChild as HTMLElement).style.transform = `scaleX(${total ? Math.max(0.03, van / total) : 0})`;
  document.querySelector("#fotos h2")!.textContent = leyendo ? `Leyendo ${Math.min(van + 1, total)} de ${total}` : `${cola.length} ${cola.length === 1 ? "foto" : "fotos"}`;
  el.innerHTML = cola.map((x) => {
    const q = falta(x);
    return `<button class="ft${x === act ? " act" : ""}" data-f="ver:${x.n}"><i class="mi"${x.mini ? ` style="background-image:url(${x.mini})"` : ""}></i><span class="q"><b class="nom">${x.id != null ? esc(titulo(persona(x.id).nombre)) : x.leida ? "Sin nombre" : "Leyendo"}</b><small class="${q ? "fal" : ""}">${q ? esc(q) : x.leida ? `${diaTxt(x.f)}, ${x.k === "e" ? "entrada" : "salida"}` : ""}</small></span><b class="ho${fuera(x) ? " mal" : ""}">${hcorta(x.h)}</b><i class="chk ${!x.leida ? "lee" : q ? "rev" : "si"}">${x.leida ? (q ? "!" : I.ok) : ""}</i></button>`;
  }).join("");
  el.scrollTop = y;
  $<HTMLElement>("ff").innerHTML = `${rev.length ? `<button class="b" data-f="revisar">Revisar ${rev.length}</button>` : ""}<button class="b verde" data-f="guardar" ${listas.length ? "" : "disabled"}>Guardar ${listas.length || ""}</button>`;
}
function elegir(x?: Foto) { act = x ?? null; if (on && !resumen) { pintarLista(); pintarFoto(); document.querySelector(".ft.act")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }
function pintarFoto() {
  const el = $<HTMLElement>("fd"), x = act;
  if (!on || !el) return;
  if (!x) { el.innerHTML = ""; return; }
  const i = cola.indexOf(x), q = falta(x), gente = delMes(mesDe(x.f || S.hoy)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  el.innerHTML = `<header><button class="ic vol" data-f="volver" aria-label="Volver a la lista">${I.izq}</button><div class="paso"><button class="ic" data-f="paso:-1" aria-label="Foto anterior" ${i ? "" : "disabled"}>${I.izq}</button><span>${i + 1} de ${cola.length}</span><button class="ic" data-f="paso:1" aria-label="Foto siguiente" ${i < cola.length - 1 ? "" : "disabled"}>${I.der}</button></div><button class="ic basura" data-f="quitar" aria-label="Quitar foto">${I.basura}</button></header>
  <div class="visor" id="visor"><img src="${x.url}" alt="Foto de la marca" draggable="false"><div class="zz"><button data-f="girar" aria-label="Girar">${I.girar}</button><button data-f="zoom:-1" aria-label="Alejar">${I.menos}</button><button data-f="zoom:1" aria-label="Acercar">${I.mas}</button></div></div>
  <form id="ffoto" novalidate>${q ? `<p class="fal">${esc(q)}</p>` : ""}
    <label class="f"><span>Nombre</span><select id="xn"><option value="">Elegir</option>${gente.map((a) => `<option value="${a.id}" ${a.id === x.id ? "selected" : ""}>${esc(titulo(a.nombre))}</option>`).join("")}</select></label>
    ${x.id == null && x.parecidas.length ? `<div class="par">${x.parecidas.map((id) => `<button type="button" data-f="es:${id}">${esc(titulo(persona(id).nombre))}</button>`).join("")}</div>` : ""}
    <div class="seg">${(["e", "s"] as const).map((k) => `<label><input type="radio" name="xk" value="${k}" ${x.k === k ? "checked" : ""}><span>${k === "e" ? "Entrada" : "Salida"}</span></label>`).join("")}</div>
    <div class="dos"><label class="f"><span>Hora</span><input id="xh" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="5" placeholder="${x.id != null && x.f ? guia(persona(x.id), x.f, x.k) : "900"}" value="${hcorta(x.h)}"></label><label class="f"><span>Día</span><input id="xf" type="date" max="${S.hoy}" value="${x.f}"></label></div>
    <button class="b verde ancho" type="submit">Listo</button></form>`;
  ajustar(1, 0, 0);
  // En la compu el cursor queda en lo que falta.
  if (x.leida && matchMedia("(hover: hover)").matches) (x.id == null ? $("xn") : $("xh")).focus({ preventScroll: true });
}

/* ---------- Zoom: rueda, dos dedos, doble toque o botones ---------- */
let Z = { z: 1, x: 0, y: 0 };
const dedos = new Map<number, { x: number; y: number }>();
function ajustar(z: number, x: number, y: number) {
  const v = $<HTMLElement>("visor"), i = v?.querySelector("img");
  if (!v || !i) return;
  z = Math.min(8, Math.max(1, z));
  const lim = (p: number, t: number) => Math.min(0, Math.max(t - t * z, p));
  Z = { z, x: lim(x, v.clientWidth), y: lim(y, v.clientHeight) };
  i.style.transform = `translate(${Z.x}px, ${Z.y}px) scale(${z})`;
  v.classList.toggle("cerca", z > 1);
}
/** Acerca dejando quieto el punto (px, py) de la foto. */
function acercar(n: number, px: number, py: number) { const z = Math.min(8, Math.max(1, Z.z * n)), r = z / Z.z; ajustar(z, px - (px - Z.x) * r, py - (py - Z.y) * r); }
const local = (e: MouseEvent) => { const r = $("visor").getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const enVisor = (e: Event) => !!(e.target as HTMLElement).closest?.("#visor") && !(e.target as HTMLElement).closest("button");
export function iniciar() {
  const el = $<HTMLElement>("fotos"), suave = (s: boolean) => el.classList.toggle("suave", s);
  el.addEventListener("wheel", (e) => { if (!enVisor(e)) return; e.preventDefault(); suave(false); const p = local(e); acercar(Math.exp(-e.deltaY / 300), p.x, p.y); }, { passive: false });
  el.addEventListener("dblclick", (e) => { if (!enVisor(e)) return; suave(true); const p = local(e); if (Z.z > 1) ajustar(1, 0, 0); else acercar(3, p.x, p.y); });
  el.addEventListener("pointerdown", (e) => { if (!enVisor(e)) return; suave(false); dedos.set(e.pointerId, local(e)); $("visor").setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    const a = dedos.get(e.pointerId);
    if (!a) return;
    const b = local(e), otro = [...dedos].find(([i]) => i !== e.pointerId)?.[1];
    if (otro) { const d = (p: { x: number; y: number }) => Math.hypot(p.x - otro.x, p.y - otro.y) || 1; acercar(d(b) / d(a), (b.x + otro.x) / 2, (b.y + otro.y) / 2); }
    else ajustar(Z.z, Z.x + b.x - a.x, Z.y + b.y - a.y);
    dedos.set(e.pointerId, b);
  });
  for (const t of ["pointerup", "pointercancel"] as const) el.addEventListener(t, (e) => dedos.delete(e.pointerId));
  // En la compu también se pueden arrastrar las fotos a la ventana.
  addEventListener("popstate", atras);
  addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
  addEventListener("drop", (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); subir(e.dataTransfer.files); } });
}

/* ---------- Acciones ---------- */
function quitar(x: Foto) { URL.revokeObjectURL(x.url); if (!x.leida) total--; cola = cola.filter((y) => y !== x); }
/** Pasa a la siguiente que falta; si no hay, vuelve a la lista. */
function seguir(i: number) {
  const s = [...cola.slice(i), ...cola.slice(0, i)].find((x) => falta(x));
  if (s) return elegir(s);
  detalle = false;
  $("fotos").classList.remove("det");
  elegir(innerWidth >= 900 ? cola[Math.min(i, cola.length - 1)] : undefined);
}
export function listo() {
  const x = act!, mal = (id: string, t: string) => { const c = $(id); c.classList.add("mal"); c.focus(); avisar(t); };
  const k = document.querySelector<HTMLInputElement>("#ffoto [name=xk]:checked")!.value as "e" | "s", h = leerHora($("xh").value, k), f = $("xf").value;
  if (!$("xn").value) return mal("xn", "Elige el nombre");
  if (!h) return mal("xh", "Escribe la hora");
  if (!f || f > S.hoy) return mal("xf", "Elige el día");
  Object.assign(x, { id: +$("xn").value, k, h, f, nota: "", vista: true, leida: true });
  seguir(cola.indexOf(x) + 1);
}
function guardar() {
  const l = cola.filter(lista);
  if (!l.length) return;
  l.forEach((x) => { dias.add(x.f); quitar(x); });
  if (act && !cola.includes(act)) act = null;
  if (!cola.length) { resumen = new Set(dias); detalle = false; }
  cambiar(`${l.length} ${l.length === 1 ? "marca guardada" : "marcas guardadas"}`, () => l.forEach((x) => ponMarca(persona(x.id!), x.f, x.k, x.h)));
  pintar();
  if (!resumen && innerWidth >= 900) elegir(cola.find((x) => falta(x)) ?? cola[0]);
}
export function clic(x: string) {
  const [k, v] = x.split(":");
  switch (k) {
    case "cerrar": return cerrar();
    case "mas": return $("subefotos").click();
    case "ver": detalle = true; $("fotos").classList.add("det"); return elegir(cola.find((y) => y.n === +v));
    case "volver": detalle = false; $("fotos").classList.remove("det"); return;
    case "paso": return elegir(cola[cola.indexOf(act!) + +v] ?? act!);
    case "revisar": detalle = true; $("fotos").classList.add("det"); return elegir(cola.find((y) => falta(y)));
    case "quitar": { const i = cola.indexOf(act!); quitar(act!); if (!cola.length) return cerrar(); return elegir(cola[Math.min(i, cola.length - 1)]); }
    case "zoom": { const e = $("visor"); $("fotos").classList.add("suave"); return acercar(+v > 0 ? 1.7 : 1 / 1.7, e.clientWidth / 2, e.clientHeight / 2); }
    case "girar": { const x = act!; return void girar(x, 90).then(() => { if (act !== x) return; $<HTMLImageElement>("visor").querySelector("img")!.src = x.url; ajustar(1, 0, 0); pintarLista(); }); }
    case "es": $("xn").value = v; return $("xh").focus();
    case "guardar": return guardar();
    case "quitaf": { const [id, f, m] = x.slice(7).split(":"), y = document.querySelector("#fotos .fl")!.scrollTop; cambiar("Falta quitada", () => { (S.datos.autos ??= {})[claveFalta(persona(id), f, m as "e" | "s")] = ""; }); pintar(); document.querySelector("#fotos .fl")!.scrollTop = y; return; }
    case "ir": { const [id, f, m] = x.slice(3).split(":"); salir(); history.back(); return irAMarca(+id, f, m as "e" | "s"); }
  }
}
export const escribe = (t: HTMLElement) => t.classList.remove("mal");

/* ---------- Al terminar: tardías, salidas antes y quién no marcó ---------- */
function verResumen() {
  const uno = (f: string) => {
    const g = delMes(mesDe(f));
    const de = (t: string, k: "e" | "s", q: string, l = g.filter((a) => faltaDe(a, f, k) === q)) => (l.length ? `<h3>${t} <span>${l.length}</span></h3>${l.map((a) => `<div class="ft"><button class="q" data-f="ir:${a.id}:${f}:${k}"><b class="nom">${esc(titulo(a.nombre))}</b><small>${esc(puntoDe(a, f) || "Sin punto")}</small></button><b class="ho mal">${hcorta(marca(a, f)?.[k])}</b><small class="de">${hcorta(horarioDia(a, f)[k])}</small><button class="eq" data-f="quitaf:${a.id}:${f}:${k}" aria-label="Quitar falta de ${esc(titulo(a.nombre))}">${I.x}</button></div>`).join("")}` : "");
    const s = de("Tardías", "e", "mal") + de("Salidas antes de hora", "s", "mal") + de("No marcó entrada", "e", "sin") + de("No marcó salida", "s", "sin");
    return `<h2 class="dd">${diaTxt(f)}</h2>${s || `<p class="bien">${I.ok}Todas marcaron a tiempo</p>`}`;
  };
  return `<section class="fls"><header><h2>Resumen</h2><button class="ic" data-f="mas" aria-label="Agregar fotos">${I.mas}</button><button class="ic" data-f="cerrar" aria-label="Cerrar">${I.x}</button></header><div class="fl">${[...resumen!].sort().reverse().map(uno).join("")}</div></section>`;
}
