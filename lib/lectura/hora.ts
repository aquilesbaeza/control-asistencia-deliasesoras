import { similitud, soloLetras } from "./texto";

export interface HoraLeida {
  h: number; // 0 a 23 si traía AM/PM o era mayor de 12; si no, 1 a 12 sin saber
  m: number;
  ampm: "AM" | "PM" | null;
}

const RE_HORA = /(?<![\d:;])([01]?\d|2[0-3])\s?[:;]\s?([0-5]\d)(?!\d)/g;
const RE_AMPM = /^\s*[(\[]?\s*([AP])\s?\.?\s?M\b/i;

/** Busca horas con dos puntos (08:44). Solo con ":" para no confundir con fechas ni cédulas. */
export function extraerHoras(lineas: string[]): HoraLeida[] {
  const out: HoraLeida[] = [];
  lineas.forEach((linea, i) => {
    for (const m of linea.matchAll(RE_HORA)) {
      const despues = linea.slice((m.index ?? 0) + m[0].length);
      let ap = RE_AMPM.exec(despues);
      if (!ap && !despues.trim() && lineas[i + 1]) ap = RE_AMPM.exec(lineas[i + 1]);
      let h = Number(m[1]);
      const ampm = ap ? (ap[1].toUpperCase() === "A" ? "AM" : "PM") : null;
      if (ampm === "PM" && h < 12) h += 12;
      if (ampm === "AM" && h === 12) h = 0;
      out.push({ h, m: Number(m[2]), ampm });
    }
  });
  return out;
}

export const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

export interface FechaLeida {
  dia: number;
  mes: number; // 1 a 12
  anio: number | null;
}

/** Busca una fecha como «Lunes, Diciembre 07, 2026». */
export function extraerFecha(lineas: string[]): FechaLeida | null {
  for (const linea of lineas) {
    const letras = soloLetras(linea).split(" ");
    for (const t of letras) {
      let mes = -1;
      let mejor = 0;
      MESES.forEach((nombre, i) => {
        const s = nombre === "SETIEMBRE" && t.startsWith("SEPT") ? 1 : similitud(t, nombre);
        if (s > mejor) {
          mejor = s;
          mes = i + 1;
        }
      });
      if (mejor < 0.75 || t.length < 4) continue;
      const nums = [...linea.matchAll(/\d+/g)].map((n) => n[0]);
      const dia = nums.find((n) => n.length <= 2 && Number(n) >= 1 && Number(n) <= 31);
      const anio = nums.find((n) => n.length === 4 && Number(n) >= 2020 && Number(n) <= 2100);
      if (dia) return { dia: Number(dia), mes, anio: anio ? Number(anio) : null };
    }
  }
  return null;
}

/** ¿Esta palabra parece el nombre de un mes? (para ubicar la fecha en la pantalla) */
export function esMes(texto: string): boolean {
  const t = soloLetras(texto);
  return t.length >= 5 && MESES.some((m) => similitud(t, m) >= 0.75);
}
