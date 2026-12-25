// Las reglas de cada jugada, en una sola copia para el modo solo y el servidor.
//
// Trabajan sobre un `Match` (objeto plano) y lo modifican: el modo solo pasa el borrador de immer y
// el servidor convierte su estado antes y después (apps/server/src/rooms/match-adapter.ts). Quién
// puede actuar y en qué etapa lo revisa quien llama (canActNow). Cada jugada devuelve true si ocurrió.

import type { BoardSpace, GameState, Match, Player, TradeOffer } from './types'
import {
  GO_AMOUNT, JAIL_POSITION, JAIL_FINE, MAX_JAIL_TURNS, HOTEL_LEVEL, WEALTH_VICTORY, AUCTION_MIN_BID, CLIMATE_INFO,
} from './board'
import {
  canBuild, canMortgage, canUnmortgage, canSellBuilding, getNetWorth,
  mortgageValue, unmortgageCost, sellBuildingValue,
} from './rules'
import { COSECHA_DECK, RIESGO_DECK, shuffle } from './cards'
import { INITIAL_WEATHER, nextWeather } from './climate'
import { resolveLanding, cardDestination, wrapsPastGo } from './turn'
import { mustRaiseFunds, fundingPlan, applyFunding } from './funds'

export function inMatch<S extends Omit<Match, 'game'> & { game: GameState | null }>(s: S): s is S & Match {
  return s.game !== null
}

export function currentPlayer(m: Match): Player | undefined {
  return m.game.players[m.game.currentPlayerIndex]
}

const rollD6 = (rng: () => number) => Math.floor(rng() * 6) + 1
const findPlayer = (m: Match, id: string | null | undefined) => m.game.players.find(p => p.id === id)

// ─── Piezas internas ──────────────────────────────────────────────────────────

function sendToJail(player: Player): void {
  player.position = JAIL_POSITION
  player.jailed = true
  player.jailTurns = 0
}

/** Aplica lo que pasa al caer en la casilla donde quedó la ficha de quien juega. */
function land(m: Match, diceTotal: number): void {
  const player = currentPlayer(m)!
  const { board, players } = m.game
  const result = resolveLanding(board[player.position], board, players, player.id, diceTotal)
  player.balance += result.salary
  if (result.toJail) {
    sendToJail(player)
    m.game.doublesCount = 0
  }
  m.pendingAmount = result.amount
  m.pending = result.pending
}

/**
 * Quiebra: con acreedor, las propiedades pasan a él junto con el reembolso de las mejoras; sin
 * acreedor (impuesto o tarjeta) vuelven al Banco.
 */
function liquidate(m: Match, debtor: Player, creditor: Player | null): void {
  for (const propId of debtor.properties) {
    const space = m.game.board[propId]
    if (!space) continue
    const level = space.buildings ?? 0
    if (level > 0 && creditor) creditor.balance += Math.min(level, HOTEL_LEVEL) * sellBuildingValue(space)
    space.buildings = 0
    space.mortgaged = false
    space.ownerId = creditor?.id ?? null
    creditor?.properties.push(propId)
  }
  debtor.properties = []
  debtor.balance = 0
  debtor.bankrupt = true
}

/** Paga la deuda. Quien llama ya comprobó que no toca juntar dinero: si no alcanza, quiebra. */
function settle(m: Match, player: Player, amount: number, creditor: Player | null): void {
  if (player.balance >= amount) {
    player.balance -= amount
    if (creditor) creditor.balance += amount
  } else {
    if (creditor) creditor.balance += player.balance
    liquidate(m, player, creditor)
  }
  m.pendingAmount = 0
  m.pending = 'end'
}

/** Deuda con el Banco: se paga ya, o queda pendiente para que junte el dinero. */
function oweBank(m: Match, player: Player, amount: number): void {
  if (mustRaiseFunds(player.id, player.balance, m.game.board, amount)) {
    m.pendingAmount = amount
    m.pending = 'pay_debt'
  } else settle(m, player, amount, null)
}

function finish(m: Match, winnerId: string | null): void {
  m.game.winner = winnerId
  m.pending = 'game_over'
}

function nextPlayerIndex(game: GameState): number {
  const total = game.players.length
  let idx = (game.currentPlayerIndex + 1) % total
  for (let i = 0; i < total && game.players[idx]!.bankrupt; i++) idx = (idx + 1) % total
  return idx
}

/** ¿Pasar de `from` a `to` cierra una ronda? Los lugares se cuentan desde quien abrió la partida. */
function closesRound(game: GameState, from: number, to: number): boolean {
  const total = game.players.length
  const seat = (i: number) => (i - (game.firstPlayerIndex ?? 0) + total) % total
  return seat(to) <= seat(from)
}

/** Mayor patrimonio entre quienes siguen; en empate, quien tenga más efectivo. */
function richest(m: Match): Player | undefined {
  const { players, board } = m.game
  return players
    .filter(p => !p.bankrupt)
    .sort((a, b) => getNetWorth(b, board) - getNetWorth(a, board) || b.balance - a.balance)[0]
}

/** El mejor postor paga y se queda con la propiedad (sin ofertas, queda libre). */
function closeAuction(m: Match): void {
  const a = m.auction
  if (a?.highBidderId && a.currentBid > 0) {
    const winner = findPlayer(m, a.highBidderId)
    const space = m.game.board[a.spaceId]
    if (winner && space) {
      winner.balance -= a.currentBid
      space.ownerId = winner.id
      winner.properties.push(space.id)
    }
  }
  m.auction = null
  m.pending = 'end'
  if (currentPlayer(m)?.bankrupt) endTurn(m)   // quien abrió la subasta pudo abandonar mientras se pujaba
}

function dropFromAuction(m: Match, id: string): void {
  const a = m.auction
  if (!a) return
  if (a.highBidderId === id) { a.highBidderId = null; a.currentBid = 0 }
  const idx = a.participants.indexOf(id)
  if (idx >= 0) a.participants.splice(idx, 1)
  if (a.participants.length === 0 || (a.participants.length === 1 && a.participants[0] === a.highBidderId)) {
    closeAuction(m)
    return
  }
  if (a.currentBidderId === id) {
    a.currentBidderId = a.participants[Math.max(0, idx) % a.participants.length]!
  }
}

// ─── Tirar, comprar y pagar ───────────────────────────────────────────────────

export function rollDice(m: Match, rng: () => number = Math.random): boolean {
  const player = currentPlayer(m)
  if (!player || player.bankrupt) return false
  if (player.jailed) { m.pending = 'jail_choice'; return true }

  const d1 = rollD6(rng), d2 = rollD6(rng)
  const doubles = d1 === d2
  const total = d1 + d2
  m.lastDice = { d1, d2, doubles }
  const weather = nextWeather(
    { face: m.game.climate ?? INITIAL_WEATHER.face, age: m.game.climateAge ?? INITIAL_WEATHER.age }, rng,
  )
  m.game.climate = weather.face
  m.game.climateAge = weather.age

  if (!doubles) m.game.doublesCount = 0
  else if (++m.game.doublesCount >= 3) {   // tres dobles seguidos: a Emergencia sin moverse
    sendToJail(player)
    m.game.doublesCount = 0
    m.pending = 'end'
    return true
  }

  const from = player.position
  player.position = (from + total) % m.game.board.length
  if (wrapsPastGo(from, player.position)) player.balance += GO_AMOUNT
  land(m, total)
  return true
}

export function confirmBuy(m: Match): boolean {
  const player = currentPlayer(m)
  if (!player) return false
  const space = m.game.board[player.position]
  if (!space || space.ownerId || player.balance < space.price) return false
  player.balance -= space.price
  space.ownerId = player.id
  player.properties.push(space.id)
  m.pending = 'end'
  return true
}

/** No comprar abre la subasta entre los demás jugadores. */
export function skipBuy(m: Match): boolean {
  const player = currentPlayer(m)
  const space = player && m.game.board[player.position]
  const eligible = player && space && !space.ownerId
    ? m.game.players.filter(p => p.id !== player.id && !p.bankrupt).map(p => p.id)
    : []
  if (!space || eligible.length === 0) { m.pending = 'end'; return true }
  m.auction = {
    spaceId: space.id, currentBid: 0, highBidderId: null, participants: eligible, currentBidderId: eligible[0]!,
  }
  m.pending = 'auction'
  return true
}

/** Renta, impuesto o deuda pendiente. No hace nada mientras toque juntar el dinero. */
export function payPending(m: Match): boolean {
  const player = currentPlayer(m)
  if (!player || mustRaiseFunds(player.id, player.balance, m.game.board, m.pendingAmount)) return false
  const creditor = m.pending === 'pay_rent'
    ? findPlayer(m, m.game.board[player.position]?.ownerId) ?? null
    : null
  settle(m, player, m.pendingAmount, creditor)
  return true
}

/** Junta automáticamente lo que falte (computadora, piloto, o quien paga sin ser su turno). */
export function raiseFunds(m: Match, player: Player, amount: number): void {
  const { board } = m.game
  if (!mustRaiseFunds(player.id, player.balance, board, amount)) return
  applyFunding(player, board, fundingPlan(player.id, player.balance, board, amount))
}

// ─── Tarjetas ─────────────────────────────────────────────────────────────────

export function drawCard(m: Match): boolean {
  const cosecha = m.pending === 'cosecha'
  let deck = cosecha ? m.game.cosechaDeck : m.game.riesgoDeck
  if (!deck.length) deck = shuffle([...(cosecha ? COSECHA_DECK : RIESGO_DECK)])   // mazo agotado
  const [card, ...rest] = deck
  if (cosecha) m.game.cosechaDeck = rest
  else m.game.riesgoDeck = rest
  m.pendingCard = card!
  m.pending = 'apply_card'
  return true
}

export function applyCard(m: Match): boolean {
  const player = currentPlayer(m)
  const card = m.pendingCard
  if (!player || !card) return false
  const effect = card.effect
  let moved = false   // si la tarjeta movió la ficha, hay que resolver la casilla de llegada
  let owed = 0        // lo que la tarjeta manda pagar al Banco

  switch (effect.action) {
    case 'collect': {
      // El clima multiplica solo lo que se cobra en tarjetas de Cosecha
      const multiplier = card.type === 'cosecha' && m.game.climate ? CLIMATE_INFO[m.game.climate].multiplier : 1
      player.balance += Math.round(effect.amount * multiplier)
      break
    }
    case 'pay':
      owed = effect.amount
      break
    case 'move':
    case 'move_relative':
    case 'move_nearest_unowned': {
      const dest = cardDestination(effect, player.position, m.game.board)
      if (!dest) break
      player.position = dest.position
      if (dest.passedGo) player.balance += GO_AMOUNT
      moved = true
      break
    }
    case 'go_to_jail':
      sendToJail(player)
      break
    case 'jail_free':
      player.jailFreeCards++
      break
    case 'collect_from_players':
      for (const other of m.game.players) {
        if (other.id === player.id || other.bankrupt) continue
        raiseFunds(m, other, effect.amount)   // no es su turno: junta solo lo que le falte
        if (other.balance >= effect.amount) {
          other.balance -= effect.amount
          player.balance += effect.amount
        } else {
          player.balance += other.balance
          liquidate(m, other, player)
        }
      }
      break
    case 'pay_per_building':
      for (const space of m.game.board) {
        const level = space.buildings ?? 0
        if (space.ownerId === player.id && level > 0) {
          owed += level < HOTEL_LEVEL ? level * effect.house : effect.hotel
        }
      }
      break
  }

  m.pendingCard = null
  if (owed > 0) oweBank(m, player, owed)
  else if (moved) land(m, m.lastDice ? m.lastDice.d1 + m.lastDice.d2 : 0)
  else m.pending = 'end'
  return true
}

// ─── Emergencia Climática ─────────────────────────────────────────────────────

export function payJailFine(m: Match): boolean {
  const player = currentPlayer(m)
  if (!player || !player.jailed || player.balance < JAIL_FINE) return false
  player.balance -= JAIL_FINE
  player.jailed = false
  player.jailTurns = 0
  m.pending = 'roll'
  return true
}

export function useJailFreeCard(m: Match): boolean {
  const player = currentPlayer(m)
  if (!player || !player.jailed || player.jailFreeCards <= 0) return false
  player.jailFreeCards--
  player.jailed = false
  player.jailTurns = 0
  m.pending = 'roll'
  return true
}

export function rollForJail(m: Match, rng: () => number = Math.random): boolean {
  const player = currentPlayer(m)
  if (!player || !player.jailed) return false
  const d1 = rollD6(rng), d2 = rollD6(rng)
  m.lastDice = { d1, d2, doubles: d1 === d2 }

  if (d1 === d2) {
    player.jailed = false
    player.jailTurns = 0
    player.position = (JAIL_POSITION + d1 + d2) % m.game.board.length
    land(m, d1 + d2)
    return true
  }

  player.jailTurns++
  m.pending = 'end'
  if (player.jailTurns >= MAX_JAIL_TURNS) {   // tercer intento fallido: sale pagando
    player.jailed = false
    player.jailTurns = 0
    oweBank(m, player, JAIL_FINE)
  }
  return true
}

// ─── Mejoras e hipotecas ──────────────────────────────────────────────────────

/** Quien juega y la casilla, si puede administrar sus propiedades. */
function managing(m: Match, spaceId: number): { player: Player; space: BoardSpace } | null {
  const player = currentPlayer(m)
  const space = m.game.board[spaceId]
  return player && !player.bankrupt && space ? { player, space } : null
}

export function build(m: Match, spaceId: number): boolean {
  const t = managing(m, spaceId)
  if (!t || !canBuild(spaceId, t.player.id, m.game.board, m.game.players).canBuild) return false
  t.player.balance -= t.space.hcost
  t.space.buildings = (t.space.buildings ?? 0) + 1
  return true
}

export function sellBuilding(m: Match, spaceId: number): boolean {
  const t = managing(m, spaceId)
  if (!t || !canSellBuilding(spaceId, t.player.id, m.game.board).canDo) return false
  t.space.buildings = (t.space.buildings ?? 0) - 1
  t.player.balance += sellBuildingValue(t.space)
  return true
}

export function mortgage(m: Match, spaceId: number): boolean {
  const t = managing(m, spaceId)
  if (!t || !canMortgage(spaceId, t.player.id, m.game.board).canDo) return false
  t.space.mortgaged = true
  t.player.balance += mortgageValue(t.space)
  return true
}

export function unmortgage(m: Match, spaceId: number): boolean {
  const t = managing(m, spaceId)
  if (!t || !canUnmortgage(spaceId, t.player.id, m.game.board, m.game.players).canDo) return false
  t.player.balance -= unmortgageCost(t.space)
  t.space.mortgaged = false
  return true
}

// ─── Subasta ──────────────────────────────────────────────────────────────────

export function placeBid(m: Match, amount: number): boolean {
  const a = m.auction
  if (!a || !Number.isFinite(amount)) return false
  const bidder = findPlayer(m, a.currentBidderId)
  if (!bidder || bidder.bankrupt) return false
  const minBid = Math.max(a.currentBid + AUCTION_MIN_BID, AUCTION_MIN_BID)
  if (amount < minBid || amount > bidder.balance) return false

  a.currentBid = amount
  a.highBidderId = bidder.id
  // Sin nadie más que puje, la oferta gana: no tiene sentido pujar contra uno mismo
  if (a.participants.length === 1) { closeAuction(m); return true }
  const idx = a.participants.indexOf(bidder.id)
  a.currentBidderId = a.participants[(idx + 1) % a.participants.length]!
  return true
}

export function passAuction(m: Match): boolean {
  const a = m.auction
  if (!a) return false
  const idx = a.participants.indexOf(a.currentBidderId)
  if (idx >= 0) a.participants.splice(idx, 1)
  if (a.participants.length === 0 || (a.participants.length === 1 && a.participants[0] === a.highBidderId)) {
    closeAuction(m)
    return true
  }
  // Sigue quien venía después de quien pasó (ahora ocupa su lugar en la lista)
  a.currentBidderId = a.participants[idx >= 0 && idx < a.participants.length ? idx : 0]!
  return true
}

// ─── Fin del turno y de la partida ────────────────────────────────────────────

export function endTurn(m: Match): void {
  const alive = m.game.players.filter(p => !p.bankrupt)
  if (alive.length <= 1) { finish(m, alive[0]?.id ?? null); return }
  // Victoria por patrimonio: se gana al llegar a la meta
  const wealthy = alive.find(p => getNetWorth(p, m.game.board) >= WEALTH_VICTORY)
  if (wealthy) { finish(m, wealthy.id); return }

  const current = currentPlayer(m)
  if (!(m.game.doublesCount > 0 && current && !current.bankrupt && !current.jailed)) {
    const next = nextPlayerIndex(m.game)
    if (closesRound(m.game, m.game.currentPlayerIndex, next)) {
      const round = m.game.round ?? 1
      // Se cumplió el límite: todos jugaron la misma cantidad de turnos
      if (m.game.turnLimit && round >= m.game.turnLimit) {
        m.game.turnCount++   // el turno que cierra la partida también se jugó
        finish(m, richest(m)?.id ?? null)
        return
      }
      m.game.round = round + 1
    }
    m.game.doublesCount = 0
    m.game.currentPlayerIndex = next
    m.game.turnCount++
  }
  m.pending = 'roll'
  m.lastDice = null
}

/** Abandono definitivo: sus bienes vuelven al Banco y la partida sigue sin esperarlo. */
export function forfeit(m: Match, playerId: string): boolean {
  const player = findPlayer(m, playerId)
  if (!player || player.bankrupt) return false
  const wasTurn = currentPlayer(m)?.id === playerId
  liquidate(m, player, null)
  if (wasTurn) {
    m.pendingCard = null
    m.pendingAmount = 0
  }
  if (m.auction) dropFromAuction(m, playerId)   // si era su turno, al cerrar pasa al siguiente
  else if (wasTurn) endTurn(m)

  const alive = m.game.players.filter(p => !p.bankrupt)
  if (alive.length <= 1) {
    finish(m, alive[0]?.id ?? null)
    m.auction = null
  }
  return true
}

// ─── Intercambios ─────────────────────────────────────────────────────────────

const canTradeSpace = (space: BoardSpace | undefined, ownerId: string) =>
  !!space && space.ownerId === ownerId && !space.mortgaged && (space.buildings ?? 0) === 0

/** ¿La oferta se puede cumplir con el estado actual? Se revisa al proponer y al aceptar. */
export function canProposeTrade(game: GameState, offer: TradeOffer): boolean {
  const { fromId, toId, giveMoney, givePropertyId, wantMoney, wantPropertyId } = offer
  if (fromId === toId) return false
  const giver = game.players.find(p => p.id === fromId)
  const taker = game.players.find(p => p.id === toId)
  if (!giver || !taker || giver.bankrupt || taker.bankrupt) return false
  if (!Number.isFinite(giveMoney) || !Number.isFinite(wantMoney) || giveMoney < 0 || wantMoney < 0) return false
  if (giveMoney > giver.balance) return false
  if (givePropertyId >= 0 && !canTradeSpace(game.board[givePropertyId], fromId)) return false
  if (wantPropertyId >= 0 && !canTradeSpace(game.board[wantPropertyId], toId)) return false
  return giveMoney > 0 || wantMoney > 0 || givePropertyId >= 0 || wantPropertyId >= 0
}

export function acceptTrade(game: GameState, offer: TradeOffer): boolean {
  if (!canProposeTrade(game, offer)) return false
  const giver = game.players.find(p => p.id === offer.fromId)!
  const taker = game.players.find(p => p.id === offer.toId)!
  if (taker.balance < offer.wantMoney) return false

  giver.balance += offer.wantMoney - offer.giveMoney
  taker.balance += offer.giveMoney - offer.wantMoney

  const move = (propId: number, from: Player, to: Player) => {
    if (propId < 0) return
    game.board[propId]!.ownerId = to.id
    const at = from.properties.indexOf(propId)
    if (at >= 0) from.properties.splice(at, 1)
    to.properties.push(propId)
  }
  move(offer.givePropertyId, giver, taker)
  move(offer.wantPropertyId, taker, giver)
  return true
}
