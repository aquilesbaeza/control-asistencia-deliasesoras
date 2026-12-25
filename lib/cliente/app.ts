/** Une todo: pinta, escucha clics y teclado, y guarda. */
import { ESTATUS, S, alternarVisita, dia, estatus, falta, hcorta, leerHora, marca, mas, masMes, notas, mesDe, moverDia, nomPunto, persona, ponAsistencia, ponEstatus, ponHoy, ponMarca, ponTramo, puntoDe, puntosAlDia, quitarFalta, referencia, semana, titulo, tramoEstatus, DIAS, dow, type Datos } from "./datos";
import { cargar, fundir, guardar, sinGuardar, traer, volverAVista } from "./guardado";
import { armar, bajarTodos } from "./exportar";
import { ED, I, ancha, filtrar, guia, pantalla, puntoDia } from "./vistas";
import * as hoja from "./hojas";
import * as fotos from "./fotos";
import * as lista from "./lista";

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
let listo = false, claveVista = "";

/* ---------- Pintar conservando desplazamiento, cursor y foco ---------- */
function pintar() {
  const q = $("q"), foco = document.activeElement === q && q, cur = foco ? [q.selectionStart, q.selectionEnd] : null, ro = [...document.querySelectorAll(".tw, .lienzo, main")].map((x) => [x.scrollLeft, x.scrollTop]);
  const clave = `${S.vista}|${S.vista === "reporte" ? S.hoja : ""}|${S.vista === "marcas" || (S.vista === "reporte" && S.hoja === "sem") ? semana(S.sel)[0] : mesDe(S.sel)}|${ancha()}`, igual = clave === claveVista;
  $("app").innerHTML = pantalla();
  if (igual) [...document.querySelectorAll(".tw, .lienzo, main")].forEach((x, i) => { if (ro[i]) [x.scrollLeft, x.scrollTop] = ro[i]; });
  else {
    claveVista = clave;
    $("main").classList.add("entra");
    // El reporte y las visitas abren con hoy al borde derecho: a la vista quedan los días ya trabajados.
    const t = document.querySelector<HTMLElement>(".lienzo, .v-visitas .tw"), h = t?.querySelector<HTMLElement>("thead .hoy");
    if (t && h) t.scrollLeft = h.offsetLeft + h.offsetWidth * (S.vista === "reporte" && S.hoja === "sem" ? 1 : 2) - t.clientWidth;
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
  (i ?? document.querySelector(".lienzo .sel"))?.scrollIntoView({ block: ancha() ? "nearest" : "center", inline: "nearest" });
  ponerMenu();
}
const cerrarEd = () => { ED.on = false; tramo = null; };
/** En la hoja del mes las horas se escriben en el menú, porque la celda solo lleva el color. */
const enMes = () => S.vista === "reporte" && (S.hoja === "mes" || S.hoja === "bks");
function confirmarMenu(): boolean {
  const a = persona(ED.id), nuevo: ["e" | "s", string | null][] = [];
  for (const k of ["e", "s"] as const) {
    const i = $("m" + k), t = i.value.trim();
    if (t === hcorta(marca(a, ED.f)?.[k])) continue;
    const h = t ? leerHora(t, k) : null;
    if (t && !h) { i.classList.add("mal"); i.focus(); avisar("Hora no válida"); return false; }
    nuevo.push([k, h]);
  }
  if (nuevo.length) cambiar("Guardado", () => nuevo.forEach(([k, h]) => ponMarca(a, ED.f, k, h)));
  return true;
}
/** Guarda lo escrito. false = la hora no se entiende y sigue abierta. */
function confirmarHora(): boolean {
  const i = $("hora"), a = persona(ED.id);
  if (!i) return !$("me") || confirmarMenu();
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
  cambiar(c ? ESTATUS[c] : "En blanco", () => (c === 1 ? ponAsistencia(a, f) : ponEstatus(a, f, c)));
  if (busca) volverABuscar();
}
function pintarMenu() {
  const m = $<HTMLElement>("menu");
  m.classList.toggle("on", ED.on);
  m.inert = !ED.on;
  if (!ED.on) return;
  const a = persona(ED.id), c = estatus(a, ED.f);
  const hm = (k: "e" | "s") => `<label>${k === "e" ? "Entrada" : "Salida"}<input id="m${k}" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="5" placeholder="${guia(a, ED.f, k)}" value="${hcorta(marca(a, ED.f)?.[k])}"></label>`;
  const cab = enMes() ? `<div class="mcab"><b></b><span>${DIAS[(dow(ED.f) + 6) % 7]} ${dia(ED.f)}</span></div><div class="ran">${hm("e")}${hm("s")}</div>` : "";
  // El punto de ese día se cambia aquí mismo, sea fija o backup.
  m.innerHTML = `${cab}<div class="mpd">${I.visitas}${puntoDia(a, ED.f)}</div><div class="ests${cab ? " cinco" : ""}">${(cab ? [1, 2, 3, 4, 5] : [2, 3, 4, 5]).map((x) => `<button class="s${x}" data-est="${x}" aria-pressed="${c === x && (x === 1 || !marca(a, ED.f))}">${ESTATUS[x]}</button>`).join("")}</div>${tramo ? `<div class="ran"><label>Del<input type="date" id="d1" value="${tramo.d[0]}"></label><label>Hasta<input type="date" id="d2" value="${tramo.d[1]}"></label></div>` : ""}${falta(a, ED.f, "e") || falta(a, ED.f, "s") ? '<button class="b rojo ancho qf" data-qf>Quitar falta</button>' : ""}<div class="pie"><button data-est="0">Dejar en blanco</button><button data-hd>Horario del ${DIAS[(dow(ED.f) + 6) % 7].toLowerCase()} ${dia(ED.f)}</button></div>`;
  const n = m.querySelector(".mcab b");
  if (n) n.textContent = titulo(a.nombre);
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
  if ((S.vista === "reporte" && S.hoja !== "sem") || S.vista === "visitas") { const f = masMes(S.sel, n); return irA(mesDe(f) === mesDe(S.hoy) ? S.hoy : f); }
  const s = semana(mas(S.sel, 7 * n));
  irA(s.includes(S.hoy) ? S.hoy : ancha() ? s[0] : mas(S.sel, 7 * n));
}

/* ---------- Nombre de cada icono: al pasar el mouse o al tocarlo ---------- */
let relojTip = 0, tipVisto = 0;
function verTip(x: HTMLElement | null, ms = 0) {
  const t = $<HTMLElement>("tip");
  clearTimeout(relojTip);
  if (!x) { t.classList.remove("on"); return; }
  t.textContent = x.dataset.tip!;
  const r = x.getBoundingClientRect();
  t.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - t.offsetWidth / 2, innerWidth - t.offsetWidth - 8))}px`;
  t.style.top = `${r.bottom + 8}px`;
  t.classList.add("on");
  tipVisto = Date.now();
  if (ms) relojTip = window.setTimeout(() => t.classList.remove("on"), ms);
}
const conTip = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>("[data-tip]") ?? null;
function mouseTip(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  const x = conTip(e);
  if (!x) { if ($("tip").classList.contains("on")) { tipVisto = Date.now(); verTip(null); } else clearTimeout(relojTip); return; }
  // El primero espera un poco; al pasar de un icono a otro sale de una vez.
  clearTimeout(relojTip);
  relojTip = window.setTimeout(() => verTip(x), Date.now() - tipVisto < 500 ? 0 : 300);
}

/* ---------- Eventos ---------- */
function clic(e: MouseEvent) {
  const t = e.target as HTMLElement, de = (s: string) => t.closest<HTMLElement>(`[${s}]`), v = (el: HTMLElement | null, k: string) => el?.dataset[k];
  let x: HTMLElement | null;
  if (t.closest("#lista")) return lista.clic(t);
  if ((x = de("data-lista"))) {
    e.preventDefault();
    // Si había una hora a medio escribir, primero se guarda.
    if (ED.on) { if (!confirmarHora()) return; if (!t.closest("#menu")) { cerrarEd(); pintar(); x = document.querySelector<HTMLElement>(`main [data-pd="${v(x, "pd")}"]`) ?? x; } }
    return lista.abrir(x as HTMLButtonElement);
  }
  if ((x = de("data-h"))) { e.preventDefault(); return hoja.accion(v(x, "h")!); }
  if ((x = de("data-ant"))) { x.setAttribute("aria-pressed", String(x.getAttribute("aria-pressed") !== "true")); return; }
  if ((x = de("data-f"))) { e.preventDefault(); return fotos.clic(v(x, "f")!); }
  if (t.id === "velo") return hoja.cerrar();
  if (t.closest("#fotos")) return;
  if (t.closest("#hoja, #aviso")) return;
  if ((x = de("data-est"))) return estado(+v(x, "est")!);
  if (de("data-qf")) { const { id, f } = ED; if (!confirmarHora()) return; cerrarEd(); return cambiar("Falta quitada", () => quitarFalta(persona(id), f)); }
  if (de("data-hd")) { const { id, f } = ED; if (!confirmarHora()) return; cerrarEd(); pintar(); return hoja.abrir({ t: "hordia", id, f }); }
  if (t.closest("#menu") || t.id === "hora") return;
  // Clic fuera de lo que se escribe: primero se guarda.
  if (ED.on) { if (!confirmarHora()) return; cerrarEd(); if (!t.closest("[data-c]")) pintar(); }
  if ((x = de("data-c"))) { const [id, f, k] = v(x, "c")!.split(":"); if (f !== S.sel) S.sel = f; return editar(+id, f, k as "e" | "s"); }
  if ((x = de("data-v"))) { const [id, f] = v(x, "v")!.split(":"); x.setAttribute("aria-pressed", String(alternarVisita(persona(id), f))); if (S.vista === "reporte") pintar(); return void subir(); }
  if ((x = de("data-nm"))) return hoja.abrir({ t: "persona", id: +v(x, "nm")! });
  if ((x = de("data-pto"))) { const id = +v(x, "pto")!, p = puntoDe(persona(id), S.vista === "marcas" && ancha() ? referencia(semana(S.sel)) : S.sel); return hoja.abrir(p ? { t: "punto", id, p } : { t: "mover", id }); }
  if ((x = de("data-hor"))) return hoja.abrir({ t: "horario", id: +v(x, "hor")! });
  if ((x = de("data-dia"))) return irA(v(x, "dia")!);
  if ((x = de("data-mover"))) return periodo(+v(x, "mover")!);
  if ((x = de("data-ir"))) { S.vista = v(x, "ir") as typeof S.vista; pintar(); if (matchMedia("(hover: hover)").matches && S.vista === "marcas") $("q").focus(); return void ponerAlDia(); }
  if ((x = de("data-hoja"))) { S.hoja = v(x, "hoja") as typeof S.hoja; if (S.hoja === "sem" && mesDe(S.sel) === mesDe(S.hoy)) S.sel = S.hoy; return pintar(); }
  if ((x = de("data-celda"))) { const [id, f] = v(x, "celda")!.split(":"); return editar(+id, f, "e"); }
  if ((x = de("data-alta"))) { const [k, id] = v(x, "alta")!.split(":"); return hoja.abrir({ t: k === "baja" ? "baja" : "ingreso", id: +id }); }
  if ((x = de("data-com"))) return hoja.abrir({ t: "comentario", f: v(x, "com")!, p: x.querySelector(".tx")!.textContent! });
  if (t.id === "irfecha") { try { $("irfecha").showPicker(); } catch { /* el navegador abre su propio calendario */ } return; }
  if ((x = de("data-act"))) {
    const k = v(x, "act")!;
    if (k === "fotos") return S.fotos ? fotos.abrir() : $("subefotos").click();
    if (k !== "excel") return hoja.abrir({ t: k });
    x.classList.add("carga");
    avisar("Preparando los 3 Excel");
    guardar().then(armar).then(() => { $("aviso").classList.remove("on"); hoja.abrir({ t: "excel" }); return bajarTodos(); }).catch(() => avisar("No se pudo crear el Excel")).finally(() => x!.classList.remove("carga"));
  }
}
function tecla(e: KeyboardEvent) {
  const t = e.target as HTMLInputElement;
  if (lista.abierta()) return lista.tecla(e);
  if (e.key === "Escape") { if (fotos.abierta()) fotos.cerrar(); else if (hoja.hojaAbierta()) hoja.cerrar(); else if (ED.on) { const b = ED.busca; if (b) volverABuscar(); else { cerrarEd(); pintar(); } } else if (t.id === "q" && S.q) { S.q = ""; pintar(); $("q").focus(); } return; }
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
  if (ED.on && enMes() && !t.closest("#hoja")) {
    if (e.key === "Enter" && (t.id === "me" || t.id === "ms")) { e.preventDefault(); if (confirmarHora()) { cerrarEd(); pintar(); } return; }
    if (t.matches("input, select, button")) return;
    // Con teclado: las flechas mueven la celda y las letras ponen el estatus.
    const c = { a: 2, i: 3, l: 4, v: 5 }[e.key.toLowerCase()], paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (c) { e.preventDefault(); return estado(c); }
    if (paso) { e.preventDefault(); const f = mas(ED.f, paso); if (mesDe(f) === mesDe(ED.f)) { S.sel = f; editar(ED.id, f, "e"); } return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); return moverEd(e.key, false); }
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
  if (t.id === "lq") lista.buscar(t.value);
  else if (t.closest("#fotos")) fotos.escribe(t);
  else if (t.id === "q") { S.q = t.value; filtrar(); }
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
  // El campo se vacía hasta que la copia termina: soltarlo antes puede cortar el permiso de Android.
  if (t.id === "subefotos") { if (t.files?.length) void fotos.subir([...t.files]).finally(() => { t.value = ""; }); return; }
  if (t.closest("#fotos")) return fotos.escribe(t);
  if (t.closest("#hoja")) return hoja.cambioEnHoja(t);
  if (t.dataset.pd) { const [id, f] = t.dataset.pd.split(":"), a = persona(id), p = t.value; return cambiar(`${DIAS[(dow(f) + 6) % 7]} ${dia(f)}: ${nomPunto(p) || "sin punto"}`, () => moverDia(a, p, f)); }
  if ((t.id === "d1" || t.id === "d2") && tramo && t.value) { const a = persona(ED.id), n = [$("d1").value, $("d2").value], { c, d } = tramo; if (n[1] < n[0]) n[1] = n[0]; cambiar(ESTATUS[c], () => ponTramo(a, c, d, n[0], n[1])); tramo = { c, d: n }; return pintarMenu(); }
  if (t.id === "irfecha" && t.value) irA(t.value);
}
function enviar(e: SubmitEvent) {
  e.preventDefault();
  if ((e.target as HTMLElement).id === "ffoto") return fotos.listo();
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
  if (ED.on || lista.abierta() || hoja.hojaAbierta() || fotos.abierta() || fotos.ocupada() || (document.activeElement?.id === "com" && $("com").value)) return;
  try { if (await traer()) pintar(); } catch { /* sin conexión: se reintenta solo */ }
}
async function arrancar() {
  try { await cargar(); } catch { return avisar("Sin conexión. Reintentando."); }
  listo = true;
  S.sel = S.hoy;
  volverAVista();
  pintar();
  $("inicio").classList.add("off");
  void fotos.continuar();
  if (matchMedia("(hover: hover)").matches) $("q").focus();
}

export function iniciarApp() {
  if (listo || claveVista === "-") return;
  claveVista = "-";
  hoja.conectar(cambiar, avisar);
  fotos.conectar(cambiar, avisar, (id, f, k) => { S.vista = "marcas"; S.sel = f; editar(id, f, k); });
  fotos.iniciar();
  lista.iniciar();
  document.addEventListener("click", clic);
  document.addEventListener("keydown", tecla);
  document.addEventListener("pointerover", mouseTip);
  document.addEventListener("pointerdown", (e) => { const x = conTip(e); if (x) verTip(x, 1300); });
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
