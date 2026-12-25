import { describe, it, expect } from 'vitest'
import { BOARD_DATA } from './board'
import { raisableCash, mustRaiseFunds, fundingPlan, applyFunding } from './funds'
import { mortgageValue, sellBuildingValue } from './rules'
import { canActNow } from './turn'
import type { BoardSpace } from './types'

const board = (): BoardSpace[] => BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0, mortgaged: false }))
const group = (b: BoardSpace[], g: number) => b.filter(s => s.type === 'prop' && s.group === g)

function owner(b: BoardSpace[], spaces: BoardSpace[]) {
  spaces.forEach(s => { b[s.id].ownerId = 'a' })
}

describe('juntar dinero antes de quebrar', () => {
  it('cuenta mejoras e hipotecas, y lo hipotecado no vuelve a contar', () => {
    const b = board(); const [x, y] = group(b, group(b, 0).length ? 0 : 1)
    owner(b, [x, y]); b[x.id].buildings = 2; b[y.id].mortgaged = true
    expect(raisableCash('a', b)).toBe(2 * sellBuildingValue(x) + mortgageValue(x))
  })

  it('solo pide juntar cuando no alcanza el efectivo pero sí vendiendo o hipotecando', () => {
    const b = board(); const sp = b.find(s => s.type === 'prop')!
    owner(b, [sp])
    const max = 10 + mortgageValue(sp)
    expect(mustRaiseFunds('a', 500, b, 100)).toBe(false)     // le alcanza
    expect(mustRaiseFunds('a', 10, b, max)).toBe(true)       // juntando llega
    expect(mustRaiseFunds('a', 10, b, max + 1)).toBe(false)  // ni así: quiebra
  })

  it('primero hipoteca lo suelto y no toca el grupo completo si no hace falta', () => {
    const b = board()
    const g = b.find(s => s.type === 'prop')!.group
    const full = group(b, g)
    const loose = b.find(s => s.type === 'prop' && s.group !== g)!
    owner(b, [...full, loose])
    const steps = fundingPlan('a', 0, b, mortgageValue(loose))
    expect(steps).toEqual([{ type: 'mortgage', spaceId: loose.id }])
  })

  it('vende mejoras parejo y cubre la deuda', () => {
    const b = board()
    const full = group(b, b.find(s => s.type === 'prop')!.group)
    owner(b, full); full.forEach(s => { b[s.id].buildings = 2 })
    const debt = raisableCash('a', b)
    const player = { balance: 0 }
    const steps = fundingPlan('a', 0, b, debt)
    applyFunding(player, b, steps)
    expect(player.balance).toBeGreaterThanOrEqual(debt)
    expect(b.every(s => (s.buildings ?? 0) === 0)).toBe(true)
  })

  it('mientras hay una deuda se puede vender e hipotecar, pero no construir', () => {
    for (const stage of ['pay_rent', 'pay_tax', 'pay_debt']) {
      expect(canActNow('mortgage', stage)).toBe(true)
      expect(canActNow('sell_building', stage)).toBe(true)
      expect(canActNow('build', stage)).toBe(false)
      expect(canActNow('end_turn', stage)).toBe(false)
    }
    expect(canActNow('confirm_debt', 'pay_debt')).toBe(true)
    expect(canActNow('mortgage', 'buy')).toBe(false)
  })
})
