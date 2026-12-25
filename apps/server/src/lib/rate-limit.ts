// Cupos por clave (dirección IP) en ventanas fijas. Vive en memoria: hay un solo proceso.
// Nginx ya frena en la versión pública; esto cubre también la red interna, que no lo tiene.

export interface Limiter {
  /** Suma `weight` al cupo de la clave. false = se pasó. */
  hit(key: string, weight?: number, now?: number): boolean
  /** ¿Ya no le queda cupo? No suma nada. */
  blocked(key: string, now?: number): boolean
  clear(): void
}

export function createLimiter(max: number, windowMs: number): Limiter {
  const windows = new Map<string, { used: number; until: number }>()
  const live = (key: string, now: number) => {
    const w = windows.get(key)
    return w && w.until > now ? w : null
  }
  return {
    hit(key, weight = 1, now = Date.now()) {
      if (windows.size > 10_000) {
        for (const [k, w] of windows) if (w.until <= now) windows.delete(k)
      }
      let w = live(key, now)
      if (!w) { w = { used: 0, until: now + windowMs }; windows.set(key, w) }
      w.used += weight
      return w.used <= max
    },
    blocked(key, now = Date.now()) {
      return (live(key, now)?.used ?? 0) >= max
    },
    clear() { windows.clear() },
  }
}
