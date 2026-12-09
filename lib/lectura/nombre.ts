import { similitud, soloLetras } from "./texto";
import type { Asesora, Candidata } from "./tipos";

/** Palabras del gafete y de la pantalla del reloj que no son parte de un nombre. */
const RUIDO = new Set([
  "DELIASESORA", "DELIASESORAS", "ASESORA", "TRIXO", "ESTO", "LUGAR", "SALIDA", "ENTRADA", "TAREAS",
  "ASIGNADAS", "REGISTRAR", "AJUSTES", "VACACIONES", "WORKFORCE", "SOFTWARE", "COMPANY", "WFS",
  "LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO",
  "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SETIEMBRE", "SEPTIEMBRE",
  "OCTUBRE", "NOVIEMBRE", "DICIEMBRE", "AMERICA", "SALDO",
]);
const PARTICULAS = new Set(["DE", "DEL", "LA", "LAS", "LOS", "Y", "E"]);
const UMBRAL_TOKEN = 0.7;

/** Palabras sueltas que podrían ser parte de un nombre. */
export function palabrasDeNombre(lineas: string[]): string[] {
  const out: string[] = [];
  for (const linea of lineas) {
    for (const t of soloLetras(linea).split(" ")) {
      if (t.length >= 3 && !RUIDO.has(t)) out.push(t);
    }
  }
  return out;
}

function parecidoToken(leido: string, real: string): number {
  if (leido === real) return 1;
  const s = similitud(leido, real);
  // El gafete puede salir cortado: "AINA" dentro de "TAINA".
  let corte = 0;
  if (leido.length >= 3 && real.length >= 4 && (real.includes(leido) || leido.includes(real))) {
    corte = (Math.min(leido.length, real.length) / Math.max(leido.length, real.length)) * 0.95;
  }
  return Math.max(s, corte);
}

export interface Pareja extends Candidata {
  coinciden: number; // cuántas palabras del nombre se encontraron
  total: number; // cuántas palabras tiene el nombre completo
}

/**
 * Compara las palabras leídas con cada nombre de la lista.
 * El puntaje es la parte del nombre completo que se logró encontrar (0 a 1).
 */
export function emparejar(leidas: string[], lista: Asesora[]): Pareja[] {
  const parejas: Pareja[] = [];
  for (const a of lista) {
    const reales = soloLetras(a.nombre).split(" ").filter((t) => t && !PARTICULAS.has(t));
    const libres = [...leidas];
    let peso = 0;
    let coinciden = 0;
    const pesoTotal = reales.reduce((n, t) => n + t.length, 0);
    for (const real of reales) {
      let mejor = 0;
      let idx = -1;
      libres.forEach((l, i) => {
        const p = parecidoToken(l, real);
        if (p > mejor) {
          mejor = p;
          idx = i;
        }
      });
      if (mejor >= UMBRAL_TOKEN && idx >= 0) {
        peso += mejor * real.length;
        coinciden++;
        libres.splice(idx, 1);
      }
    }
    if (coinciden) parejas.push({ id: a.id, puntaje: pesoTotal ? peso / pesoTotal : 0, coinciden, total: reales.length });
  }
  return parejas.sort((x, y) => y.puntaje - x.puntaje);
}
