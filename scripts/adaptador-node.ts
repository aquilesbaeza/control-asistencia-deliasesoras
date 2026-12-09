/** Adaptador de prueba: lee fotos desde archivos usando sharp + Tesseract (solo para scripts en Node). */
import sharp from "sharp";
import { createWorker, PSM } from "tesseract.js";
import { aplanar } from "../lib/lectura/aplanar";
import type { AdaptadorOcr, Caja, Rotacion, Variante } from "../lib/lectura/tipos";

type Worker = Awaited<ReturnType<typeof createWorker>>;

const ANCHO = 1400; // todas las variantes usan el mismo tamaño, así las cajas coinciden

async function base(img: Buffer, rotacion: Rotacion) {
  let s = sharp(img).rotate(); // respeta la orientación de la cámara
  if (rotacion) s = s.rotate(rotacion);
  return s.resize({ width: ANCHO }).grayscale();
}

async function preparar(img: Buffer, rotacion: Rotacion, variante: Variante) {
  const s = await base(img, rotacion);
  if (variante === "normal") return s.normalize().png().toBuffer();
  const n = Number(variante.replace(/\D/g, ""));
  // Letras claras sobre fondo oscuro: se invierten para que queden negras sobre blanco.
  return (variante.startsWith("brillo") ? s.threshold(n).negate() : s.threshold(n)).png().toBuffer();
}

export async function crearAdaptadorNode() {
  const general: Worker = await createWorker("eng", 1, { cachePath: "./.tess-cache" });
  const dispersa: Worker = await createWorker("eng", 1, { cachePath: "./.tess-cache" });
  await dispersa.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
  const zona: Worker = await createWorker("eng", 1, { cachePath: "./.tess-cache" });
  await zona.setParameters({ tessedit_char_whitelist: "0123456789:APM. ", tessedit_pageseg_mode: PSM.SINGLE_BLOCK });

  const adaptador: AdaptadorOcr<Buffer> = {
    async reconocer(img, op) {
      const w = op.variante === "normal" ? general : dispersa;
      const { data } = await w.recognize(await preparar(img, op.rotacion, op.variante), {}, { blocks: true });
      return aplanar(data);
    },
    async reconocerZona(img, { rotacion, caja, umbral }: { rotacion: Rotacion; caja: Caja; umbral: number | null }) {
      const s = await base(img, rotacion);
      const png = await s.png().toBuffer();
      const meta = await sharp(png).metadata();
      const left = Math.max(0, Math.round(caja.x0));
      const top = Math.max(0, Math.round(caja.y0));
      const width = Math.min((meta.width ?? 0) - left, Math.round(caja.x1 - caja.x0));
      const height = Math.min((meta.height ?? 0) - top, Math.round(caja.y1 - caja.y0));
      if (width < 8 || height < 8) return { lineas: [], palabras: [], confianza: 0 };
      let r = sharp(png).extract({ left, top, width, height }).resize({ height: 220 });
      r = umbral === null ? r.normalize() : r.threshold(umbral).negate();
      const recorte = await r.extend({ top: 20, bottom: 20, left: 20, right: 20, background: "#ffffff" }).png().toBuffer();
      const { data } = await zona.recognize(recorte, {}, { blocks: true });
      return aplanar(data);
    },
  };
  return {
    adaptador,
    async cerrar() {
      await general.terminate();
      await dispersa.terminate();
      await zona.terminate();
    },
  };
}
