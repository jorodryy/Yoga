import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from dotenv import load_dotenv
from faster_whisper import WhisperModel
from google import genai
from google.genai import types
from pydantic import BaseModel

CARPETA_VIDEOS_DEFECTO = Path("/Volumes/Mi T5/AnimalYoga")
CARPETA_SALIDA_DEFECTO = Path("/Volumes/Mi T5/YogaJR/salida")
EXTENSIONES_VIDEO = {".mp4", ".m4v", ".mov", ".mkv", ".avi", ".webm"}
INTERVALO_CAPTURAS_SEG = 4
INTERVALO_REFINAMIENTO_SEG = 2
# Límite conservador para mantenerse por debajo del tope de 20 MB por petición inline en Gemini.
CAPTURAS_POR_LOTE = 150
MINIMO_PALABRAS_VOZ = 15
PALABRAS_POR_MINUTO_MINIMAS = 12.0
MODELO_WHISPER_DEFECTO = "small"
MODELO_GEMINI_DEFECTO = "gemini-2.5-flash"

INSTRUCCION_BASE_GEMINI = (
    "Eres un entrenador experto en yoga y animal flow. "
    "Identifica únicamente cada movimiento, postura o secuencia principal de ejercicio "
    "mientras el instructor lo está ejecutando físicamente. "
    "Ignora saludos, introducciones, explicaciones de pie, demostraciones habladas sin ejecutar "
    "el flujo completo, charlas largas, transiciones y descansos. "
    "Marca inicio_seg exactamente cuando comienza la ejecución física del ejercicio "
    "(no cuando el instructor lo anuncia o explica de pie). "
    "Para cada ejercicio devuelve: inicio_seg (entero), fin_seg (entero), "
    "nombre_movimiento (nombre claro del ejercicio), "
    "instruccion_corta (máximo 5 palabras con clave técnica) y "
    "duracion_sugerida (por ejemplo '30 seg' o '4 reps'). "
    "Responde en español."
)


class CorteMovimiento(BaseModel):
    inicio_seg: int
    fin_seg: int
    nombre_movimiento: str
    instruccion_corta: str
    duracion_sugerida: str


class RespuestaCortes(BaseModel):
    cortes: list[CorteMovimiento]


class VentanaEjecucion(BaseModel):
    hay_ejecucion: bool
    inicio_seg: int
    fin_seg: int


def verificar_binarios_sistema() -> None:
    faltantes = [binario for binario in ("ffmpeg", "ffprobe") if shutil.which(binario) is None]
    if not faltantes:
        return
    lista = ", ".join(faltantes)
    raise RuntimeError(f"Faltan binarios del sistema requeridos: {lista}. Instálalos con: brew install ffmpeg")


def listar_videos(carpeta_entrada: Path) -> list[Path]:
    if not carpeta_entrada.is_dir():
        raise FileNotFoundError(f"No se encontró la carpeta de videos: {carpeta_entrada}")

    videos = [
        archivo
        for archivo in carpeta_entrada.iterdir()
        if archivo.is_file()
        and not archivo.name.startswith(".")
        and archivo.suffix.lower() in EXTENSIONES_VIDEO
    ]
    return sorted(videos, key=lambda ruta: ruta.name.lower())


def obtener_duracion_video(ruta_video: Path) -> float:
    comando = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(ruta_video),
    ]
    proceso = subprocess.run(comando, capture_output=True, text=True, check=True)
    return float(proceso.stdout.strip())


def tiene_pista_audio(ruta_video: Path) -> bool:
    comando = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=index",
        "-of",
        "csv=p=0",
        str(ruta_video),
    ]
    proceso = subprocess.run(comando, capture_output=True, text=True, check=True)
    return bool(proceso.stdout.strip())


def extraer_audio_mp3(ruta_video: Path, ruta_audio: Path) -> None:
    comando = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(ruta_video),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-b:a",
        "32k",
        "-f",
        "mp3",
        str(ruta_audio),
    ]
    subprocess.run(comando, check=True)


def transcribir_audio(ruta_audio: Path, modelo_whisper: WhisperModel) -> list[dict]:
    # vad_filter evita alucinaciones de texto cuando el video solo tiene música o silencio.
    segmentos_crudos, _ = modelo_whisper.transcribe(
        str(ruta_audio),
        vad_filter=True,
        beam_size=5,
    )

    segmentos_validos: list[dict] = []
    for segmento in segmentos_crudos:
        texto_limpio = segmento.text.strip()
        if not texto_limpio:
            continue
        if segmento.no_speech_prob > 0.7 or segmento.avg_logprob < -1.0:
            continue
        segmentos_validos.append(
            {
                "inicio": round(segmento.start, 2),
                "fin": round(segmento.end, 2),
                "texto": texto_limpio,
            }
        )
    return segmentos_validos


def tiene_voz_clara(
    segmentos_voz: list[dict],
    duracion_video_seg: float,
    umbral_palabras_min: float,
) -> bool:
    if not segmentos_voz or duracion_video_seg <= 0:
        return False

    total_palabras = sum(len(segmento["texto"].split()) for segmento in segmentos_voz)
    if total_palabras < MINIMO_PALABRAS_VOZ:
        return False

    palabras_por_minuto = total_palabras / (duracion_video_seg / 60.0)
    return palabras_por_minuto >= umbral_palabras_min


def formatear_transcripcion(segmentos_voz: list[dict]) -> str:
    lineas = [
        f"[{segmento['inicio']:.1f}s - {segmento['fin']:.1f}s] {segmento['texto']}"
        for segmento in segmentos_voz
    ]
    return "\n".join(lineas)


def extraer_capturas(
    ruta_video: Path,
    carpeta_capturas: Path,
    intervalo_seg: int,
) -> list[tuple[int, Path]]:
    patron_salida = carpeta_capturas / "captura_%05d.jpg"
    filtro = f"fps=1/{intervalo_seg}:round=down,scale='min(640,iw)':-2"
    comando = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(ruta_video),
        "-vf",
        filtro,
        "-q:v",
        "6",
        str(patron_salida),
    ]
    subprocess.run(comando, check=True)

    archivos_capturas = sorted(carpeta_capturas.glob("captura_*.jpg"))
    return [
        (indice * intervalo_seg, ruta_captura)
        for indice, ruta_captura in enumerate(archivos_capturas)
    ]


def extraer_capturas_rango(
    ruta_video: Path,
    carpeta_capturas: Path,
    inicio_seg: int,
    fin_seg: int,
    intervalo_seg: int,
) -> list[tuple[int, Path]]:
    duracion_rango = max(1, fin_seg - inicio_seg)
    paso_efectivo = max(intervalo_seg, (duracion_rango // 40) + 1)
    patron_salida = carpeta_capturas / "ref_%05d.jpg"
    filtro = f"fps=1/{paso_efectivo}:round=down,scale='min(480,iw)':-2"
    comando = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-ss",
        str(inicio_seg),
        "-i",
        str(ruta_video),
        "-t",
        str(duracion_rango),
        "-vf",
        filtro,
        "-q:v",
        "7",
        str(patron_salida),
    ]
    subprocess.run(comando, check=True)

    archivos_capturas = sorted(carpeta_capturas.glob("ref_*.jpg"))
    return [
        (inicio_seg + (indice * paso_efectivo), ruta_captura)
        for indice, ruta_captura in enumerate(archivos_capturas)
    ]


def refinar_corte_visual(
    cliente_gemini: genai.Client,
    modelo_gemini: str,
    ruta_video: Path,
    corte: CorteMovimiento,
    duracion_video_seg: float,
    carpeta_trabajo: Path,
    indice: int,
) -> CorteMovimiento | None:
    tope_seg = int(duracion_video_seg)
    inicio_busqueda = max(0, corte.inicio_seg - 4)
    fin_busqueda = min(tope_seg, corte.fin_seg + 4)
    if fin_busqueda <= inicio_busqueda:
        return None

    carpeta_ref = carpeta_trabajo / f"ref_{indice:03d}"
    carpeta_ref.mkdir(parents=True, exist_ok=True)
    capturas = extraer_capturas_rango(
        ruta_video,
        carpeta_ref,
        inicio_busqueda,
        fin_busqueda,
        INTERVALO_REFINAMIENTO_SEG,
    )
    if not capturas:
        return corte

    contenidos: list = [
        (
            f"Estas capturas corresponden al tramo candidato del ejercicio '{corte.nombre_movimiento}' "
            f"(entre {inicio_busqueda}s y {fin_busqueda}s). "
            "Identifica exactamente el intervalo continuo donde el instructor está ejecutando "
            "físicamente el movimiento. Excluye todos los segundos donde el instructor esté "
            "de pie explicando, hablando a cámara, acomodándose o descansando. "
            "Si en ninguna captura ejecuta el ejercicio, responde hay_ejecucion=false."
        )
    ]
    for segundo, ruta_captura in capturas:
        contenidos.append(f"Captura en {segundo}s:")
        contenidos.append(
            types.Part.from_bytes(
                data=ruta_captura.read_bytes(),
                mime_type="image/jpeg",
            )
        )

    salida_modelo = cliente_gemini.models.generate_content(
        model=modelo_gemini,
        contents=contenidos,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=VentanaEjecucion,
            temperature=0.1,
        ),
    )
    if not salida_modelo.text:
        return corte

    ventana = VentanaEjecucion.model_validate_json(salida_modelo.text)
    if not ventana.hay_ejecucion or ventana.fin_seg <= ventana.inicio_seg:
        return None

    return CorteMovimiento(
        inicio_seg=ventana.inicio_seg,
        fin_seg=ventana.fin_seg,
        nombre_movimiento=corte.nombre_movimiento,
        instruccion_corta=corte.instruccion_corta,
        duracion_sugerida=corte.duracion_sugerida,
    )


def solicitar_cortes_gemini(
    cliente_gemini: genai.Client,
    modelo_gemini: str,
    contenidos: list,
) -> list[CorteMovimiento]:
    salida_modelo = cliente_gemini.models.generate_content(
        model=modelo_gemini,
        contents=contenidos,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=RespuestaCortes,
            temperature=0.2,
        ),
    )
    if not salida_modelo.text:
        return []
    return RespuestaCortes.model_validate_json(salida_modelo.text).cortes


def analizar_transcripcion_con_gemini(
    cliente_gemini: genai.Client,
    modelo_gemini: str,
    transcripcion: str,
    duracion_video_seg: float,
) -> list[CorteMovimiento]:
    indicacion = (
        f"{INSTRUCCION_BASE_GEMINI}\n\n"
        f"Duración total del video: {int(duracion_video_seg)} segundos.\n"
        "A continuación tienes la transcripción con marcas de tiempo:\n\n"
        f"{transcripcion}"
    )
    return solicitar_cortes_gemini(cliente_gemini, modelo_gemini, [indicacion])


def analizar_capturas_con_gemini(
    cliente_gemini: genai.Client,
    modelo_gemini: str,
    capturas: list[tuple[int, Path]],
    duracion_video_seg: float,
) -> list[CorteMovimiento]:
    cortes_acumulados: list[CorteMovimiento] = []

    for inicio_lote in range(0, len(capturas), CAPTURAS_POR_LOTE):
        lote = capturas[inicio_lote : inicio_lote + CAPTURAS_POR_LOTE]
        inicio_rango = lote[0][0]
        fin_rango = min(int(duracion_video_seg), lote[-1][0] + INTERVALO_CAPTURAS_SEG)

        contenidos: list = [
            (
                f"{INSTRUCCION_BASE_GEMINI}\n\n"
                "El video no tiene voz clara. Analiza visualmente estas capturas tomadas "
                f"cada {INTERVALO_CAPTURAS_SEG} segundos (segmento de {inicio_rango}s a {fin_rango}s "
                f"de un video de {int(duracion_video_seg)}s) para detectar cada movimiento."
            )
        ]

        for segundo, ruta_captura in lote:
            contenidos.append(f"Captura en {segundo}s:")
            contenidos.append(
                types.Part.from_bytes(
                    data=ruta_captura.read_bytes(),
                    mime_type="image/jpeg",
                )
            )

        cortes_lote = solicitar_cortes_gemini(cliente_gemini, modelo_gemini, contenidos)
        cortes_acumulados.extend(cortes_lote)

    return cortes_acumulados


def normalizar_cortes(
    cortes_detectados: list[CorteMovimiento],
    duracion_video_seg: float,
) -> list[dict]:
    tope_seg = int(duracion_video_seg)
    cortes_limpios: list[dict] = []

    for corte in cortes_detectados:
        inicio = max(0, min(corte.inicio_seg, tope_seg))
        fin = max(0, min(corte.fin_seg, tope_seg))
        if fin <= inicio:
            continue

        palabras_tecnica = corte.instruccion_corta.strip().split()
        instruccion_acotada = " ".join(palabras_tecnica[:5])

        cortes_limpios.append(
            {
                "inicio_seg": inicio,
                "fin_seg": fin,
                "nombre_movimiento": corte.nombre_movimiento.strip(),
                "instruccion_corta": instruccion_acotada,
                "duracion_sugerida": corte.duracion_sugerida.strip(),
            }
        )

    cortes_limpios.sort(key=lambda corte: (corte["inicio_seg"], corte["fin_seg"]))
    return cortes_limpios


def procesar_video(
    ruta_video: Path,
    carpeta_salida: Path,
    modelo_whisper: WhisperModel,
    cliente_gemini: genai.Client,
    modelo_gemini: str,
    umbral_palabras_min: float,
    refinar_visual: bool,
    forzar: bool,
) -> Path:
    carpeta_video_salida = carpeta_salida / ruta_video.stem
    ruta_cortes = carpeta_video_salida / "cortes.json"

    if ruta_cortes.exists() and not forzar:
        print(f"Omitido (ya existe): {ruta_cortes}")
        return ruta_cortes

    duracion_video_seg = obtener_duracion_video(ruta_video)
    print(f"Procesando {ruta_video.name} ({int(duracion_video_seg)}s)...")

    with tempfile.TemporaryDirectory(prefix="animalyoga_") as directorio_trabajo:
        ruta_trabajo = Path(directorio_trabajo)
        segmentos_voz: list[dict] = []

        if tiene_pista_audio(ruta_video):
            ruta_audio = ruta_trabajo / f"{ruta_video.stem}.mp3"
            extraer_audio_mp3(ruta_video, ruta_audio)
            segmentos_voz = transcribir_audio(ruta_audio, modelo_whisper)

        if tiene_voz_clara(segmentos_voz, duracion_video_seg, umbral_palabras_min):
            print(f"  Modo audio: {len(segmentos_voz)} segmentos transcritos.")
            transcripcion = formatear_transcripcion(segmentos_voz)
            cortes_candidatos = analizar_transcripcion_con_gemini(
                cliente_gemini,
                modelo_gemini,
                transcripcion,
                duracion_video_seg,
            )
            if refinar_visual and cortes_candidatos:
                print(
                    f"  Refinando {len(cortes_candidatos)} tramos visualmente "
                    "para fijar la ejecución exacta..."
                )
                cortes_crudos: list[CorteMovimiento] = []
                for indice, corte in enumerate(cortes_candidatos, start=1):
                    corte_ajustado = refinar_corte_visual(
                        cliente_gemini=cliente_gemini,
                        modelo_gemini=modelo_gemini,
                        ruta_video=ruta_video,
                        corte=corte,
                        duracion_video_seg=duracion_video_seg,
                        carpeta_trabajo=ruta_trabajo,
                        indice=indice,
                    )
                    if corte_ajustado is not None:
                        cortes_crudos.append(corte_ajustado)
            else:
                cortes_crudos = cortes_candidatos
        else:
            print(f"  Sin voz clara. Extrayendo capturas cada {INTERVALO_CAPTURAS_SEG}s...")
            carpeta_capturas = ruta_trabajo / "capturas"
            carpeta_capturas.mkdir()
            capturas = extraer_capturas(ruta_video, carpeta_capturas, INTERVALO_CAPTURAS_SEG)
            print(f"  Modo visual: {len(capturas)} capturas enviadas a Gemini.")
            cortes_crudos = analizar_capturas_con_gemini(
                cliente_gemini,
                modelo_gemini,
                capturas,
                duracion_video_seg,
            )

    cortes_finales = normalizar_cortes(cortes_crudos, duracion_video_seg)
    carpeta_video_salida.mkdir(parents=True, exist_ok=True)
    ruta_cortes.write_text(
        json.dumps(cortes_finales, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"  Guardado: {ruta_cortes} ({len(cortes_finales)} movimientos)")
    return ruta_cortes


def leer_argumentos() -> argparse.Namespace:
    analizador = argparse.ArgumentParser(
        description="Detecta movimientos de yoga/animal flow en videos y genera cortes.json por video."
    )
    analizador.add_argument(
        "--entrada",
        type=Path,
        default=CARPETA_VIDEOS_DEFECTO,
        help="Carpeta con los videos de entrada.",
    )
    analizador.add_argument(
        "--salida",
        type=Path,
        default=CARPETA_SALIDA_DEFECTO,
        help="Carpeta donde se guardará un subdirectorio con cortes.json por cada video.",
    )
    analizador.add_argument(
        "--modelo-whisper",
        default=MODELO_WHISPER_DEFECTO,
        help="Modelo de faster-whisper (tiny, base, small, medium, large-v3).",
    )
    analizador.add_argument(
        "--modelo-gemini",
        default=MODELO_GEMINI_DEFECTO,
        help="Modelo de Gemini a utilizar.",
    )
    analizador.add_argument(
        "--umbral-palabras-min",
        type=float,
        default=PALABRAS_POR_MINUTO_MINIMAS,
        help="Mínimo de palabras por minuto para considerar que el video tiene voz clara.",
    )
    analizador.add_argument(
        "--sin-refinamiento-visual",
        action="store_true",
        help="Desactiva la verificación visual por capturas en videos con voz.",
    )
    analizador.add_argument(
        "--forzar",
        action="store_true",
        help="Reprocesa videos aunque ya tengan cortes.json.",
    )
    return analizador.parse_args()


def main() -> int:
    load_dotenv()
    argumentos = leer_argumentos()

    clave_gemini = os.getenv("GEMINI_API_KEY")
    if not clave_gemini:
        print("Error: falta la variable de entorno GEMINI_API_KEY.", file=sys.stderr)
        return 1

    try:
        verificar_binarios_sistema()
        videos = listar_videos(argumentos.entrada)
    except (RuntimeError, FileNotFoundError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    if not videos:
        print(f"No se encontraron videos en {argumentos.entrada}")
        return 0

    print(f"Cargando modelo faster-whisper '{argumentos.modelo_whisper}' en local...")
    modelo_whisper = WhisperModel(
        argumentos.modelo_whisper,
        device="cpu",
        compute_type="int8",
    )
    cliente_gemini = genai.Client(api_key=clave_gemini)

    errores = 0
    for ruta_video in videos:
        try:
            procesar_video(
                ruta_video=ruta_video,
                carpeta_salida=argumentos.salida,
                modelo_whisper=modelo_whisper,
                cliente_gemini=cliente_gemini,
                modelo_gemini=argumentos.modelo_gemini,
                umbral_palabras_min=argumentos.umbral_palabras_min,
                refinar_visual=not argumentos.sin_refinamiento_visual,
                forzar=argumentos.forzar,
            )
        except Exception as error:
            errores += 1
            print(f"Error procesando {ruta_video.name}: {error}", file=sys.stderr)

    print(f"Finalizado. Videos encontrados: {len(videos)}. Errores: {errores}.")
    return 1 if errores else 0


if __name__ == "__main__":
    raise SystemExit(main())
