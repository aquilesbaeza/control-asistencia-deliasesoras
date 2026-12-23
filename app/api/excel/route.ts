import { crearExcel, crearExcelSemana, crearExcelVisitas, type EntradaExcel, type EntradaSemana } from "@/lib/excel";

export async function POST(req: Request) {
  const entrada = (await req.json()) as EntradaExcel & Partial<EntradaSemana> & { tipo?: string };
  const buf = entrada.tipo === "semana" ? await crearExcelSemana(entrada as EntradaSemana) : entrada.tipo === "visitas" ? await crearExcelVisitas(entrada) : await crearExcel(entrada);
  const nombre = encodeURIComponent(`${entrada.tipo === "visitas" ? "Visitas" : "Asistencia"} ${entrada.titulo}.xlsx`);
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename*=UTF-8''${nombre}`,
    },
  });
}
