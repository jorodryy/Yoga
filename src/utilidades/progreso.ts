import type { ClaseYoga } from "../tipos";

const CLAVE_PROGRESO = "animalyoga_progreso_v1";

export type FrecuenciaDias = 1 | 2;

export interface ProgresoUsuario {
  clasesCompletadas: Record<string, string>;
  ejerciciosCompletados: Record<string, boolean>;
  frecuenciaDias: FrecuenciaDias;
}

export interface PlanSiguienteClase {
  claseIndice: number | null;
  etiquetaFecha: string;
  detalleUltimaSesion: string;
  completadas: number;
  totalClases: number;
  todasCompletadas: boolean;
}

const PROGRESO_INICIAL: ProgresoUsuario = {
  clasesCompletadas: {},
  ejerciciosCompletados: {},
  frecuenciaDias: 1,
};

export function obtenerFechaHoyIso(): string {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function parsearFechaLocal(fechaIso: string): Date {
  const [anio, mes, dia] = fechaIso.split("-").map(Number);
  return new Date(anio, (mes || 1) - 1, dia || 1);
}

export function formatearFechaCorta(fechaIso: string): string {
  const fecha = parsearFechaLocal(fechaIso);
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(fecha);
}

export function cargarProgreso(): ProgresoUsuario {
  try {
    const guardado = window.localStorage.getItem(CLAVE_PROGRESO);
    if (!guardado) {
      return PROGRESO_INICIAL;
    }
    const parseado = JSON.parse(guardado);
    const frecuencia: FrecuenciaDias = parseado?.frecuenciaDias === 2 ? 2 : 1;
    return {
      clasesCompletadas:
        parseado?.clasesCompletadas && typeof parseado.clasesCompletadas === "object"
          ? parseado.clasesCompletadas
          : {},
      ejerciciosCompletados:
        parseado?.ejerciciosCompletados && typeof parseado.ejerciciosCompletados === "object"
          ? parseado.ejerciciosCompletados
          : {},
      frecuenciaDias: frecuencia,
    };
  } catch {
    return PROGRESO_INICIAL;
  }
}

export function guardarProgreso(progreso: ProgresoUsuario): void {
  window.localStorage.setItem(CLAVE_PROGRESO, JSON.stringify(progreso));
}

function diferenciaEnDias(desdeIso: string, hastaIso: string): number {
  const inicio = parsearFechaLocal(desdeIso).getTime();
  const fin = parsearFechaLocal(hastaIso).getTime();
  return Math.round((fin - inicio) / 86400000);
}

function sumarDiasIso(fechaIso: string, dias: number): string {
  const fecha = parsearFechaLocal(fechaIso);
  fecha.setDate(fecha.getDate() + dias);
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

export function calcularPlanSiguienteClase(
  clases: ClaseYoga[],
  progreso: ProgresoUsuario
): PlanSiguienteClase {
  const totalClases = clases.length;
  const completadas = clases.filter((clase) => Boolean(progreso.clasesCompletadas[clase.id])).length;
  const indiceSiguiente = clases.findIndex((clase) => !progreso.clasesCompletadas[clase.id]);
  const todasCompletadas = totalClases > 0 && indiceSiguiente === -1;

  const fechasCompletadas = Object.values(progreso.clasesCompletadas).filter(Boolean).sort();
  const ultimaFechaIso = fechasCompletadas[fechasCompletadas.length - 1] ?? null;
  const hoyIso = obtenerFechaHoyIso();

  if (!ultimaFechaIso) {
    return {
      claseIndice: indiceSiguiente >= 0 ? indiceSiguiente : null,
      etiquetaFecha: "Lista para empezar hoy",
      detalleUltimaSesion: "Aún no has marcado tu primera clase",
      completadas,
      totalClases,
      todasCompletadas,
    };
  }

  const diasDesdeUltima = diferenciaEnDias(ultimaFechaIso, hoyIso);
  const detalleUltimaSesion =
    diasDesdeUltima <= 0
      ? "Última clase marcada hoy"
      : diasDesdeUltima === 1
        ? "Última clase hecha ayer"
        : `Última clase hace ${diasDesdeUltima} días (${formatearFechaCorta(ultimaFechaIso)})`;

  if (todasCompletadas) {
    return {
      claseIndice: null,
      etiquetaFecha: "Curso completo",
      detalleUltimaSesion,
      completadas,
      totalClases,
      todasCompletadas: true,
    };
  }

  const fechaRecomendadaIso = sumarDiasIso(ultimaFechaIso, progreso.frecuenciaDias);
  const diasRestantes = diferenciaEnDias(hoyIso, fechaRecomendadaIso);

  let etiquetaFecha: string;
  if (diasRestantes <= 0) {
    etiquetaFecha = "Te toca hoy";
  } else if (diasRestantes === 1) {
    etiquetaFecha = `Mañana · ${formatearFechaCorta(fechaRecomendadaIso)}`;
  } else if (diasRestantes === 2) {
    etiquetaFecha = `En 2 días · ${formatearFechaCorta(fechaRecomendadaIso)}`;
  } else {
    etiquetaFecha = formatearFechaCorta(fechaRecomendadaIso);
  }

  return {
    claseIndice: indiceSiguiente,
    etiquetaFecha,
    detalleUltimaSesion,
    completadas,
    totalClases,
    todasCompletadas: false,
  };
}
