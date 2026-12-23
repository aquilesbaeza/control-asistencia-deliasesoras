/** Hojas: mover, editar, baja, agregar, eliminar, horario y feriados. En el celular suben desde abajo; en la compu van al centro. */
import { DIAS, S, agregar, alternarBackup, cambiarIngreso, corregirPunto, corta, darBaja, diasMes, dow, eliminarPunto, hcorta, horarioDia, horarioSemana, leerHora, libreDe, limpio, lunes, mas, mas9, mesDe, motivoBaja, mover, norm, notas, persona, ponHorario, ponHorarioDia, ponLibre, ponPuntoDia, programado, puntoDe, puntos, puntosAnteriores, quitarBaja, quitarProgramado, renombrar, renombrarPunto, tituloMes, titulo, usarPunto } from "./datos";
import { I, esc } from "./vistas";

export interface Hoja { t: string; id?: number; p?: string; f?: string; tab?: "per" | "pto"; q?: string }
let H: Hoja | null = null;
export const hojaAbierta = () => !!H;
const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const N = (id: number) => esc(titulo(persona(id).nombre));

/** Lo conecta app.ts: aplica un cambio, repinta, guarda y ofrece Deshacer. */
let cambiar: (msg: string, fn: () => void) => void, avisar: (t: string) => void;
export const conectar = (c: typeof cambiar, a: typeof avisar) => { cambiar = c; avisar = a; };

const btn = (k: string, t: string, cl = "") => `<button class="b ${cl}" data-h="${k}">${t}</button>`;
const ok = (k: string, t = "Guardar", cl = "pri") => `<button class="b ${cl} ancho" type="submit" data-ok="${k}">${t}</button>`;
const texto = (id: string, lab: string, v = "", ex = "") => `<label class="f"><span>${lab}</span><input id="${id}" autocomplete="off" value="${esc(v)}" ${ex}></label>`;
const eligePunto = (id: string, lab: string, v = "") => `<label class="f"><span>${lab}</span><select id="${id}" data-np><option value="">Elegir</option>${puntos().map((p) => `<option ${p === v ? "selected" : ""}>${esc(p)}</option>`).join("")}<option value="__nuevo">+ Punto nuevo</option></select></label><input id="${id}n" class="suelto" hidden placeholder="Nombre del punto" aria-label="Nombre del punto nuevo" autocomplete="off">`;
const existente = (t: string) => { const v = limpio(t); return puntos().find((p) => norm(p) === norm(v)) || v; };
const leePunto = (id: string) => { const v = $<HTMLSelectElement>(id).value; return v === "__nuevo" ? existente($(id + "n").value) : v; };
const opcion = (n: string, v: string | number, t: string, on: boolean) => `<label><input type="radio" name="${n}" value="${v}" ${on ? "checked" : ""}><span>${t}</span></label>`;
const elegido = (n: string) => document.querySelector<HTMLInputElement>(`#hoja [name="${n}"]:checked`)?.value;
const pestanas = (t: string, per: boolean) => `<div class="seg">${opcion("tab", "per", "Persona", per)}${opcion("tab", "pto", "Punto", !per)}</div>`.replace("<div", `<div data-tabs="${t}"`);

function lista() {
  const per = H!.tab !== "pto", pal = norm(H!.q || "").split(/\s+/).filter(Boolean), va = (t: string) => pal.every((w) => norm(t).includes(w));
  const fila = (k: string, t: string, sub = "") => `<div class="lq"><span><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span><button class="eq" data-h="${esc(k)}" aria-label="Eliminar ${esc(t)}">${I.x}</button></div>`;
  const todos = S.datos.asesoras.filter((a) => va(a.nombre + " " + a.punto)).sort((x, y) => x.nombre.localeCompare(y.nombre));
  const fuera = per ? todos.filter((a) => a.oculta || a.baja).map((a) => [`recper:${a.id}`, titulo(a.nombre)]) : Object.keys(S.datos.puntosX || {}).filter(va).map((p) => [`recpto:${p}`, p]);
  return (per ? todos.filter((a) => !a.oculta && !a.baja).map((a) => fila(`baja:${a.id}`, titulo(a.nombre), a.bk ? "Backup" : a.punto || "Sin punto")) : puntos().filter(va).map((p) => fila(`elipto:${p}`, p))).join("") +
    (fuera.length ? `<details><summary>Recuperar (${fuera.length})</summary>${fuera.map(([k, t]) => `<button class="lq rec" data-h="${esc(k)}"><b>${esc(t)}</b><em>Recuperar</em></button>`).join("")}</details>` : "");
}

const cuerpos: Record<string, () => [string, string]> = {
  persona() {
    const a = persona(H!.id!), pr = programado(a);
    return [N(a.id), `${pr ? `<div class="prog"><span>${corta(pr.d)} → ${esc(pr.p || "Sin punto")}</span><button class="eq" data-h="quitaprog" aria-label="Quitar cambio">${I.x}</button></div>` : ""}<div class="ops">${a.baja ? btn("recbaja", "Recuperar") + btn("ocultar", "Eliminar", "rojo") : `${a.bk ? "" : btn("ir:mover", "Mover")}${btn("ir:editar", "Editar")}${btn("ir:horario", "Horario")}${btn(`baja:${a.id}`, "Baja", "rojo")}`}</div>`];
  },
  punto: () => [esc(H!.p), `<div class="ops">${btn("ir:mover", "Mover")}${btn("ir:renpto", "Editar")}${btn(`elipto:${H!.p}`, "Eliminar", "rojo")}</div>`],
  mover() {
    const a = persona(H!.id!), pr = programado(a), lu = mas(lunes(S.hoy), 7);
    return [N(a.id), `${eligePunto("mp", "Mover a", pr?.p)}<div class="seg">${opcion("cu", "hoy", "Hoy", !pr)}${opcion("cu", lu, `Lunes ${corta(lu)}`, false)}${opcion("cu", "otra", "Fecha", !!pr)}</div><input id="mf" class="suelto" type="date" aria-label="Fecha" value="${pr?.d || S.hoy}" ${pr ? "" : "hidden"}>${ok("mover")}`];
  },
  editar() {
    const a = persona(H!.id!), ant = puntosAnteriores(a);
    return ["Editar", `${texto("rn", "Nombre", titulo(a.nombre))}${a.bk ? "" : eligePunto("ep", "Punto", puntoDe(a, S.hoy))}${ant.length ? `<div class="ant">${ant.map((p) => `<button type="button" data-ant="${esc(p)}" aria-pressed="false">${esc(p)}${I.x}</button>`).join("")}</div>` : ""}<label class="sw"><span>Backup</span><input id="eb" type="checkbox" role="switch" ${a.bk ? "checked" : ""}></label>${ok("editar")}`];
  },
  renpto: () => ["Editar punto", texto("rn", "Nombre", H!.p) + ok("renpto")],
  ptodia: () => ["Punto nuevo", texto("rn", "Nombre") + ok("ptodia")],
  baja: () => [N(H!.id!), `${texto("fi", "Fecha de la baja", persona(H!.id!).baja, 'type="date"')}${texto("rn", "Motivo", motivoBaja(persona(H!.id!)))}${ok("baja")}`],
  ingreso: () => [N(H!.id!), texto("fi", "Fecha de ingreso", persona(H!.id!).ingreso, 'type="date"') + ok("ingreso")],
  comentario: () => ["Comentario", `${texto("rn", "Texto", H!.p)}<div class="ops">${btn(`quitacom:${H!.f}`, "Eliminar", "rojo")}<button class="b pri" type="submit" data-ok="comentario">Guardar</button></div>`],
  horario() {
    const a = persona(H!.id!), f = lunes(S.sel), h = horarioSemana(a, f), w = libreDe(a, f);
    return [N(a.id), `<div class="dos">${texto("he", "Entrada", hcorta(h.e), 'inputmode="numeric" placeholder="10:00"')}${texto("hs", "Salida", hcorta(h.s), 'inputmode="numeric" placeholder="7:00"')}</div><fieldset class="f"><legend>Día libre</legend><div class="seg siete">${DIAS.map((d, i) => opcion("li", (i + 1) % 7, d, (i + 1) % 7 === w)).join("")}</div></fieldset>${ok("horario", `Guardar desde el ${corta(f)}`)}`];
  },
  hordia() {
    const a = persona(H!.id!), h = horarioDia(a, H!.f!);
    return [`${N(a.id)}, ${corta(H!.f!)}`, `<div class="dos">${texto("he", "Entrada", hcorta(h.e), 'inputmode="numeric" placeholder="10:00"')}${texto("hs", "Salida", hcorta(h.s), 'inputmode="numeric" placeholder="7:00"')}</div>${ok("hordia", "Guardar solo este día")}${a.hx?.[H!.f!] ? btn("quitahd", "Quitar horario especial", "ancho") : ""}`];
  },
  agregar: () => ["Agregar", pestanas("agregar", H!.tab !== "pto") + (H!.tab === "pto" ? texto("rn", "Punto") + ok("nuevopto", "Agregar", "verde") : `${texto("rn", "Nombre completo")}${eligePunto("ep", "Punto")}${texto("fi", "Ingreso", S.hoy, 'type="date"')}<label class="sw"><span>Backup</span><input id="eb" type="checkbox" role="switch"></label>${ok("nuevaper", "Agregar", "verde")}`)],
  basura: () => ["Eliminar", `${pestanas("basura", H!.tab !== "pto")}<input id="bq" class="suelto" type="search" autocomplete="off" placeholder="Buscar" aria-label="Buscar" value="${esc(H!.q || "")}"><div id="res">${lista()}</div>`],
  feriados() {
    const ds = diasMes(mesDe(S.sel)), fs = notas(mesDe(S.sel)).feriados;
    return [`Feriados, ${tituloMes(S.sel).toLowerCase()}`, `<div class="cal">${DIAS.map((d) => `<small>${d[0]}</small>`).join("")}${"<i></i>".repeat((dow(ds[0]) + 6) % 7)}${ds.map((_, i) => `<button type="button" data-h="fer:${i + 1}" aria-pressed="${fs.includes(i + 1)}">${i + 1}</button>`).join("")}</div>`];
  },
};

export function pintarHoja() {
  const el = $<HTMLElement>("hoja"), velo = $<HTMLElement>("velo");
  el.classList.toggle("on", !!H);
  velo.classList.toggle("on", !!H);
  el.inert = !H;
  if (!H) return;
  const [t, c] = cuerpos[H.t]();
  el.className = `on h-${H.t}`;
  el.innerHTML = `<header><h2>${t}</h2><button class="ic" data-h="cerrar" aria-label="Cerrar">${I.x}</button></header><form novalidate>${c}</form>`;
}
let origen: Element | null = null;
export function abrir(h: Hoja) {
  if (!H) origen = document.activeElement;
  H = h;
  pintarHoja();
  $<HTMLElement>("hoja").scrollTop = 0;
  // Con teclado físico, el cursor queda listo; en el celular no se abre el teclado sin pedirlo.
  if (matchMedia("(hover: hover)").matches) document.querySelector<HTMLElement>("#hoja form input:not([type=radio]):not([type=date]):not([hidden]), #hoja form select, #hoja .ops button")?.focus();
}
export function cerrar() { H = null; pintarHoja(); if (origen?.isConnected) (origen as HTMLElement).focus(); }
const listo = (msg: string, fn: () => void) => { H = null; cambiar(msg, fn); pintarHoja(); };
/** En la lista del basurero se puede seguir eliminando sin que se cierre. */
const sigue = (msg: string, fn: () => void) => { if (H?.t !== "basura") return listo(msg, fn); const y = $<HTMLElement>("hoja").scrollTop; cambiar(msg, fn); $("res").innerHTML = lista(); $<HTMLElement>("hoja").scrollTop = y; };

export function accion(x: string) {
  const i = x.indexOf(":"), k = i < 0 ? x : x.slice(0, i), v = i < 0 ? "" : x.slice(i + 1), a = H?.id != null ? persona(H.id) : null;
  switch (k) {
    case "cerrar": return cerrar();
    case "ir": return abrir({ ...H!, t: v });
    case "baja": { const q = persona(v); return sigue(`Baja: ${titulo(q.nombre)}`, () => darBaja(q, S.hoy)); }
    case "elipto": return sigue(`Eliminado: ${v}`, () => eliminarPunto(v));
    case "recper": { const q = persona(v); return sigue(`Recuperada: ${titulo(q.nombre)}`, () => { delete q.oculta; quitarBaja(q); }); }
    case "recpto": return sigue(`Recuperado: ${v}`, () => usarPunto(v));
    case "recbaja": return listo(`Recuperada: ${titulo(a!.nombre)}`, () => quitarBaja(a!));
    case "ocultar": return listo(`Eliminada: ${titulo(a!.nombre)}`, () => { a!.oculta = true; });
    case "quitaprog": return listo("Cambio quitado", () => quitarProgramado(a!));
    case "quitahd": return listo("Horario de la semana", () => ponHorarioDia(a!, H!.f!, null));
    case "quitacom": return listo("Comentario eliminado", () => { notas(mesDe(S.sel)).coms.splice(+v, 1); });
    case "fer": { const l = notas(mesDe(S.sel)).feriados, d = +v, j = l.indexOf(d); if (j < 0) { l.push(d); l.sort((p, q) => p - q); } else l.splice(j, 1); cambiar("", () => {}); document.querySelector(`#hoja [data-h="fer:${d}"]`)?.setAttribute("aria-pressed", String(j < 0)); return; }
  }
}

/** Marca el campo que falta y pone el cursor ahí. */
const falta = (id: string, msg: string) => { const el = $(id); el.classList.add("mal"); el.focus(); el.addEventListener("input", () => el.classList.remove("mal"), { once: true }); avisar(msg); };
const repetida = (n: string, yo?: number) => S.datos.asesoras.some((q) => q.id !== yo && !q.oculta && norm(q.nombre) === norm(n));
const horas = (): { e: string; s: string } | null => {
  const e = $("he").value.trim() ? leerHora($("he").value, "e") : "", s = $("hs").value.trim() ? leerHora($("hs").value, "s") : "";
  if (e === null) { falta("he", "Hora no válida"); return null; }
  if (s === null) { falta("hs", "Hora no válida"); return null; }
  return { e, s: s || (e ? mas9(e) : "") };
};
export function confirmar(k: string) {
  const h = H!, a = h.id != null ? persona(h.id) : null, val = (id: string) => limpio($(id).value);
  switch (k) {
    case "mover": {
      const p = leePunto("mp"), c = elegido("cu"), f = c === "hoy" ? S.hoy : c === "otra" ? $("mf").value : c!;
      if (!p) return falta($("mpn").hidden ? "mp" : "mpn", "Elige el punto");
      if (!f) return falta("mf", "Elige la fecha");
      return listo(`${titulo(a!.nombre)} → ${p}${f === S.hoy ? "" : `, ${corta(f)}`}`, () => mover(a!, p, f));
    }
    case "editar": {
      const n = val("rn"), bk = $("eb").checked, p = a!.bk ? "" : leePunto("ep"), fuera = [...document.querySelectorAll<HTMLElement>('#hoja [data-ant][aria-pressed="true"]')].map((b) => b.dataset.ant!);
      if (!n) return falta("rn", "Escribe el nombre");
      if (repetida(n, a!.id)) return falta("rn", "Ese nombre ya existe");
      return listo("Guardado", () => { if (n !== a!.nombre) renombrar(a!, n); if (p && (fuera.length || p !== puntoDe(a!, S.hoy))) corregirPunto(a!, p, fuera); if (bk !== !!a!.bk) alternarBackup(a!); });
    }
    case "renpto": { const n0 = val("rn"); if (!n0) return falta("rn", "Escribe el nombre"); const n = puntos().find((q) => q !== h.p && norm(q) === norm(n0)) || n0; return n === h.p ? cerrar() : listo("Guardado", () => renombrarPunto(h.p!, n)); }
    case "ptodia": { const p = existente($("rn").value); return p ? listo("Guardado", () => ponPuntoDia(a!, h.f!, p)) : falta("rn", "Escribe el punto"); }
    case "baja": { const f = $("fi").value, m = $("rn").value.trim(); return f ? listo("Guardado", () => darBaja(a!, f, m)) : falta("fi", "Elige la fecha"); }
    case "ingreso": { const f = $("fi").value; return f ? listo("Guardado", () => cambiarIngreso(a!, f)) : falta("fi", "Elige la fecha"); }
    case "comentario": { const t = $("rn").value.trim(); return t ? listo("Guardado", () => { notas(mesDe(S.sel)).coms[+h.f!] = t; }) : falta("rn", "Escribe el comentario"); }
    case "horario": { const x = horas(); if (!x) return; const w = Number(elegido("li")), f = lunes(S.sel); return listo("Guardado", () => { const q = horarioSemana(a!, f); if (q.e !== x.e || q.s !== x.s) ponHorario(a!, f, x.e, x.s); ponLibre(a!, f, w); }); }
    case "hordia": { const x = horas(); return x ? listo("Guardado", () => ponHorarioDia(a!, h.f!, x)) : undefined; }
    case "nuevopto": { const p = val("rn"); if (!p) return falta("rn", "Escribe el punto"); if (puntos().some((q) => norm(q) === norm(p))) return falta("rn", "Ese punto ya existe"); return listo(`Agregado: ${p}`, () => usarPunto(p)); }
    case "nuevaper": {
      const n = val("rn"), p = leePunto("ep"), f = $("fi").value, bk = $("eb").checked;
      if (!n) return falta("rn", "Escribe el nombre");
      if (repetida(n)) return falta("rn", "Ese nombre ya existe");
      if (!f) return falta("fi", "Elige la fecha");
      return listo(`Agregada: ${titulo(n)}`, () => agregar(n, p, f, bk));
    }
  }
}
export function cambioEnHoja(t: HTMLInputElement | HTMLSelectElement) {
  if ("np" in t.dataset) { const n = $(t.id + "n"); n.hidden = t.value !== "__nuevo"; if (!n.hidden) n.focus(); }
  else if (t.name === "cu") $("mf").hidden = t.value !== "otra";
  else if (t.name === "tab") abrir({ t: H!.t, tab: t.value as "per" | "pto" });
  else if (t.id === "he" && !$("hs").value) { const e = leerHora(t.value, "e"); if (e) $("hs").value = hcorta(mas9(e)); }
}
export const buscarEnHoja = (q: string) => { H!.q = q; $("res").innerHTML = lista(); };
