import { describe, it, expect } from 'vitest'
import * as play from './play'
import { BOARD_DATA, JAIL_FINE, MAX_JAIL_TURNS, WEALTH_VICTORY } from './board'
import { mortgageValue, sellBuildingValue } from './rules'
import type { Match, Player, TradeOffer } from './types'

const player = (id: string, extra: Partial<Player> = {}): Player =>
  ({ id, name: id, balance: 1000, position: 0, jailed: false, jailTurns: 0, jailFreeCards: 0, bankrupt: false, isAI: false, properties: [], ...extra }) as Player

function match(ids = ['a', 'b', 'c'], extra: Partial<Match> = {}): Match {
  return {
    game: {
      players: ids.map(id => player(id)),
      board: BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0, mortgaged: false })),
      phase: 'roll', currentPlayerIndex: 0, turnCount: 1, doublesCount: 0,
      cosechaDeck: [], riesgoDeck: [], logEntries: [], educationalMode: false, winner: null,
    },
    pending: 'roll', pendingAmount: 0, lastDice: null, pendingCard: null, auction: null,
    ...extra,
  }
}

const props = BOARD_DATA.filter(s => s.type === 'prop')

function give(m: Match, playerIndex: number, spaceId: number, extra: { buildings?: number; mortgaged?: boolean } = {}) {
  const p = m.game.players[playerIndex]!
  Object.assign(m.game.board[spaceId]!, { ownerId: p.id }, extra)
  p.properties.push(spaceId)
}

describe('subasta', () => {
  const auction = (participants: string[]) =>
    match(['z', ...participants], {
      pending: 'auction',
      auction: { spaceId: props[0]!.id, currentBid: 0, highBidderId: null, participants: [...participants], currentBidderId: participants[0]! },
    })

  it('al pasar sigue quien venía después, también al dar la vuelta', () => {
    const m = auction(['a', 'b', 'c', 'd'])
    m.auction!.currentBidderId = 'b'
    play.passAuction(m)
    expect(m.auction!.currentBidderId).toBe('c')
    m.auction!.currentBidderId = 'd'
    play.passAuction(m)
    expect(m.auction!.currentBidderId).toBe('a')
  })

  it('rechaza una puja que no es número, menor al mínimo o sin saldo', () => {
    const m = auction(['a', 'b'])
    expect(play.placeBid(m, NaN)).toBe(false)
    expect(play.placeBid(m, 5)).toBe(false)
    expect(play.placeBid(m, 1001)).toBe(false)
    expect(m.auction!.highBidderId).toBeNull()
    expect(play.placeBid(m, 37)).toBe(true)   // cualquier monto desde el mínimo
    expect(m.auction!.currentBid).toBe(37)
  })

  it('quien queda solo con la mejor oferta paga y se lleva la propiedad', () => {
    const m = auction(['a', 'b'])
    play.placeBid(m, 40)
    play.passAuction(m)
    expect(m.auction).toBeNull()
    expect(m.game.board[props[0]!.id]!.ownerId).toBe('a')
    expect(m.game.players[1]!.balance).toBe(960)
  })
})

describe('pagos y quiebra', () => {
  it('no se paga mientras haya que juntar el dinero', () => {
    const m = match(['a', 'b'], { pending: 'pay_tax', pendingAmount: 80 })
    m.game.players[0]!.balance = 10
    give(m, 0, props.at(-1)!.id)
    expect(play.payPending(m)).toBe(false)
    expect(m.game.players[0]!.bankrupt).toBe(false)
  })

  it('quiebra por renta: las propiedades y el valor de las mejoras pasan al acreedor', () => {
    const m = match(['a', 'b'])
    const rented = props[0]!.id, built = props[1]!.id
    give(m, 1, rented)
    give(m, 0, built, { buildings: 1 })
    m.game.players[0]!.balance = 3
    m.game.players[0]!.position = rented
    m.pending = 'pay_rent'
    m.pendingAmount = 5000
    play.payPending(m)
    const [a, b] = m.game.players
    expect(a!.bankrupt).toBe(true)
    expect(b!.properties).toContain(built)
    expect(b!.balance).toBe(1000 + 3 + sellBuildingValue(m.game.board[built]!))
  })

  it('quiebra con el Banco: las propiedades quedan libres y sin hipoteca', () => {
    const m = match(['a', 'b'], { pending: 'pay_tax', pendingAmount: 5000 })
    give(m, 0, props[0]!.id, { mortgaged: true })
    play.payPending(m)
    expect(m.game.players[0]!.bankrupt).toBe(true)
    expect(m.game.board[props[0]!.id]).toMatchObject({ ownerId: null, mortgaged: false })
  })

  it('tarjeta que cobra a los demás: cada quien junta lo que le falte o quiebra', () => {
    const m = match(['a', 'b', 'c'], {
      pending: 'apply_card',
      pendingCard: { id: 'x', type: 'cosecha', icon: '', title: '', text: '', effect: { action: 'collect_from_players', amount: 50 } },
    })
    const sp = props.at(-1)!
    m.game.players[1]!.balance = 0
    give(m, 1, sp.id)
    m.game.players[2]!.balance = 20
    play.applyCard(m)
    const [a, b, c] = m.game.players
    expect(b!.bankrupt).toBe(false)
    expect(b!.balance).toBe(mortgageValue(sp) - 50)
    expect(c!.bankrupt).toBe(true)
    expect(a!.balance).toBe(1000 + 50 + 20)
  })

  it('tercer intento fallido en Emergencia: sale pagando la multa', () => {
    const m = match(['a', 'b'], { pending: 'jail_choice' })
    Object.assign(m.game.players[0]!, { jailed: true, jailTurns: MAX_JAIL_TURNS - 1 })
    const dice = [0, 0.2]   // 1 y 2: sin dobles
    play.rollForJail(m, () => dice.shift()!)
    expect(m.game.players[0]!.jailed).toBe(false)
    expect(m.game.players[0]!.balance).toBe(1000 - JAIL_FINE)
  })
})

describe('abandono y fin de la partida', () => {
  it('en su turno: sus bienes vuelven al Banco y sigue el siguiente', () => {
    const m = match(['a', 'b', 'c'])
    give(m, 0, props[0]!.id)
    play.forfeit(m, 'a')
    expect(m.game.board[props[0]!.id]!.ownerId).toBeNull()
    expect(m.game.currentPlayerIndex).toBe(1)
    expect(m.pending).toBe('roll')
  })

  it('si solo queda una persona, gana', () => {
    const m = match(['a', 'b'])
    play.forfeit(m, 'b')
    expect(m.game.winner).toBe('a')
    expect(m.pending).toBe('game_over')
  })

  it('en plena subasta sale de ella y su oferta se anula', () => {
    const m = match(['z', 'a', 'b'], {
      pending: 'auction',
      auction: { spaceId: props[0]!.id, currentBid: 40, highBidderId: 'a', participants: ['a', 'b'], currentBidderId: 'b' },
    })
    play.forfeit(m, 'a')
    expect(m.auction).toMatchObject({ currentBid: 0, highBidderId: null, participants: ['b'] })
  })

  it('al terminar el turno se gana por patrimonio', () => {
    const m = match(['a', 'b'], { pending: 'end' })
    m.game.players[1]!.balance = WEALTH_VICTORY
    play.endTurn(m)
    expect(m.game.winner).toBe('b')
  })
})

describe('tratos', () => {
  const offer = (extra: Partial<TradeOffer> = {}): TradeOffer =>
    ({ fromId: 'a', toId: 'b', giveMoney: 0, givePropertyId: -1, wantMoney: 100, wantPropertyId: -1, ...extra })

  it('un monto que no es número no toca los saldos', () => {
    const m = match(['a', 'b'])
    expect(play.acceptTrade(m.game, offer({ wantMoney: NaN }))).toBe(false)
    expect(m.game.players.map(p => p.balance)).toEqual([1000, 1000])
  })

  it('no se puede aceptar si quien propuso ya quebró', () => {
    const m = match(['a', 'b'])
    m.game.players[0]!.bankrupt = true
    expect(play.acceptTrade(m.game, offer())).toBe(false)
  })

  it('cambia dinero por propiedad', () => {
    const m = match(['a', 'b'])
    give(m, 1, props[0]!.id)
    expect(play.acceptTrade(m.game, offer({ giveMoney: 80, wantMoney: 0, wantPropertyId: props[0]!.id }))).toBe(true)
    expect(m.game.board[props[0]!.id]!.ownerId).toBe('a')
    expect(m.game.players[1]!.balance).toBe(1080)
  })
})

describe('límite de turnos', () => {
  const limited = (ids: string[], turnLimit: number, firstPlayerIndex = 0) => {
    const m = match(ids, { pending: 'end' })
    Object.assign(m.game, { turnLimit, round: 1, firstPlayerIndex, currentPlayerIndex: firstPlayerIndex })
    return m
  }
  /** Termina turnos hasta que acabe la partida y devuelve cuántos jugó cada quien. */
  function playOut(m: Match, max = 50) {
    const played: Record<string, number> = {}
    for (let i = 0; i < max && m.pending !== 'game_over'; i++) {
      const id = m.game.players[m.game.currentPlayerIndex]!.id
      played[id] = (played[id] ?? 0) + 1
      play.endTurn(m)
    }
    return played
  }

  it('todos juegan la misma cantidad, aunque no abra el primero', () => {
    const m = limited(['a', 'b', 'c'], 3, 1)
    expect(playOut(m)).toEqual({ a: 3, b: 3, c: 3 })
    expect(m.pending).toBe('game_over')
    expect(m.game.turnCount).toBe(1 + 9)   // arranca en 1 y se juegan 3 × 3 turnos
  })

  it('con alguien en quiebra, los demás completan sus turnos', () => {
    const m = limited(['a', 'b', 'c'], 2)
    m.game.players[0]!.bankrupt = true
    m.game.currentPlayerIndex = 1
    expect(playOut(m)).toEqual({ b: 2, c: 2 })
  })

  it('gana el mayor patrimonio; en empate, quien tiene más efectivo', () => {
    const m = limited(['a', 'b', 'c'], 1)
    const sp = props[0]!
    give(m, 1, sp.id)
    m.game.players[1]!.balance = 1100 - sp.price   // patrimonio 1100 con menos efectivo
    m.game.players[2]!.balance = 1100
    playOut(m)
    expect(m.game.winner).toBe('c')
  })

  it('un turno extra por dobles no cuenta como otro turno', () => {
    const m = limited(['a', 'b'], 1)
    m.game.doublesCount = 1
    play.endTurn(m)
    expect(m.game.currentPlayerIndex).toBe(0)
    expect(m.pending).toBe('roll')
  })

  it('sin límite la partida sigue', () => {
    const m = limited(['a', 'b'], 0)
    playOut(m, 20)
    expect(m.pending).toBe('roll')
  })
})
