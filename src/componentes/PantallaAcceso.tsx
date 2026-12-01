import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import {
  obtenerSegundosBloqueo,
  tieneTokenGuardado,
  validarYGuardarAcceso,
  verificarAccesoGuardado,
} from "../utilidades/acceso";

interface PropiedadesPuertaAcceso {
  children: ReactNode;
}

type EstadoAcceso = "verificando" | "bloqueado" | "autorizado";

export function PuertaAcceso({ children }: PropiedadesPuertaAcceso) {
  const [estadoAcceso, setEstadoAcceso] = useState<EstadoAcceso>(() =>
    tieneTokenGuardado() ? "verificando" : "bloqueado"
  );
  const [claveIngresada, setClaveIngresada] = useState("");
  const [mostrarClave, setMostrarClave] = useState(false);
  const [verificandoEnvio, setVerificandoEnvio] = useState(false);
  const [segundosEspera, setSegundosEspera] = useState(obtenerSegundosBloqueo);
  const [errorAcceso, setErrorAcceso] = useState("");

  useEffect(() => {
    if (estadoAcceso !== "verificando") {
      return;
    }
    let cancelado = false;
    verificarAccesoGuardado().then((esValido) => {
      if (cancelado) {
        return;
      }
      setEstadoAcceso(esValido ? "autorizado" : "bloqueado");
    });
    return () => {
      cancelado = true;
    };
  }, [estadoAcceso]);

  useEffect(() => {
    if (segundosEspera <= 0) {
      return;
    }
    const temporizador = window.setInterval(() => {
      const restantes = obtenerSegundosBloqueo();
      setSegundosEspera(restantes);
      if (restantes <= 0) {
        setErrorAcceso("");
      }
    }, 1000);
    return () => window.clearInterval(temporizador);
  }, [segundosEspera]);

  if (estadoAcceso === "autorizado") {
    return <>{children}</>;
  }

  if (estadoAcceso === "verificando") {
    return <main className="pantalla-acceso" />;
  }

  async function manejarEnvio(evento: FormEvent): Promise<void> {
    evento.preventDefault();
    if (verificandoEnvio || segundosEspera > 0) {
      return;
    }
    setVerificandoEnvio(true);
    setErrorAcceso("");

    const validacion = await validarYGuardarAcceso(claveIngresada);
    setVerificandoEnvio(false);

    if (!validacion.autorizado) {
      const espera = validacion.segundosEspera ?? 0;
      setSegundosEspera(espera);
      setErrorAcceso(validacion.error ?? "Clave incorrecta");
      return;
    }

    setSegundosEspera(0);
    setErrorAcceso("");
    setEstadoAcceso("autorizado");
  }

  const deshabilitado = verificandoEnvio || segundosEspera > 0;
  const mensajeError =
    segundosEspera > 0
      ? `Hiciste varios intentos seguidos. Espera ${segundosEspera} s y vuelve a intentarlo.`
      : errorAcceso;

  return (
    <main className="pantalla-acceso">
      <section className="tarjeta-acceso">
        <span className="insignia-marca">Animal Flow · Yoga</span>
        <div className="icono-acceso">
          <Lock size={24} />
        </div>
        <h1>AnimalYoga</h1>
        <p className="subtitulo-acceso">Escribe tu clave para entrar a tus clases.</p>

        <form className="formulario-acceso" onSubmit={manejarEnvio}>
          <div className="campo-clave-wrap">
            <input
              type={mostrarClave ? "text" : "password"}
              className="input-clave"
              value={claveIngresada}
              onChange={(evento) => {
                setClaveIngresada(evento.target.value);
                if (errorAcceso && segundosEspera <= 0) {
                  setErrorAcceso("");
                }
              }}
              placeholder="Tu clave"
              aria-label="Clave de acceso"
              maxLength={128}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              disabled={verificandoEnvio}
            />
            <button
              type="button"
              className="boton-ojo-clave"
              onClick={() => setMostrarClave((visible) => !visible)}
              aria-label={mostrarClave ? "Ocultar clave" : "Ver clave"}
            >
              {mostrarClave ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {mensajeError && <p className="error-acceso">{mensajeError}</p>}

          <button
            type="submit"
            className="boton boton-primario boton-ingresar"
            disabled={deshabilitado}
          >
            {verificandoEnvio
              ? "Comprobando..."
              : segundosEspera > 0
                ? `Espera ${segundosEspera} s`
                : "Entrar"}
          </button>
        </form>

        <p className="nota-acceso">
          Recordaremos el acceso en este navegador para que no tengas que escribirlo otra vez.
        </p>
      </section>
    </main>
  );
}
