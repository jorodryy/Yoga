import { useEffect, useMemo, useRef, useState } from "react";
import { FolderUp, Heart, Play, Search, Trash2 } from "lucide-react";
import type { CatalogoClases, ClaseYoga, FormatoVista, Movimiento } from "./tipos";
import { importarArchivosLocales } from "./utilidades/tiempo";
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
  const [esMuestra, setEsMuestra] = useState(true);
  const [claseActiva, setClaseActiva] = useState<string>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const [formatoVista, setFormatoVista] = useState<FormatoVista>("mp4");
  const [favoritos, setFavoritos] = useState<string[]>(cargarFavoritosGuardados);
  const [idsRutina, setIdsRutina] = useState<string[]>([]);
  const [movimientoDetalle, setMovimientoDetalle] = useState<Movimiento | null>(null);
  const [secuenciaEntrenamiento, setSecuenciaEntrenamiento] = useState<Movimiento[] | null>(null);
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
      setEsMuestra(Boolean(catalogo.es_muestra));
    }
    cargarCatalogoInicial();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(favoritos));
  }, [favoritos]);

  const todosLosMovimientos = useMemo(
    () => clases.flatMap((clase) => clase.movimientos),
    [clases]
  );

  const movimientosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return todosLosMovimientos.filter((movimiento) => {
      if (claseActiva !== "todas" && movimiento.clase_id !== claseActiva) {
        return false;
      }
      if (soloFavoritos && !favoritos.includes(movimiento.id)) {
        return false;
      }
      if (!termino) {
        return true;
      }
      return (
        movimiento.nombre_movimiento.toLowerCase().includes(termino) ||
        movimiento.instruccion_corta.toLowerCase().includes(termino) ||
        movimiento.clase_nombre.toLowerCase().includes(termino)
      );
    });
  }, [todosLosMovimientos, claseActiva, soloFavoritos, favoritos, busqueda]);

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
      setEsMuestra(false);
      setClaseActiva("todas");
      setIdsRutina([]);
      setMensajeEstado(
        `Cargadas ${clasesImportadas.length} clase(s) locales desde tu equipo.`
      );
    } catch {
      setMensajeEstado("No se pudieron leer los archivos JSON seleccionados.");
    } finally {
      evento.target.value = "";
    }
  }

  function iniciarEntrenamientoVista(): void {
    if (movimientosFiltrados.length === 0) {
      return;
    }
    setSecuenciaEntrenamiento(movimientosFiltrados);
  }

  return (
    <main className="contenedor">
      <header className="encabezado">
        <div className="marca">
          <span className="insignia-marca">Animal Flow · Yoga</span>
          <h1>AnimalYoga</h1>
          <p>
            Biblioteca interactiva de movimientos recortados desde tus clases con bucles MP4/GIF,
            claves técnicas y temporizador guiado.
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
            Cargar cortes.json y clips
          </button>
          <button
            type="button"
            className="boton boton-primario"
            onClick={iniciarEntrenamientoVista}
            disabled={movimientosFiltrados.length === 0}
          >
            <Play size={16} />
            Practicar vista ({movimientosFiltrados.length})
          </button>
        </div>
      </header>

      {(esMuestra || mensajeEstado) && (
        <section className="aviso-muestra">
          <div>
            {mensajeEstado ? (
              <strong>{mensajeEstado}</strong>
            ) : (
              <>
                <strong>Catálogo de muestra activo.</strong> Genera tus cortes con{" "}
                <code>procesar_videos.py</code>, recorta los clips con{" "}
                <code>cortar_clips.py</code> y sincroniza con <code>publicar_catalogo.py</code>, o
                cárgalos directamente desde tu equipo con el botón superior.
              </>
            )}
          </div>
        </section>
      )}

      <section className="panel-controles">
        <div className="buscador-wrap">
          <Search size={16} className="buscador-icono" />
          <input
            type="search"
            className="buscador"
            placeholder="Buscar movimiento, técnica o clase..."
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
          />
        </div>

        <div className="grupo-filtros">
          <button
            type="button"
            className={`boton${soloFavoritos ? " activo-favorito" : ""}`}
            onClick={() => setSoloFavoritos((estado) => !estado)}
          >
            <Heart size={15} fill={soloFavoritos ? "currentColor" : "none"} />
            Favoritos ({favoritos.length})
          </button>

          <div className="selector-formato">
            <button
              type="button"
              className={formatoVista === "mp4" ? "activo" : ""}
              onClick={() => setFormatoVista("mp4")}
            >
              MP4
            </button>
            <button
              type="button"
              className={formatoVista === "gif" ? "activo" : ""}
              onClick={() => setFormatoVista("gif")}
            >
              GIF
            </button>
          </div>
        </div>
      </section>

      <nav className="chips-clases" aria-label="Filtro por clase">
        <button
          type="button"
          className={`chip${claseActiva === "todas" ? " activo" : ""}`}
          onClick={() => setClaseActiva("todas")}
        >
          Todas las clases ({todosLosMovimientos.length})
        </button>
        {clases.map((clase) => (
          <button
            key={clase.id}
            type="button"
            className={`chip${claseActiva === clase.id ? " activo" : ""}`}
            onClick={() => setClaseActiva(clase.id)}
          >
            {clase.nombre} ({clase.movimientos.length})
          </button>
        ))}
      </nav>

      {movimientosFiltrados.length === 0 ? (
        <div className="estado-vacio">
          No hay movimientos que coincidan con el filtro actual.
        </div>
      ) : (
        <section className="rejilla-movimientos">
          {movimientosFiltrados.map((movimiento) => (
            <TarjetaMovimiento
              key={movimiento.id}
              movimiento={movimiento}
              formato={formatoVista}
              esFavorito={favoritos.includes(movimiento.id)}
              estaEnRutina={idsRutina.includes(movimiento.id)}
              alAlternarFavorito={alternarFavorito}
              alAlternarRutina={alternarEnRutina}
              alInspeccionar={setMovimientoDetalle}
            />
          ))}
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
              onClick={() => setSecuenciaEntrenamiento(movimientosRutina)}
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
          alCerrar={() => setSecuenciaEntrenamiento(null)}
        />
      )}
    </main>
  );
}
