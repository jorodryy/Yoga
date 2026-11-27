import { Check, Film, Heart, Maximize2, Plus } from "lucide-react";
import type { FormatoVista, Movimiento } from "../tipos";
import { formatearSegundos } from "../utilidades/tiempo";

interface PropiedadesTarjeta {
  movimiento: Movimiento;
  formato: FormatoVista;
  esFavorito: boolean;
  estaEnRutina: boolean;
  alAlternarFavorito: (idMovimiento: string) => void;
  alAlternarRutina: (idMovimiento: string) => void;
  alInspeccionar: (movimiento: Movimiento) => void;
}

export function TarjetaMovimiento({
  movimiento,
  formato,
  esFavorito,
  estaEnRutina,
  alAlternarFavorito,
  alAlternarRutina,
  alInspeccionar,
}: PropiedadesTarjeta) {
  const mostrarVideo = formato === "mp4" && movimiento.url_mp4;
  const mostrarGif =
    (formato === "gif" && movimiento.url_gif) || (!movimiento.url_mp4 && movimiento.url_gif);
  const duracionTramo = Math.max(0, movimiento.fin_seg - movimiento.inicio_seg);

  return (
    <article className={`tarjeta${estaEnRutina ? " en-rutina" : ""}`}>
      <div className="visor-media" onClick={() => alInspeccionar(movimiento)}>
        {mostrarVideo ? (
          <video src={movimiento.url_mp4 ?? undefined} autoPlay loop muted playsInline />
        ) : mostrarGif ? (
          <img src={movimiento.url_gif ?? undefined} alt={movimiento.nombre_movimiento} loading="lazy" />
        ) : (
          <div className="placeholder-media">
            <Film size={26} />
            <strong>Clip pendiente de sincronizar</strong>
            <span>Ejecuta cortar_clips.py y publicar_catalogo.py o carga tu carpeta local</span>
          </div>
        )}
        <span className="etiqueta-indice">#{String(movimiento.indice).padStart(2, "0")}</span>
        <span className="contador-esquina">{formatearSegundos(Math.min(10, duracionTramo || 10))}</span>
      </div>

      <div className="barra-inferior-tarjeta">
        <div className="fila-superior-barra">
          <h3 className="titulo-movimiento">{movimiento.nombre_movimiento}</h3>
          <span className="duracion-movimiento">{movimiento.duracion_sugerida}</span>
        </div>
        <p className="instruccion-movimiento">{movimiento.instruccion_corta}</p>
      </div>

      <div className="pie-tarjeta">
        <span className="rango-tiempo">
          {formatearSegundos(movimiento.inicio_seg)} – {formatearSegundos(movimiento.fin_seg)}
        </span>
        <div className="acciones-tarjeta">
          <button
            type="button"
            className={`boton boton-icono${esFavorito ? " activo-favorito" : ""}`}
            onClick={() => alAlternarFavorito(movimiento.id)}
            title="Guardar en favoritos"
            aria-label="Guardar en favoritos"
          >
            <Heart size={15} fill={esFavorito ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className={`boton boton-icono${estaEnRutina ? " activo-rutina" : ""}`}
            onClick={() => alAlternarRutina(movimiento.id)}
            title={estaEnRutina ? "Quitar de la rutina" : "Añadir a la rutina"}
            aria-label={estaEnRutina ? "Quitar de la rutina" : "Añadir a la rutina"}
          >
            {estaEnRutina ? <Check size={15} /> : <Plus size={15} />}
          </button>
          <button
            type="button"
            className="boton boton-icono"
            onClick={() => alInspeccionar(movimiento)}
            title="Ver detalle del corte"
            aria-label="Ver detalle del corte"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
