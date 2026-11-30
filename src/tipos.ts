export interface Movimiento {
  id: string;
  clase_id: string;
  clase_nombre: string;
  indice: number;
  inicio_seg: number;
  fin_seg: number;
  nombre_movimiento: string;
  instruccion_corta: string;
  instruccion_ruso?: string | null;
  duracion_sugerida: string;
  es_meditacion?: boolean;
  url_mp4: string | null;
  url_gif: string | null;
}

export interface ClaseYoga {
  id: string;
  nombre: string;
  movimientos: Movimiento[];
}

export interface CatalogoClases {
  es_muestra: boolean;
  clases: ClaseYoga[];
}

export type FormatoVista = "mp4" | "gif";
