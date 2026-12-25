import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import {
  BOARD_DATA, STARTING_BALANCE, HOTEL_LEVEL, checkGroupOwnership,
  shuffle, COSECHA_DECK, RIESGO_DECK, INITIAL_WEATHER, canActNow, play,
} from '@agropoly/game-engine'
import type {
  GameState, Player, BoardSpace, Card, TokenId, Difficulty,
  Match, PendingAction, AuctionState, Dice, TurnAction,
} from '@agropoly/game-engine'
import type { MascotLine } from '../lib/mascot-dialogues'
import type { EduTip } from '../lib/edu-tips'
import { quizForCardType, type QuizQuestion } from '../lib/glosario'
import { unlockFirstProperty, unlockGroupComplete, bumpHotel } from '../lib/achievements'
import { dispatchUnlock } from './achievementToastStore'
import { track, setAnalyticsContext } from '../lib/analytics'

export type { PendingAction, AuctionState }

export interface PlayerSetup {
  name: string
  tokenId: TokenId
  isAI: boolean
  difficulty: Difficulty
}

interface GameStore {
  game: GameState | null
  gameId: number          // increments on initGame so tokens reset visual pos
  sessionId: string       // unique per partida — used as DB primary key
  startedAt: number       // ms epoch when initGame was called
  isMoving: boolean       // true while token animation plays
  pending: PendingAction
  lastDice: Dice | null
  pendingCard: Card | null
  pendingAmount: number

  auction: AuctionState | null

  mascot: MascotLine | null
  mascotSeq: number       // monotonically increasing; triggers MascotOverlay effect even for same text
  showMascot: (line: MascotLine) => void
  dismissMascot: () => void

  eduTip: EduTip | null
  eduTipSeq: number
  showEduTip: (tip: EduTip) => void
  dismissEduTip: () => void

  // Educational quizzes (only when game.educationalMode === true)
  pendingQuiz: QuizQuestion | null
  conceptosVistos: string[]   // unique concept IDs the player has been quizzed on
  showQuiz: (quiz: QuizQuestion) => void
  dismissQuiz: () => void

  setMoving: (v: boolean) => void
  initGame: (setups: PlayerSetup[], eduMode: boolean, turnLimit?: number) => void
  rollDice: () => void
  confirmBuy: () => void
  skipBuy: () => void
  confirmRent: () => void
  confirmTax: () => void
  confirmDebt: () => void
  drawCard: () => void
  applyCard: () => void
  payJailFine: () => void
  rollForJail: () => void
  endTurn: () => void
  build: (spaceId: number) => void
  sellBuilding: (spaceId: number) => void
  mortgage: (spaceId: number) => void
  unmortgage: (spaceId: number) => void
  placeBid: (amount: number) => void
  passAuction: () => void
  useJailFreeCard: () => void
  reset: () => void
}

function freshBoard(): BoardSpace[] {
  return BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0, mortgaged: false }))
}

function freshPlayer(setup: PlayerSetup, id: string): Player {
  return {
    id,
    name: setup.name,
    tokenId: setup.tokenId,
    balance: STARTING_BALANCE,
    position: 0,
    jailed: false,
    jailTurns: 0,
    jailFreeCards: 0,
    bankrupt: false,
    isAI: setup.isAI,
    difficulty: setup.difficulty,
    properties: [],
  }
}

let movingTimer: ReturnType<typeof setTimeout> | undefined
const MAX_MOVING_MS = 25_000   // seguro: si la animación no avisa, los botones no quedan trabados

export const useGameStore = create<GameStore>()(
  immer((set, get) => {
    // Las reglas viven en game-engine (play.ts); aquí solo se revisa la etapa y se agrega lo del
    // modo solo (quiz, logros, métricas).
    const act = (action: TurnAction, fn: (s: GameStore & Match) => void) =>
      set(s => { if (canActNow(action, s.pending) && play.inMatch(s)) fn(s) })

    return {
    game: null,
    gameId: 0,
    sessionId: '',
    startedAt: 0,
    isMoving: false,
    auction: null,
    mascot: null,
    mascotSeq: 0,
    eduTip: null,
    eduTipSeq: 0,
    pendingQuiz: null,
    conceptosVistos: [],
    pending: 'roll',
    lastDice: null,
    pendingCard: null,
    pendingAmount: 0,

    showMascot(line) { set(s => { s.mascot = line; s.mascotSeq++ }) },
    dismissMascot()  { set(s => { s.mascot = null }) },

    showEduTip(tip)  { set(s => { s.eduTip = tip; s.eduTipSeq++ }) },
    dismissEduTip()  { set(s => { s.eduTip = null }) },

    showQuiz(quiz)   { set(s => {
      s.pendingQuiz = quiz
      if (!s.conceptosVistos.includes(quiz.conceptoId)) s.conceptosVistos.push(quiz.conceptoId)
    }) },
    dismissQuiz()    { set(s => { s.pendingQuiz = null }) },

    setMoving(v) {
      clearTimeout(movingTimer)
      if (v) movingTimer = setTimeout(() => get().setMoving(false), MAX_MOVING_MS)
      set(s => { s.isMoving = v })
    },

    initGame(setups, eduMode, turnLimit = 0) {
      const players = setups.map((s, i) => freshPlayer(s, `p${i}`))
      const game: GameState = {
        players,
        board: freshBoard(),
        phase: 'roll',
        currentPlayerIndex: 0,
        turnCount: 0,
        turnLimit,
        round: 1,
        firstPlayerIndex: 0,
        doublesCount: 0,
        cosechaDeck: shuffle([...COSECHA_DECK]),
        riesgoDeck: shuffle([...RIESGO_DECK]),
        logEntries: [],
        educationalMode: eduMode,
        winner: null,
        climate: INITIAL_WEATHER.face,
        climateAge: INITIAL_WEATHER.age,
      }
      const sessionId = `solo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      set(s => {
        s.game = game
        s.gameId++
        s.sessionId = sessionId
        s.startedAt = Date.now()
        s.isMoving = false
        s.pending = 'roll'
        s.lastDice = null
        s.pendingCard = null
        s.pendingAmount = 0
        s.auction = null
        s.pendingQuiz = null
        s.conceptosVistos = []
      })
      const humanName = players.find(p => !p.isAI)?.name ?? 'Anónimo'
      setAnalyticsContext({ sessionId, userName: humanName })
      track('game_started', {
        mode:     'solo',
        eduMode,
        players:  players.length,
        ai:       players.filter(p => p.isAI).length,
        tokens:   players.map(p => p.tokenId),
        humanName,
      })
    },

    rollDice() {
      act('roll_dice', s => { play.rollDice(s) })
    },

    confirmBuy() {
      let unlockedFirst = false
      let completedGroup: number | null = null
      act('confirm_buy', s => {
        if (!play.confirmBuy(s)) return
        const player = play.currentPlayer(s)!
        if (player.isAI) return
        if (player.properties.length === 1) unlockedFirst = true
        const space = s.game.board[player.position]!
        if (space.type === 'prop' && checkGroupOwnership(player.id, space.group, s.game.board)) completedGroup = space.group
      })
      if (unlockedFirst) dispatchUnlock(unlockFirstProperty())
      if (completedGroup !== null) dispatchUnlock(unlockGroupComplete(completedGroup))
    },

    skipBuy() {
      act('skip_buy', s => { play.skipBuy(s) })
    },

    placeBid(amount) {
      set(s => { if (play.inMatch(s)) play.placeBid(s, amount) })
    },

    passAuction() {
      set(s => { if (play.inMatch(s)) play.passAuction(s) })
    },

    confirmRent() {
      act('confirm_rent', s => { play.payPending(s) })
    },

    confirmTax() {
      act('confirm_tax', s => { play.payPending(s) })
    },

    confirmDebt() {
      act('confirm_debt', s => { play.payPending(s) })
    },

    drawCard() {
      act('draw_card', s => {
        const type = s.pending === 'cosecha' ? 'cosecha' : 'riesgo'
        play.drawCard(s)
        // Quiz educativo: solo a jugadores humanos en modo educativo, la mitad de las veces
        const player = play.currentPlayer(s)
        if (s.game.educationalMode && player && !player.isAI && Math.random() < 0.5) {
          const quiz = quizForCardType(type)
          s.pendingQuiz = quiz
          if (!s.conceptosVistos.includes(quiz.conceptoId)) s.conceptosVistos.push(quiz.conceptoId)
        }
      })
    },

    applyCard() {
      // La métrica se toma antes de que la tarjeta se descarte
      const card = get().pendingCard
      if (card) {
        track('card_revealed', {
          type:   card.type,
          action: card.effect.action,
          title:  card.title,
          amount: 'amount' in card.effect ? card.effect.amount : undefined,
        })
      }
      act('apply_card', s => { play.applyCard(s) })
    },

    payJailFine() {
      act('pay_jail_fine', s => { play.payJailFine(s) })
    },

    useJailFreeCard() {
      act('use_jail_card', s => { play.useJailFreeCard(s) })
    },

    rollForJail() {
      act('roll_for_jail', s => { play.rollForJail(s) })
    },

    build(spaceId) {
      let hotelByHuman = false
      act('build', s => {
        if (!play.build(s, spaceId)) return
        hotelByHuman = s.game.board[spaceId]!.buildings === HOTEL_LEVEL && !play.currentPlayer(s)!.isAI
      })
      if (hotelByHuman) dispatchUnlock(bumpHotel())
    },

    sellBuilding(spaceId) {
      act('sell_building', s => { play.sellBuilding(s, spaceId) })
    },

    mortgage(spaceId) {
      act('mortgage', s => { play.mortgage(s, spaceId) })
    },

    unmortgage(spaceId) {
      act('unmortgage', s => { play.unmortgage(s, spaceId) })
    },

    endTurn() {
      act('end_turn', s => { play.endTurn(s) })
    },

    reset() {
      clearTimeout(movingTimer)
      set({
        game: null, pending: 'roll', lastDice: null, pendingCard: null, pendingAmount: 0,
        auction: null, isMoving: false, pendingQuiz: null,
      })
    },
    }
  })
)

if (import.meta.env.DEV) {
  ;(window as unknown as { __gameStore: typeof useGameStore }).__gameStore = useGameStore
}
