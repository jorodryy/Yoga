import type { Movimiento } from "../tipos";

export function soportaVoz(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function seleccionarVozPorIdioma(prefijoIdioma: string): SpeechSynthesisVoice | null {
  if (!soportaVoz()) {
    return null;
  }
  const voces = window.speechSynthesis.getVoices();
  const coincidentes = voces.filter((voz) =>
    voz.lang.toLowerCase().startsWith(prefijoIdioma.toLowerCase())
  );
  if (coincidentes.length === 0) {
    return null;
  }

  const preferida = coincidentes.find((voz) =>
    /milena|yuri|katya|google|siri|yandex|paulina|monica/i.test(voz.name)
  );
  return preferida ?? coincidentes[0];
}

export function construirGuionEjercicio(movimiento: Movimiento): {
  texto: string;
  idioma: string;
} {
  const textoRuso = movimiento.instruccion_ruso?.trim();
  if (textoRuso) {
    return { texto: textoRuso, idioma: "ru-RU" };
  }

  const tieneCirilico = /[А-Яа-яЁё]/.test(
    `${movimiento.nombre_movimiento} ${movimiento.instruccion_corta}`
  );
  const textoFallback = [movimiento.nombre_movimiento.trim(), movimiento.instruccion_corta.trim()]
    .filter(Boolean)
    .join(". ");

  return {
    texto: textoFallback,
    idioma: tieneCirilico ? "ru-RU" : "es-ES",
  };
}

export function detenerVoz(): void {
  if (!soportaVoz()) {
    return;
  }
  window.speechSynthesis.cancel();
}

export function hablarTexto(
  texto: string,
  idioma: string = "ru-RU",
  alTerminar?: () => void
): void {
  if (!soportaVoz() || !texto.trim()) {
    return;
  }

  const sintesis = window.speechSynthesis;
  // Evita llamar cancel() innecesariamente porque en Safari iOS puede descartar la locución siguiente.
  if (sintesis.speaking || sintesis.pending) {
    sintesis.cancel();
  }
  if (sintesis.paused) {
    sintesis.resume();
  }

  const locucion = new SpeechSynthesisUtterance(texto);
  locucion.lang = idioma;
  locucion.rate = 0.95;
  locucion.pitch = 1.0;

  const voz = seleccionarVozPorIdioma(idioma.slice(0, 2));
  if (voz) {
    locucion.voice = voz;
    locucion.lang = voz.lang;
  }

  if (alTerminar) {
    locucion.onend = alTerminar;
    locucion.onerror = alTerminar;
  }

  sintesis.speak(locucion);
}

export function hablarEjercicio(movimiento: Movimiento, alTerminar?: () => void): void {
  const { texto, idioma } = construirGuionEjercicio(movimiento);
  hablarTexto(texto, idioma, alTerminar);
}
