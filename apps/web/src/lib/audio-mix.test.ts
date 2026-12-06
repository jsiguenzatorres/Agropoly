import { describe, it, expect, beforeEach } from 'vitest'
import {
  AMBIENCE_LAYERS, TILE_AMBIENCE, ambienceMix, LAYER_TRIM, ambienceLevel, musicLevel, linearToDb,
  clamp01, DUCK_MUSIC, DUCK_AMBIENCE, nextTension, chooseTrack, LOW_BALANCE_ENTER, LOW_BALANCE_EXIT,
  NEAR_WIN_ENTER, NEAR_WIN_EXIT, backgroundAction, chirpPattern, nextBirdDelay, CROSSFADE_SECONDS,
  type Volumes,
} from './audio-mix'
import { beginDuck, isDucked, onDuckChange, resetDuck, currentVolumes, sfxMasterGain } from './audio-bus'
import { DEFAULT_FX_SETTINGS, parseFxSettings, useFxSettings } from './fx-settings'
import { BOARD_DATA, WEALTH_VICTORY } from '@agropoly/game-engine'

const VOL: Volumes = { master: 1, music: 1, ambience: 1, ambienceOn: true }

describe('ambiente por región (5.1)', () => {
  it('hay una capa por cada casilla del tablero', () => {
    expect(TILE_AMBIENCE.length).toBe(BOARD_DATA.length)
    for (const l of TILE_AMBIENCE) expect(AMBIENCE_LAYERS).toContain(l)
  })
  it('Ahuachapán suena a grillos, La Unión a oleaje y las zonas de café a pájaros', () => {
    expect(TILE_AMBIENCE[1]).toBe('grillos')   // Agencia Ahuachapán
    expect(TILE_AMBIENCE[29]).toBe('oleaje')   // Agencia La Unión
    expect(TILE_AMBIENCE[6]).toBe('pajaros')   // Chalchuapa
    expect(TILE_AMBIENCE[24]).toBe('pajaros')  // Berlín
    expect(BOARD_DATA[1].name).toContain('Ahuachapán')
    expect(BOARD_DATA[29].name).toContain('La Unión')
  })
  it('la mezcla pone la capa principal en 1 y siempre un poco de viento de fondo', () => {
    for (let id = 0; id < 40; id++) {
      const m = ambienceMix(id)
      const main = TILE_AMBIENCE[id]
      expect(m[main]).toBe(1)
      expect(m.viento).toBeGreaterThan(0)
      for (const l of AMBIENCE_LAYERS) { expect(m[l]).toBeGreaterThanOrEqual(0); expect(m[l]).toBeLessThanOrEqual(1) }
    }
    expect(ambienceMix(29).oleaje).toBe(1)
    expect(ambienceMix(29).grillos).toBe(0)
  })
  it('acepta ids fuera de rango (vuelta al tablero)', () => {
    expect(ambienceMix(41)).toEqual(ambienceMix(1))
    expect(ambienceMix(-1)).toEqual(ambienceMix(39))
  })
  it('el crossfade es de 2 s', () => { expect(CROSSFADE_SECONDS).toBe(2) })
})

describe('mezcla y atenuación (5.3)', () => {
  it('linearToDb: 1 → 0 dB, 0.5 → −6 dB y silencio en el piso', () => {
    expect(linearToDb(1)).toBeCloseTo(0, 6)
    expect(linearToDb(0.5)).toBeCloseTo(-6.02, 1)
    expect(linearToDb(0)).toBe(-60)
    expect(linearToDb(-3)).toBe(-60)
    expect(linearToDb(NaN)).toBe(-60)
    expect(linearToDb(1e-9)).toBe(-60)
  })
  it('clamp01 acota y trata lo raro como 0', () => {
    expect(clamp01(2)).toBe(1); expect(clamp01(-1)).toBe(0); expect(clamp01(NaN)).toBe(0); expect(clamp01(0.3)).toBe(0.3)
  })
  it('el volumen general baja música y ambiente a la vez, y los sliders son independientes', () => {
    expect(musicLevel({ ...VOL, master: 0.5 }, false)).toBeCloseTo(0.5, 6)
    expect(musicLevel({ ...VOL, music: 0 }, false)).toBe(0)
    const mix = ambienceMix(29)
    const full = ambienceLevel('oleaje', mix, VOL, false)
    expect(ambienceLevel('oleaje', mix, { ...VOL, master: 0.5 }, false)).toBeCloseTo(full * 0.5, 6)
    expect(ambienceLevel('oleaje', mix, { ...VOL, music: 0 }, false)).toBeCloseTo(full, 6)  // la música no afecta el ambiente
    expect(musicLevel({ ...VOL, ambience: 0 }, false)).toBe(1)                               // ni al revés
  })
  it('al hablar una mascota, música y ambiente bajan', () => {
    expect(musicLevel(VOL, true)).toBeCloseTo(DUCK_MUSIC, 6)
    const mix = ambienceMix(1)
    expect(ambienceLevel('grillos', mix, VOL, true)).toBeCloseTo(ambienceLevel('grillos', mix, VOL, false) * DUCK_AMBIENCE, 6)
    expect(DUCK_MUSIC).toBeLessThan(1); expect(DUCK_AMBIENCE).toBeLessThan(1)
  })
  it('con el ambiente apagado todas las capas quedan en 0', () => {
    for (const l of AMBIENCE_LAYERS) expect(ambienceLevel(l, ambienceMix(1), { ...VOL, ambienceOn: false }, false)).toBe(0)
  })
  it('ninguna capa supera su ajuste fijo (no tapan la música)', () => {
    for (const l of AMBIENCE_LAYERS) expect(ambienceLevel(l, { viento: 1, grillos: 1, pajaros: 1, oleaje: 1 }, VOL, false)).toBeLessThanOrEqual(LAYER_TRIM[l])
  })
})

describe('tensión (5.2)', () => {
  const calm = { balance: 1500, netWorth: 2500 }
  it('constantes: ƒ300 de saldo y 85 % de la meta de patrimonio', () => {
    expect(LOW_BALANCE_ENTER).toBe(300)
    expect(NEAR_WIN_ENTER).toBe(WEALTH_VICTORY * 0.85)
    expect(NEAR_WIN_EXIT).toBeLessThan(NEAR_WIN_ENTER)
    expect(LOW_BALANCE_EXIT).toBeGreaterThan(LOW_BALANCE_ENTER)
  })
  it('sin problemas no hay tensión', () => {
    expect(nextTension(false, [calm, calm])).toBe(false)
    expect(nextTension(false, [])).toBe(false)
  })
  it('entra si CUALQUIER jugador tiene saldo bajo o está cerca de ƒ5,000', () => {
    expect(nextTension(false, [calm, { balance: 250, netWorth: 900 }])).toBe(true)
    expect(nextTension(false, [calm, { balance: 1200, netWorth: 4300 }])).toBe(true)
    expect(nextTension(false, [{ balance: 1200, netWorth: 4249 }])).toBe(false)
  })
  it('histéresis: una vez en tensión, sale solo al pasar los márgenes', () => {
    expect(nextTension(true, [{ balance: 350, netWorth: 1000 }])).toBe(true)     // aún < 400
    expect(nextTension(true, [{ balance: 420, netWorth: 1000 }])).toBe(false)    // resuelto
    expect(nextTension(true, [{ balance: 900, netWorth: 4100 }])).toBe(true)     // aún ≥ 4000
    expect(nextTension(true, [{ balance: 900, netWorth: 3900 }])).toBe(false)
  })
  it('chooseTrack: fin de partida > quiebra > tensión > normal', () => {
    expect(chooseTrack({ gameOver: true, humanBankrupt: true, tense: true })).toBe('victory')
    expect(chooseTrack({ gameOver: false, humanBankrupt: true, tense: true })).toBe('bankrupt')
    expect(chooseTrack({ gameOver: false, humanBankrupt: false, tense: true })).toBe('tension')
    expect(chooseTrack({ gameOver: false, humanBankrupt: false, tense: false })).toBe('playing')
  })
})

describe('segundo plano (5.4)', () => {
  it('suspende al ocultarse, reanuda al volver y no hace nada si el audio está apagado', () => {
    expect(backgroundAction(true, true)).toBe('suspend')
    expect(backgroundAction(false, true)).toBe('resume')
    expect(backgroundAction(true, false)).toBe('none')
    expect(backgroundAction(false, false)).toBe('none')
  })
})

describe('pájaros', () => {
  it('cantos de 2–4 notas agudas, ordenadas en el tiempo y que suben', () => {
    for (let k = 0; k < 50; k++) {
      const p = chirpPattern()
      expect(p.length).toBeGreaterThanOrEqual(2)
      expect(p.length).toBeLessThanOrEqual(4)
      let last = -1
      for (const c of p) {
        expect(c.freq).toBeGreaterThan(2000)
        expect(c.freq).toBeLessThan(4500)
        expect(c.glideTo).toBeGreaterThan(c.freq)
        expect(c.offset).toBeGreaterThan(last)
        expect(c.dur).toBeGreaterThan(0)
        last = c.offset
      }
    }
  })
  it('espera entre 2 y 6.5 s entre cantos', () => {
    expect(nextBirdDelay(() => 0)).toBe(2)
    expect(nextBirdDelay(() => 1)).toBe(6.5)
  })
})

describe('bus de audio', () => {
  beforeEach(() => resetDuck())
  it('la atenuación se cuenta: dura mientras haya alguien hablando', () => {
    expect(isDucked()).toBe(false)
    const a = beginDuck()
    const b = beginDuck()
    expect(isDucked()).toBe(true)
    a()
    expect(isDucked()).toBe(true)
    b()
    expect(isDucked()).toBe(false)
  })
  it('liberar dos veces no resta de más', () => {
    const a = beginDuck(); const b = beginDuck()
    a(); a(); a()
    expect(isDucked()).toBe(true)
    b()
    expect(isDucked()).toBe(false)
  })
  it('avisa a quien escucha', () => {
    let n = 0
    const off = onDuckChange(() => { n++ })
    const r = beginDuck(); r()
    expect(n).toBe(2)
    off(); beginDuck()()
    expect(n).toBe(2)
  })
})

describe('volúmenes guardados', () => {
  it('valores por defecto y lectura segura', () => {
    expect(DEFAULT_FX_SETTINGS).toMatchObject({ volMaster: 1, volMusic: 1, volAmbience: 0.7 })
    const p = parseFxSettings(JSON.stringify({ volMaster: 0.4, volMusic: 7, volAmbience: -2 }))
    expect(p.volMaster).toBe(0.4)
    expect(p.volMusic).toBe(1)
    expect(p.volAmbience).toBe(0)
    expect(parseFxSettings(JSON.stringify({ volMaster: 'alto' })).volMaster).toBe(1)
  })
  it('el bus lee del store y el master alcanza a los efectos de sonido', () => {
    useFxSettings.setState({ volMaster: 0.25, volMusic: 0.5, volAmbience: 0.1, ambience: false })
    expect(currentVolumes()).toEqual({ master: 0.25, music: 0.5, ambience: 0.1, ambienceOn: false })
    expect(sfxMasterGain()).toBe(0.25)
    useFxSettings.setState({ ...DEFAULT_FX_SETTINGS })
  })
})
