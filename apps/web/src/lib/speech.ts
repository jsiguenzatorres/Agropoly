// Browser-native speech synthesis wrapper. Locks to a Spanish voice (Latin American first) and
// gives each mascot its own voice or tone — see narrators.ts.

import { beginDuck } from './audio-bus'
import { narratorFor, pickVoice, voiceTone } from './narrators'
import { cleanForSpeech } from './voice-lines'

export interface SpeechOpts { rate?: number; pitch?: number; volume?: number; mascot?: string }

let allVoices: SpeechSynthesisVoice[] = []
let cachedVoice: SpeechSynthesisVoice | null = null
let fallbackVoice: SpeechSynthesisVoice | null = null
let probed = false

function probe() {
  if (probed || typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) {
    // Voices load async on some browsers — re-probe on event
    window.speechSynthesis.onvoiceschanged = () => { probed = false; probe() }
    return
  }
  allVoices = voices
  cachedVoice = pickVoice(voices, narratorFor('don_fomento'))
  // Last-resort fallback: pick the system default voice (likely English) so users hear *something*
  // instead of silence. Preferable for diagnostic + accessibility even if it sounds wrong.
  fallbackVoice = voices.find(v => v.default) ?? voices[0] ?? null
  probed = true
  if (cachedVoice) {
    console.info(`[speech] Spanish voice: ${cachedVoice.name} (${cachedVoice.lang})`)
  } else if (fallbackVoice) {
    console.warn(`[speech] No Spanish voice installed. Falling back to "${fallbackVoice.name}" (${fallbackVoice.lang}) — accent will be wrong but narration will be audible.`)
  } else {
    console.warn('[speech] No voices available at all — speech disabled.')
  }
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function hasSpanishVoice(): boolean {
  probe()
  return cachedVoice !== null
}

export function speak(text: string, opts?: SpeechOpts) {
  if (!isSpeechSupported()) return
  probe()
  const narrator = narratorFor(opts?.mascot)
  // Prefer Spanish voice; fall back to the system default so users still hear narration
  const spanish = pickVoice(allVoices, narrator)
  const voice = spanish ?? fallbackVoice
  const spoken = cleanForSpeech(text)
  if (!voice || !spoken) return
  const tone = voiceTone(narrator, spanish?.name ?? null)
  window.speechSynthesis.cancel()
  const utter = new SpeechSynthesisUtterance(spoken)
  utter.voice = voice
  // Force es-* lang on the utterance even when the voice is English — helps engines
  // that respect the lang hint over the assigned voice, and signals SSML/captions correctly.
  utter.lang = spanish ? spanish.lang : 'es-419'
  utter.rate   = opts?.rate   ?? tone.rate
  utter.pitch  = opts?.pitch  ?? tone.pitch
  utter.volume = opts?.volume ?? 0.85
  // Mientras habla la voz, la música y el ambiente bajan (5.3). Se libera al terminar, fallar o,
  // por si el navegador no avisa, al pasar el tiempo estimado de la frase.
  const release = beginDuck()
  utter.onend = release
  utter.onerror = release
  setTimeout(release, Math.max(3000, spoken.length * 90) + 1500)
  window.speechSynthesis.speak(utter)
}

export function stopSpeech() {
  if (!isSpeechSupported()) return
  window.speechSynthesis.cancel()
}

// Debug helper — list all voices in console
export function listVoices() {
  if (!isSpeechSupported()) return
  const voices = window.speechSynthesis.getVoices()
  console.table(voices.map(v => ({ name: v.name, lang: v.lang, default: v.default, localService: v.localService })))
}

/** Voz principal del narrador, para el botón de ajustes. */
export function currentVoice(): { active: string | null; lang: string; isSpanish: boolean } {
  probe()
  const v = cachedVoice ?? fallbackVoice
  return { active: v?.name ?? null, lang: v?.lang ?? '', isSpanish: !!cachedVoice }
}

// Expose to window in dev for quick console diagnosis: `__speech.test()` or `__speech.list()`
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  ;(window as unknown as { __speech: object }).__speech = {
    test: () => speak('Hola, soy la voz del Banco de Fomento Agropecuario.'),
    list: listVoices,
    has:  hasSpanishVoice,
    current: currentVoice,
  }
}
