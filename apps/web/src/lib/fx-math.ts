// Cálculos puros de los efectos visuales (sin DOM): se prueban con vitest.

/** Pérdidas menores a este monto no sacuden la pantalla (solo lo que pesa). */
export const SHAKE_MIN_AMOUNT = 200
/** A partir de este monto la sacudida es máxima. */
export const SHAKE_MAX_AMOUNT = 1500

/** 0 = sin sacudida; 0.25–1 según el monto perdido. */
export function lossShakeIntensity(amount: number): number {
  if (!Number.isFinite(amount) || amount < SHAKE_MIN_AMOUNT) return 0
  const t = Math.min(1, (amount - SHAKE_MIN_AMOUNT) / (SHAKE_MAX_AMOUNT - SHAKE_MIN_AMOUNT))
  return 0.25 + 0.75 * t
}

/** Cantidad de partículas según el factor de calidad (0 = ninguna). */
export function scaledCount(base: number, scale: number): number {
  if (!(scale > 0) || base <= 0) return 0
  return Math.max(1, Math.round(base * Math.min(1, scale)))
}

export type ShakeFrame = { transform: string; offset: number }

export function shakeDuration(intensity: number): number {
  return Math.round(220 + 280 * clamp01(intensity))
}

/** Fotogramas de una sacudida que se va apagando; el último vuelve a la posición original. */
export function shakeKeyframes(intensity: number, rng: () => number = Math.random, steps = 8): ShakeFrame[] {
  const k = clamp01(intensity)
  const frames: ShakeFrame[] = []
  for (let i = 0; i < steps; i++) {
    const decay = 1 - i / steps
    const amp = (4 + 10 * k) * decay
    const dx = (rng() * 2 - 1) * amp
    const dy = (rng() * 2 - 1) * amp * 0.6
    const rot = (rng() * 2 - 1) * 0.4 * k * decay
    frames.push({
      transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(3)}deg)`,
      offset: i / steps,
    })
  }
  frames.push({ transform: 'translate(0px, 0px) rotate(0deg)', offset: 1 })
  return frames
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t)
  return 1 - Math.pow(1 - x, 3)
}

/** Valor intermedio de un contador animado (t de 0 a 1). */
export function tweenValue(from: number, to: number, t: number): number {
  if (t >= 1) return to
  return Math.round(from + (to - from) * easeOutCubic(t))
}

export type FpsClass = 'low' | 'ok' | 'unknown'
export const MIN_FPS_SAMPLES = 3    // con 3 s de medición, menos de ~1 fps ya es lentísimo
export const LOW_FPS_MEDIAN_MS = 40   // mediana > 40 ms ≈ menos de 25 fps

/**
 * Clasifica el rendimiento con la mediana de los tiempos entre fotogramas (ms).
 * Un equipo muy lento produce POCAS muestras: eso no es "desconocido", es justo el caso lento.
 */
export function classifyFps(frameDeltasMs: number[]): FpsClass {
  const d = frameDeltasMs.filter(x => Number.isFinite(x) && x > 0)
  if (d.length < MIN_FPS_SAMPLES) return 'unknown'
  const sorted = [...d].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  return median > LOW_FPS_MEDIAN_MS ? 'low' : 'ok'
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x))
}
