/** Reporte: las tres hojas de Excel tal como van a salir, con los colores de la plantilla. Todo se corrige tocándolo ahí mismo. */
import { DIAS, ESTATUS, S, backups, delMes, dia, diasMes, dow, estatus, falta, feriado, hcorta, horarioSemana, marca, mesDe, nombreX, porZona, puntoDe, referencia, secciones, semana, titulo, tituloMes, visitada, type Persona } from "./datos";
import { notasSemana } from "./exportar";
import { ED, I, campo, editando, esc, llave, puntoDia } from "./vistas";

export const HOJAS = { mes: "Asistencia", bks: "Backups", sem: "Marcas", vis: "Visitas" };
const LETRA = ["D", "L", "K", "M", "J", "V", "S"], TOT = ["", "As", "Au", "In", "Li", "Va"];
/** Letra oscura de cada color de sección (la misma del Excel). */
const TINTA: Record<string, string> = { F6B9A2: "9A3412", "7FD3F0": "0B5C75", FFE24A: "6B5600", CFE8C4: "2F6B2A", C9CACC: "47494B", DCD0F5: "4B3FA0", E3ECEF: "57585A" };
const celP = (a: Persona, t: string) => `<td class="cp"><button data-pto="${a.id}">${esc(t || "Sin punto")}</button></td>`;
const celN = (a: Persona, t: string, ex = "") => `<th scope="row" class="cx" ${ex}><button data-nm="${a.id}">${esc(t)}</button></th>`;
const filas = (lista: Persona[], ref: string, cols: number, f: (a: Persona) => string) => {
  let z = "";
  return porZona(lista, ref).map((x) => (x.zona === z ? "" : `<tr class="z"><th colspan="${cols}"><span>${(z = x.zona)}</span></th></tr>`) + f(x.a)).join("");
};
const cols = (ws: string[]) => `<colgroup>${ws.map((c) => `<col class="${c}">`).join("")}</colgroup>`;
const tabla = (ws: string[], cab: string, cuerpo: string, cl = "") => `<table class="xl ${cl}">${cols(ws)}<thead>${cab}</thead><tbody>${cuerpo}</tbody></table>`;
/** Sección con el color de la plantilla. `fila` devuelve los atributos que hacen editable cada renglón. Con `claves`, el renglón es un comentario: se toca para corregirlo y la X lo borra. */
const seccion = (t: string, color: string, cab: string[], fs: string[][], fila: (i: number) => string, extra = "", gris: boolean[] = [], claves?: string[]) => `<section class="xs" style="--c:#${color};--t:#${TINTA[color]}"><h2>${t}${fs.length ? ` · ${fs.filter((_, i) => !gris[i]).length}` : ""}</h2><table>${cab.length > 1 ? `<thead><tr>${cab.map((x) => `<th>${x}</th>`).join("")}</tr></thead>` : ""}<tbody>${fs.map((f, i) => `<tr ${claves ? `data-com="${esc(claves[i])}"` : fila(i)}${gris[i] ? ' class="gr"' : ""}>${f.map((x, j) => (claves && j === f.length - 1 ? `<td><div class="cm"><span class="tx">${esc(x)}</span><button class="eq" data-h="quitacom:${esc(claves[i])}" aria-label="Eliminar comentario">${I.x}</button></div></td>` : `<td>${esc(x)}</td>`)).join("")}</tr>`).join("")}</tbody></table>${extra}</section>`;

/* ---------- Asistencia del mes: las fijas en una pestaña y las backup en otra, como en el Excel ---------- */
function mes(b: boolean) {
  const ym = mesDe(S.sel), ds = diasMes(ym), lista = delMes(ym), bk = backups(lista);
  const cel = (a: Persona, f: string, t = "") => { const c = estatus(a, f); return `<td class="d${c ? ` s${c}` : ""}${ED.on && ED.id === a.id && ED.f === f ? " sel" : ""}" data-c="${a.id}:${f}:e" title="${dia(f)}${c ? ": " + ESTATUS[c] : ""}">${t}</td>`; };
  const tot = (a: Persona) => [1, 2, 3, 4, 5].map((c) => `<td class="t">${ds.filter((f) => estatus(a, f) === c).length}</td>`).join("");
  const cab = (b: boolean) => `<tr>${b ? '<th colspan="2" class="cx">NOMBRE</th>' : '<th class="cp">PUNTO</th><th class="cx">NOMBRE</th>'}${ds.map((f) => `<th class="${f === S.hoy ? "hoy" : ""}">${dia(f)}</th>`).join("")}${[1, 2, 3, 4, 5].map((c) => `<th class="s${c}" title="${ESTATUS[c]}">${TOT[c]}</th>`).join("")}</tr><tr class="r2">${b ? "" : '<th class="cp"></th>'}<th class="cx"${b ? ' colspan="2"' : ""}>${tituloMes(S.sel).toUpperCase()}</th>${ds.map((f) => `<th>${LETRA[dow(f)]}</th>`).join("")}<th colspan="5">Totales</th></tr>`;
  const w = (c: string) => ["cp", "cn", ...ds.map(() => c), ...Array(5).fill("ct")], ref = referencia(ds);
  const n = secciones(ym), d = (t: string) => `${ym}-${t.split("/")[0].padStart(2, "0")}`;
  /** Tocar un renglón abre lo que lo produce: el día en la tabla, o la fecha de la baja o del ingreso. */
  const toca = (k: string, f: string[], id?: number) => id == null ? "" : k === "baja" || k === "ing" ? `data-alta="${k}:${id}"` : `data-celda="${id}:${d(k === "aus" ? f[3] : f[2])}"`;
  if (b) return bk.length ? tabla(w("cb"), cab(true), bk.map((a) => `<tr ${llave(a, ref)}>${celN(a, a.nombre, 'colspan="2"')}${ds.map((f) => cel(a, f, estatus(a, f) === 1 ? esc(puntoDe(a, f)) : "")).join("")}${tot(a)}</tr>`).join(""), "bk") : '<p class="nada">Sin backups</p>';
  return tabla(w("cd"), cab(false), filas(lista, ref, ds.length + 7, (a) => `<tr ${llave(a, ref)}>${celP(a, puntoDe(a, ref))}${celN(a, nombreX(a))}${ds.map((f) => cel(a, f)).join("")}${tot(a)}</tr>`)) +
    n.filter((s) => s.filas.length && s.clave !== "com").map((s) => seccion(s.titulo, s.color, s.cab, s.filas, (i) => toca(s.clave, s.filas[i], s.ids[i]), "", s.gris)).join("") +
    seccion("Comentarios", "E3ECEF", ["Comentario"], n[n.length - 1].filas, () => "", `<form class="com" id="fcom"><input id="com" autocomplete="off" placeholder="Agregar comentario" aria-label="Agregar comentario"><button class="ic mas" aria-label="Agregar comentario">${I.mas}</button></form>`, [], n[n.length - 1].claves);
}

/* ---------- Marcas de la semana ---------- */
function sem() {
  const s = semana(S.sel), ref = referencia(s), lista = delMes(mesDe(S.sel)), bk = backups(lista), x = notasSemana();
  const cel = (a: Persona, f: string) => {
    const m = marca(a, f), c = estatus(a, f), ed = editando(a, f, "e") || editando(a, f, "s"), fe = feriado(f) ? " fer" : "";
    if (!m && !ed && c) return `<td colspan="2" class="s${c}" data-c="${a.id}:${f}:e">${ESTATUS[c]}</td>`;
    return (["e", "s"] as const).map((k) => { const e = editando(a, f, k), q = falta(a, f, k); return `<td class="${m ? `s${c || 1}` : fe}${q ? ` mal${q === "sin" ? " sm" : ""}` : ""}${e ? " ed" : ""}" data-c="${a.id}:${f}:${k}">${e ? campo(a, f, k) : hcorta(m?.[k]) || (q ? "No marcó" : m ? "—" : "")}</td>`; }).join("");
  };
  const hor = (a: Persona, r = "") => { const h = horarioSemana(a, s[0]); return [h.e, h.s].map((t) => `<td${r}><button data-hor="${a.id}">${hcorta(t) || "—"}</button></td>`).join(""); };
  const cab = (b: boolean) => `<tr>${b ? '<th colspan="2" rowspan="2" class="cx osc">Nombre</th>' : '<th rowspan="2" class="cp osc">Punto</th><th rowspan="2" class="cx osc">Nombre</th>'}<th colspan="2">Horario</th>${s.map((f, i) => `<th colspan="2" class="${feriado(f) ? "fer" : ""}${f === S.hoy ? " hoy" : ""}">${DIAS[i]} ${dia(f)}</th>`).join("")}</tr><tr class="r2">${["", ...s].map((f) => `<th class="${f && feriado(f) ? "fer" : ""}">Entrada</th><th class="${f && feriado(f) ? "fer" : ""}">Salida</th>`).join("")}</tr>`;
  const w = ["cp", "cn", ...Array(16).fill("ch2")];
  return tabla(w, cab(false), filas(lista, ref, 18, (a) => `<tr ${llave(a, ref)}>${celP(a, puntoDe(a, ref))}${celN(a, titulo(a.nombre))}${hor(a)}${s.map((f) => cel(a, f)).join("")}</tr>`)) +
    (bk.length ? `<h2 class="xt">Backups</h2>${tabla(w, cab(true), bk.map((a) => `<tr ${llave(a, ref)}>${celN(a, titulo(a.nombre), 'colspan="2" rowspan="2"')}${hor(a, ' rowspan="2"')}${s.map((f) => `<td colspan="2" class="pp">${puntoDia(a, f)}</td>`).join("")}</tr><tr ${llave(a, ref)}>${s.map((f) => cel(a, f)).join("")}</tr>`).join(""))}` : "") +
    (x.avisos.length ? seccion("Tardías, salidas antes de hora y sin marcar", "F6B9A2", ["Nombre", "Día", "Comentario"], x.avisos.map((n) => [n.n, n.d, n.t]), () => "", "", [], x.avisos.map((n) => n.k)) : "") +
    (x.cambios.length ? seccion("Cambios de la semana", "E3ECEF", ["Cambio"], x.cambios.map((n) => [n.t]), () => "", "", [], x.cambios.map((n) => n.k)) : "");
}

/* ---------- Visitas del mes ---------- */
function vis() {
  const ds = diasMes(mesDe(S.sel)), ref = referencia(ds), lista = delMes(mesDe(S.sel)), bk = backups(lista), lu = (f: string) => (dow(f) === 1 ? " lu" : "");
  const dias = (a: Persona) => ds.map((f) => { const v = visitada(a, f), do_ = dow(f) === 0; return `<td class="d${v ? " si" : do_ ? " s4" : ""}${lu(f)}" data-v="${a.id}:${f}" role="button" aria-pressed="${v}" aria-label="${esc(titulo(a.nombre))}, día ${dia(f)}">${do_ ? "Libre" : a.bk ? esc(puntoDe(a, f)) : ""}</td>`; }).join("") + `<td class="t">${ds.filter((f) => visitada(a, f)).length}</td>`;
  const cab = (b: boolean) => `<tr>${b ? '<th colspan="2" rowspan="2" class="cx osc">Nombre</th>' : '<th rowspan="2" class="cp osc">Punto</th><th rowspan="2" class="cx osc">Nombre</th>'}${ds.map((f) => `<th class="${f === S.hoy ? "hoy" : ""}${lu(f)}">${DIAS[(dow(f) + 6) % 7]}</th>`).join("")}<th rowspan="2" class="osc">Total</th></tr><tr class="r2">${ds.map((f) => `<th class="${lu(f)}">${dia(f)}</th>`).join("")}</tr>`;
  const w = (c: string) => ["cp", "cn", ...ds.map(() => c), "ct"];
  return tabla(w("cv"), cab(false), filas(lista, ref, ds.length + 3, (a) => `<tr ${llave(a, ref)}>${celP(a, puntoDe(a, ref))}${celN(a, titulo(a.nombre))}${dias(a)}</tr>`)) +
    (bk.length ? `<h2 class="xt">Backups</h2>${tabla(w("cb"), cab(true), bk.map((a) => `<tr ${llave(a, ref)}>${celN(a, titulo(a.nombre), 'colspan="2"')}${dias(a)}</tr>`).join(""), "bk")}` : "");
}

export const reporte = () => `<div class="seg hojas" role="tablist">${(Object.keys(HOJAS) as (keyof typeof HOJAS)[]).map((k) => `<button role="tab" data-hoja="${k}" aria-selected="${S.hoja === k}">${HOJAS[k]}</button>`).join("")}</div><div class="lienzo"><img src="/trixo.png" alt="Trixo" width="104" height="52">${{ mes: () => mes(false), bks: () => mes(true), sem, vis }[S.hoja]()}</div>`;
