/** Lee una foto: primero rápido; si falta algo, con más detalle; y si no se ve nada, probando si viene girada. */
import { interpretar, type Asesora, type Duda, type Lectura } from "./interpretar";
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

/** Lo leído a medias vale la mitad: sigue probando por si sale claro. */
const puntos = (l: Lectura) => { const p = (hay: boolean, d: Duda) => (hay ? (l.dudas.includes(d) ? 0.5 : 1) : 0); return p(l.id != null, "nombre") * 2 + p(!!l.hora, "hora") * 2 + p(!!l.fecha, "día"); };
/** Completa con otro intento lo que al mejor le faltó. */
const juntar = (a: Lectura, b: Lectura) => {
  const de = (d: Duda) => b.dudas.includes(d) && a.dudas.push(d);
  if (a.id == null && b.id != null) { a.id = b.id; de("nombre"); }
  if (!a.parecidas.length) a.parecidas = b.parecidas;
  if (!a.hora && b.hora) { a.hora = b.hora; a.k = b.k; de("hora"); }
  if (!a.fecha && b.fecha) { a.fecha = b.fecha; de("día"); }
};
export async function leerFoto(archivo: Blob, lista: Asesora[], hoy: string, horario: (id: number, f: string) => { e: string; s: string }): Promise<Lectura & { giro: number }> {
  let mejor: (Lectura & { giro: number }) | null = null;
  const probar = async (lado: number, giro: number) => {
    const rs = await pedir(archivo, lado, giro), l = { ...interpretar(rs, lista, hoy, horario), giro };
    const otro = mejor;
    if (!mejor || puntos(l) > puntos(mejor)) mejor = l;
    if (otro) juntar(mejor, mejor === l ? otro : l);
    return rs.length > 2 && rs.filter((r) => r.de).length > rs.length / 2;
  };
  const completa = () => puntos(mejor!) === 5, acostada = await probar(960, 0);
  if (!completa() && !acostada) await probar(1600, 0);
  if (acostada || puntos(mejor!) < 1.5) for (const g of acostada ? [90, 270] : [180, 90, 270]) if (!completa()) await probar(960, g);
  return mejor!;
}
