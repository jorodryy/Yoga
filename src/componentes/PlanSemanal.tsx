import { CalendarDays, CheckCircle2, Clock, Play } from "lucide-react";
import type { ClaseYoga } from "../tipos";
import {
  construirPlanSemanal,
  formatearFechaCorta,
  type ProgresoUsuario,
} from "../utilidades/progreso";

interface PropiedadesPlanSemanal {
  clases: ClaseYoga[];
  progreso: ProgresoUsuario;
  alAbrirClase: (idClase: string) => void;
  alIniciarClase: (indiceClase: number) => void;
  alAsignarClaseDia: (fechaIso: string, idClase: string | null) => void;
}

export function PlanSemanal({
  clases,
  progreso,
  alAbrirClase,
  alIniciarClase,
  alAsignarClaseDia,
}: PropiedadesPlanSemanal) {
  const diasSemana = construirPlanSemanal(clases, progreso);

  const tituloPorId = new Map<string, string>();
  const indicePorId = new Map<string, number>();
  clases.forEach((clase, indice) => {
    tituloPorId.set(clase.id, `Clase ${indice + 1}`);
    indicePorId.set(clase.id, indice);
  });

  const historialReciente = [...progreso.historialSesiones]
    .filter((registro) => tituloPorId.has(registro.claseId))
    .sort((a, b) => b.fechaIso.localeCompare(a.fechaIso))
    .slice(0, 8);

  return (
    <section className="panel-semanal">
      <div className="cabecera-semanal">
        <div className="titulo-semanal">
          <CalendarDays size={18} />
          <h3>Plan semanal</h3>
        </div>
        <span>
          Elige cualquier clase para empezar en cada día · Ritmo:{" "}
          {progreso.frecuenciaDias === 1 ? "todos los días" : "cada 2 días"}
        </span>
      </div>

      <div className="rejilla-semana">
        {diasSemana.map((dia) => {
          const tieneRealizadas = dia.clasesRealizadas.length > 0;
          const idManual = progreso.clasesAsignadasPorDia[dia.fechaIso];
          const valorSelector = idManual ?? dia.claseProgramada?.claseId ?? "";
          const idParaIniciar =
            dia.claseProgramada?.claseId ?? dia.clasesRealizadas[0]?.claseId ?? null;
          const indiceIniciar =
            idParaIniciar !== null ? (indicePorId.get(idParaIniciar) ?? -1) : -1;

          return (
            <div
              key={dia.fechaIso}
              className={`celda-dia${dia.esHoy ? " dia-hoy" : ""}${
                tieneRealizadas ? " dia-hecho" : ""
              }${dia.claseProgramada ? " dia-programado" : ""}`}
            >
              <div className="cabecera-dia">
                <span className="nombre-dia">{dia.nombreDiaCorto}</span>
                <span className="numero-dia">{dia.numeroDia}</span>
              </div>

              {tieneRealizadas ? (
                <button
                  type="button"
                  className="boton-estado-dia estado-dia-hecho"
                  onClick={() => alAbrirClase(dia.clasesRealizadas[0].claseId)}
                  title="Ver clase realizada"
                >
                  <CheckCircle2 size={14} />
                  <span>{dia.clasesRealizadas.map((c) => c.tituloCorto).join(", ")}</span>
                </button>
              ) : dia.claseProgramada ? (
                <button
                  type="button"
                  className="boton-estado-dia estado-dia-programado"
                  onClick={() => alAbrirClase(dia.claseProgramada!.claseId)}
                  title="Ver detalle de la clase"
                >
                  <Clock size={13} />
                  <span>{dia.claseProgramada.tituloCorto}</span>
                </button>
              ) : (
                <span className="estado-dia-libre">{dia.esPasado ? "Libre" : "Descanso"}</span>
              )}

              <div className="controles-dia">
                <select
                  className="selector-clase-dia"
                  aria-label={`Clase para ${dia.nombreDiaCorto} ${dia.numeroDia}`}
                  value={valorSelector}
                  onChange={(evento) =>
                    alAsignarClaseDia(dia.fechaIso, evento.target.value || null)
                  }
                >
                  <option value="">
                    {idManual ? "Automático" : "Elegir clase..."}
                  </option>
                  {clases.map((clase, indice) => (
                    <option key={clase.id} value={clase.id}>
                      Clase {indice + 1}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="boton-empezar-dia"
                  disabled={indiceIniciar < 0}
                  onClick={() => {
                    if (indiceIniciar >= 0) {
                      alIniciarClase(indiceIniciar);
                    }
                  }}
                >
                  <Play size={12} />
                  Empezar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {historialReciente.length > 0 && (
        <div className="historial-sesiones">
          <span className="historial-titulo">Clases realizadas:</span>
          <div className="historial-lista">
            {historialReciente.map((registro) => (
              <button
                key={`${registro.claseId}-${registro.fechaIso}`}
                type="button"
                className="chip-historial"
                onClick={() => alAbrirClase(registro.claseId)}
              >
                <CheckCircle2 size={13} />
                <strong>{tituloPorId.get(registro.claseId)}</strong>
                <span>· {formatearFechaCorta(registro.fechaIso)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
