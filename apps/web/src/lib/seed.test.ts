import { describe, expect, it } from 'vitest'
import { clearSeed, plantSeed, readSeed } from './seed'

const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) }, m } }

describe('la semilla de la próxima cosecha', () => {
  it('se siembra, se encuentra y se recoge', () => {
    const b = box(); expect(readSeed(b)).toBeNull()
    plantSeed('ahorrar', b); expect(readSeed(b)).toBe('ahorrar')
    clearSeed(b); expect(readSeed(b)).toBeNull()
  })
  it('guarda solo el hábito', () => {
    const b = box(); plantSeed('planear', b); expect([...b.m.values()]).toEqual(['planear'])
  })
  it('ignora algo raro o un almacenamiento cerrado', () => {
    const b = box(); b.setItem('agropoly:semilla', 'toString'); expect(readSeed(b)).toBeNull()
    const closed = { getItem: () => { throw new Error() }, setItem: () => { throw new Error() }, removeItem: () => { throw new Error() } }
    expect(readSeed(closed)).toBeNull(); expect(() => { plantSeed('ahorrar', closed); clearSeed(closed) }).not.toThrow(); expect(readSeed(null)).toBeNull()
  })
})
