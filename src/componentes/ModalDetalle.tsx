import { useRef, useState } from "react";
import { Film, Fullscreen, X } from "lucide-react";
import type { FormatoVista, Movimiento } from "../tipos";
import { formatearSegundos } from "../utilidades/tiempo";
import { abrirPantallaCompleta } from "../utilidades/pantallaCompleta";

interface PropiedadesDetalle {
  movimiento: Movimiento;
  alCerrar: () => void;
}

export function ModalDetalle({ movimiento, alCerrar }: PropiedadesDetalle) {
  const [formatoActivo, setFormatoActivo] = useState<FormatoVista>(
    movimiento.url_mp4 ? "mp4" : "gif"
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);

  return (
    <div className="fondo-modal" onClick={alCerrar}>
      <div className="modal" onClick={(evento) => evento.stopPropagation()}>
        <div className="encabezado-modal">
          <div>
            <h2>{movimiento.nombre_movimiento}</h2>
            <p className="subtitulo-modal">
              {movimiento.clase_nombre} · {formatearSegundos(movimiento.inicio_seg)} –{" "}
              {formatearSegundos(movimiento.fin_seg)} · {movimiento.duracion_sugerida}
            </p>
          </div>
          <button type="button" className="boton boton-icono" onClick={alCerrar} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        <div className="visor-media" style={{ borderRadius: "12px", cursor: "default" }}>
          {formatoActivo === "mp4" && movimiento.url_mp4 ? (
            <video ref={videoRef} src={movimiento.url_mp4} autoPlay loop playsInline controls />
          ) : formatoActivo === "gif" && movimiento.url_gif ? (
            <img src={movimiento.url_gif} alt={movimiento.nombre_movimiento} />
          ) : (
            <div className="placeholder-media">
              <Film size={28} />
              <strong>Sin archivo {formatoActivo.toUpperCase()} cargado</strong>
              <span>{movimiento.instruccion_corta}</span>
            </div>
          )}
        </div>

        <p style={{ marginTop: "12px", color: "#cbd5e1", fontSize: "14.5px" }}>
          {movimiento.instruccion_corta}
        </p>

        <div className="panel-controles" style={{ marginTop: "14px", marginBottom: 0 }}>
          {formatoActivo === "mp4" && movimiento.url_mp4 && (
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => abrirPantallaCompleta(videoRef.current)}
            >
              <Fullscreen size={15} />
              Pantalla completa
            </button>
          )}
          {movimiento.url_gif && (
            <div className="selector-formato">
              <button
                type="button"
                className={formatoActivo === "mp4" ? "activo" : ""}
                onClick={() => setFormatoActivo("mp4")}
              >
                MP4 Web
              </button>
              <button
                type="button"
                className={formatoActivo === "gif" ? "activo" : ""}
                onClick={() => setFormatoActivo("gif")}
              >
                GIF Bucle
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
