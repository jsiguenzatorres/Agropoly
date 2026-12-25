import { create } from 'zustand'
import type { Room } from 'colyseus.js'
import { BOARD_DATA } from '@agropoly/game-engine'
import type { GameState, Player, BoardSpace, Card } from '@agropoly/game-engine'
import type { PendingAction, AuctionState } from './gameStore'
import type { TradeOffer } from '@agropoly/game-engine'
import { useChatStore } from './chatStore'
import {
  reconnectRoom, readReconnectToken, saveReconnectToken, clearReconnectToken,
} from '../lib/colyseus'
import {
  shouldReconnect, RECONNECT_INTERVAL_MS, RECONNECT_MAX_ATTEMPTS, type ChatMode,
} from '../lib/mp-logic'

export type { TradeOffer }

export interface TradeProposal {
  to: string
  giveMoney: number
  giveProp: number   // -1 = no property
  wantMoney: number
  wantProp: number
}

interface MultiplayerStore {
  room: Room | null
  mySessionId: string
  connected: boolean
  isSpectator: boolean

  // Mirror of GameStateSchema, projected into the same shapes gameStore uses
  game: GameState | null
  pending: PendingAction
  lastDice: { d1: number; d2: number; doubles: boolean } | null
  pendingCard: Card | null
  pendingAmount: number
  phase: 'waiting' | 'playing' | 'game_over'
  hostId: string
  isHost: boolean
  auction: AuctionState | null
  tradeOffer: TradeOffer | null

  // Bloque 6
  roomCode: string
  turnSeconds: number
  turnLimit: number             // turnos por jugador; 0 = sin límite
  turnDeadline: number          // ms epoch del servidor; 0 = sin límite
  serverOffset: number          // servidor − cliente (ms), para la cuenta regresiva
  chatMode: ChatMode
  absentIds: string[]           // jugadores sin conexión (el piloto juega por ellos)
  rematchVotes: string[]
  gameNumber: number
  reconnecting: boolean
  autopilot: { playerId: string; playerName: string; reason: string; ts: number } | null

  setRoom: (room: Room | null, opts?: { spectator?: boolean }) => void
  disconnect: () => void

  // Actions = send messages to the room
  startGame:    () => void
  rollDice:     () => void
  confirmBuy:   () => void
  skipBuy:      () => void
  confirmRent:  () => void
  confirmTax:   () => void
  confirmDebt:  () => void
  drawCard:     () => void
  applyCard:    () => void
  payJailFine:  () => void
  rollForJail:  () => void
  endTurn:      () => void
  build:        (spaceId: number) => void
  sellBuilding: (spaceId: number) => void
  mortgage:     (spaceId: number) => void
  unmortgage:   (spaceId: number) => void
  placeBid:        (amount: number) => void
  passAuction:     () => void
  proposeTrade:    (p: TradeProposal) => void
  acceptTrade:     () => void
  rejectTrade:     () => void
  useJailFreeCard: () => void
  sendChat:    (text: string) => void
  sendReact:   (emoji: string) => void
  rematch:     () => void
  /** Intenta volver a la partida guardada en esta pestaña (recarga o corte). */
  resume:      () => Promise<boolean>
}

const EMPTY_BLOCK6 = {
  roomCode: '', turnSeconds: 0, turnLimit: 0, turnDeadline: 0, chatMode: 'free' as ChatMode,
  absentIds: [] as string[], rematchVotes: [] as string[], gameNumber: 1,
  reconnecting: false, autopilot: null,
}

let intentionalLeave = false
let reconnectRun = 0   // invalida reintentos viejos

// ── Schema projection: turn an ArraySchema/MapSchema state into plain GameState shape

function projectGame(roomState: any): GameState {
  const players: Player[] = roomState.players.map((p: any) => ({
    id: p.id,
    name: p.name,
    tokenId: p.tokenId,
    balance: p.balance,
    position: p.position,
    jailed: p.jailed,
    jailTurns: p.jailTurns,
    jailFreeCards: p.jailFreeCards,
    bankrupt: p.bankrupt,
    isAI: p.isAI,
    difficulty: p.difficulty,
    properties: Array.from(p.properties as Iterable<number>),
  }))
  const board: BoardSpace[] = roomState.board.map((b: any) => {
    const orig = BOARD_DATA[b.id]
    return {
      id: b.id,
      type: b.type,
      group: b.group,
      name: b.name,
      price: b.price,
      hcost: b.hcost,
      rents: orig.rents,
      ownerId: b.ownerId || null,
      buildings: b.buildings,
      mortgaged: b.mortgaged,
    }
  })
  return {
    players,
    board,
    phase: roomState.phase === 'waiting' ? 'setup' : 'roll',
    currentPlayerIndex: roomState.currentPlayerIndex,
    turnCount: roomState.turnCount,
    turnLimit: roomState.turnLimit ?? 0,
    round: roomState.round ?? 1,
    doublesCount: roomState.doublesCount,
    cosechaDeck: [],
    riesgoDeck: [],
    logEntries: [],
    educationalMode: roomState.educationalMode,
    winner: roomState.winnerId || null,
    climate: roomState.climate as GameState['climate'],
    climateAge: roomState.climateAge ?? 0,
  }
}

function projectCard(pendingCard: any, hasPendingCard: boolean): Card | null {
  if (!hasPendingCard || !pendingCard.id) return null
  try {
    return {
      id: pendingCard.id,
      type: pendingCard.type,
      icon: pendingCard.icon,
      title: pendingCard.title,
      text: pendingCard.text,
      effect: JSON.parse(pendingCard.effectJson),
    }
  } catch {
    return null
  }
}

export const useMultiplayerStore = create<MultiplayerStore>((set, get) => ({
  room: null,
  mySessionId: '',
  connected: false,
  isSpectator: false,
  game: null,
  pending: 'roll',
  lastDice: null,
  pendingCard: null,
  pendingAmount: 0,
  phase: 'waiting',
  hostId: '',
  isHost: false,
  auction: null,
  tradeOffer: null,
  ...EMPTY_BLOCK6,
  serverOffset: 0,

  setRoom(room, opts) {
    if (!room) {
      reconnectRun++
      set({ room: null, mySessionId: '', connected: false, isSpectator: false, game: null,
            pending: 'roll', lastDice: null, pendingCard: null, pendingAmount: 0,
            phase: 'waiting', hostId: '', isHost: false, auction: null, tradeOffer: null,
            ...EMPTY_BLOCK6 })
      return
    }
    intentionalLeave = false
    const spectator = !!opts?.spectator
    set({ room, mySessionId: room.sessionId, connected: true, isSpectator: spectator, reconnecting: false })
    if (!spectator) saveReconnectToken(room)

    const apply = () => {
      const s: any = room.state
      const lastDice = (s.lastDice && (s.lastDice.d1 || s.lastDice.d2))
        ? { d1: s.lastDice.d1, d2: s.lastDice.d2, doubles: s.lastDice.doubles }
        : null
      const auction: AuctionState | null = s.hasAuction && s.auction
        ? {
            spaceId:         s.auction.spaceId,
            currentBid:      s.auction.currentBid,
            highBidderId:    s.auction.highBidderId || null,
            currentBidderId: s.auction.currentBidderId,
            participants:    Array.from(s.auction.participants as Iterable<string>),
          }
        : null
      const tradeOffer: TradeOffer | null = s.hasTradeOffer && s.tradeOffer
        ? {
            fromId:         s.tradeOffer.fromId,
            toId:           s.tradeOffer.toId,
            giveMoney:      s.tradeOffer.giveMoney,
            givePropertyId: s.tradeOffer.givePropertyId,
            wantMoney:      s.tradeOffer.wantMoney,
            wantPropertyId: s.tradeOffer.wantPropertyId,
          }
        : null
      set({
        game: projectGame(s),
        pending: s.pending,
        lastDice,
        pendingCard: projectCard(s.pendingCard, s.hasPendingCard),
        pendingAmount: s.pendingAmount,
        phase: s.phase,
        hostId: s.hostId,
        isHost: s.hostId === room.sessionId,
        auction,
        tradeOffer,
        roomCode: s.roomCode ?? '',
        turnSeconds: s.turnSeconds ?? 0,
        turnLimit: s.turnLimit ?? 0,
        turnDeadline: s.turnDeadline ?? 0,
        chatMode: s.chatMode === 'reactions' ? 'reactions' : 'free',
        absentIds: (s.players as any[]).filter(p => p.connected === false).map(p => p.id as string),
        rematchVotes: Array.from((s.rematchVotes ?? []) as Iterable<string>),
        gameNumber: s.gameNumber ?? 1,
      })
    }

    room.onStateChange(apply)
    apply()

    // Ephemeral chat + reactions
    room.onMessage('chat_msg', (m: { fromId: string; fromName: string; text: string; ts: number }) => {
      useChatStore.getState().appendMessage(m)
    })
    room.onMessage('react', (r: { fromId: string; fromName: string; emoji: string; ts: number }) => {
      useChatStore.getState().appendReaction({ fromName: r.fromName, emoji: r.emoji })
    })

    room.onMessage('server_time', (serverNow: number) => {
      set({ serverOffset: serverNow - Date.now() })
    })
    room.onMessage('autopilot', (a: { playerId: string; playerName: string; reason: string }) => {
      set({ autopilot: { ...a, ts: Date.now() } })
    })

    room.onLeave((code: number) => {
      const token = readReconnectToken()
      if (!spectator && shouldReconnect(code, intentionalLeave, !!token)) {
        // Corte (señal, pantalla apagada): se conserva la partida en pantalla y se reintenta.
        set({ reconnecting: true })
        void retryReconnect(++reconnectRun)
        return
      }
      useChatStore.getState().reset()
      clearReconnectToken()
      get().setRoom(null)
    })
  },

  disconnect() {
    intentionalLeave = true
    reconnectRun++
    const { room } = get()
    clearReconnectToken()
    if (room) room.leave().catch(() => {})
    useChatStore.getState().reset()
    set({ room: null, mySessionId: '', connected: false, game: null, ...EMPTY_BLOCK6 })
  },

  async resume() {
    const token = readReconnectToken()
    if (!token) return false
    try {
      const room = await reconnectRoom(token)
      get().setRoom(room)
      return true
    } catch {
      clearReconnectToken()
      return false
    }
  },

  startGame()    { get().room?.send('start_game') },
  rollDice()     { get().room?.send('roll_dice') },
  confirmBuy()   { get().room?.send('confirm_buy') },
  skipBuy()      { get().room?.send('skip_buy') },
  confirmRent()  { get().room?.send('confirm_rent') },
  confirmTax()   { get().room?.send('confirm_tax') },
  confirmDebt()  { get().room?.send('confirm_debt') },
  drawCard()     { get().room?.send('draw_card') },
  applyCard()    { get().room?.send('apply_card') },
  payJailFine()  { get().room?.send('pay_jail_fine') },
  rollForJail()  { get().room?.send('roll_for_jail') },
  endTurn()           { get().room?.send('end_turn') },
  build(spaceId)      { get().room?.send('build', { spaceId }) },
  sellBuilding(spaceId) { get().room?.send('sell_building', { spaceId }) },
  mortgage(spaceId)   { get().room?.send('mortgage', { spaceId }) },
  unmortgage(spaceId) { get().room?.send('unmortgage', { spaceId }) },
  placeBid(amount)    { get().room?.send('place_bid', { amount }) },
  passAuction()       { get().room?.send('pass_auction') },
  proposeTrade(p)     { get().room?.send('propose_trade', p) },
  acceptTrade()       { get().room?.send('accept_trade') },
  rejectTrade()       { get().room?.send('reject_trade') },
  useJailFreeCard()   { get().room?.send('use_jail_card') },
  sendChat(text)      { get().room?.send('chat_msg', { text }) },
  sendReact(emoji)    { get().room?.send('react', { emoji }) },
  rematch()           { get().room?.send('rematch') },
}))

async function retryReconnect(run: number) {
  for (let i = 0; i < RECONNECT_MAX_ATTEMPTS; i++) {
    await new Promise(r => setTimeout(r, RECONNECT_INTERVAL_MS))
    if (run !== reconnectRun) return            // salió a propósito o hay otro intento en marcha
    const token = readReconnectToken()
    if (!token) break
    try {
      const room = await reconnectRoom(token)
      if (run !== reconnectRun) { room.leave().catch(() => {}); return }
      useMultiplayerStore.getState().setRoom(room)
      return
    } catch { /* sigue intentando mientras el servidor espera */ }
  }
  if (run !== reconnectRun) return
  useChatStore.getState().reset()
  clearReconnectToken()
  useMultiplayerStore.getState().setRoom(null)
}

if (import.meta.env.DEV) {
  ;(window as unknown as { __mpStore: typeof useMultiplayerStore }).__mpStore = useMultiplayerStore
}
