import { describe, it, expect, vi } from 'vitest'
import {
  DAY_CYCLE_SECONDS, STATIC_LIGHT, dayLight, lerpHex, cloudState, CLOUD_COUNT,
  fogState, glintState, HIGHLAND_TILES, COAST_TILES, tokenIdle, flagSwing,
  easeOutBack, popScale, POP_SECONDS, cinematicBump, cinematicZoom,
  CINEMATIC_SECONDS, CINEMATIC_ZOOM,
} from './scene-life'
import { DEFAULT_FX_SETTINGS, parseFxSettings, resolveFx } from './fx-settings'
import { onTierChange, setMeasuredLow } from './device-tier'
import { useCameraFxStore, requestCameraShot } from '../store/cameraFxStore'
import { BOARD_DATA } from '@agropoly/game-engine'

describe('ciclo de luz (4.1)', () => {
  it('lerpHex mezcla y limita k', () => {
    expect(lerpHex('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(lerpHex('#102030', '#ffffff', -3)).toBe('#102030')
    expect(lerpHex('#102030', '#ffffff', 9)).toBe('#ffffff')
  })
  it('es periódico', () => {
    const a = dayLight(37), b = dayLight(37 + DAY_CYCLE_SECONDS)
    expect(b.sun).toBeCloseTo(a.sun, 6)
    expect(b.sunColor).toBe(a.sunColor)
  })
  it('nunca oscurece el tablero ni se aleja mucho de la luz actual', () => {
    for (let t = 0; t < DAY_CYCLE_SECONDS; t += 3) {
      const l = dayLight(t)
      expect(l.sun).toBeGreaterThanOrEqual(STATIC_LIGHT.sun * 0.9)
      expect(l.sun).toBeLessThanOrEqual(STATIC_LIGHT.sun * 1.1)
      expect(l.ambient).toBeGreaterThanOrEqual(STATIC_LIGHT.ambient * 0.9)
      expect(l.ambient).toBeLessThanOrEqual(STATIC_LIGHT.ambient * 1.1)
      expect(l.sunPos[1]).toBe(10)
    }
  })
  it('el color pasa de crema a dorado a mitad del ciclo', () => {
    expect(dayLight(0).sunColor).toBe('#fdf8ee')
    expect(dayLight(DAY_CYCLE_SECONDS / 2).sunColor).not.toBe('#fdf8ee')
  })
  it('acepta tiempos negativos', () => {
    expect(Number.isFinite(dayLight(-50).sun)).toBe(true)
  })
})

describe('nubes (4.1)', () => {
  it('se mantienen dentro del recorrido y con opacidad válida', () => {
    for (let i = 0; i < CLOUD_COUNT; i++) {
      for (let t = 0; t < 300; t += 7) {
        const c = cloudState(i, t)
        expect(c.x).toBeGreaterThanOrEqual(-10)
        expect(c.x).toBeLessThanOrEqual(10)
        expect(c.opacity).toBeGreaterThanOrEqual(0)
        expect(c.opacity).toBeLessThanOrEqual(0.16)
      }
    }
  })
  it('avanzan con el tiempo y se desvanecen en el borde', () => {
    const a = cloudState(0, 10), b = cloudState(0, 11)
    expect(b.x).toBeGreaterThan(a.x)
    // justo al entrar al recorrido la opacidad es 0
    const speed = 0.16
    const t0 = (20 - 0) / speed   // raw = 0 en i = 0
    expect(cloudState(0, t0).opacity).toBeCloseTo(0, 5)
  })
  it('las nubes no se encimen en el mismo carril', () => {
    const lanes = new Set(Array.from({ length: CLOUD_COUNT }, (_, i) => cloudState(i, 0).z))
    expect(lanes.size).toBe(CLOUD_COUNT)
  })
})

describe('clima por zona (4.4)', () => {
  it('las casillas indicadas existen y son agencias', () => {
    for (const id of [...HIGHLAND_TILES, ...COAST_TILES]) {
      expect(BOARD_DATA[id]?.type).toBe('prop')
    }
  })
  it('zona alta y costa no se mezclan', () => {
    expect(HIGHLAND_TILES.filter(id => COAST_TILES.includes(id))).toEqual([])
  })
  it('opacidades acotadas y sutiles', () => {
    for (let t = 0; t < 120; t += 1.3) {
      for (let i = 0; i < 3; i++) {
        const f = fogState(i, t), g = glintState(i, t)
        expect(f.opacity).toBeGreaterThan(0.05)
        expect(f.opacity).toBeLessThan(0.2)
        expect(g.opacity).toBeGreaterThan(0.04)
        expect(g.opacity).toBeLessThan(0.22)
        expect(Math.abs(f.dx)).toBeLessThanOrEqual(0.18)
      }
    }
  })
})

describe('fichas con vida propia (4.2)', () => {
  const ids = ['maiz', 'cafe', 'vaca', 'tractor', 'milpa', 'pez', 'verduras', 'cerdo', 'ternero', 'ternera']
  it('cada ficha se mueve y se mantiene en rangos pequeños', () => {
    for (const id of ids) {
      let moved = false
      for (let t = 0; t < 10; t += 0.05) {
        const a = tokenIdle(id, t)
        if (a.rotZ !== 0 || a.tail !== 0 || a.rotY !== 0 || a.scaleY !== 1) moved = true
        expect(Math.abs(a.rotZ)).toBeLessThan(0.15)
        expect(Math.abs(a.tail)).toBeLessThan(0.6)
        expect(a.scaleY).toBeGreaterThan(0.9)
        expect(a.scaleY).toBeLessThan(1.1)
      }
      expect(moved).toBe(true)
    }
  })
  it('la vaca y el pez mueven la cola; el tractor solo vibra', () => {
    const maxTail = (id: string) => Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(tokenIdle(id, i * 0.05).tail)))
    expect(maxTail('vaca')).toBeGreaterThan(0.4)
    expect(maxTail('pez')).toBeGreaterThan(0.4)
    expect(maxTail('tractor')).toBe(0)
  })
  it('ficha desconocida queda quieta', () => {
    expect(tokenIdle('otra', 3)).toEqual({ rotZ: 0, rotY: 0, scaleY: 1, tail: 0 })
  })
})

describe('construcciones (4.3)', () => {
  it('la bandera oscila de forma acotada', () => {
    for (let t = 0; t < 20; t += 0.1) expect(Math.abs(flagSwing(t))).toBeLessThan(0.5)
  })
  it('easeOutBack va de 0 a 1 con pasón', () => {
    expect(easeOutBack(0)).toBeCloseTo(0, 6)
    expect(easeOutBack(1)).toBeCloseTo(1, 6)
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => easeOutBack(i / 49)))).toBeGreaterThan(1)
    expect(easeOutBack(-4)).toBeCloseTo(0, 6)
    expect(easeOutBack(9)).toBeCloseTo(1, 6)
  })
  it('popScale arranca chico, termina en 1 y nunca es 0', () => {
    expect(popScale(0)).toBeGreaterThan(0)
    expect(popScale(0)).toBeLessThan(0.1)
    expect(popScale(POP_SECONDS)).toBeCloseTo(1, 6)
    expect(popScale(5)).toBeCloseTo(1, 6)
  })
})

describe('cámara cinematográfica (4.5)', () => {
  it('dura ≤ 1.2 s, empieza y termina en reposo', () => {
    expect(CINEMATIC_SECONDS).toBeLessThanOrEqual(1.2)
    expect(cinematicZoom(0)).toBe(1)
    expect(cinematicZoom(CINEMATIC_SECONDS)).toBe(1)
    expect(cinematicZoom(CINEMATIC_SECONDS + 5)).toBe(1)
    expect(cinematicZoom(-1)).toBe(1)
  })
  it('llega al máximo a mitad de la toma', () => {
    expect(cinematicBump(CINEMATIC_SECONDS / 2)).toBeCloseTo(1, 6)
    expect(cinematicZoom(CINEMATIC_SECONDS / 2)).toBeCloseTo(1 + CINEMATIC_ZOOM, 6)
  })
  it('sube y baja de forma continua', () => {
    let prev = 0, rising = true, flips = 0
    for (let t = 0.01; t < CINEMATIC_SECONDS; t += 0.01) {
      const b = cinematicBump(t)
      if (rising && b < prev) { rising = false; flips++ }
      prev = b
    }
    expect(flips).toBe(1)
  })
})

describe('ajustes nuevos: escenario vivo y cámara', () => {
  const base = { ...DEFAULT_FX_SETTINGS }
  it('vienen activos por defecto y se leen del almacenamiento', () => {
    expect(DEFAULT_FX_SETTINGS.scenery).toBe(true)
    expect(DEFAULT_FX_SETTINGS.cinematic).toBe(true)
    const p = parseFxSettings(JSON.stringify({ scenery: false, cinematic: false }))
    expect(p.scenery).toBe(false)
    expect(p.cinematic).toBe(false)
    expect(parseFxSettings(JSON.stringify({ scenery: 'si' })).scenery).toBe(true)
  })
  it('solo en calidad alta y sin "reducir movimiento"', () => {
    expect(resolveFx(base, 'high', false)).toMatchObject({ scenery: true, cinematic: true })
    expect(resolveFx(base, 'low', false)).toMatchObject({ scenery: false, cinematic: false })
    expect(resolveFx(base, 'high', true)).toMatchObject({ scenery: false, cinematic: false })
    expect(resolveFx({ ...base, quality: 'alta' }, 'low', false)).toMatchObject({ scenery: true })
    expect(resolveFx({ ...base, scenery: false }, 'high', false).scenery).toBe(false)
    expect(resolveFx({ ...base, cinematic: false }, 'high', false).cinematic).toBe(false)
  })
})

describe('aviso de cambio de gama', () => {
  it('avisa una sola vez por cambio real y se puede cancelar', () => {
    const fn = vi.fn()
    const off = onTierChange(fn)
    setMeasuredLow(true)
    setMeasuredLow(true)
    expect(fn).toHaveBeenCalledTimes(1)
    setMeasuredLow(false)
    expect(fn).toHaveBeenCalledTimes(2)
    off()
    setMeasuredLow(true)
    expect(fn).toHaveBeenCalledTimes(2)
    setMeasuredLow(false)
  })
})

describe('cameraFxStore', () => {
  it('dispara solo si está activo', () => {
    const s0 = useCameraFxStore.getState().seq
    requestCameraShot('buy', [1, 2], false)
    expect(useCameraFxStore.getState().seq).toBe(s0)
    requestCameraShot('riesgo', [3, 4], true)
    const st = useCameraFxStore.getState()
    expect(st.seq).toBe(s0 + 1)
    expect(st.kind).toBe('riesgo')
    expect(st.focus).toEqual([3, 4])
  })
})
