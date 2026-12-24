/** Pantallas: devuelven HTML a partir de los datos. En la compu, tablas; en el celular, una lista del día elegido. */
import { DIAS, ESTATUS, S, backups, delMes, dia, diasMes, dow, estatus, falta, feriado, hcorta, horarioDia, horarioSemana, marca, MESES, mesDe, nomPunto, norm, persona, porZona, puntoDe, referencia, semana, titulo, tituloMes, visitada, type Persona } from "./datos";
import { reporte } from "./previa";

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const svg = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  mas: svg('<path d="M12 5v14M5 12h14"/>'),
  foto: svg('<path d="M4 8.500h3.500L9 6h6l1.500 2.500H20V19H4z"/><circle cx="12" cy="13.200" r="3.300"/>'),
  basura: svg('<path d="M4 7h16M9 7V4h6v3M6.500 7l.900 13h9.200l.900-13M10 11v5M14 11v5"/>'),
  excel: svg('<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>'),
  fer: svg('<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 9.500h17M8.500 3v4M15.500 3v4"/><path d="m12 11.300 1.050 2.150 2.350.330-1.700 1.650.410 2.350L12 16.660l-2.110 1.120.410-2.350-1.700-1.650 2.350-.330z" fill="currentColor" stroke-width="1"/>'),
  lupa: svg('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>'),
  izq: svg('<path d="m14.500 6-6 6 6 6"/>'),
  baja: svg('<path d="m7 10 5 5 5-5"/>'),
  der: svg('<path d="m9.500 6 6 6-6 6"/>'),
  x: svg('<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>'),
  ok: svg('<path d="m5.500 12.500 4.200 4.200L18.500 8"/>'),
  marcas: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>'),
  visitas: svg('<path d="M12 21s6.500-5.600 6.500-11a6.500 6.500 0 0 0-13 0C5.500 15.400 12 21 12 21z"/><circle cx="12" cy="10" r="2.300"/>'),
  reporte: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
};
export const ancha = () => matchMedia("(min-width: 900px)").matches;
/** Celda que se está escribiendo: persona, fecha y mitad (entrada o salida). */
export const ED = { on: false, id: 0, f: "", k: "e" as "e" | "s", busca: false };

export const llave = (a: Persona, f: string) => `data-q="${esc(norm(a.nombre + " " + puntoDe(a, f)))}" data-fila="${a.id}"`;
/** Quien ya tiene baja no estorba en la semana actual; en las anteriores sí aparece. */
const activas = (fs: string[]) => delMes(mesDe(S.sel)).filter((a) => !(a.baja && a.baja <= S.hoy && fs[fs.length - 1] >= S.hoy));
/** Campo que abre la lista de personas o de puntos (lista.ts). */
export const etiqueta = (modo: string, v: string) => (!v ? "Elegir" : esc(modo === "personas" ? titulo(persona(v).nombre) : nomPunto(v)));
export const elige = (id: string, modo: "personas" | "puntos", v = "", extra = "") => `<button type="button" class="sel${v ? "" : " vacio"}" id="${id}" value="${esc(v)}" data-lista="${modo}" aria-haspopup="listbox" ${extra}><span class="et">${etiqueta(modo, v)}</span>${I.baja}</button>`;
/** Nombre y primer apellido: los dos últimos son los apellidos. */
const corto = (n: string) => { const p = n.split(" "); return p.length < 3 ? p : [p[0], p[p.length - 2]]; };
/** Cómo se ve una persona o un punto en las listas. */
export const fichaPersona = (a: Persona, f = S.hoy) => { const p = puntoDe(a, f); return `<i class="ini">${esc(corto(a.nombre).map((x) => x[0]).join(""))}</i><span class="q"><b>${esc(titulo(a.nombre))}</b><small>${a.bk ? `Backup${p ? `, ${esc(nomPunto(p))}` : ""}` : esc(nomPunto(p) || "Sin punto")}</small></span>`; };
export const fichaPunto = (p: string, f = S.hoy) => {
  const [, m, r] = p.match(/^(MXM|WALMART)\s+(.+)$/) || [, "", p], l = delMes(mesDe(f)).filter((a) => puntoDe(a, f) === p && !(a.baja && a.baja <= f));
  return `<i class="ini ${m ? (m === "MXM" ? "mxm" : "wal") : ""}">${m === "MXM" ? "MXM" : m ? "WM" : esc(p[0])}</i><span class="q"><b>${esc(nomPunto(r))}</b><small>${l.length ? esc(l.slice(0, 2).map((a) => titulo(corto(a.nombre).join(" "))).join(", ")) + (l.length > 2 ? ` y ${l.length - 2} más` : "") : "Sin asesora"}</small></span>`;
};
export const puntoDia = (a: Persona, f: string) => { const p = puntoDe(a, f); return `<button type="button" class="pd${p ? "" : " vacio"}" value="${esc(p)}" data-lista="puntos" data-vacio data-f="${f}" data-pd="${a.id}:${f}" aria-haspopup="listbox" aria-label="Punto de ${esc(titulo(a.nombre))}, día ${dia(f)}: ${esc(p ? nomPunto(p) : "sin punto")}"><span class="et">${esc(p ? nomPunto(p) : "Punto")}</span></button>`; };
const quien = (a: Persona, f: string) => {
  const p = puntoDe(a, f);
  return `<button class="nom" data-nm="${a.id}">${esc(titulo(a.nombre))}</button>${!a.bk ? `<button class="pto" data-pto="${a.id}">${p ? esc(nomPunto(p)) : "Sin punto"}</button>` : ""}`;
};

/* ---------- Encabezado ---------- */
const periodo = () => {
  const mensual = (S.vista === "reporte" && S.hoja !== "sem") || S.vista === "visitas", s = semana(S.sel);
  const t = mensual ? (ancha() ? tituloMes(S.sel) : `${tituloMes(S.sel).slice(0, 3)} ${S.sel.slice(0, 4)}`) : `${dia(s[0])} – ${dia(s[6])} ${MESES[+s[6].slice(5, 7) - 1].slice(0, 3).toLowerCase()}`;
  return `<div class="per"><button data-mover="-1" aria-label="Anterior">${I.izq}</button><label><span>${t}</span><input type="date" id="irfecha" value="${S.sel}" aria-label="Ir a una fecha"></label><button data-mover="1" aria-label="Siguiente">${I.der}</button></div>`;
};
const cabecera = () => `<header class="cab"><img class="logo" src="/trixo.png" alt="Trixo" width="76" height="38">
  <nav aria-label="Secciones">${(["marcas", "visitas", "reporte"] as const).map((v) => `<button data-ir="${v}" ${S.vista === v ? 'aria-current="page"' : ""}>${I[v]}<span>${v[0].toUpperCase() + v.slice(1)}</span></button>`).join("")}</nav>
  ${periodo()}
  <label class="bus">${I.lupa}<input id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Buscar punto o persona" aria-label="Buscar punto o persona" value="${esc(S.q)}"></label>
  <div class="acc"><button class="ic cel" data-act="fotos" data-n="${S.fotos || ""}" data-tip="Subir fotos" aria-label="Subir fotos de marcas">${I.foto}</button><button class="ic azul" data-act="excel" data-tip="Descargar Excel" aria-label="Descargar los 3 Excel">${I.excel}</button><button class="ic amar" data-act="feriados" data-tip="Feriados" aria-label="Feriados">${I.fer}</button><button class="ic basura" data-act="basura" data-tip="Eliminar" aria-label="Eliminar">${I.basura}</button><button class="ic mas" data-act="agregar" data-tip="Agregar" aria-label="Agregar">${I.mas}</button></div>
</header>`;
const tira = () => `<div class="tira" role="tablist" aria-label="Día">${semana(S.sel).map((f, i) => `<button role="tab" data-dia="${f}" aria-selected="${f === S.sel}" class="${f === S.hoy ? "hoy" : ""}${feriado(f) ? " fer" : ""}"><small>${DIAS[i]}</small>${dia(f)}</button>`).join("")}</div>`;

/* ---------- Marcas ---------- */
export const editando = (a: Persona, f: string, k: string) => ED.on && ED.id === a.id && ED.f === f && ED.k === k;
/** Guía de la hora: la del horario de esa persona ese día, escrita como se teclea (900, 600). */
export const guia = (a: Persona, f: string, k: "e" | "s") => hcorta(horarioDia(a, f)[k]).replace(":", "");
export const campo = (a: Persona, f: string, k: "e" | "s") => `<input id="hora" class="hora" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="5" placeholder="${guia(a, f, k)}" value="${hcorta(marca(a, f)?.[k])}" aria-label="${k === "e" ? "Entrada" : "Salida"} de ${esc(titulo(a.nombre))}">`;
/** Una mitad del día (entrada o salida). Con estatus, el día completo es un solo bloque de color. */
const dia1 = (a: Persona, f: string, tag: "td" | "button") => {
  const m = marca(a, f), c = estatus(a, f), ed = editando(a, f, "e") || editando(a, f, "s");
  const span = tag === "td" ? ' colspan="2"' : "", extra = `${f === S.hoy ? " hoy" : ""}${feriado(f) ? " fer" : ""}`;
  if (!m && !ed && c && c > 0) return `<${tag}${span} class="c st s${c}${extra}" data-c="${a.id}:${f}:e" tabindex="0"><span>${ESTATUS[c]}</span></${tag}>`;
  const esp = a.hx?.[f] ? " esp" : "";
  return (["e", "s"] as const).map((k) => {
    const e = editando(a, f, k), h = hcorta(m?.[k]), mal = falta(a, f, k);
    const t = e && tag === "button" ? "div" : tag;
    return `<${t} class="c ${k}${e ? " ed" : ""}${mal ? " mal" : ""}${h ? "" : ` vacia${mal ? " sm" : ""}`}${esp}${extra}" data-c="${a.id}:${f}:${k}" ${mal || esp ? `title="Horario: ${hcorta(horarioDia(a, f)[k])}"` : ""}>${e ? campo(a, f, k) : h || (tag === "button" ? `<span>${mal ? "No marcó" : k === "e" ? "Entrada" : "Salida"}<small>${guia(a, f, k)}</small></span>` : mal ? "No marcó" : "")}</${t}>`;
  }).join("");
};
const grupos = (lista: Persona[], ref: string, fila: (a: Persona) => string, zona: (t: string) => string) => {
  let z = "";
  const b = backups(lista);
  return porZona(lista, ref).map((x) => { const t = x.zona !== z ? zona((z = x.zona)) : ""; return t + fila(x.a); }).join("") + (b.length ? zona("Backups") + b.map(fila).join("") : "");
};
function marcas() {
  const s = semana(S.sel), ref = referencia(s), lista = activas(s);
  if (!ancha()) return `${tira()}<div class="lista">${grupos(lista, S.sel, (a) => `<div class="fp" ${llave(a, S.sel)}><div class="q">${quien(a, S.sel)}${a.bk ? puntoDia(a, S.sel) : ""}</div><div class="h">${dia1(a, S.sel, "button")}</div></div>`, (t) => `<h2 class="z">${t}</h2>`)}</div>`;
  const fila = (a: Persona) => {
    const h = horarioSemana(a, s[0]), r = a.bk ? ' rowspan="2"' : "";
    return `<tr ${llave(a, ref)}><th scope="row"${r}>${quien(a, ref)}</th><td class="hr"${r}><button data-hor="${a.id}">${h.e ? `${hcorta(h.e)}–${hcorta(h.s)}` : "Horario"}</button></td>${s.map((f) => dia1(a, f, "td")).join("")}</tr>${a.bk ? `<tr class="b2" ${llave(a, ref)}>${s.map((f) => `<td colspan="2" class="${f === S.hoy ? "hoy" : ""}">${puntoDia(a, f)}</td>`).join("")}</tr>` : ""}`;
  };
  return `<div class="tw"><table class="sem"><colgroup><col class="cn"><col class="ch">${"<col><col>".repeat(7)}</colgroup><thead><tr><th></th><th class="hr">Horario</th>${s.map((f, i) => `<th colspan="2" class="${f === S.hoy ? "hoy" : ""}${feriado(f) ? " fer" : ""}">${DIAS[i]} <b>${dia(f)}</b><small><span>Entra</span><span>Sale</span></small></th>`).join("")}</tr></thead><tbody>${grupos(lista, ref, fila, (t) => `<tr class="z"><th colspan="16">${t}</th></tr>`)}</tbody></table></div>`;
}

/* ---------- Visitas: el mes completo, en compu y celular; tocar = visitado ---------- */
function visitas() {
  const ds = diasMes(mesDe(S.sel)), ref = referencia(ds), lista = activas(ds);
  const cl = (f: string) => `${dow(f) === 1 ? " lu" : ""}${dow(f) === 0 ? " do" : ""}${f === S.hoy ? " hoy" : ""}`;
  return `<div class="tw"><table class="mes vis" style="--n:${ds.length}"><colgroup><col class="cn">${ds.map(() => '<col class="cd">').join("")}</colgroup><thead><tr><th></th>${ds.map((f) => `<th class="${cl(f)}"><small>${DIAS[(dow(f) + 6) % 7][0]}</small>${dia(f)}</th>`).join("")}</tr></thead><tbody>${grupos(lista, ref, (a) => `<tr ${llave(a, ref)}><th scope="row">${quien(a, ref)}</th>${ds.map((f) => `<td class="${cl(f)}"><button data-v="${a.id}:${f}" aria-pressed="${visitada(a, f)}" aria-label="${esc(titulo(a.nombre))}, día ${dia(f)}" title="${esc(a.bk ? puntoDe(a, f) : "")}">${I.ok}</button></td>`).join("")}</tr>`, (t) => `<tr class="z"><th colspan="${ds.length + 1}"><span>${t}</span></th></tr>`)}</tbody></table></div>`;
}

export const pantalla = () => `${cabecera()}<main id="main" class="v-${S.vista}">${{ marcas, visitas, reporte }[S.vista]()}<p class="nada" id="nada" hidden>Sin resultados</p></main>`;

/** Muestra solo lo que coincide con la búsqueda y resalta la primera, que es la que abre Enter. */
export function filtrar() {
  const pal = norm(S.q).split(/\s+/).filter(Boolean);
  let primera = "";
  document.querySelectorAll<HTMLElement>("[data-q]").forEach((el) => {
    const si = pal.every((w) => el.dataset.q!.includes(w));
    el.hidden = !si;
    if (si && pal.length && !primera) primera = el.dataset.fila!;
    el.classList.toggle("pri", si && !!primera && el.dataset.fila === primera);
  });
  document.querySelectorAll<HTMLElement>("main .z").forEach((z) => { let n = z.nextElementSibling as HTMLElement | null, hay = false; while (n && !n.classList.contains("z")) { if (!n.hidden) hay = true; n = n.nextElementSibling as HTMLElement | null; } z.hidden = !hay; });
  const nada = document.getElementById("nada");
  if (nada) nada.hidden = !!primera || !pal.length;
  return primera;
}
