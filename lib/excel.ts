import ExcelJS from "exceljs";
import JSZip from "jszip"; // viene con ExcelJS
import { LOGO } from "./logo";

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
  /** Renglones en gris que no se cuentan en el título (no laboraron el feriado). */
  gris?: boolean[];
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
/** Encabezados de los totales: las 2 primeras letras del estatus. */
const TOT = ["", "As", "Au", "In", "Li", "Va"];

/** Punto y nombre en 2 líneas parejas, cortadas por palabras (igual que en la app). */
const dos = (s: string) => {
  const w = String(s || "").trim().split(/\s+/).filter(Boolean);
  let r = [w.join(" "), ""], m = 1e9;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), x = Math.max(a.length, b.length);
    if (x < m) { m = x; r = [a, b]; }
  }
  return r;
};
const d2 = (s: string) => dos(s).filter(Boolean).join("\n");
/** Ancho de columna para que la línea más larga (texto en 2 líneas) quepa sin partirse, con holgura porque Excel en el
 *  celular mide distinto. k ≈ ancho de una letra mayúscula según el tamaño (9 pt ≈ 1.15, 10 pt ≈ 1.25). */
const ancho2 = (xs: string[], k = 1.15, min = 8) => Math.max(min, Math.ceil(Math.max(0, ...xs.map((x) => Math.max(...dos(x).map((l) => l.length)))) * k) + 3);
const ALTO2 = 30; // alto de fila (pt) para 2 líneas de 9–10 pt
const relleno = (c: ExcelJS.Cell, color: string) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + color } });
/** Columnas auxiliares ocultas a la derecha (fuera de la impresión) con los códigos de cada día, para las fórmulas de totales. */
function auxiliares(ws: ExcelJS.Worksheet, desde: number, n: number) {
  for (let c = desde - 1; c < desde + n; c++) ws.getColumn(c).hidden = true;
}

/** Saltos de columna por hoja (posición de la hoja → columnas): ExcelJS no los escribe, se agregan al final con JSZip. */
type Saltos = Map<number, number[]>;
const PAGINA_PX = 1008; // ancho útil de carta horizontal con márgenes de 0.25" (≈ 10.5" a 96 px)
const px = (w: number) => w * 7 + 5;
/** Varias páginas de ancho con escala fija (para que la letra se lea): A:B y los 2 renglones de títulos se repiten en cada
 *  página y los días se reparten en bloques parejos (16/15 si cabe; si no, más bloques). fin = columnas de totales al final. */
function paginas(ws: ExcelJS.Worksheet, saltos: Saltos, pos: number, c0: number, dias: number, ultVisible: number) {
  const ancho = (c1: number, c2: number) => { let w = 0; for (let c = c1; c <= c2; c++) w += px(ws.getColumn(c).width || 9); return w; };
  const tit = ancho(1, 2), fin = ancho(c0 + dias, ultVisible);
  let k = 2, b = 0, escala = 0;
  for (; k <= dias; k++) {
    b = Math.ceil(dias / k);
    escala = Math.floor((PAGINA_PX / (tit + Math.max(ancho(c0, c0 + b - 1), ancho(c0 + dias - b, c0 + dias - 1) + fin))) * 100);
    if (escala >= 75) break;
  }
  Object.assign(ws.pageSetup, { fitToPage: false, scale: Math.min(100, escala), printTitlesColumn: "A:B", printArea: `A1:${ws.getCell(ws.rowCount, ultVisible).address}` });
  const s: number[] = [];
  for (let c = c0 + b - 1; c < c0 + dias - 1; c += b) s.push(c);
  saltos.set(pos, s);
}

/** Logo de Trixo en la primera fila; las tablas empiezan en la segunda. */
function logo(wb: ExcelJS.Workbook, ws: ExcelJS.Worksheet) {
  ws.getRow(1).height = 45;
  const id = wb.addImage({ base64: LOGO, extension: "png" });
  ws.addImage(id, { tl: { col: 0.08, row: 0.08 }, ext: { width: 104, height: 52 }, editAs: "oneCell" });
}

/** Borde gris claro en todas las celdas usadas de la hoja (títulos incluidos), sin quitar los que ya tienen. */
function bordes(ws: ExcelJS.Worksheet) {
  const nc = ws.columnCount;
  for (let r = 2; r <= ws.rowCount; r++)
    for (let c = 1; c <= nc; c++) {
      const x = ws.getCell(r, c), b = x.border || {};
      x.border = { top: b.top || GRIS, left: b.left || GRIS, bottom: b.bottom || GRIS, right: b.right || GRIS };
    }
}

/** Carta horizontal, una página de ancho y los tres primeros renglones (logo y títulos) repetidos en cada hoja impresa. */
function imprimir(ws: ExcelJS.Worksheet, titulo: string) {
  Object.assign(ws.pageSetup, {
    paperSize: 1, // carta
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "1:3",
    horizontalCentered: true,
    margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  });
  ws.headerFooter.oddHeader = "&C&B" + titulo;
}

/** Hoja "Visitas", igual que la tabla de la app: por zona, celdas cuadradas, visitada = verde (el 1 no se ve).
 *  Debajo, las backup: en cada celda el punto de ese día; si fue visitada vale 1 (para el total) pero muestra el punto. */
function hojaVisitas(wb: ExcelJS.Workbook, e: EntradaExcel, saltos: Saltos) {
  const v = e.visitas;
  if (!v || (!v.filas.length && !v.bk.length)) return;
  const ws = wb.addWorksheet("Visitas", { views: [{ state: "frozen", xSplit: 2, ySplit: 3 }] });
  imprimir(ws, "Visitas " + e.titulo);
  const c0 = 3, cT = c0 + e.diasMes, ax = cT + 2; // días desde la columna C; total al final; auxiliares ocultas después
  // Ancho de un día: el punto más largo de las backup en 2 líneas; alto para 2 líneas (cuadrada haría la impresión enorme).
  const LADO = ancho2(v.bk.flatMap((b) => b.puntos), 1.15, 5);
  const ALTO = ALTO2 + 6;
  ws.getColumn(1).width = ancho2(v.filas.map((f) => f.punto));
  ws.getColumn(2).width = Math.max(ancho2(v.filas.map((f) => f.nombre), 1.05), Math.ceil(ancho2(v.bk.map((b) => b.nombre), 1.05) - ws.getColumn(1).width!));
  for (let d = 0; d < e.diasMes; d++) ws.getColumn(c0 + d).width = LADO;
  ws.getColumn(cT).width = 6;
  auxiliares(ws, ax, e.diasMes);
  const VERDE = "92D050", LIBRE = COLOR[4];
  /** Domingo = libre de Nuria: gris con "Libre" (en backups en lugar del punto); si se visitó, verde. */
  const dom = (d: number) => v.dias[d] === "Dom";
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
      une(r, 1, r + 1, 1, "Punto", "548235", cab2);
      une(r, 2, r + 1, 2, "Nombre", "548235", cab2);
    }
    for (let d = 0; d < e.diasMes; d++) {
      pon(ws.getCell(r, c0 + d), v.dias[d], "92D050", { ...cab, size: 8 });
      pon(ws.getCell(r + 1, c0 + d), d + 1, "548235", cab2);
    }
    une(r, cT, r + 1, cT, "Total", "548235", cab2);
    return r + 2;
  };
  /** El 1 de cada visita va solo en la columna auxiliar oculta; el total la suma. */
  const total = (r: number, dias: boolean[]) => {
    dias.forEach((x, d) => (ws.getCell(r, ax + d).value = x ? 1 : null));
    pon(ws.getCell(r, cT), { formula: `SUM(${ws.getCell(r, ax).address}:${ws.getCell(r, ax + e.diasMes - 1).address})`, result: dias.filter(Boolean).length }, undefined, { bold: true });
  };
  logo(wb, ws);
  let r = encabezado(2, false), zona: string | null = null;
  for (const f of v.filas) {
    if (f.zona !== zona) {
      zona = f.zona;
      une(r, 1, r, cT, zona, "E3ECEF", { bold: true, size: 10 }, true);
      r++;
    }
    ws.getRow(r).height = ALTO;
    pon(ws.getCell(r, 1), d2(f.punto), undefined, {}, true);
    pon(ws.getCell(r, 2), d2(f.nombre), undefined, {}, true);
    f.dias.forEach((x, d) => pon(ws.getCell(r, c0 + d), dom(d) ? "Libre" : null, x ? VERDE : dom(d) ? LIBRE : undefined));
    total(r, f.dias);
    r++;
  }
  if (v.bk.length) {
    r++; // fila en blanco
    ws.getCell(r, 1).value = "Backups";
    ws.getCell(r, 1).font = { bold: true, size: 11 };
    r = encabezado(r + 1, true);
    for (const f of v.bk) {
      ws.getRow(r).height = ALTO;
      une(r, 1, r, 2, d2(f.nombre), undefined, {}, true);
      // Solo el nombre del punto (2 líneas) y el verde si fue visitada; ningún número (el 1 va en la auxiliar).
      f.dias.forEach((x, d) => pon(ws.getCell(r, c0 + d), dom(d) ? "Libre" : f.puntos[d] ? d2(f.puntos[d]) : null, x ? VERDE : dom(d) ? LIBRE : undefined));
      total(r, f.dias);
      r++;
    }
  }
  // Separación entre semanas: borde grueso a la izquierda de cada lunes.
  const grueso = { style: "medium" as const, color: { argb: "FF57585A" } };
  v.dias.forEach((n, d) => {
    if (n !== "Lun" || d === 0) return;
    for (let i = 2; i < r; i++) {
      const c = ws.getCell(i, c0 + d);
      if (c.border) c.border = { ...c.border, left: grueso };
    }
  });
  bordes(ws);
  paginas(ws, saltos, ws.id, c0, e.diasMes, cT);
}

/** Tabla del mes con números 1–5 (el color sale del número), por zona, y totales.
 *  En "Backups" el nombre ocupa A:B y cada día muestra el punto de ese día sobre el color del estatus (el número sigue ahí para los totales). */
function hojaMes(wb: ExcelJS.Workbook, nombre: string, e: EntradaExcel, filas: (FilaMes & { puntos?: string[] })[], backup: boolean, saltos?: Saltos) {
  const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 3 }] });
  imprimir(ws, (backup ? "Backups " : "Asistencia ") + e.titulo);
  const c0 = 3; // los días empiezan en la columna C
  const cT = c0 + e.diasMes; // totales después del último día
  const ult = cT + 4;
  const ax = ult + 2; // Backups: códigos en columnas auxiliares ocultas
  // Punto y Nombre en 2 líneas (10 pt); en Backups cada día tiene el ancho del punto más largo en 2 líneas (9 pt).
  const nom = ancho2(filas.map((f) => f.nombre), 1.25);
  ws.getColumn(1).width = backup ? Math.ceil(nom / 2) : ancho2(filas.map((f) => f.punto), 1.25);
  ws.getColumn(2).width = backup ? Math.ceil(nom / 2) : nom;
  const dia = backup ? ancho2(filas.flatMap((f) => f.puntos || []), 1.15, 5) : 4;
  for (let d = 0; d < e.diasMes; d++) ws.getColumn(c0 + d).width = dia;
  for (let k = 0; k < 5; k++) ws.getColumn(cT + k).width = 5;
  if (backup) auxiliares(ws, ax, e.diasMes);

  const cab = (r: number, fondo: string, color = "1D2326") => {
    for (let c = 1; c <= ult; c++) {
      const x = ws.getCell(r, c);
      x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + fondo } };
      x.font = { bold: true, color: { argb: "FF" + color } };
      x.alignment = { horizontal: "center", vertical: "middle" };
    }
  };
  logo(wb, ws);
  if (backup) {
    ws.mergeCells(2, 1, 2, 2);
    ws.mergeCells(3, 1, 3, 2);
    ws.getCell(2, 1).value = "NOMBRE";
    ws.getCell(3, 1).value = e.titulo.toUpperCase();
  } else {
    ws.getCell(2, 1).value = "PUNTO";
    ws.getCell(2, 2).value = "NOMBRE";
    ws.getCell(3, 2).value = e.titulo.toUpperCase();
  }
  for (let d = 1; d <= e.diasMes; d++) ws.getCell(2, c0 + d - 1).value = d;
  for (let k = 1; k <= 5; k++) ws.getCell(2, cT + k - 1).value = TOT[k];
  for (let d = 1; d <= e.diasMes; d++) ws.getCell(3, c0 + d - 1).value = e.letras[d - 1];
  ws.mergeCells(3, cT, 3, ult);
  ws.getCell(3, cT).value = "Totales";
  cab(2, "92D050");
  cab(3, "548235", "FFFFFF");

  let r = 4, zona: string | null = null;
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
    else ws.getCell(r, 1).value = d2(f.punto);
    ws.getCell(r, backup ? 1 : 2).value = d2(f.nombre);
    for (const k of [1, 2]) {
      ws.getCell(r, k).alignment = { vertical: "middle", wrapText: true };
      ws.getCell(r, k).font = { size: 10 };
    }
    f.codigos.forEach((v, d) => {
      const c = ws.getCell(r, c0 + d), p = backup ? (f.puntos || [])[d] || "" : "";
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      if (!backup) {
        if (v) c.value = v;
        return;
      }
      // Backups: ningún número; solo el color del estatus y, en Asistencia (1), el punto en 2 líneas. El código va a la auxiliar.
      ws.getCell(r, ax + d).value = v || null;
      c.font = { size: 9, color: { argb: "FF1D2326" } };
      if (v === 1 && p) c.value = d2(p);
      if (v) relleno(c, COLOR[v]);
    });
    const ca = backup ? ax : c0, a = ws.getCell(r, ca).address, z = ws.getCell(r, ca + e.diasMes - 1).address;
    for (let k = 1; k <= 5; k++) {
      const c = ws.getCell(r, cT + k - 1);
      c.value = { formula: `COUNTIF(${a}:${z},${k})`, result: f.codigos.filter((x) => x === k).length };
      c.alignment = { horizontal: "center", vertical: "middle" };
      c.font = { bold: true };
    }
    ws.getRow(r).height = ALTO2;
    r++;
  }
  const ultima = Math.max(4, r - 1);
  // Principal: el color sale solo del número (si Nuria cambia 1 por 2, la celda cambia de color) y el número se esconde.
  if (!backup) ws.addConditionalFormatting({
    ref: `${ws.getCell(4, c0).address}:${ws.getCell(ultima, c0 + e.diasMes - 1).address}`,
    rules: [1, 2, 3, 4, 5].map((k) => ({
      type: "cellIs" as const,
      operator: "equal" as const,
      formulae: [String(k)],
      priority: k,
      style: {
        fill: { type: "pattern" as const, pattern: "solid" as const, bgColor: { argb: "FF" + COLOR[k] } },
        font: { color: { argb: "FF" + COLOR[k] } },
      },
    })),
  });
  for (let k = 1; k <= 5; k++) {
    const t = ws.getCell(2, cT + k - 1);
    relleno(t, COLOR[k]);
    t.font = { bold: true, color: { argb: "FF" + TINTA[COLOR[k]] } };
  }
  if (backup && saltos) {
    paginas(ws, saltos, ws.id, c0, e.diasMes, ult);
  }
  return { ws, ultima, ult };
}

/** Secciones debajo de la tabla: barra de título con el color de la sección, encabezados en un tono claro y filas alternadas. */
function secciones(ws: ExcelJS.Worksheet, r: number, ult: number, ss: Seccion[], fijos?: [number, number][], negrita = 3) {
  const ancho = (c1: number, c2: number) => {
    let w = 0;
    for (let c = c1; c <= c2; c++) w += ws.getColumn(c).width || 9;
    return w;
  };
  for (const s of ss) {
    r++; // una fila de aire entre secciones
    const tinta = TINTA[s.color] || "1D2326";
    const n = s.cab.length, resto = ult - 13, mitad = 13 + Math.ceil(resto / 2);
    // Columnas: Punto (A:B), Nombre (C:M) y el resto repartido; una sola columna = todo el ancho.
    const tramos: [number, number][] = fijos ?? (n === 1 ? [[1, ult]] : [[1, 2], [3, 13], ...(n === 3 ? [[14, ult] as [number, number]] : [[14, mitad], [mitad + 1, ult]] as [number, number][])]);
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
    t.value = `${s.titulo.toUpperCase()}   ·   ${s.filas.filter((_, i) => !s.gris?.[i]).length}`;
    t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + s.color } };
    t.font = { bold: true, size: 11, color: { argb: "FF" + tinta } };
    t.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
    t.border = { left: { style: "thick", color: { argb: "FF" + tinta } } };
    ws.getRow(r).height = 24;
    r++;
    if (n > 1) fila(s.cab, claro(s.color, 0.4), { bold: true, size: 9, color: { argb: "FF" + tinta } }, 18);
    s.filas.forEach((f, i) => fila(f, s.gris?.[i] ? "F1F3F4" : i % 2 ? claro(s.color, 0.12) : "FFFFFF", s.gris?.[i] ? { color: { argb: "FF8A9398" } } : n > 1 ? { bold: false } : {}));
    if (n > 1) for (let k = r - s.filas.length; k < r; k++) if (!s.gris?.[k - r + s.filas.length]) ws.getCell(k, negrita).font = { size: 10, bold: true, color: { argb: "FF1D2326" } };
  }
  return r;
}

export async function crearExcel(e: EntradaExcel): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const { ws, ultima, ult } = hojaMes(wb, e.titulo.slice(0, 31), e, e.filas, false);
  secciones(ws, ultima + 2, ult, e.secciones || []);
  const saltos: Saltos = new Map();
  if (e.bk && e.bk.length) hojaMes(wb, "Backups", e, e.bk.map((b) => ({ ...b, punto: "" })), true, saltos);
  wb.worksheets.forEach(bordes);
  return conSaltos(Buffer.from(await wb.xlsx.writeBuffer()), saltos);
}

/** Visitas de supervisión del mes, en su propio archivo. */
export async function crearExcelVisitas(e: EntradaExcel): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(), saltos: Saltos = new Map();
  hojaVisitas(wb, e, saltos);
  return conSaltos(Buffer.from(await wb.xlsx.writeBuffer()), saltos);
}

/** Agrega los saltos de columna manuales (colBreaks) que ExcelJS no escribe; van justo después de headerFooter. */
async function conSaltos(buf: Buffer, saltos: Saltos): Promise<Buffer> {
  if (![...saltos.values()].some((s) => s.length)) return buf;
  const zip = await JSZip.loadAsync(buf);
  for (const [id, s] of saltos) {
    const f = `xl/worksheets/sheet${id}.xml`, x = await zip.file(f)?.async("string");
    if (!x || !s.length) continue;
    const brk = `<colBreaks count="${s.length}" manualBreakCount="${s.length}">${s.map((c) => `<brk id="${c}" max="1048575" man="1"/>`).join("")}</colBreaks>`;
    zip.file(f, x.replace("</headerFooter>", "</headerFooter>" + brk));
  }
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

interface FilaSemana {
  nombre: string;
  he: string; // horario de entrada y salida, "8:00"
  hs: string;
  celdas: { e: string; s: string; codigo: number | null; fe: string; fs: string }[]; // fe y fs: "mal" (tarde o antes de hora), "sin" (no marcó). e y s ya en formato "8:44"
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
  /** Tardías, salidas antes de hora y sin marcar, de la semana: [nombre, día, comentario]. Solo en este Excel (no en el del mes). */
  avisos?: string[][];
  /** Cambios de horario, punto o libre que empiezan en la semana (un texto cada uno). */
  cambios?: string[];
}

/** Marcas de una semana en UNA hoja, igual que la pantalla: la tabla principal y debajo la de Backups. Carta horizontal. */
export async function crearExcelSemana(e: EntradaSemana): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  hojaSemana(wb, e.titulo.slice(0, 31), e);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Principal: Punto | Nombre | Horario (Entrada, Salida) | cada día (Entrada, Salida), con filas de zona.
 *  Backups (debajo): Nombre ocupa Nombre+Punto para que los días queden alineados; dos filas por persona (punto del día arriba, horas abajo). */
function hojaSemana(wb: ExcelJS.Workbook, nombre: string, e: EntradaSemana) {
  const c0 = 3; // columna del horario
  const dc = c0 + 2; // primera columna de los días
  const ult = dc + e.dias.length * 2 - 1;
  const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", xSplit: 2, ySplit: 3 }] });
  imprimir(ws, e.titulo);
  logo(wb, ws);
  ws.getColumn(1).width = ancho2(e.filas.map((f) => f.punto));
  ws.getColumn(2).width = Math.max(ancho2(e.filas.map((f) => f.nombre), 1.05), ancho2((e.bk || []).map((f) => f.nombre), 1.05) - ws.getColumn(1).width!);
  // Entrada y Salida de un día juntas alcanzan para el punto más largo de las backup en 2 líneas.
  const dia = Math.max(5.7, Math.ceil(ancho2((e.bk || []).flatMap((f) => f.puntos), 1.15, 0) / 2));
  for (let c = c0; c <= ult; c++) ws.getColumn(c).width = dia;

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
      une(r, 1, r + 1, 1, "Punto", "548235", cab2);
      une(r, 2, r + 1, 2, "Nombre", "548235", cab2);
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
      if (backup) une(r, 1, rh, 2, d2(f.nombre), undefined, {}, true);
      else {
        une(r, 1, r, 1, d2(f.punto ?? ""), undefined, {}, true);
        une(r, 2, r, 2, d2(f.nombre), undefined, {}, true);
      }
      ws.getRow(r).height = ALTO2;
      une(r, c0, rh, c0, f.he);
      une(r, c0 + 1, rh, c0 + 1, f.hs);
      f.celdas.forEach((c, i) => {
        const a = dc + i * 2, vacio = fer(i) ? FERIADO : undefined;
        if (backup) une(r, a, r, a + 1, d2((f.puntos || [])[i] || "") || null, vacio || "F3F5F6");
        if (c.e || c.s) {
          const k = COLOR[c.codigo || 1];
          pon(ws.getCell(rh, a), c.e || (c.fe ? "No marcó" : "—"), c.fe === "sin" ? "FBE3DB" : k, c.fe ? rojo : {});
          pon(ws.getCell(rh, a + 1), c.s || (c.fs ? "No marcó" : "—"), c.fs === "sin" ? "FBE3DB" : k, c.fs ? rojo : {});
        } else if (c.codigo) une(rh, a, rh, a + 1, NOMBRE[c.codigo], COLOR[c.codigo]);
        else {
          pon(ws.getCell(rh, a), c.fe ? "No marcó" : null, c.fe ? "FBE3DB" : vacio, c.fe ? rojo : {});
          pon(ws.getCell(rh, a + 1), c.fs ? "No marcó" : null, c.fs ? "FBE3DB" : vacio, c.fs ? rojo : {});
        }
      });
      r = rh + 1;
    }
    return r;
  };
  let r = tabla(encabezado(2, false), e.filas, false);
  if (e.bk && e.bk.length) {
    r++; // fila en blanco
    ws.getCell(r, 1).value = "Backups";
    ws.getCell(r, 1).font = { bold: true, size: 11 };
    r = tabla(encabezado(r + 1, true), e.bk, true);
  }
  // Faltas de marca: Nombre (Punto+Nombre), Día (Horario) y el comentario en el resto.
  if (e.avisos && e.avisos.length)
    r = secciones(ws, r, ult, [{ titulo: "Tardías, salidas antes de hora y sin marcar", color: "F6B9A2", cab: ["Nombre", "Día", "Comentario"], filas: e.avisos }], [[1, 2], [c0, c0 + 1], [dc, ult]], 1);
  if (e.cambios && e.cambios.length)
    secciones(ws, r, ult, [{ titulo: "Cambios de la semana", color: "E3ECEF", cab: ["Cambio"], filas: e.cambios.map((t) => [t]) }]);
  bordes(ws);
}
