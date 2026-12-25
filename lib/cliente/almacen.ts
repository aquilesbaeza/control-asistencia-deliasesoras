/** Memoria de las fotos en el dispositivo: se copian enteras al elegirlas y se borran al guardar su marca. No salen de aquí. */

/** Lo que se guarda de cada foto. `huella` identifica la copia exacta aunque WhatsApp le cambie el nombre. */
export interface Guardada { huella: string; n: number; blob: Blob; mini: string; leida: boolean; id: number | null; parecidas: number[]; f: string; h: string; k: "e" | "s"; vista: boolean; nota: string }
/** Fotos cuya marca ya se guardó: si vuelven a subirlas, no se leen otra vez. */
export interface Hecha { huella: string; id: number; f: string; h: string; k: "e" | "s"; t: number }

export const TOPE = 500;
/** Lado mayor con el que se guarda una foto de cámara: alcanza para leerla y acercarla. */
const LADO = 2400, PESADA = 1.5e6;

/* ---------- Copiar ---------- */
const pausa = (ms: number) => new Promise((si) => setTimeout(si, ms));
const porLector = (f: File) => new Promise<ArrayBuffer>((si, no) => { const r = new FileReader(); r.onload = () => si(r.result as ArrayBuffer); r.onerror = () => no(r.error); r.readAsArrayBuffer(f); });
const porUrl = async (f: File) => { const u = URL.createObjectURL(f); try { return await (await fetch(u)).arrayBuffer(); } finally { URL.revokeObjectURL(u); } };
/** En Android el permiso para leer lo elegido vence solo; por eso se copia de una vez y se insiste por tres caminos. */
async function bytes(f: File) {
  let e: unknown;
  for (const espera of [0, 150, 500, 1200]) {
    if (espera) await pausa(espera);
    for (const leer of [(x: File) => x.arrayBuffer(), porLector, porUrl]) try { const b = await leer(f); if (b.byteLength) return b; } catch (x) { e = x; }
  }
  throw e ?? new Error("vacía");
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const dibujar = (m: ImageBitmap, w: number) => {
  const c = document.createElement("canvas"), t = c.getContext("2d")!;
  c.width = w; c.height = Math.max(1, Math.round((m.height * w) / m.width));
  t.imageSmoothingQuality = "high"; t.drawImage(m, 0, 0, c.width, c.height);
  return c;
};
const MINI = 144;
/** Copia la foto entera a la memoria de la app. Falla si el teléfono no la entrega o si no es una imagen. */
export async function copiar(f: File): Promise<{ huella: string; blob: Blob; mini: string }> {
  const b = await bytes(f), huella = hex(await crypto.subtle.digest("SHA-256", b));
  let blob = new Blob([b], { type: f.type || "image/jpeg" });
  const m = await createImageBitmap(blob);
  try {
    const mayor = Math.max(m.width, m.height);
    if (mayor > LADO && b.byteLength > PESADA) { const c = dibujar(m, Math.round((m.width * LADO) / mayor)); blob = (await new Promise<Blob | null>((si) => c.toBlob(si, "image/jpeg", 0.9))) ?? blob; }
    return { huella, blob, mini: dibujar(m, MINI).toDataURL("image/jpeg", 0.75) };
  } finally { m.close(); }
}

/* ---------- Guardar en el dispositivo ---------- */
let base: Promise<IDBDatabase | null> | null = null;
/** Si el navegador no deja guardar, las fotos siguen en memoria mientras la app esté abierta. */
const abrir = () => (base ??= new Promise((si) => {
  try {
    const r = indexedDB.open("fotos", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("cola", { keyPath: "huella" }); r.result.createObjectStore("hechas", { keyPath: "huella" }); };
    r.onsuccess = () => si(r.result); r.onerror = r.onblocked = () => si(null);
  } catch { si(null); }
}));
async function usar<T>(tienda: "cola" | "hechas", modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const d = await abrir();
  if (!d) return undefined;
  return new Promise((si) => {
    try {
      const t = d.transaction(tienda, modo), r = fn(t.objectStore(tienda));
      t.oncomplete = () => si(r ? r.result : undefined); t.onerror = t.onabort = () => si(undefined);
    } catch { si(undefined); }
  });
}
export const poner = (x: Guardada) => usar("cola", "readwrite", (s) => s.put({ huella: x.huella, n: x.n, blob: x.blob, mini: x.mini, leida: x.leida, id: x.id, parecidas: x.parecidas, f: x.f, h: x.h, k: x.k, vista: x.vista, nota: x.nota }));
export const sacar = (huellas: string[]) => usar("cola", "readwrite", (s) => { huellas.forEach((h) => s.delete(h)); });
export const todas = async (): Promise<Guardada[]> => ((await usar("cola", "readonly", (s) => s.getAll())) ?? []).sort((a: Guardada, b: Guardada) => a.n - b.n);
export const anotar = (l: Hecha[]) => usar("hechas", "readwrite", (s) => { l.forEach((x) => s.put(x)); });
const CADUCA = 45 * 864e5;
export async function hechas(): Promise<Map<string, Hecha>> {
  const l: Hecha[] = (await usar("hechas", "readonly", (s) => s.getAll())) ?? [], viejas = l.filter((x) => Date.now() - x.t > CADUCA);
  if (viejas.length) await usar("hechas", "readwrite", (s) => { viejas.forEach((x) => s.delete(x.huella)); });
  return new Map(l.filter((x) => !viejas.includes(x)).map((x) => [x.huella, x]));
}
/** ¿Queda poco espacio para lo que se va a copiar? */
export async function justo(peso: number) {
  try { const { quota, usage } = await navigator.storage.estimate(); void navigator.storage.persist?.(); return !!quota && quota - (usage ?? 0) < peso * 1.5 + 2e7; } catch { return false; }
}
