import type { ResultadoOcr } from "./tipos";

/** Convierte lo que devuelve Tesseract (bloques) en líneas y palabras con su posición. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aplanar(data: { blocks?: any[] | null; confidence: number }): ResultadoOcr {
  const lineas: string[] = [];
  const palabras: ResultadoOcr["palabras"] = [];
  for (const b of data.blocks ?? [])
    for (const p of b.paragraphs ?? [])
      for (const l of p.lines ?? []) {
        lineas.push(String(l.text).replace(/\n/g, " ").trim());
        for (const w of l.words ?? [])
          palabras.push({ texto: w.text, confianza: w.confidence, caja: { x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 } });
      }
  return { lineas: lineas.filter(Boolean), palabras, confianza: data.confidence };
}
