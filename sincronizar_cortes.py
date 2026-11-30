import json
from pathlib import Path

CARPETA_SALIDA_DEFECTO = Path("/Volumes/Mi T5/YogaJR/salida")
MARGEN_TRANSICION_SEG = 5
DURACION_MIN_SEG = 10
HUECO_MAX_REVISAR_SEG = 120
EXTENSION_MAX_SEG = 100

FRASES_CIERRE = (
    "достаточно",
    "отлично",
    "закончили",
    "отпускаем",
    "встряхнули",
    "опустили",
    "переходим",
    "теперь",
    "следующ",
    "встаем",
    "переворачиваемся",
)

FRASES_CONTINUACION = (
    "вдох",
    "выдох",
    "смена",
    "продолжаем",
    "тянемся",
    "другой",
    "другую",
    "ещё",
    "еще",
)


def contiene_frase(texto: str, frases: tuple[str, ...]) -> bool:
    normalizado = texto.lower()
    return any(frase in normalizado for frase in frases)


def segmentos_en_rango(
    segmentos: list[dict],
    desde_seg: float,
    hasta_seg: float,
) -> list[dict]:
    return [
        segmento
        for segmento in segmentos
        if float(segmento.get("fin", 0)) >= desde_seg
        and float(segmento.get("inicio", 0)) <= hasta_seg
    ]


def buscar_fin_en_hueco(
    fin_actual: int,
    limite_superior: int,
    segmentos: list[dict],
) -> int | None:
    cierre_cercano = segmentos_en_rango(segmentos, fin_actual - 6, fin_actual + 3)
    texto_cercano = " ".join(str(seg.get("texto", "")) for seg in cierre_cercano)
    if contiene_frase(texto_cercano, FRASES_CIERRE):
        return None

    en_hueco = segmentos_en_rango(segmentos, fin_actual + 1, limite_superior)
    hay_silencio = len(en_hueco) == 0
    hay_continuacion = any(
        contiene_frase(str(seg.get("texto", "")), FRASES_CONTINUACION)
        for seg in en_hueco
    )
    if not hay_silencio and not hay_continuacion:
        return None

    for segmento in en_hueco:
        texto_seg = str(segmento.get("texto", ""))
        if contiene_frase(texto_seg, FRASES_CIERRE):
            marca_cierre = int(round(float(segmento.get("inicio", fin_actual))))
            return min(limite_superior, max(fin_actual, marca_cierre))

    return min(limite_superior, fin_actual + EXTENSION_MAX_SEG)


def sincronizar_clase(
    ruta_cortes: Path,
    segmentos: list[dict],
) -> list[tuple[int, str, int, int]]:
    ejercicios = json.loads(ruta_cortes.read_text(encoding="utf-8"))
    if not isinstance(ejercicios, list) or len(ejercicios) < 2:
        return []

    cambios: list[tuple[int, str, int, int]] = []

    for indice in range(len(ejercicios) - 1):
        corte_actual = ejercicios[indice]
        corte_siguiente = ejercicios[indice + 1]
        inicio_actual = int(corte_actual["inicio_seg"])
        fin_actual = int(corte_actual["fin_seg"])
        inicio_siguiente = int(corte_siguiente["inicio_seg"])

        if fin_actual > inicio_siguiente:
            fin_nuevo = max(inicio_actual + 1, inicio_siguiente)
            corte_actual["fin_seg"] = fin_nuevo
            cambios.append((indice + 1, str(corte_actual["nombre_movimiento"]), fin_actual, fin_nuevo))
            fin_actual = fin_nuevo

        duracion_actual = fin_actual - inicio_actual
        limite_con_margen = inicio_siguiente - MARGEN_TRANSICION_SEG

        if duracion_actual < DURACION_MIN_SEG and limite_con_margen > fin_actual:
            fin_extendido = min(limite_con_margen, inicio_actual + 30)
            if fin_extendido > fin_actual:
                corte_actual["fin_seg"] = fin_extendido
                cambios.append((indice + 1, str(corte_actual["nombre_movimiento"]), fin_actual, fin_extendido))
                fin_actual = fin_extendido

        hueco = inicio_siguiente - fin_actual
        if MARGEN_TRANSICION_SEG < hueco <= HUECO_MAX_REVISAR_SEG and limite_con_margen > fin_actual:
            fin_hueco = buscar_fin_en_hueco(fin_actual, limite_con_margen, segmentos)
            if fin_hueco is not None and fin_hueco > fin_actual:
                corte_actual["fin_seg"] = fin_hueco
                cambios.append((indice + 1, str(corte_actual["nombre_movimiento"]), fin_actual, fin_hueco))
                fin_actual = fin_hueco

        if corte_actual["fin_seg"] - inicio_actual < DURACION_MIN_SEG and inicio_siguiente > fin_actual:
            fin_forzado = min(inicio_siguiente, inicio_actual + DURACION_MIN_SEG)
            if fin_forzado > fin_actual:
                corte_actual["fin_seg"] = fin_forzado
                cambios.append((indice + 1, str(corte_actual["nombre_movimiento"]), fin_actual, fin_forzado))

    if cambios:
        ruta_cortes.write_text(
            json.dumps(ejercicios, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    return cambios


def main() -> int:
    archivos_cortes = sorted(CARPETA_SALIDA_DEFECTO.glob("*/cortes.json"))
    if not archivos_cortes:
        print(f"No se encontraron archivos cortes.json en {CARPETA_SALIDA_DEFECTO}")
        return 0

    total_extendidos = 0
    for ruta_cortes in archivos_cortes:
        clase_id = ruta_cortes.parent.name
        ruta_transcripcion = ruta_cortes.parent / "transcripcion.json"
        segmentos = (
            json.loads(ruta_transcripcion.read_text(encoding="utf-8"))
            if ruta_transcripcion.is_file()
            else []
        )
        cambios = sincronizar_clase(ruta_cortes, segmentos)
        total_extendidos += len(cambios)
        print(f"{clase_id}: {len(cambios)} cortes ajustados")
        if clase_id == "AnimalYoga_1_Tr03" or cambios:
            for numero, nombre, fin_previo, fin_nuevo in cambios:
                print(f"  #{numero:02d} {nombre}: {fin_previo}s -> {fin_nuevo}s")

    print(f"Total de cortes ajustados: {total_extendidos}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
