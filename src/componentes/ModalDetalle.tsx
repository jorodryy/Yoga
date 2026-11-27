import { useEffect, useRef, useState } from "react";
import { Check, Copy, Film, Fullscreen, Volume2, X } from "lucide-react";
import type { FormatoVista, Movimiento } from "../tipos";
import { formatearSegundos } from "../utilidades/tiempo";
import { abrirPantallaCompleta } from "../utilidades/pantallaCompleta";
import { detenerVoz, hablarEjercicio, soportaVoz } from "../utilidades/vozGuia";

interface PropiedadesDetalle {
  movimiento: Movimiento;
  alCerrar: () => void;
}

export function ModalDetalle({ movimiento, alCerrar }: PropiedadesDetalle) {
  const [formatoActivo, setFormatoActivo] = useState<FormatoVista>(
    movimiento.url_mp4 ? "mp4" : "gif"
  );
  const [copiado, setCopiado] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    return () => detenerVoz();
  }, []);

  const corteJson = JSON.stringify(
    {
      inicio_seg: movimiento.inicio_seg,
      fin_seg: movimiento.fin_seg,
      nombre_movimiento: movimiento.nombre_movimiento,
      instruccion_corta: movimiento.instruccion_corta,
      duracion_sugerida: movimiento.duracion_sugerida,
    },
    null,
    2
  );

  async function copiarCorte(): Promise<void> {
    await navigator.clipboard.writeText(corteJson);
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 1800);
  }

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
            <video ref={videoRef} src={movimiento.url_mp4} autoPlay loop muted playsInline controls />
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
          {soportaVoz() && (
            <button
              type="button"
              className="boton boton-secundario"
              onClick={() => hablarEjercicio(movimiento)}
            >
              <Volume2 size={15} />
              Escuchar en ruso
            </button>
          )}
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
          <button type="button" className="boton" onClick={copiarCorte}>
            {copiado ? <Check size={15} /> : <Copy size={15} />}
            {copiado ? "JSON copiado" : "Copiar corte JSON"}
          </button>
        </div>

        <pre className="bloque-json">{corteJson}</pre>
      </div>
    </div>
  );
}
