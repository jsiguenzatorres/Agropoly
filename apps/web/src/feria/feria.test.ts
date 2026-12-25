import { describe, it, expect } from 'vitest'
import { MODULES } from '../lib/aprende'
import { ants, calls, expenses, falling, loans, loanTotal, risks, secondsAt, LOAN_PAIRS, COINS_NEEDED } from './data'

const seeds = Array.from({ length: 200 }, (_, i) => i * 37)

describe('La Feria de Don Fomento', () => {
  it('cada vuelta va más rápida, sin volverse imposible', () => {
    expect(secondsAt(10, 1)).toBe(10)
    expect(secondsAt(10, 2)).toBeLessThan(10)
    expect(secondsAt(10, 50)).toBe(6)
  })

  it('siempre hay algo que aplastar y algo que respetar', () => {
    for (const s of seeds) for (const level of [1, 2, 6]) {
      const line = ants(s, level)
      expect(line.filter(a => a.leak).length).toBe(Math.min(5, 2 + level))
      expect(line.filter(a => !a.leak)).toHaveLength(2)
    }
  })

  it('en 14 segundos caen monedas de sobra para llenar la alcancía', () => {
    for (const s of seeds) {
      const seen = Array.from({ length: 12 }, (_, i) => falling(s, i))
      expect(seen.filter(x => x.coin).length).toBeGreaterThanOrEqual(COINS_NEEDED * 2)
      expect(new Set(seen.map(x => x.col)).size).toBeGreaterThan(1)
    }
  })

  it('siempre hay una oferta más barata, y no se adivina por el tamaño de la cuota', () => {
    for (const [best, other] of LOAN_PAIRS) expect(loanTotal(best)).toBeLessThan(loanTotal(other))
    expect(LOAN_PAIRS.some(([a, b]) => a.fee < b.fee)).toBe(true)
    expect(LOAN_PAIRS.some(([a, b]) => a.fee > b.fee)).toBe(true)
    const first = seeds.filter(s => { const [a, b] = loans(s); return loanTotal(a!) < loanTotal(b!) }).length
    expect(first).toBeGreaterThan(60)
    expect(first).toBeLessThan(140)
  })

  it('las llamadas mezclan verdaderas y falsas', () => {
    for (const s of seeds) for (const level of [1, 3]) {
      const list = calls(s, level)
      expect(list.some(c => c.fake)).toBe(true)
      expect(list.some(c => !c.fake)).toBe(true)
    }
    // Ningún mensaje verdadero pide algo
    for (const c of seeds.flatMap(s => calls(s, 1)).filter(c => !c.fake)) expect(c.text).not.toMatch(/\$|clave|datos|enlace/i)
  })

  it('no repite situaciones dentro de un juego', () => {
    for (const s of seeds) {
      expect(new Set(risks(s).map(r => r.text)).size).toBe(3)
      expect(new Set(expenses(s).map(e => e.text)).size).toBe(4)
    }
  })
})

it('los seis módulos están completos y en orden', () => {
  expect(MODULES.map(m => m.id)).toEqual([1, 2, 3, 4, 5, 6])
  for (const m of MODULES) {
    expect(m.points).toHaveLength(4)
    expect(m.url).toMatch(/^https:\/\/www\.bfa\.gob\.sv\/modulo-/)
  }
})
