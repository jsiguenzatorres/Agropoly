#!/usr/bin/env node
/**
 * Genera las voces pregrabadas de las mascotas (Fase 5 · Bloque 8).
 *
 *   ELEVENLABS_API_KEY=... \
 *   ELEVENLABS_VOICE_MAICITA=<id> ELEVENLABS_VOICE_DON_FOMENTO=<id> ... \
 *   node apps/web/scripts/generate-voices.mjs [--dry] [--force] [--only=maicita-turno,...]
 *
 * Lee src/lib/voice-lines.json, llama a ElevenLabs, convierte con ffmpeg a WebM/Opus mono ~24 kbps
 * y escribe public/voices/<mascota>/<id>.webm + public/voices/manifest.json (con pesos reales).
 * Falla si se pasa de 30 KB por archivo o de 400 KB en total.
 *
 * ⚠ ANTES de correrlo: guion aprobado por BFA y licencia/costo de la voz confirmados.
 * ⚠ La llamada a ElevenLabs no se pudo probar en el sandbox (sin llave): revisar la primera corrida.
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'public', 'voices')
const BUDGET = 400 * 1024
const MAX_FILE = 30 * 1024
const args = process.argv.slice(2)
const DRY = args.includes('--dry')
const FORCE = args.includes('--force')
const only = (args.find(a => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean)

const { lines } = JSON.parse(await readFile(join(root, 'src/lib/voice-lines.json'), 'utf8'))
const clean = t => t.replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/\s+/g, ' ').trim()
const voiceEnv = m => `ELEVENLABS_VOICE_${m.toUpperCase()}`
const picked = lines.filter(l => only.length === 0 || only.includes(l.id))

if (DRY) {
  let chars = 0
  for (const l of picked) { chars += clean(l.text).length; console.log(`${l.id.padEnd(20)} ${l.mascot.padEnd(12)} ${clean(l.text)}`) }
  console.log(`\n${picked.length} frases, ${chars} caracteres (≈ costo en créditos de ElevenLabs).`)
  const missing = [...new Set(picked.map(l => l.mascot))].filter(m => !process.env[voiceEnv(m)])
  if (missing.length) console.log(`Faltan variables de voz: ${missing.map(voiceEnv).join(', ')}`)
  process.exit(0)
}

const key = process.env.ELEVENLABS_API_KEY
if (!key) { console.error('Falta ELEVENLABS_API_KEY'); process.exit(1) }
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('Falta ffmpeg en el PATH'); process.exit(1) }

// Manifiesto previo (para conservar lo ya generado si se usa --only)
const manifestPath = join(OUT, 'manifest.json')
let manifest = { version: 1, lines: {} }
if (existsSync(manifestPath)) { try { manifest = JSON.parse(await readFile(manifestPath, 'utf8')) } catch { /* se rehace */ } }

for (const l of picked) {
  const file = `${l.mascot}/${l.id}.webm`
  const dest = join(OUT, file)
  if (!FORCE && existsSync(dest)) { manifest.lines[l.id] = { file, bytes: (await stat(dest)).size }; console.log(`= ${l.id} (ya existe)`); continue }
  const voiceId = process.env[voiceEnv(l.mascot)]
  if (!voiceId) { console.error(`! ${l.id}: falta ${voiceEnv(l.mascot)}, se omite`); continue }

  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: clean(l.text), model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
  })
  if (!res.ok) { console.error(`! ${l.id}: ElevenLabs ${res.status} ${await res.text()}`); process.exitCode = 1; continue }

  const tmp = join(tmpdir(), `agropoly-${l.id}.mp3`)
  await writeFile(tmp, Buffer.from(await res.arrayBuffer()))
  await mkdir(dirname(dest), { recursive: true })
  const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-ac', '1', '-ar', '24000', '-c:a', 'libopus', '-b:a', '24k', '-application', 'voip', dest])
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
