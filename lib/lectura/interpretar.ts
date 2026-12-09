import { extraerFecha, extraerHoras } from "./hora";
import { emparejar, palabrasDeNombre } from "./nombre";
import type { Asesora, Candidata, ContextoDia, EstadoFecha, EstadoHora, EstadoNombre, Lectura } from "./tipos";

const SALIDA_A_LOS = 9 * 60; // jornada de 9 horas
const MARGEN_CLARO = 120; // minutos de diferencia para no dudar entre AM y PM

const aMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

/**
 * Convierte el texto leído de una foto en una lectura.
 * Regla de oro: lo que no se ve claro NO se inventa; se marca para revisar.
 */
export function interpretar(corridas: string[][], lista: Asesora[], ctx: ContextoDia): Lectura {
  const lineas = corridas.flat();
  const avisos: string[] = [];

  // --- Fecha: ya se sabe por el día de captura; la foto solo la confirma. ---
  const f = extraerFecha(lineas);
  let fechaLeida: string | null = null;
  let fechaEstado: EstadoFecha = "no_leida";
  if (f) {
    const anio = f.anio ?? Number(ctx.fecha.slice(0, 4));
    fechaLeida = `${anio}-${String(f.mes).padStart(2, "0")}-${String(f.dia).padStart(2, "0")}`;
    const mismoDia = Number(ctx.fecha.slice(5, 7)) === f.mes && Number(ctx.fecha.slice(8, 10)) === f.dia;
    fechaEstado = mismoDia ? "coincide" : "distinta";
    if (!mismoDia) avisos.push(`La foto dice ${f.dia}/${f.mes}, pero estás capturando el ${Number(ctx.fecha.slice(8, 10))}/${Number(ctx.fecha.slice(5, 7))}.`);
  }

  // --- Nombre ---
  const parejas = emparejar(palabrasDeNombre(lineas), lista).filter((p) => p.puntaje >= 0.45);
  const top = parejas[0];
  const segundo = parejas[1];
  let asesoraId: string | null = null;
  let nombreEstado: EstadoNombre = "ninguna";
  const sinDudas =
    top && top.puntaje >= 0.8 && top.coinciden >= Math.min(2, top.total) && (!segundo || top.puntaje - segundo.puntaje >= 0.15);
  if (sinDudas) {
    asesoraId = top.id;
    nombreEstado = "reconocida";
  }

  // --- Hora: se cuenta en cuántas lecturas distintas aparece; con una sola no alcanza. ---
  type Voto = { corridas: number; am: number; pm: number; sin: number; h24: number | null };
  const votos = new Map<string, Voto & { h: number; m: number }>();
  for (const c of corridas) {
    const vistas = new Set<string>();
    for (const x of extraerHoras(c)) {
      const clave = `${x.h % 12}:${x.m}`;
      const v = votos.get(clave) ?? { corridas: 0, am: 0, pm: 0, sin: 0, h24: null, h: x.h % 12, m: x.m };
      if (!vistas.has(clave)) {
        v.corridas++;
        vistas.add(clave);
      }
      if (x.ampm === "AM") v.am++;
      else if (x.ampm === "PM") v.pm++;
      else v.sin++;
      if (x.h >= 13) v.h24 = x.h;
      votos.set(clave, v);
    }
  }
  const ordenados = [...votos.values()].sort((a, b) => b.corridas - a.corridas);
  const ganadora = ordenados[0];
  const hayAcuerdo = !!ganadora && ganadora.corridas >= 2 && (!ordenados[1] || ordenados[1].corridas < ganadora.corridas);
  const horasPosibles = ordenados.slice(0, 3).map((v) => hhmm(v.h || 12, v.m));
  let hora: string | null = null;
  let horaEstado: EstadoHora = "falta";
  let tipo: Lectura["tipo"] = null;
  if (ordenados.length && !hayAcuerdo) {
    horaEstado = "ambigua";
    avisos.push(
      ganadora.corridas >= 2
        ? "Se ven varias horas en la foto. Elige la correcta."
        : "La hora no se lee con seguridad. Compárala con la foto y escríbela o elígela.",
    );
  } else if (hayAcuerdo) {
    const x = ganadora;
    const quien = asesoraId ?? (parejas.length === 1 ? parejas[0].id : null);
    if (x.h24 !== null) {
      hora = hhmm(x.h24, x.m);
      horaEstado = "leida";
    } else if (x.am > 0 && x.pm === 0) {
      hora = hhmm(x.h, x.m);
      horaEstado = "leida";
    } else if (x.pm > 0 && x.am === 0) {
      hora = hhmm(x.h === 12 ? 12 : x.h + 12, x.m);
      horaEstado = "leida";
    } else if (x.am === 0 && x.pm === 0 && quien) {
      // No se alcanzó a leer AM/PM: se propone según el horario y lo ya marcado, pero siempre se revisa.
      const h12 = x.h % 12;
      const am = h12 * 60 + x.m;
      const pm = am + 12 * 60;
      const entrada = aMin(ctx.horarios[quien]?.entrada ?? "10:00");
      const marcas = ctx.marcasHoy[quien] ?? {};
      const objetivo = !marcas.entrada ? entrada : !marcas.salida ? entrada + SALIDA_A_LOS : null;
      if (objetivo !== null && Math.abs(Math.abs(am - objetivo) - Math.abs(pm - objetivo)) >= MARGEN_CLARO) {
        const min = Math.abs(am - objetivo) < Math.abs(pm - objetivo) ? am : pm;
        hora = hhmm(Math.floor(min / 60), min % 60);
        horaEstado = "inferida";
        avisos.push("No se vio AM/PM. La app propone la hora según el horario; confírmala con la foto.");
      }
    }
    if (!hora && horaEstado === "falta") {
      horaEstado = "ambigua";
      avisos.push("Se ve la hora pero no si es de la mañana o de la tarde. Elige cuál es.");
    }
    if (hora) tipo = Number(hora.slice(0, 2)) < 12 ? "entrada" : "salida";
  } else {
    avisos.push("No se alcanzó a leer la hora. Míralo en el reloj y escríbela.");
  }

  // --- Nombre dudoso: se completa con lo que se espera hoy, pero solo como sugerencia. ---
  let candidatas: Candidata[] = parejas.slice(0, 4).map(({ id, puntaje }) => ({ id, puntaje }));
  if (nombreEstado === "ninguna" && top) {
    const cerca = parejas.filter((p) => top.puntaje - p.puntaje <= 0.15);
    const esperadas = cerca.filter((p) => {
      const m = ctx.marcasHoy[p.id] ?? {};
      if (tipo === "entrada") return !m.entrada;
      if (tipo === "salida") return !!m.entrada && !m.salida;
      return true;
    });
    if (tipo && esperadas.length === 1 && esperadas[0].puntaje >= 0.5) {
      asesoraId = esperadas[0].id;
      nombreEstado = "sugerida";
      avisos.push("El nombre no se ve completo. La app sugiere a quien le toca marcar ahora; confírmalo.");
    } else {
      nombreEstado = "candidatas";
      avisos.push(
        cerca.length > 1 ? "Hay asesoras con nombres parecidos. Toca la correcta." : "El nombre se ve incompleto. Confirma quién es.",
      );
    }
  }
  if (nombreEstado === "ninguna") avisos.push("No se alcanzó a leer el nombre del gafete. Elige a la asesora.");

  const algoLeido = nombreEstado !== "ninguna" || horaEstado !== "falta" || fechaEstado !== "no_leida";
  const estado: Lectura["estado"] = !algoLeido
    ? "ilegible"
    : nombreEstado === "reconocida" && horaEstado === "leida" && fechaEstado !== "distinta"
      ? "ok"
      : "revisar";

  return { estado, asesoraId, nombreEstado, candidatas, hora, horasPosibles, horaEstado, tipo, fechaEstado, fechaLeida, avisos };
}
