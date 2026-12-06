// Ambiente generativo por región — Tone.js, todo sintetizado (cero archivos).
// 4 capas: viento, grillos, pájaros y oleaje. Se mezclan según la casilla de la ficha activa
// con un crossfade de 2 s. Las capas en silencio se detienen para no gastar batería.

import * as Tone from 'tone'
import {
  AMBIENCE_LAYERS, CROSSFADE_SECONDS, ambienceLevel, ambienceMix, chirpPattern, nextBirdDelay,
  type AmbienceLayer, type AmbienceMix,
} from './audio-mix'
import { currentVolumes, isDucked, onDuckChange } from './audio-bus'
import { useFxSettings } from './fx-settings'

interface Layer {
  gain: Tone.Gain
  running: boolean
  start: () => void
  stop: () => void
  stopTimer: ReturnType<typeof setTimeout> | null
}

let layers: Record<AmbienceLayer, Layer> | null = null
let bus: Tone.Gain | null = null
let disposers: Array<() => void> = []
let currentTile = 0
let currentMix: AmbienceMix = ambienceMix(0)
let active = false
let birdTimer: ReturnType<typeof setTimeout> | null = null
let birdSynth: Tone.Synth | null = null
let unsubscribes: Array<() => void> = []

function build() {
  bus = new Tone.Gain(1).toDestination()
  const make = (start: () => void, stop: () => void): Layer => {
    const gain = new Tone.Gain(0).connect(bus!)
    return { gain, running: false, start, stop, stopTimer: null }
  }

  // Viento: ruido rosa filtrado, el filtro respira despacio.
  const windNoise = new Tone.Noise('pink')
  const windFilter = new Tone.Filter(450, 'lowpass')
  const windLfo = new Tone.LFO({ frequency: 0.07, min: 260, max: 720 }).connect(windFilter.frequency)
  windNoise.connect(windFilter)
  const viento = make(
    () => { windNoise.start(); windLfo.start() },
    () => { windNoise.stop(); windLfo.stop() },
  )
  windFilter.connect(viento.gain)

  // Oleaje: ruido café con volumen que sube y baja como las olas.
  const waveNoise = new Tone.Noise('brown')
  const waveFilter = new Tone.Filter(850, 'lowpass')
  const waveAmp = new Tone.Gain(0.6)
  const waveLfo = new Tone.LFO({ frequency: 0.11, min: 0.15, max: 1 }).connect(waveAmp.gain)
  waveNoise.chain(waveFilter, waveAmp)
  const oleaje = make(
    () => { waveNoise.start(); waveLfo.start() },
    () => { waveNoise.stop(); waveLfo.stop() },
  )
  waveAmp.connect(oleaje.gain)

  // Grillos: tono agudo pulsado rápido y con pausas lentas.
  const cricket = new Tone.Oscillator(4300, 'sine')
  const fast = new Tone.Tremolo(14, 1).start()
  const slow = new Tone.Tremolo(0.4, 0.9).start()
  cricket.chain(fast, slow)
  const grillos = make(() => cricket.start(), () => cricket.stop())
  slow.connect(grillos.gain)

  // Pájaros: cantos cortos programados al azar mientras la capa esté audible.
  birdSynth = new Tone.Synth({
    oscillator: { type: 'sine' },
    envelope: { attack: 0.005, decay: 0.08, sustain: 0, release: 0.05 },
  })
  const pajaros = make(() => scheduleBird(), () => { if (birdTimer) { clearTimeout(birdTimer); birdTimer = null } })
  birdSynth.connect(pajaros.gain)

  layers = { viento, grillos, pajaros, oleaje }
  disposers = [
    () => { windNoise.dispose(); windFilter.dispose(); windLfo.dispose() },
    () => { waveNoise.dispose(); waveFilter.dispose(); waveAmp.dispose(); waveLfo.dispose() },
    () => { cricket.dispose(); fast.dispose(); slow.dispose() },
    () => { birdSynth?.dispose(); birdSynth = null },
  ]
}

function scheduleBird() {
  if (birdTimer) clearTimeout(birdTimer)
  birdTimer = setTimeout(() => {
    birdTimer = null
    if (!active || !layers?.pajaros.running) return
    if (birdSynth && Tone.getContext().state === 'running') {
      const now = Tone.now()
      for (const c of chirpPattern()) {
        birdSynth.triggerAttackRelease(c.freq, c.dur, now + c.offset)
        birdSynth.frequency.setValueAtTime(c.freq, now + c.offset)
        birdSynth.frequency.exponentialRampToValueAtTime(c.glideTo, now + c.offset + c.dur)
      }
    }
    scheduleBird()
  }, nextBirdDelay() * 1000)
}

/** Aplica la mezcla actual a las capas (con crossfade). Arranca las que van a sonar y apaga las mudas. */
function applyLevels(rampSeconds: number) {
  if (!layers) return
  const vols = currentVolumes()
  const ducked = isDucked()
  for (const name of AMBIENCE_LAYERS) {
    const layer = layers[name]
    const target = active ? ambienceLevel(name, currentMix, vols, ducked) : 0
    if (target > 0 && !layer.running) {
      layer.running = true
      layer.start()
    }
    if (target > 0 && layer.stopTimer) { clearTimeout(layer.stopTimer); layer.stopTimer = null }
    layer.gain.gain.rampTo(target, rampSeconds)
    if (target === 0 && layer.running && !layer.stopTimer) {
      layer.stopTimer = setTimeout(() => {
        layer.stopTimer = null
        if (layer.running && layer.gain.gain.value < 0.0005) { layer.running = false; layer.stop() }
      }, (rampSeconds + 0.4) * 1000)
    }
  }
}

export function isAmbienceActive(): boolean { return active }

/** Enciende el motor de ambiente (el contexto de audio ya debe estar iniciado: lo hace startMusic). */
export function startAmbience() {
  if (active) return
  if (!layers) build()
  active = true
  unsubscribes = [
    // Cambios de volumen o del interruptor de ambiente: respuesta rápida
    useFxSettings.subscribe((s, p) => {
      if (s.volMaster !== p.volMaster || s.volAmbience !== p.volAmbience || s.ambience !== p.ambience) applyLevels(0.25)
    }),
    // Atenuación cuando habla una mascota
    onDuckChange(() => applyLevels(0.3)),
  ]
  applyLevels(CROSSFADE_SECONDS)
}

export function stopAmbience() {
  if (!active) return
  active = false
  unsubscribes.forEach(u => u())
  unsubscribes = []
  applyLevels(0.4)
  // Se sueltan los recursos cuando ya no se oye nada.
  setTimeout(() => {
    if (active || !layers) return
    for (const name of AMBIENCE_LAYERS) {
      const l = layers[name]
      if (l.stopTimer) clearTimeout(l.stopTimer)
      if (l.running) { l.running = false; l.stop() }
    }
  }, 900)
}

/** Cambia la región sonora según la casilla de la ficha activa. */
export function setAmbienceTile(tileId: number) {
  currentTile = tileId
  currentMix = ambienceMix(tileId)
  if (active) applyLevels(CROSSFADE_SECONDS)
}

export function currentAmbienceTile(): number { return currentTile }

/** Estado actual de las capas (nivel y si están corriendo). Útil para diagnosticar y probar. */
export function ambienceSnapshot(): { tile: number; active: boolean; layers: Record<AmbienceLayer, { level: number; running: boolean }> } {
  const out = {} as Record<AmbienceLayer, { level: number; running: boolean }>
  for (const name of AMBIENCE_LAYERS) {
    out[name] = { level: layers ? layers[name].gain.gain.value : 0, running: layers ? layers[name].running : false }
  }
  return { tile: currentTile, active, layers: out }
}

/** Libera todo (para pruebas o al salir del juego). */
export function disposeAmbience() {
  stopAmbience()
  disposers.forEach(d => { try { d() } catch { /* ya liberado */ } })
  disposers = []
  bus?.dispose(); bus = null
  layers = null
}
