// Tipos del motor de lectura de fotos de marcas.
// El motor nunca inventa datos: si no está seguro, lo dice y deja que Nuria confirme.

export interface Asesora {
  id: string;
  nombre: string; // nombre completo tal como está en la lista
  punto: string; // punto actual (según Horarios y puntos)
}

export interface Caja {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PalabraOcr {
  texto: string;
  confianza: number;
  caja: Caja;
}

/** Lo que devuelve el lector de texto (Tesseract) para una imagen. */
export interface ResultadoOcr {
  lineas: string[];
  palabras: PalabraOcr[];
  confianza: number;
}

export type Rotacion = 0 | 90 | 180 | 270;
/**
 * Formas de preparar la foto antes de leerla. La pantalla del reloj tiene letras claras sobre fondo
 * oscuro y el gafete letras oscuras sobre fondo claro, así que se prueban varios cortes de brillo.
 */
export type Variante = "normal" | "brillo150" | "brillo185" | "brillo215" | "oscuro140";

/** Lo que el motor necesita del exterior (navegador o Node). */
export interface AdaptadorOcr<Imagen> {
  reconocer(imagen: Imagen, opciones: { rotacion: Rotacion; variante: Variante }): Promise<ResultadoOcr>;
  /** Vuelve a leer solo una zona (por ejemplo el reloj) para distinguir AM de PM. */
  reconocerZona(
    imagen: Imagen,
    opciones: { rotacion: Rotacion; caja: Caja; umbral: number | null },
  ): Promise<ResultadoOcr>;
}

/** Situación del día: sirve para completar lo que la foto no deja ver. */
export interface ContextoDia {
  /** Fecha del día que se está capturando, formato AAAA-MM-DD. */
  fecha: string;
  /** Marcas ya guardadas hoy, por id de asesora. */
  marcasHoy: Record<string, { entrada?: string; salida?: string }>;
  /** Hora de entrada de cada asesora (HH:MM). Por defecto 10:00. */
  horarios: Record<string, { entrada: string }>;
}

export type EstadoNombre = "reconocida" | "sugerida" | "candidatas" | "ninguna";
export type EstadoHora = "leida" | "inferida" | "ambigua" | "falta";
export type EstadoFecha = "coincide" | "distinta" | "no_leida";
export type EstadoLectura = "ok" | "revisar" | "ilegible";

export interface Candidata {
  id: string;
  puntaje: number;
}

export interface Lectura {
  estado: EstadoLectura;
  asesoraId: string | null;
  nombreEstado: EstadoNombre;
  candidatas: Candidata[];
  hora: string | null; // HH:MM en 24 horas
  /** Horas que se vieron pero sin acuerdo entre lecturas: se ofrecen a Nuria para escoger. */
  horasPosibles: string[];
  horaEstado: EstadoHora;
  tipo: "entrada" | "salida" | null;
  fechaEstado: EstadoFecha;
  fechaLeida: string | null; // AAAA-MM-DD
  /** Motivos legibles para Nuria cuando algo debe revisarse. */
  avisos: string[];
}
