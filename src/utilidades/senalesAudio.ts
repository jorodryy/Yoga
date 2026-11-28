let contextoAudio: AudioContext | null = null;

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
