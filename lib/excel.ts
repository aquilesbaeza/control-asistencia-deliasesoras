import ExcelJS from "exceljs";

interface FilaMes {
  punto: string;
  nombre: string;
  codigos: (number | null)[]; // un código 1–5 por día
}

export interface Visita {
  punto: string;
  nombre: string;
  /** Un valor por día del mes: null = no visitada; texto = visitada (en las backup, el punto de ese día). */
  dias: (string | null)[];
}

export interface EntradaExcel {
  /** Las backup: igual que las demás, más el punto, la entrada y la salida de cada día. */
  bk?: (FilaMes & { puntos: string[]; e: string[]; s: string[] })[];
  visitas?: Visita[];
  titulo: string; // "Diciembre 2026"
  diasMes: number;
  /** Letra del día de la semana de cada día del mes (L K M J V S D). */
  letras: string[];
  filas: FilaMes[];
  notas: { titulo: string; lineas: string[] }[];
}

// Mismos colores que la app: 1 Asistencia, 2 Ausencia, 3 Incapacidad, 4 Libre, 5 Vacaciones.
const COLOR = ["", "CFE8C4", "F6B9A2", "FFE24A", "C9CACC", "7FD3F0"];

/** Pestaña "Visitas": los puntos que Nuria visitó, un 1 en verde en cada día. */
function hojaVisitas(wb: ExcelJS.Workbook, e: EntradaExcel) {
  if (!e.visitas || !e.visitas.length) return;
  const ws = wb.addWorksheet("Visitas", { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  const cT = 3 + e.diasMes;
  ws.getColumn(1).width = 28;
  ws.getColumn(2).width = 38;
  for (let d = 0; d < e.diasMes; d++) ws.getColumn(3 + d).width = 4;
  ws.getColumn(cT).width = 9;
  ws.addRow(["PUNTO", "NOMBRE", ...e.letras.map((_, i) => i + 1), "TOTAL"]);
  ws.addRow(["", "VISITAS " + e.titulo.toUpperCase(), ...e.letras, ""]);
  [1, 2].forEach((r) =>
    ws.getRow(r).eachCell({ includeEmpty: true }, (c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: r === 1 ? "FF92D050" : "FF548235" } };
      c.font = { bold: true, color: { argb: r === 1 ? "FF1D2326" : "FFFFFFFF" } };
      c.alignment = { horizontal: "center" };
    }),
  );
  e.visitas.forEach((v, i) => {
    const r = 3 + i;
    ws.getCell(r, 1).value = v.punto;
    ws.getCell(r, 2).value = v.nombre;
    v.dias.forEach((p, d) => {
      if (p === null) return;
      const c = ws.getCell(r, 3 + d);
      c.value = 1;
      c.alignment = { horizontal: "center" };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF92D050" } };
      if (p) c.note = "Punto: " + p;
    });
    const t = ws.getCell(r, cT);
    t.value = { formula: `SUM(${ws.getCell(r, 3).address}:${ws.getCell(r, cT - 1).address})`, result: v.dias.filter((p) => p !== null).length };
    t.font = { bold: true };
    t.alignment = { horizontal: "center" };
  });
}

/** Tabla del mes con números 1–5, colores y totales. Con "backup" cada persona lleva debajo el punto, la entrada y la salida de cada día. */
function hojaMes(wb: ExcelJS.Workbook, nombre: string, e: EntradaExcel, filas: (FilaMes & { puntos?: string[]; e?: string[]; s?: string[] })[], backup: boolean) {
  const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  const c0 = 3; // los días empiezan en la columna C
  const cT = c0 + e.diasMes; // totales después del último día
  const alto = backup ? 4 : 1;
  ws.getColumn(1).width = 22;
  ws.getColumn(2).width = 38;
  for (let d = 0; d < e.diasMes; d++) ws.getColumn(c0 + d).width = backup ? 13 : 4;
  for (let k = 0; k < 5; k++) ws.getColumn(cT + k).width = 5;

  const cab = (r: number, fondo: string, color = "1D2326") => {
    ws.getRow(r).eachCell({ includeEmpty: true }, (c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fondo } };
      c.font = { bold: true, color: { argb: "FF" + color } };
      c.alignment = { horizontal: "center", vertical: "middle" };
    });
  };
  ws.getCell(1, 1).value = "PUNTO";
  ws.getCell(1, 2).value = "NOMBRE";
  for (let d = 1; d <= e.diasMes; d++) ws.getCell(1, c0 + d - 1).value = d;
  for (let k = 1; k <= 5; k++) ws.getCell(1, cT + k - 1).value = k;
  ws.getCell(2, 2).value = e.titulo.toUpperCase();
  for (let d = 1; d <= e.diasMes; d++) ws.getCell(2, c0 + d - 1).value = e.letras[d - 1];
  ws.mergeCells(2, cT, 2, cT + 4);
  ws.getCell(2, cT).value = "Totales";
  cab(1, "92D050");
  cab(2, "548235", "FFFFFF");

  const rangos: string[] = [];
  filas.forEach((f, i) => {
    const r = 3 + i * alto;
    ws.getCell(r, 1).value = f.punto;
    ws.getCell(r, 2).value = f.nombre;
    f.codigos.forEach((v, d) => {
      const c = ws.getCell(r, c0 + d);
      if (v) c.value = v;
      c.alignment = { horizontal: "center" };
    });
    const a = ws.getCell(r, c0).address, z = ws.getCell(r, c0 + e.diasMes - 1).address;
    rangos.push(`${a}:${z}`);
    for (let k = 1; k <= 5; k++) {
      const c = ws.getCell(r, cT + k - 1);
      c.value = { formula: `COUNTIF(${a}:${z},${k})`, result: f.codigos.filter((x) => x === k).length };
      c.alignment = { horizontal: "center" };
      c.font = { bold: true };
    }
    if (!backup) return;
    ws.getCell(r, 2).font = { bold: true };
    ([["Punto", f.puntos], ["Entrada", f.e], ["Salida", f.s]] as const).forEach(([titulo, valores], j) => {
      const fila = r + 1 + j;
      ws.getCell(fila, 2).value = titulo;
      ws.getCell(fila, 2).alignment = { horizontal: "right" };
      (valores || []).forEach((v, d) => {
        const c = ws.getCell(fila, c0 + d);
        if (v) c.value = v;
        c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        c.font = { size: j === 0 ? 9 : 10, bold: j === 0 };
      });
    });
    ws.getRow(r + 3).eachCell({ includeEmpty: true }, (c) => (c.border = { bottom: { style: "medium", color: { argb: "FF548235" } } }));
  });
  const ultima = 2 + Math.max(1, filas.length * alto);
  // El color sale solo del número: si Nuria cambia 1 por 2, la celda cambia de color y el número se esconde.
  const ref = backup && rangos.length ? rangos.join(" ") : `${ws.getCell(3, c0).address}:${ws.getCell(ultima, c0 + e.diasMes - 1).address}`;
  ws.addConditionalFormatting({
    ref,
    rules: [1, 2, 3, 4, 5].map((k) => ({
      type: "cellIs" as const,
      operator: "equal" as const,
      formulae: [String(k)],
      priority: k,
      style: { fill: { type: "pattern" as const, pattern: "solid" as const, bgColor: { argb: "FF" + COLOR[k] } }, font: { color: { argb: "FF" + COLOR[k] } } },
    })),
  });
  for (let k = 1; k <= 5; k++) {
    const t = ws.getCell(1, cT + k - 1);
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + COLOR[k] } };
  }
  return { ws, ultima };
}

export async function crearExcel(e: EntradaExcel): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const { ws, ultima } = hojaMes(wb, e.titulo.slice(0, 31), e, e.filas, false);

  // Notas debajo de la tabla.
  let r = ultima + 2;
  for (const n of e.notas) {
    ws.getCell(r, 1).value = n.titulo;
    ws.getCell(r, 1).font = { bold: true, color: { argb: "FF1F6FB5" } };
    r++;
    for (const l of n.lineas) ws.getCell(r++, 1).value = l;
    r++;
  }
  if (e.bk && e.bk.length) hojaMes(wb, "Backups", e, e.bk, true);
  hojaVisitas(wb, e);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

interface FilaSemana {
  punto: string;
  nombre: string;
  celdas: { e: string; s: string; codigo: number | null; tardia: boolean; avisos?: string[] }[]; // e y s ya en formato "8:44 AM"
}

export interface EntradaSemana {
  bk?: (FilaSemana & { puntos: string[] })[];
  titulo: string; // "Marcas 7–13 dic 2026"
  dias: string[]; // "L 7", "K 8", ...
  filas: FilaSemana[];
}

/** Marcas de una semana: una pareja de columnas Entrada / Salida por día, con los mismos colores del Excel. */
export async function crearExcelSemana(e: EntradaSemana): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  hojaSemana(wb, e.titulo.slice(0, 31), e, e.filas, false);
  if (e.bk && e.bk.length) hojaSemana(wb, "Backups", e, e.bk, true);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Tabla de la semana. Con "backup" cada persona lleva debajo el punto de cada día. */
function hojaSemana(wb: ExcelJS.Workbook, nombre: string, e: EntradaSemana, filas: (FilaSemana & { puntos?: string[] })[], backup: boolean) {
  const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  const alto = backup ? 2 : 1;
  ws.getColumn(1).width = 22;
  ws.getColumn(2).width = 38;
  e.dias.forEach((_, i) => {
    ws.getColumn(3 + i * 2).width = 11;
    ws.getColumn(4 + i * 2).width = 11;
  });
  const fondo = (c: ExcelJS.Cell, argb: string, color = "1D2326", bold = true) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + argb } };
    c.font = { bold, color: { argb: "FF" + color } };
    c.alignment = { horizontal: "center", vertical: "middle" };
  };
  ws.getCell(1, 1).value = "PUNTO";
  ws.getCell(1, 2).value = "NOMBRE";
  fondo(ws.getCell(1, 1), "92D050");
  fondo(ws.getCell(1, 2), "92D050");
  fondo(ws.getCell(2, 1), "548235", "FFFFFF");
  fondo(ws.getCell(2, 2), "548235", "FFFFFF");
  ws.getCell(2, 2).value = e.titulo;
  e.dias.forEach((d, i) => {
    ws.mergeCells(1, 3 + i * 2, 1, 4 + i * 2);
    ws.getCell(1, 3 + i * 2).value = d;
    fondo(ws.getCell(1, 3 + i * 2), "92D050");
    ws.getCell(2, 3 + i * 2).value = "Entrada";
    ws.getCell(2, 4 + i * 2).value = "Salida";
    fondo(ws.getCell(2, 3 + i * 2), "548235", "FFFFFF");
    fondo(ws.getCell(2, 4 + i * 2), "548235", "FFFFFF");
  });
  const NOMBRE = ["", "Asistencia", "Ausencia", "Incapacidad", "Libre", "Vacaciones"];
  filas.forEach((f, r) => {
    const fila = 3 + r * alto;
    ws.getCell(fila, 1).value = f.punto;
    ws.getCell(fila, 2).value = f.nombre;
    f.celdas.forEach((c, i) => {
      const a = ws.getCell(fila, 3 + i * 2), b = ws.getCell(fila, 4 + i * 2);
      if (c.e || c.s) {
        a.value = c.e || "—";
        b.value = c.s || "—";
        fondo(a, COLOR[1], c.tardia ? "B3171F" : "1D2326", c.tardia);
        fondo(b, COLOR[1], "1D2326", false);
        if (c.avisos && c.avisos.length) a.note = c.avisos.join("\n");
        if (c.avisos && c.avisos.length) a.border = { bottom: { style: "medium", color: { argb: "FFE8A317" } } };
      } else if (c.codigo && c.codigo !== 1) {
        ws.mergeCells(fila, 3 + i * 2, fila, 4 + i * 2);
        a.value = NOMBRE[c.codigo];
        fondo(a, COLOR[c.codigo]);
      }
    });
    if (!backup) return;
    ws.getCell(fila + 1, 2).value = "Punto";
    ws.getCell(fila + 1, 2).alignment = { horizontal: "right" };
    (f.puntos || []).forEach((p, i) => {
      ws.mergeCells(fila + 1, 3 + i * 2, fila + 1, 4 + i * 2);
      const c = ws.getCell(fila + 1, 3 + i * 2);
      c.value = p;
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      c.font = { size: 9, bold: true };
    });
    ws.getRow(fila + 1).eachCell({ includeEmpty: true }, (c) => (c.border = { bottom: { style: "medium", color: { argb: "FF548235" } } }));
  });
  // Observaciones: los avisos de las celdas, escritos debajo de la tabla.
  const obs: string[] = [];
  filas.forEach((f) => f.celdas.forEach((c, i) => (c.avisos || []).forEach((t) => obs.push(`${f.nombre} · ${e.dias[i]} · ${t}`))));
  if (obs.length) {
    let r = 4 + filas.length * alto;
    ws.getCell(r, 1).value = "OBSERVACIONES";
    ws.getCell(r, 1).font = { bold: true, color: { argb: "FF1F6FB5" } };
    obs.forEach((t) => (ws.getCell(++r, 1).value = t));
  }
}
