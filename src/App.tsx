import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Heart,
  Layers,
  Play,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CatalogoClases, ClaseYoga, Movimiento } from "./tipos";
import { construirResumenClase } from "./utilidades/resumenClase";
import {
  asignarClaseADia,
  calcularPlanSiguienteClase,
  cargarProgreso,
  formatearFechaCorta,
  guardarProgreso,
  registrarCambioClaseCompletada,
  type FrecuenciaDias,
  type ProgresoUsuario,
} from "./utilidades/progreso";
import { PlanSemanal } from "./componentes/PlanSemanal";
import { TarjetaMovimiento } from "./componentes/TarjetaMovimiento";
import { ModalEntrenamiento } from "./componentes/ModalEntrenamiento";

const CLAVE_FAVORITOS = "animalyoga_favoritos_v1";
const MAX_FAVORITOS = 500;

function cargarFavoritosGuardados(): string[] {
  try {
    const guardado = window.localStorage.getItem(CLAVE_FAVORITOS);
    if (!guardado) {
      return [];
    }
    const lista = JSON.parse(guardado);
    if (!Array.isArray(lista)) {
      return [];
    }
    return lista
      .filter((id): id is string => typeof id === "string" && id.trim().length > 0 && id.length <= 120)
      .slice(0, MAX_FAVORITOS);
  } catch {
    return [];
  }
}

function resolverRutaAsset(ruta: string | null): string | null {
  if (!ruta) {
    return null;
  }
  const limpia = ruta.trim();
  if (!limpia || limpia.includes("..") || limpia.includes("\\")) {
    return null;
  }
  const sinSlashInicial = limpia.replace(/^\/+/, "");
  if (!sinSlashInicial.startsWith("datos/")) {
    return null;
  }
  return `${import.meta.env.BASE_URL}${sinSlashInicial}`;
}

function esCatalogoValido(crudo: unknown): crudo is CatalogoClases {
  if (!crudo || typeof crudo !== "object") {
    return false;
  }
  const candidato = crudo as Partial<CatalogoClases>;
  if (!Array.isArray(candidato.clases)) {
    return false;
  }
  return candidato.clases.every(
    (clase) =>
      Boolean(clase) &&
      typeof clase.id === "string" &&
      typeof clase.nombre === "string" &&
      Array.isArray(clase.movimientos)
  );
}

export function App() {
  const [clases, setClases] = useState<ClaseYoga[]>([]);
  const [errorCarga, setErrorCarga] = useState("");
  const [claseSeleccionadaId, setClaseSeleccionadaId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [favoritos, setFavoritos] = useState<string[]>(cargarFavoritosGuardados);
  const [progreso, setProgreso] = useState<ProgresoUsuario>(cargarProgreso);
  const [idsRutina, setIdsRutina] = useState<string[]>([]);
  const [idVideoActivo, setIdVideoActivo] = useState<string | null>(null);
  const [secuenciaEntrenamiento, setSecuenciaEntrenamiento] = useState<Movimiento[] | null>(null);
  const [indiceEntrenamientoInicial, setIndiceEntrenamientoInicial] = useState(0);
  const [abrirEnPantallaCompleta, setAbrirEnPantallaCompleta] = useState(false);
  const [claseEntrenamientoIndice, setClaseEntrenamientoIndice] = useState<number | null>(null);
  const [audioActivo, setAudioActivo] = useState(true);

  useEffect(() => {
    async function cargarCatalogoInicial(): Promise<void> {
      try {
        const respuesta = await fetch(`${import.meta.env.BASE_URL}datos/catalogo.json`);
        if (!respuesta.ok) {
          setErrorCarga(
            "No pudimos cargar las clases en este momento. Recarga la página para intentarlo de nuevo."
          );
          return;
        }
        const catalogoCrudo: unknown = await respuesta.json();
        if (!esCatalogoValido(catalogoCrudo)) {
          setErrorCarga(
            "No pudimos cargar las clases en este momento. Recarga la página para intentarlo de nuevo."
          );
          return;
        }
        const clasesResueltas = catalogoCrudo.clases.map((clase) => ({
          ...clase,
          movimientos: clase.movimientos.map((movimiento) => ({
            ...movimiento,
            url_mp4: resolverRutaAsset(movimiento.url_mp4),
            url_gif: resolverRutaAsset(movimiento.url_gif),
          })),
        }));
        setErrorCarga("");
        setClases(clasesResueltas);
      } catch {
        setErrorCarga(
          "No pudimos cargar las clases en este momento. Recarga la página para intentarlo de nuevo."
        );
      }
    }
    cargarCatalogoInicial();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
  }, [favoritos]);

  useEffect(() => {
    guardarProgreso(progreso);
  }, [progreso]);

  const resumenesClases = useMemo(
    () => clases.map((clase, indice) => ({ clase, resumen: construirResumenClase(clase, indice) })),
    [clases]
  );

  const planSiguiente = useMemo(
    () => calcularPlanSiguienteClase(clases, progreso),
    [clases, progreso]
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

  function alternarClaseCompletada(idClase: string): void {
    setProgreso((actual) => registrarCambioClaseCompletada(actual, idClase));
  }

  function marcarClaseCompletada(idClase: string): void {
    setProgreso((actual) => registrarCambioClaseCompletada(actual, idClase, true));
  }

  function alternarEjercicioHecho(idMovimiento: string): void {
    setProgreso((actual) => {
      const ejerciciosActualizados = { ...actual.ejerciciosCompletados };
      if (ejerciciosActualizados[idMovimiento]) {
        delete ejerciciosActualizados[idMovimiento];
      } else {
        ejerciciosActualizados[idMovimiento] = true;
      }
      return { ...actual, ejerciciosCompletados: ejerciciosActualizados };
    });
  }

  function limpiarEjerciciosDeClase(clase: ClaseYoga): void {
    setProgreso((actual) => {
      const ejerciciosActualizados = { ...actual.ejerciciosCompletados };
      for (const movimiento of clase.movimientos) {
        delete ejerciciosActualizados[movimiento.id];
      }
      return { ...actual, ejerciciosCompletados: ejerciciosActualizados };
    });
  }

  function cambiarFrecuencia(frecuenciaDias: FrecuenciaDias): void {
    setProgreso((actual) => ({ ...actual, frecuenciaDias }));
  }

  function asignarClaseDia(fechaIso: string, idClase: string | null): void {
    setProgreso((actual) => asignarClaseADia(actual, fechaIso, idClase));
  }

  function abrirClase(idClase: string): void {
    setClaseSeleccionadaId(idClase);
    setIdVideoActivo(null);
    setBusqueda("");
    setSoloFavoritos(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function volverAClases(): void {
    setClaseSeleccionadaId(null);
    setIdVideoActivo(null);
    setBusqueda("");
    setSoloFavoritos(false);
  }

  function activarVideoTarjeta(movimiento: Movimiento): void {
    setIdVideoActivo(movimiento.id);
  }

  function ocultarVideoTarjeta(): void {
    setIdVideoActivo(null);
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
  }

  const porcentajeCurso =
    planSiguiente.totalClases > 0
      ? Math.round((planSiguiente.completadas / planSiguiente.totalClases) * 100)
      : 0;

  const entradaSiguiente =
    planSiguiente.claseIndice !== null ? resumenesClases[planSiguiente.claseIndice] : null;

  const hechosEnClaseActual = claseActual
    ? claseActual.clase.movimientos.filter((m) => Boolean(progreso.ejerciciosCompletados[m.id])).length
    : 0;

  const claseActualCompletada = claseActual
    ? Boolean(progreso.clasesCompletadas[claseActual.clase.id])
    : false;

  return (
    <main className="contenedor">
      <header className="encabezado">
        <div className="marca">
          <span className="insignia-marca">Animal Flow · Yoga</span>
          <h1>AnimalYoga</h1>
          <p>
            Lleva tu práctica a tu ritmo, guarda las clases que ya hiciste y retoma siempre donde
            quedaste.
          </p>
        </div>
      </header>

      {errorCarga && <div className="estado-vacio">{errorCarga}</div>}

      {!claseActual ? (
        <section>
          <section className="panel-planificador">
            <div className="planificador-izquierda">
              <div className="planificador-etiquetas">
                <span className="badge-calendario">
                  <Calendar size={13} />
                  {planSiguiente.etiquetaFecha}
                </span>
                <span className="texto-suave-sm">{planSiguiente.detalleUltimaSesion}</span>
              </div>

              {entradaSiguiente ? (
                <>
                  <h2>
                    Sigue con {entradaSiguiente.resumen.tituloCorto} ·{" "}
                    <span>{entradaSiguiente.resumen.enfoquePrincipal}</span>
                  </h2>
                  <p className="planificador-meta">
                    {entradaSiguiente.clase.movimientos.length} ejercicios · ~
                    {entradaSiguiente.resumen.minutosEstimados} min
                  </p>
                </>
              ) : (
                <h2>
                  Terminaste las {planSiguiente.totalClases} clases del programa. Puedes repetir
                  cualquiera cuando quieras.
                </h2>
              )}

              <div className="progreso-curso-wrap">
                <div className="progreso-curso-texto">
                  <strong>
                    Progreso: {planSiguiente.completadas} de {planSiguiente.totalClases} clases
                  </strong>
                  <span>{porcentajeCurso}%</span>
                </div>
                <div className="barra-progreso-curso">
                  <div
                    className="barra-progreso-curso-relleno"
                    style={{ width: `${porcentajeCurso}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="planificador-derecha">
              <div className="selector-ritmo">
                <span>Frecuencia:</span>
                <div className="selector-formato">
                  <button
                    type="button"
                    className={progreso.frecuenciaDias === 1 ? "activo" : ""}
                    onClick={() => cambiarFrecuencia(1)}
                  >
                    Todos los días
                  </button>
                  <button
                    type="button"
                    className={progreso.frecuenciaDias === 2 ? "activo" : ""}
                    onClick={() => cambiarFrecuencia(2)}
                  >
                    Cada 2 días
                  </button>
                </div>
              </div>

              {entradaSiguiente && (
                <div className="acciones-planificador">
                  <button
                    type="button"
                    className="boton"
                    onClick={() => abrirClase(entradaSiguiente.clase.id)}
                  >
                    Ver ejercicios
                    <ArrowRight size={15} />
                  </button>
                  <button
                    type="button"
                    className="boton boton-primario"
                    onClick={() => iniciarEntrenamientoClase(planSiguiente.claseIndice!)}
                  >
                    <Play size={15} />
                    Empezar clase
                  </button>
                </div>
              )}
            </div>
          </section>

          <PlanSemanal
            clases={clases}
            progreso={progreso}
            alAbrirClase={abrirClase}
            alIniciarClase={(indiceClase) => iniciarEntrenamientoClase(indiceClase)}
            alAsignarClaseDia={asignarClaseDia}
          />

          <div className="cabecera-seccion">
            <h2>Las {resumenesClases.length} clases</h2>
            <span>Marca cada clase al terminarla para actualizar tu semana</span>
          </div>

          <div className="rejilla-clases">
            {resumenesClases.map(({ clase, resumen }, indice) => {
              const fechaHecha = progreso.clasesCompletadas[clase.id];
              const esSiguiente = planSiguiente.claseIndice === indice;
              const ejerciciosHechos = clase.movimientos.filter((m) =>
                Boolean(progreso.ejerciciosCompletados[m.id])
              ).length;

              return (
                <article
                  key={clase.id}
                  className={`tarjeta-clase${fechaHecha ? " tarjeta-clase-hecha" : ""}${
                    esSiguiente ? " tarjeta-clase-siguiente" : ""
                  }`}
                  onClick={() => abrirClase(clase.id)}
                >
                  <div className="cabecera-tarjeta-clase">
                    <div className="grupo-badges-clase">
                      <span className="numero-clase">{resumen.tituloCorto}</span>
                      {esSiguiente && <span className="badge-siguiente">Siguiente</span>}
                    </div>
                    <button
                      type="button"
                      className={`boton-chulear${fechaHecha ? " chuleado" : ""}`}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        alternarClaseCompletada(clase.id);
                      }}
                    >
                      {fechaHecha ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                      {fechaHecha ? `Hecha · ${formatearFechaCorta(fechaHecha)}` : "Marcar hecha"}
                    </button>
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
                        <Layers size={14} /> {ejerciciosHechos}/{clase.movimientos.length}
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
              );
            })}
          </div>
        </section>
      ) : (
        <section>
          <div className="barra-navegacion-clase">
            <button type="button" className="boton" onClick={volverAClases}>
              <ArrowLeft size={16} />
              Todas las clases
            </button>

            <div className="acciones-encabezado">
              <button
                type="button"
                className={`boton${claseActualCompletada ? " boton-secundario" : ""}`}
                onClick={() => alternarClaseCompletada(claseActual.clase.id)}
              >
                {claseActualCompletada ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                {claseActualCompletada ? "Hecha" : "Marcar como hecha"}
              </button>
              <button
                type="button"
                className="boton boton-primario"
                onClick={() =>
                  iniciarEntrenamientoClase(claseActual.resumen.numeroClase - 1)
                }
              >
                <Play size={16} />
                Empezar {claseActual.resumen.tituloCorto}
              </button>
            </div>
          </div>

          <section className="resumen-clase-hero">
            <div className="resumen-clase-etiquetas">
              <span className="numero-clase">{claseActual.resumen.tituloCorto}</span>
              <span className="metrica-hero">
                <Layers size={14} /> {hechosEnClaseActual} de {claseActual.clase.movimientos.length}{" "}
                hechos
              </span>
              <span className="metrica-hero">
                <Clock size={14} /> ~{claseActual.resumen.minutosEstimados} min
              </span>
              {hechosEnClaseActual > 0 && (
                <button
                  type="button"
                  className="boton-texto-suave"
                  onClick={() => limpiarEjerciciosDeClase(claseActual.clase)}
                >
                  <RotateCcw size={13} />
                  Desmarcar ejercicios
                </button>
              )}
            </div>
            <h2>{claseActual.resumen.enfoquePrincipal}</h2>
            <p>{claseActual.resumen.descripcion}</p>

            <div className="barra-progreso-curso">
              <div
                className="barra-progreso-curso-relleno"
                style={{
                  width: `${
                    claseActual.clase.movimientos.length > 0
                      ? Math.round(
                          (hechosEnClaseActual / claseActual.clase.movimientos.length) * 100
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
          </section>

          <section className="panel-controles">
            <div className="buscador-wrap">
              <Search size={16} className="buscador-icono" />
              <input
                type="search"
                className="buscador"
                maxLength={80}
                placeholder={`Buscar ejercicio en ${claseActual.resumen.tituloCorto}...`}
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
              />
            </div>

            <div className="grupo-filtros">
              <button
                type="button"
                className={`boton${audioActivo ? " activo-rutina" : ""}`}
                onClick={() => setAudioActivo((actual) => !actual)}
              >
                {audioActivo ? <Volume2 size={15} /> : <VolumeX size={15} />}
                {audioActivo ? "Audio encendido" : "Audio en silencio"}
              </button>
              <button
                type="button"
                className={`boton${soloFavoritos ? " activo-favorito" : ""}`}
                onClick={() => setSoloFavoritos((estado) => !estado)}
              >
                <Heart size={15} fill={soloFavoritos ? "currentColor" : "none"} />
                Favoritos
              </button>
            </div>
          </section>

          {movimientosClaseFiltrados.length === 0 ? (
            <div className="estado-vacio">
              No encontramos ejercicios con esa búsqueda. Prueba con otra palabra o quita el filtro de
              favoritos.
            </div>
          ) : (
            <section className="rejilla-movimientos">
              {movimientosClaseFiltrados.map((movimiento) => (
                <TarjetaMovimiento
                  key={movimiento.id}
                  movimiento={movimiento}
                  mostrarVideo={idVideoActivo === movimiento.id}
                  audioActivo={audioActivo}
                  estaHecho={Boolean(progreso.ejerciciosCompletados[movimiento.id])}
                  esFavorito={favoritos.includes(movimiento.id)}
                  estaEnRutina={idsRutina.includes(movimiento.id)}
                  alActivarVideo={activarVideoTarjeta}
                  alOcultarVideo={ocultarVideoTarjeta}
                  alAlternarAudio={() => setAudioActivo((actual) => !actual)}
                  alAlternarHecho={alternarEjercicioHecho}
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
            <strong>Tu rutina ({movimientosRutina.length} ejercicios)</strong>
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
              Quitar
            </button>
            <button
              type="button"
              className="boton boton-primario"
              onClick={iniciarEntrenamientoRutina}
            >
              <Play size={15} />
              Empezar rutina
            </button>
          </div>
        </aside>
      )}

      {secuenciaEntrenamiento && secuenciaEntrenamiento.length > 0 && (
        <ModalEntrenamiento
          secuencia={secuenciaEntrenamiento}
          indiceInicial={indiceEntrenamientoInicial}
          iniciarEnPantallaCompleta={abrirEnPantallaCompleta}
          audioActivo={audioActivo}
          alCambiarAudio={setAudioActivo}
          tituloClase={
            claseEntrenamientoIndice !== null
              ? resumenesClases[claseEntrenamientoIndice]?.resumen.tituloCorto
              : "Rutina personalizada"
          }
          alCompletarClase={
            claseEntrenamientoIndice !== null
              ? () => {
                  const actual = resumenesClases[claseEntrenamientoIndice];
                  if (actual) {
                    marcarClaseCompletada(actual.clase.id);
                  }
                }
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
