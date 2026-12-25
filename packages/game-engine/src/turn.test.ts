import { describe, it, expect } from 'vitest'
import { BOARD_DATA, GO_AMOUNT } from './board'
import { canActNow, resolveLanding, cardDestination, receivedGoSalary } from './turn'
import type { BoardSpace, Player } from './types'

const board = (): BoardSpace[] => BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0, mortgaged: false }))
const player = (id: string): Player => ({
  id, name: id, tokenId: 'milpa', balance: 1500, position: 0, jailed: false, jailTurns: 0,
  jailFreeCards: 0, bankrupt: false, isAI: false, difficulty: 'easy', properties: [],
})
const players = [player('a'), player('b')]
const firstProp = () => BOARD_DATA.find(s => s.type === 'prop')!.id

describe('etapa del turno', () => {
  it('solo deja hacer lo que corresponde al momento', () => {
    expect(canActNow('roll_dice', 'roll')).toBe(true)
    expect(canActNow('roll_dice', 'buy')).toBe(false)      // doble toque en "Lanzar"
    expect(canActNow('end_turn', 'pay_rent')).toBe(false)  // no se puede saltar la renta
    expect(canActNow('confirm_buy', 'pay_rent')).toBe(false)
    expect(canActNow('build', 'end')).toBe(true)
    expect(canActNow('draw_card', 'cosecha')).toBe(true)
  })
})

describe('caer en una casilla', () => {
  it('sin dueño se puede comprar; ajena se paga; propia o hipotecada no', () => {
    const b = board(); const id = firstProp()
    expect(resolveLanding(b[id], b, players, 'a', 7).pending).toBe('buy')
    b[id].ownerId = 'b'
    expect(resolveLanding(b[id], b, players, 'a', 7)).toMatchObject({ pending: 'pay_rent', amount: b[id].rents[0] })
    expect(resolveLanding(b[id], b, players, 'b', 7).pending).toBe('end')
    b[id].mortgaged = true
    expect(resolveLanding(b[id], b, players, 'a', 7).pending).toBe('end')
  })

  it('servicios cobran según los dados y cuántos tenga el dueño', () => {
    const b = board(); const [u1, u2] = BOARD_DATA.filter(s => s.type === 'utility').map(s => s.id)
    b[u1].ownerId = 'b'
    expect(resolveLanding(b[u1], b, players, 'a', 7).amount).toBe(28)
    b[u2].ownerId = 'b'
    expect(resolveLanding(b[u1], b, players, 'a', 7).amount).toBe(70)
  })

  it('INICIO paga y la casilla de Emergencia manda a Emergencia', () => {
    const b = board()
    expect(resolveLanding(b[0], b, players, 'a', 7).salary).toBe(GO_AMOUNT)
    const goToJail = b.find(s => s.type === 'gotojail')!
    expect(resolveLanding(goToJail, b, players, 'a', 7).toJail).toBe(true)
  })
})

describe('tarjetas que mueven', () => {
  it('avanzar a INICIO no cuenta vuelta aparte: se paga al caer', () => {
    expect(cardDestination({ action: 'move', to: 0 }, 22, board())).toEqual({ position: 0, passedGo: false })
  })
  it('avanzar pasando por INICIO sí paga; retroceder no', () => {
    expect(cardDestination({ action: 'move_relative', steps: 5 }, 38, board())).toEqual({ position: 3, passedGo: true })
    expect(cardDestination({ action: 'move_relative', steps: -3 }, 2, board())).toEqual({ position: 39, passedGo: false })
  })
  it('lleva a la siguiente propiedad sin dueño', () => {
    const b = board()
    const props = b.filter(s => s.type === 'prop').map(s => s.id)
    b[props[1]].ownerId = 'b'
    expect(cardDestination({ action: 'move_nearest_unowned' }, props[0], b)?.position).toBe(props[2])
    for (const id of props) b[id].ownerId = 'b'
    expect(cardDestination({ action: 'move_nearest_unowned' }, 5, b)).toBeNull()
  })
})

describe('anuncio de salario en INICIO', () => {
  it('solo cuando de verdad se cobró', () => {
    expect(receivedGoSalary(38, 4, false)).toBe(true)
    expect(receivedGoSalary(22, 0, false)).toBe(true)
    expect(receivedGoSalary(30, 10, true)).toBe(false)   // a Emergencia
    expect(receivedGoSalary(22, 19, false)).toBe(false)  // tarjeta de retroceso
    expect(receivedGoSalary(5, 5, false)).toBe(false)
  })
})
