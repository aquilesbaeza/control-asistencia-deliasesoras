/** Datos de la app: lo que se guarda, y las reglas de personas, puntos, horarios y marcas. Aquí no se dibuja nada. */

export interface Persona {
  id: number;
  nombre: string;
  /** Punto vigente hoy. Con cambios en el tiempo, el historial completo está en `ph`. */
  punto: string;
  punto0?: string;
  hent: string;
  hsal: string;
  /** Día libre fijo: 0 domingo … 6 sábado. */
  libre: number;
  bk?: boolean;
  baja?: string;
  oculta?: boolean;
  ingreso?: string;
  orden?: number;
  /** Historiales: cada tramo vale desde su fecha `d` hasta el siguiente. */
  ph?: { d: string; p: string }[];
  hh?: { d: string; e: string; s: string }[];
  lh?: { d: string; w: number }[];
  /** Horario especial de un solo día. */
  hx?: Record<string, { e: string; s: string }>;
}
export interface Marca { e?: string; s?: string }
export interface Alta { id?: number; n: string; d: number; p: string; m?: string }
export interface Notas { bajas: Alta[]; ingresos: Alta[]; coms: string[]; feriados: number[]; [k: string]: unknown }
export interface Datos {
  v?: number;
  asesoras: Persona[];
  marcas: Record<string, Record<string, Marca>>;
  est: Record<string, Record<string, number>>;
  notas: Record<string, Notas>;
  visitas: Record<string, Record<string, number>>;
  puntos: Record<string, number>;
  puntosX?: Record<string, number>;
  ptoDia: Record<string, Record<string, string>>;
  /** Comentarios automáticos corregidos a mano, por clave. Vacío = eliminado. */
  autos?: Record<string, string>;
  [k: string]: unknown;
}

export const vacios = (): Datos => ({ asesoras: [], marcas: {}, est: {}, notas: {}, visitas: {}, puntos: {}, ptoDia: {} });
/** Único estado compartido: los datos guardados y lo que se está viendo. */
export const S = {
  datos: vacios(),
  hoy: "",
  sel: "",
  /** Fotos subidas que todavía no se guardan. */
  fotos: 0,
  vista: "marcas" as "marcas" | "visitas" | "reporte",
  q: "",
  /** Hoja de Excel que se ve en Reporte. */
  hoja: "mes" as "mes" | "bks" | "sem" | "vis",
};

/* ---------- Fechas (siempre texto AAAA-MM-DD) ---------- */
export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];
export const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DIA_LARGO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const PRIMERO = "0000-00-00";
const utc = (f: string) => new Date(f + "T00:00:00Z");
export const mas = (f: string, n: number) => new Date(utc(f).getTime() + n * 864e5).toISOString().slice(0, 10);
export const dow = (f: string) => utc(f).getUTCDay();
export const mesDe = (f: string) => f.slice(0, 7);
export const dia = (f: string) => Number(f.slice(8));
export const corta = (f: string) => `${dia(f)}/${Number(f.slice(5, 7))}`;
export const lunes = (f: string) => mas(f, -((dow(f) + 6) % 7));
export const semana = (f: string) => [...Array(7)].map((_, i) => mas(lunes(f), i));
export const rango = (a: string, b: string) => { const r: string[] = []; for (let f = a; f <= b && r.length < 62; f = mas(f, 1)) r.push(f); return r; };
export const diasMes = (ym: string) => { const n = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(); return rango(ym + "-01", `${ym}-${n}`); };
export const masMes = (f: string, n: number) => new Date(Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);
export const tituloMes = (f: string) => `${MESES[+f.slice(5, 7) - 1]} ${f.slice(0, 4)}`;
export const ponHoy = () => { const d = new Date(); S.hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- Horas (guardadas en 24 h, mostradas en 12 h) ---------- */
export const mins = (h: string) => { const [H, M] = h.split(":").map(Number); return H * 60 + M; };
const h12 = (h: string) => { const [H, M] = h.split(":").map(Number); return `${H % 12 || 12}:${String(M).padStart(2, "0")}`; };
export const hcorta = (h?: string) => (h ? h12(h) : "");
export const ampm = (h?: string) => (h ? `${h12(h)} ${mins(h) >= 720 ? "p. m." : "a. m."}` : "—");
/** Toda la planilla trabaja 9 horas. */
export const mas9 = (e: string) => { const [H, M] = e.split(":").map(Number); return `${String((H + 9) % 24).padStart(2, "0")}:${String(M).padStart(2, "0")}`; };
/** Lo escrito a mano ("1007", "9", "9:05") como hora. La entrada es de mañana y la salida de tarde: no hay que poner a. m. ni p. m. */
export const leerHora = (t: string, tipo: "e" | "s"): string | null => {
  const x = t.trim().replace(/[.,\s]/g, ":"), m = x.match(/^(\d{1,2})(?::(\d{1,2}))?$/) || x.match(/^(\d{1,2})(\d{2})$/);
  if (!m) return null;
  let H = +m[1];
  const M = +(m[2] || 0);
  if (H > 23 || M > 59 || H === 0) return null;
  if (tipo === "e" && H > 12) return null;
  if (tipo === "s" && H < 12) H += 12;
  return `${String(H).padStart(2, "0")}:${String(M).padStart(2, "0")}`;
};

/* ---------- Texto ---------- */
export const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const limpio = (t: string) => t.trim().replace(/\s+/g, " ").toUpperCase();
export const titulo = (s: string) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** Nombre de un punto en pantalla: "MXM San Gerardo". En los Excel va como está guardado. */
export const nomPunto = (p: string) => titulo(p).replace(/\bMxm\b/g, "MXM");

/* ---------- Estatus ---------- */
export const ESTATUS = ["", "Asistencia", "Ausencia", "Incapacidad", "Libre", "Vacaciones"];
const tramoEn = <T extends { d: string }>(l: T[] | undefined, f: string): T | null => { let r: T | null = null; for (const x of l || []) if (x.d <= f) r = x; return r; };
export const marca = (a: Persona, f: string): Marca | null => { const m = S.datos.marcas[f]?.[a.id]; return m && (m.e || m.s) ? m : null; };
const libreFijo = (a: Persona, f: string) => dow(f) === (tramoEn(a.lh, f)?.w ?? a.libre) && (!a.ingreso || f >= a.ingreso);
/** Si en la semana ya se puso un Libre a mano, el fijo no cuenta (evita dos libres). */
const libreMovido = (a: Persona, f: string) => semana(f).some((x) => x !== f && S.datos.est[x]?.[a.id] === 4);
/** El puesto a mano (0 = en blanco); si no, Asistencia cuando hay marca, o el libre fijo. */
export const estatus = (a: Persona, f: string): number | null => {
  const e = S.datos.est[f]?.[a.id];
  if (e != null) return e;
  if (marca(a, f)) return 1;
  return libreFijo(a, f) && !libreMovido(a, f) ? 4 : null;
};
/** Conteo por día que dura lo que tarda en pintarse la pantalla. */
const cuentas = new Map<string, boolean>();
export const ponMarca = (a: Persona, f: string, k: "e" | "s", h: string | null) => {
  cuentas.clear();
  const m = ((S.datos.marcas[f] ??= {})[a.id] ??= {});
  if (!h) { delete m[k]; return; }
  m[k] = h;
  const e = S.datos.est[f];
  if (e?.[a.id] != null && e[a.id] !== 1) delete e[a.id];
};
/** Un estatus borra las marcas de ese día. 0 deja el día en blanco. */
export const ponEstatus = (a: Persona, f: string, c: number) => { cuentas.clear(); delete S.datos.marcas[f]?.[a.id]; (S.datos.est[f] ??= {})[a.id] = c; };
/** Asistencia sin hora: solo cuando ese día no hay marca. */
export const ponAsistencia = (a: Persona, f: string) => { const e = (S.datos.est[f] ??= {}); if (marca(a, f)) delete e[a.id]; else e[a.id] = 1; };
/** Tramo seguido de un mismo estatus alrededor de un día (vacaciones, incapacidad). */
export const tramoEstatus = (a: Persona, f: string, c: number) => {
  const es = (x: string) => S.datos.est[x]?.[a.id] === c;
  let d1 = f, d2 = f;
  while (es(mas(d1, -1))) d1 = mas(d1, -1);
  while (es(mas(d2, 1))) d2 = mas(d2, 1);
  return [d1, d2];
};
export const ponTramo = (a: Persona, c: number, antes: string[], d1: string, d2: string) => {
  const nuevo = rango(d1, d2 < d1 ? d1 : d2);
  rango(antes[0], antes[1]).forEach((x) => { if (!nuevo.includes(x) && S.datos.est[x]?.[a.id] === c) S.datos.est[x][a.id] = 0; });
  nuevo.forEach((x) => ponEstatus(a, x, c));
};

/* ---------- Horario ---------- */
export const horarioSemana = (a: Persona, f: string) => { const h = tramoEn(a.hh, f); return h ? { e: h.e || "", s: h.s || "" } : { e: a.hent || "", s: a.hsal || (a.hent ? mas9(a.hent) : "") }; };
export const horarioDia = (a: Persona, f: string) => a.hx?.[f] ?? horarioSemana(a, f);
/** El horario nuevo vale desde el lunes `f` en adelante, hasta el siguiente cambio ya guardado. */
export const ponHorario = (a: Persona, f: string, e: string, s: string) => {
  const l = (a.hh ?? [{ d: PRIMERO, e: a.hent || "", s: a.hsal || "" }]).filter((x) => x.d !== f);
  l.push({ d: f, e, s });
  l.sort((x, y) => (x.d < y.d ? -1 : 1));
  const o = l.filter((x, i) => !i || l[i - 1].e !== x.e || l[i - 1].s !== x.s), z = tramoEn(o, S.hoy) || o[0];
  a.hent = z.e; a.hsal = z.s;
  if (o.length > 1) a.hh = o; else delete a.hh;
};
export const ponHorarioDia = (a: Persona, f: string, h: { e: string; s: string } | null) => {
  if (h) (a.hx ??= {})[f] = h;
  else if (a.hx) { delete a.hx[f]; if (!Object.keys(a.hx).length) delete a.hx; }
};
export const libreDe = (a: Persona, f: string) => tramoEn(a.lh, f)?.w ?? a.libre;
export const ponLibre = (a: Persona, f: string, w: number) => {
  if (libreDe(a, f) === w) return;
  const l = [...(a.lh ?? [{ d: PRIMERO, w: a.libre }]).filter((x) => x.d < f), { d: f, w }];
  a.lh = l; a.libre = tramoEn(l, S.hoy)!.w;
};
/* ---------- Faltas de marca ---------- */
/** Minutos de gracia en la entrada. La salida no tiene. */
export const GRACIA = 5;
/** Cada falta tiene su clave: al quitarla (permiso de palabra) deja de salir en rojo y en el Excel. Si la hora cambia, se revisa de nuevo. */
export const claveFalta = (a: Persona, f: string, k: "e" | "s") => { const m = marca(a, f); return m?.[k] ? `${k === "e" ? "t" : "s"}:${a.id}:${f}:${m[k]}` : `n:${a.id}:${f}:${m ? k : "es"}`; };
/** A quién le toca marcar ese día: activa, sin estatus y con punto (en feriado, solo quien ya marcó). */
const leToca = (a: Persona, f: string) => !a.oculta && (estatus(a, f) ?? 1) === 1 && S.datos.est[f]?.[a.id] !== 1 && (!a.ingreso || a.ingreso <= f) && (!a.baja || a.baja > f) && !!(marca(a, f) || (!feriado(f) && puntoDe(a, f)));
/** ¿Ya se cargó al menos la mitad de las entradas (o salidas) del día? Antes de eso, un vacío es una marca por subir, no una falta. */
const cargado = (f: string, k: "e" | "s") => {
  if (!cuentas.size) queueMicrotask(() => cuentas.clear());
  let r = cuentas.get(f + k);
  if (r == null) { const l = S.datos.asesoras.filter((a) => leToca(a, f)), n = l.filter((a) => marca(a, f)?.[k]).length; cuentas.set(f + k, (r = n > 0 && n * 2 >= l.length)); }
  return r;
};
/** Entró tarde o salió antes ("mal"), o no marcó ("sin"). */
export const falta = (a: Persona, f: string, k: "e" | "s"): "" | "mal" | "sin" => {
  const m = marca(a, f), h = horarioDia(a, f)[k], x = m?.[k];
  let r: "" | "mal" | "sin" = "";
  if (x) { if (h && (k === "e" ? mins(x) > mins(h) + GRACIA : mins(x) < mins(h) && (!m.e || mins(x) > mins(m.e)))) r = "mal"; }
  else if (f <= S.hoy && leToca(a, f)) {
    const d = new Date(), paso = f < S.hoy || (!!h && d.getHours() * 60 + d.getMinutes() > mins(h) + (k === "e" ? GRACIA : 0));
    if (paso && cargado(f, k)) r = "sin";
  }
  return r && S.datos.autos?.[claveFalta(a, f, k)] === "" ? "" : r;
};
export const quitarFalta = (a: Persona, f: string) => { for (const c of (["e", "s"] as const).filter((k) => falta(a, f, k)).map((k) => claveFalta(a, f, k))) (S.datos.autos ??= {})[c] = ""; };

/* ---------- Puntos ---------- */
export const tramosPunto = (a: Persona) => (a.ph?.length ? a.ph : [{ d: PRIMERO, p: a.punto || "" }]);
/** Las backup tienen un punto por día; las demás siguen su historial. */
export const puntoDe = (a: Persona, f: string) => (a.bk ? S.datos.ptoDia[f]?.[a.id] || "" : tramoEn(tramosPunto(a), f)?.p || "");
const fijarTramos = (a: Persona, l: { d: string; p: string }[]) => {
  const o = l.filter((x, i) => !i || l[i - 1].p !== x.p).map((x, i) => (i ? x : { ...x, d: PRIMERO }));
  if (o.length > 1) a.ph = o; else delete a.ph;
  a.punto = (tramoEn(o, S.hoy) || o[0]).p;
};
/** Un cambio programado entra en vigor solo al llegar su fecha. */
export const puntosAlDia = () => S.datos.asesoras.forEach((a) => { if (a.ph) a.punto = (tramoEn(a.ph, S.hoy) || a.ph[0]).p; });
export const mover = (a: Persona, p: string, desde: string) => {
  tramosPunto(a).forEach((x) => { if (x.p) S.datos.puntos[x.p] = 1; });
  usarPunto(p);
  fijarTramos(a, [...tramosPunto(a).filter((x) => x.d < desde), { d: desde, p }]);
};
/** Solo ese día está en `p`; al siguiente vuelve a donde le tocaba. Sirve igual para fijas y backup. */
export const moverDia = (a: Persona, p: string, f: string) => {
  if (a.bk) return ponPuntoDia(a, f, p);
  const l = tramosPunto(a), sig = mas(f, 1), vuelve = tramoEn(l, sig)?.p || "";
  usarPunto(p);
  fijarTramos(a, [...l.filter((x) => x.d < f), { d: f, p }, { d: sig, p: vuelve }, ...l.filter((x) => x.d > sig)]);
};
export const programado = (a: Persona) => (a.bk ? null : tramosPunto(a).find((x) => x.d > S.hoy) || null);
export const quitarProgramado = (a: Persona) => fijarTramos(a, tramosPunto(a).filter((x) => x.d <= S.hoy));
/** Puntos anteriores que aún salen en el reporte de esta persona. */
export const puntosAnteriores = (a: Persona) => (a.bk ? [] : [...new Set(tramosPunto(a).filter((x) => x.d <= S.hoy).map((x) => x.p))].filter((p) => p && p !== puntoDe(a, S.hoy)));
/** Corrige el punto vigente (sin fecha: era un error) y quita los anteriores que se indiquen. */
export const corregirPunto = (a: Persona, p: string, fuera: string[]) => {
  usarPunto(p);
  [puntoDe(a, S.hoy), ...fuera].forEach((x) => { if (x) S.datos.puntos[x] = 1; });
  const l = tramosPunto(a), v = tramoEn(l, S.hoy);
  fijarTramos(a, l.map((x) => (x === v || (x.d < S.hoy && fuera.includes(x.p)) ? { ...x, p } : x)));
  a.punto0 = tramosPunto(a)[0].p;
};
export const puntos = () => [...new Set(S.datos.asesoras.filter((a) => !a.oculta).flatMap((a) => [a.punto0 || "", a.punto, ...tramosPunto(a).map((x) => x.p)]).concat(Object.keys(S.datos.puntos)))].filter((p) => p && !S.datos.puntosX?.[p]).sort();
export const usarPunto = (p: string) => { if (!p) return; if (S.datos.puntosX) delete S.datos.puntosX[p]; S.datos.puntos[p] = 1; };
const altas = () => Object.values(S.datos.notas).flatMap((n) => [...(n.bajas || []), ...(n.ingresos || [])]);
/** Cambia el nombre en todas partes; si ya existe, los dos puntos se unen. */
export const renombrarPunto = (p: string, n: string) => {
  const c = (x: string) => (x === p ? n : x);
  S.datos.asesoras.forEach((a) => { if (a.punto0) a.punto0 = c(a.punto0); if (a.ph) fijarTramos(a, a.ph.map((x) => ({ ...x, p: c(x.p) }))); else a.punto = c(a.punto); });
  Object.values(S.datos.ptoDia).forEach((o) => Object.keys(o).forEach((i) => { o[i] = c(o[i]); }));
  altas().forEach((x) => { x.p = c(x.p); });
  Object.entries(S.datos.autos || {}).forEach(([k, t]) => { if (k.startsWith("p:") && k.endsWith(":" + p)) S.datos.autos![k.slice(0, -p.length) + n] = t; });
  delete S.datos.puntos[p];
  usarPunto(n);
};
/** Desde hoy nadie queda en ese punto; los días anteriores no cambian. */
export const eliminarPunto = (p: string) => {
  S.datos.asesoras.forEach((a) => {
    const l = tramosPunto(a);
    if (a.oculta || a.bk || (a.baja && a.baja < S.hoy) || !l.some((x) => x.d > S.hoy && x.p === p) && puntoDe(a, S.hoy) !== p) return;
    const c = (x: string) => (x === p ? "" : x);
    fijarTramos(a, [...l.filter((x) => x.d < S.hoy), { d: S.hoy, p: c(puntoDe(a, S.hoy)) }, ...l.filter((x) => x.d > S.hoy).map((x) => ({ ...x, p: c(x.p) }))]);
  });
  Object.entries(S.datos.ptoDia).forEach(([f, o]) => { if (f >= S.hoy) Object.keys(o).forEach((i) => { if (o[i] === p) delete o[i]; }); });
  delete S.datos.puntos[p];
  (S.datos.puntosX ??= {})[p] = 1;
};
export const ponPuntoDia = (a: Persona, f: string, p: string) => { const o = (S.datos.ptoDia[f] ??= {}); if (p) { usarPunto(p); o[a.id] = p; } else delete o[a.id]; };

/* ---------- Personas ---------- */
export const notas = (ym: string): Notas => {
  const n = (S.datos.notas[ym] ??= { bajas: [], ingresos: [], coms: [], feriados: [] });
  n.bajas ??= []; n.ingresos ??= []; n.coms ??= []; n.feriados ??= [];
  return n;
};
export const feriado = (f: string) => !!S.datos.notas[mesDe(f)]?.feriados?.includes(dia(f));
export const persona = (id: number | string) => S.datos.asesoras[Number(id)];
export const nombreX = (a: Persona) => a.nombre + (a.bk ? " BK" : "");
/** Si ya estuvo y se había quitado, vuelve la misma persona con sus marcas; si no, se crea. */
export const agregar = (nombre: string, punto: string, ingreso: string, bk: boolean) => {
  const ya = S.datos.asesoras.find((q) => (q.oculta || q.baja) && norm(q.nombre) === norm(nombre));
  if (ya) {
    delete ya.oculta;
    quitarBaja(ya);
    if (!!ya.bk !== bk) alternarBackup(ya);
    if (punto) { if (bk) ponPuntoDia(ya, S.hoy, punto); else mover(ya, punto, S.hoy); }
    return;
  }
  const id = S.datos.asesoras.length;
  usarPunto(punto);
  S.datos.asesoras.push({ id, nombre, punto, punto0: punto, hent: "", hsal: "", libre: 2, ingreso, ...(bk ? { bk } : {}) });
  notas(mesDe(ingreso)).ingresos.push({ n: nombreX(persona(id)), d: dia(ingreso), p: punto, id });
};
export const quitarBaja = (a: Persona) => { delete a.baja; Object.values(S.datos.notas).forEach((n) => { n.bajas = (n.bajas || []).filter((b) => b.id !== a.id); }); };
export const darBaja = (a: Persona, f: string, motivo = "") => { quitarBaja(a); notas(mesDe(f)).bajas.push({ id: a.id, n: a.nombre, p: puntoDe(a, f), d: dia(f), m: motivo }); a.baja = f; };
export const motivoBaja = (a: Persona) => Object.values(S.datos.notas).flatMap((n) => n.bajas || []).find((b) => b.id === a.id)?.m || "";
export const cambiarIngreso = (a: Persona, f: string) => {
  const n = Object.values(S.datos.notas), x = n.flatMap((m) => m.ingresos || []).find((b) => b.id === a.id);
  n.forEach((m) => { m.ingresos = (m.ingresos || []).filter((b) => b.id !== a.id); });
  notas(mesDe(f)).ingresos.push({ id: a.id, n: nombreX(a), p: x?.p ?? a.punto, d: dia(f) });
  a.ingreso = f;
};
export const renombrar = (a: Persona, n: string) => { a.nombre = n; Object.values(S.datos.notas).forEach((m) => { (m.bajas || []).forEach((b) => { if (b.id === a.id) b.n = n; }); (m.ingresos || []).forEach((b) => { if (b.id === a.id) b.n = nombreX(a); }); }); };
/** A fija: conserva el último punto que tuvo. A backup: los días ya marcados de este mes conservan su punto. */
export const alternarBackup = (a: Persona) => {
  if (a.bk) {
    const f = Object.keys(S.datos.ptoDia).filter((x) => x <= S.hoy && S.datos.ptoDia[x][a.id]).sort().pop(), p = f ? S.datos.ptoDia[f][a.id] : a.punto;
    delete a.bk;
    if (puntoDe(a, S.hoy) !== p) mover(a, p, S.hoy);
  } else {
    rango(mesDe(S.hoy) + "-01", S.hoy).forEach((f) => { if (f < S.hoy && marca(a, f) && !S.datos.ptoDia[f]?.[a.id]) ponPuntoDia(a, f, puntoDe(a, f)); });
    a.bk = true;
  }
};

/* ---------- Listas ordenadas ---------- */
const ZONAS: [string, string[]][] = [["San José Norte", ["coronado", "guadalupe"]], ["San José Este", ["curridabat", "guayabos", "sabanilla", "san gerardo"]], ["San José Sur", ["san sebastian"]], ["San José Oeste", ["escazu", "guachipelin", "santa ana", "ciudad colon"]], ["Heredia", ["santo domingo", "san pablo", "heredia", "san isidro"]], ["Alajuela", ["alajuela", "san ramon", "ciudad quesada"]], ["Cartago", ["tejar", "cartago"]], ["Guanacaste", ["liberia", "guanacaste"]], ["Puntarenas", ["jaco", "puntarenas"]], ["Limón", ["limon"]]];
export const ZONA = [...ZONAS.map((z) => z[0]), "Sin clasificar", "Otros"];
/** Zona de un punto: la clave más larga que aparezca como palabras en su nombre. */
export const zonaDe = (p: string) => {
  if (!p) return "Otros";
  const t = ` ${norm(p).replace(/[^a-z0-9]+/g, " ")} `;
  let z = "Sin clasificar", n = 0;
  ZONAS.forEach(([zn, ks]) => ks.forEach((k) => { if (k.length > n && t.includes(` ${k} `)) { z = zn; n = k.length; } }));
  return z;
};
/** Personas de un mes: las de baja siguen hasta terminar el mes de su baja. */
export const delMes = (ym: string) => {
  const pos = (a: Persona) => a.orden ?? a.id, clave = (a: Persona) => a.punto || "#" + a.id, r: Record<string, number> = {};
  S.datos.asesoras.forEach((a) => { r[clave(a)] = Math.min(r[clave(a)] ?? Infinity, pos(a)); });
  return S.datos.asesoras.filter((a) => !a.oculta && (!a.baja || mesDe(a.baja) >= ym)).sort((x, y) => r[clave(x)] - r[clave(y)] || pos(x) - pos(y));
};
/** Las que no son backup, por zona y punto según dónde están en la fecha `f`. */
export const porZona = (lista: Persona[], f: string) => {
  const l = lista.filter((a) => !a.bk), pri: Record<string, number> = {};
  l.forEach((a, i) => { pri[puntoDe(a, f)] ??= i; });
  return l.map((a, i) => ({ a, i, zona: zonaDe(puntoDe(a, f)) })).sort((x, y) => ZONA.indexOf(x.zona) - ZONA.indexOf(y.zona) || pri[puntoDe(x.a, f)] - pri[puntoDe(y.a, f)] || x.i - y.i);
};
export const backups = (lista: Persona[]) => lista.filter((a) => a.bk);
/** Fecha con la que se ordena un período: hoy si cae dentro; si no, su último día. */
export const referencia = (fs: string[]) => (fs.includes(S.hoy) ? S.hoy : fs[fs.length - 1]);
export const visitada = (a: Persona, f: string) => !!S.datos.visitas[f]?.[a.id];
export const alternarVisita = (a: Persona, f: string) => { const v = (S.datos.visitas[f] ??= {}); if (v[a.id]) delete v[a.id]; else v[a.id] = 1; return !!v[a.id]; };

/* ---------- Comentarios: los escritos a mano y los que arma la app se corrigen y se borran igual ---------- */
export interface Nota { k: string; t: string }
const conCorreccion = <T extends Nota>(l: T[]) => l.map((x) => ({ ...x, t: S.datos.autos?.[x.k] ?? x.t })).filter((x) => x.t);
const aMano = (k: string) => /^\d+$/.test(k);
export const comentarios = (ym: string, lista: Persona[]): Nota[] => { const ds = diasMes(ym); return [...notas(ym).coms.map((t, i) => ({ k: String(i), t })), ...cambiosPunto(lista, ds[0], ds[ds.length - 1])]; };
export const ponComentario = (ym: string, k: string, t: string) => { if (aMano(k)) notas(ym).coms[+k] = t; else (S.datos.autos ??= {})[k] = t; };
export const quitarComentario = (ym: string, k: string) => { if (aMano(k)) notas(ym).coms.splice(+k, 1); else ponComentario(ym, k, ""); };

/* ---------- Secciones del reporte del mes ---------- */
export interface Seccion { clave: string; titulo: string; color: string; cab: string[]; filas: string[][]; ids: (number | undefined)[]; /** Renglones en gris (no laboraron el feriado). */ gris?: boolean[]; /** Comentarios: posición del escrito a mano o clave del automático. */ claves?: string[] }
export const secciones = (ym: string): Seccion[] => {
  const ds = diasMes(ym), lista = delMes(ym), n = notas(ym);
  const orden = [...porZona(lista, referencia(ds)).map((x) => x.a), ...backups(lista)];
  const sec = (clave: string, titulo: string, color: string, cab: string[], fs: [number | undefined, string[]][]): Seccion => ({ clave, titulo, color, cab, filas: fs.map((x) => x[1]), ids: fs.map((x) => x[0]) });
  const tramos = (c: number) => orden.flatMap((a) => {
    const r: [number, string[]][] = [];
    let t: string[] = [];
    [...ds, ""].forEach((f) => { if (f && estatus(a, f) === c) t.push(f); else if (t.length) { r.push([a.id, [puntoDe(a, t[0]), a.nombre, corta(t[0]), corta(t[t.length - 1])]]); t = []; } });
    return r;
  });
  const vivas = (l: Alta[]) => l.filter((x) => x.id == null || !persona(x.id)?.oculta), f = (d: number) => `${ym}-${String(d).padStart(2, "0")}`;
  // Feriados: quienes laboraron y, en gris, quienes no. Sale cuando ya hay marcas de ese día; antes no se sabe.
  const feri = n.feriados.map(f).filter((d) => orden.some((a) => marca(a, d))).flatMap((d) => {
    const si = (a: Persona) => !!marca(a, d) || estatus(a, d) === 1, van = orden.filter((a) => (!a.ingreso || a.ingreso <= d) && (!a.baja || a.baja >= d));
    return [...van.filter(si), ...van.filter((a) => !si(a))].map((a) => {
      const m = marca(a, d), c = estatus(a, d), t = m ? `${hcorta(m.e) || "—"} – ${hcorta(m.s) || "—"}` : si(a) ? "Asistencia" : `No laboró${c ? ` (${ESTATUS[c]})` : ""}`;
      return { no: !si(a), r: [a.id, [puntoDe(a, d), a.nombre, corta(d), t]] as [number, string[]] };
    });
  });
  const coms = comentarios(ym, orden);
  return [
    sec("aus", "Ausencias", "F6B9A2", ["Punto", "Nombre", "Días", "Fechas"], orden.flatMap((a) => { const l = ds.filter((x) => estatus(a, x) === 2); return l.length ? [[a.id, [puntoDe(a, l[l.length - 1]), a.nombre, String(l.length), l.map(corta).join(", ")]] as [number, string[]]] : []; })),
    sec("vac", "Vacaciones", "7FD3F0", ["Punto", "Nombre", "Del", "Hasta"], tramos(5)),
    sec("incap", "Incapacidades", "FFE24A", ["Punto", "Nombre", "Del", "Hasta"], tramos(3)),
    sec("ing", "Ingresos", "CFE8C4", ["Punto", "Nombre", "Fecha de ingreso"], vivas(n.ingresos).map((x) => [x.id, [x.p || (x.id != null && persona(x.id) && puntoDe(persona(x.id), f(x.d))) || "", x.n, corta(f(x.d))]])),
    sec("baja", "Bajas", "C9CACC", ["Punto", "Nombre", "Fecha", "Motivo"], vivas(n.bajas).map((b) => [b.id, [b.p || "", b.n, corta(f(b.d)), b.m || ""]])),
    { ...sec("feri", "Feriado: laboraron", "DCD0F5", ["Punto", "Nombre", "Feriado", "Marcas"], feri.map((x) => x.r)), gris: feri.map((x) => x.no) },
    { ...sec("com", "Comentarios", "E3ECEF", ["Comentario"], coms.map((x) => [undefined, [x.t]])), claves: coms.map((x) => x.k) },
  ];
};

/* ---------- Avisos del Excel de la semana ---------- */
export const avisos = (lista: Persona[], dias: string[]) => conCorreccion(lista.flatMap((a) => dias.flatMap((f) => {
  const m = marca(a, f), h = horarioDia(a, f), n = titulo(a.nombre) + (a.bk ? " BK" : ""), d = `${DIAS[(dow(f) + 6) % 7]} ${corta(f)}`, r: (Nota & { n: string; d: string })[] = [], e = falta(a, f, "e"), s = falta(a, f, "s");
  if (e === "mal") r.push({ k: claveFalta(a, f, "e"), n, d, t: `Llegó tarde: entró a las ${ampm(m!.e)} y su horario es a las ${ampm(h.e)}` });
  if (e === "sin" || (s === "sin" && !m)) r.push({ k: claveFalta(a, f, "e"), n, d, t: e === "sin" ? (s === "sin" ? "No marcó entrada ni salida" : "No marcó entrada") : "No marcó salida" });
  if (s === "sin" && m) r.push({ k: claveFalta(a, f, "s"), n, d, t: "No marcó salida" });
  if (s === "mal") r.push({ k: claveFalta(a, f, "s"), n, d, t: `Se fue antes de hora: salió a las ${ampm(m!.s)} y su horario termina a las ${ampm(h.s)}` });
  return r;
})));
/** Cambios de punto de las fijas. La columna Punto lleva uno solo (el asignado); el cambio se cuenta aquí. */
const cambiosPunto = (lista: Persona[], f1: string, f2: string): Nota[] => conCorreccion(lista.flatMap((a) => {
  const l = a.bk ? [] : tramosPunto(a), r: Nota[] = [], n = titulo(a.nombre), p = (x: string) => x || "sin punto";
  for (let i = 1; i < l.length; i++) {
    const x = l[i], antes = l[i - 1].p, sig = l[i + 1], uno = sig && sig.d === mas(x.d, 1) && sig.p === antes;
    if (x.d >= f1 && x.d <= f2) r.push({ k: `p:${a.id}:${x.d}:${x.p}`, t: uno ? `Punto – ${n}: ${p(x.p)} solo el ${corta(x.d)}` : `Punto – ${n}: de ${p(antes)} a ${p(x.p)} desde el ${corta(x.d)}` });
    if (uno) i++; // el regreso a su punto no es otro cambio
  }
  return r;
}));
/** Cambios de punto, libre u horario que empiezan entre dos fechas. */
export const cambios = (lista: Persona[], f1: string, f2: string): Nota[] => [...cambiosPunto(lista, f1, f2), ...conCorreccion(lista.flatMap((a) => {
  const r: Nota[] = [], n = nombreX(a), en = (d: string) => d >= f1 && d <= f2;
  a.lh?.forEach((x, i, l) => { if (i && en(x.d)) r.push({ k: `l:${a.id}:${x.d}:${x.w}`, t: `Libre – ${n}: de ${DIA_LARGO[l[i - 1].w]} a ${DIA_LARGO[x.w]} desde el ${corta(x.d)}` }); });
  a.hh?.forEach((x, i, l) => {
    if (!i || !en(x.d)) return;
    const q = l[i - 1], t: string[] = [], def = [x.e && ampm(x.e), x.s && ampm(x.s)].filter(Boolean).join(" a ");
    if ((!q.e || !q.s) && def) t.push(`queda definido ${def}`);
    else { if (q.e !== x.e) t.push(`entrada ${ampm(q.e)} a ${ampm(x.e)}`); if (q.s !== x.s) t.push(`salida ${ampm(q.s)} a ${ampm(x.s)}`); }
    if (t.length) r.push({ k: `h:${a.id}:${x.d}:${x.e}-${x.s}`, t: `Horario – ${n}: ${t.join(", ")} desde el ${corta(x.d)}` });
  });
  if (!a.bk) Object.keys(a.hx || {}).sort().forEach((f) => { if (en(f)) r.push({ k: `x:${a.id}:${f}:${a.hx![f].e}-${a.hx![f].s}`, t: `Horario – ${n}: especial solo el ${corta(f)}, de ${ampm(a.hx![f].e)} a ${ampm(a.hx![f].s)}` }); });
  return r;
}))];
