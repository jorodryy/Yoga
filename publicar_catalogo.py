import argparse
import json
import re
import shutil
import unicodedata
from pathlib import Path

CARPETA_CORTES_DEFECTO = Path("/Volumes/Mi T5/YogaJR/salida")
CARPETA_CLIPS_DEFECTO = Path("/Volumes/Mi T5/YogaJR/clips")
CARPETA_PUBLIC_DATOS_DEFECTO = Path("/Volumes/Mi T5/YogaJR/public/datos")


def generar_slug(texto: str, largo_max: int = 40) -> str:
    normalizado = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    limpio = re.sub(r"[^a-zA-Z0-9]+", "_", normalizado).strip("_").lower()
    return (limpio or "movimiento")[:largo_max]


def formatear_titulo_clase(identificador: str) -> str:
    return identificador.replace("_", " ").strip()


def copiar_si_existe(origen: Path, destino: Path) -> str | None:
    if not origen.is_file():
        return None
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(origen, destino)
    return f"/datos/clips/{destino.parent.name}/{destino.name}"


def buscar_clip_por_indice(carpeta_clase: Path, indice: int, extension: str) -> Path | None:
    if not carpeta_clase.is_dir():
        return None
    coincidencias = sorted(carpeta_clase.glob(f"{indice:02d}_*.{extension}"))
    return coincidencias[0] if coincidencias else None


def extraer_instruccion_ruso(
    segmentos_transcripcion: list[dict],
    inicio_seg: int,
    fin_seg: int,
    largo_max: int = 240,
) -> str | None:
    if not segmentos_transcripcion:
        return None

    ventana_inicio = max(0, inicio_seg - 8)
    ventana_fin = fin_seg + 2
    frases = [
        str(segmento.get("texto", "")).strip()
        for segmento in segmentos_transcripcion
        if float(segmento.get("fin", 0)) >= ventana_inicio
        and float(segmento.get("inicio", 0)) <= ventana_fin
        and str(segmento.get("texto", "")).strip()
    ]
    if not frases:
        return None

    texto_completo = " ".join(frases)
    if len(texto_completo) <= largo_max:
        return texto_completo

    recortado = texto_completo[:largo_max].rsplit(" ", 1)[0].rstrip(",;:")
    return f"{recortado}."


def construir_catalogo(
    carpeta_cortes: Path,
    carpeta_clips: Path,
    carpeta_public_datos: Path,
    incluir_gif: bool,
) -> dict:
    carpeta_clips_destino = carpeta_public_datos / "clips"
    if carpeta_clips_destino.exists():
        shutil.rmtree(carpeta_clips_destino)

    archivos_cortes = sorted(carpeta_cortes.glob("*/cortes.json"))
    clases: list[dict] = []

    for ruta_cortes in archivos_cortes:
        id_clase = ruta_cortes.parent.name
        ejercicios = json.loads(ruta_cortes.read_text(encoding="utf-8"))
        if not isinstance(ejercicios, list):
            continue

        ruta_transcripcion = ruta_cortes.parent / "transcripcion.json"
        segmentos_transcripcion = (
            json.loads(ruta_transcripcion.read_text(encoding="utf-8"))
            if ruta_transcripcion.is_file()
            else []
        )

        carpeta_clips_clase = carpeta_clips / id_clase
        movimientos: list[dict] = []
        for indice, corte in enumerate(ejercicios, start=1):
            nombre = str(corte.get("nombre_movimiento", "Movimiento")).strip()
            inicio_seg = int(corte.get("inicio_seg", 0))
            fin_seg = int(corte.get("fin_seg", 0))
            ruta_mp4_origen = buscar_clip_por_indice(carpeta_clips_clase, indice, "mp4")
            ruta_gif_origen = (
                buscar_clip_por_indice(carpeta_clips_clase, indice, "gif")
                if incluir_gif
                else None
            )

            url_mp4 = (
                copiar_si_existe(
                    ruta_mp4_origen,
                    carpeta_clips_destino / id_clase / ruta_mp4_origen.name,
                )
                if ruta_mp4_origen
                else None
            )
            url_gif = (
                copiar_si_existe(
                    ruta_gif_origen,
                    carpeta_clips_destino / id_clase / ruta_gif_origen.name,
                )
                if ruta_gif_origen
                else None
            )

            movimientos.append(
                {
                    "id": f"{id_clase}-{indice:02d}",
                    "clase_id": id_clase,
                    "clase_nombre": formatear_titulo_clase(id_clase),
                    "indice": indice,
                    "inicio_seg": inicio_seg,
                    "fin_seg": fin_seg,
                    "nombre_movimiento": nombre,
                    "instruccion_corta": str(corte.get("instruccion_corta", "")).strip(),
                    "instruccion_ruso": extraer_instruccion_ruso(
                        segmentos_transcripcion,
                        inicio_seg,
                        fin_seg,
                    ),
                    "duracion_sugerida": str(corte.get("duracion_sugerida", "30 seg")).strip(),
                    "url_mp4": url_mp4,
                    "url_gif": url_gif,
                }
            )

        clases.append(
            {
                "id": id_clase,
                "nombre": formatear_titulo_clase(id_clase),
                "movimientos": movimientos,
            }
        )

    return {
        "es_muestra": False,
        "clases": clases,
    }


def main() -> int:
    analizador = argparse.ArgumentParser(
        description="Sincroniza cortes.json y clips generados hacia public/datos para la app web."
    )
    analizador.add_argument("--cortes", type=Path, default=CARPETA_CORTES_DEFECTO)
    analizador.add_argument("--clips", type=Path, default=CARPETA_CLIPS_DEFECTO)
    analizador.add_argument("--destino", type=Path, default=CARPETA_PUBLIC_DATOS_DEFECTO)
    analizador.add_argument(
        "--con-gif",
        action="store_true",
        help="Incluye también los archivos .gif en public/datos/clips.",
    )
    argumentos = analizador.parse_args()

    catalogo = construir_catalogo(
        argumentos.cortes,
        argumentos.clips,
        argumentos.destino,
        incluir_gif=argumentos.con_gif,
    )
    argumentos.destino.mkdir(parents=True, exist_ok=True)
    ruta_catalogo = argumentos.destino / "catalogo.json"
    ruta_catalogo.write_text(
        json.dumps(catalogo, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Catálogo actualizado en {ruta_catalogo} ({len(catalogo['clases'])} clases).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
