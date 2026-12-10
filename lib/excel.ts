import ExcelJS from "exceljs";

interface FilaMes {
  punto: string;
  nombre: string;
  zona?: string;
  codigos: (number | null)[]; // un código 1–5 por día
}

export interface Visitas {
  /** Nombre corto del día de la semana de cada día del mes (Lun, Mar, ...). */
  dias: string[];
  /** Sin backups, ya ordenadas por zona. Un valor por día: true = visitada. */
  filas: { zona: string; punto: string; nombre: string; dias: boolean[] }[];
  /** Las backup: el punto de cada día y si fue visitada. */
  bk: { nombre: string; puntos: string[]; dias: boolean[] }[];
}

/** Sección debajo de la tabla principal (Ausencias, Vacaciones, ...): título con su color, encabezados y filas. */
export interface Seccion {
  titulo: string;
  color: string;
  cab: string[];
  filas: string[][];
}

export interface EntradaExcel {
  /** Las backup: nombre completo, estatus y el punto de cada día. */
  bk?: { nombre: string; codigos: (number | null)[]; puntos: string[] }[];
  visitas?: Visitas;
  titulo: string; // "Diciembre 2026"
  diasMes: number;
  /** Letra del día de la semana de cada día del mes (L K M J V S D). */
  letras: string[];
  /** Sin backups, ya ordenadas por zona. */
  filas: FilaMes[];
  secciones: Seccion[];
}

// Mismos colores que la app: 1 Asistencia, 2 Ausencia, 3 Incapacidad, 4 Libre, 5 Vacaciones.
const COLOR = ["", "CFE8C4", "F6B9A2", "FFE24A", "C9CACC", "7FD3F0"];
const FERIADO = "DCD0F5";
/** Letra oscura de cada color de sección. */
const TINTA: Record<string, string> = { F6B9A2: "9A3412", "7FD3F0": "0B5C75", FFE24A: "6B5600", CFE8C4: "2F6B2A", C9CACC: "47494B", DCD0F5: "4B3FA0", E3ECEF: "57585A" };
/** Mezcla un color con blanco: p = 1 deja el color, p = 0 es blanco. */
const claro = (h: string, p: number) => h.match(/../g)!.map((x) => Math.round(255 - (255 - parseInt(x, 16)) * p).toString(16).padStart(2, "0")).join("").toUpperCase();
const GRIS = { style: "thin" as const, color: { argb: "FFC8CED1" } };

/** Borde gris claro en todas las celdas usadas de la hoja (títulos incluidos), sin quitar los que ya tienen. */
function bordes(ws: ExcelJS.Worksheet) {
  const nc = ws.columnCount;
  for (let r = 1; r <= ws.rowCount; r++)
    for (let c = 1; c <= nc; c++) {
      const x = ws.getCell(r, c), b = x.border || {};
      x.border = { top: b.top || GRIS, left: b.left || GRIS, bottom: b.bottom || GRIS, right: b.right || GRIS };
    }
}

/** Carta horizontal, una página de ancho y los dos primeros renglones repetidos en cada hoja impresa. */
function imprimir(ws: ExcelJS.Worksheet, titulo: string) {
  Object.assign(ws.pageSetup, {
    paperSize: 1, // carta
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "1:2",
    horizontalCentered: true,
    margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  });
  ws.headerFooter.oddHeader = "&C&B" + titulo;
}

/** Pestaña "Visitas", igual que la tabla de la app: por zona, celdas cuadradas, visitada = verde (el 1 no se ve).
 *  Debajo, las backup: en cada celda el punto de ese día; si fue visitada vale 1 (para el total) pero muestra el punto. */
function hojaVisitas(wb: ExcelJS.Workbook, e: EntradaExcel) {
  const v = e.visitas;
  if (!v || (!v.filas.length && !v.bk.length)) return;
  const ws = wb.addWorksheet("Visitas", { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  imprimir(ws, "Visitas " + e.titulo);
  const c0 = 3, cT = c0 + e.diasMes; // días desde la columna C; total al final
  const LADO = 5; // ancho de un día (≈40 px); el alto de la fila se pone igual para que quede cuadrada
  const ALTO = 30; // puntos ≈ 40 px
  ws.getColumn(1).width = 20;
  ws.getColumn(2).width = 15;
  for (let d = 0; d < e.diasMes; d++) ws.getColumn(c0 + d).width = LADO;
  ws.getColumn(cT).width = 6;
  const VERDE = "92D050";
  const pon = (c: ExcelJS.Cell, val: ExcelJS.CellValue, fondo?: string, fuente: Partial<ExcelJS.Font> = {}, izq = false) => {
    c.value = val;
    if (fondo) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fondo } };
    c.font = { size: 9, ...fuente };
    c.alignment = { horizontal: izq ? "left" : "center", vertical: "middle", wrapText: true };
    c.border = { top: GRIS, left: GRIS, bottom: GRIS, right: GRIS };
  };
  const une = (r1: number, c1: number, r2: number, c2: number, val: ExcelJS.CellValue, fondo?: string, fuente: Partial<ExcelJS.Font> = {}, izq = false) => {
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) pon(ws.getCell(r, c), null, fondo, fuente, izq);
    if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2);
    pon(ws.getCell(r1, c1), val, fondo, fuente, izq);
  };
  const cab = { bold: true }, cab2 = { bold: true, color: { argb: "FFFFFFFF" } };
  const encabezado = (r: number, backup: boolean) => {
    if (backup) une(r, 1, r + 1, 2, "Nombre", "548235", cab2);
    else {
      une(r, 1, r + 1, 1, "Nombre", "548235", cab2);
      une(r, 2, r + 1, 2, "Punto", "548235", cab2);
    }
    for (let d = 0; d < e.diasMes; d++) {
      pon(ws.getCell(r, c0 + d), v.dias[d], "92D050", { ...cab, size: 8 });
      pon(ws.getCell(r + 1, c0 + d), d + 1, "548235", cab2);
    }
    une(r, cT, r + 1, cT, "Total", "548235", cab2);
    return r + 2;
  };
  const total = (r: number, n: number) => {
    pon(ws.getCell(r, cT), { formula: `SUM(${ws.getCell(r, c0).address}:${ws.getCell(r, cT - 1).address})`, result: n }, undefined, { bold: true });
  };
  let r = encabezado(1, false), zona: string | null = null;
  for (const f of v.filas) {
    if (f.zona !== zona) {
      zona = f.zona;
      une(r, 1, r, cT, zona, "E3ECEF", { bold: true, size: 10 }, true);
      r++;
    }
    ws.getRow(r).height = ALTO;
    pon(ws.getCell(r, 1), f.nombre, undefined, {}, true);
    pon(ws.getCell(r, 2), f.punto, undefined, {}, true);
    f.dias.forEach((x, d) => (x ? pon(ws.getCell(r, c0 + d), 1, VERDE, { color: { argb: "FF" + VERDE } }) : pon(ws.getCell(r, c0 + d), null)));
    total(r, f.dias.filter(Boolean).length);
    r++;
  }
  if (v.bk.length) {
    r++; // fila en blanco
    ws.getCell(r, 1).value = "Backups";
    ws.getCell(r, 1).font = { bold: true, size: 11 };
    r = encabezado(r + 1, true);
    for (const f of v.bk) {
      ws.getRow(r).height = ALTO;
      une(r, 1, r, 2, f.nombre, undefined, {}, true);
      f.dias.forEach((x, d) => {
        const c = ws.getCell(r, c0 + d), p = f.puntos[d] || "";
        if (x) {
          pon(c, 1, VERDE, { size: 6, bold: true });
          c.numFmt = `"${(p || "Visitada").replace(/"/g, "")}"`; // vale 1 para el total, pero se ve el punto
        } else pon(c, p || null, undefined, { size: 6, color: { argb: "FF57585A" } });
      });
      total(r, f.dias.filter(Boolean).length);
      r++;
    }
  }
  // Separación entre semanas: borde grueso a la izquierda de cada lunes.
  const grueso = { style: "medium" as const, color: { argb: "FF57585A" } };
  v.dias.forEach((n, d) => {
    if (n !== "Lun" || d === 0) return;
    for (let i = 1; i < r; i++) {
      const c = ws.getCell(i, c0 + d);
      if (c.border) c.border = { ...c.border, left: grueso };
    }
  });
  bordes(ws);
}

/** Tabla del mes con números 1–5 (el color sale del número), por zona, y totales.
 *  En "Backups" el nombre ocupa A:B y cada día muestra el punto de ese día sobre el color del estatus (el número sigue ahí para los totales). */
function hojaMes(wb: ExcelJS.Workbook, nombre: string, e: EntradaExcel, filas: (FilaMes & { puntos?: string[] })[], backup: boolean) {
  const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  imprimir(ws, (backup ? "Backups " : "Asistencia ") + e.titulo);
  const c0 = 3; // los días empiezan en la columna C
  const cT = c0 + e.diasMes; // totales después del último día
  const ult = cT + 4;
  ws.getColumn(1).width = 22;
  ws.getColumn(2).width = backup ? 16 : 38;
  for (let d = 0; d < e.diasMes; d++) ws.getColumn(c0 + d).width = backup ? 10 : 4;
  for (let k = 0; k < 5; k++) ws.getColumn(cT + k).width = 5;

  const cab = (r: number, fondo: string, color = "1D2326") => {
    for (let c = 1; c <= ult; c++) {
      const x = ws.getCell(r, c);
      x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fondo } };
      x.font = { bold: true, color: { argb: "FF" + color } };
      x.alignment = { horizontal: "center", vertical: "middle" };
    }
  };
  if (backup) {
    ws.mergeCells(1, 1, 1, 2);
    ws.mergeCells(2, 1, 2, 2);
    ws.getCell(1, 1).value = "NOMBRE";
    ws.getCell(2, 1).value = e.titulo.toUpperCase();
  } else {
    ws.getCell(1, 1).value = "PUNTO";
    ws.getCell(1, 2).value = "NOMBRE";
    ws.getCell(2, 2).value = e.titulo.toUpperCase();
  }
  for (let d = 1; d <= e.diasMes; d++) ws.getCell(1, c0 + d - 1).value = d;
  for (let k = 1; k <= 5; k++) ws.getCell(1, cT + k - 1).value = k;
  for (let d = 1; d <= e.diasMes; d++) ws.getCell(2, c0 + d - 1).value = e.letras[d - 1];
  ws.mergeCells(2, cT, 2, ult);
  ws.getCell(2, cT).value = "Totales";
  cab(1, "92D050");
  cab(2, "548235", "FFFFFF");

  let r = 3, zona: string | null = null;
  for (const f of filas) {
    if (!backup && f.zona !== zona) {
      zona = f.zona ?? "";
      ws.mergeCells(r, 1, r, ult);
      const z = ws.getCell(r, 1);
      z.value = zona;
      z.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE3ECEF" } };
      z.font = { bold: true, size: 10, color: { argb: "FF57585A" } };
      z.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
      r++;
    }
    if (backup) ws.mergeCells(r, 1, r, 2);
    else ws.getCell(r, 1).value = f.punto;
    ws.getCell(r, backup ? 1 : 2).value = f.nombre;
    ws.getCell(r, 1).alignment = { vertical: "middle", wrapText: true };
    ws.getCell(r, 2).alignment = { vertical: "middle", wrapText: true };
    f.codigos.forEach((v, d) => {
      const c = ws.getCell(r, c0 + d), p = backup ? (f.puntos || [])[d] || "" : "";
      if (v) c.value = v;
      else if (p) c.value = p;
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: !v };
      if (!backup) return;
      c.font = { size: 7, bold: true, color: { argb: "FF1D2326" } };
      // Con estatus: el número queda (para los totales) pero se ve el punto, o nada si no tiene punto.
      if (v) {
        c.numFmt = p ? `"${p.replace(/"/g, "")}"` : ";;;";
        c.alignment = { ...c.alignment, shrinkToFit: true };
      }
    });
    const a = ws.getCell(r, c0).address, z = ws.getCell(r, c0 + e.diasMes - 1).address;
    for (let k = 1; k <= 5; k++) {
      const c = ws.getCell(r, cT + k - 1);
      c.value = { formula: `COUNTIF(${a}:${z},${k})`, result: f.codigos.filter((x) => x === k).length };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.font = { bold: true };
    }
    if (backup) ws.getRow(r).height = 30;
    r++;
  }
  const ultima = Math.max(3, r - 1);
  // El color sale solo del número: si Nuria cambia 1 por 2, la celda cambia de color (en la principal el número se esconde).
  ws.addConditionalFormatting({
    ref: `${ws.getCell(3, c0).address}:${ws.getCell(ultima, c0 + e.diasMes - 1).address}`,
    rules: [1, 2, 3, 4, 5].map((k) => ({
      type: "cellIs" as const,
      operator: "equal" as const,
      formulae: [String(k)],
      priority: k,
      style: {
        fill: { type: "pattern" as const, pattern: "solid" as const, bgColor: { argb: "FF" + COLOR[k] } },
        ...(backup ? {} : { font: { color: { argb: "FF" + COLOR[k] } } }),
      },
    })),
  });
  for (let k = 1; k <= 5; k++) {
    const t = ws.getCell(1, cT + k - 1);
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + COLOR[k] } };
  }
  return { ws, ultima, ult };
}

/** Secciones debajo de la tabla: barra de título con el color de la sección, encabezados en un tono claro y filas alternadas. */
function secciones(ws: ExcelJS.Worksheet, r: number, ult: number, ss: Seccion[]) {
  const ancho = (c1: number, c2: number) => {
    let w = 0;
    for (let c = c1; c <= c2; c++) w += ws.getColumn(c).width || 9;
    return w;
  };
  for (const s of ss) {
    r++; // una fila de aire entre secciones
    const tinta = TINTA[s.color] || "1D2326";
    const n = s.cab.length, resto = ult - 13, mitad = 13 + Math.ceil(resto / 2);
    // Columnas: Nombre (A:B), Punto (C:M) y el resto repartido; una sola columna = todo el ancho.
    const tramos: [number, number][] = n === 1 ? [[1, ult]] : [[1, 2], [3, 13], ...(n === 3 ? [[14, ult] as [number, number]] : [[14, mitad], [mitad + 1, ult]] as [number, number][])];
    const fila = (vals: string[], fondo: string, fuente: Partial<ExcelJS.Font>, alto?: number) => {
      tramos.forEach(([c1, c2], i) => {
        if (c2 > c1) ws.mergeCells(r, c1, r, c2);
        for (let c = c1; c <= c2; c++) ws.getCell(r, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fondo } };
        const x = ws.getCell(r, c1);
        x.value = vals[i] ?? "";
        x.font = { size: 10, color: { argb: "FF1D2326" }, ...fuente };
        x.alignment = { horizontal: "left", vertical: "middle", wrapText: true, indent: 1 };
      });
      const lineas = Math.max(1, ...tramos.map(([c1, c2], i) => Math.ceil(String(vals[i] ?? "").length / Math.max(8, ancho(c1, c2) * 1.05))));
      ws.getRow(r).height = alto ?? Math.max(18, lineas * 14);
      r++;
    };
    ws.mergeCells(r, 1, r, ult);
    const t = ws.getCell(r, 1);
    t.value = `${s.titulo.toUpperCase()}   ·   ${s.filas.length}`;
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + s.color } };
    t.font = { bold: true, size: 11, color: { argb: "FF" + tinta } };
    t.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    t.border = { left: { style: "thick", color: { argb: "FF" + tinta } } };
    ws.getRow(r).height = 24;
    r++;
    if (n > 1) fila(s.cab, claro(s.color, 0.4), { bold: true, size: 9, color: { argb: "FF" + tinta } }, 18);
    s.filas.forEach((f, i) => fila(f, i % 2 ? claro(s.color, 0.12) : "FFFFFF", n > 1 ? { bold: false } : {}));
    if (n > 1) for (let k = r - s.filas.length; k < r; k++) ws.getCell(k, 1).font = { size: 10, bold: true, color: { argb: "FF1D2326" } };
  }
}

export async function crearExcel(e: EntradaExcel): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const { ws, ultima, ult } = hojaMes(wb, e.titulo.slice(0, 31), e, e.filas, false);
  secciones(ws, ultima + 2, ult, e.secciones || []);
  if (e.bk && e.bk.length) hojaMes(wb, "Backups", e, e.bk.map((b) => ({ ...b, punto: "" })), true);
  hojaVisitas(wb, e);
  wb.worksheets.forEach((w) => w.name !== "Visitas" && bordes(w));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

interface FilaSemana {
  nombre: string;
  he: string; // horario de entrada y salida, "8:00"
  hs: string;
  celdas: { e: string; s: string; codigo: number | null; tardia: boolean; sant?: boolean }[]; // e y s ya en formato "8:44"
}

export interface EntradaSemana {
  /** Las backup van debajo en la misma hoja: sin columna Punto, con el punto de cada día encima de sus horas. */
  bk?: (FilaSemana & { puntos: string[] })[];
  titulo: string; // "Marcas 7–13 dic 2026"
  dias: string[]; // "L 7", "K 8", ...
  /** Días feriados de la semana: la columna se resalta (encabezado y celdas sin estatus). */
  fer?: boolean[];
  /** Ya ordenadas por zona. */
  filas: (FilaSemana & { punto: string; zona: string })[];
}

/** Marcas de una semana en UNA hoja, igual que la pantalla: la tabla principal y debajo la de Backups. Carta horizontal. */
export async function crearExcelSemana(e: EntradaSemana): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  hojaSemana(wb, e.titulo.slice(0, 31), e);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Principal: Nombre | Punto | Horario (Entrada, Salida) | cada día (Entrada, Salida), con filas de zona.
 *  Backups (debajo): Nombre ocupa Nombre+Punto para que los días queden alineados; dos filas por persona (punto del día arriba, horas abajo). */
function hojaSemana(wb: ExcelJS.Workbook, nombre: string, e: EntradaSemana) {
  const c0 = 3; // columna del horario
  const dc = c0 + 2; // primera columna de los días
  const ult = dc + e.dias.length * 2 - 1;
  const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 2 }] });
  imprimir(ws, e.titulo);
  ws.getColumn(1).width = 20;
  ws.getColumn(2).width = 15;
  for (let c = c0; c <= ult; c++) ws.getColumn(c).width = 5.7;

  const fer = (i: number) => !!(e.fer && e.fer[i]);
  const pon = (c: ExcelJS.Cell, v: ExcelJS.CellValue, fondo?: string, fuente: Partial<ExcelJS.Font> = {}, izq = false) => {
    c.value = v;
    if (fondo) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fondo } };
    c.font = { size: 9, ...fuente };
    c.alignment = { horizontal: izq ? "left" : "center", vertical: "middle", wrapText: true };
    c.border = { top: GRIS, left: GRIS, bottom: GRIS, right: GRIS };
  };
  /** Pone el valor en un rango (combinado si es más de una celda) con borde en todas sus celdas. */
  const une = (r1: number, c1: number, r2: number, c2: number, v: ExcelJS.CellValue, fondo?: string, fuente: Partial<ExcelJS.Font> = {}, izq = false) => {
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) pon(ws.getCell(r, c), null, fondo, fuente, izq);
    if (r1 !== r2 || c1 !== c2) ws.mergeCells(r1, c1, r2, c2);
    pon(ws.getCell(r1, c1), v, fondo, fuente, izq);
  };
  const cab = { bold: true }, cab2 = { bold: true, color: { argb: "FFFFFFFF" } }, cabF = { bold: true, color: { argb: "FF4B3FA0" } };
  const encabezado = (r: number, backup: boolean) => {
    if (backup) une(r, 1, r + 1, 2, "Nombre", "548235", cab2);
    else {
      une(r, 1, r + 1, 1, "Nombre", "548235", cab2);
      une(r, 2, r + 1, 2, "Punto", "548235", cab2);
    }
    une(r, c0, r, c0 + 1, "Horario", "92D050", cab);
    e.dias.forEach((d, i) => une(r, dc + i * 2, r, dc + i * 2 + 1, d,fer(i) ? FERIADO : "92D050", fer(i) ? cabF : cab));
    for (let c = c0; c <= ult; c += 2) {
      const f = c >= dc && fer((c - dc) / 2);
      pon(ws.getCell(r + 1, c), "Entrada", f ? FERIADO : "548235", f ? cabF : cab2);
      pon(ws.getCell(r + 1, c + 1), "Salida", f ? FERIADO : "548235", f ? cabF : cab2);
    }
    return r + 2;
  };
  const NOMBRE = ["", "Asistencia", "Ausencia", "Incapacidad", "Libre", "Vacaciones"];
  const rojo = { bold: true, color: { argb: "FFB3171F" } };
  /** Filas de una tabla desde la fila r; devuelve la siguiente fila libre. */
  const tabla = (r: number, filas: (FilaSemana & { punto?: string; zona?: string; puntos?: string[] })[], backup: boolean) => {
    let zona: string | null = null;
    for (const f of filas) {
      if (!backup && f.zona !== zona) {
        zona = f.zona ?? "";
        une(r, 1, r, ult, zona, "E3ECEF", { bold: true, size: 10 }, true);
        r++;
      }
      const rh = backup ? r + 1 : r; // fila de las horas
      if (backup) une(r, 1, rh, 2, f.nombre, undefined, {}, true);
      else {
        une(r, 1, r, 1, f.nombre, undefined, {}, true);
        une(r, 2, r, 2, f.punto ?? "", undefined, {}, true);
      }
      une(r, c0, rh, c0, f.he);
      une(r, c0 + 1, rh, c0 + 1, f.hs);
      f.celdas.forEach((c, i) => {
        const a = dc + i * 2, vacio = fer(i) ? FERIADO : undefined;
        if (backup) une(r, a, r, a + 1, (f.puntos || [])[i] || null, vacio || "F3F5F6", { bold: true, size: 8 });
        if (c.e || c.s) {
          const k = COLOR[c.codigo || 1];
          pon(ws.getCell(rh, a), c.e || "—", k, c.tardia ? rojo : {});
          pon(ws.getCell(rh, a + 1), c.s || "—", k, c.sant ? rojo : {});
        } else if (c.codigo) une(rh, a, rh, a + 1, NOMBRE[c.codigo], COLOR[c.codigo]);
        else {
          pon(ws.getCell(rh, a), null, vacio);
          pon(ws.getCell(rh, a + 1), null, vacio);
        }
      });
      r = rh + 1;
    }
    return r;
  };
  let r = tabla(encabezado(1, false), e.filas, false);
  if (e.bk && e.bk.length) {
    r++; // fila en blanco
    ws.getCell(r, 1).value = "Backups";
    ws.getCell(r, 1).font = { bold: true, size: 11 };
    tabla(encabezado(r + 1, true), e.bk, true);
  }
  bordes(ws);
}
