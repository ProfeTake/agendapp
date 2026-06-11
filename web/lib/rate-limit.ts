// Rate limiting del endpoint /api/send-otp (TDD §2.2):
// máximo 3 intentos por IP y por teléfono cada 10 minutos.
// Implementación en memoria, suficiente para una instancia serverless tibia;
// en producción con varias regiones conviene moverlo a Upstash/Redis.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;

const globalAny = globalThis as unknown as { __agendappRate?: Map<string, number[]> };
function buckets(): Map<string, number[]> {
  if (!globalAny.__agendappRate) globalAny.__agendappRate = new Map();
  return globalAny.__agendappRate;
}

/** Registra un intento y devuelve true si la clave sigue dentro del límite. */
export function allowAttempt(key: string): boolean {
  const now = Date.now();
  const map = buckets();
  const recent = (map.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    map.set(key, recent);
    return false;
  }
  recent.push(now);
  map.set(key, recent);
  return true;
}

export function rateLimitOtp(ip: string, phone: string): boolean {
  // Ambas claves deben estar dentro del límite.
  return allowAttempt(`ip:${ip}`) && allowAttempt(`phone:${phone}`);
}
