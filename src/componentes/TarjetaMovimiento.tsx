import { useState } from "react";
import { Check, EyeOff, Fullscreen, Heart, Maximize2, Play, Plus, Volume2, VolumeX } from "lucide-react";
import type { Movimiento } from "../tipos";
import { formatearSegundos } from "../utilidades/tiempo";
import { detenerVoz, hablarEjercicio, soportaVoz } from "../utilidades/vozGuia";
import { AvatarMovimiento } from "./AvatarMovimiento";

interface PropiedadesTarjeta {
  movimiento: Movimiento;
  vozActivaGlobal: boolean;
  esFavorito: boolean;
  estaEnRutina: boolean;
  alAlternarFavorito: (idMovimiento: string) => void;
  alAlternarRutina: (idMovimiento: string) => void;
  alInspeccionar: (movimiento: Movimiento) => void;
  alAmpliarEjercicio: (movimiento: Movimiento) => void;
}

export function TarjetaMovimiento({
  movimiento,
  vozActivaGlobal,
  esFavorito,
  estaEnRutina,
  alAlternarFavorito,
  alAlternarRutina,
  alInspeccionar,
  alAmpliarEjercicio,
}: PropiedadesTarjeta) {
  const [mostrarVideo, setMostrarVideo] = useState(false);
  const [hablando, setHablando] = useState(false);
  const tieneClip = Boolean(movimiento.url_mp4 || movimiento.url_gif);
  const duracionTramo = Math.max(0, movimiento.fin_seg - movimiento.inicio_seg);

  function reproducirVozActual(): void {
    if (!soportaVoz()) {
      return;
    }
    setHablando(true);
    hablarEjercicio(movimiento, () => setHablando(false));
  }

  function alternarVoz(): void {
    if (hablando) {
      detenerVoz();
      setHablando(false);
      return;
    }
    reproducirVozActual();
  }

  function abrirVideoMiniatura(): void {
    if (!tieneClip) {
      alInspeccionar(movimiento);
      return;
    }
    setMostrarVideo(true);
    if (vozActivaGlobal) {
      reproducirVozActual();
    }
  }

  function cerrarVideoMiniatura(): void {
    setMostrarVideo(false);
    if (hablando) {
      detenerVoz();
      setHablando(false);
    }
  }

  return (
    <article className={`tarjeta${estaEnRutina ? " en-rutina" : ""}`}>
      <div
        className="visor-media"
        onClick={() => {
          if (!mostrarVideo) {
            abrirVideoMiniatura();
          }
        }}
      >
        {mostrarVideo && movimiento.url_mp4 ? (
          <video
            src={movimiento.url_mp4}
            autoPlay
            loop
            muted
            playsInline
            controls
            preload="metadata"
          />
        ) : mostrarVideo && movimiento.url_gif ? (
          <img src={movimiento.url_gif} alt={movimiento.nombre_movimiento} />
        ) : (
          <AvatarMovimiento
            nombre={movimiento.nombre_movimiento}
            instruccion={movimiento.instruccion_corta}
          />
        )}

        {!mostrarVideo && (
          <>
            <span className="etiqueta-indice">#{String(movimiento.indice).padStart(2, "0")}</span>
            <span className="contador-esquina">
              {formatearSegundos(Math.min(10, duracionTramo || 10))}
            </span>
          </>
        )}

        {tieneClip && !mostrarVideo && (
          <button
            type="button"
            className="boton-ver-video"
            onClick={(evento) => {
              evento.stopPropagation();
              abrirVideoMiniatura();
            }}
          >
            <Play size={13} />
            Ver video
          </button>
        )}

        {mostrarVideo && (
          <div className="controles-superiores-video">
            <button
              type="button"
              className="pildora-video"
              onClick={(evento) => {
                evento.stopPropagation();
                cerrarVideoMiniatura();
              }}
            >
              <EyeOff size={13} />
              Avatar
            </button>
            <button
              type="button"
              className="pildora-video pildora-video-acento"
              onClick={(evento) => {
                evento.stopPropagation();
                alAmpliarEjercicio(movimiento);
              }}
            >
              <Fullscreen size={13} />
              Pantalla completa
            </button>
          </div>
        )}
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
          {soportaVoz() && (
            <button
              type="button"
              className={`boton boton-icono${hablando ? " activo-rutina" : ""}`}
              onClick={alternarVoz}
              title={hablando ? "Detener voz" : "Escuchar instrucciones en ruso"}
              aria-label={hablando ? "Detener voz" : "Escuchar instrucciones en ruso"}
            >
              {hablando ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          )}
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
            onClick={() => alAmpliarEjercicio(movimiento)}
            title="Ampliar a pantalla completa con temporizador"
            aria-label="Ampliar a pantalla completa con temporizador"
          >
            <Maximize2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
