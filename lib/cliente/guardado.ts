/** Guardado compartido: varios dispositivos pueden editar a la vez sin pisarse. */
import { S, ponHoy, puntosAlDia, vacios, type Datos } from "./datos";

let guardado = "", version = 0, ocupado = false, pendiente = false;
export const sinGuardar = () => JSON.stringify(S.datos) !== guardado;

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Obj = Record<string, unknown>;
/** Junta lo cambiado aquí (mio) con lo que guardó otro (suyo), comparando con lo último en común (base). */
export function fundir(base: unknown, mio: unknown, suyo: unknown): unknown {
  if (igual(mio, base)) return suyo;
  if (igual(suyo, base) || suyo === undefined) return mio;
  const obj = (x: unknown): x is Obj => x !== null && typeof x === "object";
  if (!obj(mio) || !obj(suyo)) return mio;
  if (Array.isArray(mio) && !(obj(mio[0]) && "punto" in mio[0])) return mio;
  const r: Obj = (Array.isArray(mio) ? [] : {}) as Obj;
  new Set([...Object.keys(mio), ...Object.keys(suyo)]).forEach((k) => { const v = fundir(obj(base) ? base[k] : undefined, mio[k], suyo[k]); if (v !== undefined) r[k] = v; });
  return r;
}

const pedir = async (o?: RequestInit, q = "") => { const r = await fetch("/api/estado" + q, { cache: "no-store", ...o }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const leer = async (): Promise<Datos> => ({ ...vacios(), ...(await pedir()) });
export async function cargar() {
  ponHoy();
  S.datos = await leer();
  puntosAlDia();
  version = S.datos.v || 0;
  guardado = JSON.stringify(S.datos);
}
/** Recarga cuando hay una versión nueva publicada. Una sola vez por versión, y vuelve a la misma pantalla. */
function actualizar(app?: string) {
  if (!app || app === process.env.VERSION_APP) return;
  try {
    if (sessionStorage.getItem("app") === app) return;
    sessionStorage.setItem("app", app);
    sessionStorage.setItem("vista", JSON.stringify({ vista: S.vista, hoja: S.hoja, sel: S.sel }));
  } catch { return; }
  location.reload();
}
export const volverAVista = () => { try { const t = sessionStorage.getItem("vista"); sessionStorage.removeItem("vista"); if (t) Object.assign(S, JSON.parse(t)); } catch { /* abre en hoy */ } };
/** Trae lo que guardó otro dispositivo. Devuelve true si algo cambió. */
export async function traer() {
  if (ocupado || sinGuardar()) return false;
  const { v, app } = await pedir(undefined, "?soloV=1");
  if (sinGuardar()) return false;
  actualizar(app);
  if (v <= version) return false;
  await cargar();
  return true;
}
/** Guarda lo cambiado. Devuelve true si de paso entró algo de otro dispositivo. */
export async function guardar(): Promise<boolean> {
  if (ocupado) { pendiente = true; return false; }
  if (!guardado || !sinGuardar()) return false;
  ocupado = true;
  let mezcla = false;
  try {
    const { v } = await pedir(undefined, "?soloV=1");
    if (v > version) { S.datos = fundir(JSON.parse(guardado), S.datos, await leer()) as Datos; mezcla = true; }
    const texto = JSON.stringify(S.datos), r = await pedir({ method: "PUT", headers: { "content-type": "application/json" }, body: texto });
    version = S.datos.v = r.v;
    guardado = JSON.stringify({ ...JSON.parse(texto), v: r.v });
  } finally { ocupado = false; }
  if (pendiente) { pendiente = false; return (await guardar()) || mezcla; }
  return mezcla;
}
