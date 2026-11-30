import type { ClaseYoga } from "../tipos";
import { detectarCategoriaMovimiento } from "../componentes/AvatarMovimiento";
import { obtenerDuracionRealSegundos } from "./tiempo";

export interface ResumenClase {
  numeroClase: number;
  tituloCorto: string;
  subtituloTecnico: string;
  descripcion: string;
  minutosEstimados: number;
  enfoquePrincipal: string;
  ejemplosDestacados: string[];
}

const ETIQUETA_ENFOQUE: Record<string, string> = {
  animal: "Animal Flow y control en suelo",
  piernas: "Fuerza de piernas y sentadillas",
  torsion: "Movilidad de cadera y torsiones",
  estiramiento: "Flexibilidad y apertura corporal",
  movilidad: "Movilidad articular y fluidez",
};

export function construirResumenClase(clase: ClaseYoga, indiceCero: number): ResumenClase {
  const numeroClase = indiceCero + 1;
  const conteoCategorias: Record<string, number> = {};
  let segundosTotales = 0;

  for (const movimiento of clase.movimientos) {
    segundosTotales += obtenerDuracionRealSegundos(movimiento);
    if (movimiento.es_meditacion) {
      continue;
    }
    const categoria = detectarCategoriaMovimiento(
      movimiento.nombre_movimiento,
      movimiento.instruccion_corta
    );
    conteoCategorias[categoria] = (conteoCategorias[categoria] ?? 0) + 1;
  }

  const categoriasOrdenadas = Object.entries(conteoCategorias).sort((a, b) => b[1] - a[1]);
  const principal = categoriasOrdenadas[0]?.[0] ?? "movilidad";
  const secundaria = categoriasOrdenadas[1]?.[0];

  const enfoquePrincipal = ETIQUETA_ENFOQUE[principal] ?? "Movilidad y flujo";
  const enfoqueSecundario = secundaria ? ETIQUETA_ENFOQUE[secundaria]?.toLowerCase() : null;

  const minutosEstimados = Math.max(1, Math.round(segundosTotales / 60));
  const ejemplosDestacados = clase.movimientos
    .slice(0, 3)
    .map((movimiento) => movimiento.nombre_movimiento);

  const descripcion = enfoqueSecundario
    ? `Sesión guiada de ${clase.movimientos.length} movimientos enfocada en ${enfoquePrincipal.toLowerCase()}, combinada con ${enfoqueSecundario}. Avanza ejercicio por ejercicio siguiendo la clave técnica y abre el video solo cuando necesites revisar la postura.`
    : `Sesión guiada de ${clase.movimientos.length} movimientos enfocada en ${enfoquePrincipal.toLowerCase()}. Sigue el orden sugerido para calentar articulaciones, ejecutar las transiciones y cerrar con estiramientos controlados.`;

  return {
    numeroClase,
    tituloCorto: `Clase ${numeroClase}`,
    subtituloTecnico: clase.id.replace(/_/g, " · "),
    descripcion,
    minutosEstimados,
    enfoquePrincipal,
    ejemplosDestacados,
  };
}
