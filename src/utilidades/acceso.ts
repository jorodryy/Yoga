const CLAVE_STORAGE_TOKEN = "animalyoga_acceso_v2";
const CLAVE_STORAGE_INTENTOS = "animalyoga_intentos_v1";
const SAL_PBKDF2_HEX = "9f4c2a81e7b305d64a19c8e27b30f154";
const ITERACIONES_PBKDF2 = 250_000;
const HASH_TOKEN_VALIDO =
  "7c7b750b13885dd04f351eb1a6b1ddefeb8172b14697c50d341db0492bba3132";
const MAX_INTENTOS_SEGUIDOS = 5;
const ENFRIAMIENTO_SEG = 30;
const MAX_LARGO_CLAVE = 128;

interface EstadoIntentos {
  fallidos: number;
  bloqueadoHastaMs: number;
}

export interface ResultadoValidacionAcceso {
  autorizado: boolean;
  error?: string;
  segundosEspera?: number;
}

function bytesAHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let salida = "";
  for (let idx = 0; idx < bytes.length; idx++) {
    salida += bytes[idx].toString(16).padStart(2, "0");
  }
  return salida;
}

function convertirHexABytes(hex: string): Uint8Array<ArrayBuffer> {
  const longitud = hex.length / 2;
  const bytes = new Uint8Array(new ArrayBuffer(longitud));
  for (let idx = 0; idx < longitud; idx++) {
    bytes[idx] = Number.parseInt(hex.slice(idx * 2, idx * 2 + 2), 16);
  }
  return bytes;
}

function compararTiempoConstante(izquierda: string, derecha: string): boolean {
  if (izquierda.length !== derecha.length) {
    return false;
  }
  let diferencia = 0;
  for (let idx = 0; idx < izquierda.length; idx++) {
    diferencia |= izquierda.charCodeAt(idx) ^ derecha.charCodeAt(idx);
  }
  return diferencia === 0;
}

async function calcularSha256Hex(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(texto);
  const resumen = await window.crypto.subtle.digest("SHA-256", datos);
  return bytesAHex(resumen);
}

async function derivarTokenPbkdf2(clave: string): Promise<string> {
  const materialClave = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(clave),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bitsDerivados = await window.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: convertirHexABytes(SAL_PBKDF2_HEX),
      iterations: ITERACIONES_PBKDF2,
      hash: "SHA-256",
    },
    materialClave,
    256
  );
  return bytesAHex(bitsDerivados);
}

function leerEstadoIntentos(): EstadoIntentos {
  if (typeof window === "undefined") {
    return { fallidos: 0, bloqueadoHastaMs: 0 };
  }
  try {
    const crudo = window.localStorage.getItem(CLAVE_STORAGE_INTENTOS);
    if (!crudo) {
      return { fallidos: 0, bloqueadoHastaMs: 0 };
    }
    const parseado = JSON.parse(crudo);
    return {
      fallidos: Number(parseado?.fallidos) || 0,
      bloqueadoHastaMs: Number(parseado?.bloqueadoHastaMs) || 0,
    };
  } catch {
    return { fallidos: 0, bloqueadoHastaMs: 0 };
  }
}

function guardarEstadoIntentos(estado: EstadoIntentos): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(CLAVE_STORAGE_INTENTOS, JSON.stringify(estado));
  } catch {
    return;
  }
}

function limpiarEstadoIntentos(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(CLAVE_STORAGE_INTENTOS);
  } catch {
    return;
  }
}

function registrarIntentoFallido(): number {
  const estadoActual = leerEstadoIntentos();
  const nuevosFallidos = estadoActual.fallidos + 1;
  if (nuevosFallidos >= MAX_INTENTOS_SEGUIDOS) {
    guardarEstadoIntentos({
      fallidos: 0,
      bloqueadoHastaMs: Date.now() + ENFRIAMIENTO_SEG * 1000,
    });
    return ENFRIAMIENTO_SEG;
  }
  guardarEstadoIntentos({
    fallidos: nuevosFallidos,
    bloqueadoHastaMs: 0,
  });
  return 0;
}

export function obtenerSegundosBloqueo(): number {
  const estado = leerEstadoIntentos();
  const ahora = Date.now();
  if (estado.bloqueadoHastaMs <= ahora) {
    return 0;
  }
  const limiteMaxMs = ahora + ENFRIAMIENTO_SEG * 1000;
  const hastaAcotado = Math.min(estado.bloqueadoHastaMs, limiteMaxMs);
  return Math.max(1, Math.ceil((hastaAcotado - ahora) / 1000));
}

export function tieneTokenGuardado(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    const token = window.localStorage.getItem(CLAVE_STORAGE_TOKEN);
    return Boolean(token && token.length === 64);
  } catch {
    return false;
  }
}

export async function verificarAccesoGuardado(): Promise<boolean> {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return false;
  }
  let tokenGuardado: string | null = null;
  try {
    tokenGuardado = window.localStorage.getItem(CLAVE_STORAGE_TOKEN);
  } catch {
    return false;
  }
  if (!tokenGuardado) {
    return false;
  }
  const hashToken = await calcularSha256Hex(tokenGuardado);
  if (compararTiempoConstante(hashToken, HASH_TOKEN_VALIDO)) {
    return true;
  }
  try {
    window.localStorage.removeItem(CLAVE_STORAGE_TOKEN);
  } catch {
    return false;
  }
  return false;
}

export async function validarYGuardarAcceso(
  claveIngresada: string
): Promise<ResultadoValidacionAcceso> {
  const bloqueoActivo = obtenerSegundosBloqueo();
  if (bloqueoActivo > 0) {
    return {
      autorizado: false,
      error: `Hiciste varios intentos seguidos. Espera ${bloqueoActivo} s y vuelve a intentarlo.`,
      segundosEspera: bloqueoActivo,
    };
  }

  if (typeof window === "undefined" || !window.crypto?.subtle) {
    return {
      autorizado: false,
      error: "Abre la página desde su dirección segura (HTTPS) para poder entrar.",
    };
  }

  const claveLimpia = claveIngresada.trim();
  if (!claveLimpia) {
    return {
      autorizado: false,
      error: "Escribe tu clave antes de entrar.",
    };
  }

  if (claveLimpia.length > MAX_LARGO_CLAVE) {
    return {
      autorizado: false,
      error: "Esa clave no coincide. Revísala e intenta de nuevo.",
    };
  }

  const tokenDerivado = await derivarTokenPbkdf2(claveLimpia);
  const hashToken = await calcularSha256Hex(tokenDerivado);

  if (!compararTiempoConstante(hashToken, HASH_TOKEN_VALIDO)) {
    const segundosBloqueo = registrarIntentoFallido();
    if (segundosBloqueo > 0) {
      return {
        autorizado: false,
        error: `Hiciste varios intentos seguidos. Espera ${segundosBloqueo} s y vuelve a intentarlo.`,
        segundosEspera: segundosBloqueo,
      };
    }
    return {
      autorizado: false,
      error: "Esa clave no coincide. Revísala e intenta de nuevo.",
    };
  }

  limpiarEstadoIntentos();
  try {
    window.localStorage.setItem(CLAVE_STORAGE_TOKEN, tokenDerivado);
  } catch {
    return { autorizado: true };
  }
  return { autorizado: true };
}
