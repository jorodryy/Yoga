import type { Movimiento } from "../tipos";

export function formatearSegundos(segundosTotales: number): string {
  const limpio = Math.max(0, Math.floor(segundosTotales));
  const minutos = Math.floor(limpio / 60);
  const segundos = limpio % 60;
  return `${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
}

export function formatearDuracionHumana(segundosTotales: number): string {
  const limpio = Math.max(1, Math.round(segundosTotales));
  if (limpio < 60) {
    return `${limpio} seg`;
  }
  const minutos = Math.floor(limpio / 60);
  const segundos = limpio % 60;
  return segundos === 0 ? `${minutos} min` : `${minutos} min ${segundos} seg`;
}

export function obtenerDuracionRealSegundos(
  movimiento: Pick<Movimiento, "inicio_seg" | "fin_seg" | "duracion_sugerida" | "es_meditacion">
): number {
  if (movimiento.es_meditacion) {
    return DURACION_MEDITACION_SEG;
  }
  const duracionReal = Math.round(movimiento.fin_seg - movimiento.inicio_seg);
  if (duracionReal > 0) {
    return Math.max(10, duracionReal);
  }
  return extraerSegundosSugeridos(movimiento.duracion_sugerida);
}

export function obtenerEtiquetaRepeticiones(
  movimiento: Pick<Movimiento, "duracion_sugerida">
): string | null {
  const texto = movimiento.duracion_sugerida.trim();
  if (!texto) {
    return null;
  }
  if (/rep/i.test(texto)) {
    return texto.replace(/repeticiones/gi, "reps");
  }
  return null;
}

const DURACION_MEDITACION_SEG = 600;
const DESCANSO_ENTRE_EJERCICIOS_SEG = 5;

export function obtenerDescansoEntreEjerciciosSeg(
  _actual?: Pick<Movimiento, "clase_id" | "fin_seg">,
  _siguiente?: Pick<Movimiento, "clase_id" | "inicio_seg">
): number {
  return DESCANSO_ENTRE_EJERCICIOS_SEG;
}

export function extraerSegundosSugeridos(duracionSugerida: string): number {
  const texto = duracionSugerida.toLowerCase();
  const coincidencia = texto.match(/(\d+)/);
  if (!coincidencia) {
    return 30;
  }
  const numero = Number(coincidencia[1]);
  if (texto.includes("min")) {
    return Math.min(180, numero * 60);
  }
  if (texto.includes("rep")) {
    return Math.max(15, Math.min(90, numero * 5));
  }
  return Math.max(10, Math.min(180, numero));
}
