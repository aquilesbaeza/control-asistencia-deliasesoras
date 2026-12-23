/** Une todo: pinta, escucha clics y teclado, y guarda. */
import { ESTATUS, S, alternarVisita, dia, estatus, hcorta, leerHora, marca, mas, masMes, notas, mesDe, persona, ponEstatus, ponHoy, ponMarca, ponPuntoDia, ponTramo, puntoDe, puntosAlDia, referencia, semana, tramoEstatus, DIAS, dow, type Datos } from "./datos";
import { cargar, fundir, guardar, sinGuardar, traer } from "./guardado";
import { descargar } from "./exportar";
import { ED, ancha, filtrar, pantalla } from "./vistas";
import * as hoja from "./hojas";

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
let listo = false, claveVista = "";

/* ---------- Pintar conservando desplazamiento, cursor y foco ---------- */
function pintar() {
  const q = $("q"), foco = document.activeElement === q && q, cur = foco ? [q.selectionStart, q.selectionEnd] : null, ro = [...document.querySelectorAll(".tw, main")].map((x) => [x.scrollLeft, x.scrollTop]);
  const clave = `${S.vista}|${S.vista === "marcas" ? semana(S.sel)[0] : mesDe(S.sel)}|${ancha()}`, igual = clave === claveVista;
  $("app").innerHTML = pantalla();
  if (igual) [...document.querySelectorAll(".tw, main")].forEach((x, i) => { if (ro[i]) [x.scrollLeft, x.scrollTop] = ro[i]; });
  else {
    claveVista = clave;
    $("main").classList.add("entra");
    // El reporte abre con hoy al borde derecho: a la vista quedan los días ya trabajados.
    const t = document.querySelector<HTMLElement>(".trep"), h = t?.querySelector<HTMLElement>("thead .hoy");
    if (t && h) t.scrollLeft = h.offsetLeft + h.offsetWidth - t.clientWidth;
  }
  filtrar();
  if (cur) { $("q").focus(); $("q").setSelectionRange(cur[0], cur[1]); }
  pintarMenu();
}
let reloj = 0;
function avisar(t: string, deshacer?: () => void) {
  const el = $<HTMLElement>("aviso");
  el.innerHTML = "<span></span>" + (deshacer ? "<button>Deshacer</button>" : "");
  el.firstElementChild!.textContent = t;
  el.classList.add("on");
  if (deshacer) el.querySelector("button")!.onclick = deshacer;
  clearTimeout(reloj);
  reloj = window.setTimeout(() => el.classList.remove("on"), deshacer ? 9000 : 2600);
}
const subir = () => guardar().then((m) => { if (m && !ED.on && !hoja.hojaAbierta()) pintar(); }).catch(() => avisar("Sin conexión. Se guarda al volver."));
/** Aplica un cambio, lo guarda y deja Deshacer a mano (revierte solo ese cambio). */
function cambiar(msg: string, fn: () => void) {
  const antes = JSON.stringify(S.datos);
  fn();
  const luego = JSON.stringify(S.datos);
  pintar();
  subir();
  if (msg) avisar(msg, antes === luego ? undefined : () => {
    S.datos = fundir(JSON.parse(luego), JSON.parse(antes), JSON.parse(JSON.stringify(S.datos))) as Datos;
    if (hoja.hojaAbierta()) hoja.cerrar();
    pintar(); subir(); avisar("Deshecho");
  });
}

/* ---------- Escribir marcas: clic y teclear, sin ventanas ---------- */
let tramo: { c: number; d: string[] } | null = null;
function editar(id: number, f: string, k: "e" | "s", busca = false) {
  Object.assign(ED, { on: true, id, f, k, busca });
  const c = estatus(persona(id), f);
  tramo = c === 3 || c === 5 ? { c, d: tramoEstatus(persona(id), f, c) } : null;
  pintar();
  const i = $("hora");
  i?.focus();
  i?.select();
  i?.scrollIntoView({ block: ancha() ? "nearest" : "center", inline: "nearest" });
  ponerMenu();
}
const cerrarEd = () => { ED.on = false; tramo = null; };
/** Guarda lo escrito. false = la hora no se entiende y sigue abierta. */
function confirmarHora(): boolean {
  const i = $("hora"), a = persona(ED.id);
  if (!i) return true;
  const t = i.value.trim(), antes = marca(a, ED.f)?.[ED.k];
  if (t === hcorta(antes)) return true;
  const h = t ? leerHora(t, ED.k) : null;
  if (t && !h) { i.classList.add("mal"); i.select(); avisar("Hora no válida"); return false; }
  ponMarca(a, ED.f, ED.k, h);
  subir();
  return true;
}
function moverEd(tecla: string, atras: boolean) {
  const { id, f, k } = ED;
  if (tecla === "Tab") {
    const s = semana(S.sel), i = s.indexOf(f) * 2 + (k === "s" ? 1 : 0) + (atras ? -1 : 1);
    if (!ancha() ? Math.floor(i / 2) !== s.indexOf(f) || i < 0 : i < 0 || i > 13) { cerrarEd(); return pintar(); }
    return editar(id, s[Math.floor(i / 2)], i % 2 ? "s" : "e");
  }
  const ids = [...new Set([...document.querySelectorAll<HTMLElement>("[data-fila]:not([hidden])")].map((x) => +x.dataset.fila!))], sig = ids[ids.indexOf(id) + (tecla === "ArrowUp" ? -1 : 1)];
  if (sig == null) { cerrarEd(); return pintar(); }
  editar(sig, f, k);
}
const volverABuscar = () => { cerrarEd(); S.q = ""; pintar(); $("q").focus(); };
function estado(c: number) {
  const { id, f, busca } = ED, a = persona(id);
  if (c === 3 || c === 5) { cambiar(ESTATUS[c], () => ponEstatus(a, f, c)); tramo = { c, d: [f, f] }; pintarMenu(); return; }
  cerrarEd();
  cambiar(c ? ESTATUS[c] : "En blanco", () => ponEstatus(a, f, c));
  if (busca) volverABuscar();
}
function pintarMenu() {
  const m = $<HTMLElement>("menu");
  m.classList.toggle("on", ED.on);
  m.inert = !ED.on;
  if (!ED.on) return;
  const a = persona(ED.id), c = estatus(a, ED.f);
  m.innerHTML = `<div class="ests">${[2, 3, 4, 5].map((x) => `<button class="s${x}" data-est="${x}" aria-pressed="${c === x && !marca(a, ED.f)}">${ESTATUS[x]}</button>`).join("")}</div>${tramo ? `<div class="ran"><label>Del<input type="date" id="d1" value="${tramo.d[0]}"></label><label>Hasta<input type="date" id="d2" value="${tramo.d[1]}"></label></div>` : ""}<div class="pie"><button data-est="0">Dejar en blanco</button><button data-hd>Horario del ${DIAS[(dow(ED.f) + 6) % 7].toLowerCase()} ${dia(ED.f)}</button></div>`;
  ponerMenu();
}
/** En la compu sale al lado del día, sin tapar a la persona de abajo. En el celular queda fijo sobre el teclado (CSS). */
function ponerMenu() {
  const m = $<HTMLElement>("menu"), cs = ED.on && ancha() ? [...document.querySelectorAll(`[data-c^="${ED.id}:${ED.f}"]`)] : [];
  if (!cs.length) return m.removeAttribute("style");
  const r = cs[0].getBoundingClientRect(), der = cs[cs.length - 1].getBoundingClientRect().right, w = m.offsetWidth, cabe = der + 8 + w < innerWidth - 8;
  m.style.left = `${cabe ? der + 8 : r.left - w - 8}px`;
  m.style.top = `${Math.max(8, Math.min(r.top - 8, innerHeight - m.offsetHeight - 12))}px`;
  m.style.transformOrigin = cabe ? "left 30px" : "right 30px";
}

/* ---------- Moverse en el tiempo ---------- */
function irA(f: string) { S.sel = f; pintar(); }
function periodo(n: number) {
  if (S.vista === "reporte" || (S.vista === "visitas" && ancha())) { const f = masMes(S.sel, n); return irA(mesDe(f) === mesDe(S.hoy) ? S.hoy : f); }
  const s = semana(mas(S.sel, 7 * n));
  irA(s.includes(S.hoy) ? S.hoy : ancha() ? s[0] : mas(S.sel, 7 * n));
}

/* ---------- Eventos ---------- */
function clic(e: MouseEvent) {
  const t = e.target as HTMLElement, de = (s: string) => t.closest<HTMLElement>(`[${s}]`), v = (el: HTMLElement | null, k: string) => el?.dataset[k];
  let x: HTMLElement | null;
  if ((x = de("data-h"))) { e.preventDefault(); return hoja.accion(v(x, "h")!); }
  if ((x = de("data-ant"))) { x.setAttribute("aria-pressed", String(x.getAttribute("aria-pressed") !== "true")); return; }
  if (t.id === "velo") return hoja.cerrar();
  if (t.closest("#hoja, #aviso")) return;
  if ((x = de("data-est"))) return estado(+v(x, "est")!);
  if (de("data-hd")) { const { id, f } = ED; if (!confirmarHora()) return; cerrarEd(); pintar(); return hoja.abrir({ t: "hordia", id, f }); }
  if (t.closest("#menu") || t.id === "hora") return;
  // Clic fuera de lo que se escribe: primero se guarda.
  if (ED.on) { if (!confirmarHora()) return; cerrarEd(); if (!t.closest("[data-c]")) pintar(); }
  if ((x = de("data-c"))) { const [id, f, k] = v(x, "c")!.split(":"); if (f !== S.sel) S.sel = f; return editar(+id, f, k as "e" | "s"); }
  if ((x = de("data-v"))) { const [id, f] = v(x, "v")!.split(":"); x.setAttribute("aria-pressed", String(alternarVisita(persona(id), f))); return void subir(); }
  if ((x = de("data-nm"))) return hoja.abrir({ t: "persona", id: +v(x, "nm")! });
  if ((x = de("data-pto"))) { const id = +v(x, "pto")!, p = puntoDe(persona(id), S.vista === "marcas" && ancha() ? referencia(semana(S.sel)) : S.sel); return hoja.abrir(p ? { t: "punto", id, p } : { t: "mover", id }); }
  if ((x = de("data-hor"))) return hoja.abrir({ t: "horario", id: +v(x, "hor")! });
  if ((x = de("data-dia"))) return irA(v(x, "dia")!);
  if ((x = de("data-mover"))) return periodo(+v(x, "mover")!);
  if ((x = de("data-ir"))) { S.vista = v(x, "ir") as typeof S.vista; pintar(); if (matchMedia("(hover: hover)").matches && S.vista === "marcas") $("q").focus(); return void ponerAlDia(); }
  if ((x = de("data-qc"))) return cambiar("Comentario eliminado", () => { notas(mesDe(S.sel)).coms.splice(+v(x, "qc")!, 1); });
  if (t.id === "irfecha") { try { $("irfecha").showPicker(); } catch { /* el navegador abre su propio calendario */ } return; }
  if ((x = de("data-act"))) {
    const k = v(x, "act")!;
    if (k !== "excel") return hoja.abrir({ t: k });
    x.classList.add("carga");
    guardar().then(() => descargar()).then(() => avisar("3 Excel descargados")).catch(() => avisar("No se pudo crear el Excel")).finally(() => x!.classList.remove("carga"));
  }
}
function tecla(e: KeyboardEvent) {
  const t = e.target as HTMLInputElement;
  if (e.key === "Escape") { if (hoja.hojaAbierta()) hoja.cerrar(); else if (ED.on) { const b = ED.busca; if (b) volverABuscar(); else { cerrarEd(); pintar(); } } else if (t.id === "q" && S.q) { S.q = ""; pintar(); $("q").focus(); } return; }
  if (t.id === "hora") {
    if (["Enter", "Tab", "ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (!confirmarHora()) return;
      if (e.key === "Enter" && ED.busca) return volverABuscar();
      if (e.key === "Enter" && !ancha()) { cerrarEd(); return pintar(); }
      moverEd(e.key, e.shiftKey);
    }
    return;
  }
  if (t.id === "q" && e.key === "Enter") {
    e.preventDefault();
    const id = filtrar();
    if (!id || S.vista !== "marcas") return t.blur();
    // La mitad que falta: si ya tiene entrada, sigue la salida.
    const m = marca(persona(id), S.sel);
    return editar(+id, S.sel, m?.e && !m.s ? "s" : "e", true);
  }
  if ((e.key === "Enter" || e.key === " ") && t.matches?.("td[data-c]")) { e.preventDefault(); t.click(); }
}
function escribe(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t.id === "q") { S.q = t.value; filtrar(); }
  else if (t.id === "bq") hoja.buscarEnHoja(t.value);
  else if (t.id === "hora") {
    t.classList.remove("mal");
    // Una letra pone el estatus: A, I, L o V.
    const c = { a: 2, i: 3, l: 4, v: 5 }[t.value.trim().toLowerCase()];
    if (c) { t.value = ""; estado(c); }
  }
}
function cambio(e: Event) {
  const t = e.target as HTMLInputElement;
  if (t.closest("#hoja")) return hoja.cambioEnHoja(t);
  if (t.dataset.pd) { const [id, f] = t.dataset.pd.split(":"), a = persona(id); if (t.value === "__nuevo") { t.value = puntoDe(a, f); return hoja.abrir({ t: "ptodia", id: +id, f }); } return cambiar("Punto guardado", () => ponPuntoDia(a, f, t.value)); }
  if ((t.id === "d1" || t.id === "d2") && tramo && t.value) { const a = persona(ED.id), n = [$("d1").value, $("d2").value], { c, d } = tramo; if (n[1] < n[0]) n[1] = n[0]; cambiar(ESTATUS[c], () => ponTramo(a, c, d, n[0], n[1])); tramo = { c, d: n }; return pintarMenu(); }
  if (t.id === "irfecha" && t.value) irA(t.value);
}
function enviar(e: SubmitEvent) {
  e.preventDefault();
  if ((e.target as HTMLElement).id === "fcom") { const v = $("com").value.trim(); if (v) { cambiar("Comentario agregado", () => { notas(mesDe(S.sel)).coms.push(v); }); $("com").focus(); } return; }
  const b = document.querySelector<HTMLElement>("#hoja [data-ok]");
  if (b) hoja.confirmar(b.dataset.ok!);
}

/** Guarda lo pendiente, trae lo de otros dispositivos y cambia de día si pasó la medianoche. */
async function ponerAlDia() {
  if (!listo) return arrancar();
  const hoy = S.hoy;
  ponHoy();
  if (hoy !== S.hoy && !ED.on && !hoja.hojaAbierta()) { if (S.sel === hoy) S.sel = S.hoy; puntosAlDia(); pintar(); }
  if (sinGuardar()) return subir();
  if (ED.on || hoja.hojaAbierta() || (document.activeElement?.id === "com" && $("com").value)) return;
  try { if (await traer()) pintar(); } catch { /* sin conexión: se reintenta solo */ }
}
async function arrancar() {
  try { await cargar(); } catch { return avisar("Sin conexión. Reintentando."); }
  listo = true;
  S.sel = S.hoy;
  pintar();
  $("inicio").classList.add("off");
  if (matchMedia("(hover: hover)").matches) $("q").focus();
}

export function iniciarApp() {
  if (listo || claveVista === "-") return;
  claveVista = "-";
  hoja.conectar(cambiar, avisar);
  document.addEventListener("click", clic);
  document.addEventListener("keydown", tecla);
  document.addEventListener("input", escribe);
  document.addEventListener("change", cambio);
  document.addEventListener("submit", enviar);
  // Tocar el menú no le quita el cursor a la hora.
  $("menu").addEventListener("pointerdown", (e) => { if ((e.target as HTMLElement).closest("button")) e.preventDefault(); });
  document.addEventListener("scroll", ponerMenu, true);
  addEventListener("resize", ponerMenu);
  matchMedia("(min-width: 900px)").addEventListener("change", () => { if (listo) { cerrarEd(); pintar(); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden && ED.on) confirmarHora(); void ponerAlDia(); });
  setInterval(ponerAlDia, 5000);
  void arrancar();
}
