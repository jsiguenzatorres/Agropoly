// Voces pregrabadas (Fase 5 · Bloque 8) — lógica pura: guion, manifiesto de archivos y búsqueda.
// El audio se genera aparte (scripts/generate-voices.mjs) y vive en /public/voices. Si no hay
// archivos, todo sigue con la voz del dispositivo (speech.ts): la pregrabada es solo una mejora.

import raw from './voice-lines.json'

export interface VoiceLine { id: string; mascot: string; when: string; text: string }

export const VOICE_LINES: VoiceLine[] = raw.lines

/** Presupuesto de peso (R7: +1.5 MB como máximo): frases cortas y las 48 tarjetas a ~20 kbps. */
export const VOICE_BUDGET_BYTES = 1400 * 1024
export const VOICE_MAX_FILE_BYTES = 40 * 1024

/**
 * El dinero del juego son los Fomentos (ƒ). Los motores de voz leen "ƒ" como florín (la antigua
 * moneda de Holanda), así que se escribe con palabras antes de hablar.
 */
function moneyToWords(text: string): string {
  return text
    .replace(/[+-]?ƒ\s?(\d{1,3}(?:[.,]\d{3})+|\d+)/g, (_, raw: string) => {
      const n = raw.replace(/[.,]/g, '')
      return `${n} ${n === '1' ? 'fomento' : 'fomentos'}`
    })
    .replace(/ƒ/g, 'fomentos')
    .replace(/\bPA\b/g, 'Punto de Atención')
    .replace(/\bx(\d)/g, 'por $1')
    .replace(/×\s?/g, 'por ')
}

/** Lo que oye el motor de voz (sin emojis, dinero en palabras) y la clave para encontrar la grabación. */
export function cleanForSpeech(text: string): string {
  return moneyToWords(text)
    .replace(/[\u{1F000}-\u{1FFFF}]|[\u{2600}-\u{27BF}]|[\u{1F300}-\u{1F9FF}]|️/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface VoiceManifest {
  version: 1
  /** id de línea → archivo (relativo a /voices/) y peso. */
  lines: Record<string, { file: string; bytes: number }>
}

export const EMPTY_MANIFEST: VoiceManifest = { version: 1, lines: {} }

/** Valida lo que llegó de la red (puede ser HTML de respaldo del servidor, JSON viejo, etc.). */
export function parseManifest(input: unknown): VoiceManifest {
  if (!input || typeof input !== 'object') return EMPTY_MANIFEST
  const o = input as { version?: unknown; lines?: unknown }
  if (o.version !== 1 || !o.lines || typeof o.lines !== 'object') return EMPTY_MANIFEST
  const known = new Set(VOICE_LINES.map(l => l.id))
  const lines: VoiceManifest['lines'] = {}
  for (const [id, v] of Object.entries(o.lines as Record<string, unknown>)) {
    if (!known.has(id) || !v || typeof v !== 'object') continue
    const { file, bytes } = v as { file?: unknown; bytes?: unknown }
    if (typeof file !== 'string' || !/^[a-z0-9_-]+\/[a-z0-9_-]+\.(webm|ogg|mp3)$/i.test(file)) continue
    if (typeof bytes !== 'number' || !(bytes > 0)) continue
    lines[id] = { file, bytes }
  }
  return { version: 1, lines }
}

/** Línea del guion que corresponde a (mascota, texto mostrado), o null si no está en el guion. */
export function lineFor(mascot: string, text: string): VoiceLine | null {
  const clean = cleanForSpeech(text)
  return VOICE_LINES.find(l => l.mascot === mascot && cleanForSpeech(l.text) === clean) ?? null
}

export function voiceUrlFor(manifest: VoiceManifest, mascot: string, text: string): string | null {
  const line = lineFor(mascot, text)
  const entry = line ? manifest.lines[line.id] : undefined
  return entry ? `/voices/${entry.file}` : null
}

export interface BudgetReport { totalBytes: number; files: number; overTotal: boolean; oversized: string[] }

export function checkBudget(m: VoiceManifest): BudgetReport {
  const entries = Object.entries(m.lines)
  const totalBytes = entries.reduce((n, [, v]) => n + v.bytes, 0)
  return {
    totalBytes,
    files: entries.length,
    overTotal: totalBytes > VOICE_BUDGET_BYTES,
    oversized: entries.filter(([, v]) => v.bytes > VOICE_MAX_FILE_BYTES).map(([id]) => id),
  }
}

export function allVoiceUrls(m: VoiceManifest): string[] {
  return Object.values(m.lines).map(v => `/voices/${v.file}`)
}
