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
    expect(r.state.roomCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(r.listing.private).toBe(true)                       // no aparece en ningún listado
    expect(GameRoom.roomIdByCode(r.state.roomCode)).toBe('TESTROOM')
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

  it('con un solo postor la primera oferta gana (nadie puja contra sí mismo)', () => {
    const r = makeRoom(); startGame(r)
    const target = r.state.board.find((b: any) => b.type === 'prop')
    player(r, 'a').position = target.id
    r.state.pending = 'buy'
    send(r, fake('a'), 'skip_buy')
    send(r, fake('b'), 'place_bid', { amount: 30 })
    expect(r.state.hasAuction).toBe(false)
    expect(r.state.board[target.id].ownerId).toBe('b')
    expect(player(r, 'b').balance).toBe(1500 - 30)
    expect(r.state.pending).toBe('end')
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

describe('GameRoom · arreglos de la revisión', () => {
  const firstProp = (r: any) => r.state.board.find((b: any) => b.type === 'prop')
  const card = (r: any, effect: unknown) => {
    r.state.pendingCard.id = 'x'
    r.state.pendingCard.effectJson = JSON.stringify(effect)
    r.state.hasPendingCard = true
    r.state.pending = 'apply_card'
  }

  it('un doble toque no tira dos veces ni compra lo ajeno ni salta la renta', () => {
    const r = makeRoom(); const [a] = startGame(r)
    const sp = firstProp(r); sp.ownerId = 'b'
    player(r, 'a').position = sp.id
    r.state.pending = 'pay_rent'; r.state.pendingAmount = 20
    send(r, a, 'roll_dice'); send(r, a, 'confirm_buy'); send(r, a, 'end_turn')
    expect(r.state.pending).toBe('pay_rent')
    expect(sp.ownerId).toBe('b')
    expect(player(r, 'a').position).toBe(sp.id)
    r.state.pending = 'buy'
    send(r, a, 'confirm_buy')
    expect(sp.ownerId).toBe('b')
    expect(player(r, 'a').balance).toBe(1500)
  })

  it('con el mazo agotado se vuelve a barajar', () => {
    const r = makeRoom(); const [a] = startGame(r)
    r.state.cosechaDeckIds = []
    r.state.pending = 'cosecha'
    send(r, a, 'draw_card')
    expect(r.state.pending).toBe('apply_card')
    expect(r.state.hasPendingCard).toBe(true)
  })

  it('una tarjeta que mueve resuelve la casilla: avanzar a INICIO paga', () => {
    const r = makeRoom(); const [a] = startGame(r)
    player(r, 'a').position = 22
    card(r, { action: 'move', to: 0 })
    send(r, a, 'apply_card')
    expect(player(r, 'a').balance).toBe(1700)
    expect(r.state.pending).toBe('end')
  })

  it('avanzar a la propiedad sin dueño la ofrece en venta', () => {
    const r = makeRoom(); const [a] = startGame(r)
    card(r, { action: 'move_nearest_unowned' })
    send(r, a, 'apply_card')
    expect(r.state.board[player(r, 'a').position].type).toBe('prop')
    expect(r.state.pending).toBe('buy')
  })

  it('ir a Emergencia con dobles termina el turno', () => {
    const r = makeRoom(); const [a] = startGame(r)
    player(r, 'a').jailed = true
    r.state.lastDice.doubles = true
    r.state.pending = 'end'
    send(r, a, 'end_turn')
    expect(r.state.players[r.state.currentPlayerIndex].id).toBe('b')
  })

  it('quien abandona devuelve sus bienes y sale de la subasta', async () => {
    const r = makeRoom(); const [a, b] = startGame(r, ['a', 'b', 'c'])
    const sp = r.state.board.filter((x: any) => x.type === 'prop')[1]
    sp.ownerId = 'b'; player(r, 'b').properties.push(sp.id)
    const target = firstProp(r)
    player(r, 'a').position = target.id
    r.state.pending = 'buy'
    send(r, a, 'skip_buy')
    r.allowReconnection = vi.fn()
    await r.onLeave(b, true)
    expect(sp.ownerId).toBe('')
    expect(r.state.auction.participants.includes('b')).toBe(false)
  })

  it('en la sala de espera un corte no saca al anfitrión', async () => {
    const r = makeRoom(); const a = join(r, 'a'); join(r, 'b')
    let resolve!: () => void
    r.allowReconnection = vi.fn(() => new Promise<void>(res => { resolve = res }))
    const p = r.onLeave(a, false)
    expect(r.state.players.length).toBe(2)
    expect(r.state.hostId).toBe('a')
    resolve(); await p
    expect(player(r, 'a').connected).toBe(true)
  })

  it('la revancha arranca si quien faltaba por votar se va', async () => {
    const r = makeRoom(); const [a, b, c] = startGame(r, ['a', 'b', 'c'])
    r.state.phase = 'game_over'; r.state.pending = 'game_over'
    send(r, a, 'rematch'); send(r, b, 'rematch')
    await r.onLeave(c, true)
    expect(r.state.phase).toBe('playing')
  })

  it('entrar tarde se rechaza con explicación', () => {
    const r = makeRoom(); startGame(r)
    expect(() => r.onJoin(fake('z'), { name: 'z' })).toThrow(/ya empezó/)
  })

  it('no se puede intercambiar una propiedad hipotecada', () => {
    const r = makeRoom(); const [a] = startGame(r)
    const sp = firstProp(r); sp.ownerId = 'a'; sp.mortgaged = true; player(r, 'a').properties.push(sp.id)
    r.state.pending = 'end'
    send(r, a, 'propose_trade', { to: 'b', giveMoney: 0, giveProp: sp.id, wantMoney: 10, wantProp: -1 })
    expect(r.state.hasTradeOffer).toBe(false)
  })
})

describe('GameRoom · juntar dinero antes de quebrar', () => {
  const props = (r: any) => r.state.board.filter((b: any) => b.type === 'prop')
  const give = (r: any, id: string, sp: any) => { sp.ownerId = id; player(r, id).properties.push(sp.id) }
  const debtCard = (r: any, amount: number) => {
    r.state.pendingCard.id = 'x'
    r.state.pendingCard.effectJson = JSON.stringify({ action: 'pay', amount })
    r.state.hasPendingCard = true
    r.state.pending = 'apply_card'
  }

  it('si alcanza hipotecando, no quiebra: hipoteca y paga', () => {
    const r = makeRoom(); const [a] = startGame(r)
    const sp = props(r).at(-1); give(r, 'a', sp)
    player(r, 'a').balance = 10
    r.state.pending = 'pay_tax'; r.state.pendingAmount = 100
    send(r, a, 'confirm_tax')
    expect(r.state.pending).toBe('pay_tax')              // todavía no paga ni quiebra
    expect(player(r, 'a').bankrupt).toBe(false)
    send(r, a, 'mortgage', { spaceId: sp.id })
    send(r, a, 'confirm_tax')
    expect(player(r, 'a').bankrupt).toBe(false)
    expect(player(r, 'a').balance).toBe(10 + Math.floor(sp.price * 0.5) - 100)
    expect(r.state.pending).toBe('end')
  })

  it('una tarjeta que no alcanza deja la deuda pendiente', () => {
    const r = makeRoom(); const [a] = startGame(r)
    const sp = props(r).at(-1); give(r, 'a', sp)
    player(r, 'a').balance = 10
    debtCard(r, 100)
    send(r, a, 'apply_card')
    expect(r.state.pending).toBe('pay_debt')
    expect(r.state.pendingAmount).toBe(100)
    send(r, a, 'end_turn')
    expect(r.state.pending).toBe('pay_debt')             // no se puede saltar
    send(r, a, 'mortgage', { spaceId: sp.id })
    send(r, a, 'confirm_debt')
    expect(r.state.pending).toBe('end')
    expect(player(r, 'a').bankrupt).toBe(false)
  })

  it('si ni juntando llega, quiebra como antes', () => {
    const r = makeRoom(); const [a] = startGame(r, ['a', 'b', 'c'])
    player(r, 'a').balance = 10
    debtCard(r, 500)
    send(r, a, 'apply_card')
    expect(player(r, 'a').bankrupt).toBe(true)
    expect(r.state.pending).toBe('end')
  })

  it('el piloto junta por quien está ausente en vez de dejarlo quebrar', () => {
    const r = makeRoom(); startGame(r)
    const sp = props(r).at(-1); give(r, 'a', sp)
    const a = player(r, 'a'); a.balance = 10; a.connected = false
    r.state.pending = 'pay_tax'; r.state.pendingAmount = 100
    r.tick(1_000); r.tick(1_000 + AUTO_DELAY_MS)
    expect(a.bankrupt).toBe(false)
    expect(sp.mortgaged).toBe(true)
    expect(r.state.pending).toBe('end')
  })

  it('salir de Emergencia con dobles no da otro turno', () => {
    const r = makeRoom(); const [a] = startGame(r)
    player(r, 'a').jailed = true
    r.state.pending = 'jail_choice'
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0)   // 1 y 1
    send(r, a, 'roll_for_jail')
    spy.mockRestore()
    expect(player(r, 'a').jailed).toBe(false)
    r.state.pending = 'end'
    send(r, a, 'end_turn')
    expect(r.state.players[r.state.currentPlayerIndex].id).toBe('b')
  })

  it('una tirada normal con dobles sí da otro turno', () => {
    const r = makeRoom(); const [a] = startGame(r)
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0)
    send(r, a, 'roll_dice')
    spy.mockRestore()
    r.state.pending = 'end'
    send(r, a, 'end_turn')
    expect(r.state.players[r.state.currentPlayerIndex].id).toBe('a')
  })
})
