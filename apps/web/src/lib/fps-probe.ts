// Mide los fotogramas por segundo durante unos segundos al iniciar la partida.
// Si el dispositivo va lento, la calidad "Auto" baja sola (menos partículas, sin sacudida).
// Se descarta la medición si la pestaña estuvo oculta (daría un falso "lento").

import { classifyFps, type FpsClass } from './fx-math'

export interface FpsProbeOptions {
  /** Espera inicial para no medir la carga de texturas (ms). */
  delayMs?: number
  /** Duración de la medición (ms). */
  durationMs?: number
  onResult: (result: FpsClass, medianMs: number | null) => void
}

export function startFpsProbe({ delayMs = 3000, durationMs = 3000, onResult }: FpsProbeOptions): () => void {
  let cancelled = false
  let raf = 0
  let hidden = false

  const onVis = () => { if (document.hidden) hidden = true }
  document.addEventListener('visibilitychange', onVis)

  const cleanup = () => {
    cancelled = true
    clearTimeout(startTimer)
    cancelAnimationFrame(raf)
    document.removeEventListener('visibilitychange', onVis)
  }

  const startTimer = setTimeout(() => {
    if (cancelled) return
    if (document.hidden) hidden = true
    const deltas: number[] = []
    let last = 0
    let t0 = 0
    const tick = (now: number) => {
      if (cancelled) return
      if (!t0) t0 = now
      if (last) deltas.push(now - last)
      last = now
      if (now - t0 < durationMs) {
        raf = requestAnimationFrame(tick)
        return
      }
      document.removeEventListener('visibilitychange', onVis)
      if (hidden) { onResult('unknown', null); return }
      const sorted = deltas.filter(x => x > 0).sort((a, b) => a - b)
      const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null
      onResult(classifyFps(deltas), median)
    }
    raf = requestAnimationFrame(tick)
  }, delayMs)

  return cleanup
}
