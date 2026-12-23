import { mkdir, readFile, writeFile } from "node:fs/promises";
import { get, put } from "@vercel/blob";

export const dynamic = "force-dynamic";

const NOMBRE = "estado.json";
const ARCHIVO = ".datos/estado.json";
const enNube = () => !!process.env.BLOB_READ_WRITE_TOKEN;

/** En Vercel guarda en Vercel Blob (privado); en la computadora (npm run dev) guarda en un archivo local. */
async function leer(): Promise<string | null> {
  if (enNube()) {
    const r = await get(NOMBRE, { access: "private", useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return new Response(r.stream).text();
  }
  return readFile(ARCHIVO, "utf8").catch(() => null);
}
async function guardar(texto: string) {
  if (enNube()) {
    await put(NOMBRE, texto, { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
    return;
  }
  await mkdir(".datos", { recursive: true });
  await writeFile(ARCHIVO, texto);
}

export async function GET(req: Request) {
  const texto = await leer().catch(() => null);
  if (new URL(req.url).searchParams.has("soloV")) {
    const v = texto ? (JSON.parse(texto).v ?? 0) : 0;
    return Response.json({ v, app: process.env.VERSION_APP }, { headers: { "cache-control": "no-store" } });
  }
  return new Response(texto ?? "null", { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

export async function PUT(req: Request) {
  const datos = await req.json();
  const v = Date.now();
  await guardar(JSON.stringify({ ...datos, v }));
  return Response.json({ v });
}
