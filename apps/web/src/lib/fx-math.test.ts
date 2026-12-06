import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  lossShakeIntensity, scaledCount, shakeKeyframes, shakeDuration, tweenValue, easeOutCubic,
  classifyFps, SHAKE_MIN_AMOUNT, SHAKE_MAX_AMOUNT, MIN_FPS_SAMPLES,
} from './fx-math'
import { startFpsProbe } from './fps-probe'
import { useShakeStore, shakeScreen } from '../store/shakeStore'
import { detectTier, setMeasuredLow } from './device-tier'

describe('lossShakeIntensity', () => {
  it('pérdidas pequeñas no sacuden', () => {
    expect(lossShakeIntensity(0)).toBe(0)
    expect(lossShakeIntensity(SHAKE_MIN_AMOUNT - 1)).toBe(0)
    expect(lossShakeIntensity(NaN)).toBe(0)
  })
  it('crece con el monto y se queda en 1', () => {
    const a = lossShakeIntensity(SHAKE_MIN_AMOUNT)
    const b = lossShakeIntensity(800)
    const c = lossShakeIntensity(SHAKE_MAX_AMOUNT)
    expect(a).toBeCloseTo(0.25, 6)
    expect(b).toBeGreaterThan(a)
    expect(c).toBeCloseTo(1, 6)
    expect(lossShakeIntensity(50_000)).toBe(1)
  })
})

describe('scaledCount', () => {
  it('escala la cantidad y nunca deja 0 si hay partículas activas', () => {
    expect(scaledCount(20, 1)).toBe(20)
    expect(scaledCount(20, 0.4)).toBe(8)
    expect(scaledCount(2, 0.1)).toBe(1)
  })
  it('factor 0, negativo o valores raros = ninguna', () => {
    expect(scaledCount(20, 0)).toBe(0)
    expect(scaledCount(20, -1)).toBe(0)
    expect(scaledCount(20, NaN)).toBe(0)
    expect(scaledCount(0, 1)).toBe(0)
  })
  it('un factor mayor a 1 no pasa de la cantidad base', () => {
    expect(scaledCount(10, 5)).toBe(10)
  })
})

describe('shakeKeyframes', () => {
  const seeded = () => { let i = 0; const v = [0.9, 0.1, 0.7, 0.3]; return () => v[i++ % v.length] }
  it('termina en reposo y los desplazamientos se apagan', () => {
    const f = shakeKeyframes(1, seeded())
    expect(f[f.length - 1]).toEqual({ transform: 'translate(0px, 0px) rotate(0deg)', offset: 1 })
    const dx = (t: string) => Math.abs(parseFloat(t.match(/translate\((-?[\d.]+)px/)![1]))
    expect(dx(f[1].transform)).toBeGreaterThan(dx(f[f.length - 2].transform))
  })
  it('los desplazamientos respetan la amplitud máxima', () => {
    const f = shakeKeyframes(1, () => 1)
    for (const fr of f) {
      const [dx, dy] = fr.transform.match(/-?[\d.]+(?=px)/g)!.map(Number)
      expect(Math.abs(dx)).toBeLessThanOrEqual(14 + 1e-6)
      expect(Math.abs(dy)).toBeLessThanOrEqual(14 * 0.6 + 1e-6)
    }
  })
  it('más intensidad = más amplitud y más duración', () => {
    const amp = (k: number) => Math.abs(parseFloat(shakeKeyframes(k, () => 1)[0].transform.match(/translate\((-?[\d.]+)px/)![1]))
    expect(amp(1)).toBeGreaterThan(amp(0.25))
    expect(shakeDuration(1)).toBeGreaterThan(shakeDuration(0.25))
    expect(shakeDuration(5)).toBe(shakeDuration(1))
  })
  it('offsets crecientes de 0 a 1', () => {
    const f = shakeKeyframes(0.5)
    expect(f[0].offset).toBe(0)
    for (let i = 1; i < f.length; i++) expect(f[i].offset).toBeGreaterThan(f[i - 1].offset)
    expect(f[f.length - 1].offset).toBe(1)
  })
})

describe('tweenValue', () => {
  it('empieza en el valor anterior y termina exactamente en el nuevo', () => {
    expect(tweenValue(100, 500, 0)).toBe(100)
    expect(tweenValue(100, 500, 1)).toBe(500)
    expect(tweenValue(100, 500, 2)).toBe(500)
  })
  it('sube y baja de forma monótona', () => {
    let prev = 1000
    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const v = tweenValue(1000, 200, t)
      expect(v).toBeLessThanOrEqual(prev)
      prev = v
    }
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5) // arranca rápido, frena al final
  })
  it('siempre devuelve enteros', () => {
    for (const t of [0.13, 0.37, 0.71]) expect(Number.isInteger(tweenValue(3, 1000, t))).toBe(true)
  })
})

describe('classifyFps', () => {
  const frames = (ms: number, n = 60) => Array.from({ length: n }, () => ms)
  it('60 y 30 fps son aceptables', () => {
    expect(classifyFps(frames(16.7))).toBe('ok')
    expect(classifyFps(frames(33))).toBe('ok')
  })
  it('menos de 25 fps es lento', () => {
    expect(classifyFps(frames(50))).toBe('low')
  })
  it('casi sin muestras = desconocido', () => {
    expect(classifyFps(frames(50, MIN_FPS_SAMPLES - 1))).toBe('unknown')
    expect(classifyFps([])).toBe('unknown')
  })
  it('un equipo lentísimo (pocas muestras, cada una muy larga) es lento, no desconocido', () => {
    expect(classifyFps(frames(283, 10))).toBe('low')
  })
  it('un par de tirones aislados no lo marcan como lento (usa la mediana)', () => {
    const d = [...frames(16.7, 58), 400, 600]
    expect(classifyFps(d)).toBe('ok')
  })
  it('ignora valores inválidos', () => {
    expect(classifyFps([...frames(16.7, 40), NaN, -5, 0])).toBe('ok')
  })
})

describe('startFpsProbe', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  function setup(frameMs: number) {
    vi.useFakeTimers()
    let t = 0
    vi.stubGlobal('requestAnimationFrame', (cb: (n: number) => void) =>
      setTimeout(() => { t += frameMs; cb(t) }, frameMs) as unknown as number)
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
    const listeners: Record<string, (() => void)[]> = {}
    vi.stubGlobal('document', {
      hidden: false,
      addEventListener: (e: string, f: () => void) => { (listeners[e] ??= []).push(f) },
      removeEventListener: (e: string, f: () => void) => { listeners[e] = (listeners[e] ?? []).filter(x => x !== f) },
    })
    return listeners
  }

  it('mide un equipo fluido y uno lento', () => {
    setup(16)
    const fast = vi.fn()
    startFpsProbe({ delayMs: 100, durationMs: 1000, onResult: fast })
    vi.advanceTimersByTime(3000)
    expect(fast).toHaveBeenCalledWith('ok', expect.any(Number))

    setup(80)
    const slow = vi.fn()
    startFpsProbe({ delayMs: 100, durationMs: 3000, onResult: slow })
    vi.advanceTimersByTime(10_000)
    expect(slow.mock.calls[0][0]).toBe('low')
  })
  it('si la pestaña se ocultó, descarta la medición', () => {
    const listeners = setup(80)
    const cb = vi.fn()
    startFpsProbe({ delayMs: 100, durationMs: 3000, onResult: cb })
    vi.advanceTimersByTime(500)
    ;(document as unknown as { hidden: boolean }).hidden = true
    listeners['visibilitychange']?.forEach(f => f())
    vi.advanceTimersByTime(10_000)
    expect(cb).toHaveBeenCalledWith('unknown', null)
  })
  it('cancelar antes de tiempo no entrega resultado', () => {
    setup(16)
    const cb = vi.fn()
    const stop = startFpsProbe({ delayMs: 100, durationMs: 1000, onResult: cb })
    vi.advanceTimersByTime(300)
    stop()
    vi.advanceTimersByTime(5000)
    expect(cb).not.toHaveBeenCalled()
  })
})

describe('shakeStore', () => {
  it('cada llamada incrementa seq y limita la intensidad a 1', () => {
    const s0 = useShakeStore.getState().seq
    shakeScreen(0.4)
    expect(useShakeStore.getState()).toMatchObject({ seq: s0 + 1, intensity: 0.4 })
    shakeScreen(3)
    expect(useShakeStore.getState()).toMatchObject({ seq: s0 + 2, intensity: 1 })
  })
  it('intensidad 0 o negativa no dispara nada', () => {
    const s0 = useShakeStore.getState().seq
    shakeScreen(0)
    shakeScreen(-1)
    expect(useShakeStore.getState().seq).toBe(s0)
  })
})

describe('device-tier medido', () => {
  it('si el FPS salió bajo, la gama pasa a baja', () => {
    setMeasuredLow(true)
    expect(detectTier()).toBe('low')
    setMeasuredLow(false)
    expect(['low', 'medium', 'high']).toContain(detectTier())
  })
})
