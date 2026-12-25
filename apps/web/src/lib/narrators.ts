// Quién narra: nombre visible, voz masculina o femenina y tono de cada mascota.
// Todo lo que sea "cambiarle el nombre o la voz a un personaje" se hace aquí.

import type { MascotId } from './mascot-dialogues'

export type Gender = 'm' | 'f'

export interface Narrator {
  name: string
  gender: Gender
  pitch: number
  rate: number
  /** Si el dispositivo trae varias voces del mismo género, cada personaje toma una distinta. */
  slot: number
  color: string
}

export const NARRATORS: Record<MascotId, Narrator> = {
  don_fomento: { name: 'Don Fomento', gender: 'm', pitch: 0.85, rate: 0.95, slot: 0, color: '#1B6B2F' },
  don_cafe:    { name: 'Don Café',    gender: 'm', pitch: 0.98, rate: 0.98, slot: 1, color: '#7B4A2D' },
  la_tormenta: { name: 'La Tormenta', gender: 'm', pitch: 0.7,  rate: 0.88, slot: 2, color: '#404858' },
  maicita:     { name: 'Maicita',     gender: 'f', pitch: 1.35, rate: 1.0,  slot: 0, color: '#B8860B' },
  la_canche:   { name: 'La Canche',   gender: 'f', pitch: 1.15, rate: 1.0,  slot: 1, color: '#C2407A' },
  la_vaquita:  { name: 'La Vaquita',  gender: 'f', pitch: 1.0,  rate: 0.95, slot: 2, color: '#2A5A7A' },
}

export function narratorFor(id: string | undefined): Narrator {
  return NARRATORS[id as MascotId] ?? NARRATORS.don_fomento
}

// ── Elección de la voz del dispositivo ───────────────────────────────────────

export interface VoiceLike { name: string; lang: string }

// Latinoamérica primero (El Salvador y vecinos); España solo si no hay otra cosa.
const LOCALES = [
  'es-sv', 'es-419', 'es-mx', 'es-us', 'es-gt', 'es-hn', 'es-ni', 'es-cr', 'es-pa',
  'es-co', 'es-ve', 'es-do', 'es-pr', 'es-cu', 'es-pe', 'es-ec', 'es-bo', 'es-cl', 'es-ar', 'es-uy', 'es-py',
]
const SPAIN_RANK = 1000

/** Menor es mejor; null si la voz no es en español. */
export function localeRank(voice: VoiceLike): number | null {
  const lang = voice.lang.replace('_', '-').toLowerCase()
  if (!lang.startsWith('es')) return /spanish|español/i.test(voice.name) ? SPAIN_RANK + 1 : null
  if (lang.startsWith('es-es')) return SPAIN_RANK
  const i = LOCALES.findIndex(l => lang === l || lang.startsWith(`${l}-`))
  return i >= 0 ? i : LOCALES.length   // "es" a secas u otra variante
}

// Los navegadores no dicen si una voz es de hombre o de mujer: se deduce del nombre.
const FEMALE = /\b(female|mujer|sabina|paulina|monica|lorena|dalia|helena|laura|elvira|soledad|angelica|isabela|marisol|paloma|ximena|salome|valentina|camila|catalina|andrea|karla|marta|nuria|teresa|yolanda|francisca|belkys|sofia|tania|vanessa|elena|karina|margarita|amalia|lupe|penelope|conchita|lucia|mia)\b/i
const MALE = /\b(male|hombre|raul|jorge|juan|diego|carlos|pablo|alvaro|rodrigo|andres|miguel|enrique|tomas|gerardo|emilio|alonso|sebastian|federico|manuel|roberto|mario|gonzalo|mateo|victor|javier|luciano|marcelo|dario|julio|cecilio|jaime|cristian|arnau)\b/i

export function genderOfVoice(name: string): Gender | null {
  const plain = name.normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (FEMALE.test(plain)) return 'f'   // antes que MALE: "female" contiene "male"
  return MALE.test(plain) ? 'm' : null
}

const isNatural = (v: VoiceLike) => /natural|neural|online|premium|enhanced|mejorada/i.test(v.name)

/** La mejor voz para un personaje: acento latino primero y, dentro de eso, su mismo género. */
export function pickVoice<T extends VoiceLike>(voices: readonly T[], narrator: Narrator): T | null {
  const spanish = voices
    .map(v => ({ v, rank: localeRank(v) }))
    .filter((x): x is { v: T; rank: number } => x.rank !== null)
    .sort((a, b) => Number(isNatural(b.v)) - Number(isNatural(a.v)) || a.rank - b.rank)
  if (spanish.length === 0) return null
  const latin = spanish.filter(x => x.rank < SPAIN_RANK)
  const pool = latin.length > 0 ? latin : spanish
  const sameGender = pool.filter(x => genderOfVoice(x.v.name) === narrator.gender)
  if (sameGender.length > 0) return sameGender[narrator.slot % sameGender.length].v
  return pool[0].v
}

/**
 * Tono final. Si la voz disponible no es del género del personaje (lo normal en un celular con
 * una sola voz en español), se baja o sube el tono para que igual suene distinto.
 */
export function voiceTone(narrator: Narrator, voiceName: string | null): { pitch: number; rate: number } {
  // Sin pista en el nombre se asume femenina: es lo habitual en la voz predeterminada.
  const voiceGender = (voiceName && genderOfVoice(voiceName)) || 'f'
  let pitch = narrator.pitch
  if (voiceGender !== narrator.gender) pitch = narrator.gender === 'm' ? pitch * 0.72 : pitch * 1.25
  return { pitch: Math.round(Math.min(1.8, Math.max(0.5, pitch)) * 100) / 100, rate: narrator.rate }
}
