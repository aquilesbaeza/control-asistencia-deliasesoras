/**
 * Prueba el motor de lectura con fotos reales, desde la terminal.
 *   npx tsx scripts/probar-foto.ts lista.json AAAA-MM-DD foto1.jpg foto2.jpg ...
 * lista.json: [{ "id": "1", "nombre": "Nombre Completo", "punto": "Punto" }, ...]
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { leerFoto } from "../lib/lectura/motor";
import type { Asesora } from "../lib/lectura/tipos";
import { crearAdaptadorNode } from "./adaptador-node";

async function main() {
  const [listaPath, fecha, ...fotos] = process.argv.slice(2);
  const lista: Asesora[] = JSON.parse(readFileSync(listaPath, "utf8"));
  const { adaptador, cerrar } = await crearAdaptadorNode();
  for (const foto of fotos) {
    const t0 = Date.now();
    const l = await leerFoto(readFileSync(foto), adaptador, lista, { fecha, marcasHoy: {}, horarios: {} });
    const quien = lista.find((a) => a.id === l.asesoraId);
    const cand = l.candidatas.slice(0, 3).map((c) => `${lista.find((a) => a.id === c.id)?.nombre}(${c.puntaje.toFixed(2)})`).join(", ");
    console.log(
      `${basename(foto).padEnd(8)} ${String(Date.now() - t0).padStart(5)}ms ${l.estado.padEnd(8)} | ${quien ? `${quien.nombre} · ${quien.punto}` : `(${l.nombreEstado}: ${cand || "-"})`} | ${l.tipo ?? "?"} ${l.hora ?? "??:??"} [${l.horaEstado}] fecha:${l.fechaEstado}${l.avisos.length ? " | " + l.avisos.join(" / ") : ""}`,
    );
  }
  await cerrar();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
