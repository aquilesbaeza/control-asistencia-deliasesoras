import { esMes } from "./hora";
import { interpretar } from "./interpretar";
import type { AdaptadorOcr, Asesora, Caja, ContextoDia, Lectura, Rotacion, Variante } from "./tipos";

/** Cortes de brillo que se prueban primero, del más probable al menos. */
const GLOBALES: Variante[] = ["normal", "brillo215", "brillo185", "oscuro140", "brillo150"];
const UMBRALES_ZONA: (number | null)[] = [215, 185, 150, null];
const RE_PALABRA_HORA = /^\d{1,2}[:;]\d{2}$/;

/** Qué tan completa quedó una lectura (para quedarse con el mejor intento). */
function puntaje(l: Lectura): number {
  return (
    (l.nombreEstado === "reconocida" ? 3 : l.nombreEstado === "sugerida" ? 2 : l.nombreEstado === "candidatas" ? 1 : 0) +
    (l.horaEstado === "leida" ? 3 : l.horaEstado === "inferida" ? 2 : l.horasPosibles.length ? 1 : 0) +
    (l.fechaEstado !== "no_leida" ? 1 : 0)
  );
}

/** Zona alrededor de la hora, con espacio a la derecha para AM/PM. */
function ampliar(c: Caja): Caja {
  const w = c.x1 - c.x0;
  const h = c.y1 - c.y0;
  return { x0: c.x0 - w * 0.2, y0: c.y0 - h * 0.6, x1: c.x1 + w * 1.1, y1: c.y1 + h * 0.6 };
}

/** Si no se detectó la hora, el reloj está justo encima de la fecha. */
function arribaDeFecha(c: Caja): Caja {
  const w = c.x1 - c.x0;
  const h = c.y1 - c.y0;
  return { x0: c.x0 - w * 3, y0: c.y0 - h * 6, x1: c.x1 + w * 4, y1: c.y0 };
}

function distintas(cajas: Caja[]): Caja[] {
  const out: Caja[] = [];
  for (const c of cajas) {
    const cx = (c.x0 + c.x1) / 2;
    const cy = (c.y0 + c.y1) / 2;
    if (!out.some((o) => Math.abs((o.x0 + o.x1) / 2 - cx) < (c.x1 - c.x0) && Math.abs((o.y0 + o.y1) / 2 - cy) < (c.y1 - c.y0))) out.push(c);
  }
  return out;
}

/**
 * Lee una foto de marca. Hace varias lecturas con distintos cortes de brillo y las compara:
 * un dato solo se da por bueno si varias lecturas coinciden. Si no, queda para que Nuria lo revise.
 */
export async function leerFoto<Imagen>(
  imagen: Imagen,
  adaptador: AdaptadorOcr<Imagen>,
  lista: Asesora[],
  ctx: ContextoDia,
): Promise<Lectura> {
  const traza = (etq: string, l: string[]) => {
    if ((globalThis as { __OCR_DEBUG?: boolean }).__OCR_DEBUG) console.log("OCR", etq, JSON.stringify(l));
  };
  const corridas: string[][] = [];
  const cajasHora: Caja[] = [];
  const cajasFecha: Caja[] = [];
  let mejor: Lectura | undefined;
  const evaluar = (): Lectura => {
    const l = interpretar(corridas, lista, ctx);
    if (!mejor || puntaje(l) >= puntaje(mejor)) mejor = l;
    return l;
  };

  // 1) Lectura de toda la foto con varios cortes de brillo.
  for (const variante of GLOBALES) {
    const ocr = await adaptador.reconocer(imagen, { rotacion: 0, variante });
    corridas.push(ocr.lineas);
    traza(variante, ocr.lineas);
    for (const w of ocr.palabras) {
      if (RE_PALABRA_HORA.test(w.texto.trim())) cajasHora.push(w.caja);
      else if (esMes(w.texto)) cajasFecha.push(w.caja);
    }
    const l = evaluar();
    if (l.estado === "ok") return l;
  }

  // 2) Volver a leer, más grande, la zona del reloj.
  const zonas = distintas(cajasHora.length ? cajasHora.map(ampliar) : cajasFecha.map(arribaDeFecha)).slice(0, 2);
  for (const caja of zonas) {
    for (const umbral of UMBRALES_ZONA) {
      const ocr = await adaptador.reconocerZona(imagen, { rotacion: 0, caja, umbral });
      corridas.push(ocr.lineas);
      traza(`zona${umbral}`, ocr.lineas);
      const l = evaluar();
      if (l.estado === "ok") return l;
    }
  }

  // 3) Si casi no se leyó nada, la foto puede venir girada.
  if (puntaje(mejor!) <= 1) {
    for (const rotacion of [90, 270, 180] as Rotacion[]) {
      const ocr = await adaptador.reconocer(imagen, { rotacion, variante: "brillo185" });
      corridas.push(ocr.lineas);
      const l = evaluar();
      if (l.estado === "ok") return l;
    }
  }
  return mejor!;
}
