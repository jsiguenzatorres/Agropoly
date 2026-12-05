// Vibración táctil (Android/Chrome). En iOS Safari navigator.vibrate no existe: no hace nada.
// Los patrones son [vibrar, pausa, vibrar, ...] en milisegundos.

import { useFxSettings } from './fx-settings'

export type HapticName =
  | 'dice' | 'buy' | 'rent' | 'tax' | 'card' | 'jail' | 'go' | 'passGo' | 'win'
  | 'doubles' | 'bankruptcy' | 'hotel' | 'land' | 'achievement' | 'toggle'

export const HAPTIC_PATTERNS: Record<HapticName, number[]> = {
  dice:        [15, 30, 15],
  buy:         [25, 30, 45],
  rent:        [70],
  tax:         [70],
  card:        [20],
  jail:        [80, 40, 80],
  go:          [20, 30, 20, 30, 40],
  passGo:      [20, 30, 20, 30, 40],
  win:         [40, 60, 40, 60, 120],
  doubles:     [20, 40, 20],
  bankruptcy:  [120, 60, 200],
  hotel:       [30, 30, 30, 30, 80],
  land:        [10],
  achievement: [15, 25, 15],
  toggle:      [15],
}

export function patternFor(name: string): number[] | null {
  return Object.prototype.hasOwnProperty.call(HAPTIC_PATTERNS, name)
    ? HAPTIC_PATTERNS[name as HapticName]
    : null
}

export interface HapticDeps {
  enabled: () => boolean
  vibrate: ((pattern: number[]) => boolean) | null
}

function defaultDeps(): HapticDeps {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  return {
    enabled: () => useFxSettings.getState().haptics,
    vibrate: nav && typeof nav.vibrate === 'function' ? p => nav.vibrate(p) : null,
  }
}

export function isHapticsSupported(): boolean {
  return defaultDeps().vibrate !== null
}

/** Devuelve true si se envió la vibración. Nunca lanza error. */
export function playHaptic(name: string, deps: HapticDeps = defaultDeps()): boolean {
  const pattern = patternFor(name)
  if (!pattern || !deps.vibrate || !deps.enabled()) return false
  try { return deps.vibrate(pattern) } catch { return false }
}
