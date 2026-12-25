// Cada prueba fija un fallo de la revisión de seguridad para que no vuelva.

import { describe, it, expect, vi, beforeAll } from 'vitest'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

vi.hoisted(() => {
  // Base de datos propia en memoria y contraseña conocida solo por esta prueba
  process.env.DB_PATH = ':memory:'
  process.env.ADMIN_PASSWORD = 'clave-de-prueba'
})

import { db, saveSession, leaderboard, analyticsSummary, pruneData } from './db'
import sessions from './api/sessions'
import analytics from './api/analytics'
import historias from './api/historias'
import rooms from './api/rooms'
import { GameRoom } from './rooms/GameRoom'
import { guardMatchmaking, isAllowedOrigin } from './lib/http-guards'
import { pickIp } from './lib/client-ip'
import { createFlood, isSaneMessage } from './lib/message-guard'
import { createQuietLog } from './lib/quiet-log'

const json = { 'Content-Type': 'application/json' }
const post = (app: typeof sessions, path: string, body: unknown) =>
  app.request(path, { method: 'POST', headers: json, body: typeof body === 'string' ? body : JSON.stringify(body) })

const result = (over: Record<string, unknown> = {}) => ({
  rank: 1, name: 'Ana', tokenId: 'maiz', isAI: false, balanceFinal: 1500, netWorthFinal: 1500,
  properties: 0, houses: 0, hotels: 0, bankrupt: false, isWinner: true, ...over,
})
const game = (id: string, results: unknown[] = [result()]) => ({
  session: { id, startedAt: 1, endedAt: 2, mode: 'solo', educationalMode: false, turnCount: 3, winnerName: 'Ana' },
  results,
})

describe('marcador', () => {
  beforeAll(() => {
    saveSession({
      session: { id: 'SALA1', startedAt: 0, endedAt: 5 * 60_000, mode: 'multi', educationalMode: false, turnCount: 20, winnerName: 'Rosa' },
      results: [result({ name: 'Rosa' })],
    })
    // Partidas en línea que no cuentan: una de pocos turnos y otra de pocos segundos
    for (const [id, endedAt, turnCount] of [['CORTA1', 5 * 60_000, 2], ['CORTA2', 9_000, 40]] as const) {
      saveSession({
        session: { id, startedAt: 0, endedAt, mode: 'multi', educationalMode: false, turnCount, winnerName: 'Tramposo' },
        results: [result({ name: 'Tramposo' })],
      })
    }
  })

  it('rechaza datos imposibles', async () => {
    const bad = [
      JSON.stringify(game('a')).replace('"netWorthFinal":1500', '"netWorthFinal":1e999'),
      game('b', [result({ tokenId: 'x'.repeat(900) })]),
      game('c', [result({ name: 'x'.repeat(900) })]),
      game('d', [result(), result({ rank: 2 })]),
      game('e', []),
    ]
    for (const body of bad) expect((await post(sessions, '/', body)).status).toBe(400)
  })

  it('una partida guardada no se puede pisar, y las del navegador no entran al marcador', async () => {
    expect((await post(sessions, '/', game('solo-1'))).status).toBe(200)
    expect((await post(sessions, '/', game('solo-1', [result({ name: 'Otro' })]))).status).toBe(409)
    // Reenviar el id de una sala no toca la partida real
    expect((await post(sessions, '/', game('SALA1', [result({ name: 'Intruso' })]))).status).toBe(200)
    expect(leaderboard().map(e => e.name)).toEqual(['Rosa'])
  })
})

describe('estadísticas', () => {
  const event = (over: Record<string, unknown>) => ({ ts: Date.now(), type: 'game_started', ...over })
  const nested = JSON.parse('['.repeat(1500) + ']'.repeat(1500))

  it('descarta el evento malo y guarda los demás', async () => {
    const res = await post(analytics, '/', { events: [
      event({ payload: { mode: 'solo', tokens: ['maiz', 'cafe'] } }),
      event({ type: 'game_ended', payload: { reason: nested } }),
      event({ type: 'inventado' }),
      event({ userName: 'x'.repeat(5000) }),
      event({ payload: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, 'x'.repeat(200)])) }),
    ] })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, count: 1 })
  })

  it('el resumen aguanta un dato ilegible ya guardado', () => {
    db.prepare(`INSERT INTO analytics_events (ts, event_type, payload) VALUES (?, 'game_ended', ?)`)
      .run(Date.now(), '{"reason":' + '['.repeat(1500) + ']'.repeat(1500) + '}')
    expect(() => analyticsSummary(0, Date.now() + 1000)).not.toThrow()
  })

  it('borra lo viejo y lo que sobra', () => {
    pruneData({ maxEvents: 1, maxSoloSessions: 0 })
    expect((db.prepare('SELECT COUNT(*) AS n FROM analytics_events').get() as { n: number }).n).toBe(1)
    const left = db.prepare('SELECT mode FROM game_sessions').all() as Array<{ mode: string }>
    expect(left.every(s => s.mode === 'multi')).toBe(true)
    expect((db.prepare('SELECT COUNT(*) AS n FROM game_results').get() as { n: number }).n).toBe(3)
  })
})

describe('ingreso al panel', () => {
  it('tras 8 fallos bloquea, incluso con la contraseña correcta', async () => {
    for (let i = 0; i < 8; i++) expect((await post(historias, '/admin/login', { password: 'no' })).status).toBe(401)
    expect((await post(historias, '/admin/login', { password: 'clave-de-prueba' })).status).toBe(429)
  }, 15_000)

  it('X-Real-IP solo se cree si viene del Nginx local', () => {
    expect(pickIp('127.0.0.1', '8.8.8.8')).toBe('8.8.8.8')
    expect(pickIp('192.168.1.20', '8.8.8.8')).toBe('192.168.1.20')
  })
})

describe('salas', () => {
  const fake = (id: string) => ({ sessionId: id, send: vi.fn() }) as never
  const makeRoom = (id = 'ROOM') => {
    const room = new GameRoom() as any
    room.roomId = id
    room.listing = { metadata: {}, save: async () => {}, updateOne: async () => {} }
    room.broadcast = vi.fn()
    room.onCreate({})
    return room
  }
  const join = (room: any, id: string, options: unknown) => { const c = fake(id); room.onJoin(c, options); return c }

  it('nombre y ficha raros se cambian por los de siempre', () => {
    const room = makeRoom()
    join(room, 'a', { name: ['x', 'y'], tokenId: { x: 1 } })
    join(room, 'b', { name: 5, tokenId: 'z'.repeat(900_000) })
    join(room, 'c', null)
    expect(room.state.players.map((p: any) => [p.name, p.tokenId])).toEqual(Array(3).fill(['Jugador', 'maiz']))
  })

  it('mensajes mal formados se ignoran sin excepción', () => {
    const room = makeRoom()
    const a = join(room, 'a', { name: 'a' })
    join(room, 'b', { name: 'b' })
    const h = room.onMessageHandlers
    for (const type of ['__proto__', 'constructor', 'toString']) {
      expect(h[type]).toBeUndefined()
    }
    h.start_game(a)
    const evil = { toString: 1, valueOf: 1 }
    expect(() => {
      h.chat_msg(a, { text: evil })
      h.place_bid(a, { amount: evil })
      h.build(a, { spaceId: evil })
      room.state.pending = 'end'
      h.propose_trade(a, { to: 'b', giveMoney: evil })
    }).not.toThrow()
    expect(room.state.hasTradeOffer).toBe(false)
    expect(room.broadcast).not.toHaveBeenCalledWith('chat_msg', expect.anything())
  })

  it('el orden de las cartas no viaja a los navegadores', () => {
    const room = makeRoom()
    expect(room.state.cosechaDeckIds.length).toBeGreaterThan(0)
    expect(JSON.stringify(room.state.toJSON())).not.toContain('DeckIds')
  })

  it('jugadores y espectadores tienen cupos separados', () => {
    const room = makeRoom()
    for (let i = 0; i < 6; i++) join(room, `s${i}`, { spectator: true })
    expect(() => join(room, 's6', { spectator: true })).toThrow()
    for (let i = 0; i < 6; i++) join(room, `p${i}`, { name: 'p' })
    expect(() => join(room, 'p6', { name: 'p' })).toThrow()
  })

  it('se encuentra por código y los fallos se frenan', async () => {
    const room = makeRoom('CONCODIGO')
    const found = await rooms.request(`/${room.state.roomCode.toLowerCase()}`)
    expect(await found.json()).toEqual({ roomId: 'CONCODIGO' })
    // Los errores de un alumno no dejan sin entrar a los demás de la misma conexión
    for (let i = 0; i < 100; i++) expect((await rooms.request('/ZZZZZ2')).status).toBe(404)
    expect((await rooms.request(`/${room.state.roomCode}`)).status).toBe(200)
    for (let i = 0; i < 30; i++) await rooms.request('/ZZZZZ2')
    expect((await rooms.request(`/${room.state.roomCode}`)).status).toBe(429)
  })
})

describe('mensajes de las salas', () => {
  const text = (s: string) => [13, 0xa0 + s.length, ...Buffer.from(s)]

  it('solo pasan los que la web puede mandar', () => {
    for (const ok of [[10], [12], text('roll_dice'), [...text('chat_msg'), 0x81, 0xa4]]) expect(isSaneMessage(ok)).toBe(true)
    const bad = [
      [13, 0xdb, 255, 255, 255, 255],   // 6 bytes que dejaban congelado todo el servidor
      [17, 0xdb, 255, 255, 255, 255],
      [13, 0xda, 0x9c, 0x0f, ...Array(3996).fill(255)],
      [13, 0xa5, 65],                   // dice medir 5 y trae 1
      [13, 0xa2, 255, 255],
      [13, 0xa0], [13], [], [99, 1], undefined,
    ]
    for (const bytes of bad) expect(isSaneMessage(bytes)).toBe(false)
  })

  it('cada conexión tiene su propio tope por segundo', () => {
    const flooding = createFlood(3)
    const a = {}, b = {}
    expect([1, 2, 3, 4].map(() => flooding(a, 1000))).toEqual([false, false, false, true])
    expect(flooding(b, 1000)).toBe(false)
    expect(flooding(a, 2000)).toBe(false)
  })

  it('la sala corta al que manda basura sin leerla, y atiende al resto', () => {
    const room = new GameRoom() as any
    room.roomId = 'GUARDA'
    room.listing = { metadata: {}, save: async () => {}, updateOne: async () => {} }
    const read = vi.fn()
    room._onMessage = read
    room.onCreate({})
    const client = { sessionId: 'x', leave: vi.fn() }
    room._onMessage(client, [13, 0xdb, 255, 255, 255, 255])
    expect(client.leave).toHaveBeenCalledWith(4002)
    expect(read).not.toHaveBeenCalled()
    room._onMessage(client, text('roll_dice'))
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('el registro tiene un tope por minuto', () => {
    const out = { log: vi.fn(), error: vi.fn() }
    const log = createQuietLog(5, out)
    for (let i = 0; i < 50; i++) log.error('x'.repeat(9000))
    expect(out.error).toHaveBeenCalledTimes(5)
    expect(out.error.mock.calls[0]![0].length).toBeLessThanOrEqual(500)
  })
})

describe('cupo de salas', () => {
  const makeRoom = (id: string) => {
    const room = new GameRoom() as any
    room.roomId = id
    room.listing = { metadata: {}, save: async () => {}, updateOne: async () => {} }
    room.disconnect = vi.fn(async () => {})
    room.onCreate({})
    return room
  }
  const from = (ip: string) => ({ headers: { 'x-real-ip': ip }, socket: { remoteAddress: '127.0.0.1' } })

  it('una dirección no puede ocupar todas, y al cerrarse una se libera su lugar', () => {
    const open = Array.from({ length: 60 }, (_, i) => makeRoom(`IP${i}`))
    for (const room of open) expect(room.onAuth({}, {}, from('8.8.8.8'))).toBe(true)
    expect(() => makeRoom('IP60').onAuth({}, {}, from('8.8.8.8'))).toThrow()
    expect(makeRoom('OTRA').onAuth({}, {}, from('9.9.9.9'))).toBe(true)
    // Los que entran a una sala ya abierta no gastan cupo
    expect(open[0].onAuth({}, {}, from('8.8.8.8'))).toBe(true)
    open[0].onDispose()
    expect(makeRoom('IP61').onAuth({}, {}, from('8.8.8.8'))).toBe(true)
  })

  it('se cierra la sala en la que nadie hace nada, sin regalar una victoria', () => {
    const minutes = (n: number) => Date.now() + n * 60_000
    const waiting = makeRoom('ESPERA')
    waiting.tick(minutes(29))
    expect(waiting.disconnect).not.toHaveBeenCalled()
    waiting.tick(minutes(31))
    expect(waiting.disconnect).toHaveBeenCalledWith(1000)
    const playing = makeRoom('JUEGO')
    playing.state.phase = 'playing'
    playing.tick(minutes(120))
    expect(playing.disconnect).not.toHaveBeenCalled()
    playing.tick(minutes(181))
    expect(playing.disconnect).toHaveBeenCalled()
    expect(playing.persisted).toBe(true)
  })
})

describe('matchmake', () => {
  it('solo acepta la misma dirección o las permitidas', () => {
    expect(isAllowedOrigin('https://juego.example', 'juego.example', [])).toBe(true)
    expect(isAllowedOrigin('http://localhost:5173', 'localhost:2567', ['http://localhost:5173'])).toBe(true)
    expect(isAllowedOrigin('https://otro.example', 'juego.example', [])).toBe(false)
    expect(isAllowedOrigin('null', 'juego.example', [])).toBe(false)
  })

  it('corta lo ajeno y lo enorme antes de que llegue a Colyseus', async () => {
    const seen: string[] = []
    const server = createServer((req, res) => { seen.push(req.url!); res.end('ok') })
    guardMatchmaking(server, 100, [], { requests: 6, created: 2 })
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const send = (body: string, headers: Record<string, string> = {}, path = '/matchmake/create/game_room') =>
      fetch(base + path, { method: 'POST', body, headers }).then(r => r.status)
    expect(await send('{}', { Origin: 'https://otro.example' })).toBe(403)
    expect(await send('x'.repeat(101))).toBe(413)
    expect(await send('{}', { Origin: base })).toBe(200)
    // Formas raras de la misma ruta, que se saltaban el freno de Nginx, y métodos que la web no usa
    for (const path of ['/?/matchmake/create/game_room', '/x/matchmake/create/game_room', '/matchmake/create/game_room?x=1', '/matchmake/join/game_room']) {
      expect(await send('{}', {}, path)).toBe(404)
    }
    expect((await fetch(`${base}/matchmake/game_room`)).status).toBe(404)
    expect((await fetch(`${base}/matchmake/create/game_room`)).status).toBe(405)
    // Cupo de salas creadas, y aparte el de pedidos en total
    expect(await send('{}')).toBe(200)
    expect(await send('{}')).toBe(429)
    const join = () => send('{}', {}, '/matchmake/joinById/ABC')
    expect([await join(), await join(), await join(), await join()]).toEqual([200, 200, 200, 429])
    expect(seen).toHaveLength(5)
    server.closeAllConnections()
    server.close()
  })
})
