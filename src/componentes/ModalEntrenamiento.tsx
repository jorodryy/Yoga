import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Film,
  Fullscreen,
  Gauge,
  Minimize2,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Movimiento } from "../tipos";
import {
  formatearDuracionHumana,
  formatearSegundos,
  obtenerDescansoEntreEjerciciosSeg,
  obtenerDuracionRealSegundos,
  obtenerEtiquetaRepeticiones,
} from "../utilidades/tiempo";
import {
  abrirContenedorPantallaCompleta,
  salirPantallaCompleta,
} from "../utilidades/pantallaCompleta";
import {
  ajustarVolumenMusicaMeditacion,
  anunciarConteoRegresivo,
  detenerMusicaMeditacion,
  detenerVozConteo,
  iniciarMusicaMeditacion,
  pausarMusicaMeditacion,
  solicitarPantallaActiva,
  tocarGongCierre,
  tocarTonoCuentaRegresiva,
  tocarTonoDescanso,
  tocarTonoInicio,
} from "../utilidades/senalesAudio";

interface PropiedadesEntrenamiento {
  secuencia: Movimiento[];
  indiceInicial?: number;
  iniciarEnPantallaCompleta?: boolean;
  audioActivo: boolean;
  alCambiarAudio: (activo: boolean) => void;
  tituloClase?: string;
  tituloSiguienteClase?: string | null;
  alSiguienteClase?: () => void;
  alCompletarClase?: () => void;
  alCerrar: () => void;
}

const RADIO_CIRCULO = 58;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO_CIRCULO;
const AJUSTE_TIEMPO_SEG = 10;
const URL_AUDIO_MEDITACION = `${import.meta.env.BASE_URL}datos/audio/meditacion.mp3`;
const VOLUMEN_MEDITACION_NORMAL = 0.85;
const VOLUMEN_MEDITACION_CONTEO = 0.22;

export function ModalEntrenamiento({
  secuencia,
  indiceInicial = 0,
  iniciarEnPantallaCompleta = false,
  audioActivo,
  alCambiarAudio,
  tituloClase,
  tituloSiguienteClase,
  alSiguienteClase,
  alCompletarClase,
  alCerrar,
}: PropiedadesEntrenamiento) {
  const [indiceActual, setIndiceActual] = useState(indiceInicial);
  const [activo, setActivo] = useState(true);
  const [enPantallaCompleta, setEnPantallaCompleta] = useState(iniciarEnPantallaCompleta);
  const [enDescanso, setEnDescanso] = useState(false);
  const [duracionDescansoTotal, setDuracionDescansoTotal] = useState(0);
  const [velocidadVideo, setVelocidadVideo] = useState<0.75 | 1>(1);
  const [sesionFinalizada, setSesionFinalizada] = useState(false);
  const [audioBloqueado, setAudioBloqueado] = useState(false);
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const yaAnuncioVozRef = useRef(false);
  const ultimoAnuncioRef = useRef("");
  const toqueInicioXRef = useRef<number | null>(null);
  const fueDeslizamientoRef = useRef(false);

  const movimientoActual = secuencia[indiceActual] ?? secuencia[0];
  const movimientoSiguiente =
    indiceActual < secuencia.length - 1 ? secuencia[indiceActual + 1] : null;
  const esMeditacionActual = Boolean(movimientoActual.es_meditacion);
  const duracionEjercicio = obtenerDuracionRealSegundos(movimientoActual);
  const duracionTotal = enDescanso ? duracionDescansoTotal : duracionEjercicio;
  const etiquetaReps = obtenerEtiquetaRepeticiones(movimientoActual);
  const etiquetaRepsSiguiente = movimientoSiguiente
    ? obtenerEtiquetaRepeticiones(movimientoSiguiente)
    : null;
  const [segundosRestantes, setSegundosRestantes] = useState(duracionEjercicio);
  const enAtenuacionMeditacion = esMeditacionActual && segundosRestantes <= 10;
  const enCuentaFinalVisual =
    !enDescanso &&
    !sesionFinalizada &&
    segundosRestantes >= 1 &&
    segundosRestantes <= (esMeditacionActual ? 9 : 5);

  useEffect(() => {
    const indiceValido = Math.min(Math.max(0, indiceInicial), secuencia.length - 1);
    yaAnuncioVozRef.current = false;
    ultimoAnuncioRef.current = "";
    detenerMusicaMeditacion();
    detenerVozConteo();
    setIndiceActual(indiceValido);
    setEnDescanso(false);
    setDuracionDescansoTotal(0);
    setSesionFinalizada(false);
    setActivo(true);
    setSegundosRestantes(obtenerDuracionRealSegundos(secuencia[indiceValido]));
  }, [secuencia, indiceInicial]);

  useEffect(() => {
    yaAnuncioVozRef.current = false;
    ultimoAnuncioRef.current = "";
    detenerMusicaMeditacion();
    detenerVozConteo();
    setAudioBloqueado(false);
    setEnDescanso(false);
    setDuracionDescansoTotal(0);
    setSegundosRestantes(obtenerDuracionRealSegundos(movimientoActual));
  }, [indiceActual, movimientoActual]);

  useEffect(() => {
    if (!activo || !audioActivo || sesionFinalizada) {
      detenerVozConteo();
    }
  }, [activo, audioActivo, sesionFinalizada]);

  useEffect(() => {
    if (!esMeditacionActual || enDescanso || sesionFinalizada) {
      detenerMusicaMeditacion();
      return;
    }
    if (!activo || !audioActivo) {
      pausarMusicaMeditacion();
      return;
    }
    let cancelado = false;
    iniciarMusicaMeditacion(
      URL_AUDIO_MEDITACION,
      enAtenuacionMeditacion ? VOLUMEN_MEDITACION_CONTEO : VOLUMEN_MEDITACION_NORMAL
    ).then((reprodujo) => {
      if (!cancelado) {
        setAudioBloqueado(!reprodujo);
      }
    });
    return () => {
      cancelado = true;
    };
  }, [esMeditacionActual, activo, audioActivo, enDescanso, sesionFinalizada]);

  useEffect(() => {
    if (!esMeditacionActual || !activo || !audioActivo || enDescanso || sesionFinalizada) {
      return;
    }
    ajustarVolumenMusicaMeditacion(
      enAtenuacionMeditacion ? VOLUMEN_MEDITACION_CONTEO : VOLUMEN_MEDITACION_NORMAL
    );
  }, [
    esMeditacionActual,
    activo,
    audioActivo,
    enDescanso,
    sesionFinalizada,
    enAtenuacionMeditacion,
  ]);

  useEffect(() => {
    return () => {
      detenerMusicaMeditacion();
      detenerVozConteo();
    };
  }, []);

  // Mantiene la pantalla encendida en móvil y computador mientras la sesión está activa.
  useEffect(() => {
    let centinela: WakeLockSentinel | null = null;
    let cancelado = false;

    async function activarBloqueo(): Promise<void> {
      if (!activo || sesionFinalizada) {
        return;
      }
      const nuevo = await solicitarPantallaActiva();
      if (cancelado) {
        nuevo?.release().catch(() => {});
        return;
      }
      centinela = nuevo;
    }

    function manejarVisibilidad(): void {
      if (document.visibilityState === "visible" && activo && !sesionFinalizada) {
        activarBloqueo();
      }
    }

    activarBloqueo();
    document.addEventListener("visibilitychange", manejarVisibilidad);
    return () => {
      cancelado = true;
      document.removeEventListener("visibilitychange", manejarVisibilidad);
      centinela?.release().catch(() => {});
    };
  }, [activo, sesionFinalizada]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.playbackRate = velocidadVideo;
    if (!activo || enDescanso) {
      video.pause();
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
  }, [
    activo,
    audioActivo,
    enDescanso,
    velocidadVideo,
    indiceActual,
    enPantallaCompleta,
    movimientoActual.url_mp4,
  ]);

  function manejarFinPrimeraVuelta(): void {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    // La voz original se escucha una sola vez por ejercicio; luego el bucle continúa en silencio.
    yaAnuncioVozRef.current = true;
    video.muted = true;
    video.currentTime = 0;
    video.playbackRate = velocidadVideo;
    if (activo) {
      video.play().catch(() => {});
    }
  }

  function desbloquearSonido(): void {
    if (esMeditacionActual) {
      alCambiarAudio(true);
      iniciarMusicaMeditacion(
        URL_AUDIO_MEDITACION,
        enAtenuacionMeditacion ? VOLUMEN_MEDITACION_CONTEO : VOLUMEN_MEDITACION_NORMAL
      ).then((reprodujo) => setAudioBloqueado(!reprodujo));
      return;
    }
    const video = videoRef.current;
    if (!video) {
      return;
    }
    alCambiarAudio(true);
    yaAnuncioVozRef.current = false;
    video.muted = false;
    video.volume = 1;
    video.currentTime = 0;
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
        const siguienteSegundo = previo - 1;

        if (audioActivo) {
          if (enDescanso && siguienteSegundo >= 1 && siguienteSegundo <= 3) {
            tocarTonoCuentaRegresiva();
          } else if (!enDescanso && esMeditacionActual) {
            if (siguienteSegundo === 10) {
              ajustarVolumenMusicaMeditacion(VOLUMEN_MEDITACION_CONTEO);
            }
            if (siguienteSegundo >= 1 && siguienteSegundo <= 9) {
              const clave = `${indiceActual}-med-${siguienteSegundo}`;
              if (ultimoAnuncioRef.current !== clave) {
                ultimoAnuncioRef.current = clave;
                anunciarConteoRegresivo(siguienteSegundo, true);
              }
            }
          } else if (!enDescanso && !esMeditacionActual && siguienteSegundo >= 1 && siguienteSegundo <= 5) {
            const clave = `${indiceActual}-ej-${siguienteSegundo}`;
            if (ultimoAnuncioRef.current !== clave) {
              ultimoAnuncioRef.current = clave;
              anunciarConteoRegresivo(siguienteSegundo, false);
            }
          }
        }

        if (previo > 1) {
          return siguienteSegundo;
        }
        if (enDescanso) {
          setEnDescanso(false);
          setDuracionDescansoTotal(0);
          if (audioActivo) {
            tocarTonoInicio();
          }
          if (indiceActual < secuencia.length - 1) {
            const siguienteIndice = indiceActual + 1;
            setIndiceActual(siguienteIndice);
            return obtenerDuracionRealSegundos(secuencia[siguienteIndice]);
          }
          return 0;
        }
        if (esMeditacionActual) {
          detenerMusicaMeditacion();
          if (audioActivo) {
            tocarGongCierre();
          }
          if (alCompletarClase) {
            alCompletarClase();
          }
          setSesionFinalizada(true);
          setActivo(false);
          return 0;
        }
        if (movimientoSiguiente) {
          const descansoSeg = obtenerDescansoEntreEjerciciosSeg(
            movimientoActual,
            movimientoSiguiente
          );
          if (audioActivo) {
            tocarTonoDescanso();
          }
          setEnDescanso(true);
          setDuracionDescansoTotal(descansoSeg);
          return descansoSeg;
        }
        if (alCompletarClase) {
          alCompletarClase();
        }
        if (alSiguienteClase) {
          if (audioActivo) {
            tocarTonoInicio();
          }
          alSiguienteClase();
          return 0;
        }
        setSesionFinalizada(true);
        setActivo(false);
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(temporizador);
  }, [
    activo,
    audioActivo,
    enDescanso,
    esMeditacionActual,
    indiceActual,
    movimientoActual,
    movimientoSiguiente,
    secuencia,
    sesionFinalizada,
    alCompletarClase,
    alSiguienteClase,
  ]);

  const progreso = duracionTotal > 0 ? Math.min(1, segundosRestantes / duracionTotal) : 0;
  const desplazamiento = CIRCUNFERENCIA * (1 - progreso);

  function ajustarTiempo(deltaSeg: number): void {
    ultimoAnuncioRef.current = "";
    setSegundosRestantes((actual) => Math.max(3, actual + deltaSeg));
  }

  function alternarVelocidad(): void {
    setVelocidadVideo((actual) => (actual === 1 ? 0.75 : 1));
  }

  function irAnterior(): void {
    ultimoAnuncioRef.current = "";
    detenerVozConteo();
    if (enDescanso) {
      setEnDescanso(false);
      setDuracionDescansoTotal(0);
      setSegundosRestantes(duracionEjercicio);
      return;
    }
    if (indiceActual <= 0) {
      return;
    }
    setSesionFinalizada(false);
    setIndiceActual((actual) => actual - 1);
  }

  function irSiguiente(): void {
    ultimoAnuncioRef.current = "";
    detenerVozConteo();
    if (enDescanso && movimientoSiguiente) {
      setEnDescanso(false);
      setDuracionDescansoTotal(0);
      if (audioActivo) {
        tocarTonoInicio();
      }
      setIndiceActual((actual) => actual + 1);
      return;
    }
    if (indiceActual < secuencia.length - 1) {
      setSesionFinalizada(false);
      setIndiceActual((actual) => actual + 1);
      return;
    }
    if (alCompletarClase) {
      alCompletarClase();
    }
    if (alSiguienteClase) {
      alSiguienteClase();
    }
  }

  function reiniciarMovimiento(): void {
    yaAnuncioVozRef.current = false;
    ultimoAnuncioRef.current = "";
    detenerMusicaMeditacion();
    detenerVozConteo();
    setEnDescanso(false);
    setDuracionDescansoTotal(0);
    setSesionFinalizada(false);
    setSegundosRestantes(duracionEjercicio);
    setActivo(true);
    if (esMeditacionActual && audioActivo) {
      iniciarMusicaMeditacion(URL_AUDIO_MEDITACION, VOLUMEN_MEDITACION_NORMAL, true).then(
        (reprodujo) => setAudioBloqueado(!reprodujo)
      );
      return;
    }
    if (videoRef.current) {
      videoRef.current.muted = !audioActivo;
      videoRef.current.currentTime = 0;
      videoRef.current.playbackRate = velocidadVideo;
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
    detenerMusicaMeditacion();
    detenerVozConteo();
    salirPantallaCompleta();
    alCerrar();
  }

  useEffect(() => {
    function manejarTeclado(evento: KeyboardEvent): void {
      if (evento.target instanceof HTMLInputElement || evento.target instanceof HTMLTextAreaElement) {
        return;
      }
      const tecla = evento.key.toLowerCase();
      if (evento.key === "ArrowRight") {
        evento.preventDefault();
        irSiguiente();
      } else if (evento.key === "ArrowLeft") {
        evento.preventDefault();
        irAnterior();
      } else if (evento.key === " ") {
        evento.preventDefault();
        setActivo((estado) => !estado);
      } else if (evento.key === "Enter" && enDescanso) {
        evento.preventDefault();
        irSiguiente();
      } else if (evento.key === "ArrowUp" || evento.key === "+") {
        evento.preventDefault();
        ajustarTiempo(AJUSTE_TIEMPO_SEG);
      } else if (evento.key === "ArrowDown" || evento.key === "-") {
        evento.preventDefault();
        ajustarTiempo(-AJUSTE_TIEMPO_SEG);
      } else if (tecla === "r") {
        evento.preventDefault();
        reiniciarMovimiento();
      } else if (tecla === "f") {
        evento.preventDefault();
        alternarPantallaCompleta();
      } else if (tecla === "m") {
        evento.preventDefault();
        alCambiarAudio(!audioActivo);
      } else if (tecla === "v") {
        evento.preventDefault();
        alternarVelocidad();
      } else if (evento.key === "Escape" && !enPantallaCompleta) {
        cerrarModal();
      }
    }
    window.addEventListener("keydown", manejarTeclado);
    return () => window.removeEventListener("keydown", manejarTeclado);
  });

  function iniciarToque(evento: React.TouchEvent): void {
    toqueInicioXRef.current = evento.touches[0]?.clientX ?? null;
    fueDeslizamientoRef.current = false;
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
      fueDeslizamientoRef.current = true;
      irSiguiente();
    } else if (diferencia >= 50) {
      fueDeslizamientoRef.current = true;
      irAnterior();
    }
  }

  function manejarToqueVideoInmersivo(): void {
    if (fueDeslizamientoRef.current || enDescanso || sesionFinalizada) {
      fueDeslizamientoRef.current = false;
      return;
    }
    setActivo((estado) => !estado);
  }

  function renderizarContenidoVisual(inmersivo: boolean) {
    if (esMeditacionActual) {
      return (
        <div className="vista-meditacion">
          <div className={`halo-respiracion${activo && !sesionFinalizada ? " halo-activo" : ""}`}>
            <Moon size={inmersivo ? 42 : 34} />
          </div>
          <strong>Meditación final</strong>
          <span>Inhala lento · Exhala y suelta</span>
          <small className="estado-audio-meditacion">
            {audioActivo ? "Música ambiental activa" : "Audio en silencio"}
          </small>
        </div>
      );
    }
    if (movimientoActual.url_mp4) {
      return (
        <video
          ref={videoRef}
          src={movimientoActual.url_mp4}
          autoPlay
          muted={!audioActivo}
          playsInline
          onEnded={manejarFinPrimeraVuelta}
        />
      );
    }
    if (movimientoActual.url_gif) {
      return <img src={movimientoActual.url_gif} alt={movimientoActual.nombre_movimiento} />;
    }
    return (
      <div className="placeholder-media">
        <Film size={inmersivo ? 36 : 30} />
        <strong>{movimientoActual.nombre_movimiento}</strong>
        {!inmersivo && <span>{movimientoActual.instruccion_corta}</span>}
      </div>
    );
  }

  function renderizarCapaSesionFinalizada() {
    if (!sesionFinalizada) {
      return null;
    }
    return (
      <div className="capa-sesion-finalizada" onClick={(evento) => evento.stopPropagation()}>
        <span className="etiqueta-descanso">
          <CheckCircle2 size={14} />
          Finalizado
        </span>
        <strong className="titulo-sesion-finalizada">Clase completada</strong>
        <p className="subtitulo-sesion-finalizada">
          Gran trabajo cerrando con la meditación final.
        </p>
        <div className="acciones-sesion-finalizada">
          <button type="button" className="boton" onClick={reiniciarMovimiento}>
            <RotateCcw size={15} />
            Repetir
          </button>
          {alSiguienteClase && tituloSiguienteClase && (
            <button type="button" className="boton boton-primario" onClick={alSiguienteClase}>
              {tituloSiguienteClase} <ArrowRight size={15} />
            </button>
          )}
          <button type="button" className="boton" onClick={cerrarModal}>
            Cerrar
          </button>
        </div>
      </div>
    );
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
          <div className="video-inmersivo-wrap" onClick={manejarToqueVideoInmersivo}>
            {renderizarContenidoVisual(true)}

            {!activo && !enDescanso && !sesionFinalizada && (
              <div className="capa-pausa-grande">
                <Play size={34} />
                <span>PAUSADO</span>
                <small>Toca la pantalla o pulsa Espacio para continuar</small>
              </div>
            )}

            {renderizarCapaSesionFinalizada()}

            {enDescanso && movimientoSiguiente && (
              <div className="capa-descanso" onClick={(evento) => evento.stopPropagation()}>
                <span className="etiqueta-descanso">Descanso · Prepárate</span>
                <div className="reloj-descanso-grande">{formatearSegundos(segundosRestantes)}</div>
                <p className="siguiente-descanso-titulo">
                  Siguiente: <strong>{movimientoSiguiente.nombre_movimiento}</strong>
                </p>
                <p className="siguiente-descanso-meta">
                  {movimientoSiguiente.instruccion_corta}
                  {etiquetaRepsSiguiente ? ` · ${etiquetaRepsSiguiente}` : ""}
                </p>
                <button
                  type="button"
                  className="boton boton-primario"
                  onClick={irSiguiente}
                >
                  Empezar ahora <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>

          <div className="hud-inmersivo-superior">
            <div className="hud-info-ejercicio">
              <span className="hud-badge">
                {enDescanso
                  ? "Descanso entre ejercicios"
                  : `${tituloClase ? `${tituloClase} · ` : ""}${indiceActual + 1}/${secuencia.length}`}
              </span>
              <strong>
                {enDescanso && movimientoSiguiente
                  ? `Siguiente: ${movimientoSiguiente.nombre_movimiento}`
                  : movimientoActual.nombre_movimiento}
              </strong>
              <span>
                {enDescanso && movimientoSiguiente
                  ? movimientoSiguiente.instruccion_corta
                  : movimientoActual.instruccion_corta}
              </span>
            </div>

            <div className="hud-derecha">
              {etiquetaReps && !enDescanso && <div className="hud-reps">{etiquetaReps}</div>}
              <div className={`hud-reloj${enCuentaFinalVisual ? " reloj-cuenta-final" : ""}`}>
                {formatearSegundos(segundosRestantes)}
              </div>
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
              {!esMeditacionActual && (
                <button
                  type="button"
                  className={`pildora-video${velocidadVideo === 0.75 ? " pildora-video-acento" : ""}`}
                  onClick={alternarVelocidad}
                  title="Cambiar velocidad del video"
                >
                  <Gauge size={13} />
                  {velocidadVideo}x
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
                disabled={indiceActual === 0 && !enDescanso}
              >
                <SkipBack size={15} />
                Anterior
              </button>
              <button
                type="button"
                className="pildora-video"
                onClick={() => ajustarTiempo(-AJUSTE_TIEMPO_SEG)}
                title="Restar 10 segundos"
              >
                <Minus size={13} />
                10s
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
                onClick={() => ajustarTiempo(AJUSTE_TIEMPO_SEG)}
                title="Sumar 10 segundos"
              >
                <Plus size={13} />
                10s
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

            <div className="guia-teclado">
              Espacio: Pausa · ←/→: Cambiar · ↑/↓: ±10s · Enter: Saltar descanso · R: Repetir · V:{" "}
              {velocidadVideo === 1 ? "0.75x" : "1x"} · M: Audio · F: Salir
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
              {!esMeditacionActual && (
                <button
                  type="button"
                  className={`boton${velocidadVideo === 0.75 ? " activo-rutina" : ""}`}
                  onClick={alternarVelocidad}
                  title="Cambiar velocidad de reproducción"
                >
                  <Gauge size={15} />
                  {velocidadVideo}x
                </button>
              )}
              <button
                type="button"
                className={`boton${audioActivo ? " activo-rutina" : ""}`}
                onClick={() => alCambiarAudio(!audioActivo)}
                title={audioActivo ? "Silenciar audio" : "Activar audio"}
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
            <div
              className="visor-media"
              style={{ width: "100%", borderRadius: "14px", cursor: "pointer" }}
              onClick={() => {
                if (!enDescanso && !sesionFinalizada) {
                  setActivo((estado) => !estado);
                }
              }}
            >
              {renderizarContenidoVisual(false)}

              {!activo && !enDescanso && !sesionFinalizada && (
                <div className="capa-pausa-grande">
                  <Play size={28} />
                  <span>PAUSADO</span>
                </div>
              )}

              {renderizarCapaSesionFinalizada()}

              <div
                className="controles-superiores-video"
                onClick={(evento) => evento.stopPropagation()}
              >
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
              {enDescanso && movimientoSiguiente ? (
                <>
                  <span className="etiqueta-descanso">Descanso · Prepárate</span>
                  <h3 style={{ fontSize: "20px", margin: "6px 0 4px" }}>
                    Siguiente: {movimientoSiguiente.nombre_movimiento}
                  </h3>
                  <p style={{ color: "#cbd5e1", fontSize: "14.5px" }}>
                    {movimientoSiguiente.instruccion_corta}
                    {etiquetaRepsSiguiente ? ` · ${etiquetaRepsSiguiente}` : ""}
                  </p>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "22px", marginBottom: "4px" }}>
                    {movimientoActual.nombre_movimiento}
                  </h3>
                  <p style={{ color: "#cbd5e1", fontSize: "15px" }}>
                    {movimientoActual.instruccion_corta} ·{" "}
                    <strong style={{ color: "#facc15" }}>
                      {etiquetaReps
                        ? `${etiquetaReps} (${formatearDuracionHumana(duracionEjercicio)})`
                        : formatearDuracionHumana(duracionEjercicio)}
                    </strong>
                  </p>
                </>
              )}
            </div>

            <div className="fila-reloj-ajustes">
              <button
                type="button"
                className="boton"
                onClick={() => ajustarTiempo(-AJUSTE_TIEMPO_SEG)}
              >
                -10s
              </button>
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
                <span className={`reloj-texto${enCuentaFinalVisual ? " reloj-cuenta-final" : ""}`}>
                  {formatearSegundos(segundosRestantes)}
                </span>
              </div>
              <button
                type="button"
                className="boton"
                onClick={() => ajustarTiempo(AJUSTE_TIEMPO_SEG)}
              >
                +10s
              </button>
            </div>

            <div className="controles-entrenamiento">
              <button
                type="button"
                className="boton"
                onClick={irAnterior}
                disabled={indiceActual === 0 && !enDescanso}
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
                title="Reiniciar tiempo (R)"
                aria-label="Reiniciar tiempo"
              >
                <RotateCcw size={16} />
              </button>
            </div>

            <div className="guia-teclado">
              Espacio: Pausa · ←/→: Cambiar · ↑/↓: ±10s · Enter: Saltar descanso · R: Repetir · F:
              Pantalla completa · V: 0.75x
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
