import type { ClaseYoga } from "../tipos";

const CLAVE_PROGRESO = "animalyoga_progreso_v1";

export type FrecuenciaDias = 1 | 2;

export interface RegistroSesion {
  claseId: string;
  fechaIso: string;
}

export interface ProgresoUsuario {
  clasesCompletadas: Record<string, string>;
  ejerciciosCompletados: Record<string, boolean>;
  historialSesiones: RegistroSesion[];
  clasesAsignadasPorDia: Record<string, string>;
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

export interface DiaPlanSemanal {
  fechaIso: string;
  nombreDiaCorto: string;
  numeroDia: number;
  esHoy: boolean;
  esPasado: boolean;
  clasesRealizadas: Array<{ claseId: string; tituloCorto: string }>;
  claseProgramada: { claseId: string; tituloCorto: string; esPersonalizada?: boolean } | null;
}

const PROGRESO_INICIAL: ProgresoUsuario = {
  clasesCompletadas: {},
  ejerciciosCompletados: {},
  historialSesiones: [],
  clasesAsignadasPorDia: {},
  frecuenciaDias: 1,
};

function formatearDateAIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

export function obtenerFechaHoyIso(): string {
  return formatearDateAIso(new Date());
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

function sincronizarHistorialInicial(
  clasesCompletadas: Record<string, string>,
  historialCrudo: unknown
): RegistroSesion[] {
  if (Array.isArray(historialCrudo)) {
    return historialCrudo.filter(
      (registro): registro is RegistroSesion =>
        Boolean(registro) &&
        typeof registro.claseId === "string" &&
        typeof registro.fechaIso === "string"
    );
  }
  return Object.entries(clasesCompletadas)
    .filter(([, fechaIso]) => typeof fechaIso === "string" && Boolean(fechaIso))
    .map(([claseId, fechaIso]) => ({ claseId, fechaIso }));
}

function sanitizarClasesAsignadas(crudo: unknown): Record<string, string> {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) {
    return {};
  }
  const asignadas: Record<string, string> = {};
  for (const [fechaIso, idClase] of Object.entries(crudo as Record<string, unknown>)) {
    if (fechaIso && typeof idClase === "string" && idClase.trim()) {
      asignadas[fechaIso] = idClase;
    }
  }
  return asignadas;
}

export function cargarProgreso(): ProgresoUsuario {
  try {
    const guardado = window.localStorage.getItem(CLAVE_PROGRESO);
    if (!guardado) {
      return PROGRESO_INICIAL;
    }
    const parseado = JSON.parse(guardado);
    const frecuencia: FrecuenciaDias = parseado?.frecuenciaDias === 2 ? 2 : 1;
    const clasesCompletadas =
      parseado?.clasesCompletadas && typeof parseado.clasesCompletadas === "object"
        ? (parseado.clasesCompletadas as Record<string, string>)
        : {};
    const ejerciciosCompletados =
      parseado?.ejerciciosCompletados && typeof parseado.ejerciciosCompletados === "object"
        ? (parseado.ejerciciosCompletados as Record<string, boolean>)
        : {};
    const historialSesiones = sincronizarHistorialInicial(
      clasesCompletadas,
      parseado?.historialSesiones
    );
    const clasesAsignadasPorDia = sanitizarClasesAsignadas(parseado?.clasesAsignadasPorDia);
    return {
      clasesCompletadas,
      ejerciciosCompletados,
      historialSesiones,
      clasesAsignadasPorDia,
      frecuenciaDias: frecuencia,
    };
  } catch {
    return PROGRESO_INICIAL;
  }
}

export function guardarProgreso(progreso: ProgresoUsuario): void {
  window.localStorage.setItem(CLAVE_PROGRESO, JSON.stringify(progreso));
}

export function asignarClaseADia(
  progreso: ProgresoUsuario,
  fechaIso: string,
  idClase: string | null
): ProgresoUsuario {
  const asignadas = { ...progreso.clasesAsignadasPorDia };
  if (idClase && idClase.trim()) {
    asignadas[fechaIso] = idClase;
  } else {
    delete asignadas[fechaIso];
  }
  return {
    ...progreso,
    clasesAsignadasPorDia: asignadas,
  };
}

export function registrarCambioClaseCompletada(
  progreso: ProgresoUsuario,
  idClase: string,
  forzarCompletada?: boolean
): ProgresoUsuario {
  const hoyIso = obtenerFechaHoyIso();
  const fechaExistente = progreso.clasesCompletadas[idClase];
  const marcar = forzarCompletada !== undefined ? forzarCompletada : !fechaExistente;
  const clasesActualizadas = { ...progreso.clasesCompletadas };

  if (marcar) {
    clasesActualizadas[idClase] = hoyIso;
    const yaRegistradaHoy = progreso.historialSesiones.some(
      (registro) => registro.claseId === idClase && registro.fechaIso === hoyIso
    );
    const historialActualizado = yaRegistradaHoy
      ? progreso.historialSesiones
      : [...progreso.historialSesiones, { claseId: idClase, fechaIso: hoyIso }];
    return {
      ...progreso,
      clasesCompletadas: clasesActualizadas,
      historialSesiones: historialActualizado,
    };
  }

  delete clasesActualizadas[idClase];
  const historialActualizado = progreso.historialSesiones.filter(
    (registro) => !(registro.claseId === idClase && registro.fechaIso === fechaExistente)
  );
  return {
    ...progreso,
    clasesCompletadas: clasesActualizadas,
    historialSesiones: historialActualizado,
  };
}

function diferenciaEnDias(desdeIso: string, hastaIso: string): number {
  const inicio = parsearFechaLocal(desdeIso).getTime();
  const fin = parsearFechaLocal(hastaIso).getTime();
  return Math.round((fin - inicio) / 86400000);
}

function sumarDiasIso(fechaIso: string, dias: number): string {
  const fecha = parsearFechaLocal(fechaIso);
  fecha.setDate(fecha.getDate() + dias);
  return formatearDateAIso(fecha);
}

function obtenerLunesDeSemana(fechaIso: string): string {
  const fecha = parsearFechaLocal(fechaIso);
  const diaSemana = fecha.getDay();
  const desplazamiento = diaSemana === 0 ? -6 : 1 - diaSemana;
  fecha.setDate(fecha.getDate() + desplazamiento);
  return formatearDateAIso(fecha);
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

  const detalleUltimaSesion = (() => {
    if (!ultimaFechaIso) {
      return "Aún no has marcado tu primera clase";
    }
    const diasDesdeUltima = diferenciaEnDias(ultimaFechaIso, hoyIso);
    if (diasDesdeUltima <= 0) {
      return "Última clase marcada hoy";
    }
    if (diasDesdeUltima === 1) {
      return "Última clase hecha ayer";
    }
    return `Última clase hace ${diasDesdeUltima} días (${formatearFechaCorta(ultimaFechaIso)})`;
  })();

  const idAsignadaHoy = progreso.clasesAsignadasPorDia[hoyIso];
  const indiceAsignadoHoy = idAsignadaHoy
    ? clases.findIndex((clase) => clase.id === idAsignadaHoy)
    : -1;
  const yaRegistradaAsignadaHoy =
    indiceAsignadoHoy >= 0 &&
    progreso.historialSesiones.some(
      (registro) => registro.claseId === idAsignadaHoy && registro.fechaIso === hoyIso
    );

  if (indiceAsignadoHoy >= 0 && !yaRegistradaAsignadaHoy) {
    return {
      claseIndice: indiceAsignadoHoy,
      etiquetaFecha: "Programada para hoy",
      detalleUltimaSesion,
      completadas,
      totalClases,
      todasCompletadas: false,
    };
  }

  if (!ultimaFechaIso) {
    return {
      claseIndice: indiceSiguiente >= 0 ? indiceSiguiente : null,
      etiquetaFecha: "Lista para empezar hoy",
      detalleUltimaSesion,
      completadas,
      totalClases,
      todasCompletadas,
    };
  }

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

const NOMBRES_DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function construirPlanSemanal(
  clases: ClaseYoga[],
  progreso: ProgresoUsuario
): DiaPlanSemanal[] {
  const hoyIso = obtenerFechaHoyIso();
  const lunesIso = obtenerLunesDeSemana(hoyIso);

  const indicePorClaseId = new Map<string, number>();
  const tituloPorClaseId = new Map<string, string>();
  clases.forEach((clase, indice) => {
    indicePorClaseId.set(clase.id, indice);
    tituloPorClaseId.set(clase.id, `Clase ${indice + 1}`);
  });

  const sesionesPorFecha = new Map<string, Array<{ claseId: string; tituloCorto: string }>>();
  for (const registro of progreso.historialSesiones) {
    const tituloCorto = tituloPorClaseId.get(registro.claseId);
    if (!tituloCorto) {
      continue;
    }
    const lista = sesionesPorFecha.get(registro.fechaIso) ?? [];
    if (!lista.some((entrada) => entrada.claseId === registro.claseId)) {
      lista.push({ claseId: registro.claseId, tituloCorto });
      sesionesPorFecha.set(registro.fechaIso, lista);
    }
  }

  const clasesPendientes = clases
    .map((clase, indice) => ({ claseId: clase.id, tituloCorto: `Clase ${indice + 1}` }))
    .filter((entrada) => !progreso.clasesCompletadas[entrada.claseId]);

  const fechasHechas = Object.values(progreso.clasesCompletadas).filter(Boolean).sort();
  const ultimaFechaIso = fechasHechas[fechasHechas.length - 1] ?? null;

  let proximaFechaAuto = ultimaFechaIso
    ? sumarDiasIso(ultimaFechaIso, progreso.frecuenciaDias)
    : hoyIso;
  if (diferenciaEnDias(hoyIso, proximaFechaAuto) < 0) {
    proximaFechaAuto = hoyIso;
  }

  let cursorPendientes = 0;
  let indiceCascadaManual: number | null = null;
  const semana: DiaPlanSemanal[] = [];

  for (let offset = 0; offset < 7; offset++) {
    const fechaIso = sumarDiasIso(lunesIso, offset);
    const fechaObj = parsearFechaLocal(fechaIso);
    const realizadas = sesionesPorFecha.get(fechaIso) ?? [];
    const idManual = progreso.clasesAsignadasPorDia[fechaIso];
    const indiceManual = idManual ? indicePorClaseId.get(idManual) : undefined;

    let programada: DiaPlanSemanal["claseProgramada"] = null;
    let avanzoAuto = false;

    if (idManual && indiceManual !== undefined) {
      programada = {
        claseId: idManual,
        tituloCorto: tituloPorClaseId.get(idManual)!,
        esPersonalizada: true,
      };
      proximaFechaAuto = sumarDiasIso(fechaIso, progreso.frecuenciaDias);
      indiceCascadaManual = indiceManual + 1;
      avanzoAuto = true;
    } else if (realizadas.length === 0 && fechaIso === proximaFechaAuto) {
      if (indiceCascadaManual !== null) {
        if (indiceCascadaManual < clases.length) {
          const claseSiguiente = clases[indiceCascadaManual];
          programada = {
            claseId: claseSiguiente.id,
            tituloCorto: tituloPorClaseId.get(claseSiguiente.id)!,
            esPersonalizada: false,
          };
          indiceCascadaManual++;
          proximaFechaAuto = sumarDiasIso(fechaIso, progreso.frecuenciaDias);
          avanzoAuto = true;
        }
      } else if (cursorPendientes < clasesPendientes.length) {
        const pendiente = clasesPendientes[cursorPendientes];
        programada = {
          claseId: pendiente.claseId,
          tituloCorto: pendiente.tituloCorto,
          esPersonalizada: false,
        };
        cursorPendientes++;
        proximaFechaAuto = sumarDiasIso(fechaIso, progreso.frecuenciaDias);
        avanzoAuto = true;
      }
    }

    if (!avanzoAuto && diferenciaEnDias(proximaFechaAuto, fechaIso) >= 0) {
      proximaFechaAuto = sumarDiasIso(fechaIso, progreso.frecuenciaDias);
    }

    semana.push({
      fechaIso,
      nombreDiaCorto: NOMBRES_DIAS[offset],
      numeroDia: fechaObj.getDate(),
      esHoy: fechaIso === hoyIso,
      esPasado: diferenciaEnDias(fechaIso, hoyIso) > 0,
      clasesRealizadas: realizadas,
      claseProgramada: programada,
    });
  }

  return semana;
}
