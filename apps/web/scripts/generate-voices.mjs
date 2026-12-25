#!/usr/bin/env node
/**
 * Genera las voces pregrabadas de las mascotas (Fase 5 · Bloque 8).
 *
 *   # Por defecto: OpenRouter + Gemini TTS (voz latina vía instrucción en el texto)
 *   La llave puede ir en apps/web/.env.local (OPENROUTER_API_KEY=...), que git ignora y la app no publica.
 *   OPENROUTER_API_KEY=... node apps/web/scripts/generate-voices.mjs [--dry] [--force] [--only=maicita-turno,...]
 *
 *   # Alternativa: ElevenLabs
 *   ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_MAICITA=<id> ... node apps/web/scripts/generate-voices.mjs --provider=elevenlabs
 *
 * Variables opcionales (OpenRouter):
 *   TTS_MODEL   modelo (def. google/gemini-3.8-flash-tts)
 *   TTS_VOICE_<MASCOTA>  voz Gemini por mascota (ej. TTS_VOICE_MAICITA=Leda)
 *   TTS_STYLE   instrucción que antecede al texto (def. acento latino/salvadoreño, ver STYLE)
 *
 * Lee src/lib/voice-lines.json, sintetiza, convierte con ffmpeg a WebM/Opus mono ~20 kbps y escribe
 * public/voices/<mascota>/<id>.webm + public/voices/manifest.json (con pesos reales).
 * Falla si se pasa de 40 KB por archivo o de 1400 KB en total.
 *
 * ⚠ ANTES de publicar: guion aprobado por BFA. Probá primero UNA frase (--only=maicita-turno) y escuchala:
 *   Gemini a veces lee la instrucción en voz alta; si pasa, cambiá TTS_STYLE (p. ej. usar [cheerfully]).
 * ⚠ Las llamadas a los proveedores no se pudieron probar en el sandbox (sin llave).
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'public', 'voices')
const BUDGET = 1400 * 1024
const MAX_FILE = 40 * 1024
if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'))
const args = process.argv.slice(2)
const DRY = args.includes('--dry')
const FORCE = args.includes('--force')
const PROVIDER = (args.find(a => a.startsWith('--provider=')) ?? '--provider=openrouter').slice(11)
const MODEL = process.env.TTS_MODEL ?? 'google/gemini-3.8-flash-tts'
const MASCOT_STYLE = {
  don_fomento: 'como un abuelo sabio y cariñoso', maicita: 'como una niña alegre', don_cafe: 'como un señor competitivo y elegante',
  la_canche: 'como una joven entusiasta', la_vaquita: 'como una mascota simpática y tierna', la_tormenta: 'con voz profunda y dramática',
}
const styleOf = m => process.env.TTS_STYLE ?? `Habla en español latino, con acento salvadoreño cálido y natural, ${MASCOT_STYLE[m]}, claro para niños y jóvenes: `
const DEFAULT_VOICE = { maicita: 'Leda', don_fomento: 'Charon', la_vaquita: 'Aoede', la_tormenta: 'Fenrir', don_cafe: 'Orus', la_canche: 'Zephyr' }
const only = (args.find(a => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean)

const { lines } = JSON.parse(await readFile(join(root, 'src/lib/voice-lines.json'), 'utf8'))
// Igual que cleanForSpeech (src/lib/voice-lines.ts): sin emojis y con el dinero en Fomentos
const clean = t => t
  .replace(/[+-]?ƒ\s?(\d{1,3}(?:[.,]\d{3})+|\d+)/g, (_, raw) => { const n = raw.replace(/[.,]/g, ''); return `${n} ${n === '1' ? 'fomento' : 'fomentos'}` })
  .replace(/ƒ/g, 'fomentos').replace(/\bPA\b/g, 'Punto de Atención').replace(/\bx(\d)/g, 'por $1').replace(/×\s?/g, 'por ')
  .replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/\s+/g, ' ').trim()
const voiceEnv = m => (PROVIDER === 'elevenlabs' ? `ELEVENLABS_VOICE_${m.toUpperCase()}` : `TTS_VOICE_${m.toUpperCase()}`)
const voiceOf = m => process.env[voiceEnv(m)] ?? (PROVIDER === 'openrouter' ? DEFAULT_VOICE[m] : undefined)
const picked = lines.filter(l => only.length === 0 || only.includes(l.id))

if (DRY) {
  let chars = 0
  for (const l of picked) { chars += clean(l.text).length; console.log(`${l.id.padEnd(20)} ${l.mascot.padEnd(12)} ${clean(l.text)}`) }
  console.log(`\n${picked.length} frases, ${chars} caracteres. Proveedor: ${PROVIDER}${PROVIDER === 'openrouter' ? ` (${MODEL})` : ''}.`)
  if (PROVIDER === 'openrouter') console.log('Voces por mascota:', [...new Set(picked.map(l => l.mascot))].map(m => `${m}=${voiceOf(m)}`).join(', '))
  const missing = [...new Set(picked.map(l => l.mascot))].filter(m => !voiceOf(m))
  if (missing.length) console.log(`Faltan voces: ${missing.map(voiceEnv).join(', ')}`)
  process.exit(0)
}

const keyName = PROVIDER === 'elevenlabs' ? 'ELEVENLABS_API_KEY' : 'OPENROUTER_API_KEY'
const key = process.env[keyName]
if (!key) { console.error(`Falta ${keyName}`); process.exit(1) }
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('Falta ffmpeg en el PATH'); process.exit(1) }

/** Devuelve { buf, ext, inArgs } con el audio crudo del proveedor. */
async function synth(text, voice, style) {
  if (PROVIDER === 'elevenlabs') {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
    })
    if (!res.ok) throw new Error(`ElevenLabs ${res.status} ${await res.text()}`)
    return { buf: Buffer.from(await res.arrayBuffer()), ext: 'mp3', inArgs: [] }
  }
  // OpenRouter /audio/speech (compatible con OpenAI). Se intenta WAV (trae su cabecera); si el modelo no lo
  // acepta, PCM crudo (Gemini: 16-bit little-endian, 24 kHz, mono).
  for (const fmt of ['wav', 'pcm']) {
    const res = await fetch('https://openrouter.ai/api/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, input: style + text, voice, response_format: fmt }),
    })
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer())
      return fmt === 'wav' ? { buf, ext: 'wav', inArgs: [] } : { buf, ext: 'pcm', inArgs: ['-f', 's16le', '-ar', '24000', '-ac', '1'] }
    }
    if (fmt === 'pcm') throw new Error(`OpenRouter ${res.status} ${await res.text()}`)
  }
}

// Manifiesto previo (para conservar lo ya generado si se usa --only)
const manifestPath = join(OUT, 'manifest.json')
let manifest = { version: 1, lines: {} }
if (existsSync(manifestPath)) { try { manifest = JSON.parse(await readFile(manifestPath, 'utf8')) } catch { /* se rehace */ } }

for (const l of picked) {
  const file = `${l.mascot}/${l.id}.webm`
  const dest = join(OUT, file)
  if (!FORCE && existsSync(dest)) { manifest.lines[l.id] = { file, bytes: (await stat(dest)).size }; console.log(`= ${l.id} (ya existe)`); continue }
  const voiceId = voiceOf(l.mascot)
  if (!voiceId) { console.error(`! ${l.id}: falta ${voiceEnv(l.mascot)}, se omite`); continue }

  let audio
  try { audio = await synth(clean(l.text), voiceId, styleOf(l.mascot)) } catch (e) { console.error(`! ${l.id}: ${e.message}`); process.exitCode = 1; continue }
  const tmp = join(tmpdir(), `agropoly-${l.id}.${audio.ext}`)
  await writeFile(tmp, audio.buf)
  await mkdir(dirname(dest), { recursive: true })
  const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...audio.inArgs, '-i', tmp, '-ac', '1', '-ar', '24000', '-c:a', 'libopus', '-b:a', '20k', '-application', 'voip', dest])
  if (ff.status !== 0) { console.error(`! ${l.id}: ffmpeg falló\n${ff.stderr}`); process.exitCode = 1; continue }
  const bytes = (await stat(dest)).size
  manifest.lines[l.id] = { file, bytes }
  console.log(`✓ ${l.id}  ${(bytes / 1024).toFixed(1)} KB`)
}

// Presupuesto
const entries = Object.values(manifest.lines)
const total = entries.reduce((a, e) => a + e.bytes, 0)
const big = Object.entries(manifest.lines).filter(([, e]) => e.bytes > MAX_FILE)
await mkdir(OUT, { recursive: true })
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
console.log(`\n${entries.length} archivos, ${(total / 1024).toFixed(1)} KB de ${(BUDGET / 1024)} KB`)
if (big.length) { console.error(`Archivos sobre ${MAX_FILE / 1024} KB: ${big.map(([id]) => id).join(', ')}`); process.exitCode = 1 }
if (total > BUDGET) { console.error('Se pasó del presupuesto total'); process.exitCode = 1 }
