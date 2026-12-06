import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { tierFromHints, resolveQuality, readTierHints } from './device-tier'
import { parseFxSettings, resolveFx, DEFAULT_FX_SETTINGS } from './fx-settings'
import { patternFor, playHaptic, HAPTIC_PATTERNS } from './haptics'
import { makeVariation, wrapSfx, PITCH_VARIATION, VOLUME_VARIATION } from './sfx-wrap'

describe('device-tier', () => {
  it('ahorro de datos, poca memoria o pocos núcleos = gama baja', () => {
    expect(tierFromHints({ saveData: true, cores: 8, memoryGB: 8 })).toBe('low')
    expect(tierFromHints({ memoryGB: 2 })).toBe('low')
    expect(tierFromHints({ cores: 2 })).toBe('low')
  })
  it('muchos núcleos y memoria suficiente = gama alta', () => {
    expect(tierFromHints({ cores: 8, memoryGB: 8 })).toBe('high')
    expect(tierFromHints({ cores: 8 })).toBe('high') // Safari/Firefox no reportan memoria
  })
  it('sin información o intermedio = gama media', () => {
    expect(tierFromHints({})).toBe('medium')
    expect(tierFromHints({ cores: 4, memoryGB: 4 })).toBe('medium')
    expect(tierFromHints({ cores: 8, memoryGB: 3 })).toBe('medium')
  })
  it('readTierHints lee un navigator simulado', () => {
    expect(readTierHints({ deviceMemory: 4, hardwareConcurrency: 6, connection: { saveData: true } }))
      .toEqual({ memoryGB: 4, cores: 6, saveData: true })
    expect(readTierHints({})).toEqual({ memoryGB: undefined, cores: undefined, saveData: false })
  })
  it('calidad "auto" depende de la gama; la elección manual manda', () => {
    expect(resolveQuality('auto', 'low')).toBe('baja')
    expect(resolveQuality('auto', 'medium')).toBe('alta')
    expect(resolveQuality('alta', 'low')).toBe('alta')
    expect(resolveQuality('baja', 'high')).toBe('baja')
  })
})

describe('fx-settings', () => {
  it('sin datos guardados usa los valores por defecto', () => {
    expect(parseFxSettings(null)).toEqual(DEFAULT_FX_SETTINGS)
    expect(parseFxSettings('')).toEqual(DEFAULT_FX_SETTINGS)
  })
  it('JSON dañado o de otro tipo no rompe', () => {
    expect(parseFxSettings('{no es json')).toEqual(DEFAULT_FX_SETTINGS)
    expect(parseFxSettings('42')).toEqual(DEFAULT_FX_SETTINGS)
    expect(parseFxSettings('null')).toEqual(DEFAULT_FX_SETTINGS)
  })
  it('ignora valores inválidos y conserva los válidos', () => {
    const s = parseFxSettings(JSON.stringify({ haptics: false, shake: 'si', quality: 'ultra', particles: false }))
    expect(s.haptics).toBe(false)
    expect(s.particles).toBe(false)
    expect(s.shake).toBe(DEFAULT_FX_SETTINGS.shake)
    expect(s.quality).toBe('auto')
  })
  it('"reducir movimiento" apaga sacudida y partículas', () => {
    const r = resolveFx(DEFAULT_FX_SETTINGS, 'high', true)
    expect(r.shake).toBe(false)
    expect(r.particleScale).toBe(0)
  })
  it('calidad baja: sin sacudida y con menos partículas', () => {
    const r = resolveFx(DEFAULT_FX_SETTINGS, 'low', false)
    expect(r.quality).toBe('baja')
    expect(r.shake).toBe(false)
    expect(r.particleScale).toBeGreaterThan(0)
    expect(r.particleScale).toBeLessThan(1)
  })
  it('calidad alta con todo encendido', () => {
    const r = resolveFx(DEFAULT_FX_SETTINGS, 'high', false)
    expect(r).toMatchObject({ shake: true, particleScale: 1, haptics: true, quality: 'alta' })
  })
  it('respeta lo que el jugador apagó', () => {
    const r = resolveFx({ ...DEFAULT_FX_SETTINGS, shake: false, particles: false, haptics: false }, 'high', false)
    expect(r).toMatchObject({ shake: false, particleScale: 0, haptics: false })
  })
})

describe('haptics', () => {
  it('todos los patrones son listas de milisegundos positivos', () => {
    for (const p of Object.values(HAPTIC_PATTERNS)) {
      expect(p.length).toBeGreaterThan(0)
      for (const ms of p) expect(ms).toBeGreaterThan(0)
    }
  })
  it('no hay patrón para sonidos que no deben vibrar', () => {
    expect(patternFor('step')).toBeNull()
    expect(patternFor('click')).toBeNull()
    expect(patternFor('mascotVaquita')).toBeNull()
    expect(patternFor('constructor')).toBeNull()
  })
  it('vibra solo si hay soporte, está activado y existe patrón', () => {
    const vibrate = vi.fn(() => true)
    expect(playHaptic('buy', { enabled: () => true, vibrate })).toBe(true)
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.buy)
    expect(playHaptic('buy', { enabled: () => false, vibrate })).toBe(false)
    expect(playHaptic('buy', { enabled: () => true, vibrate: null })).toBe(false)
    expect(playHaptic('step', { enabled: () => true, vibrate })).toBe(false)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
  it('si el navegador lanza error, no se propaga', () => {
    const vibrate = () => { throw new Error('bloqueado') }
    expect(playHaptic('buy', { enabled: () => true, vibrate })).toBe(false)
  })
})

describe('sfx-wrap (variación)', () => {
  it('la variación siempre queda dentro de los límites', () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999999]) {
      const v = makeVariation(() => r)
      expect(Math.abs(v.pitch - 1)).toBeLessThanOrEqual(PITCH_VARIATION + 1e-9)
      expect(Math.abs(v.volume - 1)).toBeLessThanOrEqual(VOLUME_VARIATION + 1e-9)
    }
  })
  it('rng en el centro no cambia nada', () => {
    expect(makeVariation(() => 0.5)).toEqual({ pitch: 1, volume: 1 })
  })
  it('wrapSfx llama al método y a onPlay con su nombre, incluso si el audio falla', () => {
    const played: string[] = []
    const raw = { ok: vi.fn(), boom: () => { throw new Error('sin audio') } }
    const w = wrapSfx(raw, { onPlay: n => played.push(n) })
    w.ok()
    expect(() => w.boom()).toThrow('sin audio')
    expect(raw.ok).toHaveBeenCalledTimes(1)
    expect(played).toEqual(['ok', 'boom'])
  })
  it('un error en onPlay nunca rompe el sonido', () => {
    const w = wrapSfx({ a: () => {} }, { onPlay: () => { throw new Error('x') } })
    expect(() => w.a()).not.toThrow()
  })
})

// ── sfx.ts con un AudioContext simulado ────────────────────────────────────
describe('sfx con audio simulado', () => {
  const freqs: number[] = []
  const gains: number[] = []

  beforeEach(() => {
    freqs.length = 0
    gains.length = 0
    class FakeCtx {
      state = 'running'
      currentTime = 0
      sampleRate = 8000
      destination = {}
      resume() {}
      createOscillator() {
        let v = 0
        const frequency = {
          get value() { return v },
          set value(x: number) { v = x; freqs.push(x) },
          setValueAtTime(x: number) { freqs.push(x) },
          exponentialRampToValueAtTime() {},
        }
        return { frequency, connect() {}, start() {}, stop() {}, type: 'sine' }
      }
      createGain() {
        return {
          gain: {
            set value(x: number) { gains.push(x) },
            setValueAtTime(x: number) { gains.push(x) },
            exponentialRampToValueAtTime() {},
          },
          connect() {},
        }
      }
      createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) } }
      createBufferSource() { return { connect() {}, start() {}, buffer: null } }
    }
    vi.stubGlobal('AudioContext', FakeCtx)
    vi.resetModules()
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it('un acorde conserva sus intervalos y cambia entre reproducciones', async () => {
    const { sfx } = await import('./sfx')
    sfx.buy()
    const first = [...freqs]
    freqs.length = 0
    sfx.buy()
    const second = [...freqs]
    expect(first).toHaveLength(4)
    // Misma razón entre notas (la variación es por llamada, no por nota)
    for (let i = 1; i < 4; i++) {
      expect(first[i] / first[0]).toBeCloseTo([523, 659, 784, 1047][i] / 523, 6)
    }
    // Dentro de ±4 % del tono base
    for (const [i, base] of [523, 659, 784, 1047].entries()) {
      expect(Math.abs(first[i] / base - 1)).toBeLessThanOrEqual(PITCH_VARIATION + 1e-9)
    }
    expect(second).toHaveLength(4)
  })

  it('el volumen queda dentro de ±8 %', async () => {
    const { sfx } = await import('./sfx')
    for (let i = 0; i < 20; i++) sfx.click()
    for (const g of gains) expect(Math.abs(g / 0.12 - 1)).toBeLessThanOrEqual(VOLUME_VARIATION + 1e-9)
  })

  it('el acorde final de win() usa la misma variación que el inicio', async () => {
    vi.useFakeTimers()
    const { sfx } = await import('./sfx')
    sfx.win()
    const ratioStart = freqs[0] / 523
    freqs.length = 0
    vi.advanceTimersByTime(800)
    expect(freqs).toHaveLength(3)
    expect(freqs[0] / 523).toBeCloseTo(ratioStart, 6)
  })

  it('con la vibración apagada en Ajustes, el sonido no vibra', async () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    const { sfx } = await import('./sfx')
    const { useFxSettings } = await import('./fx-settings')
    useFxSettings.setState({ haptics: false })
    sfx.buy()
    expect(vibrate).not.toHaveBeenCalled()
    useFxSettings.setState({ haptics: true })
    sfx.buy()
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('cada sonido con patrón dispara su vibración', async () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    const { sfx } = await import('./sfx')
    sfx.buy()
    sfx.step()
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.buy)
  })
})
