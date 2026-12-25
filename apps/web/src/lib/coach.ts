// Maicita pregunta en el momento justo: mira la jugada de quien juega y, si tiene algo que enseñar, lo
// dice con sus propios números. Nunca impide jugar ni usa Internet. Lógica pura, sin pantalla.

import {
  AUCTION_MIN_BID, COSECHA_DECK, RIESGO_DECK, calcRent, mustRaiseFunds, unmortgageCost,
} from '@agropoly/game-engine'
import type { BoardSpace, Player } from '@agropoly/game-engine'
import type { HabitId } from './habits'
import { findMe, isMyTurn, roundOf, type DiaryEvent, type EventOf, type Moment, type Spend } from './diary'

export type AdviceKind =
  | 'short_on_cash' | 'overbid' | 'buy_low_cash' | 'idle_mortgage'      // antes de decidir
  | 'resisted' | 'lifted' | 'mortgaged' | 'concentrated' | 'income'     // después

export interface Advice {
  kind: AdviceKind
  habit: HabitId
  tone: 'ask' | 'praise'
  /** 'before' espera a que la persona decida; 'after' se va solo. */
  when: 'before' | 'after'
  text: string
}

export interface CoachMemory {
  lastRound: number                               // turno del último aviso (0 = ninguno)
  shown: Partial<Record<AdviceKind, number>>
}

export const EMPTY_MEMORY: CoachMemory = { lastRound: 0, shown: {} }

/** Con menos que esto en la mano, casi cualquier golpe obliga a vender o hipotecar. */
export const CUSHION = 200
export const ROUNDS_BETWEEN = 3
/** Quedarse sin dinero para pagar es el momento más útil: puede repetirse una vez y no espera turno. */
const LIMIT: Partial<Record<AdviceKind, number>> = { short_on_cash: 2 }

/** Lo que cobra en promedio una tarjeta de gasto, redondeado a ƒ10. */
export const AVERAGE_BILL = (() => {
  const bills = [...COSECHA_DECK, ...RIESGO_DECK].flatMap(c => c.effect.action === 'pay' ? [c.effect.amount] : [])
  return Math.round(bills.reduce((a, b) => a + b, 0) / bills.length / 10) * 10
})()

const place = (board: BoardSpace[], id: number) => (board[id]?.name ?? '').replace(/^Agencia /, '')

/** La renta más alta que le podrían cobrar hoy. */
export function highestRivalRent(board: BoardSpace[], players: Player[], meId: string): number {
  return Math.max(0, ...board.filter(s => s.ownerId && s.ownerId !== meId).map(s => calcRent(s, board, players)))
}

/** "compraste Metapán" · "mejoraste Metapán" · "ganaste la subasta de Metapán" */
export function spendPhrase(spend: Spend, board: BoardSpace[]): string {
  const name = place(board, spend.spaceId)
  if (spend.how === 'build') return `mejoraste ${name}`
  return spend.how === 'auction' ? `ganaste la subasta de ${name}` : `compraste ${name}`
}

function shortText(e: EventOf<'short'>, board: BoardSpace[]): string {
  if (!e.cause) {
    return `Te faltan ƒ${e.missing} para pagar. Hipotecar te da dinero hoy, pero recuperar la propiedad cuesta 10 % más.`
  }
  const when = e.cause.round === e.round ? 'En este mismo turno' : `En tu turno ${e.cause.round}`
  return `Te faltan ƒ${e.missing}. ${when} ${spendPhrase(e.cause, board)} y te quedaste con ƒ${e.cause.cashAfter}. ¿Qué harías distinto?`
}

function beforeDeciding(m: Moment, me: Player): Advice | null {
  const { board, players } = m.game

  if (m.auction?.currentBidderId === me.id) {
    const price = board[m.auction.spaceId]?.price ?? 0
    const nextBid = m.auction.currentBid + AUCTION_MIN_BID
    if (nextBid > price && me.balance >= nextBid) {
      return {
        kind: 'overbid', habit: 'planear', tone: 'ask', when: 'before',
        text: `La oferta ya pasa su precio (ƒ${price}). ¿Cuánto es lo máximo que querés pagar?`,
      }
    }
  }
  if (!isMyTurn(m.game, me.id)) return null

  if (m.pending === 'buy') {
    const space = board[me.position]
    const left = me.balance - (space?.price ?? 0)
    if (space && left >= 0 && left < CUSHION) {
      const rent = highestRivalRent(board, players, me.id)
      const danger = rent > left && rent > AVERAGE_BILL
        ? `La renta más cara de tus rivales es de ƒ${rent}.`
        : `Un imprevisto cuesta ƒ${AVERAGE_BILL} en promedio.`
      return {
        kind: 'buy_low_cash', habit: 'planear', tone: 'ask', when: 'before',
        text: `Si comprás, te quedan ƒ${left}. ${danger} ¿Comprás igual?`,
      }
    }
  }

  if (m.pending === 'end') {
    const pledged = board.find(s => s.ownerId === me.id && s.mortgaged && me.balance >= unmortgageCost(s) + CUSHION)
    if (pledged) {
      return {
        kind: 'idle_mortgage', habit: 'credito', tone: 'ask', when: 'before',
        text: `Tenés ƒ${me.balance} y ${place(board, pledged.id)} hipotecada: así no cobra renta. ¿Qué te conviene primero, recuperarla por ƒ${unmortgageCost(pledged)} o comprar más?`,
      }
    }
  }
  return null
}

function afterDeciding(m: Moment, me: Player, fresh: readonly DiaryEvent[]): Advice | null {
  const { board } = m.game
  for (const e of fresh) {
    if (e.type === 'lift') {
      return {
        kind: 'lifted', habit: 'credito', tone: 'praise', when: 'after',
        text: `¡Recuperaste ${place(board, e.spaceId)}! Usar ese dinero te costó ƒ${e.extra} de más: eso es el interés.`,
      }
    }
    if (e.type === 'raise' && e.how === 'mortgage' && !e.forced) {
      const space = board[e.spaceId]!
      return {
        kind: 'mortgaged', habit: 'credito', tone: 'ask', when: 'after',
        text: `Recibiste ƒ${e.received} y vas a devolver ƒ${unmortgageCost(space)}. ¿En qué lo vas a usar para que produzca?`,
      }
    }
    if (e.type === 'bill' && !e.forced && e.amount >= 100 && e.round >= 3 && e.cashAfter < CUSHION * 2) {
      return {
        kind: 'resisted', habit: 'ahorrar', tone: 'praise', when: 'after',
        text: `¡Pagaste ƒ${e.amount} sin vender nada! Para eso sirve tener dinero guardado.`,
      }
    }
    if (e.type === 'spend' && e.how === 'build') {
      const improved = board.filter(s => s.ownerId === me.id && (s.buildings ?? 0) > 0)
      const levels = improved.reduce((n, s) => n + (s.buildings ?? 0), 0)
      if (levels >= 4 && new Set(improved.map(s => s.group)).size === 1) {
        const money = improved.reduce((n, s) => n + (s.buildings ?? 0) * s.hcost, 0)
        return {
          kind: 'concentrated', habit: 'proteger', tone: 'ask', when: 'after',
          text: `Tenés ƒ${money} en mejoras, todas en la misma zona. Si nadie cae ahí, ¿de dónde más te entra dinero?`,
        }
      }
    }
    if (e.type === 'income' && e.round >= 2) {
      return {
        kind: 'income', habit: 'ahorrar', tone: 'ask', when: 'after',
        text: `Te entraron ƒ${e.amount} y ahora tenés ƒ${e.cashAfter}. ¿Cuánto vas a guardar antes de gastar?`,
      }
    }
  }
  return null
}

const allowed = (a: Advice, memory: CoachMemory) => (memory.shown[a.kind] ?? 0) < (LIMIT[a.kind] ?? 1)

/** El consejo que toca ahora, o nada. `fresh` es lo que el diario acaba de anotar. */
export function advise(m: Moment, meId: string, fresh: readonly DiaryEvent[], memory: CoachMemory): Advice | null {
  const me = findMe(m.game, meId)
  if (!me || me.bankrupt || m.pending === 'game_over') return null

  const short = fresh.find((e): e is EventOf<'short'> => e.type === 'short')
  if (short && mustRaiseFunds(me.id, me.balance, m.game.board, m.pendingAmount)) {
    const advice: Advice = {
      kind: 'short_on_cash', habit: 'ahorrar', tone: 'ask', when: 'before', text: shortText(short, m.game.board),
    }
    if (allowed(advice, memory)) return advice
  }

  // Un aviso cada tantos turnos y ninguno repetido, para que no canse
  if (memory.lastRound > 0 && roundOf(m.game) - memory.lastRound < ROUNDS_BETWEEN) return null
  for (const advice of [beforeDeciding(m, me), afterDeciding(m, me, fresh)]) {
    if (advice && allowed(advice, memory)) return advice
  }
  return null
}

export function remember(memory: CoachMemory, advice: Advice, round: number): CoachMemory {
  return { lastRound: round, shown: { ...memory.shown, [advice.kind]: (memory.shown[advice.kind] ?? 0) + 1 } }
}

/** ¿Sigue vigente un aviso de "antes de decidir"? Deja de valer en cuanto se decide. */
export function stillApplies(advice: Advice, m: Moment, meId: string): boolean {
  if (advice.when === 'after') return m.pending !== 'game_over'
  const me = findMe(m.game, meId)
  if (!me || me.bankrupt) return false
  if (advice.kind === 'overbid') return m.auction?.currentBidderId === meId
  if (!isMyTurn(m.game, meId)) return false
  if (advice.kind === 'buy_low_cash') return m.pending === 'buy'
  if (advice.kind === 'idle_mortgage') return m.pending === 'end'
  return mustRaiseFunds(me.id, me.balance, m.game.board, m.pendingAmount)
    && (m.pending === 'pay_rent' || m.pending === 'pay_tax' || m.pending === 'pay_debt')
}
