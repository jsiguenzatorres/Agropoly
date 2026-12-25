import { describe, it, expect } from 'vitest'
import { advanceFloor, closeFloor, type Floor } from './auction-floor'
import type { AuctionState } from '../store/gameStore'

const ctx = {
  spaceName: 'Agencia Santa Ana',
  names: { a: 'Ana', b: 'Beto', c: 'Carla' },
  balances: { a: 1000, b: 1000, c: 1000 },
  minBid: 10,
}
const auction = (p: Partial<AuctionState>): AuctionState =>
  ({ spaceId: 6, currentBid: 0, highBidderId: null, participants: ['a', 'b', 'c'], currentBidderId: 'a', ...p })

const run = (steps: Partial<AuctionState>[]) =>
  steps.reduce<Floor | null>((f, s) => advanceFloor(f, auction(s), ctx), null)!

describe('sala de subastas', () => {
  it('abre anunciando la propiedad y la oferta mínima', () => {
    const f = run([{}])
    expect(f.call).toContain('Agencia Santa Ana')
    expect(f.call).toContain('ƒ10')
    expect(f.seats).toEqual(['a', 'b', 'c'])
  })
  it('cada oferta queda en el medidor, da un golpe y se anuncia con nombre', () => {
    const f = run([{}, { currentBid: 20, highBidderId: 'a', currentBidderId: 'b' }])
    expect(f.bids).toEqual({ a: 20 })
    expect(f.hits).toBe(1)
    expect(f.call).toBe('¡ƒ20, Ana! ¿Quién da más?')
  })
  it('quien pasa queda marcado; con dos en pie canta "a la una, a las dos"', () => {
    const f = run([
      {},
      { currentBid: 20, highBidderId: 'a', currentBidderId: 'b' },
      { currentBid: 20, highBidderId: 'a', currentBidderId: 'c', participants: ['a', 'c'] },
    ])
    expect(f.passed).toEqual(['b'])
    expect(f.call).toContain('a la una, a las dos')
    expect(f.call).toContain('¿Carla?')
  })
  it('el precio final es lo que realmente pagó el ganador, aunque el cierre llegue junto a la oferta', () => {
    const f = run([{}, { currentBid: 20, highBidderId: 'a', participants: ['a'] }])
    expect(closeFloor(f, 'a', { a: 960 })).toEqual({ spaceId: 6, winnerId: 'a', price: 40 })
    expect(closeFloor(f, null, {})).toEqual({ spaceId: 6, winnerId: null, price: 0 })
  })
})
