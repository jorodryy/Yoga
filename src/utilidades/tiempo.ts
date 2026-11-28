import type { ClaseYoga, Movimiento } from "../tipos";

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

export function obtenerDuracionRealSegundos(movimiento: Pick<Movimiento, "inicio_seg" | "fin_seg" | "duracion_sugerida">): number {
  const duracionReal = Math.round(movimiento.fin_seg - movimiento.inicio_seg);
  if (duracionReal > 0) {
    return duracionReal;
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

const DESCANSO_MIN_SEG = 5;
const DESCANSO_MAX_SEG = 45;
const DESCANSO_RUTINA_MIXTA_SEG = 10;

export function obtenerDescansoEntreEjerciciosSeg(
  actual: Pick<Movimiento, "clase_id" | "fin_seg">,
  siguiente: Pick<Movimiento, "clase_id" | "inicio_seg">
): number {
  if (actual.clase_id !== siguiente.clase_id) {
    return DESCANSO_RUTINA_MIXTA_SEG;
  }
  // Usa la pausa real del video original, acotada entre 5s y 45s para evitar charlas largas.
  const pausaOriginal = Math.round(siguiente.inicio_seg - actual.fin_seg);
  return Math.min(DESCANSO_MAX_SEG, Math.max(DESCANSO_MIN_SEG, pausaOriginal));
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

function generarSlug(texto: string): string {
  return texto
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase()
    .slice(0, 40);
}

interface CorteCrudo {
  inicio_seg?: number;
  fin_seg?: number;
  nombre_movimiento?: string;
  instruccion_corta?: string;
  duracion_sugerida?: string;
}

export async function importarArchivosLocales(archivos: FileList): Promise<ClaseYoga[]> {
  const listaArchivos = Array.from(archivos);
  const mapaMp4 = new Map<string, string>();
  const mapaGif = new Map<string, string>();
  const archivosJson: File[] = [];

  for (const archivo of listaArchivos) {
    const nombreMinusculas = archivo.name.toLowerCase();
    const nombreBase = nombreMinusculas.replace(/\.[^.]+$/, "");

    if (nombreMinusculas.endsWith(".json")) {
      archivosJson.push(archivo);
      continue;
    }
    if (nombreMinusculas.endsWith(".mp4")) {
      mapaMp4.set(nombreBase, URL.createObjectURL(archivo));
      continue;
    }
    if (nombreMinusculas.endsWith(".gif")) {
      mapaGif.set(nombreBase, URL.createObjectURL(archivo));
    }
  }

  const clasesImportadas: ClaseYoga[] = [];

  for (const archivoJson of archivosJson) {
    const contenido = await archivoJson.text();
    const parseado = JSON.parse(contenido);
    if (!Array.isArray(parseado)) {
      continue;
    }

    const rutaRelativa = archivoJson.webkitRelativePath || archivoJson.name;
    const partes = rutaRelativa.split("/").filter(Boolean);
    const idClase =
      partes.length >= 2
        ? partes[partes.length - 2]
        : archivoJson.name.replace(/\.json$/i, "");
    const nombreClase = idClase.replace(/_/g, " ");

    const movimientos: Movimiento[] = parseado.map((corte: CorteCrudo, idx: number) => {
      const indice = idx + 1;
      const nombre = String(corte.nombre_movimiento ?? "Movimiento").trim();
      const claveBase = `${String(indice).padStart(2, "0")}_${generarSlug(nombre)}`;

      return {
        id: `${idClase}-${String(indice).padStart(2, "0")}`,
        clase_id: idClase,
        clase_nombre: nombreClase,
        indice,
        inicio_seg: Number(corte.inicio_seg ?? 0),
        fin_seg: Number(corte.fin_seg ?? 0),
        nombre_movimiento: nombre,
        instruccion_corta: String(corte.instruccion_corta ?? "").trim(),
        duracion_sugerida: String(corte.duracion_sugerida ?? "30 seg").trim(),
        url_mp4: mapaMp4.get(claveBase) ?? null,
        url_gif: mapaGif.get(claveBase) ?? null,
      };
    });

    if (movimientos.length > 0) {
      clasesImportadas.push({
        id: idClase,
        nombre: nombreClase,
        movimientos,
      });
    }
  }

  return clasesImportadas;
}
