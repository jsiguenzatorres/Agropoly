// Estado compartido del audio: atenuación mientras habla una mascota y volúmenes del jugador.
// No depende de Tone, así lo pueden usar la voz (speech.ts), los efectos (sfx.ts) y la música.

import { useFxSettings } from './fx-settings'
import { clamp01, type Volumes } from './audio-mix'

// ─── Atenuación (ducking) ────────────────────────────────────────────────────

let duckCount = 0
const duckListeners = new Set<() => void>()

export function isDucked(): boolean { return duckCount > 0 }

/** Empieza una atenuación. Devuelve la función que la libera (se puede llamar más de una vez sin efecto extra). */
export function beginDuck(): () => void {
  duckCount++
  duckListeners.forEach(l => l())
  let released = false
  return () => {
    if (released) return
    released = true
    duckCount = Math.max(0, duckCount - 1)
    duckListeners.forEach(l => l())
  }
}

export function onDuckChange(listener: () => void): () => void {
  duckListeners.add(listener)
  return () => { duckListeners.delete(listener) }
}

/** Solo para pruebas. */
export function resetDuck(): void { duckCount = 0 }

// ─── Volúmenes ───────────────────────────────────────────────────────────────

export function currentVolumes(): Volumes {
  const s = useFxSettings.getState()
  return {
    master: clamp01(s.volMaster),
    music: clamp01(s.volMusic),
    ambience: clamp01(s.volAmbience),
    ambienceOn: s.ambience,
  }
}

/** Volumen general aplicado a los efectos de sonido (sfx). */
export function sfxMasterGain(): number {
  return clamp01(useFxSettings.getState().volMaster)
}
