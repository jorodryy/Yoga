import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
from dataclasses import dataclass
from pathlib import Path

CARPETA_VIDEOS_DEFECTO = Path("/Volumes/Mi T5/AnimalYoga")
CARPETA_CORTES_DEFECTO = Path("/Volumes/Mi T5/YogaJR/salida")
CARPETA_CLIPS_DEFECTO = Path("/Volumes/Mi T5/YogaJR/clips")
EXTENSIONES_VIDEO = {".mp4", ".m4v", ".mov", ".mkv", ".avi", ".webm"}

ANCHO_CLIP_PX = 480
FPS_CLIP = 15
DURACION_MIN_OBJETIVO_SEG = 8.0
DURACION_MAX_OBJETIVO_SEG = 12.0
DURACION_DEFECTO_SEG = 10.0
ALTO_BARRA_EXTERNA_PX = 48
ALTO_BARRA_SUPERPUESTA_PX = 44

FUENTES_REGULAR_CANDIDATAS = (
    Path("/System/Library/Fonts/Supplemental/Arial.ttf"),
    Path("/System/Library/Fonts/SFNS.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
)
FUENTES_NEGRITA_CANDIDATAS = (
    Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf"),
    Path("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
)
FUENTES_MONO_CANDIDATAS = (
    Path("/System/Library/Fonts/SFNSMono.ttf"),
    Path("/System/Library/Fonts/Supplemental/Courier New Bold.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"),
)


@dataclass(frozen=True)
class FuentesOverlay:
    regular: Path
    negrita: Path
    monoespaciada: Path


def verificar_ffmpeg() -> None:
    if shutil.which("ffmpeg") is not None:
        return
    raise RuntimeError("Falta ffmpeg en el sistema. Instálalo con: brew install ffmpeg")


def buscar_primera_fuente(candidatas: tuple[Path, ...], nombre_rol: str) -> Path:
    for ruta in candidatas:
        if ruta.is_file():
            return ruta
    raise FileNotFoundError(f"No se encontró una fuente válida para {nombre_rol}.")


def resolver_fuentes(
    fuente_regular: Path | None,
    fuente_negrita: Path | None,
    fuente_mono: Path | None,
) -> FuentesOverlay:
    regular = fuente_regular or buscar_primera_fuente(FUENTES_REGULAR_CANDIDATAS, "texto regular")
    negrita = fuente_negrita or buscar_primera_fuente(FUENTES_NEGRITA_CANDIDATAS, "texto en negrita")
    monoespaciada = fuente_mono or buscar_primera_fuente(FUENTES_MONO_CANDIDATAS, "contador")

    for ruta in (regular, negrita, monoespaciada):
        if not ruta.is_file():
            raise FileNotFoundError(f"Archivo de fuente inexistente: {ruta}")

    return FuentesOverlay(regular=regular, negrita=negrita, monoespaciada=monoespaciada)


def escapar_ruta_filtro(ruta: Path) -> str:
    texto = str(ruta).replace("\\", "\\\\")
    texto = texto.replace(":", "\\:")
    texto = texto.replace("'", "\\'")
    return texto


def generar_slug(texto: str, largo_max: int = 40) -> str:
    normalizado = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    limpio = re.sub(r"[^a-zA-Z0-9]+", "_", normalizado).strip("_").lower()
    return (limpio or "movimiento")[:largo_max]


def acortar_texto(texto: str, largo_max: int) -> str:
    limpio = " ".join(texto.split())
    if len(limpio) <= largo_max:
        return limpio
    return f"{limpio[: largo_max - 3].rstrip()}..."


def localizar_video_clase(carpeta_videos: Path, nombre_clase: str) -> Path | None:
    for extension in EXTENSIONES_VIDEO:
        candidato = carpeta_videos / f"{nombre_clase}{extension}"
        if candidato.is_file():
            return candidato
    for archivo in carpeta_videos.iterdir():
        if archivo.is_file() and archivo.stem == nombre_clase and archivo.suffix.lower() in EXTENSIONES_VIDEO:
            return archivo
    return None


def calcular_ventana_recorte(inicio_seg: float, fin_seg: float, duracion_max: float) -> tuple[float, float]:
    duracion_original = fin_seg - inicio_seg
    if duracion_original <= duracion_max:
        return inicio_seg, duracion_original

    # Desplaza ligeramente el centro hacia adelante para evitar segundos residuales de preparación.
    centro = inicio_seg + (duracion_original * 0.58)
    inicio_recorte = max(inicio_seg, min(centro - (duracion_max / 2.0), fin_seg - duracion_max))
    duracion_recorte = min(duracion_max, fin_seg - inicio_recorte)
    return round(inicio_recorte, 2), round(duracion_recorte, 2)


def construir_filtro_overlay(
    archivo_titulo: Path,
    archivo_duracion: Path,
    archivo_instruccion: Path,
    duracion_recorte: float,
    fuentes: FuentesOverlay,
    estilo_barra: str,
) -> str:
    segundos_tope = max(1, int(round(duracion_recorte)))
    expresion_contador = (
        f"%{{eif\\:floor(min(floor(t+1),{segundos_tope})/60)\\:d\\:2}}\\:"
        f"%{{eif\\:mod(min(floor(t+1),{segundos_tope}),60)\\:d\\:2}}"
    )

    ruta_regular = escapar_ruta_filtro(fuentes.regular)
    ruta_negrita = escapar_ruta_filtro(fuentes.negrita)
    ruta_mono = escapar_ruta_filtro(fuentes.monoespaciada)
    ruta_titulo = escapar_ruta_filtro(archivo_titulo)
    ruta_duracion = escapar_ruta_filtro(archivo_duracion)
    ruta_instruccion = escapar_ruta_filtro(archivo_instruccion)

    # setpts reinicia el reloj a 0s para que el contador arranque siempre en 00:01.
    # textfile con expansion=none evita fallos de escape con tildes, signos o comillas.
    filtros = [
        "setpts=PTS-STARTPTS",
        f"scale={ANCHO_CLIP_PX}:-2:flags=lanczos",
        f"fps={FPS_CLIP}",
    ]

    if estilo_barra == "externa":
        alto_barra = ALTO_BARRA_EXTERNA_PX
        # Extiende el lienzo inferior para que la barra de texto nunca tape el cuerpo del instructor.
        filtros.append(f"pad=iw:ih+{alto_barra}:0:0:color=#0B1120")
        opacidad_barra = "0.82"
    else:
        alto_barra = ALTO_BARRA_SUPERPUESTA_PX
        opacidad_barra = "0.68"

    filtros.extend(
        [
            f"drawbox=x=0:y=ih-{alto_barra}:w=iw:h={alto_barra}:color=#0F172A@{opacidad_barra}:t=fill",
            f"drawbox=x=0:y=ih-{alto_barra}:w=iw:h=1:color=white@0.18:t=fill",
            "drawbox=x=iw-58:y=8:w=50:h=20:color=#0B1120@0.62:t=fill",
            (
                f"drawtext=fontfile='{ruta_negrita}':textfile='{ruta_titulo}':expansion=none:"
                f"fontsize=14:fontcolor=#F8FAFC:x=12:y=h-{alto_barra - 8}"
            ),
            (
                f"drawtext=fontfile='{ruta_negrita}':textfile='{ruta_duracion}':expansion=none:"
                f"fontsize=13:fontcolor=#FACC15:x=w-tw-12:y=h-{alto_barra - 9}"
            ),
            (
                f"drawtext=fontfile='{ruta_regular}':textfile='{ruta_instruccion}':expansion=none:"
                "fontsize=12:fontcolor=#CBD5E1:x=12:y=h-18"
            ),
            (
                f"drawtext=fontfile='{ruta_mono}':text='{expresion_contador}':"
                "fontsize=11:fontcolor=#F8FAFC:x=w-50:y=13"
            ),
        ]
    )
    return ",".join(filtros)


def exportar_mp4(
    ruta_video: Path,
    inicio_seg: float,
    duracion_seg: float,
    filtro_video: str,
    ruta_mp4: Path,
    incluir_audio: bool,
) -> None:
    argumentos_audio = (
        ["-c:a", "aac", "-ac", "1", "-ar", "22050", "-b:a", "32k"]
        if incluir_audio
        else ["-an"]
    )
    comando = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-ss",
        f"{inicio_seg:.2f}",
        "-i",
        str(ruta_video),
        "-t",
        f"{duracion_seg:.2f}",
        "-vf",
        filtro_video,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "24",
        "-pix_fmt",
        "yuv420p",
        *argumentos_audio,
        "-movflags",
        "+faststart",
        str(ruta_mp4),
    ]
    subprocess.run(comando, check=True)


def exportar_gif_desde_mp4(ruta_mp4: Path, ruta_gif: Path) -> None:
    # stats_mode=diff prioriza colores de las zonas en movimiento para evitar pixelado en GIF.
    filtro_paleta = (
        "[0:v]split[rama_paleta][rama_salida];"
        "[rama_paleta]palettegen=stats_mode=diff[paleta];"
        "[rama_salida][paleta]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle"
    )
    comando = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(ruta_mp4),
        "-filter_complex",
        filtro_paleta,
        "-loop",
        "0",
        str(ruta_gif),
    ]
    subprocess.run(comando, check=True)


def procesar_ejercicio(
    ruta_video: Path,
    corte: dict,
    indice: int,
    carpeta_clase_salida: Path,
    duracion_max: float,
    fuentes: FuentesOverlay,
    estilo_barra: str,
    incluir_audio: bool,
    solo_mp4: bool,
    forzar: bool,
) -> bool:
    inicio_original = float(corte["inicio_seg"])
    fin_original = float(corte["fin_seg"])
    if fin_original <= inicio_original:
        return False

    nombre_movimiento = acortar_texto(str(corte.get("nombre_movimiento", "Movimiento")), 30)
    instruccion_corta = acortar_texto(str(corte.get("instruccion_corta", "")), 48)
    duracion_sugerida = acortar_texto(str(corte.get("duracion_sugerida", "")), 14)

    nombre_base = f"{indice:02d}_{generar_slug(nombre_movimiento)}"
    ruta_mp4 = carpeta_clase_salida / f"{nombre_base}.mp4"
    ruta_gif = carpeta_clase_salida / f"{nombre_base}.gif"

    ya_completo = ruta_mp4.exists() and (solo_mp4 or ruta_gif.exists())
    if ya_completo and not forzar:
        print(f"  Omitido (ya existe): {nombre_base}")
        return True

    inicio_recorte, duracion_recorte = calcular_ventana_recorte(
        inicio_original,
        fin_original,
        duracion_max,
    )

    with tempfile.TemporaryDirectory(prefix="clip_texto_") as directorio_textos:
        ruta_textos = Path(directorio_textos)
        archivo_titulo = ruta_textos / "titulo.txt"
        archivo_duracion = ruta_textos / "duracion.txt"
        archivo_instruccion = ruta_textos / "instruccion.txt"

        archivo_titulo.write_text(nombre_movimiento, encoding="utf-8")
        archivo_duracion.write_text(duracion_sugerida, encoding="utf-8")
        archivo_instruccion.write_text(instruccion_corta, encoding="utf-8")

        filtro_video = construir_filtro_overlay(
            archivo_titulo=archivo_titulo,
            archivo_duracion=archivo_duracion,
            archivo_instruccion=archivo_instruccion,
            duracion_recorte=duracion_recorte,
            fuentes=fuentes,
            estilo_barra=estilo_barra,
        )

        carpeta_clase_salida.mkdir(parents=True, exist_ok=True)
        exportar_mp4(
            ruta_video,
            inicio_recorte,
            duracion_recorte,
            filtro_video,
            ruta_mp4,
            incluir_audio=incluir_audio,
        )
        if not solo_mp4:
            exportar_gif_desde_mp4(ruta_mp4, ruta_gif)

    print(f"  Generado: {nombre_base} ({duracion_recorte:.1f}s)")
    return True


def leer_argumentos() -> argparse.Namespace:
    analizador = argparse.ArgumentParser(
        description="Corta los videos originales según cada cortes.json y exporta clips MP4 y GIF."
    )
    analizador.add_argument(
        "--videos",
        type=Path,
        default=CARPETA_VIDEOS_DEFECTO,
        help="Carpeta con los videos originales.",
    )
    analizador.add_argument(
        "--cortes",
        type=Path,
        default=CARPETA_CORTES_DEFECTO,
        help="Carpeta que contiene los subdirectorios con cortes.json.",
    )
    analizador.add_argument(
        "--salida",
        type=Path,
        default=CARPETA_CLIPS_DEFECTO,
        help="Carpeta raíz donde se guardarán los clips organizados por clase.",
    )
    analizador.add_argument(
        "--duracion-max",
        type=float,
        default=DURACION_DEFECTO_SEG,
        help="Duración máxima en segundos por clip (entre 8 y 12).",
    )
    analizador.add_argument(
        "--estilo-barra",
        choices=("externa", "superpuesta"),
        default="externa",
        help="externa añade una franja debajo del video para no tapar al instructor; superpuesta dibuja sobre el borde inferior.",
    )
    analizador.add_argument(
        "--fuente-regular",
        type=Path,
        default=None,
        help="Ruta opcional a una fuente TTF/OTF regular.",
    )
    analizador.add_argument(
        "--fuente-negrita",
        type=Path,
        default=None,
        help="Ruta opcional a una fuente TTF/OTF en negrita.",
    )
    analizador.add_argument(
        "--fuente-mono",
        type=Path,
        default=None,
        help="Ruta opcional a una fuente monoespaciada para el contador.",
    )
    analizador.add_argument(
        "--sin-audio",
        action="store_true",
        help="Exporta los clips MP4 sin pista de audio.",
    )
    analizador.add_argument(
        "--solo-mp4",
        action="store_true",
        help="Genera únicamente los archivos .mp4 sin regenerar los .gif.",
    )
    analizador.add_argument(
        "--forzar",
        action="store_true",
        help="Regenera los clips aunque ya existan.",
    )
    return analizador.parse_args()


def main() -> int:
    argumentos = leer_argumentos()

    if not (DURACION_MIN_OBJETIVO_SEG <= argumentos.duracion_max <= DURACION_MAX_OBJETIVO_SEG):
        print(
            f"Error: --duracion-max debe estar entre {int(DURACION_MIN_OBJETIVO_SEG)} "
            f"y {int(DURACION_MAX_OBJETIVO_SEG)} segundos.",
            file=sys.stderr,
        )
        return 1

    try:
        verificar_ffmpeg()
        fuentes = resolver_fuentes(
            argumentos.fuente_regular,
            argumentos.fuente_negrita,
            argumentos.fuente_mono,
        )
    except (RuntimeError, FileNotFoundError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    archivos_cortes = sorted(argumentos.cortes.glob("*/cortes.json"))
    if not archivos_cortes:
        print(f"No se encontraron archivos cortes.json en {argumentos.cortes}")
        return 0

    total_clips = 0
    errores = 0

    for ruta_cortes in archivos_cortes:
        nombre_clase = ruta_cortes.parent.name
        ruta_video = localizar_video_clase(argumentos.videos, nombre_clase)
        if ruta_video is None:
            errores += 1
            print(f"Error: no se encontró el video original para '{nombre_clase}'.", file=sys.stderr)
            continue

        try:
            ejercicios = json.loads(ruta_cortes.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            errores += 1
            print(f"Error leyendo {ruta_cortes}: {error}", file=sys.stderr)
            continue

        if not isinstance(ejercicios, list) or not ejercicios:
            print(f"Sin ejercicios en {ruta_cortes}, omitiendo.")
            continue

        print(f"Clase {nombre_clase}: {len(ejercicios)} ejercicios")
        carpeta_clase_salida = argumentos.salida / nombre_clase

        for indice, corte in enumerate(ejercicios, start=1):
            try:
                generado = procesar_ejercicio(
                    ruta_video=ruta_video,
                    corte=corte,
                    indice=indice,
                    carpeta_clase_salida=carpeta_clase_salida,
                    duracion_max=argumentos.duracion_max,
                    fuentes=fuentes,
                    estilo_barra=argumentos.estilo_barra,
                    incluir_audio=not argumentos.sin_audio,
                    solo_mp4=argumentos.solo_mp4,
                    forzar=argumentos.forzar,
                )
                if generado:
                    total_clips += 1
            except Exception as error:
                errores += 1
                print(
                    f"  Error en ejercicio {indice} de {nombre_clase}: {error}",
                    file=sys.stderr,
                )

    print(f"Finalizado. Clips procesados: {total_clips}. Errores: {errores}.")
    return 1 if errores else 0


if __name__ == "__main__":
    raise SystemExit(main())
