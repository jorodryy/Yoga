import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Film,
  Fullscreen,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Movimiento } from "../tipos";
import { extraerSegundosSugeridos, formatearSegundos } from "../utilidades/tiempo";
import {
  abrirContenedorPantallaCompleta,
  salirPantallaCompleta,
} from "../utilidades/pantallaCompleta";

interface PropiedadesEntrenamiento {
  secuencia: Movimiento[];
  indiceInicial?: number;
  iniciarEnPantallaCompleta?: boolean;
  audioActivo: boolean;
  alCambiarAudio: (activo: boolean) => void;
  tituloClase?: string;
  tituloSiguienteClase?: string | null;
  alSiguienteClase?: () => void;
  alCerrar: () => void;
}

const RADIO_CIRCULO = 58;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO_CIRCULO;

export function ModalEntrenamiento({
  secuencia,
  indiceInicial = 0,
  iniciarEnPantallaCompleta = false,
  audioActivo,
  alCambiarAudio,
  tituloClase,
  tituloSiguienteClase,
  alSiguienteClase,
  alCerrar,
}: PropiedadesEntrenamiento) {
  const [indiceActual, setIndiceActual] = useState(indiceInicial);
  const [activo, setActivo] = useState(true);
  const [enPantallaCompleta, setEnPantallaCompleta] = useState(iniciarEnPantallaCompleta);
  const [sesionFinalizada, setSesionFinalizada] = useState(false);
  const [audioBloqueado, setAudioBloqueado] = useState(false);
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const toqueInicioXRef = useRef<number | null>(null);

  const movimientoActual = secuencia[indiceActual] ?? secuencia[0];
  const duracionTotal = extraerSegundosSugeridos(movimientoActual.duracion_sugerida);
  const [segundosRestantes, setSegundosRestantes] = useState(duracionTotal);

  useEffect(() => {
    const indiceValido = Math.min(Math.max(0, indiceInicial), secuencia.length - 1);
    setIndiceActual(indiceValido);
    setSesionFinalizada(false);
    setActivo(true);
    setSegundosRestantes(extraerSegundosSugeridos(secuencia[indiceValido].duracion_sugerida));
  }, [secuencia, indiceInicial]);

  useEffect(() => {
    setSegundosRestantes(extraerSegundosSugeridos(movimientoActual.duracion_sugerida));
  }, [indiceActual, movimientoActual.duracion_sugerida]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = !audioActivo;
    video.volume = 1;
    if (!activo) {
      video.pause();
      return;
    }
    video
      .play()
      .then(() => setAudioBloqueado(false))
      .catch(() => {
        video.muted = true;
        setAudioBloqueado(true);
        video.play().catch(() => {});
      });
  }, [activo, audioActivo, indiceActual, enPantallaCompleta, movimientoActual.url_mp4]);

  function desbloquearSonido(): void {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    alCambiarAudio(true);
    video.muted = false;
    video.volume = 1;
    video.play().then(() => setAudioBloqueado(false)).catch(() => {});
  }

  useEffect(() => {
    function sincronizarSalidaFullscreen(): void {
      if (!document.fullscreenElement && enPantallaCompleta) {
        if (typeof contenedorRef.current?.requestFullscreen === "function") {
          setEnPantallaCompleta(false);
        }
      }
    }
    document.addEventListener("fullscreenchange", sincronizarSalidaFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", sincronizarSalidaFullscreen);
      salirPantallaCompleta();
    };
  }, [enPantallaCompleta]);

  useEffect(() => {
    if (!activo || sesionFinalizada) {
      return;
    }

    const temporizador = window.setInterval(() => {
      setSegundosRestantes((previo) => {
        if (previo > 1) {
          return previo - 1;
        }
        if (indiceActual < secuencia.length - 1) {
          setIndiceActual((siguiente) => siguiente + 1);
          return extraerSegundosSugeridos(secuencia[indiceActual + 1].duracion_sugerida);
        }
        if (alSiguienteClase) {
          alSiguienteClase();
          return 0;
        }
        setSesionFinalizada(true);
        setActivo(false);
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(temporizador);
  }, [activo, indiceActual, secuencia, sesionFinalizada, alSiguienteClase]);

  const progreso = duracionTotal > 0 ? segundosRestantes / duracionTotal : 0;
  const desplazamiento = CIRCUNFERENCIA * (1 - progreso);

  function irAnterior(): void {
    if (indiceActual <= 0) {
      return;
    }
    setSesionFinalizada(false);
    setIndiceActual((actual) => actual - 1);
  }

  function irSiguiente(): void {
    if (indiceActual < secuencia.length - 1) {
      setSesionFinalizada(false);
      setIndiceActual((actual) => actual + 1);
      return;
    }
    if (alSiguienteClase) {
      alSiguienteClase();
    }
  }

  useEffect(() => {
    function manejarTeclado(evento: KeyboardEvent): void {
      if (evento.key === "ArrowRight") {
        evento.preventDefault();
        irSiguiente();
      } else if (evento.key === "ArrowLeft") {
        evento.preventDefault();
        irAnterior();
      } else if (evento.key === " ") {
        evento.preventDefault();
        setActivo((estado) => !estado);
      }
    }
    window.addEventListener("keydown", manejarTeclado);
    return () => window.removeEventListener("keydown", manejarTeclado);
  });

  function iniciarToque(evento: React.TouchEvent): void {
    toqueInicioXRef.current = evento.touches[0]?.clientX ?? null;
  }

  function finalizarToque(evento: React.TouchEvent): void {
    const inicioX = toqueInicioXRef.current;
    toqueInicioXRef.current = null;
    if (inicioX === null) {
      return;
    }
    const finX = evento.changedTouches[0]?.clientX ?? inicioX;
    const diferencia = finX - inicioX;
    if (diferencia <= -50) {
      irSiguiente();
    } else if (diferencia >= 50) {
      irAnterior();
    }
  }

  function reiniciarMovimiento(): void {
    setSesionFinalizada(false);
    setSegundosRestantes(duracionTotal);
    setActivo(true);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }

  function alternarPantallaCompleta(): void {
    if (enPantallaCompleta) {
      salirPantallaCompleta();
      setEnPantallaCompleta(false);
      return;
    }
    setEnPantallaCompleta(true);
    abrirContenedorPantallaCompleta(contenedorRef.current);
  }

  function cerrarModal(): void {
    salirPantallaCompleta();
    alCerrar();
  }

  return (
    <div
      ref={contenedorRef}
      className={`fondo-modal${enPantallaCompleta ? " modo-inmersivo" : ""}`}
      onClick={enPantallaCompleta ? undefined : cerrarModal}
    >
      {enPantallaCompleta ? (
        <div
          className="entrenamiento-inmersivo"
          onTouchStart={iniciarToque}
          onTouchEnd={finalizarToque}
        >
          <div className="video-inmersivo-wrap">
            {movimientoActual.url_mp4 ? (
              <video
                ref={videoRef}
                src={movimientoActual.url_mp4}
                autoPlay
                loop
                muted={!audioActivo}
                playsInline
              />
            ) : movimientoActual.url_gif ? (
              <img src={movimientoActual.url_gif} alt={movimientoActual.nombre_movimiento} />
            ) : (
              <div className="placeholder-media">
                <Film size={36} />
                <strong>{movimientoActual.nombre_movimiento}</strong>
              </div>
            )}
          </div>

          <div className="hud-inmersivo-superior">
            <div className="hud-info-ejercicio">
              <span className="hud-badge">
                {tituloClase ? `${tituloClase} · ` : ""}
                {indiceActual + 1}/{secuencia.length}
              </span>
              <strong>{movimientoActual.nombre_movimiento}</strong>
              <span>{movimientoActual.instruccion_corta}</span>
            </div>

            <div className="hud-derecha">
              <div className="hud-reloj">{formatearSegundos(segundosRestantes)}</div>
              {audioBloqueado && (
                <button
                  type="button"
                  className="pildora-video pildora-video-acento"
                  onClick={desbloquearSonido}
                >
                  <Volume2 size={14} />
                  Activar sonido
                </button>
              )}
              <button
                type="button"
                className={`pildora-video${audioActivo ? " pildora-video-acento" : ""}`}
                onClick={() => {
                  if (audioBloqueado) {
                    desbloquearSonido();
                    return;
                  }
                  alCambiarAudio(!audioActivo);
                }}
                aria-label={audioActivo ? "Silenciar audio" : "Activar audio"}
              >
                {audioActivo ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button
                type="button"
                className="pildora-video"
                onClick={alternarPantallaCompleta}
                aria-label="Salir de pantalla completa"
              >
                <Minimize2 size={14} />
                Salir
              </button>
            </div>
          </div>

          <div className="hud-inmersivo-inferior">
            <div className="barra-progreso-inmersiva">
              <div
                className="barra-progreso-relleno"
                style={{ width: `${Math.max(0, Math.min(100, progreso * 100))}%` }}
              />
            </div>

            <div className="controles-inmersivos">
              <button
                type="button"
                className="pildora-video"
                onClick={irAnterior}
                disabled={indiceActual === 0}
              >
                <SkipBack size={15} />
                Anterior
              </button>
              <button
                type="button"
                className="boton boton-primario"
                style={{ padding: "8px 16px" }}
                onClick={() => setActivo((estado) => !estado)}
              >
                {activo ? <Pause size={15} /> : <Play size={15} />}
                {activo ? "Pausar" : "Seguir"}
              </button>
              <button
                type="button"
                className="pildora-video"
                onClick={irSiguiente}
                disabled={indiceActual === secuencia.length - 1 && !alSiguienteClase}
              >
                Siguiente
                <SkipForward size={15} />
              </button>
              <button type="button" className="pildora-video" onClick={reiniciarMovimiento}>
                <RotateCcw size={15} />
              </button>
              {alSiguienteClase && tituloSiguienteClase && (
                <button
                  type="button"
                  className="pildora-video pildora-video-acento"
                  onClick={alSiguienteClase}
                >
                  {tituloSiguienteClase} <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="modal" onClick={(evento) => evento.stopPropagation()}>
          <div className="encabezado-modal">
            <div>
              <h2>
                {tituloClase ? `${tituloClase} · ` : ""}Ejercicio {indiceActual + 1} de{" "}
                {secuencia.length}
              </h2>
              <p className="subtitulo-modal">{movimientoActual.clase_nombre}</p>
            </div>
            <div className="acciones-tarjeta">
              <button
                type="button"
                className={`boton${audioActivo ? " activo-rutina" : ""}`}
                onClick={() => alCambiarAudio(!audioActivo)}
                title={audioActivo ? "Silenciar voz original" : "Activar voz original"}
              >
                {audioActivo ? <Volume2 size={15} /> : <VolumeX size={15} />}
                Audio
              </button>
              <button
                type="button"
                className="boton boton-icono"
                onClick={cerrarModal}
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="panel-entrenamiento">
            <div className="visor-media" style={{ width: "100%", borderRadius: "14px", cursor: "default" }}>
              {movimientoActual.url_mp4 ? (
                <video
                  ref={videoRef}
                  src={movimientoActual.url_mp4}
                  autoPlay
                  loop
                  muted={!audioActivo}
                  playsInline
                />
              ) : movimientoActual.url_gif ? (
                <img src={movimientoActual.url_gif} alt={movimientoActual.nombre_movimiento} />
              ) : (
                <div className="placeholder-media">
                  <Film size={30} />
                  <strong>{movimientoActual.nombre_movimiento}</strong>
                  <span>{movimientoActual.instruccion_corta}</span>
                </div>
              )}

              <div className="controles-superiores-video">
                {audioBloqueado && (
                  <button
                    type="button"
                    className="pildora-video pildora-video-acento"
                    onClick={desbloquearSonido}
                  >
                    <Volume2 size={13} />
                    Activar sonido
                  </button>
                )}
                <button
                  type="button"
                  className="pildora-video pildora-video-acento"
                  onClick={alternarPantallaCompleta}
                >
                  <Fullscreen size={13} />
                  Pantalla completa
                </button>
              </div>
            </div>

            <div>
              <h3 style={{ fontSize: "22px", marginBottom: "4px" }}>
                {movimientoActual.nombre_movimiento}
              </h3>
              <p style={{ color: "#cbd5e1", fontSize: "15px" }}>
                {movimientoActual.instruccion_corta} ·{" "}
                <strong style={{ color: "#facc15" }}>{movimientoActual.duracion_sugerida}</strong>
              </p>
            </div>

            <div className="reloj-circular">
              <svg width="140" height="140" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={RADIO_CIRCULO}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.16)"
                  strokeWidth="8"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={RADIO_CIRCULO}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={CIRCUNFERENCIA}
                  strokeDashoffset={desplazamiento}
                  transform="rotate(-90 70 70)"
                />
              </svg>
              <span className="reloj-texto">{formatearSegundos(segundosRestantes)}</span>
            </div>

            <div className="controles-entrenamiento">
              <button
                type="button"
                className="boton"
                onClick={irAnterior}
                disabled={indiceActual === 0}
              >
                <SkipBack size={16} />
                Anterior
              </button>
              <button
                type="button"
                className="boton boton-primario"
                onClick={() => setActivo((estado) => !estado)}
              >
                {activo ? <Pause size={16} /> : <Play size={16} />}
                {activo ? "Pausar" : "Continuar"}
              </button>
              <button
                type="button"
                className="boton"
                onClick={irSiguiente}
                disabled={indiceActual === secuencia.length - 1 && !alSiguienteClase}
              >
                Siguiente
                <SkipForward size={16} />
              </button>
              <button
                type="button"
                className="boton boton-icono"
                onClick={reiniciarMovimiento}
                title="Reiniciar tiempo"
                aria-label="Reiniciar tiempo"
              >
                <RotateCcw size={16} />
              </button>
            </div>

            {alSiguienteClase && tituloSiguienteClase && (
              <button
                type="button"
                className="boton boton-secundario"
                onClick={alSiguienteClase}
              >
                Continuar con {tituloSiguienteClase} <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
