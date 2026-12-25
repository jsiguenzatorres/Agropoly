import { Room, Client } from '@colyseus/core'
import {
  BOARD_DATA, STARTING_BALANCE, HOTEL_LEVEL,
  getNetWorth, shuffle, COSECHA_DECK, RIESGO_DECK,
  canActNow, play,
} from '@agropoly/game-engine'
import type { Match, TradeOffer, TurnAction } from '@agropoly/game-engine'
import {
  GameStateSchema, PlayerState, BoardSpaceState,
} from '../schema/GameState'
import { saveSession } from '../db'
import { createFlood, isSaneMessage } from '../lib/message-guard'
import { quietLog } from '../lib/quiet-log'
import { readMatch, writeMatch } from './match-adapter'
import {
  isAllowedReaction, parseChatMode, parseTurnLimit, parseTurnSeconds, RateLimiter, REACTION_COOLDOWN_MS,
  planAutopilot, planTradeResponse, stepKey, deadlineFor, generateRoomCode, rematchReady,
  parsePlayerName, parseTokenId, parseMoney, MAX_PLAYERS, MAX_SPECTATORS, pickRoomToClose, isInPlay,
  RECONNECT_SECONDS, type AutoAction,
} from './room-logic'

interface JoinOptions {
  name?: string
  tokenId?: string
  educationalMode?: boolean
  spectator?: boolean
}

interface CreateOptions {
  turnSeconds?: number
  chatMode?: string
  turnLimit?: number
  openerIp?: string   // la pone el servidor (index.ts), nunca el navegador
}

const TICK_MS = 500
const CHAT_COOLDOWN_MS = 700
const LOBBY_RECONNECT_SECONDS = 60      // sala de espera: aguanta ir a compartir el código
const REMATCH_GRACE_MS = 10_000        // tras un corte al final, los demás no quedan esperando
const MAX_ROOMS = 500                  // tope de salas abiertas a la vez en el servidor
const MAX_ROOMS_PER_IP = 60             // y desde una misma dirección (un aula comparte una sola)
const IDLE_MS = 30 * 60_000            // sala de espera o partida terminada en la que nadie hace nada
const IDLE_PLAYING_MS = 3 * 3600_000   // en plena partida se espera mucho más
const MAX_MESSAGES = 40                // por segundo y por conexión
const CLOSE_NORMAL = 1000              // la web lo toma como salida y no intenta volver
const BAD_MESSAGE = 4002               // cierre por error del protocolo de Colyseus
const ERROR_LOG_MS = 1000              // como mucho un error anotado por segundo y por sala

/** Número de casilla que manda el cliente; cualquier otra cosa se ignora. */
const spaceId = (msg: { spaceId?: unknown } | undefined): number | null =>
  Number.isInteger(msg?.spaceId) ? (msg!.spaceId as number) : null

// Pago obligatorio de quien no responde: el piloto junta lo que falte antes que dejarlo quebrar
function payForAbsent(m: Match): void {
  const player = play.currentPlayer(m)
  if (player) play.raiseFunds(m, player, m.pendingAmount)
  play.payPending(m)
}

export class GameRoom extends Room<GameStateSchema> {
  maxClients = MAX_PLAYERS + MAX_SPECTATORS
  private readonly spectators = new Set<string>()
  private lastErrorLog = 0
  private lastActivity = Date.now()
  private openerIp = ''
  private createdAt = 0
  private lastUse = 0      // última jugada de una persona, o última vez que entró alguien
  private moves = 0        // jugadas de personas en esta sala; las del piloto no cuentan
  private readonly flooding = createFlood(MAX_MESSAGES)
  private startedAt = 0
  private persisted = false

  // Código → sala (un solo proceso de servidor, como hoy). Se liberan en onDispose.
  private static rooms = new Map<string, GameRoom>()

  /** Para unirse con el código dictado. Las salas no se publican en ninguna lista. */
  static roomIdByCode(code: string): string | undefined {
    return GameRoom.rooms.get(code)?.roomId
  }
  private lastStepKey = ''
  private stepSince = 0
  private lastTradeKey = ''
  private lastTimeSync = 0
  private tradeSince = 0
  private readonly reactionLimiter = new RateLimiter(REACTION_COOLDOWN_MS)
  private readonly chatLimiter = new RateLimiter(CHAT_COOLDOWN_MS)

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  /**
   * Una excepción en un manejador se anota y la sala sigue. Sin esto, Colyseus apaga TODO el
   * servidor ante cualquier error no atrapado.
   */
  onUncaughtException(error: Error, methodName: string) {
    const now = Date.now()
    if (now - this.lastErrorLog < ERROR_LOG_MS) return
    this.lastErrorLog = now
    console.error(`[GameRoom] ${this.roomId} error en ${methodName}: ${String(error.message).slice(0, 200)}`)
  }

  onCreate(options: CreateOptions | undefined) {
    this.setState(new GameStateSchema())
    this.openerIp = options?.openerIp ?? ''
    this.createdAt = this.lastUse = Date.now()
    this.takeSlot()
    // Sin prototipo: un mensaje llamado "__proto__" o "constructor" no debe encontrar un manejador
    Object.setPrototypeOf(this['onMessageHandlers'], null)
    this.guardMessages()
    this.populateBoard()
    this.populateDecks()

    this.state.turnSeconds = parseTurnSeconds(options?.turnSeconds)
    this.state.chatMode    = parseChatMode(options?.chatMode)
    this.state.turnLimit   = parseTurnLimit(options?.turnLimit)
    let code = generateRoomCode()
    for (let i = 0; i < 50 && GameRoom.rooms.has(code); i++) code = generateRoomCode()
    GameRoom.rooms.set(code, this)
    this.state.roomCode = code
    void this.setPrivate(true)   // fuera del listado público: se entra con el código o el enlace

    // Latido del piloto automático y de los plazos de turno.
    this.clock.setInterval(() => this.tick(), TICK_MS)

    this.onMessage('start_game', client => {
      if (this.state.hostId !== client.sessionId) return
      if (this.state.phase !== 'waiting') return
      if (this.state.players.length < 2) return
      this.state.rematchVotes.clear()
      this.state.phase = 'playing'
      this.state.pending = 'roll'
      this.state.currentPlayerIndex = 0
      this.startedAt = Date.now()
    })

    this.onMessage('roll_dice',     client => this.guard(client, 'roll_dice', () => this.play(play.rollDice)))
    this.onMessage('confirm_buy',   client => this.guard(client, 'confirm_buy', () => this.play(play.confirmBuy)))
    this.onMessage('skip_buy',      client => this.guard(client, 'skip_buy', () => this.play(play.skipBuy)))
    this.onMessage('confirm_rent',  client => this.guard(client, 'confirm_rent', () => this.play(play.payPending)))
    this.onMessage('confirm_tax',   client => this.guard(client, 'confirm_tax', () => this.play(play.payPending)))
    this.onMessage('confirm_debt',  client => this.guard(client, 'confirm_debt', () => this.play(play.payPending)))
    this.onMessage('draw_card',     client => this.guard(client, 'draw_card', () => this.play(play.drawCard)))
    this.onMessage('apply_card',    client => this.guard(client, 'apply_card', () => this.play(play.applyCard)))
    this.onMessage('pay_jail_fine', client => this.guard(client, 'pay_jail_fine', () => this.play(play.payJailFine)))
    this.onMessage('use_jail_card', client => this.guard(client, 'use_jail_card', () => this.play(play.useJailFreeCard)))
    this.onMessage('roll_for_jail', client => this.guard(client, 'roll_for_jail', () => this.play(play.rollForJail)))
    this.onMessage('end_turn',      client => this.guard(client, 'end_turn', () => this.endTurn()))
    for (const action of ['build', 'sell_building', 'mortgage', 'unmortgage'] as const) {
      const rule = { build: play.build, sell_building: play.sellBuilding, mortgage: play.mortgage, unmortgage: play.unmortgage }[action]
      this.onMessage(action, (client, msg: { spaceId: number }) => {
        const id = spaceId(msg)
        if (id !== null) this.guard(client, action, () => this.play(m => rule(m, id)))
      })
    }
    // Auction messages — guarded by current bidder, not current player
    this.onMessage('place_bid', (client, msg: { amount: number }) => {
      const amount = msg?.amount
      if (Number.isSafeInteger(amount)) this.auctionGuard(client, () => this.play(m => play.placeBid(m, amount)))
    })
    this.onMessage('pass_auction',
      client => this.auctionGuard(client, () => this.play(play.passAuction))
    )
    // Trade messages
    this.onMessage('propose_trade', (client, msg: {
      to: string; giveMoney: number; giveProp: number;
      wantMoney: number; wantProp: number;
    }) => this.tradeProposeGuard(client, () => this.proposeTrade(client.sessionId, msg)))
    this.onMessage('accept_trade', client => this.tradeResponseGuard(client, () => this.acceptTrade()))
    this.onMessage('reject_trade', client => this.tradeResponseGuard(client, () => this.rejectTrade()))

    // Chat + reactions — ephemeral, broadcast to all clients (not persisted in schema)
    this.onMessage('chat_msg', (client, msg: { text?: string }) => {
      if (this.state.chatMode === 'reactions') return   // sala solo con reacciones: sin texto libre
      const player = this.state.players.find((p: PlayerState) => p.id === client.sessionId)
      if (!player) return
      if (!this.chatLimiter.allow(client.sessionId, Date.now())) return
      const text = typeof msg?.text === 'string' ? msg.text.slice(0, 200).trim() : ''
      if (!text) return
      this.broadcast('chat_msg', { fromId: client.sessionId, fromName: player.name, text, ts: Date.now() })
    })
    this.onMessage('react', (client, msg: { emoji?: string }) => {
      const player = this.state.players.find((p: PlayerState) => p.id === client.sessionId)
      if (!player) return
      const emoji = msg?.emoji
      if (!isAllowedReaction(emoji)) return             // lista cerrada: 👏 😅 🌧️ 🌽
      if (!this.reactionLimiter.allow(client.sessionId, Date.now())) return
      this.broadcast('react', { fromId: client.sessionId, fromName: player.name, emoji, ts: Date.now() })
    })

    this.onMessage('rematch', client => this.voteRematch(client.sessionId))
    // Los tipos desconocidos se descartan en silencio: Colyseus los anotaría uno por uno en el registro
    this.onMessage('*', () => {})

    quietLog.log(`[GameRoom] Created — roomId=${this.roomId} code=${code}`)
  }

  /**
   * Quien manda bytes que la web nunca enviaría, o demasiados, pierde su conexión y nada más.
   * Va en la propia sala porque Colyseus los lee antes de avisar a onMessage.
   */
  private guardMessages() {
    const read = (this['_onMessage'] as (client: Client, bytes: Uint8Array) => void).bind(this)
    this['_onMessage'] = (client: Client, bytes: Uint8Array) => {
      if (this.flooding(client) || !isSaneMessage(bytes)) { client.leave(BAD_MESSAGE); return }
      this.lastActivity = Date.now()
      read(client, bytes)
    }
  }

  /** Cupo por dirección y, con el servidor lleno, lugar a costa de quien más salas acapara. */
  private takeSlot() {
    const rooms = [...GameRoom.rooms.values()]
    if (this.openerIp && rooms.filter(r => r.openerIp === this.openerIp).length >= MAX_ROOMS_PER_IP) {
      throw new Error('Hay demasiadas salas abiertas desde tu conexión.')
    }
    if (rooms.length < MAX_ROOMS) return
    const slots = rooms.map(room => ({
      room, ip: room.openerIp, createdAt: room.createdAt, lastUse: room.lastUse, inPlay: room.inPlay(),
    }))
    const victim = pickRoomToClose(slots, this.openerIp, this.createdAt)
    if (!victim) throw new Error('Hay demasiadas salas abiertas. Probá en un momento.')
    victim.room.shut('para dar lugar a otra')
  }

  private inPlay(): boolean {
    return this.state.phase === 'playing' && isInPlay(this.connectedPlayers().length, this.moves, this.lastUse, Date.now())
  }

  /** Cierra la sala desde el servidor. No es una victoria de nadie: no va al marcador. */
  private shut(why: string) {
    this.persisted = true
    GameRoom.rooms.delete(this.state.roomCode)   // deja el lugar libre ya, sin esperar a onDispose
    quietLog.log(`[GameRoom] ${this.roomId} cerrada ${why}`)
    void this.disconnect(CLOSE_NORMAL)
  }

  onJoin(client: Client, options: JoinOptions | null) {
    this.lastActivity = this.lastUse = Date.now()
    // El cliente usa esta hora para que la cuenta regresiva no dependa de su propio reloj.
    client.send('server_time', Date.now())
    // Spectators may join at any time — they don't enter the players array
    if (options?.spectator) {
      if (this.spectators.size >= MAX_SPECTATORS) throw new Error('Ya hay demasiados espectadores en esta sala.')
      this.spectators.add(client.sessionId)
      return
    }
    if (this.state.phase !== 'waiting') throw new Error('La partida ya empezó. Podés entrar como espectador.')
    if (this.state.players.length >= MAX_PLAYERS) throw new Error('La sala está llena.')
    const player = new PlayerState()
    player.id      = client.sessionId
    player.name    = parsePlayerName(options?.name)
    player.tokenId = parseTokenId(options?.tokenId)
    player.balance = STARTING_BALANCE
    if (this.state.players.length === 0) {
      player.isHost     = true
      this.state.hostId = client.sessionId
      this.state.educationalMode = !!options?.educationalMode
    }
    this.state.players.push(player)
    // Sin nombres en el registro: lo escribe cualquiera
    quietLog.log(`[GameRoom] jugador entró en ${this.roomId} (${this.state.players.length}/${MAX_PLAYERS})`)
  }

  async onLeave(client: Client, consented: boolean) {
    const player = this.state.players.find((p: PlayerState) => p.id === client.sessionId)
    this.reactionLimiter.forget(client.sessionId)
    this.chatLimiter.forget(client.sessionId)
    this.spectators.delete(client.sessionId)
    if (!player) return
    // Se espera a quien perdió la conexión: en la sala de espera sin quitarlo, y en partida
    // dejando que el piloto automático seguro juegue por él (cierre de pestaña, señal, etc.).
    player.connected = false
    if (!consented) {
      const inLobby = this.state.phase === 'waiting'
      // Si ya terminó, la revancha no se queda esperando al que se cayó
      if (this.state.phase === 'game_over') this.clock.setTimeout(() => this.maybeStartRematch(), REMATCH_GRACE_MS)
      try {
        await this.allowReconnection(client, inLobby ? LOBBY_RECONNECT_SECONDS : RECONNECT_SECONDS)
        player.connected = true
        quietLog.log(`[GameRoom] jugador reconectado en ${this.roomId}`)
        return
      } catch {
        // venció el plazo: se trata como abandono
      }
    }
    if (this.state.phase === 'waiting') { this.removeFromLobby(player.id); return }
    if (this.state.phase === 'game_over') { this.maybeStartRematch(); return }
    this.forfeit(player)
    quietLog.log(`[GameRoom] jugador abandonó ${this.roomId}`)
  }

  private removeFromLobby(id: string) {
    const idx = this.state.players.findIndex((p: PlayerState) => p.id === id)
    if (idx < 0) return
    this.state.players.splice(idx, 1)
    const newHost = this.state.players[0]
    if (this.state.hostId === id && newHost) {
      newHost.isHost = true
      this.state.hostId = newHost.id
    }
    quietLog.log(`[GameRoom] jugador salió de la sala ${this.roomId}`)
  }

  /** Abandono definitivo: sus bienes vuelven al Banco y la partida sigue sin esperarlo. */
  private forfeit(player: PlayerState) {
    if (player.bankrupt) return
    const trade = this.state.tradeOffer
    if (this.state.hasTradeOffer && (trade.fromId === player.id || trade.toId === player.id)) this.clearTradeOffer()
    this.play(m => play.forfeit(m, player.id))
  }

  onDispose() {
    const code = this.state?.roomCode ?? ''
    if (GameRoom.rooms.get(code) === this) GameRoom.rooms.delete(code)
    quietLog.log(`[GameRoom] Disposing ${this.roomId}`)
  }

  // ── Plazos de turno y piloto automático seguro (Fase 5 · Bloque 6) ─────────
  // El piloto NUNCA compra, construye, puja, hipoteca, paga multas voluntarias ni acepta
  // intercambios: solo avanza el turno y cumple lo que las reglas imponen (renta, impuesto,
  // efecto de carta). Ver room-logic.ts.

  private connectedPlayers(): PlayerState[] {
    return this.state.players.filter((p: PlayerState) => p.connected)
  }

  /** Latido del servidor. Público para poder probarlo con un reloj simulado. */
  tick(now: number = Date.now()) {
    if (now - this.lastActivity > (this.state.phase === 'playing' ? IDLE_PLAYING_MS : IDLE_MS)) {
      this.shut('por inactividad')
      return
    }
    if (now - this.lastTimeSync >= 5000) {
      this.lastTimeSync = now
      this.broadcast('server_time', now)
    }
    if (this.state.phase !== 'playing') {
      if (this.state.turnDeadline !== 0) this.state.turnDeadline = 0
      return
    }
    const s = this.state
    const tradeKey = s.hasTradeOffer ? `${s.tradeOffer.fromId}>${s.tradeOffer.toId}` : ''
    const key = stepKey({
      phase: s.phase, turnCount: s.turnCount, currentPlayerIndex: s.currentPlayerIndex,
      pending: s.pending, auctionBidderId: s.hasAuction ? s.auction.currentBidderId : '',
      gameNumber: s.gameNumber, tradeKey,
    })
    if (key !== this.lastStepKey) {
      this.lastStepKey = key
      this.stepSince = now
      s.turnDeadline = deadlineFor(now, s.turnSeconds)
    }
    // Si no queda nadie conectado no se juega sola: se congela el plazo hasta que vuelvan.
    if (this.connectedPlayers().length === 0) {
      this.stepSince = now
      s.turnDeadline = deadlineFor(now, s.turnSeconds)
      this.tradeSince = now
      return
    }

    if (s.hasTradeOffer) {
      if (tradeKey !== this.lastTradeKey) { this.lastTradeKey = tradeKey; this.tradeSince = now }
      const responder = s.players.find((p: PlayerState) => p.id === s.tradeOffer.toId)
      const act = planTradeResponse({
        now, since: this.tradeSince, responderConnected: !!responder?.connected, turnSeconds: s.turnSeconds,
      })
      if (act) {
        this.rejectTrade()
        this.broadcast('autopilot', { playerId: responder?.id ?? '', playerName: responder?.name ?? '', reason: responder?.connected ? 'timeout' : 'absent', action: act })
      }
      return
    }
    this.lastTradeKey = ''

    const actor = s.hasAuction
      ? s.players.find((p: PlayerState) => p.id === s.auction.currentBidderId)
      : s.players[s.currentPlayerIndex]
    if (!actor) return
    const plan = planAutopilot({
      now, stepSince: this.stepSince, deadline: s.turnDeadline,
      actorConnected: actor.connected, pending: s.pending, hasAuction: s.hasAuction,
    })
    if (!plan) return
    this.runAuto(plan.action)
    this.broadcast('autopilot', { playerId: actor.id, playerName: actor.name, reason: plan.reason, action: plan.action })
  }

  private runAuto(action: AutoAction) {
    switch (action) {
      case 'roll_dice':     this.play(play.rollDice); return
      case 'skip_buy':      this.play(play.skipBuy); return
      case 'confirm_rent':
      case 'confirm_tax':
      case 'confirm_debt':  this.play(payForAbsent); return
      case 'draw_card':     this.play(play.drawCard); return
      case 'apply_card':    this.play(play.applyCard); return
      case 'roll_for_jail': this.play(play.rollForJail); return
      case 'end_turn':      this.endTurn(); return
      case 'pass_auction':  this.play(play.passAuction); return
      case 'reject_trade':  this.rejectTrade(); return
    }
  }

  // ── Revancha ───────────────────────────────────────────────────────────────

  private voteRematch(sessionId: string) {
    if (this.state.phase !== 'game_over') return
    const p = this.state.players.find((x: PlayerState) => x.id === sessionId)
    if (!p || !p.connected) return
    if (!this.state.rematchVotes.includes(sessionId)) this.state.rematchVotes.push(sessionId)
    this.maybeStartRematch()
  }

  private maybeStartRematch() {
    if (this.state.phase !== 'game_over') return
    const connectedIds = this.connectedPlayers().map((p: PlayerState) => p.id)
    if (!rematchReady(Array.from(this.state.rematchVotes) as string[], connectedIds as string[])) return
    this.resetForRematch()
  }

  /** Reinicia la partida en la misma sala con los jugadores que siguen conectados. */
  private resetForRematch() {
    const s = this.state
    for (let i = s.players.length - 1; i >= 0; i--) {
      if (!s.players[i]!.connected) s.players.splice(i, 1)
    }
    if (!s.players.some((p: PlayerState) => p.id === s.hostId) && s.players[0]) {
      s.hostId = s.players[0].id
    }
    s.players.forEach((p: PlayerState) => {
      p.balance = STARTING_BALANCE
      p.position = 0
      p.jailed = false
      p.jailTurns = 0
      p.jailFreeCards = 0
      p.bankrupt = false
      p.properties.clear()
      p.isHost = p.id === s.hostId
    })
    s.board.forEach((b: BoardSpaceState) => { b.ownerId = ''; b.buildings = 0; b.mortgaged = false })
    this.populateDecks()
    s.hasPendingCard = false
    s.pendingCard.id = ''
    s.hasAuction = false
    s.auction.spaceId = -1
    s.auction.currentBid = 0
    s.auction.highBidderId = ''
    s.auction.currentBidderId = ''
    s.auction.participants.clear()
    this.clearTradeOffer()
    s.lastDice.d1 = 0
    s.lastDice.d2 = 0
    s.lastDice.doubles = false
    s.climate = 'sol'
    s.climateAge = 0
    s.pendingAmount = 0
    s.doublesCount = 0
    s.turnCount = 0
    s.round = 1
    s.winnerId = ''
    s.rematchVotes.clear()
    s.gameNumber++
    s.currentPlayerIndex = (s.gameNumber - 1) % s.players.length   // rota quién empieza
    s.pending = 'roll'
    s.phase = 'playing'
    this.persisted = false
    this.startedAt = Date.now()
    this.lastStepKey = ''
    quietLog.log(`[GameRoom] Rematch #${s.gameNumber} in ${this.roomId}`)
  }

  // ── Setup helpers ──────────────────────────────────────────────────────────

  private populateBoard() {
    for (const s of BOARD_DATA) {
      const b = new BoardSpaceState()
      b.id    = s.id
      b.type  = s.type
      b.group = s.group
      b.name  = s.name
      b.price = s.price
      b.hcost = s.hcost
      this.state.board.push(b)
    }
  }

  private populateDecks() {
    this.state.cosechaDeckIds = shuffle([...COSECHA_DECK]).map(c => c.id)
    this.state.riesgoDeckIds  = shuffle([...RIESGO_DECK]).map(c => c.id)
  }

  // ── Guards ─────────────────────────────────────────────────────────────────

  private guard(client: Client, action: TurnAction, fn: () => void) {
    if (this.state.phase !== 'playing') return
    if (this.state.hasAuction) return  // no regular turn actions during auction
    if (!canActNow(action, this.state.pending)) return  // toque repetido o fuera de etapa
    const current = this.state.players[this.state.currentPlayerIndex]
    if (!current || current.id !== client.sessionId) return
    this.countMove()
    fn()
  }

  private countMove() {
    this.moves++
    this.lastUse = Date.now()
  }

  private auctionGuard(client: Client, fn: () => void) {
    if (this.state.phase !== 'playing') return
    if (!this.state.hasAuction) return
    if (this.state.auction.currentBidderId !== client.sessionId) return
    this.countMove()
    fn()
  }

  // Only the current player can propose, and only when not in auction/trade already
  private tradeProposeGuard(client: Client, fn: () => void) {
    if (this.state.phase !== 'playing') return
    if (this.state.hasAuction || this.state.hasTradeOffer) return
    const current = this.state.players[this.state.currentPlayerIndex]
    if (!current || current.id !== client.sessionId) return
    if (this.state.pending !== 'end') return  // only between rolls
    fn()
  }

  // Only the trade recipient can accept/reject
  private tradeResponseGuard(client: Client, fn: () => void) {
    if (this.state.phase !== 'playing') return
    if (!this.state.hasTradeOffer) return
    if (this.state.tradeOffer.toId !== client.sessionId) return
    fn()
  }

  // ── Jugadas ────────────────────────────────────────────────────────────────

  /** Aplica una regla de game-engine sobre el estado de la sala. No anidar llamadas. */
  private play<T>(rule: (m: Match) => T): T {
    const match = readMatch(this.state)
    const result = rule(match)
    writeMatch(this.state, match)
    if (match.pending === 'game_over' && this.state.phase === 'playing') {
      this.state.phase = 'game_over'
      this.persistFinalSession()
    }
    return result
  }

  private endTurn() {
    this.play(play.endTurn)
  }

  private proposeTrade(fromId: string, msg: {
    to: string; giveMoney: number; giveProp: number;
    wantMoney: number; wantProp: number;
  }) {
    if (!msg || typeof msg.to !== 'string') return
    // Lo que llega del cliente se normaliza; un monto que no sea número se rechaza
    const giveMoney = parseMoney(msg.giveMoney), wantMoney = parseMoney(msg.wantMoney)
    if (giveMoney === null || wantMoney === null) return
    const slot = (propId: number) => (Number.isInteger(propId) && propId >= 0 ? propId : -1)
    const offer: TradeOffer = {
      fromId, toId: msg.to,
      giveMoney, givePropertyId: slot(msg.giveProp),
      wantMoney, wantPropertyId: slot(msg.wantProp),
    }
    if (!play.canProposeTrade(readMatch(this.state).game, offer)) return
    const t = this.state.tradeOffer
    t.fromId         = offer.fromId
    t.toId           = offer.toId
    t.giveMoney      = offer.giveMoney
    t.givePropertyId = offer.givePropertyId
    t.wantMoney      = offer.wantMoney
    t.wantPropertyId = offer.wantPropertyId
    this.state.hasTradeOffer = true
  }

  private acceptTrade() {
    if (!this.state.hasTradeOffer) return
    const { fromId, toId, giveMoney, givePropertyId, wantMoney, wantPropertyId } = this.state.tradeOffer
    // Se revisa otra vez: el estado pudo cambiar desde la propuesta
    this.play(m => play.acceptTrade(m.game, { fromId, toId, giveMoney, givePropertyId, wantMoney, wantPropertyId }))
    this.clearTradeOffer()
  }

  private rejectTrade() {
    this.clearTradeOffer()
  }

  private clearTradeOffer() {
    this.state.tradeOffer.fromId         = ''
    this.state.tradeOffer.toId           = ''
    this.state.tradeOffer.giveMoney      = 0
    this.state.tradeOffer.givePropertyId = -1
    this.state.tradeOffer.wantMoney      = 0
    this.state.tradeOffer.wantPropertyId = -1
    this.state.hasTradeOffer = false
  }

  private persistFinalSession() {
    if (this.persisted) return
    this.persisted = true
    try {
      const { game } = readMatch(this.state)
      const { board } = game
      const winner = this.state.players.find((p: PlayerState) => p.id === this.state.winnerId)
      const stats = this.state.players.map((p: PlayerState) => {
        let properties = 0, houses = 0, hotels = 0
        board.forEach(sp => {
          if (sp.ownerId !== p.id) return
          properties++
          const lvl = sp.buildings ?? 0
          if (lvl >= HOTEL_LEVEL) hotels++
          else if (lvl > 0) houses += lvl
        })
        return {
          player: p,
          netWorth: getNetWorth(game.players.find(x => x.id === p.id)!, board),
          properties, houses, hotels,
        }
      }).sort((a, b) => b.netWorth - a.netWorth)

      saveSession({
        session: {
          id:              this.state.gameNumber > 1 ? `${this.roomId}-${this.state.gameNumber}` : this.roomId,
          startedAt:       this.startedAt || Date.now(),
          endedAt:         Date.now(),
          mode:            'multi',
          educationalMode: this.state.educationalMode,
          turnCount:       this.state.turnCount,
          winnerName:      winner?.name ?? null,
        },
        results: stats.map((s, i) => ({
          rank:          i + 1,
          name:          s.player.name,
          tokenId:       s.player.tokenId,
          isAI:          s.player.isAI,
          balanceFinal:  s.player.balance,
          netWorthFinal: s.netWorth,
          properties:    s.properties,
          houses:        s.houses,
          hotels:        s.hotels,
          bankrupt:      s.player.bankrupt,
          isWinner:      s.player.id === this.state.winnerId,
        })),
      })
      quietLog.log(`[GameRoom] Session ${this.roomId} persisted (winner: ${winner?.name ?? '—'})`)
    } catch (e) {
      console.error('[GameRoom] Failed to persist session:', e)
    }
  }
}
