/** Arma lo que va en cada Excel y lo descarga. El formato lo pone lib/excel.ts. */
import type { EntradaExcel, EntradaSemana } from "../excel";
import { DIAS, MESES, S, antes, avisos, backups, cambios, delMes, dia, diasMes, dow, estatus, feriado, hcorta, horarioSemana, marca, mesDe, nombreX, porZona, puntoDe, puntosEntre, referencia, secciones, semana, tarde, titulo, tituloMes, visitada, type Persona } from "./datos";

export function datosSemana(): EntradaSemana & { tipo: string } {
  const sem = semana(S.sel), lista = delMes(mesDe(S.sel)), ref = referencia(sem), zonas = porZona(lista, ref);
  const fila = (a: Persona) => {
    const h = horarioSemana(a, sem[0]);
    return { nombre: titulo(a.nombre), he: hcorta(h.e) || "—", hs: hcorta(h.s) || "—", celdas: sem.map((f) => ({ e: hcorta(marca(a, f)?.e), s: hcorta(marca(a, f)?.s), codigo: estatus(a, f) || null, tardia: tarde(a, f), sant: antes(a, f) })) };
  };
  const fin = sem[6];
  return {
    tipo: "semana",
    titulo: `Marcas ${dia(sem[0])}–${dia(fin)} ${MESES[+fin.slice(5, 7) - 1].slice(0, 3).toLowerCase()} ${S.sel.slice(0, 4)}`,
    dias: sem.map((f, i) => `${DIAS[i]} ${dia(f)}`),
    filas: zonas.map(({ a, zona }) => { const ps = puntosEntre(a, sem[0], fin); return { ...fila(a), zona, punto: ps.length > 1 ? ps.filter(Boolean).join(" → ") : puntoDe(a, ref) }; }),
    fer: sem.map(feriado),
    bk: backups(lista).map((a) => ({ ...fila(a), puntos: sem.map((f) => puntoDe(a, f)) })),
    avisos: avisos([...zonas.map((x) => x.a), ...backups(lista)], sem),
    cambios: cambios(lista, sem[0], fin),
  };
}

export function datosMes(): EntradaExcel {
  const ym = mesDe(S.sel), ds = diasMes(ym), lista = delMes(ym), zonas = porZona(lista, referencia(ds)), bk = backups(lista);
  const ptos = (a: Persona) => puntosEntre(a, ds[0], ds[ds.length - 1]).filter(Boolean).join(" / "), cod = (a: Persona) => ds.map((f) => estatus(a, f) || null);
  return {
    titulo: tituloMes(S.sel),
    diasMes: ds.length,
    letras: ds.map((f) => ["D", "L", "K", "M", "J", "V", "S"][dow(f)]),
    filas: zonas.map(({ a, zona }) => ({ zona, punto: ptos(a), nombre: nombreX(a), codigos: cod(a) })),
    bk: bk.map((a) => ({ nombre: a.nombre, codigos: cod(a), puntos: ds.map((f) => puntoDe(a, f)) })),
    visitas: {
      dias: ds.map((f) => DIAS[(dow(f) + 6) % 7]),
      filas: zonas.map(({ a, zona }) => ({ zona, punto: ptos(a), nombre: titulo(a.nombre), dias: ds.map((f) => visitada(a, f)) })),
      bk: bk.map((a) => ({ nombre: titulo(a.nombre), puntos: ds.map((f) => puntoDe(a, f)), dias: ds.map((f) => visitada(a, f)) })),
    },
    secciones: secciones(ym).filter((s) => s.filas.length).map(({ titulo, color, cab, filas, gris }) => ({ titulo, color, cab, filas, gris })),
  };
}

const pedir = async (cuerpo: object) => {
  const r = await fetch("/api/excel", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error(String(r.status));
  return r.blob();
};
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Un clic baja tres archivos: las marcas de la semana, la asistencia del mes y las visitas del mes. */
export async function descargar() {
  const sem = datosSemana(), mes = datosMes();
  const nombres = [sem.titulo.replace("–", "-"), `Asistencia ${mes.titulo}`, `Visitas ${mes.titulo}`];
  // Primero se arman los tres: si uno falla, no queda una descarga a medias.
  const archivos = await Promise.all([pedir(sem), pedir(mes), pedir({ ...mes, tipo: "visitas" })]);
  for (const [i, b] of archivos.entries()) {
    // Una pausa entre uno y otro: si salen pegados, el navegador puede botar alguno.
    if (i) await espera(700);
    const url = URL.createObjectURL(b), a = document.createElement("a");
    a.href = url;
    a.download = nombres[i] + ".xlsx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
