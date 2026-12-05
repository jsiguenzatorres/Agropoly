// Ajustes de efectos (vibración, sacudida, partículas, ambiente, calidad).
// Se guardan en localStorage. Cada bloque de la Fase 5 agrega su fila al panel
// cuando su efecto existe; los demás ya tienen su clave aquí para no migrar después.

import { create } from 'zustand'
import {
  detectTier, prefersReducedMotion, resolveQuality,
  type DeviceTier, type ResolvedQuality,
} from './device-tier'

export type FxQuality = 'auto' | 'alta' | 'baja'

export interface FxSettings {
  haptics: boolean
  shake: boolean
  particles: boolean
  ambience: boolean
  quality: FxQuality
}

export const FX_STORAGE_KEY = 'agropoly:fx-settings'

export const DEFAULT_FX_SETTINGS: FxSettings = {
  haptics: true,
  shake: true,
  particles: true,
  ambience: true,
  quality: 'auto',
}

const QUALITIES: readonly FxQuality[] = ['auto', 'alta', 'baja']

/** Lee el JSON guardado; ignora claves raras o de tipo incorrecto. */
export function parseFxSettings(raw: string | null | undefined): FxSettings {
  const out: FxSettings = { ...DEFAULT_FX_SETTINGS }
  if (!raw) return out
  try {
    const data: unknown = JSON.parse(raw)
    if (!data || typeof data !== 'object') return out
    const o = data as Record<string, unknown>
    for (const k of ['haptics', 'shake', 'particles', 'ambience'] as const) {
      if (typeof o[k] === 'boolean') out[k] = o[k] as boolean
    }
    if (typeof o.quality === 'string' && QUALITIES.includes(o.quality as FxQuality)) {
      out.quality = o.quality as FxQuality
    }
  } catch { /* JSON dañado: se usan los valores por defecto */ }
  return out
}

function load(): FxSettings {
  try { return parseFxSettings(localStorage.getItem(FX_STORAGE_KEY)) } catch { return { ...DEFAULT_FX_SETTINGS } }
}

interface FxStore extends FxSettings {
  set: (patch: Partial<FxSettings>) => void
}

export const useFxSettings = create<FxStore>((set, get) => ({
  ...load(),
  set: patch => {
    set(patch)
    const { haptics, shake, particles, ambience, quality } = get()
    try {
      localStorage.setItem(FX_STORAGE_KEY, JSON.stringify({ haptics, shake, particles, ambience, quality }))
    } catch { /* cuota / modo privado */ }
  },
}))

export interface ResolvedFx {
  haptics: boolean
  /** Sacudida de cámara: nunca con "reducir movimiento" ni en calidad baja. */
  shake: boolean
  /** Factor de cantidad de partículas: 0 = apagadas, 1 = completas. */
  particleScale: number
  ambience: boolean
  quality: ResolvedQuality
}

/** Combina lo que eligió el jugador con la gama del dispositivo y la accesibilidad. */
export function resolveFx(
  s: FxSettings,
  tier: DeviceTier,
  reducedMotion: boolean,
): ResolvedFx {
  const quality = resolveQuality(s.quality, tier)
  const motionOk = !reducedMotion
  return {
    haptics: s.haptics,
    shake: s.shake && motionOk && quality === 'alta',
    particleScale: s.particles && motionOk ? (quality === 'alta' ? 1 : 0.4) : 0,
    ambience: s.ambience,
    quality,
  }
}

/** Valores efectivos ahora mismo (lee el store, el dispositivo y el sistema). */
export function currentFx(): ResolvedFx {
  const { haptics, shake, particles, ambience, quality } = useFxSettings.getState()
  return resolveFx({ haptics, shake, particles, ambience, quality }, detectTier(), prefersReducedMotion())
}
