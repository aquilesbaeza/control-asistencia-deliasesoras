/**
 * Lector de fotos para el navegador (celular o laptop): Tesseract gratis + lienzo (canvas).
 * Hace lo mismo que scripts/adaptador-node.ts, pero sin servidor: la foto no sale del teléfono.
 */
import { aplanar } from "./aplanar";
import type { AdaptadorOcr, Caja, Rotacion, Variante } from "./tipos";

const ANCHO = 1400; // mismo tamaño para todas las variantes, así las cajas coinciden

function lienzo(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Foto a escala fija, girada si hace falta, en tonos de gris (un byte por punto). */
async function base(blob: Blob, rotacion: Rotacion) {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const esc = ANCHO / (rotacion === 90 || rotacion === 270 ? bmp.height : bmp.width);
  const w = (rotacion === 90 || rotacion === 270 ? bmp.height : bmp.width) * esc;
  const h = (rotacion === 90 || rotacion === 270 ? bmp.width : bmp.height) * esc;
  const c = lienzo(w, h);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.translate(c.width / 2, c.height / 2);
  g.rotate((rotacion * Math.PI) / 180);
  g.drawImage(bmp, (-bmp.width * esc) / 2, (-bmp.height * esc) / 2, bmp.width * esc, bmp.height * esc);
  bmp.close();
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const gris = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) gris[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return { gris, w: c.width, h: c.height };
}
type Base = Awaited<ReturnType<typeof base>>;

function aLienzo(gris: Uint8ClampedArray, w: number, h: number, f: (v: number) => number): HTMLCanvasElement {
  const c = lienzo(w, h);
  const g = c.getContext("2d")!;
  const im = g.createImageData(w, h);
  for (let i = 0, j = 0; i < gris.length; i++, j += 4) {
    const v = f(gris[i]);
    im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
    im.data[j + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

/** Estira el contraste usando el 1 % más oscuro y el 1 % más claro. */
function estirar(gris: Uint8ClampedArray): (v: number) => number {
  const h = new Array(256).fill(0);
  gris.forEach((v) => h[v]++);
  const corte = gris.length * 0.01;
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255; lo++) { acc += h[lo]; if (acc > corte) break; }
  acc = 0;
  for (; hi > 0; hi--) { acc += h[hi]; if (acc > corte) break; }
  const r = Math.max(1, hi - lo);
  return (v) => Math.max(0, Math.min(255, ((v - lo) * 255) / r));
}

/** Corte de brillo: las letras claras (reloj) se vuelven negras sobre blanco; "oscuro" deja las letras oscuras. */
const cortar = (variante: Variante | number) => {
  const n = typeof variante === "number" ? variante : Number(variante.replace(/\D/g, ""));
  const claras = typeof variante === "number" || variante.startsWith("brillo");
  return claras ? (v: number) => (v >= n ? 0 : 255) : (v: number) => (v >= n ? 255 : 0);
};

export async function crearAdaptadorNavegador() {
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng");
  let ultimo: { blob: Blob; rot: Rotacion; b: Base } | null = null;
  const obtener = async (blob: Blob, rot: Rotacion) => {
    if (!ultimo || ultimo.blob !== blob || ultimo.rot !== rot) ultimo = { blob, rot, b: await base(blob, rot) };
    return ultimo.b;
  };

  const adaptador: AdaptadorOcr<Blob> = {
    async reconocer(blob, { rotacion, variante }) {
      const b = await obtener(blob, rotacion);
      const f = variante === "normal" ? estirar(b.gris) : cortar(variante);
      await worker.setParameters({
        tessedit_pageseg_mode: variante === "normal" ? PSM.AUTO : PSM.SPARSE_TEXT,
        tessedit_char_whitelist: "",
      });
      const { data } = await worker.recognize(aLienzo(b.gris, b.w, b.h, f), {}, { blocks: true });
      return aplanar(data);
    },
    async reconocerZona(blob, { rotacion, caja, umbral }: { rotacion: Rotacion; caja: Caja; umbral: number | null }) {
      const b = await obtener(blob, rotacion);
      const x0 = Math.max(0, Math.round(caja.x0)), y0 = Math.max(0, Math.round(caja.y0));
      const w = Math.min(b.w - x0, Math.round(caja.x1 - caja.x0)), h = Math.min(b.h - y0, Math.round(caja.y1 - caja.y0));
      if (w < 8 || h < 8) return { lineas: [], palabras: [], confianza: 0 };
      const recorte = new Uint8ClampedArray(w * h);
      for (let y = 0; y < h; y++) recorte.set(b.gris.subarray((y0 + y) * b.w + x0, (y0 + y) * b.w + x0 + w), y * w);
      const f = umbral === null ? estirar(recorte) : cortar(umbral);
      const pequeno = aLienzo(recorte, w, h, f);
      const alto = 220, ancho = Math.round((w * alto) / h);
      const salida = lienzo(ancho + 40, alto + 40);
      const g = salida.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, salida.width, salida.height);
      g.drawImage(pequeno, 20, 20, ancho, alto);
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, tessedit_char_whitelist: "0123456789:APM. " });
      const { data } = await worker.recognize(salida, {}, { blocks: true });
      return aplanar(data);
    },
  };
  return { adaptador, cerrar: () => worker.terminate() };
}
