import { describe, it, expect, vi } from 'vitest'

vi.mock('../db', () => ({ saveSession: vi.fn() }))

import { GameRoom } from './GameRoom'
import { saveSession } from '../db'
import { readMatch, writeMatch } from './match-adapter'

const fake = (id: string) => ({ sessionId: id, send: vi.fn() }) as never

function startedRoom() {
  const room = new GameRoom() as any
  room.roomId = 'ADAPTER'
  room.listing = { metadata: {}, save: async () => {}, updateOne: async () => {} }
  room.broadcast = vi.fn()
  room.onCreate({})
  const clients = ['a', 'b'].map(id => { const c = fake(id); room.onJoin(c, { name: id }); return c })
  room.onMessageHandlers['start_game'](clients[0])
  return { room, clients }
}

describe('puente sala ↔ reglas', () => {
  it('escribir lo que se acaba de leer no cambia nada ni manda nada por la red', () => {
    const { room } = startedRoom()
    const s = room.state
    s.board[1].ownerId = s.players[0].id
    s.players[0].properties.push(1)
    s.lastDice.d1 = 2
    s.lastDice.d2 = 3
    s.encode()   // descarta los cambios ya "enviados"
    const before = readMatch(s)
    writeMatch(s, before)
    expect(s.encode()).toHaveLength(0)
    expect(readMatch(s)).toEqual(before)
  })

  it('subasta y tarjeta van y vuelven iguales', () => {
    const { room } = startedRoom()
    const s = room.state
    const m = readMatch(s)
    m.auction = { spaceId: 3, currentBid: 20, highBidderId: 'a', participants: ['a', 'b'], currentBidderId: 'b' }
    m.pendingCard = m.game.cosechaDeck[0]!
    writeMatch(s, m)
    expect(readMatch(s).auction).toEqual(m.auction)
    expect(readMatch(s).pendingCard).toEqual(m.pendingCard)
    writeMatch(s, { ...readMatch(s), auction: null, pendingCard: null })
    expect(readMatch(s)).toMatchObject({ auction: null, pendingCard: null })
  })

  it('la partida que termina se guarda una sola vez', () => {
    const { room, clients } = startedRoom()
    ;(saveSession as any).mockClear()
    room.forfeit(room.state.players.find((p: any) => p.id === 'b'))
    room.onMessageHandlers['end_turn'](clients[0])
    expect(room.state.winnerId).toBe('a')
    expect(saveSession).toHaveBeenCalledTimes(1)
  })
})

describe('límite de turnos en la sala', () => {
  function roomWith(turnLimit: unknown) {
    const room = new GameRoom() as any
    room.roomId = 'LIMIT'
    room.listing = { metadata: {}, save: async () => {}, updateOne: async () => {} }
    room.broadcast = vi.fn()
    room.onCreate({ turnLimit })
    const clients = ['a', 'b'].map(id => { const c = fake(id); room.onJoin(c, { name: id }); return c })
    room.onMessageHandlers['start_game'](clients[0])
    return { room, clients }
  }
  const finishTurn = (room: any, clients: unknown[]) => {
    room.state.pending = 'end'
    room.onMessageHandlers['end_turn'](clients[room.state.currentPlayerIndex])
  }

  it('termina al cumplirse y se guarda una vez', () => {
    const { room, clients } = roomWith(2)
    ;(saveSession as any).mockClear()
    for (let i = 0; i < 3; i++) finishTurn(room, clients)
    expect(room.state.winnerId).toBe('')
    expect(room.state.round).toBe(2)
    finishTurn(room, clients)
    expect(room.state.phase).toBe('game_over')
    expect(room.state.winnerId).not.toBe('')
    expect(saveSession).toHaveBeenCalledTimes(1)
  })

  it('la revancha empieza otra vez en la ronda 1 y abre la otra persona', () => {
    const { room, clients } = roomWith(1)
    finishTurn(room, clients)
    finishTurn(room, clients)
    clients.forEach(c => room.onMessageHandlers['rematch'](c))
    expect(room.state).toMatchObject({ round: 1, turnLimit: 1, currentPlayerIndex: 1, phase: 'playing' })
    finishTurn(room, clients)
    expect(room.state.phase).toBe('playing')
    finishTurn(room, clients)
    expect(room.state.phase).toBe('game_over')
  })

  it('una opción rara deja la partida sin límite', () => {
    expect(roomWith('veinte').room.state.turnLimit).toBe(0)
    expect(roomWith(-5).room.state.turnLimit).toBe(0)
  })
})
