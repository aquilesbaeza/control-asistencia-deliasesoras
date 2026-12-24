/** Lector de fotos: PP-OCRv6 (PaddleOCR, Apache 2.0) dentro del navegador. La foto no sale del dispositivo.
 *  Dos pasos: encontrar los renglones de texto y leer cada uno. */
import * as ort from "onnxruntime-web/wasm";

/** `de` = de lado: el texto corre de arriba abajo, señal de que la foto viene acostada. */
export interface Renglon { t: string; c: number; x: number; y: number; w: number; h: number; de: boolean }
/** Letras que quedaron en el modelo; la posición 0 es "nada". */
const LETRAS = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÑñÁÉÍÓÚÜáéíóúü:;.,/-()";
const N = LETRAS.length + 1;
type Punto = [number, number];
interface Caja { cx: number; cy: number; w: number; h: number; a: number }

ort.env.wasm.wasmPaths = { wasm: new URL("onnxruntime-web/ort-wasm-simd-threaded.wasm", import.meta.url).href };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
const abrir = (f: string) => ort.InferenceSession.create(new URL(`/ocr/${f}-v6.onnx`, self.location.origin).href, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
let modelos: Promise<[ort.InferenceSession, ort.InferenceSession]> | null = null;
const cargar = () => (modelos ??= Promise.all([abrir("det"), abrir("rec")]).catch((e) => { modelos = null; throw e; }));

/** Píxeles a números entre -1 y 1, en el orden azul, verde, rojo con que se entrenó. */
function tensor(g: OffscreenCanvasRenderingContext2D, w: number, h: number) {
  const d = g.getImageData(0, 0, w, h).data, n = w * h, o = new Float32Array(n * 3);
  for (let i = 0, j = 0; i < n; i++, j += 4) { o[i] = d[j + 2] / 127.5 - 1; o[n + i] = d[j + 1] / 127.5 - 1; o[2 * n + i] = d[j] / 127.5 - 1; }
  return new ort.Tensor("float32", o, [1, 3, h, w]);
}
const lienzo = (w: number, h: number) => { const g = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; return g; };

/** Rectángulo inclinado más pequeño que encierra los puntos. */
function rectangulo(p: Punto[]): Caja {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const giro = (o: Punto, a: Punto, b: Punto) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const media = (l: Punto[]) => { const s: Punto[] = []; for (const q of l) { while (s.length > 1 && giro(s[s.length - 2], s[s.length - 1], q) <= 0) s.pop(); s.push(q); } s.pop(); return s; };
  const c = [...media(p), ...media([...p].reverse())];
  let m: Caja = { cx: 0, cy: 0, w: 0, h: 0, a: 0 }, area = Infinity;
  c.forEach((q, i) => {
    const r = c[(i + 1) % c.length], a = Math.atan2(r[1] - q[1], r[0] - q[0]), co = Math.cos(a), se = Math.sin(a);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of c) { const u = x * co + y * se, v = y * co - x * se; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w * h < area) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; area = w * h; m = { cx: u * co - v * se, cy: u * se + v * co, w, h, a }; }
  });
  // El texto corre a lo largo del lado mayor y de izquierda a derecha.
  if (m.h > m.w * 1.5) m = { ...m, w: m.h, h: m.w, a: m.a + Math.PI / 2 };
  while (m.a > Math.PI / 2) m.a -= Math.PI;
  while (m.a <= -Math.PI / 2) m.a += Math.PI;
  return m;
}

/** Manchas de texto del mapa que devuelve el primer modelo, cada una como caja algo más grande. */
function cajas(m: Float32Array, W: number, H: number): Caja[] {
  const vista = new Uint8Array(W * H), r: Caja[] = [], pila: number[] = [];
  for (let i = 0; i < m.length; i++) {
    if (vista[i] || m[i] <= 0.3) continue;
    const borde: Punto[] = [];
    let n = 0, suma = 0;
    pila.push(i); vista[i] = 1;
    while (pila.length) {
      const k = pila.pop()!, x = k % W, y = (k / W) | 0;
      let orilla = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      n++; suma += m[k];
      for (const [q, si] of [[k - 1, x > 0], [k + 1, x < W - 1], [k - W, y > 0], [k + W, y < H - 1]] as [number, boolean][]) {
        if (!si) continue;
        if (m[q] <= 0.3) orilla = true;
        else if (!vista[q]) { vista[q] = 1; pila.push(q); }
      }
      if (orilla) borde.push([x, y]);
    }
    if (n < 12 || suma / n < 0.55 || borde.length < 4) continue;
    const c = rectangulo(borde), d = (c.w * c.h * 1.6) / (2 * (c.w + c.h));
    if (Math.min(c.w, c.h) >= 3) r.push({ ...c, w: c.w + 2 * d, h: c.h + 2 * d });
  }
  return r;
}

async function leer(foto: ImageBitmap, lado: number, giro: number): Promise<Renglon[]> {
  const [det, rec] = await cargar(), acostada = giro % 180 !== 0;
  const fw = acostada ? foto.height : foto.width, fh = acostada ? foto.width : foto.height;
  // Foto derecha, a buen tamaño para recortar; y otra más pequeña para buscar el texto.
  const f = lienzo(fw, fh);
  f.translate(fw / 2, fh / 2); f.rotate((giro * Math.PI) / 180); f.drawImage(foto, -foto.width / 2, -foto.height / 2);
  const e = lado / Math.max(fw, fh), W = Math.max(32, Math.round((fw * e) / 32) * 32), H = Math.max(32, Math.round((fh * e) / 32) * 32), g = lienzo(W, H);
  g.drawImage(f.canvas, 0, 0, W, H);
  const mapa = (await det.run({ x: tensor(g, W, H) })).fetch_name_0.data as Float32Array, ex = fw / W, ey = fh / H, r: Renglon[] = [];
  for (const b of cajas(mapa, W, H)) {
    const w = b.w * ex, h = b.h * ey, rw = Math.min(1200, Math.max(24, Math.ceil((48 * w) / h))), k = lienzo(rw, 48);
    k.scale(rw / w, 48 / h); k.translate(w / 2, h / 2); k.rotate(-b.a); k.translate(-b.cx * ex, -b.cy * ey); k.drawImage(f.canvas, 0, 0);
    const o = (await rec.run({ x: tensor(k, rw, 48) })).fetch_name_0.data as Float32Array;
    let t = "", c = 0, n = 0, previa = 0;
    for (let i = 0; i < o.length; i += N) {
      let j = 0;
      for (let q = 1; q < N; q++) if (o[i + q] > o[i + j]) j = q;
      if (j && j !== previa) { t += LETRAS[j - 1]; c += o[i + j]; n++; }
      previa = j;
    }
    if (n && c / n > 0.5 && t.trim()) r.push({ t: t.trim(), c: c / n, x: (b.cx * ex) / fw, y: (b.cy * ey) / fh, w: w / fw, h: h / fh, de: Math.abs(b.a) > Math.PI / 4 });
  }
  return r.sort((a, b) => a.y - b.y);
}

self.onmessage = async ({ data: { n, archivo, lado, giro } }: MessageEvent<{ n: number; archivo: Blob; lado: number; giro: number }>) => {
  try {
    const foto = await createImageBitmap(archivo);
    const r = await leer(foto, lado, giro).finally(() => foto.close());
    self.postMessage({ n, r });
  } catch (e) { self.postMessage({ n, error: String(e) }); }
};
