// Puente entre el estado de la sala (schema de Colyseus) y el objeto plano sobre el que trabajan las
// reglas de game-engine. Se lee antes de cada jugada y se escribe después; las instancias del schema
// se conservan (solo se asignan sus campos) para que la red mande únicamente lo que cambió.

import { BOARD_DATA, COSECHA_DECK, RIESGO_DECK } from '@agropoly/game-engine'
import type {
  Card, ClimateFace, Difficulty, Match, PendingAction, SpaceType, TokenId,
} from '@agropoly/game-engine'
import type { ArraySchema } from '@colyseus/schema'
import type { GameStateSchema, PlayerState, BoardSpaceState } from '../schema/GameState'

const CARDS = new Map<string, Card>([...COSECHA_DECK, ...RIESGO_DECK].map(c => [c.id, c]))

const numbers = (list: ArraySchema<number>) =>
  Array.from(list).filter((n): n is number => typeof n === 'number')
const strings = (list: ArraySchema<string>) => Array.from(list) as string[]
const cards = (ids: ArraySchema<string>) =>
  strings(ids).map(id => CARDS.get(id)).filter((c): c is Card => !!c)

export function readMatch(s: GameStateSchema): Match {
  const dice = s.lastDice, auction = s.auction, card = s.pendingCard
  return {
    game: {
      players: s.players.map((p: PlayerState) => ({
        id: p.id, name: p.name, tokenId: p.tokenId as TokenId, balance: p.balance, position: p.position,
        jailed: p.jailed, jailTurns: p.jailTurns, jailFreeCards: p.jailFreeCards, bankrupt: p.bankrupt,
        isAI: p.isAI, difficulty: p.difficulty as Difficulty, properties: numbers(p.properties),
      })),
      board: s.board.map((b: BoardSpaceState) => ({
        id: b.id, type: b.type as SpaceType, group: b.group, name: b.name, price: b.price, hcost: b.hcost,
        rents: BOARD_DATA[b.id]!.rents,   // las rentas no viajan por la red
        ownerId: b.ownerId || null, buildings: b.buildings, mortgaged: b.mortgaged,
      })),
      phase: 'roll',
      currentPlayerIndex: s.currentPlayerIndex,
      turnCount: s.turnCount,
      turnLimit: s.turnLimit,
      round: s.round,
      firstPlayerIndex: (s.gameNumber - 1) % (s.players.length || 1),   // la revancha rota quién abre
      doublesCount: s.doublesCount,
      cosechaDeck: cards(s.cosechaDeckIds),
      riesgoDeck: cards(s.riesgoDeckIds),
      logEntries: [],
      educationalMode: s.educationalMode,
      winner: s.winnerId || null,
      climate: s.climate as ClimateFace,
      climateAge: s.climateAge,
    },
    pending: s.pending as PendingAction,
    pendingAmount: s.pendingAmount,
    lastDice: dice.d1 || dice.d2 ? { d1: dice.d1, d2: dice.d2, doubles: dice.doubles } : null,
    pendingCard: s.hasPendingCard
      ? {
          id: card.id, type: card.type as Card['type'], icon: card.icon, title: card.title, text: card.text,
          effect: JSON.parse(card.effectJson) as Card['effect'],
        }
      : null,
    auction: s.hasAuction
      ? {
          spaceId: auction.spaceId, currentBid: auction.currentBid,
          highBidderId: auction.highBidderId || null, currentBidderId: auction.currentBidderId,
          participants: strings(auction.participants),
        }
      : null,
  }
}

/** Reescribe una lista del schema solo si cambió. */
function sync<T>(target: ArraySchema<T>, values: T[]): void {
  if (target.length === values.length && values.every((v, i) => target[i] === v)) return
  target.clear()
  values.forEach(v => target.push(v))
}

export function writeMatch(s: GameStateSchema, { game, ...m }: Match): void {
  game.players.forEach((p, i) => {
    const t = s.players[i]!
    t.balance = p.balance
    t.position = p.position
    t.jailed = p.jailed
    t.jailTurns = p.jailTurns
    t.jailFreeCards = p.jailFreeCards
    t.bankrupt = p.bankrupt
    sync(t.properties, p.properties)
  })
  game.board.forEach((space, i) => {
    const t = s.board[i]!
    t.ownerId = space.ownerId ?? ''
    t.buildings = space.buildings ?? 0
    t.mortgaged = space.mortgaged ?? false
  })
  sync(s.cosechaDeckIds, game.cosechaDeck.map(c => c.id))
  sync(s.riesgoDeckIds, game.riesgoDeck.map(c => c.id))
  s.currentPlayerIndex = game.currentPlayerIndex
  s.turnCount = game.turnCount
  s.round = game.round ?? s.round
  s.doublesCount = game.doublesCount
  s.winnerId = game.winner ?? ''
  s.climate = game.climate ?? s.climate
  s.climateAge = game.climateAge ?? s.climateAge

  s.pending = m.pending
  s.pendingAmount = m.pendingAmount
  s.lastDice.d1 = m.lastDice?.d1 ?? 0
  s.lastDice.d2 = m.lastDice?.d2 ?? 0
  s.lastDice.doubles = m.lastDice?.doubles ?? false

  const card = m.pendingCard
  if (card) {
    s.pendingCard.id = card.id
    s.pendingCard.type = card.type
    s.pendingCard.icon = card.icon
    s.pendingCard.title = card.title
    s.pendingCard.text = card.text
    s.pendingCard.effectJson = JSON.stringify(card.effect)
    s.hasPendingCard = true
  } else if (s.hasPendingCard) {
    s.pendingCard.id = ''
    s.hasPendingCard = false
  }

  const auction = m.auction
  if (auction) {
    s.auction.spaceId = auction.spaceId
    s.auction.currentBid = auction.currentBid
    s.auction.highBidderId = auction.highBidderId ?? ''
    s.auction.currentBidderId = auction.currentBidderId
    sync(s.auction.participants, auction.participants)
    s.hasAuction = true
  } else if (s.hasAuction) {
    s.hasAuction = false
    s.auction.spaceId = -1
    s.auction.currentBid = 0
    s.auction.highBidderId = ''
    s.auction.currentBidderId = ''
    s.auction.participants.clear()
  }
}
