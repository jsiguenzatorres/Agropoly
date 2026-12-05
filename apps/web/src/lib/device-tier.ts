// Nivel del dispositivo (gama) y preferencias de accesibilidad del sistema.
// Se usa para decidir cuántos efectos activar sin pedirle nada al jugador.
// Solo "pistas" del navegador (memoria, núcleos, ahorro de datos): no mide FPS.

export type DeviceTier = 'low' | 'medium' | 'high'
export type ResolvedQuality = 'alta' | 'baja'

export interface TierHints {
  /** navigator.deviceMemory en GB (solo Chromium; máximo reportado = 8) */
  memoryGB?: number
  /** navigator.hardwareConcurrency */
  cores?: number
  /** navigator.connection.saveData */
  saveData?: boolean
}

export function tierFromHints(h: TierHints): DeviceTier {
  if (h.saveData) return 'low'
  if (h.memoryGB !== undefined && h.memoryGB <= 2) return 'low'
  if (h.cores !== undefined && h.cores <= 2) return 'low'
  const memoryOk = h.memoryGB === undefined || h.memoryGB >= 4
  if (h.cores !== undefined && h.cores >= 8 && memoryOk) return 'high'
  return 'medium'
}

interface NavigatorLike {
  deviceMemory?: number
  hardwareConcurrency?: number
  connection?: { saveData?: boolean }
}

export function readTierHints(nav?: NavigatorLike): TierHints {
  const n = nav ?? (typeof navigator !== 'undefined' ? (navigator as NavigatorLike) : undefined)
  if (!n) return {}
  return {
    memoryGB: typeof n.deviceMemory === 'number' ? n.deviceMemory : undefined,
    cores: typeof n.hardwareConcurrency === 'number' ? n.hardwareConcurrency : undefined,
    saveData: n.connection?.saveData === true,
  }
}

let cachedTier: DeviceTier | null = null

export function detectTier(): DeviceTier {
  if (!cachedTier) cachedTier = tierFromHints(readTierHints())
  return cachedTier
}

/** "auto" decide por la gama; "alta"/"baja" fuerzan la elección del jugador. */
export function resolveQuality(
  quality: 'auto' | ResolvedQuality,
  tier: DeviceTier,
): ResolvedQuality {
  if (quality === 'alta' || quality === 'baja') return quality
  return tier === 'low' ? 'baja' : 'alta'
}

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
