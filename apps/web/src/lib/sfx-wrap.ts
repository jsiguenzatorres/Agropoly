// Variación aleatoria de sonidos: cada reproducción cambia un poco el tono y el volumen
// para que no suene idéntico. La variación es UNA por llamada (no por nota), así los
// acordes y arpegios conservan sus intervalos.

export interface Variation { pitch: number; volume: number }

const NEUTRAL: Variation = { pitch: 1, volume: 1 }
let current: Variation = NEUTRAL

export const PITCH_VARIATION = 0.04   // ±4 %
export const VOLUME_VARIATION = 0.08  // ±8 %

export function currentVariation(): Variation { return current }

export function makeVariation(
  rng: () => number = Math.random,
  pitchPct = PITCH_VARIATION,
  volumePct = VOLUME_VARIATION,
): Variation {
  return {
    pitch: 1 + (rng() * 2 - 1) * pitchPct,
    volume: 1 + (rng() * 2 - 1) * volumePct,
  }
}

/** Ejecuta fn con una variación fija (útil para notas programadas con setTimeout). */
export function runWithVariation<T>(v: Variation, fn: () => T): T {
  const prev = current
  current = v
  try { return fn() } finally { current = prev }
}

export interface WrapOptions {
  rng?: () => number
  /** Se llama después de cada sonido (aunque el audio falle), con el nombre del método. */
  onPlay?: (name: string) => void
}

/** Envuelve cada método de `raw`: aplica variación y avisa con onPlay. */
export function wrapSfx<T extends Record<string, () => void>>(raw: T, opts: WrapOptions = {}): T {
  const out = {} as Record<string, () => void>
  for (const name of Object.keys(raw)) {
    out[name] = () => {
      try {
        runWithVariation(makeVariation(opts.rng), raw[name])
      } finally {
        try { opts.onPlay?.(name) } catch { /* el háptico nunca debe romper el juego */ }
      }
    }
  }
  return out as T
}
