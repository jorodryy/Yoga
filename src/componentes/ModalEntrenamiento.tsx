import { useEffect, useRef, useState } from "react";
import {
  Film,
  Fullscreen,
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
import { abrirPantallaCompleta } from "../utilidades/pantallaCompleta";
import { detenerVoz, hablarEjercicio, hablarTexto, soportaVoz } from "../utilidades/vozGuia";

interface PropiedadesEntrenamiento {
  secuencia: Movimiento[];
  alCerrar: () => void;
}

const RADIO_CIRCULO = 58;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO_CIRCULO;
const CUENTA_REGRESIVA_RUSO: Record<number, string> = {
  3: "Три",
  2: "Два",
  1: "Один",
};

export function ModalEntrenamiento({ secuencia, alCerrar }: PropiedadesEntrenamiento) {
  const [indiceActual, setIndiceActual] = useState(0);
  const [activo, setActivo] = useState(true);
  const [vozActiva, setVozActiva] = useState(soportaVoz);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const movimientoActual = secuencia[indiceActual];
  const duracionTotal = extraerSegundosSugeridos(movimientoActual.duracion_sugerida);
  const [segundosRestantes, setSegundosRestantes] = useState(duracionTotal);

  useEffect(() => {
    setSegundosRestantes(extraerSegundosSugeridos(secuencia[indiceActual].duracion_sugerida));
  }, [indiceActual, secuencia]);

  useEffect(() => {
    if (!vozActiva || !activo) {
      return;
    }
    hablarEjercicio(secuencia[indiceActual]);
  }, [indiceActual, vozActiva, activo, secuencia]);

  useEffect(() => {
    return () => detenerVoz();
  }, []);

  useEffect(() => {
    if (!activo) {
      detenerVoz();
      return;
    }
    const temporizador = window.setInterval(() => {
      setSegundosRestantes((previo) => {
        const siguienteSegundo = previo - 1;
        if (vozActiva && CUENTA_REGRESIVA_RUSO[siguienteSegundo]) {
          hablarTexto(CUENTA_REGRESIVA_RUSO[siguienteSegundo], "ru-RU");
        }
        if (previo > 1) {
          return siguienteSegundo;
        }
        if (indiceActual < secuencia.length - 1) {
          setIndiceActual((siguiente) => siguiente + 1);
          return extraerSegundosSugeridos(secuencia[indiceActual + 1].duracion_sugerida);
        }
        setActivo(false);
        if (vozActiva) {
          hablarTexto("Тренировка завершена. Отличная работа.", "ru-RU");
        }
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(temporizador);
  }, [activo, indiceActual, secuencia, vozActiva]);

  const progreso = duracionTotal > 0 ? segundosRestantes / duracionTotal : 0;
  const desplazamiento = CIRCUNFERENCIA * (1 - progreso);

  function irAnterior(): void {
    setIndiceActual((actual) => Math.max(0, actual - 1));
  }

  function irSiguiente(): void {
    setIndiceActual((actual) => Math.min(secuencia.length - 1, actual + 1));
  }

  function reiniciarMovimiento(): void {
    setSegundosRestantes(duracionTotal);
    setActivo(true);
    if (vozActiva) {
      hablarEjercicio(movimientoActual);
    }
  }

  function alternarVoz(): void {
    setVozActiva((estado) => {
      if (estado) {
        detenerVoz();
      }
      return !estado;
    });
  }

  return (
    <div className="fondo-modal" onClick={alCerrar}>
      <div className="modal" onClick={(evento) => evento.stopPropagation()}>
        <div className="encabezado-modal">
          <div>
            <h2>
              Ejercicio {indiceActual + 1} de {secuencia.length}
            </h2>
            <p className="subtitulo-modal">{movimientoActual.clase_nombre}</p>
          </div>
          <div className="acciones-tarjeta">
            {soportaVoz() && (
              <button
                type="button"
                className={`boton${vozActiva ? " activo-rutina" : ""}`}
                onClick={alternarVoz}
                title={vozActiva ? "Silenciar voz en ruso" : "Activar voz en ruso"}
              >
                {vozActiva ? <Volume2 size={15} /> : <VolumeX size={15} />}
                Voz RU
              </button>
            )}
            <button type="button" className="boton boton-icono" onClick={alCerrar} aria-label="Cerrar">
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
                muted
                playsInline
                controls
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

            {movimientoActual.url_mp4 && (
              <div className="controles-superiores-video">
                <button
                  type="button"
                  className="pildora-video pildora-video-acento"
                  onClick={() => abrirPantallaCompleta(videoRef.current)}
                >
                  <Fullscreen size={13} />
                  Pantalla completa
                </button>
              </div>
            )}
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
            </button>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setActivo((estado) => !estado)}
            >
              {activo ? <Pause size={16} /> : <Play size={16} />}
              {activo ? "Pausar" : "Continuar"}
            </button>
            <button type="button" className="boton" onClick={reiniciarMovimiento}>
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              className="boton"
              onClick={irSiguiente}
              disabled={indiceActual === secuencia.length - 1}
            >
              <SkipForward size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
