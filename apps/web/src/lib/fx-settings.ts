// Ajustes de efectos (vibración, sacudida, partículas, ambiente, escenario, cámara, calidad).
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
  /** Escenario vivo: luz que cambia, nubes, neblina, fichas y banderas animadas. */
  scenery: boolean
  /** Zoom corto de cámara al comprar o caer en Riesgo. */
  cinematic: boolean
  quality: FxQuality
  /** Volúmenes (0..1): general (también efectos de sonido), música y ambiente por región. */
  volMaster: number
  volMusic: number
  volAmbience: number
}

/** Interruptores y calidad: lo que necesita `resolveFx` (los volúmenes no dependen del dispositivo). */
export type FxToggles = Pick<FxSettings, 'haptics' | 'shake' | 'particles' | 'ambience' | 'scenery' | 'cinematic' | 'quality'>

export const FX_STORAGE_KEY = 'agropoly:fx-settings'

export const DEFAULT_FX_SETTINGS: FxSettings = {
  haptics: true,
  shake: true,
  particles: true,
  ambience: true,
  scenery: true,
  cinematic: true,
  quality: 'auto',
  volMaster: 1,
  volMusic: 1,
  volAmbience: 0.7,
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
    for (const k of ['haptics', 'shake', 'particles', 'ambience', 'scenery', 'cinematic'] as const) {
      if (typeof o[k] === 'boolean') out[k] = o[k] as boolean
    }
    for (const k of ['volMaster', 'volMusic', 'volAmbience'] as const) {
      const v = o[k]
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(1, Math.max(0, v))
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
    const {
      haptics, shake, particles, ambience, scenery, cinematic, quality, volMaster, volMusic, volAmbience,
    } = get()
    try {
      localStorage.setItem(FX_STORAGE_KEY, JSON.stringify({
        haptics, shake, particles, ambience, scenery, cinematic, quality, volMaster, volMusic, volAmbience,
      }))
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
  /** Escenario vivo: solo en calidad alta y sin "reducir movimiento". */
  scenery: boolean
  /** Cámara cinematográfica: solo en calidad alta y sin "reducir movimiento". */
  cinematic: boolean
  quality: ResolvedQuality
}

/** Combina lo que eligió el jugador con la gama del dispositivo y la accesibilidad. */
export function resolveFx(
  s: FxToggles,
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
    scenery: s.scenery && motionOk && quality === 'alta',
    cinematic: s.cinematic && motionOk && quality === 'alta',
    quality,
  }
}

/** Valores efectivos ahora mismo (lee el store, el dispositivo y el sistema). */
export function currentFx(): ResolvedFx {
  const { haptics, shake, particles, ambience, scenery, cinematic, quality } = useFxSettings.getState()
  return resolveFx({ haptics, shake, particles, ambience, scenery, cinematic, quality }, detectTier(), prefersReducedMotion())
}
