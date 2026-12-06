import { describe, it, expect, vi } from 'vitest'

vi.mock('../db', () => ({ saveSession: vi.fn() }))

import { GameRoom } from './GameRoom'
import { saveSession } from '../db'
import { AUTO_DELAY_MS } from './room-logic'

// Cliente falso: la sala solo usa sessionId y (en reconexión) el objeto como referencia.
const fake = (id: string) => ({ sessionId: id, send: vi.fn() }) as never

function makeRoom(opts: Record<string, unknown> = {}) {
  const room = new GameRoom() as any
  room.roomId = 'TESTROOM'
  room.listing = { metadata: {}, save: async () => {}, updateOne: async () => {} }
  room.broadcast = vi.fn()
  room.onCreate(opts)
  return room
}
const send = (room: any, c: unknown, type: string, msg?: unknown) => room.onMessageHandlers[type](c, msg)
const join = (room: any, id: string, name = id) => { const c = fake(id); room.onJoin(c, { name }); return c }

function startGame(room: any, ids = ['a', 'b']) {
  const cs = ids.map(id => join(room, id))
  send(room, cs[0], 'start_game')
  expect(room.state.phase).toBe('playing')
  return cs
}
const player = (room: any, id: string) => room.state.players.find((p: any) => p.id === id)

describe('GameRoom · opciones y código', () => {
  it('temporizador apagado y chat libre por defecto', () => {
    const r = makeRoom()
    expect(r.state.turnSeconds).toBe(0)
    expect(r.state.chatMode).toBe('free')
    expect(r.state.roomCode).toMatch(/^[A-HJ-NP-Z2-9]{4}$/)
    expect(r.listing.metadata.code).toBe(r.state.roomCode)
  })
  it('lee y acota las opciones de creación', () => {
    const r = makeRoom({ turnSeconds: 5, chatMode: 'reactions' })
    expect(r.state.turnSeconds).toBe(30)
    expect(r.state.chatMode).toBe('reactions')
  })
  it('los códigos de salas vivas no se repiten', () => {
    const codes = new Set(Array.from({ length: 40 }, () => makeRoom().state.roomCode))
    expect(codes.size).toBe(40)
  })
})

describe('GameRoom · reacciones y chat (6.3)', () => {
  it('solo pasan las 4 reacciones y con enfriamiento', () => {
    const r = makeRoom(); const [a] = startGame(r)
    send(r, a, 'react', { emoji: '🔥' }); send(r, a, 'react', { emoji: 'hola' })
    expect(r.broadcast).not.toHaveBeenCalledWith('react', expect.anything())
    send(r, a, 'react', { emoji: '👏' })
    send(r, a, 'react', { emoji: '🌽' })   // dentro del enfriamiento
    const reacts = r.broadcast.mock.calls.filter((c: any[]) => c[0] === 'react')
    expect(reacts).toHaveLength(1)
    expect(reacts[0][1].emoji).toBe('👏')
  })
  it('en modo "reactions" el chat de texto se ignora', () => {
    const r = makeRoom({ chatMode: 'reactions' }); const [a] = startGame(r)
    send(r, a, 'chat_msg', { text: 'hola' })
    expect(r.broadcast).not.toHaveBeenCalledWith('chat_msg', expect.anything())
  })
  it('en modo libre el chat funciona', () => {
    const r = makeRoom(); const [a] = startGame(r)
    send(r, a, 'chat_msg', { text: 'hola' })
    expect(r.broadcast).toHaveBeenCalledWith('chat_msg', expect.objectContaining({ text: 'hola' }))
  })
})

describe('GameRoom · piloto automático seguro (6.1/6.2)', () => {
  it('sin temporizador y con todos conectados nunca actúa', () => {
    const r = makeRoom(); startGame(r)
    r.tick(1_000); r.tick(10_000_000)
    expect(r.state.pending).toBe('roll')
    expect(r.state.turnDeadline).toBe(0)
  })

  it('al vencer el plazo tira los dados por quien tarda', () => {
    const r = makeRoom({ turnSeconds: 30 }); startGame(r)
    r.tick(1_000)
    expect(r.state.turnDeadline).toBe(31_000)
    r.tick(30_999)
    expect(r.state.pending).toBe('roll')
    r.tick(31_000)
    expect(r.state.pending).not.toBe('roll')
    expect(r.broadcast).toHaveBeenCalledWith('autopilot', expect.objectContaining({ reason: 'timeout', action: 'roll_dice' }))
  })

  it('un ausente avanza el turno, NUNCA compra y deja la propiedad a subasta', async () => {
    const r = makeRoom(); startGame(r)
    player(r, 'a').connected = false
    // Forzar caída en una propiedad libre: posición 1 (primera casilla de propiedad)
    const target = r.state.board.find((b: any) => b.type === 'prop')
    const a = player(r, 'a')
    a.position = target.id
    r.state.pending = 'buy'
    const balance = a.balance
    r.tick(5_000)                       // marca el inicio de la etapa
    r.tick(5_000 + AUTO_DELAY_MS)       // el piloto actúa
    expect(r.state.hasAuction).toBe(true)
    expect(target.ownerId).toBe('')
    expect(a.balance).toBe(balance)
    expect(a.properties.length).toBe(0)
  })

  it('en la subasta el piloto pasa y no puja', () => {
    const r = makeRoom(); startGame(r, ['a', 'b', 'c'])
    const target = r.state.board.find((b: any) => b.type === 'prop')
    player(r, 'a').position = target.id
    r.state.pending = 'buy'
    send(r, fake('a'), 'skip_buy')                     // a rechaza → subasta entre b y c
    expect(r.state.hasAuction).toBe(true)
    const bidder = r.state.auction.currentBidderId
    player(r, bidder).connected = false
    r.tick(10_000); r.tick(10_000 + AUTO_DELAY_MS)
    expect(r.state.auction.currentBid).toBe(0)
    expect(r.state.auction.participants.includes(bidder)).toBe(false)
  })

  it('un ausente cumple lo obligatorio: paga el impuesto', () => {
    const r = makeRoom(); startGame(r)
    const a = player(r, 'a'); a.connected = false
    r.state.pending = 'pay_tax'; r.state.pendingAmount = 100
    r.tick(1_000); r.tick(1_000 + AUTO_DELAY_MS)
    expect(a.balance).toBe(1500 - 100)
  })

  it('un turno completo de un ausente termina pasando al siguiente jugador y sin gastar de más', () => {
    const r = makeRoom(); startGame(r, ['a', 'b', 'c'])
    const a = player(r, 'a'); a.connected = false
    const start = r.state.currentPlayerIndex
    let now = 1_000
    for (let i = 0; i < 40 && r.state.currentPlayerIndex === start && r.state.phase === 'playing'; i++) {
      // Los demás (conectados) pasan en la subasta; el ausente lo maneja el piloto.
      if (r.state.hasAuction) send(r, fake(r.state.auction.currentBidderId), 'pass_auction')
      r.tick(now); now += AUTO_DELAY_MS + 10
    }
    expect(r.state.currentPlayerIndex).not.toBe(start)
    expect(a.properties.length).toBe(0)   // jamás compró
  })

  it('con todos desconectados no juega sola y congela el plazo', () => {
    const r = makeRoom({ turnSeconds: 30 }); startGame(r)
    r.state.players.forEach((p: any) => { p.connected = false })
    r.tick(1_000); r.tick(500_000)
    expect(r.state.pending).toBe('roll')
  })

  it('rechaza un intercambio si quien debe responder está ausente', () => {
    const r = makeRoom(); const [a] = startGame(r)
    r.state.pending = 'end'
    send(r, a, 'propose_trade', { to: 'b', giveMoney: 50, giveProp: -1, wantMoney: 0, wantProp: -1 })
    expect(r.state.hasTradeOffer).toBe(true)
    player(r, 'b').connected = false
    r.tick(1_000); r.tick(1_000 + AUTO_DELAY_MS)
    expect(r.state.hasTradeOffer).toBe(false)
    expect(player(r, 'a').balance).toBe(1500)
  })
})

describe('GameRoom · desconexión y reconexión', () => {
  it('desconexión no voluntaria: queda ausente (no en bancarrota) mientras espera', async () => {
    const r = makeRoom(); const [, b] = startGame(r)
    let resolve!: () => void
    r.allowReconnection = vi.fn(() => new Promise<void>(res => { resolve = res }))
    const p = r.onLeave(b, false)
    expect(player(r, 'b').connected).toBe(false)
    expect(player(r, 'b').bankrupt).toBe(false)
    resolve(); await p
    expect(player(r, 'b').connected).toBe(true)
    expect(player(r, 'b').bankrupt).toBe(false)
  })
  it('si vence el plazo de reconexión pasa a bancarrota y la partida puede terminar', async () => {
    const r = makeRoom(); const [, b] = startGame(r)
    r.allowReconnection = vi.fn(() => Promise.reject(new Error('timeout')))
    await r.onLeave(b, false)
    expect(player(r, 'b').bankrupt).toBe(true)
    expect(r.state.phase).toBe('game_over')
    expect(r.state.winnerId).toBe('a')
    expect(saveSession).toHaveBeenCalled()
  })
  it('salida voluntaria: abandona de inmediato, sin esperar', async () => {
    const r = makeRoom(); const [, b] = startGame(r, ['a', 'b', 'c'])
    r.allowReconnection = vi.fn()
    await r.onLeave(b, true)
    expect(r.allowReconnection).not.toHaveBeenCalled()
    expect(player(r, 'b').bankrupt).toBe(true)
    expect(r.state.phase).toBe('playing')
  })
  it('en el lobby quien sale se quita y el anfitrión pasa al siguiente', async () => {
    const r = makeRoom(); const a = join(r, 'a'); join(r, 'b')
    await r.onLeave(a, true)
    expect(r.state.players.length).toBe(1)
    expect(r.state.hostId).toBe('b')
  })
  it('tras terminar la partida, salir ya no cambia al ganador', async () => {
    const r = makeRoom(); const [a, b] = startGame(r)
    r.allowReconnection = vi.fn(() => Promise.reject(new Error('t')))
    await r.onLeave(b, false)
    expect(r.state.winnerId).toBe('a')
    await r.onLeave(a, true)
    expect(r.state.winnerId).toBe('a')
  })
})

describe('GameRoom · revancha (6.4)', () => {
  function finished() {
    const r = makeRoom(); const [a, b] = startGame(r)
    // a compra algo para comprobar el reinicio
    const sp = r.state.board.find((x: any) => x.type === 'prop')
    sp.ownerId = 'a'; sp.buildings = 2; player(r, 'a').properties.push(sp.id); player(r, 'a').balance = 123
    r.state.phase = 'game_over'; r.state.pending = 'game_over'; r.state.winnerId = 'a'; r.state.turnCount = 17
    return { r, a, b, sp }
  }
  it('espera a que todos voten', () => {
    const { r, a } = finished()
    send(r, a, 'rematch')
    expect(r.state.phase).toBe('game_over')
    expect(Array.from(r.state.rematchVotes)).toEqual(['a'])
  })
  it('con todos reinicia en la misma sala: tablero, dinero, mazos y turnos', () => {
    const { r, a, b, sp } = finished()
    send(r, a, 'rematch'); send(r, b, 'rematch'); send(r, b, 'rematch')
    expect(r.state.phase).toBe('playing')
    expect(r.state.pending).toBe('roll')
    expect(r.state.gameNumber).toBe(2)
    expect(r.state.winnerId).toBe('')
    expect(r.state.turnCount).toBe(0)
    expect(sp.ownerId).toBe('')
    expect(sp.buildings).toBe(0)
    expect(player(r, 'a').balance).toBe(1500)
    expect(player(r, 'a').properties.length).toBe(0)
    expect(r.state.rematchVotes.length).toBe(0)
    expect(r.state.cosechaDeckIds.length).toBeGreaterThan(0)
    expect(r.state.currentPlayerIndex).toBe(1)   // rota quién empieza
  })
  it('quien se fue no cuenta y se quita; con menos de 2 no hay revancha', () => {
    const r = makeRoom(); const [a] = startGame(r, ['a', 'b', 'c'])
    r.state.phase = 'game_over'
    player(r, 'c').connected = false
    send(r, a, 'rematch')
    expect(r.state.phase).toBe('game_over')     // falta el voto de b
    send(r, fake('b'), 'rematch')
    expect(r.state.phase).toBe('playing')
    expect(r.state.players.length).toBe(2)      // c fue retirado
  })
  it('la partida de la revancha se guarda con otro id', () => {
    const { r, a, b } = finished()
    send(r, a, 'rematch'); send(r, b, 'rematch')
    ;(saveSession as any).mockClear()
    player(r, 'b').bankrupt = true
    r.endTurn()
    expect((saveSession as any).mock.calls[0][0].session.id).toBe('TESTROOM-2')
  })
  it('solo se vota en game_over', () => {
    const r = makeRoom(); const [a] = startGame(r)
    send(r, a, 'rematch')
    expect(r.state.rematchVotes.length).toBe(0)
  })
})
