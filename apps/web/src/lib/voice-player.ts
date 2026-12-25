// Reproductor de voces pregrabadas con respaldo a la voz del dispositivo (speech.ts).
// Orden: grabación (si hay y se puede reproducir) → voz del navegador. Nunca deja una frase muda
// y nunca lanza errores hacia la pantalla.

import { beginDuck, currentVolumes } from './audio-bus'
import { speak, stopSpeech } from './speech'
import {
  EMPTY_MANIFEST, parseManifest, voiceUrlFor, allVoiceUrls, cleanForSpeech,
  type VoiceManifest,
} from './voice-lines'

export interface SpeakOpts { rate?: number; pitch?: number; volume?: number; mascot?: string }

export interface AudioLike {
  volume: number
  currentTime: number
  onended: (() => void) | null
  onerror: (() => void) | null
  play(): Promise<void>
  pause(): void
}

export interface PlayerDeps {
  fetchManifest: () => Promise<VoiceManifest>
  createAudio: (url: string) => AudioLike
  fallback: (text: string, opts?: SpeakOpts) => void
  stopFallback: () => void
  duck: () => () => void
  masterVolume: () => number
}

let manifestPromise: Promise<VoiceManifest> | null = null

async function fetchManifestFromNetwork(): Promise<VoiceManifest> {
  try {
    const res = await fetch('/voices/manifest.json', { cache: 'no-cache' })
    if (!res.ok) return EMPTY_MANIFEST
    return parseManifest(await res.json())   // si el servidor devolvió HTML, json() falla y cae al catch
  } catch {
    return EMPTY_MANIFEST
  }
}

/** El manifiesto se pide una sola vez por sesión; si falla, se vuelve a intentar la próxima. */
export function loadManifest(): Promise<VoiceManifest> {
  if (!manifestPromise) {
    manifestPromise = fetchManifestFromNetwork().then(m => {
      if (Object.keys(m.lines).length === 0) manifestPromise = null
      return m
    })
  }
  return manifestPromise
}

/** Solo para pruebas. */
export function resetVoicePlayer(): void { manifestPromise = null; current = null }

const defaultDeps = (): PlayerDeps => ({
  fetchManifest: loadManifest,
  createAudio: url => new Audio(url) as unknown as AudioLike,
  fallback: speak,
  stopFallback: stopSpeech,
  duck: beginDuck,
  masterVolume: () => currentVolumes().master,
})

let current: { audio: AudioLike; release: () => void } | null = null

function stopCurrent() {
  if (!current) return
  const { audio, release } = current
  current = null
  audio.onended = null
  audio.onerror = null
  try { audio.pause() } catch { /* ya terminó */ }
  release()
}

/**
 * Dice una frase de una mascota. Si la frase está en el guion y hay grabación, la reproduce;
 * si no, o si el navegador no puede reproducirla, usa la voz del dispositivo.
 * Devuelve cuál usó (útil para pruebas y analítica).
 */
export async function speakLine(
  mascot: string, text: string, opts?: SpeakOpts, deps: PlayerDeps = defaultDeps(),
): Promise<'recorded' | 'fallback'> {
  const spoken = cleanForSpeech(text)
  let url: string | null = null
  try { url = voiceUrlFor(await deps.fetchManifest(), mascot, text) } catch { url = null }
  if (!url) { deps.fallback(spoken, opts); return 'fallback' }

  stopCurrent()
  deps.stopFallback()
  let release: () => void = () => {}
  try {
    const audio = deps.createAudio(url)
    audio.volume = Math.max(0, Math.min(1, (opts?.volume ?? 0.9) * deps.masterVolume()))
    release = deps.duck()
    const done = () => { if (current?.audio === audio) current = null; release() }
    audio.onended = done
    audio.onerror = done
    current = { audio, release }
    // Por si el navegador no avisa el final: la ducking se libera sola tras un tiempo prudente.
    setTimeout(release, Math.max(4000, spoken.length * 120) + 2000)
    await audio.play()
    return 'recorded'
  } catch {
    // Formato no soportado (p. ej. WebM en iOS viejo), archivo sin caché y sin red, o bloqueo de autoplay.
    stopCurrent()
    release()
    deps.fallback(spoken, opts)
    return 'fallback'
  }
}

export function stopLine(deps: PlayerDeps = defaultDeps()): void {
  stopCurrent()
  deps.stopFallback()
}

// ── Precarga para uso sin conexión ───────────────────────────────────────────

export interface PrefetchDeps {
  fetchManifest: () => Promise<VoiceManifest>
  fetchFile: (url: string) => Promise<void>
  online: () => boolean
  saveData: () => boolean
}

const defaultPrefetchDeps = (): PrefetchDeps => ({
  fetchManifest: loadManifest,
  fetchFile: async url => { const r = await fetch(url); if (r.ok) await r.arrayBuffer() },
  online: () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  saveData: () => !!(navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData,
})

let prefetched = false

/**
 * Baja los audios para que queden en la caché del service worker (CacheFirst en /voices/).
 * No hace nada con el ahorro de datos activo o sin conexión. Devuelve cuántos archivos pidió.
 */
export async function prefetchVoices(deps: PrefetchDeps = defaultPrefetchDeps()): Promise<number> {
  if (prefetched || !deps.online() || deps.saveData()) return 0
  const urls = allVoiceUrls(await deps.fetchManifest())
  if (urls.length === 0) return 0
  prefetched = true
  let n = 0
  for (const u of urls) {
    try { await deps.fetchFile(u); n++ } catch { prefetched = false; break }   // un fallo: se reintenta la próxima partida
  }
  return n
}

/** Solo para pruebas. */
export function resetPrefetch(): void { prefetched = false }
