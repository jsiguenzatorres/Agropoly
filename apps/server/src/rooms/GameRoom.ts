import { Room, Client } from 'colyseus'
import {
  BOARD_DATA, STARTING_BALANCE, GO_AMOUNT, WEALTH_VICTORY, AUCTION_MIN_BID,
  JAIL_POSITION, JAIL_FINE, MAX_JAIL_TURNS, HOTEL_LEVEL,
  calcRent, canBuild, getNetWorth,
  canMortgage, canUnmortgage, canSellBuilding,
  mortgageValue, unmortgageCost, sellBuildingValue,
  shuffle, COSECHA_DECK, RIESGO_DECK,
  rollClimate, CLIMATE_INFO,
} from '@agropoly/game-engine'
import type { Card } from '@agropoly/game-engine'
import {
  GameStateSchema, PlayerState, BoardSpaceState,
} from '../schema/GameState'
import { saveSession } from '../db'
import {
  isAllowedReaction, parseChatMode, parseTurnSeconds, RateLimiter, REACTION_COOLDOWN_MS,
  planAutopilot, planTradeResponse, stepKey, deadlineFor, generateRoomCode, rematchReady,
  RECONNECT_SECONDS, type AutoAction,
} from './room-logic'

const rollD6 = () => Math.floor(Math.random() * 6) + 1

interface JoinOptions {
  name?: string
  tokenId?: string
  educationalMode?: boolean
  spectator?: boolean
}

interface CreateOptions {
  turnSeconds?: number
  chatMode?: string
}

const TICK_MS = 500
const CHAT_COOLDOWN_MS = 700

export class GameRoom extends Room<GameStateSchema> {
  maxClients = 6
  private startedAt = 0
  private persisted = false

  // Códigos de sala en uso (un solo proceso de servidor, como hoy). Se liberan en onDispose.
  private static activeCodes = new Set<string>()
  private lastStepKey = ''
  private stepSince = 0
  private lastTradeKey = ''
  private lastTimeSync = 0
  private tradeSince = 0
  private readonly reactionLimiter = new RateLimiter(REACTION_COOLDOWN_MS)
  private readonly chatLimiter = new RateLimiter(CHAT_COOLDOWN_MS)

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  onCreate(options: CreateOptions | undefined) {
    this.setState(new GameStateSchema())
    this.populateBoard()
    this.populateDecks()

    this.state.turnSeconds = parseTurnSeconds(options?.turnSeconds)
    this.state.chatMode    = parseChatMode(options?.chatMode)
    let code = generateRoomCode()
    for (let i = 0; i < 50 && GameRoom.activeCodes.has(code); i++) code = generateRoomCode()
    GameRoom.activeCodes.add(code)
    this.state.roomCode = code
    // Metadata visible en el listado de salas: permite unirse por código.
    void this.setMetadata({ code, turnSeconds: this.state.turnSeconds, chatMode: this.state.chatMode })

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

    this.onMessage('roll_dice',     client => this.guard(client, () => this.rollDice()))
    this.onMessage('confirm_buy',   client => this.guard(client, () => this.confirmBuy()))
    this.onMessage('skip_buy',      client => this.guard(client, () => this.skipBuy()))
    this.onMessage('confirm_rent',  client => this.guard(client, () => this.confirmRent()))
    this.onMessage('confirm_tax',   client => this.guard(client, () => this.confirmTax()))
    this.onMessage('draw_card',     client => this.guard(client, () => this.drawCard()))
    this.onMessage('apply_card',    client => this.guard(client, () => this.applyCard()))
    this.onMessage('pay_jail_fine', client => this.guard(client, () => this.payJailFine()))
    this.onMessage('use_jail_card', client => this.guard(client, () => this.useJailFreeCard()))
    this.onMessage('roll_for_jail', client => this.guard(client, () => this.rollForJail()))
    this.onMessage('end_turn',      client => this.guard(client, () => this.endTurn()))
    this.onMessage('build',
      (client, msg: { spaceId: number }) =>
        this.guard(client, () => this.build(msg?.spaceId))
    )
    this.onMessage('sell_building',
      (client, msg: { spaceId: number }) =>
        this.guard(client, () => this.sellBuilding(msg?.spaceId))
    )
    this.onMessage('mortgage',
      (client, msg: { spaceId: number }) =>
        this.guard(client, () => this.mortgage(msg?.spaceId))
    )
    this.onMessage('unmortgage',
      (client, msg: { spaceId: number }) =>
        this.guard(client, () => this.unmortgage(msg?.spaceId))
    )
    // Auction messages — guarded by current bidder, not current player
    this.onMessage('place_bid',
      (client, msg: { amount: number }) =>
        this.auctionGuard(client, () => this.placeBid(msg?.amount))
    )
    this.onMessage('pass_auction',
      client => this.auctionGuard(client, () => this.passAuction())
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
      const text = String(msg?.text ?? '').slice(0, 200).trim()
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

    console.log(`[GameRoom] Created — roomId=${this.roomId} code=${code}`)
  }

  onJoin(client: Client, options: JoinOptions) {
    // El cliente usa esta hora para que la cuenta regresiva no dependa de su propio reloj.
    client.send('server_time', Date.now())
    // Spectators may join at any time — they don't enter the players array
    if (options.spectator) {
      console.log(`[GameRoom] Spectator ${options.name ?? client.sessionId} joined`)
      return
    }
    if (this.state.phase !== 'waiting') return
    const player = new PlayerState()
    player.id      = client.sessionId
    player.name    = (options.name ?? 'Jugador').slice(0, 20)
    player.tokenId = options.tokenId ?? 'maiz'
    player.balance = STARTING_BALANCE
    if (this.state.players.length === 0) {
      player.isHost     = true
      this.state.hostId = client.sessionId
      this.state.educationalMode = !!options.educationalMode
    }
    this.state.players.push(player)
    console.log(`[GameRoom] ${player.name} joined (${this.state.players.length}/${this.maxClients})`)
  }

  async onLeave(client: Client, consented: boolean) {
    const idx = this.state.players.findIndex((p: PlayerState) => p.id === client.sessionId)
    this.reactionLimiter.forget(client.sessionId)
    this.chatLimiter.forget(client.sessionId)
    if (idx < 0) return
    const player = this.state.players[idx]
    if (!player) return
    if (this.state.phase === 'waiting') {
      this.state.players.splice(idx, 1)
      const newHost = this.state.players[0]
      if (this.state.hostId === client.sessionId && newHost) {
        newHost.isHost = true
        this.state.hostId = newHost.id
      }
      console.log(`[GameRoom] ${player.name} left the lobby`)
      return
    }
    // Partida en curso o terminada: el jugador queda "ausente" y el piloto automático
    // seguro juega por él mientras se espera que vuelva (cierre de pestaña, señal, etc.).
    player.connected = false
    if (!consented) {
      try {
        await this.allowReconnection(client, RECONNECT_SECONDS)
        player.connected = true
        console.log(`[GameRoom] ${player.name} reconnected`)
        return
      } catch {
        // venció el plazo: se trata como abandono
      }
    }
    if (this.state.phase !== 'playing') return          // terminada mientras esperábamos
    this.forfeit(player)
    console.log(`[GameRoom] ${player.name} left`)
  }

  /** Abandono definitivo (salida voluntaria o plazo de reconexión vencido). */
  private forfeit(player: PlayerState) {
    player.bankrupt = true
    if (this.state.players[this.state.currentPlayerIndex]?.id === player.id && !this.state.hasAuction) {
      this.endTurn()
    }
    this.checkGameOver()
  }

  onDispose() {
    GameRoom.activeCodes.delete(this.state.roomCode)
    console.log(`[GameRoom] Disposing ${this.roomId}`)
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
      case 'roll_dice':     return this.rollDice()
      case 'skip_buy':      return this.skipBuy()
      case 'confirm_rent':  return this.confirmRent()
      case 'confirm_tax':   return this.confirmTax()
      case 'draw_card':     return this.drawCard()
      case 'apply_card':    return this.applyCard()
      case 'roll_for_jail': return this.rollForJail()
      case 'end_turn':      return this.endTurn()
      case 'pass_auction':  return this.passAuction()
      case 'reject_trade':  return this.rejectTrade()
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
    s.cosechaDeckIds.clear()
    s.riesgoDeckIds.clear()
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
    s.pendingAmount = 0
    s.doublesCount = 0
    s.turnCount = 0
    s.winnerId = ''
    s.rematchVotes.clear()
    s.gameNumber++
    s.currentPlayerIndex = (s.gameNumber - 1) % s.players.length   // rota quién empieza
    s.pending = 'roll'
    s.phase = 'playing'
    this.persisted = false
    this.startedAt = Date.now()
    this.lastStepKey = ''
    console.log(`[GameRoom] Rematch #${s.gameNumber} in ${this.roomId}`)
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
    const cosecha = shuffle([...COSECHA_DECK])
    const riesgo  = shuffle([...RIESGO_DECK])
    cosecha.forEach(c => this.state.cosechaDeckIds.push(c.id))
    riesgo .forEach(c => this.state.riesgoDeckIds .push(c.id))
  }

  // ── Guards ─────────────────────────────────────────────────────────────────

  private guard(client: Client, fn: () => void) {
    if (this.state.phase !== 'playing') return
    if (this.state.hasAuction) return  // no regular turn actions during auction
    const current = this.state.players[this.state.currentPlayerIndex]
    if (!current || current.id !== client.sessionId) return
    fn()
  }

  private auctionGuard(client: Client, fn: () => void) {
    if (this.state.phase !== 'playing') return
    if (!this.state.hasAuction) return
    if (this.state.auction.currentBidderId !== client.sessionId) return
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

  // ── Liquidation: assets transfer on bankruptcy ─────────────────────────────
  // If creditor provided, properties + sold-improvement refund go to them; otherwise to bank.
  private liquidatePlayer(debtor: PlayerState, creditor: PlayerState | null) {
    const propIds = Array.from(debtor.properties).filter((n): n is number => typeof n === 'number')
    for (const propId of propIds) {
      const sp = this.state.board[propId]
      if (!sp) continue
      const lvl = sp.buildings ?? 0
      if (lvl > 0 && creditor) {
        const refund = (lvl >= 5 ? 5 : lvl) * Math.floor(sp.hcost * 0.5)
        creditor.balance += refund
      }
      sp.buildings = 0
      sp.mortgaged = false
      if (creditor) {
        sp.ownerId = creditor.id
        creditor.properties.push(propId)
      } else {
        sp.ownerId = ''
      }
    }
    debtor.properties.clear()
    debtor.balance = 0
    debtor.bankrupt = true
  }

  // ── Turn actions (ported from gameStore.ts) ────────────────────────────────

  private rollDice() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || player.bankrupt) return
    if (player.jailed) { this.state.pending = 'jail_choice'; return }

    const d1 = rollD6(), d2 = rollD6()
    const doubles = d1 === d2
    const total = d1 + d2
    this.state.lastDice.d1 = d1
    this.state.lastDice.d2 = d2
    this.state.lastDice.doubles = doubles
    this.state.climate = rollClimate()

    if (doubles) {
      this.state.doublesCount++
      if (this.state.doublesCount >= 3) {
        player.position = JAIL_POSITION
        player.jailed = true
        player.jailTurns = 0
        this.state.doublesCount = 0
        this.state.pending = 'end'
        return
      }
    } else {
      this.state.doublesCount = 0
    }

    const prevPos = player.position
    player.position = (player.position + total) % 40
    if (player.position < prevPos && player.position !== 0) player.balance += GO_AMOUNT

    const space = this.state.board[player.position]
    if (!space) { this.state.pending = 'end'; return }

    switch (space.type) {
      case 'go':
        player.balance += GO_AMOUNT
        this.state.pending = 'end'
        break
      case 'jail':
        this.state.pending = 'end'
        break
      case 'gotojail':
        player.position = JAIL_POSITION
        player.jailed = true
        player.jailTurns = 0
        this.state.doublesCount = 0
        this.state.pending = 'end'
        break
      case 'free':
        this.state.pending = 'end'
        break
      case 'tax':
        this.state.pendingAmount = space.price
        this.state.pending = 'pay_tax'
        break
      case 'cosecha':
        this.state.pending = 'cosecha'
        break
      case 'riesgo':
        this.state.pending = 'riesgo'
        break
      case 'prop':
      case 'station':
      case 'utility':
        if (!space.ownerId) {
          this.state.pending = 'buy'
        } else if (space.ownerId === player.id) {
          this.state.pending = 'end'
        } else {
          const owner = this.state.players.find((p: PlayerState) => p.id === space.ownerId)
          if (!owner || owner.bankrupt || space.mortgaged) {
            this.state.pending = 'end'
            break
          }
          let rent = 0
          if (space.type === 'utility') {
            const ownerUtils = this.state.board.filter((x: BoardSpaceState) => x.type === 'utility' && x.ownerId === space.ownerId).length
            rent = total * (ownerUtils === 2 ? 10 : 4)
          } else {
            const board = this.toEngineBoard()
            const players = this.toEnginePlayers()
            const engineSpace = board[player.position]
            rent = calcRent(engineSpace, board, players)
          }
          this.state.pendingAmount = rent
          this.state.pending = 'pay_rent'
        }
        break
      default:
        this.state.pending = 'end'
    }
  }

  private confirmBuy() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player) return
    const space = this.state.board[player.position]
    if (!space || player.balance < space.price) return
    player.balance -= space.price
    space.ownerId = player.id
    player.properties.push(space.id)
    this.state.pending = 'end'
  }

  private skipBuy() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player) { this.state.pending = 'end'; return }
    const space = this.state.board[player.position]
    if (!space || space.ownerId) { this.state.pending = 'end'; return }
    const eligible: string[] = []
    this.state.players.forEach((p: PlayerState) => {
      if (p.id !== player.id && !p.bankrupt) eligible.push(p.id)
    })
    if (eligible.length === 0) { this.state.pending = 'end'; return }
    this.state.auction.spaceId         = space.id
    this.state.auction.currentBid      = 0
    this.state.auction.highBidderId    = ''
    this.state.auction.currentBidderId = eligible[0]
    this.state.auction.participants.clear()
    eligible.forEach(id => this.state.auction.participants.push(id))
    this.state.hasAuction = true
    this.state.pending    = 'auction'
  }

  private placeBid(amount: number) {
    if (!this.state.hasAuction) return
    if (typeof amount !== 'number' || isNaN(amount)) return
    const a = this.state.auction
    const bidder = this.state.players.find((p: PlayerState) => p.id === a.currentBidderId)
    if (!bidder || bidder.bankrupt) return
    const minBid = Math.max(a.currentBid + AUCTION_MIN_BID, AUCTION_MIN_BID)
    if (amount < minBid || amount > bidder.balance) return
    a.currentBid = amount
    a.highBidderId = bidder.id
    const idx = a.participants.indexOf(bidder.id)
    const nextIdx = (idx + 1) % a.participants.length
    a.currentBidderId = a.participants[nextIdx] ?? bidder.id
  }

  private passAuction() {
    if (!this.state.hasAuction) return
    const a = this.state.auction
    const currentId = a.currentBidderId
    // Remove currentId from participants
    const idx = a.participants.indexOf(currentId)
    if (idx >= 0) a.participants.splice(idx, 1)
    // Finalize if 0 participants left, or only the high bidder remains
    const onlyHighLeft = a.participants.length === 1 && a.participants[0] === a.highBidderId
    if (a.participants.length === 0 || onlyHighLeft) {
      if (a.highBidderId && a.currentBid > 0) {
        const winner = this.state.players.find((p: PlayerState) => p.id === a.highBidderId)
        const space = this.state.board[a.spaceId]
        if (winner && space) {
          winner.balance -= a.currentBid
          space.ownerId = winner.id
          winner.properties.push(space.id)
        }
      }
      this.state.hasAuction = false
      a.spaceId = -1
      a.currentBid = 0
      a.highBidderId = ''
      a.currentBidderId = ''
      a.participants.clear()
      this.state.pending = 'end'
      return
    }
    // Advance bidder
    const safeIdx = idx >= 0 && idx < a.participants.length ? idx : 0
    a.currentBidderId = a.participants[safeIdx] ?? a.participants[0] ?? ''
  }

  private confirmRent() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player) return
    const space = this.state.board[player.position]
    const amount = this.state.pendingAmount
    const owner = this.state.players.find((p: PlayerState) => p.id === space?.ownerId) ?? null
    if (player.balance >= amount) {
      player.balance -= amount
      if (owner) owner.balance += amount
    } else {
      if (owner) owner.balance += player.balance
      this.liquidatePlayer(player, owner)
    }
    this.state.pendingAmount = 0
    this.state.pending = 'end'
  }

  private confirmTax() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player) return
    if (player.balance >= this.state.pendingAmount) player.balance -= this.state.pendingAmount
    else this.liquidatePlayer(player, null)
    this.state.pendingAmount = 0
    this.state.pending = 'end'
  }

  private drawCard() {
    const isCosecha = this.state.pending === 'cosecha'
    const deckIds = isCosecha ? this.state.cosechaDeckIds : this.state.riesgoDeckIds
    if (deckIds.length === 0) return
    const cardId = deckIds.shift()!
    const source = isCosecha ? COSECHA_DECK : RIESGO_DECK
    const card = source.find(c => c.id === cardId)
    if (!card) { this.state.pending = 'end'; return }
    this.state.pendingCard.id    = card.id
    this.state.pendingCard.type  = card.type
    this.state.pendingCard.icon  = card.icon
    this.state.pendingCard.title = card.title
    this.state.pendingCard.text  = card.text
    this.state.pendingCard.effectJson = JSON.stringify(card.effect)
    this.state.hasPendingCard = true
    this.state.pending = 'apply_card'
  }

  private applyCard() {
    if (!this.state.hasPendingCard) return
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player) return
    const effect = JSON.parse(this.state.pendingCard.effectJson) as Card['effect']

    switch (effect.action) {
      case 'collect': {
        const isCosechaCard = this.state.pendingCard.type === 'cosecha'
        const mult = isCosechaCard
          ? (CLIMATE_INFO[this.state.climate as keyof typeof CLIMATE_INFO]?.multiplier ?? 1)
          : 1
        player.balance += Math.round(effect.amount * mult)
        break
      }
      case 'pay':
        if (player.balance >= effect.amount) player.balance -= effect.amount
        else this.liquidatePlayer(player, null)
        break
      case 'move':
        player.position = effect.to
        break
      case 'move_relative':
        player.position = Math.max(0, (player.position + effect.steps + 40) % 40)
        break
      case 'go_to_jail':
        player.position = JAIL_POSITION
        player.jailed = true
        player.jailTurns = 0
        break
      case 'jail_free':
        player.jailFreeCards++
        break
      case 'collect_from_players':
        this.state.players.forEach((p: PlayerState) => {
          if (p.id === player.id || p.bankrupt) return
          if (p.balance >= effect.amount) {
            p.balance -= effect.amount
            player.balance += effect.amount
          } else {
            player.balance += p.balance
            this.liquidatePlayer(p, player)
          }
        })
        break
      case 'pay_per_building': {
        let total = 0
        this.state.board.forEach((sp: BoardSpaceState) => {
          if (sp.ownerId === player.id && sp.buildings > 0) {
            total += sp.buildings < 5 ? sp.buildings * effect.house : effect.hotel
          }
        })
        if (player.balance >= total) player.balance -= total
        else this.liquidatePlayer(player, null)
        break
      }
    }
    this.state.hasPendingCard = false
    this.state.pendingCard.id = ''
    this.state.pending = 'end'
  }

  private payJailFine() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || player.balance < JAIL_FINE) return
    player.balance -= JAIL_FINE
    player.jailed = false
    player.jailTurns = 0
    this.state.pending = 'roll'
  }

  private useJailFreeCard() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || !player.jailed || player.jailFreeCards <= 0) return
    player.jailFreeCards--
    player.jailed = false
    player.jailTurns = 0
    this.state.pending = 'roll'
  }

  private rollForJail() {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player) return
    const d1 = rollD6(), d2 = rollD6()
    this.state.lastDice.d1 = d1
    this.state.lastDice.d2 = d2
    this.state.lastDice.doubles = d1 === d2
    if (d1 === d2) {
      player.jailed = false
      player.jailTurns = 0
      player.position = (JAIL_POSITION + d1 + d2) % 40
      this.state.pending = 'end'
    } else {
      player.jailTurns++
      if (player.jailTurns >= MAX_JAIL_TURNS) {
        player.balance -= JAIL_FINE
        if (player.balance < 0) { player.bankrupt = true; player.balance = 0 }
        player.jailed = false
        player.jailTurns = 0
      }
      this.state.pending = 'end'
    }
  }

  private build(spaceId: number) {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || player.bankrupt) return
    const board = this.toEngineBoard()
    const players = this.toEnginePlayers()
    const r = canBuild(spaceId, player.id, board, players)
    if (!r.canBuild) return
    const space = this.state.board[spaceId]
    if (!space) return
    player.balance -= space.hcost
    space.buildings++
  }

  private sellBuilding(spaceId: number) {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || player.bankrupt) return
    const board = this.toEngineBoard()
    const r = canSellBuilding(spaceId, player.id, board)
    if (!r.canDo) return
    const space = this.state.board[spaceId]
    if (!space) return
    space.buildings--
    player.balance += sellBuildingValue(board[spaceId])
  }

  private mortgage(spaceId: number) {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || player.bankrupt) return
    const board = this.toEngineBoard()
    const r = canMortgage(spaceId, player.id, board)
    if (!r.canDo) return
    const space = this.state.board[spaceId]
    if (!space) return
    space.mortgaged = true
    player.balance += mortgageValue(board[spaceId])
  }

  private proposeTrade(fromId: string, msg: {
    to: string; giveMoney: number; giveProp: number;
    wantMoney: number; wantProp: number;
  }) {
    if (!msg || typeof msg.to !== 'string') return
    if (msg.to === fromId) return
    const giver = this.state.players.find((p: PlayerState) => p.id === fromId)
    const taker = this.state.players.find((p: PlayerState) => p.id === msg.to)
    if (!giver || !taker || giver.bankrupt || taker.bankrupt) return
    const giveMoney = Math.max(0, Math.floor(msg.giveMoney || 0))
    const wantMoney = Math.max(0, Math.floor(msg.wantMoney || 0))
    if (giveMoney > giver.balance) return
    // Validate offered property
    if (msg.giveProp >= 0) {
      const sp = this.state.board[msg.giveProp]
      if (!sp || sp.ownerId !== fromId || (sp.buildings ?? 0) > 0) return
    }
    if (msg.wantProp >= 0) {
      const sp = this.state.board[msg.wantProp]
      if (!sp || sp.ownerId !== msg.to || (sp.buildings ?? 0) > 0) return
    }
    if (giveMoney === 0 && msg.giveProp < 0 && wantMoney === 0 && msg.wantProp < 0) return
    this.state.tradeOffer.fromId         = fromId
    this.state.tradeOffer.toId           = msg.to
    this.state.tradeOffer.giveMoney      = giveMoney
    this.state.tradeOffer.givePropertyId = msg.giveProp >= 0 ? msg.giveProp : -1
    this.state.tradeOffer.wantMoney      = wantMoney
    this.state.tradeOffer.wantPropertyId = msg.wantProp >= 0 ? msg.wantProp : -1
    this.state.hasTradeOffer = true
  }

  private acceptTrade() {
    if (!this.state.hasTradeOffer) return
    const o = this.state.tradeOffer
    const giver = this.state.players.find((p: PlayerState) => p.id === o.fromId)
    const taker = this.state.players.find((p: PlayerState) => p.id === o.toId)
    if (!giver || !taker) { this.clearTradeOffer(); return }
    // Re-validate (state may have changed since proposal)
    if (giver.balance < o.giveMoney || taker.balance < o.wantMoney) { this.clearTradeOffer(); return }
    if (o.givePropertyId >= 0) {
      const sp = this.state.board[o.givePropertyId]
      if (!sp || sp.ownerId !== giver.id || (sp.buildings ?? 0) > 0) { this.clearTradeOffer(); return }
    }
    if (o.wantPropertyId >= 0) {
      const sp = this.state.board[o.wantPropertyId]
      if (!sp || sp.ownerId !== taker.id || (sp.buildings ?? 0) > 0) { this.clearTradeOffer(); return }
    }
    // Execute: money transfers
    giver.balance -= o.giveMoney
    taker.balance += o.giveMoney
    taker.balance -= o.wantMoney
    giver.balance += o.wantMoney
    // Property transfers
    if (o.givePropertyId >= 0) {
      const sp = this.state.board[o.givePropertyId]
      if (sp) {
        sp.ownerId = taker.id
        const gIdx = giver.properties.indexOf(o.givePropertyId)
        if (gIdx >= 0) giver.properties.splice(gIdx, 1)
        taker.properties.push(o.givePropertyId)
      }
    }
    if (o.wantPropertyId >= 0) {
      const sp = this.state.board[o.wantPropertyId]
      if (sp) {
        sp.ownerId = giver.id
        const tIdx = taker.properties.indexOf(o.wantPropertyId)
        if (tIdx >= 0) taker.properties.splice(tIdx, 1)
        giver.properties.push(o.wantPropertyId)
      }
    }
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

  private unmortgage(spaceId: number) {
    const player = this.state.players[this.state.currentPlayerIndex]
    if (!player || player.bankrupt) return
    const board = this.toEngineBoard()
    const players = this.toEnginePlayers()
    const r = canUnmortgage(spaceId, player.id, board, players)
    if (!r.canDo) return
    const space = this.state.board[spaceId]
    if (!space) return
    player.balance -= unmortgageCost(board[spaceId])
    space.mortgaged = false
  }

  private endTurn() {
    const alive = this.state.players.filter((p: PlayerState) => !p.bankrupt)
    if (alive.length <= 1) {
      this.state.winnerId = alive[0]?.id ?? ''
      this.state.phase = 'game_over'
      this.state.pending = 'game_over'
      this.persistFinalSession()
      return
    }
    // Wealth victory: any player with net worth ≥ WEALTH_VICTORY wins
    const board = this.toEngineBoard()
    const enginePlayers = this.toEnginePlayers()
    const wealthWinner = enginePlayers.find(p => !p.bankrupt && getNetWorth(p, board) >= WEALTH_VICTORY)
    if (wealthWinner) {
      this.state.winnerId = wealthWinner.id
      this.state.phase = 'game_over'
      this.state.pending = 'game_over'
      this.persistFinalSession()
      return
    }
    const doubles = this.state.lastDice.doubles
    const currentBankrupt = !!this.state.players[this.state.currentPlayerIndex]?.bankrupt
    if (doubles && !currentBankrupt) {
      this.state.pending = 'roll'
    } else {
      this.state.currentPlayerIndex = this.nextPlayerIndex()
      this.state.turnCount++
      this.state.pending = 'roll'
    }
    this.state.lastDice.d1 = 0
    this.state.lastDice.d2 = 0
    this.state.lastDice.doubles = false
  }

  private nextPlayerIndex(): number {
    const total = this.state.players.length
    let idx = (this.state.currentPlayerIndex + 1) % total
    let safety = total
    while (this.state.players[idx]?.bankrupt && safety-- > 0) {
      idx = (idx + 1) % total
    }
    return idx
  }

  private checkGameOver() {
    const alive = this.state.players.filter((p: PlayerState) => !p.bankrupt)
    if (alive.length <= 1) {
      this.state.winnerId = alive[0]?.id ?? ''
      this.state.phase = 'game_over'
      this.state.pending = 'game_over'
      this.persistFinalSession()
    }
  }

  private persistFinalSession() {
    if (this.persisted) return
    this.persisted = true
    try {
      const board = this.toEngineBoard()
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
        const enginePlayer = {
          ...p, properties: Array.from(p.properties).filter((n): n is number => typeof n === 'number'),
          tokenId: p.tokenId as never, difficulty: p.difficulty as never,
        }
        return {
          player: p,
          netWorth: getNetWorth(enginePlayer, board),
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
      console.log(`[GameRoom] Session ${this.roomId} persisted (winner: ${winner?.name ?? '—'})`)
    } catch (e) {
      console.error('[GameRoom] Failed to persist session:', e)
    }
  }

  // ── Adapters: convert Colyseus schema → plain shapes for game-engine ───────

  private toEngineBoard() {
    return this.state.board.map((s: BoardSpaceState) => {
      const orig = BOARD_DATA[s.id]
      return {
        id: s.id,
        type: s.type as never,
        group: s.group,
        name: s.name,
        price: s.price,
        hcost: s.hcost,
        rents: orig.rents,
        ownerId: s.ownerId || null,
        buildings: s.buildings,
        mortgaged: s.mortgaged,
      }
    })
  }

  private toEnginePlayers() {
    return this.state.players.map((p: PlayerState) => ({
      id: p.id,
      name: p.name,
      tokenId: p.tokenId as never,
      balance: p.balance,
      position: p.position,
      jailed: p.jailed,
      jailTurns: p.jailTurns,
      jailFreeCards: p.jailFreeCards,
      bankrupt: p.bankrupt,
      isAI: p.isAI,
      difficulty: p.difficulty as never,
      properties: Array.from(p.properties).filter((n): n is number => typeof n === 'number'),
    }))
  }
}
