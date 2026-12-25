// Diario de decisiones: compara dos momentos seguidos de la partida y anota lo que le pasó a quien
// juega. Sirve igual en solitario y en línea, porque solo mira el estado. Lógica pura, sin pantalla.

import { mustRaiseFunds, sellBuildingValue, mortgageValue, unmortgageCost } from '@agropoly/game-engine'
import type { AuctionState, BoardSpace, Card, GameState, PendingAction, Player } from '@agropoly/game-engine'

export interface Moment {
  game: GameState
  pending: PendingAction
  pendingAmount: number
  pendingCard: Card | null
  auction: AuctionState | null
}

/** Una compra: en qué se gastó y con cuánto se quedó. */
export interface Spend {
  type: 'spend'
  how: 'buy' | 'auction' | 'build'
  round: number
  spaceId: number
  amount: number
  listPrice: number
  cashAfter: number
}

export type DiaryEvent =
  | Spend
  /** No alcanzó el efectivo para pagar. `cause`: la compra que, sin ese gasto, lo habría evitado. */
  | { type: 'short'; round: number; owed: number; cash: number; missing: number; cause: Spend | null }
  | { type: 'bill'; round: number; reason: 'rent' | 'tax' | 'card'; amount: number; cashAfter: number; forced: boolean }
  | { type: 'raise'; round: number; how: 'mortgage' | 'sell'; spaceId: number; received: number; forced: boolean }
  | { type: 'lift'; round: number; spaceId: number; paid: number; extra: number }
  | { type: 'rent_in'; round: number; spaceId: number; amount: number }
  | { type: 'income'; round: number; amount: number; cashAfter: number }
  | { type: 'bankrupt'; round: number; owed: number; had: number }

export type EventOf<T extends DiaryEvent['type']> = Extract<DiaryEvent, { type: T }>

/** Turnos hacia atrás en los que todavía tiene sentido decir "esto pasó por aquella compra". */
export const CAUSE_ROUNDS = 3
const BIG_INCOME = 150
const DEBTS: PendingAction[] = ['pay_rent', 'pay_tax', 'pay_debt']

export const isDebt = (p: PendingAction) => DEBTS.includes(p)
export const roundOf = (game: GameState) => game.round ?? 1
export const findMe = (game: GameState, meId: string): Player | undefined => game.players.find(p => p.id === meId)
export const isMyTurn = (game: GameState, meId: string) => game.players[game.currentPlayerIndex]?.id === meId

/**
 * La compra más reciente sin la cual habría alcanzado el dinero: costó al menos lo que falta y dejó
 * menos de lo que se debe. Si no hay ninguna, no se le echa la culpa a nada.
 */
export function findCause(diary: readonly DiaryEvent[], missing: number, owed: number, round: number): Spend | null {
  for (let i = diary.length - 1; i >= 0; i--) {
    const e = diary[i]!
    if (round - e.round > CAUSE_ROUNDS) break
    if (e.type === 'spend' && e.amount >= missing && e.cashAfter < owed) return e
  }
  return null
}

/** ¿Hubo que juntar dinero desde el último pago? */
function hadToRaise(diary: readonly DiaryEvent[]): boolean {
  for (let i = diary.length - 1; i >= 0; i--) {
    const type = diary[i]!.type
    if (type === 'short') return true
    if (type === 'bill') return false
  }
  return false
}

function propertyChanges(prev: Moment, next: Moment, meId: string, before: Player, after: Player): DiaryEvent[] {
  const round = roundOf(next.game)
  const out: DiaryEvent[] = []
  // Solo al final del propio turno se vende o se hipoteca por gusto; lo demás es para cubrir un pago
  const forced = !(prev.pending === 'end' && isMyTurn(prev.game, meId))

  next.game.board.forEach((space: BoardSpace, id) => {
    const old = prev.game.board[id]
    if (!old || space.ownerId !== meId) return
    if (old.ownerId !== meId) {
      const base = { type: 'spend' as const, round, spaceId: id, listPrice: space.price, cashAfter: after.balance }
      if (prev.auction?.spaceId === id) out.push({ ...base, how: 'auction', amount: before.balance - after.balance })
      else if (prev.pending === 'buy' && !old.ownerId) out.push({ ...base, how: 'buy', amount: space.price })
      return   // lo que llega por intercambio o por la quiebra de otro no es una compra
    }
    const levels = (space.buildings ?? 0) - (old.buildings ?? 0)
    if (levels > 0) {
      const amount = levels * space.hcost
      out.push({ type: 'spend', how: 'build', round, spaceId: id, amount, listPrice: amount, cashAfter: after.balance })
    } else if (levels < 0) {
      out.push({ type: 'raise', how: 'sell', round, spaceId: id, received: -levels * sellBuildingValue(space), forced })
    }
    if (!old.mortgaged && space.mortgaged) {
      out.push({ type: 'raise', how: 'mortgage', round, spaceId: id, received: mortgageValue(space), forced })
    } else if (old.mortgaged && !space.mortgaged) {
      const paid = unmortgageCost(space)
      out.push({ type: 'lift', round, spaceId: id, paid, extra: paid - mortgageValue(space) })
    }
  })
  return out
}

/** Lo que cambió para `meId` entre dos momentos seguidos. */
export function observe(prev: Moment, next: Moment, meId: string, diary: readonly DiaryEvent[]): DiaryEvent[] {
  const before = findMe(prev.game, meId)
  const after = findMe(next.game, meId)
  if (!before || !after || before.bankrupt) return []

  const round = roundOf(next.game)
  const mine = isMyTurn(prev.game, meId)
  if (after.bankrupt) {
    return [{ type: 'bankrupt', round, owed: mine ? prev.pendingAmount : 0, had: before.balance }]
  }

  const out = propertyChanges(prev, next, meId, before, after)
  const delta = after.balance - before.balance

  if (mine && isDebt(prev.pending) && !isDebt(next.pending)) {
    const reason = prev.pending === 'pay_rent' ? 'rent' : prev.pending === 'pay_tax' ? 'tax' : 'card'
    out.push({ type: 'bill', round, reason, amount: prev.pendingAmount, cashAfter: after.balance, forced: hadToRaise(diary) })
  } else if (prev.pending === 'apply_card' && prev.pendingCard) {
    const effect = prev.pendingCard.effect
    if (mine && delta < 0) {
      out.push({ type: 'bill', round, reason: 'card', amount: -delta, cashAfter: after.balance, forced: false })
    } else if (!mine && effect.action === 'collect_from_players') {
      // Fuera de turno el juego vende o hipoteca solo lo que falte
      const missing = effect.amount - before.balance
      if (missing > 0) {
        const cause = findCause(diary, missing, effect.amount, round)
        out.unshift({ type: 'short', round, owed: effect.amount, cash: before.balance, missing, cause })
      }
      out.push({ type: 'bill', round, reason: 'card', amount: effect.amount, cashAfter: after.balance, forced: missing > 0 })
    }
  }

  if (!mine && delta > 0 && prev.pending === 'pay_rent') {
    const payer = prev.game.players[prev.game.currentPlayerIndex]
    const space = payer && prev.game.board[payer.position]
    if (space?.ownerId === meId) {
      out.push({ type: 'rent_in', round, spaceId: space.id, amount: Math.min(delta, prev.pendingAmount) })
    }
  }

  if (mine && delta >= BIG_INCOME && (prev.pending === 'roll' || prev.pending === 'apply_card')) {
    out.push({ type: 'income', round, amount: delta, cashAfter: after.balance })
  }

  // Acaba de aparecer una deuda que el efectivo no cubre
  if (isMyTurn(next.game, meId) && isDebt(next.pending) && !isDebt(prev.pending)
    && mustRaiseFunds(meId, after.balance, next.game.board, next.pendingAmount)) {
    const missing = next.pendingAmount - after.balance
    out.push({
      type: 'short', round, owed: next.pendingAmount, cash: after.balance, missing,
      cause: findCause(diary, missing, next.pendingAmount, round),
    })
  }
  return out
}
