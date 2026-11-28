import { CalendarDays, CheckCircle2, Clock } from "lucide-react";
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
}

export function PlanSemanal({ clases, progreso, alAbrirClase }: PropiedadesPlanSemanal) {
  const diasSemana = construirPlanSemanal(clases, progreso);

  const tituloPorId = new Map<string, string>();
  clases.forEach((clase, indice) => {
    tituloPorId.set(clase.id, `Clase ${indice + 1}`);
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
          Ritmo actual: {progreso.frecuenciaDias === 1 ? "todos los días" : "cada 2 días"}
        </span>
      </div>

      <div className="rejilla-semana">
        {diasSemana.map((dia) => {
          const tieneRealizadas = dia.clasesRealizadas.length > 0;
          const claseClickeable =
            dia.clasesRealizadas[0]?.claseId ?? dia.claseProgramada?.claseId ?? null;

          return (
            <button
              key={dia.fechaIso}
              type="button"
              className={`celda-dia${dia.esHoy ? " dia-hoy" : ""}${
                tieneRealizadas ? " dia-hecho" : ""
              }${dia.claseProgramada ? " dia-programado" : ""}`}
              onClick={() => {
                if (claseClickeable) {
                  alAbrirClase(claseClickeable);
                }
              }}
              disabled={!claseClickeable}
            >
              <div className="cabecera-dia">
                <span className="nombre-dia">{dia.nombreDiaCorto}</span>
                <span className="numero-dia">{dia.numeroDia}</span>
              </div>

              {tieneRealizadas ? (
                <div className="estado-dia estado-dia-hecho">
                  <CheckCircle2 size={14} />
                  <span>{dia.clasesRealizadas.map((c) => c.tituloCorto).join(", ")}</span>
                </div>
              ) : dia.claseProgramada ? (
                <div className="estado-dia estado-dia-programado">
                  <Clock size={13} />
                  <span>{dia.claseProgramada.tituloCorto}</span>
                </div>
              ) : (
                <span className="estado-dia-libre">
                  {dia.esPasado ? "—" : "Descanso"}
                </span>
              )}
            </button>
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
