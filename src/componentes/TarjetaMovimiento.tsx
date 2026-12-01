import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  EyeOff,
  Fullscreen,
  Heart,
  Maximize2,
  Play,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Movimiento } from "../tipos";
import {
  formatearDuracionHumana,
  formatearSegundos,
  obtenerDuracionRealSegundos,
  obtenerEtiquetaRepeticiones,
} from "../utilidades/tiempo";
import { AvatarMovimiento } from "./AvatarMovimiento";

interface PropiedadesTarjeta {
  movimiento: Movimiento;
  mostrarVideo: boolean;
  audioActivo: boolean;
  estaHecho: boolean;
  esFavorito: boolean;
  estaEnRutina: boolean;
  alActivarVideo: (movimiento: Movimiento) => void;
  alOcultarVideo: () => void;
  alAlternarAudio: () => void;
  alAlternarHecho: (idMovimiento: string) => void;
  alAlternarFavorito: (idMovimiento: string) => void;
  alAlternarRutina: (idMovimiento: string) => void;
  alAmpliarEjercicio: (movimiento: Movimiento) => void;
}

export function TarjetaMovimiento({
  movimiento,
  mostrarVideo,
  audioActivo,
  estaHecho,
  esFavorito,
  estaEnRutina,
  alActivarVideo,
  alOcultarVideo,
  alAlternarAudio,
  alAlternarHecho,
  alAlternarFavorito,
  alAlternarRutina,
  alAmpliarEjercicio,
}: PropiedadesTarjeta) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const yaAnuncioVozRef = useRef(false);
  const [audioBloqueado, setAudioBloqueado] = useState(false);
  const tieneClip = Boolean(movimiento.url_mp4 || movimiento.url_gif);
  const duracionRealSeg = obtenerDuracionRealSegundos(movimiento);
  const etiquetaReps = obtenerEtiquetaRepeticiones(movimiento);

  useEffect(() => {
    const video = videoRef.current;
    if (!mostrarVideo || !video) {
      yaAnuncioVozRef.current = false;
      setAudioBloqueado(false);
      return;
    }
    video.muted = !audioActivo || yaAnuncioVozRef.current;
    video.volume = 1;
    video
      .play()
      .then(() => setAudioBloqueado(false))
      .catch(() => {
        video.muted = true;
        setAudioBloqueado(true);
        video.play().catch(() => {});
      });
  }, [mostrarVideo, audioActivo]);

  function manejarFinPrimeraVuelta(): void {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    // Tras la primera vuelta con la instrucción hablada, el video sigue en bucle en silencio.
    yaAnuncioVozRef.current = true;
    video.muted = true;
    video.currentTime = 0;
    video.play().catch(() => {});
  }

  function desbloquearSonido(): void {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    yaAnuncioVozRef.current = false;
    video.muted = false;
    video.volume = 1;
    video.currentTime = 0;
    video.play().then(() => setAudioBloqueado(false)).catch(() => {});
  }

  return (
    <article
      className={`tarjeta${estaEnRutina ? " en-rutina" : ""}${estaHecho ? " tarjeta-hecha" : ""}`}
    >
      <div
        className="visor-media"
        onClick={() => {
          if (movimiento.es_meditacion) {
            alAmpliarEjercicio(movimiento);
            return;
          }
          if (!mostrarVideo) {
            alActivarVideo(movimiento);
          }
        }}
      >
        {mostrarVideo && movimiento.url_mp4 ? (
          <video
            ref={videoRef}
            src={movimiento.url_mp4}
            autoPlay
            muted={!audioActivo}
            playsInline
            controls
            preload="metadata"
            onEnded={manejarFinPrimeraVuelta}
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
            <span className="contador-esquina">{formatearSegundos(duracionRealSeg)}</span>
          </>
        )}

        {movimiento.es_meditacion ? (
          <button
            type="button"
            className="boton-ver-video"
            onClick={(evento) => {
              evento.stopPropagation();
              alAmpliarEjercicio(movimiento);
            }}
          >
            <Play size={13} />
            Iniciar meditación
          </button>
        ) : (
          tieneClip &&
          !mostrarVideo && (
            <button
              type="button"
              className="boton-ver-video"
              onClick={(evento) => {
                evento.stopPropagation();
                alActivarVideo(movimiento);
              }}
            >
              <Play size={13} />
              Ver video
            </button>
          )
        )}

        {mostrarVideo && (
          <div className="controles-superiores-video">
            <button
              type="button"
              className="pildora-video"
              onClick={(evento) => {
                evento.stopPropagation();
                alOcultarVideo();
              }}
            >
              <EyeOff size={13} />
              Cerrar video
            </button>
            {audioBloqueado && (
              <button
                type="button"
                className="pildora-video pildora-video-acento"
                onClick={(evento) => {
                  evento.stopPropagation();
                  desbloquearSonido();
                }}
              >
                <Volume2 size={13} />
                Activar sonido
              </button>
            )}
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
          <span className="duracion-movimiento">
            {etiquetaReps
              ? `${etiquetaReps} · ${formatearDuracionHumana(duracionRealSeg)}`
              : formatearDuracionHumana(duracionRealSeg)}
          </span>
        </div>
        <p className="instruccion-movimiento">{movimiento.instruccion_corta}</p>
      </div>

      <div className="pie-tarjeta">
        <button
          type="button"
          className={`boton-chulear${estaHecho ? " chuleado" : ""}`}
          onClick={() => alAlternarHecho(movimiento.id)}
        >
          {estaHecho ? <CheckCircle2 size={15} /> : <Circle size={15} />}
          {estaHecho ? "Hecho" : "Marcar hecho"}
        </button>

        <div className="acciones-tarjeta">
          <button
            type="button"
            className={`boton boton-icono${audioActivo ? " activo-rutina" : ""}`}
            onClick={alAlternarAudio}
            title={audioActivo ? "Silenciar voz original" : "Activar voz original"}
            aria-label={audioActivo ? "Silenciar voz original" : "Activar voz original"}
          >
            {audioActivo ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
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
