/** Lista para elegir persona o punto: con buscador, por zona y con quién está en cada punto. Sube desde abajo en el celular; en la compu sale junto al campo.
 *  El campo es un botón: lleva el valor elegido en `value` y avisa con `change`, como cualquier campo de formulario. */
import { S, ZONA, delMes, limpio, mesDe, norm, puntoDe, puntos, zonaDe } from "./datos";
import { I, ancha, esc, etiqueta, fichaPersona, fichaPunto } from "./vistas";

let campo: HTMLButtonElement | null = null, q = "";
const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const caja = () => $<HTMLDialogElement>("lista");
export const abierta = () => !!campo;

const fila = (v: string, ficha: string, act: string) => `<button type="button" class="op" role="option" data-op="${esc(v)}" aria-selected="${v === act}">${ficha}${v === act ? I.ok : ""}</button>`;
function filas() {
  const b = campo!, act = b.value, f = b.dataset.f || S.hoy, pal = norm(q).split(/\s+/).filter(Boolean), va = (t: string) => pal.every((w) => norm(t).includes(w));
  if (b.dataset.lista === "personas") {
    const l = delMes(mesDe(f)).filter((a) => va(`${a.nombre} ${puntoDe(a, f)}`)).sort((x, y) => x.nombre.localeCompare(y.nombre)), par = (b.dataset.par || "").split(",").filter(Boolean).map(Number);
    const p = par.flatMap((id) => l.filter((a) => a.id === id)), r = l.filter((a) => !par.includes(a.id)), uno = (a: (typeof l)[0]) => fila(String(a.id), fichaPersona(a, f), act);
    return l.length ? (p.length ? `<h3>Parecidas</h3>${p.map(uno).join("")}<h3>Todas</h3>` : "") + r.map(uno).join("") : '<p class="nada">Sin resultados</p>';
  }
  const l = puntos().filter((p) => va(`${p} ${zonaDe(p)}`)), nuevo = limpio(q);
  let z = "";
  return (b.dataset.vacio != null && act && !pal.length ? fila("", '<i class="ini">—</i><span class="q"><b>Sin punto</b></span>', act) : "") +
    l.map((p) => ({ p, z: zonaDe(p) })).sort((x, y) => ZONA.indexOf(x.z) - ZONA.indexOf(y.z) || x.p.localeCompare(y.p)).map((x) => (x.z !== z ? `<h3>${(z = x.z)}</h3>` : "") + fila(x.p, fichaPunto(x.p, f), act)).join("") +
    (nuevo && !l.some((p) => norm(p) === norm(nuevo)) ? `<button type="button" class="op nuevo" role="option" data-op="${esc(nuevo)}"><i class="ini">${I.mas}</i><span class="q"><b>Agregar ${esc(nuevo)}</b></span></button>` : nuevo ? "" : `<button type="button" class="op nuevo" data-l="nuevo"><i class="ini">${I.mas}</i><span class="q"><b>Punto nuevo</b></span></button>`);
}
function pintar() {
  const l = $<HTMLElement>("lr");
  l.innerHTML = filas();
  // Al buscar, la primera queda lista para Enter.
  if (q) l.querySelector(".op")?.classList.add("act");
}
export function abrir(b: HTMLButtonElement) {
  const d = caja(), per = b.dataset.lista === "personas";
  campo = b; q = "";
  d.innerHTML = `<header><h2>${per ? "Persona" : "Punto"}</h2><button type="button" class="ic" data-l="cerrar" aria-label="Cerrar">${I.x}</button></header><label class="bus">${I.lupa}<input id="lq" type="search" autocomplete="off" enterkeyhint="done" placeholder="${per ? "Buscar persona" : "Buscar punto"}" aria-label="${per ? "Buscar persona" : "Buscar punto"}"></label><div id="lr" role="listbox" tabindex="-1" autofocus></div>`;
  pintar();
  d.showModal();
  if (ancha()) {
    const r = b.getBoundingClientRect(), w = Math.max(320, Math.min(r.width, 400)), h = Math.min(440, innerHeight - 24), abajo = innerHeight - r.bottom - 14 >= h;
    const top = abajo ? r.bottom + 6 : r.top - 14 >= h ? r.top - 6 - h : Math.max(12, innerHeight - h - 12);
    d.style.cssText = `width:${w}px;height:${h}px;left:${Math.max(12, Math.min(r.left, innerWidth - w - 12))}px;top:${top}px;transform-origin:${abajo ? "top" : "bottom"} left`;
  } else d.removeAttribute("style");
  // Con teclado físico se escribe de una vez; en el celular el teclado sale solo si se toca el buscador.
  if (matchMedia("(hover: hover)").matches) $("lq").focus();
  const s = d.querySelector<HTMLElement>("[aria-selected=true]"), l = $<HTMLElement>("lr");
  if (s) l.scrollTop = s.offsetTop - l.clientHeight / 2;
}
export const cerrar = () => caja().close();
/** Pone un valor en el campo y su texto. */
export function poner(b: HTMLButtonElement, v: string) { b.value = v; const t = b.querySelector(".et"); if (t) t.innerHTML = etiqueta(b.dataset.lista!, v); b.classList.toggle("vacio", !v); }
function elegir(v: string) { const b = campo!; poner(b, v); cerrar(); b.dispatchEvent(new Event("change", { bubbles: true })); }
export function clic(t: HTMLElement) {
  const o = t.closest<HTMLElement>("[data-op]"), k = t.closest<HTMLElement>("[data-l]")?.dataset.l;
  if (o) return elegir(o.dataset.op!);
  if (k === "nuevo") { $("lq").placeholder = "Nombre del punto nuevo"; return $("lq").focus(); }
  if (k === "cerrar" || t === caja()) cerrar();
}
export const buscar = (t: string) => { q = t.trim(); pintar(); $("lr").scrollTop = 0; };
export function tecla(e: KeyboardEvent) {
  if (!["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) return;
  const l = [...caja().querySelectorAll<HTMLElement>(".op")], i = l.findIndex((x) => x.classList.contains("act"));
  if (e.key === "Enter") { if (i >= 0) { e.preventDefault(); l[i].click(); } return; }
  e.preventDefault();
  const n = l[Math.max(0, Math.min(l.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
  l[i]?.classList.remove("act"); n?.classList.add("act"); n?.scrollIntoView({ block: "nearest" });
}
export const iniciar = () => caja().addEventListener("close", () => { campo = null; });
