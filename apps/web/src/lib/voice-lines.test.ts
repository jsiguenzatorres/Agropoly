import { describe, it, expect } from 'vitest'
import {
  VOICE_LINES, cleanForSpeech, parseManifest, lineFor, voiceUrlFor, checkBudget, allVoiceUrls,
  EMPTY_MANIFEST, VOICE_BUDGET_BYTES, VOICE_MAX_FILE_BYTES, type VoiceManifest,
} from './voice-lines'
import { DIALOGUES } from './mascot-dialogues'

// Junta todas las líneas posibles de los diálogos (cada función elige al azar entre pocas opciones).
function allDialogueLines(): { id: string; text: string }[] {
  const seen = new Map<string, { id: string; text: string }>()
  const fns = Object.entries(DIALOGUES) as [string, (...a: never[]) => { id: string; text: string }][]
  for (const [, fn] of fns) {
    for (let i = 0; i < 400; i++) {
      try {
        const l = (fn as unknown as (...a: unknown[]) => { id: string; text: string })('Ana', 'Casa', 100, 'x')
        seen.set(`${l.id}|${l.text}`, l)
      } catch { break }
    }
  }
  return [...seen.values()]
}

const manifestOf = (ids: string[], bytes = 15_000): VoiceManifest => ({
  version: 1,
  lines: Object.fromEntries(ids.map(id => {
    const l = VOICE_LINES.find(x => x.id === id)!
    return [id, { file: `${l.mascot}/${id}.webm`, bytes }]
  })),
})

describe('guion de voces', () => {
  it('tiene entre 15 y 20 frases con ids únicos y mascotas válidas', () => {
    expect(VOICE_LINES.length).toBeGreaterThanOrEqual(15)
    expect(VOICE_LINES.length).toBeLessThanOrEqual(20)
    expect(new Set(VOICE_LINES.map(l => l.id)).size).toBe(VOICE_LINES.length)
    const mascots = new Set(['don_fomento', 'maicita', 'la_vaquita', 'don_cafe', 'la_canche', 'la_tormenta'])
    for (const l of VOICE_LINES) expect(mascots.has(l.mascot), l.id).toBe(true)
  })
  it('cada frase del guion existe, con la misma mascota, en mascot-dialogues.ts', () => {
    const real = allDialogueLines()
    for (const l of VOICE_LINES) {
      const hit = real.some(r => r.id === l.mascot && r.text === l.text)
      expect(hit, `${l.id}: "${l.text}" no está en los diálogos`).toBe(true)
    }
  })
  it('cubre los momentos clave: turno, compra, INICIO, riesgo, quiebra y construcción', () => {
    const whens = new Set(VOICE_LINES.map(l => l.when))
    for (const w of ['turno', 'compra', 'inicio', 'riesgo', 'quiebra', 'construccion']) expect(whens.has(w), w).toBe(true)
  })
  it('no hay frases demasiado largas para ~20 KB', () => {
    for (const l of VOICE_LINES) expect(cleanForSpeech(l.text).length, l.id).toBeLessThanOrEqual(80)
  })
})

describe('cleanForSpeech', () => {
  it('quita emojis y selectores de variación', () => {
    expect(cleanForSpeech('⛈️ La tormenta pasó.')).toBe('La tormenta pasó.')
    expect(cleanForSpeech('⚡ ¡Cuidado!  Los riesgos...')).toBe('¡Cuidado! Los riesgos...')
  })
  it('no toca el símbolo de fomentos ni acentos', () => {
    expect(cleanForSpeech('¡Tomá tus ƒ200!')).toBe('¡Tomá tus ƒ200!')
  })
})

describe('manifiesto', () => {
  it('rechaza basura y HTML de respaldo', () => {
    for (const bad of [null, undefined, 'x', 5, [], {}, { version: 2, lines: {} }, { version: 1 }]) {
      expect(parseManifest(bad)).toEqual(EMPTY_MANIFEST)
    }
  })
  it('acepta entradas válidas y descarta ids desconocidos, rutas raras o pesos inválidos', () => {
    const m = parseManifest({
      version: 1,
      lines: {
        'maicita-turno': { file: 'maicita/maicita-turno.webm', bytes: 12000 },
        'no-existe': { file: 'maicita/x.webm', bytes: 1000 },
        'fomento-turno': { file: '../../etc/passwd', bytes: 1000 },
        'fomento-compra': { file: 'don_fomento/fomento-compra.webm', bytes: 0 },
        'fomento-impuesto': { file: 'https://evil.example/a.webm', bytes: 1000 },
      },
    })
    expect(Object.keys(m.lines)).toEqual(['maicita-turno'])
  })
  it('encuentra la grabación por mascota y texto (ignorando emojis)', () => {
    const m = manifestOf(['tormenta-quiebra', 'maicita-turno'])
    expect(voiceUrlFor(m, 'la_tormenta', '⛈️ La tormenta pasó. Mañana será otro día.')).toBe('/voices/la_tormenta/tormenta-quiebra.webm')
    expect(voiceUrlFor(m, 'maicita', '¡Tu turno! ¡Lanzá los dados con todo!')).toBe('/voices/maicita/maicita-turno.webm')
  })
  it('sin grabación o con otra mascota → null (se usará la voz del dispositivo)', () => {
    const m = manifestOf(['maicita-turno'])
    expect(voiceUrlFor(m, 'maicita', 'Texto que no está en el guion')).toBeNull()
    expect(voiceUrlFor(m, 'don_fomento', '¡Tu turno! ¡Lanzá los dados con todo!')).toBeNull()
    expect(voiceUrlFor(m, 'maicita', '¡Comprá esa propiedad! ¡Va a rendir un montón!')).toBeNull()   // en guion pero sin archivo
    expect(lineFor('maicita', '¡Comprá esa propiedad! ¡Va a rendir un montón!')?.id).toBe('maicita-compra')
  })
  it('lista las URL a precargar', () => {
    expect(allVoiceUrls(manifestOf(['maicita-turno', 'maicita-compra']))).toHaveLength(2)
  })
})

describe('presupuesto de peso', () => {
  it('18 archivos de 15 KB caben; el total y cada archivo se vigilan', () => {
    const all = manifestOf(VOICE_LINES.map(l => l.id), 15_000)
    const r = checkBudget(all)
    expect(r.files).toBe(VOICE_LINES.length)
    expect(r.overTotal).toBe(false)
    expect(r.totalBytes).toBeLessThanOrEqual(VOICE_BUDGET_BYTES)
  })
  it('detecta pasarse del total o de un archivo', () => {
    const big = manifestOf(VOICE_LINES.map(l => l.id), VOICE_MAX_FILE_BYTES + 1)
    const r = checkBudget(big)
    expect(r.overTotal).toBe(true)
    expect(r.oversized).toHaveLength(VOICE_LINES.length)
  })
})
