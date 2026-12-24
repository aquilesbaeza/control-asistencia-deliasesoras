/** Lee una foto: primero rápido; si falta algo, con más detalle; y si no se ve nada, probando si viene girada. */
import { interpretar, type Asesora, type Lectura } from "./interpretar";
import type { Renglon } from "./trabajador";

let obrero: Worker | null = null, turno = 0;
const espera = new Map<number, { si: (r: Renglon[]) => void; no: (e: Error) => void }>();
function pedir(archivo: Blob, lado: number, giro: number): Promise<Renglon[]> {
  if (!obrero) {
    obrero = new Worker(new URL("./trabajador.ts", import.meta.url), { type: "module" });
    obrero.onmessage = ({ data: { n, r, error } }) => { const p = espera.get(n); espera.delete(n); if (error) p?.no(new Error(error)); else p?.si(r); };
    obrero.onerror = () => { espera.forEach((p) => p.no(new Error("lector"))); espera.clear(); obrero = null; };
  }
  return new Promise((si, no) => { espera.set(++turno, { si, no }); obrero!.postMessage({ n: turno, archivo, lado, giro }); });
}
/** Suelta la memoria del lector cuando ya no hay fotos. */
export const soltar = () => { obrero?.terminate(); obrero = null; };

const puntos = (l: Lectura) => +(l.id != null) * 2 + +!!l.hora * 2 + +!!l.fecha;
export async function leerFoto(archivo: Blob, lista: Asesora[], hoy: string, horario: (id: number, f: string) => { e: string; s: string }): Promise<Lectura & { giro: number }> {
  let mejor: (Lectura & { giro: number }) | null = null;
  const probar = async (lado: number, giro: number) => {
    const rs = await pedir(archivo, lado, giro), l = { ...interpretar(rs, lista, hoy, horario), giro };
    if (!mejor || puntos(l) > puntos(mejor)) mejor = l;
    return rs.length > 2 && rs.filter((r) => r.de).length > rs.length / 2;
  };
  const completa = () => puntos(mejor!) === 5, acostada = await probar(960, 0);
  if (!completa() && !acostada) await probar(1600, 0);
  if (acostada || puntos(mejor!) < 2) for (const g of acostada ? [90, 270] : [180, 90, 270]) if (!completa()) await probar(960, g);
  return mejor!;
}
