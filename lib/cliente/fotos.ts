/** Fotos de marcas: se copian a la memoria de la app, se quitan las repetidas, se leen, se corrigen con la foto ampliada y se guardan. */
import { DIAS, GRACIA, S, claveFalta, corta, delMes, dow, falta as faltaDe, hcorta, horarioDia, leerHora, marca, mesDe, mins, nomPunto, persona, ponMarca, puntoDe, titulo } from "./datos";
import * as almacen from "./almacen";
import { leerFoto, soltar } from "../lectura/leer";
import { I, elige, esc, guia } from "./vistas";
import { poner } from "./lista";

interface Foto extends almacen.Guardada { url: string; giro: number }
let cola: Foto[] = [], serie = 0, leyendo = false, on = false, act: Foto | null = null, detalle = false, tocada = false;
/** Lo que se está copiando, lo ya leído de esta tanda, copias exactas quitadas y fotos que el teléfono no entregó. */
let copiando = 0, copiadas = 0, porCopiar = 0, leidas = 0, copias = 0, malas = 0, verRepes = false;
let hechas = new Map<string, almacen.Hecha>(), memoria: Promise<void> | null = null;
let resumen: Set<string> | null = null;
const dias = new Set<string>();
const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;

/** Lo conecta app.ts: aplica un cambio, repinta, guarda y ofrece Deshacer. */
let cambiar: (msg: string, fn: () => void) => void, avisar: (t: string) => void, irAMarca: (id: number, f: string, k: "e" | "s") => void;
export const conectar = (c: typeof cambiar, a: typeof avisar, m: typeof irAMarca) => { cambiar = c; avisar = a; irAMarca = m; };
export const abierta = () => on;
/** Mientras copia o lee no conviene recargar la app; lo pendiente ya está guardado en el dispositivo. */
export const ocupada = () => copiando > 0 || leyendo;

/* ---------- Qué le falta a cada una ---------- */
const guardada = (x: Foto) => (x.id != null && x.f ? marca(persona(x.id), x.f)?.[x.k] : undefined);
function falta(x: Foto): string {
  if (!x.leida) return "";
  const no = [x.id == null && "el nombre", !x.h && "la hora", !x.f && "el día"].filter(Boolean) as string[];
  if (no.length) return `Falta ${no.join(no.length > 2 ? ", " : " y ").replace(/, (?=[^,]*$)/, " y ")}`;
  if (x.vista) return "";
  if (x.nota) return x.nota;
  const ya = guardada(x), otra = cola.find((y) => y !== x && y.id === x.id && y.f === x.f && y.k === x.k && y.h && y.h !== x.h && (!y.nota || y.vista));
  return ya && ya !== x.h ? `Ya tiene ${hcorta(ya)}` : otra ? `Otra foto dice ${hcorta(otra.h)}` : "";
}
/** La misma marca otra vez (persona, día, hora y tipo): ya guardada, o en otra foto. Queda la más clara. */
function repetida(x: Foto): string {
  if (!x.leida || x.id == null || !x.h || !x.f) return "";
  if (guardada(x) === x.h) return "Ya guardada";
  const clara = (y: Foto) => +(!y.nota || y.vista);
  return cola.some((y) => y !== x && y.leida && y.id === x.id && y.f === x.f && y.k === x.k && y.h === x.h && (clara(y) - clara(x) || x.n - y.n) > 0) ? "Igual a otra foto" : "";
}
const grupos = () => {
  const g = { rev: [] as Foto[], listas: [] as Foto[], espera: [] as Foto[], repes: [] as Foto[] };
  cola.forEach((x) => (!x.leida ? g.espera : repetida(x) ? g.repes : falta(x) ? g.rev : g.listas).push(x));
  return g;
};
const pendiente = () => grupos().rev[0];
/** Llega tarde o sale antes, según el horario de ese día. */
const fuera = (x: Foto) => { const h = x.id != null && x.f && x.h ? horarioDia(persona(x.id), x.f)[x.k] : ""; return h ? (x.k === "e" ? mins(x.h) > mins(h) + GRACIA : mins(x.h) < mins(h)) : false; };
const diaTxt = (f: string) => `${DIAS[(dow(f) + 6) % 7]} ${corta(f)}`;

/* ---------- Copiar ---------- */
const guardarFoto = (x: Foto) => void almacen.poner(x);
/** Recupera lo que quedó pendiente la última vez. */
const recordar = () => (memoria ??= (async () => {
  hechas = await almacen.hechas();
  for (const x of await almacen.todas()) if (!cola.some((y) => y.huella === x.huella)) cola.push({ ...x, url: URL.createObjectURL(x.blob), giro: 0 });
  cola.sort((a, b) => a.n - b.n);
  serie = Math.max(serie, ...cola.map((x) => x.n));
})());
const enTanda = new Set<string>();
export async function subir(fs: File[]) {
  const l = fs.filter((f) => !f.type || f.type.startsWith("image/"));
  if (!l.length) return;
  // Lo primero es copiar: en Android el permiso para leer lo elegido vence solo.
  const base = Math.max(serie, Date.now()); serie = base + l.length;
  if (!copiando) { copiadas = porCopiar = 0; if (!leyendo) leidas = 0; }
  if (!on) copias = 0;
  const otraVez = malas > 0; // vuelve a elegir las que faltaron: las que ya están no se cuentan como repetidas
  copiando++; porCopiar += l.length; malas = 0; resumen = null;
  const listas = l.map((f, i) => ({ f, i })), viejas = recordar();
  abrir();
  void almacen.justo(l.reduce((t, f) => t + f.size, 0)).then((si) => si && avisar("Queda poco espacio en el dispositivo"));
  const uno = async () => {
    for (let q; (q = listas.shift()); ) {
      try {
        const c = await almacen.copiar(q.f);
        await viejas;
        const h = hechas.get(c.huella), x: Foto = { ...c, n: base + q.i + 1, url: "", leida: false, id: null, parecidas: [], f: "", h: "", k: "e", vista: false, nota: "", giro: 0 };
        // La misma foto, aunque tenga otro nombre; o una cuya marca ya está guardada.
        if (enTanda.has(c.huella) || cola.some((y) => y.huella === c.huella) || (h && persona(h.id) && marca(persona(h.id), h.f)?.[h.k] === h.h)) copias += otraVez ? 0 : 1;
        else if (cola.length >= almacen.TOPE) malas++;
        else { enTanda.add(c.huella); x.url = URL.createObjectURL(x.blob); cola.push(x); cola.sort((a, b) => a.n - b.n); await almacen.poner(x); enTanda.delete(c.huella); }
      } catch { malas++; }
      copiadas++;
      pintarLista();
    }
  };
  await Promise.all(Array.from({ length: 6 }, uno));
  copiando--;
  void leer();
  pintarLista();
}

/* ---------- Leer ---------- */
/** Endereza la foto (solo para verla). */
async function girar(x: Foto, g: number) {
  try {
    const i = new Image(); i.src = x.url; await i.decode();
    const c = document.createElement("canvas"), t = c.getContext("2d")!, de = g % 180 !== 0;
    c.width = de ? i.naturalHeight : i.naturalWidth; c.height = de ? i.naturalWidth : i.naturalHeight;
    t.translate(c.width / 2, c.height / 2); t.rotate((g * Math.PI) / 180); t.drawImage(i, -i.naturalWidth / 2, -i.naturalHeight / 2);
    const b = await new Promise<Blob | null>((si) => c.toBlob(si, "image/jpeg", 0.92));
    if (!b) return;
    const m = document.createElement("canvas"); m.width = 144; m.height = Math.round((c.height * 144) / c.width); m.getContext("2d")!.drawImage(c, 0, 0, m.width, m.height);
    URL.revokeObjectURL(x.url); x.blob = b; x.url = URL.createObjectURL(b); x.mini = m.toDataURL("image/jpeg", 0.75);
  } catch { /* se queda como venía */ }
}
async function leer() {
  if (leyendo || copiando) return;
  leyendo = true;
  // Que la pantalla no se apague a media lectura.
  const luz = navigator.wakeLock?.request("screen").catch(() => null);
  for (let x: Foto | undefined; !copiando && (x = cola.find((y) => !y.leida)); ) {
    pintarLista();
    const gente = delMes(mesDe(S.hoy)).concat(S.datos.asesoras.filter((a) => a.baja && !a.oculta && mesDe(a.baja) < mesDe(S.hoy)));
    const una = () => leerFoto(x!.blob, gente, S.hoy, (id, f) => horarioDia(persona(id), f));
    // Si el lector se cae, arranca de nuevo y prueba otra vez con esa foto.
    const r = await una().catch(() => { soltar(); return una(); }).catch(() => null);
    leidas++;
    // Mientras se leía, Nuria pudo completarla a mano o quitarla.
    if (x.leida || !cola.includes(x)) continue;
    const dudas = r?.dudas ?? [], f = r?.fecha ?? S.sel, dia = !r?.fecha || dudas.includes("día");
    const q = [dudas.includes("nombre") && "el nombre", dudas.includes("hora") && "la hora"].filter(Boolean).join(" y ");
    Object.assign(x, { id: r?.id ?? null, parecidas: r?.parecidas ?? [], f, h: r?.hora ?? "", k: r?.k ?? "e", nota: q ? `Confirma ${q}${dia ? " y el día" : ""}` : dia ? `¿Es del ${corta(f)}?` : "", leida: true });
    if (r?.giro) await girar(x, r.giro);
    guardarFoto(x);
    pintarLista();
    if (act === x && !tocada) pintarFoto();
  }
  void luz?.then((l) => l?.release()).catch(() => {});
  leyendo = false;
  if (copiando) return;
  if (!act && innerWidth >= 900) elegir(pendiente() ?? grupos().listas[0]);
  pintarLista();
}

/* ---------- Pantalla ---------- */
export function abrir() { if (!on) history.pushState(null, ""); on = true; detalle = false; pintar(); }
/** El botón Atrás del celular regresa a la lista o cierra, sin salir de la app ni perder las fotos. */
function atras() { if (!on) return; if (detalle && innerWidth < 900) { history.pushState(null, ""); detalle = false; $("fotos").classList.remove("det"); } else salir(); }
export function cerrar() { if (on) history.back(); }
function salir() { on = false; if (!cola.length && !copiando) { soltar(); resumen = null; dias.clear(); act = null; copias = malas = 0; } pintar(); }
const contar = () => { S.fotos = cola.length; };
function pintar() {
  const el = $<HTMLElement>("fotos");
  el.classList.toggle("on", on);
  el.inert = !on;
  contar();
  const b = document.querySelector<HTMLElement>("[data-act=fotos]");
  if (b) b.dataset.n = S.fotos ? String(S.fotos) : "";
  if (!on) return;
  el.className = `on${resumen ? " res" : detalle ? " det" : ""}`;
  el.innerHTML = resumen ? verResumen() : `<section class="fls"><header><h2>Fotos</h2><button class="ic" data-f="mas" aria-label="Agregar fotos">${I.mas}</button><button class="ic" data-f="cerrar" aria-label="Cerrar">${I.x}</button></header><div class="barra"><i></i></div><div class="fl" id="fl"></div><footer id="ff"></footer></section><section class="fd" id="fd"></section>`;
  if (!resumen) { pintarLista(); pintarFoto(); }
}
const fila = (x: Foto) => {
  const re = repetida(x), q = re ? "" : falta(x);
  return `<button class="ft${x === act ? " act" : ""}" data-f="ver:${x.n}"><i class="mi" style="background-image:url(${x.mini})"></i><span class="q"><b class="nom">${x.id != null ? esc(titulo(persona(x.id).nombre)) : x.leida ? "Sin nombre" : "Por leer"}</b><small class="${q ? "fal" : ""}">${q ? esc(q) : re || (x.leida ? `${diaTxt(x.f)}, ${x.k === "e" ? "entrada" : "salida"}` : "")}</small></span><b class="ho${fuera(x) ? " mal" : ""}">${hcorta(x.h)}</b><i class="chk ${!x.leida ? (leyendo && x === cola.find((y) => !y.leida) ? "lee" : "esp") : re ? "rep" : q ? "rev" : "si"}">${x.leida ? (q ? "!" : I.ok) : ""}</i></button>`;
};
function pintarLista() {
  const el = $<HTMLElement>("fl");
  contar();
  if (!on || !el) return;
  const y = el.scrollTop, g = grupos(), b = document.querySelector<HTMLElement>("#fotos .barra")!, total = leidas + g.espera.length;
  b.classList.toggle("fin", !copiando && !leyendo);
  (b.firstElementChild as HTMLElement).style.transform = `scaleX(${copiando ? Math.max(0.03, copiadas / porCopiar) : total ? Math.max(0.03, leidas / total) : 0})`;
  document.querySelector("#fotos h2")!.textContent = copiando ? `Cargando ${copiadas} de ${porCopiar}` : leyendo && g.espera.length ? `Leyendo ${Math.min(leidas + 1, total)} de ${total}` : cola.length ? `${cola.length} ${cola.length === 1 ? "foto" : "fotos"}` : "Sin fotos nuevas";
  const grupo = (t: string, l: Foto[]) => (l.length ? `<h3>${t} <span>${l.length}</span></h3>${l.map(fila).join("")}` : "");
  el.innerHTML = (malas && !copiando ? `<p class="av mal"><span>${malas} ${malas === 1 ? "foto no cargó" : "fotos no cargaron"}</span><button data-f="mas">Elegir</button></p>` : "") + (copias ? `<p class="av">${copias} ${copias === 1 ? "repetida descartada" : "repetidas descartadas"}</p>` : "")
    + grupo("Por revisar", g.rev) + grupo("Listas", g.listas) + grupo("En espera", g.espera)
    + (g.repes.length ? `<button class="mr" data-f="repes" aria-expanded="${verRepes}">Repetidas <span>${g.repes.length}</span>${I.der}</button>${verRepes ? g.repes.map(fila).join("") : ""}` : "");
  el.scrollTop = y;
  const solo = !g.rev.length && !g.listas.length && !g.espera.length && !copiando;
  $<HTMLElement>("ff").innerHTML = `${g.rev.length ? `<button class="b" data-f="revisar">Revisar ${g.rev.length}</button>` : ""}<button class="b verde" data-f="guardar" ${g.listas.length || solo ? "" : "disabled"}>${solo ? "Terminar" : `Guardar ${g.listas.length || ""}`}</button>`;
}
function elegir(x?: Foto) { act = x ?? null; tocada = false; if (on && !resumen) { pintarLista(); pintarFoto(); document.querySelector(".ft.act")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }
/** Las flechas recorren el grupo de la foto abierta: por revisar, listas, en espera o repetidas. */
const del = (x: Foto) => Object.values(grupos()).find((l) => l.includes(x)) ?? [x];
function pintarFoto() {
  const el = $<HTMLElement>("fd"), x = act;
  if (!on || !el) return;
  if (!x) { el.innerHTML = ""; return; }
  const g = del(x), i = g.indexOf(x), q = falta(x);
  el.innerHTML = `<header><button class="ic vol" data-f="volver" aria-label="Volver a la lista">${I.izq}</button><div class="paso"><button class="ic" data-f="paso:-1" aria-label="Foto anterior" ${i ? "" : "disabled"}>${I.izq}</button><span>${i + 1} de ${g.length}</span><button class="ic" data-f="paso:1" aria-label="Foto siguiente" ${i < g.length - 1 ? "" : "disabled"}>${I.der}</button></div><button class="ic basura" data-f="quitar" aria-label="Quitar foto">${I.basura}</button></header>
  <div class="visor" id="visor"><img src="${x.url}" alt="Foto de la marca" draggable="false"></div>
  <form id="ffoto" novalidate>${q ? `<p class="fal">${esc(q)}</p>` : ""}
    <label class="f"><span>Nombre</span>${elige("xn", "personas", x.id != null ? String(x.id) : "", `data-f="${x.f || S.hoy}" data-par="${x.parecidas.join(",")}"`)}</label>
    ${x.id == null && x.parecidas.length ? `<div class="par">${x.parecidas.map((id) => `<button type="button" data-f="es:${id}">${esc(titulo(persona(id).nombre))}</button>`).join("")}</div>` : ""}
    <div class="seg">${(["e", "s"] as const).map((k) => `<label><input type="radio" name="xk" value="${k}" ${x.k === k ? "checked" : ""}><span>${k === "e" ? "Entrada" : "Salida"}</span></label>`).join("")}</div>
    <div class="dos"><label class="f"><span>Hora</span><input id="xh" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="5" placeholder="${x.id != null && x.f ? guia(persona(x.id), x.f, x.k) : "900"}" value="${hcorta(x.h)}"></label><label class="f"><span>Día</span><input id="xf" type="date" max="${S.hoy}" value="${x.f}"></label></div>
    <button class="b verde ancho" type="submit">Listo</button></form>`;
  ajustar(1, 0, 0);
  // En la compu el cursor queda en lo que falta.
  if (x.leida && matchMedia("(hover: hover)").matches) (x.id == null ? $("xn") : $("xh")).focus({ preventScroll: true });
}

/* ---------- Zoom: un toque acerca ahí mismo y otro aleja; también dos dedos o la rueda ---------- */
let Z = { z: 1, x: 0, y: 0 };
const dedos = new Map<number, { x: number; y: number }>();
let toque: { x: number; y: number } | null = null;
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
  el.addEventListener("pointerdown", (e) => { if (!enVisor(e)) return; dedos.set(e.pointerId, local(e)); toque = dedos.size === 1 && !e.button ? local(e) : null; $("visor").setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    const a = dedos.get(e.pointerId);
    if (!a) return;
    const b = local(e);
    if (toque && Math.hypot(b.x - toque.x, b.y - toque.y) < 8) return;
    toque = null; suave(false);
    const otro = [...dedos].find(([i]) => i !== e.pointerId)?.[1];
    if (otro) { const d = (p: { x: number; y: number }) => Math.hypot(p.x - otro.x, p.y - otro.y) || 1; acercar(d(b) / d(a), (b.x + otro.x) / 2, (b.y + otro.y) / 2); }
    else ajustar(Z.z, Z.x + b.x - a.x, Z.y + b.y - a.y);
    dedos.set(e.pointerId, b);
  });
  el.addEventListener("pointerup", (e) => { dedos.delete(e.pointerId); if (!toque) return; suave(true); if (Z.z > 1) ajustar(1, 0, 0); else acercar(3, toque.x, toque.y); toque = null; });
  el.addEventListener("pointercancel", (e) => { dedos.delete(e.pointerId); toque = null; });
  // En la compu también se pueden arrastrar las fotos a la ventana.
  addEventListener("popstate", atras);
  addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
  addEventListener("drop", (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); void subir([...e.dataTransfer.files]); } });
}
/** Al abrir la app: si quedaron fotos pendientes, vuelven y se siguen leyendo. */
export async function continuar() { await recordar(); if (!cola.length) return; pintar(); void leer(); }

/* ---------- Acciones ---------- */
function quitar(...l: Foto[]) { l.forEach((x) => URL.revokeObjectURL(x.url)); cola = cola.filter((y) => !l.includes(y)); void almacen.sacar(l.map((x) => x.huella)); }
/** Pasa a la siguiente que falta; si no hay, vuelve a la lista. */
function seguir(n: number) {
  const l = grupos().rev, s = l.find((x) => x.n > n) ?? l[0];
  if (s) return elegir(s);
  detalle = false;
  $("fotos").classList.remove("det");
  elegir(innerWidth >= 900 ? cola.find((x) => x.n >= n) ?? cola[0] : undefined);
}
export function listo() {
  const x = act!, mal = (id: string, t: string) => { const c = $(id); c.classList.add("mal"); c.focus(); avisar(t); };
  const k = document.querySelector<HTMLInputElement>("#ffoto [name=xk]:checked")!.value as "e" | "s", h = leerHora($("xh").value, k), f = $("xf").value;
  if (!$("xn").value) return mal("xn", "Elige el nombre");
  if (!h) return mal("xh", "Escribe la hora");
  if (!f || f > S.hoy) return mal("xf", "Elige el día");
  Object.assign(x, { id: +$("xn").value, k, h, f, nota: "", vista: true, leida: true });
  guardarFoto(x);
  seguir(x.n);
}
function guardar() {
  const { listas: l, repes } = grupos();
  if (!l.length && !repes.length) return cola.length ? undefined : cerrar();
  const van = [...l, ...repes];
  van.forEach((x) => dias.add(x.f));
  quitar(...van);
  const nuevas = van.map((x) => ({ huella: x.huella, id: x.id!, f: x.f, h: x.h, k: x.k, t: Date.now() }));
  nuevas.forEach((x) => hechas.set(x.huella, x));
  void almacen.anotar(nuevas);
  copias = 0; verRepes = false;
  if (act && !cola.includes(act)) act = null;
  if (!cola.length) { resumen = new Set(dias); detalle = false; }
  if (l.length) cambiar(`${l.length} ${l.length === 1 ? "marca guardada" : "marcas guardadas"}`, () => l.forEach((x) => ponMarca(persona(x.id!), x.f, x.k, x.h)));
  pintar();
  if (!resumen && innerWidth >= 900) elegir(pendiente() ?? cola[0]);
}
export function clic(x: string) {
  const [k, v] = x.split(":");
  switch (k) {
    case "cerrar": return cerrar();
    case "mas": return $("subefotos").click();
    case "ver": detalle = true; $("fotos").classList.add("det"); return elegir(cola.find((y) => y.n === +v));
    case "volver": detalle = false; $("fotos").classList.remove("det"); return;
    case "paso": { const g = del(act!); return elegir(g[g.indexOf(act!) + +v] ?? act!); }
    case "repes": verRepes = !verRepes; return pintarLista();
    case "revisar": detalle = true; $("fotos").classList.add("det"); return elegir(pendiente());
    case "quitar": { const g = del(act!), i = g.indexOf(act!), s = g[i + 1] ?? g[i - 1]; quitar(act!); if (!cola.length) return cerrar(); if (s) return elegir(s); return seguir(act!.n); }
    case "es": tocada = true; poner($<HTMLButtonElement>("xn"), v); return $("xh").focus();
    case "guardar": return guardar();
    case "quitaf": { const [id, f, m] = x.slice(7).split(":"), y = document.querySelector("#fotos .fl")!.scrollTop; cambiar("Falta quitada", () => { (S.datos.autos ??= {})[claveFalta(persona(id), f, m as "e" | "s")] = ""; }); pintar(); document.querySelector("#fotos .fl")!.scrollTop = y; return; }
    case "ir": { const [id, f, m] = x.slice(3).split(":"); salir(); history.back(); return irAMarca(+id, f, m as "e" | "s"); }
  }
}
export const escribe = (t: HTMLElement) => { tocada = true; t.classList.remove("mal"); };

/* ---------- Al terminar: tardías, salidas antes y quién no marcó ---------- */
function verResumen() {
  const uno = (f: string) => {
    const g = delMes(mesDe(f));
    const de = (t: string, k: "e" | "s", q: string, l = g.filter((a) => faltaDe(a, f, k) === q)) => (l.length ? `<h3>${t} <span>${l.length}</span></h3>${l.map((a) => `<div class="ft"><button class="q" data-f="ir:${a.id}:${f}:${k}"><b class="nom">${esc(titulo(a.nombre))}</b><small>${esc(nomPunto(puntoDe(a, f)) || "Sin punto")}</small></button><b class="ho mal">${hcorta(marca(a, f)?.[k])}</b><small class="de">${hcorta(horarioDia(a, f)[k])}</small><button class="eq" data-f="quitaf:${a.id}:${f}:${k}" aria-label="Quitar falta de ${esc(titulo(a.nombre))}">${I.x}</button></div>`).join("")}` : "");
    const s = de("Tardías", "e", "mal") + de("Salidas antes de hora", "s", "mal") + de("No marcó entrada", "e", "sin") + de("No marcó salida", "s", "sin");
    return `<h2 class="dd">${diaTxt(f)}</h2>${s || `<p class="bien">${I.ok}Todas marcaron a tiempo</p>`}`;
  };
  return `<section class="fls"><header><h2>Resumen</h2><button class="ic" data-f="mas" aria-label="Agregar fotos">${I.mas}</button><button class="ic" data-f="cerrar" aria-label="Cerrar">${I.x}</button></header><div class="fl">${[...resumen!].sort().reverse().map(uno).join("")}</div></section>`;
}
