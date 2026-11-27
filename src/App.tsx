import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  FolderUp,
  Heart,
  Layers,
  Play,
  Search,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CatalogoClases, ClaseYoga, Movimiento } from "./tipos";
import { importarArchivosLocales } from "./utilidades/tiempo";
import { construirResumenClase } from "./utilidades/resumenClase";
import { detenerVoz, hablarEjercicio, soportaVoz } from "./utilidades/vozGuia";
import { TarjetaMovimiento } from "./componentes/TarjetaMovimiento";
import { ModalDetalle } from "./componentes/ModalDetalle";
import { ModalEntrenamiento } from "./componentes/ModalEntrenamiento";

const CLAVE_FAVORITOS = "animalyoga_favoritos_v1";

function cargarFavoritosGuardados(): string[] {
  try {
    const guardado = window.localStorage.getItem(CLAVE_FAVORITOS);
    if (!guardado) {
      return [];
    }
    const lista = JSON.parse(guardado);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

export function App() {
  const [clases, setClases] = useState<ClaseYoga[]>([]);
  const [claseSeleccionadaId, setClaseSeleccionadaId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [favoritos, setFavoritos] = useState<string[]>(cargarFavoritosGuardados);
  const [idsRutina, setIdsRutina] = useState<string[]>([]);
  const [movimientoDetalle, setMovimientoDetalle] = useState<Movimiento | null>(null);
  const [idVideoActivo, setIdVideoActivo] = useState<string | null>(null);
  const [secuenciaEntrenamiento, setSecuenciaEntrenamiento] = useState<Movimiento[] | null>(null);
  const [indiceEntrenamientoInicial, setIndiceEntrenamientoInicial] = useState(0);
  const [abrirEnPantallaCompleta, setAbrirEnPantallaCompleta] = useState(false);
  const [claseEntrenamientoIndice, setClaseEntrenamientoIndice] = useState<number | null>(null);
  const [vozActiva, setVozActiva] = useState(soportaVoz);
  const [mensajeEstado, setMensajeEstado] = useState<string | null>(null);

  const selectorArchivosRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    async function cargarCatalogoInicial(): Promise<void> {
      const respuesta = await fetch("/datos/catalogo.json");
      if (!respuesta.ok) {
        return;
      }
      const catalogo: CatalogoClases = await respuesta.json();
      setClases(catalogo.clases);
    }
    cargarCatalogoInicial();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
  }, [favoritos]);

  const resumenesClases = useMemo(
    () => clases.map((clase, indice) => ({ clase, resumen: construirResumenClase(clase, indice) })),
    [clases]
  );

  const claseActual = useMemo(
    () => resumenesClases.find((entrada) => entrada.clase.id === claseSeleccionadaId) ?? null,
    [resumenesClases, claseSeleccionadaId]
  );

  const todosLosMovimientos = useMemo(
    () => clases.flatMap((clase) => clase.movimientos),
    [clases]
  );

  const movimientosClaseFiltrados = useMemo(() => {
    if (!claseActual) {
      return [];
    }
    const termino = busqueda.trim().toLowerCase();
    return claseActual.clase.movimientos.filter((movimiento) => {
      if (soloFavoritos && !favoritos.includes(movimiento.id)) {
        return false;
      }
      if (!termino) {
        return true;
      }
      return (
        movimiento.nombre_movimiento.toLowerCase().includes(termino) ||
        movimiento.instruccion_corta.toLowerCase().includes(termino)
      );
    });
  }, [claseActual, soloFavoritos, favoritos, busqueda]);

  const movimientosRutina = useMemo(() => {
    const mapa = new Map(todosLosMovimientos.map((movimiento) => [movimiento.id, movimiento]));
    return idsRutina
      .map((id) => mapa.get(id))
      .filter((movimiento): movimiento is Movimiento => Boolean(movimiento));
  }, [idsRutina, todosLosMovimientos]);

  function alternarFavorito(idMovimiento: string): void {
    setFavoritos((actuales) =>
      actuales.includes(idMovimiento)
        ? actuales.filter((id) => id !== idMovimiento)
        : [...actuales, idMovimiento]
    );
  }

  function alternarEnRutina(idMovimiento: string): void {
    setIdsRutina((actuales) =>
      actuales.includes(idMovimiento)
        ? actuales.filter((id) => id !== idMovimiento)
        : [...actuales, idMovimiento]
    );
  }

  function abrirClase(idClase: string): void {
    setClaseSeleccionadaId(idClase);
    setIdVideoActivo(null);
    detenerVoz();
    setBusqueda("");
    setSoloFavoritos(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function volverAClases(): void {
    setClaseSeleccionadaId(null);
    setIdVideoActivo(null);
    detenerVoz();
    setBusqueda("");
    setSoloFavoritos(false);
  }

  function activarVideoTarjeta(movimiento: Movimiento): void {
    // Al abrir un video nuevo, el ejercicio anterior regresa automáticamente a su avatar.
    setIdVideoActivo(movimiento.id);
    if (vozActiva) {
      hablarEjercicio(movimiento);
    }
  }

  function ocultarVideoTarjeta(): void {
    setIdVideoActivo(null);
    detenerVoz();
  }

  function iniciarEntrenamientoClase(
    indiceClase: number,
    indiceEjercicio: number = 0,
    enPantallaCompleta: boolean = false
  ): void {
    const entrada = resumenesClases[indiceClase];
    if (!entrada || entrada.clase.movimientos.length === 0) {
      return;
    }
    const indiceValido = Math.min(Math.max(0, indiceEjercicio), entrada.clase.movimientos.length - 1);
    setClaseSeleccionadaId(entrada.clase.id);
    setIdVideoActivo(null);
    setClaseEntrenamientoIndice(indiceClase);
    setIndiceEntrenamientoInicial(indiceValido);
    setAbrirEnPantallaCompleta(enPantallaCompleta);
    setSecuenciaEntrenamiento(entrada.clase.movimientos);
    if (vozActiva) {
      hablarEjercicio(entrada.clase.movimientos[indiceValido]);
    }
  }

  function ampliarEjercicioDeClase(movimiento: Movimiento): void {
    if (!claseActual) {
      return;
    }
    const indiceClase = claseActual.resumen.numeroClase - 1;
    const indiceEjercicio = claseActual.clase.movimientos.findIndex(
      (candidato) => candidato.id === movimiento.id
    );
    iniciarEntrenamientoClase(indiceClase, Math.max(0, indiceEjercicio), true);
  }

  function iniciarEntrenamientoRutina(): void {
    if (movimientosRutina.length === 0) {
      return;
    }
    setClaseEntrenamientoIndice(null);
    setIndiceEntrenamientoInicial(0);
    setAbrirEnPantallaCompleta(false);
    setSecuenciaEntrenamiento(movimientosRutina);
    if (vozActiva) {
      hablarEjercicio(movimientosRutina[0]);
    }
  }

  function alternarVozGlobal(): void {
    setVozActiva((actual) => {
      if (actual) {
        detenerVoz();
      }
      return !actual;
    });
  }

  const siguienteClaseIndice =
    claseEntrenamientoIndice !== null && claseEntrenamientoIndice + 1 < resumenesClases.length
      ? claseEntrenamientoIndice + 1
      : null;

  async function manejarCargaLocal(evento: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const archivos = evento.target.files;
    if (!archivos || archivos.length === 0) {
      return;
    }

    try {
      const clasesImportadas = await importarArchivosLocales(archivos);
      if (clasesImportadas.length === 0) {
        setMensajeEstado("No se encontraron archivos cortes.json válidos en la selección.");
        return;
      }
      setClases(clasesImportadas);
      setClaseSeleccionadaId(null);
      setIdsRutina([]);
      setMensajeEstado(`Cargadas ${clasesImportadas.length} clase(s) locales desde tu equipo.`);
    } catch {
      setMensajeEstado("No se pudieron leer los archivos JSON seleccionados.");
    } finally {
      evento.target.value = "";
    }
  }

  return (
    <main className="contenedor">
      <header className="encabezado">
        <div className="marca">
          <span className="insignia-marca">Animal Flow · Yoga</span>
          <h1>AnimalYoga</h1>
          <p>
            Elige una clase para revisar su guía paso a paso. Los videos se cargan solo cuando los
            abres para que todo funcione al instante.
          </p>
        </div>

        <div className="acciones-encabezado">
          <input
            ref={selectorArchivosRef}
            type="file"
            multiple
            accept=".json,.mp4,.gif"
            className="input-oculto"
            onChange={manejarCargaLocal}
          />
          <button
            type="button"
            className="boton"
            onClick={() => selectorArchivosRef.current?.click()}
          >
            <FolderUp size={16} />
            Cargar cortes locales
          </button>
        </div>
      </header>

      {mensajeEstado && (
        <section className="aviso-muestra">
          <strong>{mensajeEstado}</strong>
        </section>
      )}

      {!claseActual ? (
        <section>
          <div className="cabecera-seccion">
            <h2>Clases disponibles ({resumenesClases.length})</h2>
            <span>Selecciona una clase para ver la rutina y sus movimientos</span>
          </div>

          <div className="rejilla-clases">
            {resumenesClases.map(({ clase, resumen }) => (
              <article
                key={clase.id}
                className="tarjeta-clase"
                onClick={() => abrirClase(clase.id)}
              >
                <div className="cabecera-tarjeta-clase">
                  <span className="numero-clase">{resumen.tituloCorto}</span>
                  <span className="subtitulo-clase">{resumen.subtituloTecnico}</span>
                </div>

                <h3 className="enfoque-clase">{resumen.enfoquePrincipal}</h3>
                <p className="descripcion-clase-corta">{resumen.descripcion}</p>

                <div className="lista-ejemplos-clase">
                  {resumen.ejemplosDestacados.map((ejemplo, idx) => (
                    <span key={idx} className="etiqueta-ejemplo">
                      {ejemplo}
                    </span>
                  ))}
                </div>

                <div className="pie-tarjeta-clase">
                  <div className="metricas-clase">
                    <span>
                      <Layers size={14} /> {clase.movimientos.length} ejercicios
                    </span>
                    <span>
                      <Clock size={14} /> ~{resumen.minutosEstimados} min
                    </span>
                  </div>
                  <span className="enlace-abrir-clase">
                    Entrar <ArrowRight size={15} />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section>
          <div className="barra-navegacion-clase">
            <button type="button" className="boton" onClick={volverAClases}>
              <ArrowLeft size={16} />
              Volver a las clases
            </button>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() =>
                iniciarEntrenamientoClase(claseActual.resumen.numeroClase - 1)
              }
            >
              <Play size={16} />
              Practicar {claseActual.resumen.tituloCorto} ({claseActual.clase.movimientos.length})
            </button>
          </div>

          <section className="resumen-clase-hero">
            <div className="resumen-clase-etiquetas">
              <span className="numero-clase">{claseActual.resumen.tituloCorto}</span>
              <span className="subtitulo-clase">{claseActual.resumen.subtituloTecnico}</span>
              <span className="metrica-hero">
                <Layers size={14} /> {claseActual.clase.movimientos.length} movimientos
              </span>
              <span className="metrica-hero">
                <Clock size={14} /> ~{claseActual.resumen.minutosEstimados} min
              </span>
            </div>
            <h2>{claseActual.resumen.enfoquePrincipal}</h2>
            <p>{claseActual.resumen.descripcion}</p>
            <div className="guia-pasos-clase">
              <span>1. Revisa el orden de los movimientos con sus avatares y claves técnicas.</span>
              <span>2. Pulsa "Ver video" en cualquier ejercicio si quieres cargar el clip MP4.</span>
              <span>3. Usa "Practicar" para seguir el temporizador guiado de toda la clase.</span>
            </div>
          </section>

          <section className="panel-controles">
            <div className="buscador-wrap">
              <Search size={16} className="buscador-icono" />
              <input
                type="search"
                className="buscador"
                placeholder={`Buscar ejercicio en ${claseActual.resumen.tituloCorto}...`}
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
              />
            </div>

            <div className="grupo-filtros">
              {soportaVoz() && (
                <button
                  type="button"
                  className={`boton${vozActiva ? " activo-rutina" : ""}`}
                  onClick={alternarVozGlobal}
                >
                  {vozActiva ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  {vozActiva ? "Voz RU activa" : "Voz RU apagada"}
                </button>
              )}
              <button
                type="button"
                className={`boton${soloFavoritos ? " activo-favorito" : ""}`}
                onClick={() => setSoloFavoritos((estado) => !estado)}
              >
                <Heart size={15} fill={soloFavoritos ? "currentColor" : "none"} />
                Solo favoritos
              </button>
            </div>
          </section>

          {movimientosClaseFiltrados.length === 0 ? (
            <div className="estado-vacio">
              No hay ejercicios que coincidan con el filtro en esta clase.
            </div>
          ) : (
            <section className="rejilla-movimientos">
              {movimientosClaseFiltrados.map((movimiento) => (
                <TarjetaMovimiento
                  key={movimiento.id}
                  movimiento={movimiento}
                  mostrarVideo={idVideoActivo === movimiento.id}
                  esFavorito={favoritos.includes(movimiento.id)}
                  estaEnRutina={idsRutina.includes(movimiento.id)}
                  alActivarVideo={activarVideoTarjeta}
                  alOcultarVideo={ocultarVideoTarjeta}
                  alAlternarFavorito={alternarFavorito}
                  alAlternarRutina={alternarEnRutina}
                  alAmpliarEjercicio={ampliarEjercicioDeClase}
                />
              ))}
            </section>
          )}
        </section>
      )}

      {movimientosRutina.length > 0 && (
        <aside className="barra-rutina-flotante">
          <div className="info-rutina">
            <strong>Rutina personalizada ({movimientosRutina.length} ejercicios)</strong>
            <span>{movimientosRutina.map((m) => m.nombre_movimiento).join(" · ")}</span>
          </div>
          <div className="acciones-tarjeta">
            <button
              type="button"
              className="boton"
              onClick={() => setIdsRutina([])}
              title="Vaciar rutina"
            >
              <Trash2 size={15} />
              Limpiar
            </button>
            <button
              type="button"
              className="boton boton-primario"
              onClick={iniciarEntrenamientoRutina}
            >
              <Play size={15} />
              Iniciar rutina
            </button>
          </div>
        </aside>
      )}

      {movimientoDetalle && (
        <ModalDetalle
          movimiento={movimientoDetalle}
          alCerrar={() => setMovimientoDetalle(null)}
        />
      )}

      {secuenciaEntrenamiento && secuenciaEntrenamiento.length > 0 && (
        <ModalEntrenamiento
          secuencia={secuenciaEntrenamiento}
          indiceInicial={indiceEntrenamientoInicial}
          iniciarEnPantallaCompleta={abrirEnPantallaCompleta}
          vozActiva={vozActiva}
          alCambiarVoz={setVozActiva}
          tituloClase={
            claseEntrenamientoIndice !== null
              ? resumenesClases[claseEntrenamientoIndice]?.resumen.tituloCorto
              : "Rutina personalizada"
          }
          tituloSiguienteClase={
            siguienteClaseIndice !== null
              ? resumenesClases[siguienteClaseIndice]?.resumen.tituloCorto
              : null
          }
          alSiguienteClase={
            siguienteClaseIndice !== null
              ? () => iniciarEntrenamientoClase(siguienteClaseIndice, 0, true)
              : undefined
          }
          alCerrar={() => {
            setSecuenciaEntrenamiento(null);
            setClaseEntrenamientoIndice(null);
            setAbrirEnPantallaCompleta(false);
          }}
        />
      )}
    </main>
  );
}
