let contextoAudio: AudioContext | null = null;
let reproductorMeditacion: HTMLAudioElement | null = null;
let urlMeditacionCargada = "";
let intervaloRampaVolumen: number | null = null;

const VOLUMEN_MEDITACION_NORMAL = 0.85;

function obtenerContextoAudio(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!contextoAudio) {
    contextoAudio = new Ctor();
  }
  if (contextoAudio.state === "suspended") {
    contextoAudio.resume().catch(() => {});
  }
  return contextoAudio;
}

function emitirPulso(
  frecuenciaHz: number,
  duracionSeg: number,
  retrasoSeg: number = 0,
  volumen: number = 0.08
): void {
  const ctx = obtenerContextoAudio();
  if (!ctx) {
    return;
  }
  const inicio = ctx.currentTime + retrasoSeg;
  const oscilador = ctx.createOscillator();
  const ganancia = ctx.createGain();

  oscilador.type = "sine";
  oscilador.frequency.setValueAtTime(frecuenciaHz, inicio);

  ganancia.gain.setValueAtTime(0.0001, inicio);
  ganancia.gain.exponentialRampToValueAtTime(volumen, inicio + 0.015);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracionSeg);

  oscilador.connect(ganancia);
  ganancia.connect(ctx.destination);

  oscilador.start(inicio);
  oscilador.stop(inicio + duracionSeg + 0.02);
}

export function tocarTonoCuentaRegresiva(): void {
  emitirPulso(660, 0.09, 0, 0.07);
}

export function tocarTonoDescanso(): void {
  emitirPulso(520, 0.14, 0, 0.08);
  emitirPulso(415, 0.2, 0.14, 0.07);
}

export function tocarTonoInicio(): void {
  emitirPulso(520, 0.11, 0, 0.08);
  emitirPulso(780, 0.22, 0.11, 0.09);
}

export function detenerVozConteo(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }
  window.speechSynthesis.cancel();
}

export function anunciarConteoRegresivo(numero: number, esMeditacion: boolean = false): void {
  const frecuencia = esMeditacion
    ? 432 + (10 - numero) * 18
    : 520 + (6 - numero) * 45;
  const duracion = esMeditacion ? 0.18 : 0.11;
  const volumenTono = esMeditacion ? 0.055 : 0.08;
  emitirPulso(frecuencia, duracion, 0, volumenTono);

  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }
  const sintesis = window.speechSynthesis;
  sintesis.cancel();

  const locucion = new SpeechSynthesisUtterance(String(numero));
  locucion.lang = "es-ES";
  locucion.rate = esMeditacion ? 0.95 : 1.12;
  locucion.pitch = esMeditacion ? 0.92 : 1.0;
  locucion.volume = esMeditacion ? 0.85 : 0.95;

  const vozEspanol = sintesis
    .getVoices()
    .find((voz) => voz.lang.toLowerCase().startsWith("es"));
  if (vozEspanol) {
    locucion.voice = vozEspanol;
  }

  sintesis.speak(locucion);
}

export function tocarGongCierre(): void {
  const ctx = obtenerContextoAudio();
  if (!ctx) {
    return;
  }
  const armonicos = [
    { frecuencia: 261.63, volumen: 0.12 },
    { frecuencia: 523.25, volumen: 0.055 },
    { frecuencia: 784.88, volumen: 0.025 },
  ];
  const ahora = ctx.currentTime;

  for (const armonico of armonicos) {
    const oscilador = ctx.createOscillator();
    const ganancia = ctx.createGain();
    oscilador.type = "sine";
    oscilador.frequency.setValueAtTime(armonico.frecuencia, ahora);
    ganancia.gain.setValueAtTime(0.0001, ahora);
    ganancia.gain.exponentialRampToValueAtTime(armonico.volumen, ahora + 0.04);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + 4.2);

    oscilador.connect(ganancia);
    ganancia.connect(ctx.destination);
    oscilador.start(ahora);
    oscilador.stop(ahora + 4.25);
  }
}

function limpiarRampaVolumen(): void {
  if (intervaloRampaVolumen === null) {
    return;
  }
  window.clearInterval(intervaloRampaVolumen);
  intervaloRampaVolumen = null;
}

function obtenerReproductorMeditacion(urlAudio: string): HTMLAudioElement | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (!reproductorMeditacion) {
    reproductorMeditacion = new Audio();
    reproductorMeditacion.loop = true;
    reproductorMeditacion.preload = "none";
  }
  if (urlMeditacionCargada !== urlAudio) {
    urlMeditacionCargada = urlAudio;
    reproductorMeditacion.src = urlAudio;
  }
  return reproductorMeditacion;
}

export function ajustarVolumenMusicaMeditacion(
  nivelObjetivo: number,
  duracionMs: number = 900
): void {
  if (!reproductorMeditacion) {
    return;
  }
  limpiarRampaVolumen();

  const volumenFinal = Math.max(0, Math.min(1, nivelObjetivo));
  const volumenInicial = reproductorMeditacion.volume;
  const pasos = Math.max(1, Math.round(duracionMs / 50));
  let pasoActual = 0;

  intervaloRampaVolumen = window.setInterval(() => {
    if (!reproductorMeditacion) {
      limpiarRampaVolumen();
      return;
    }
    pasoActual += 1;
    const fraccion = Math.min(1, pasoActual / pasos);
    reproductorMeditacion.volume =
      volumenInicial + (volumenFinal - volumenInicial) * fraccion;

    if (fraccion >= 1) {
      limpiarRampaVolumen();
    }
  }, 50);
}

export async function iniciarMusicaMeditacion(
  urlAudio: string,
  volumenInicial: number = VOLUMEN_MEDITACION_NORMAL,
  reiniciar: boolean = false
): Promise<boolean> {
  const reproductor = obtenerReproductorMeditacion(urlAudio);
  if (!reproductor) {
    return false;
  }
  limpiarRampaVolumen();
  if (reiniciar) {
    reproductor.currentTime = 0;
  }
  reproductor.volume = Math.max(0, Math.min(1, volumenInicial));
  try {
    await reproductor.play();
    return true;
  } catch {
    return false;
  }
}

export function pausarMusicaMeditacion(): void {
  limpiarRampaVolumen();
  if (!reproductorMeditacion) {
    return;
  }
  reproductorMeditacion.pause();
}

export function detenerMusicaMeditacion(): void {
  limpiarRampaVolumen();
  if (!reproductorMeditacion) {
    return;
  }
  reproductorMeditacion.pause();
  reproductorMeditacion.currentTime = 0;
}

interface WakeLockNavegador {
  wakeLock?: {
    request: (tipo: "screen") => Promise<WakeLockSentinel>;
  };
}

export async function solicitarPantallaActiva(): Promise<WakeLockSentinel | null> {
  if (typeof navigator === "undefined") {
    return null;
  }
  const wakeLock = (navigator as unknown as WakeLockNavegador).wakeLock;
  if (!wakeLock) {
    return null;
  }
  try {
    return await wakeLock.request("screen");
  } catch {
    return null;
  }
}
