import assert from "node:assert/strict";
import { test } from "node:test";
import { interpretar as interpretarCorridas } from "./interpretar";
import type { Asesora, ContextoDia } from "./tipos";

// Una sola lectura de la foto, repetida: equivale a que dos lecturas coinciden.
const interpretar = (lineas: string[], lista: Asesora[], c: ContextoDia) => interpretarCorridas([lineas, lineas], lista, c);

// Lista de prueba con nombres inventados.
const lista: Asesora[] = [
  { id: "1", nombre: "Carla Vega Solís", punto: "MXM Guayabos" },
  { id: "2", nombre: "Gabriela Solís Mora", punto: "MXM Sabanilla" },
  { id: "3", nombre: "Gabriela Soto Mora", punto: "MXM Tejar" },
  { id: "4", nombre: "Elena Mora Pérez", punto: "Walmart Heredia" },
  { id: "5", nombre: "Ana Lucía Rojas Mora", punto: "MXM San Ramón" },
];
const ctx = (extra: Partial<ContextoDia> = {}): ContextoDia => ({
  fecha: "2026-12-07",
  marcasHoy: {},
  horarios: {},
  ...extra,
});

test("foto clara: nombre, hora y fecha", () => {
  const l = interpretar(["TRIXO", "08:44 AM", "Lunes, Diciembre 07, 2026", "CARLA VEGA SOLIS", "113920252", "DELIASESORA"], lista, ctx());
  assert.equal(l.estado, "ok");
  assert.equal(l.asesoraId, "1");
  assert.equal(l.hora, "08:44");
  assert.equal(l.tipo, "entrada");
  assert.equal(l.fechaEstado, "coincide");
});

test("el gafete sale cortado: se completa con la lista", () => {
  const l = interpretar(["08:44 AM", "ARLA VEGA SOLIS"], lista, ctx());
  assert.equal(l.asesoraId, "1");
  assert.equal(l.nombreEstado, "reconocida");
});

test("la cédula no se confunde con una hora", () => {
  const l = interpretar(["CARLA VEGA SOLIS", "113920252"], lista, ctx());
  assert.equal(l.hora, null);
  assert.equal(l.horaEstado, "falta");
  assert.equal(l.estado, "revisar");
});

test("pm convierte a 24 horas y es salida", () => {
  const l = interpretar(["07:02 PM", "CARLA VEGA SOLIS"], lista, ctx());
  assert.equal(l.hora, "19:02");
  assert.equal(l.tipo, "salida");
});

test("sin AM/PM: se deduce entrada pero queda para revisar", () => {
  const l = interpretar(["08:44", "CARLA VEGA SOLIS"], lista, ctx({ horarios: { "1": { entrada: "10:00" } } }));
  assert.equal(l.horaEstado, "inferida");
  assert.equal(l.hora, "08:44");
  assert.equal(l.tipo, "entrada");
  assert.equal(l.estado, "revisar"); // una hora deducida nunca se da por segura
});

test("sin AM/PM: si ya marcó entrada, la hora de tarde es salida", () => {
  const l = interpretar(["07:02", "CARLA VEGA SOLIS"], lista, ctx({ marcasHoy: { "1": { entrada: "09:58" } } }));
  assert.equal(l.hora, "19:02");
  assert.equal(l.tipo, "salida");
});

test("sin AM/PM y sin pistas: no inventa, pide elegir", () => {
  const l = interpretar(["04:00", "CARLA VEGA SOLIS"], lista, ctx());
  assert.equal(l.horaEstado, "ambigua");
  assert.equal(l.hora, null);
  assert.equal(l.estado, "revisar");
});

test("dos nombres parecidos: ofrece las dos y no escoge", () => {
  const l = interpretar(["10:02 AM", "GABRIELA MORA"], lista, ctx());
  assert.equal(l.nombreEstado, "candidatas");
  assert.equal(l.asesoraId, null);
  assert.deepEqual(l.candidatas.slice(0, 2).map((c) => c.id).sort(), ["2", "3"]);
});

test("nombre tapado: sugiere a quien le toca marcar, sin darlo por seguro", () => {
  const l = interpretar(["07:10 PM", "GABRIELA MORA"], lista, ctx({ marcasHoy: { "2": { entrada: "10:01" } } }));
  assert.equal(l.asesoraId, "2");
  assert.equal(l.nombreEstado, "sugerida");
  assert.equal(l.estado, "revisar");
});

test("la fecha de la foto no coincide con el día de captura", () => {
  const l = interpretar(["08:44 AM", "CARLA VEGA SOLIS", "Domingo, Diciembre 06, 2026"], lista, ctx());
  assert.equal(l.fechaEstado, "distinta");
  assert.equal(l.estado, "revisar");
});

test("hora tapada: no se inventa", () => {
  const l = interpretar(["CARLA VEGA SOLIS", "Lunes, Diciembre 07, 2026"], lista, ctx());
  assert.equal(l.hora, null);
  assert.equal(l.horaEstado, "falta");
  assert.equal(l.estado, "revisar");
});

test("varias horas distintas: pide escoger", () => {
  const l = interpretar(["08:44 AM", "09:15 AM", "CARLA VEGA SOLIS"], lista, ctx());
  assert.equal(l.horaEstado, "ambigua");
  assert.equal(l.hora, null);
});

test("ruido sin sentido: ilegible", () => {
  const l = interpretar(["- | ~", "oe", "w— wis"], lista, ctx());
  assert.equal(l.estado, "ilegible");
  assert.equal(l.asesoraId, null);
});

test("palabras del reloj no se toman como nombre", () => {
  const l = interpretar(["Esto Es El Lugar", "SALIDA", "08:44 AM"], lista, ctx());
  assert.equal(l.nombreEstado, "ninguna");
});
