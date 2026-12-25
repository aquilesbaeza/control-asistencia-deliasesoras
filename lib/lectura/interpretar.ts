/** De los renglones leídos en la foto a quién, qué día y a qué hora. Lo que no se ve claro queda vacío para que Nuria lo complete. */
import type { Renglon } from "./trabajador";

export interface Asesora { id: number; nombre: string; bk?: boolean }
export interface Lectura {
  id: number | null;
  /** Nombres parecidos, del más al menos probable. */
  parecidas: number[];
  fecha: string | null;
  /** 24 horas. */
  hora: string | null;
  k: "e" | "s" | null;
  /** Lo que se leyó a medias: se muestra puesto y Nuria lo confirma. */
  dudas: Duda[];
}
export type Duda = "nombre" | "hora" | "día";

const letras = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
/** Parecido entre dos palabras, de 0 a 1. */
function parecido(a: string, b: string) {
  if (a === b) return 1;
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return 1 - p[b.length] / Math.max(a.length, b.length);
}

/* ---------- Nombre ---------- */
/** Palabras del gafete, el reloj y la tienda que no son nombres. */
const RUIDO = new Set("DELIASESORA DELIASESORAS ASESORA TRIXO ESTO ES EL LUGAR SALIDA ENTRADA TAREAS ASIGNADAS REGISTRAR AJUSTES VACACIONES WORKFORCE SOFTWARE COMPANY WFS SALDO WALMART MASXMENOS MENOS MAXI PALI LUNES MARTES MIERCOLES JUEVES VIERNES SABADO DOMINGO ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SETIEMBRE SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE".split(" "));
const CORTAS = new Set(["DE", "DEL", "LA", "LAS", "LOS", "Y"]);
function nombres(rs: Renglon[], lista: Asesora[]) {
  const leidas = rs.flatMap((r) => letras(r.t).split(" ")).filter((t) => t.length > 2 && !RUIDO.has(t));
  return lista.map((a) => {
    const partes = letras(a.nombre).split(" ").filter((t) => !CORTAS.has(t)), libres = [...leidas];
    let peso = 0, n = 0, peor = 1;
    for (const p of partes) {
      let m = 0, i = -1, pega = false;
      libres.forEach((l, j) => {
        // Dos palabras leídas juntas ("ROJASCAMPOS") o una cortada en el borde ("AINA") o tapada al final ("BARBERI").
        const junta = p.length > 3 && l.length > p.length && l.includes(p), v = Math.max(parecido(l, p), junta ? 0.95 : l.length > 3 && p.includes(l) ? (l.length / p.length) * 0.95 : 0, l.length > 5 && p.length > 5 && l.slice(0, 6) === p.slice(0, 6) ? 0.72 : 0);
        if (v > m) { m = v; i = j; pega = junta; }
      });
      if (m < 0.65) continue;
      peso += m * p.length; n++; peor = Math.min(peor, m);
      if (pega) libres[i] = libres[i].replace(p, ""); else libres.splice(i, 1);
    }
    return { id: a.id, n, peor, v: peso / partes.join("").length };
  }).filter((x) => x.n).sort((x, y) => y.v - x.v);
}

/* ---------- Fecha ---------- */
const MESES = ["ENERO JANUARY", "FEBRERO FEBRUARY", "MARZO MARCH", "ABRIL APRIL", "MAYO MAY", "JUNIO JUNE", "JULIO JULY", "AGOSTO AUGUST", "SETIEMBRE SEPTIEMBRE SEPTEMBER", "OCTUBRE OCTOBER", "NOVIEMBRE NOVEMBER", "DICIEMBRE DECEMBER"].map((m) => m.split(" "));
const armar = (a: number, m: number, d: number) => { const f = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, x = new Date(f + "T00:00:00Z"); return !isNaN(+x) && x.toISOString().slice(0, 10) === f ? f : null; };
const SEMANA = ["DOMINGO SUNDAY", "LUNES MONDAY", "MARTES TUESDAY", "MIERCOLES WEDNESDAY", "JUEVES THURSDAY", "VIERNES FRIDAY", "SABADO SATURDAY"].map((x) => x.split(" "));
/** El día de la semana delata un número mal leído: "Jueves, Diciembre 2" cortado es el jueves 24. */
function cuadrar(f: string | null, d: string, t: string, hoy: string): { f: string | null; duda: boolean } {
  let s = -1, v = 0.74;
  for (const w of letras(t).split(" ")) if (w.length > 4) SEMANA.forEach((ns, q) => ns.forEach((x) => { const p = parecido(w, x); if (p > v) { v = p; s = q; } }));
  if (s < 0 || (f && new Date(f + "T00:00:00Z").getUTCDay() === s)) return { f, duda: false };
  const cerca = [...Array(35).keys()].map((i) => new Date(Date.parse(hoy + "T00:00:00Z") - i * 864e5)).filter((x) => x.getUTCDay() === s).map((x) => x.toISOString().slice(0, 10));
  const mes = f?.slice(5, 7), van = cerca.filter((x) => { const n = String(+x.slice(8)); return (!mes || x.slice(5, 7) === mes) && (n.startsWith(d) || (n.length === 2 && d.length === 2 && [...n].filter((c, i) => c !== d[i]).length === 1)); });
  return van.length === 1 ? { f: van[0], duda: true } : { f, duda: true };
}
function fecha(rs: Renglon[], hoy: string): { f: string | null; duda: boolean } {
  const anio = +hoy.slice(0, 4), ok = (f: string | null) => ({ f, duda: false });
  for (const { t } of rs) {
    const n = t.match(/(?<!\d)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/), i = t.match(/(?<!\d)(20\d\d)[/.-](\d{1,2})[/.-](\d{1,2})(?!\d)/);
    const f = i ? armar(+i[1], +i[2], +i[3]) : n ? armar(+n[3] % 100 + 2000, +n[2], +n[1]) : null;
    if (f) return ok(f);
    let mes = 0, v = 0.74;
    for (const w of letras(t).split(" ")) if (w.length > 2) MESES.forEach((ns, q) => ns.forEach((x) => { const s = parecido(w, x); if (s > v) { v = s; mes = q + 1; } }));
    // El nombre del mes puede venir pegado al día: "Diciembre21,2026".
    const nums = (t.match(/\d+/g) || []).flatMap((x) => (/^\d{1,2}20\d\d$/.test(x) ? [x.slice(0, -4), x.slice(-4)] : [x]));
    const d = nums.find((x) => x.length < 3 && +x > 0 && +x < 32), a = nums.find((x) => /^20\d\d$/.test(x));
    if (mes && d) return cuadrar(armar(a && +a <= anio && +a >= anio - 1 ? +a : anio, mes, +d), d, t, hoy);
  }
  return ok(null);
}

/* ---------- Hora ---------- */
interface Vista { m: number; ap: "A" | "P" | null; alto: number }
function horas(rs: Renglon[]): Vista[] {
  return rs.flatMap((r) => {
    const t = r.t.toUpperCase(), m = t.match(/(?<![\d:;.])([01]?\d|2[0-3])\s?[:;.]\s?([0-5]\d)(?!\d|[/.-]\d)/) || t.match(/(?<!\d)([01]?\d)([0-5]\d)(?=\s?[AP]\.?\s?M)/);
    if (!m) return [];
    const alLado = rs.filter((q) => q !== r && Math.abs(q.y - r.y) < r.h && q.x > r.x && q.x - r.x < r.w * 1.6).map((q) => q.t).join(" ").toUpperCase();
    const ap = (t.slice(m.index! + m[0].length) + " " + alLado).match(/^[\s:\d(]*([AP])\s?\.?\s?M\b/);
    return [{ m: +m[1] * 60 + +m[2], ap: (ap?.[1] as "A" | "P") ?? null, alto: r.h }];
  }).sort((a, b) => +!!b.ap - +!!a.ap || b.alto - a.alto);
}
const mins = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);

export function interpretar(rs: Renglon[], lista: Asesora[], hoy: string, horario: (id: number, f: string) => { e: string; s: string }): Lectura {
  const ns = nombres(rs, lista), [a, b] = ns, dif = a ? a.v - (b?.v ?? 0) : 0;
  const seguro = !!a && ((a.v >= 0.8 && dif >= 0.12) || (a.n > 1 && a.v >= 0.45 && dif >= 0.2 && a.peor >= 0.7)), id = seguro || (a && a.v >= 0.3 && dif >= 0.12) ? a.id : null;
  const { f, duda } = fecha(rs, hoy), r: Lectura = { id, parecidas: ns.filter((x) => a.v - x.v < 0.35).slice(0, 3).map((x) => x.id), fecha: f && f <= hoy ? f : null, hora: null, k: null, dudas: id != null && !seguro ? ["nombre"] : [] };
  if (r.fecha && duda) r.dudas.push("día");
  const [v, otra] = horas(rs);
  if (!v) return r;
  // Dos horas distintas igual de grandes, o una sin a. m. ni p. m. que puede ser cualquiera: va la más probable y Nuria confirma.
  let dudosa = !!otra && otra.m % 720 !== v.m % 720 && !!otra.ap === !!v.ap && otra.alto > v.alto * 0.7;
  const h = id != null ? horario(id, r.fecha ?? hoy) : null, e = h?.e ? mins(h.e) : 570, s = h?.s ? mins(h.s) : e + 540;
  let m = v.m;
  if (v.ap) m = (m % 720) + (v.ap === "P" ? 720 : 0);
  else if (m < 780) {
    // Reloj sin a. m. ni p. m.: vale la que quede cerca de su entrada o de su salida.
    const am = m % 720, pm = am + 720, da = Math.min(Math.abs(am - e), Math.abs(am - s)), dp = Math.min(Math.abs(pm - e), Math.abs(pm - s));
    if (Math.min(da, dp) > 120 || Math.abs(da - dp) < 60) dudosa = true;
    m = da < dp ? am : pm;
  }
  if (dudosa) r.dudas.push("hora");
  r.hora = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  r.k = m < (e + s) / 2 ? "e" : "s";
  return r;
}
