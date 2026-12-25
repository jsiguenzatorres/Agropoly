// Lo que comparten el modo solo y el servidor sobre el turno: en qué etapa se puede hacer cada cosa,
// qué pasa al caer en una casilla y cómo mueven las tarjetas. Una sola copia para que no se separen.

import type { BoardSpace, CardEffect, Player } from './types'
import { GO_AMOUNT } from './board'
import { calcRent, findNearestUnowned } from './rules'

export type TurnAction =
  | 'roll_dice' | 'confirm_buy' | 'skip_buy' | 'confirm_rent' | 'confirm_tax' | 'confirm_debt' | 'draw_card' | 'apply_card'
  | 'pay_jail_fine' | 'use_jail_card' | 'roll_for_jail' | 'end_turn'
  | 'build' | 'sell_building' | 'mortgage' | 'unmortgage'

// Mientras hay una deuda por pagar se puede vender e hipotecar para juntar el dinero
const RAISING = ['end', 'pay_rent', 'pay_tax', 'pay_debt'] as const

const STAGES: Record<TurnAction, readonly string[]> = {
  roll_dice:     ['roll'],
  confirm_buy:   ['buy'],
  skip_buy:      ['buy'],
  confirm_rent:  ['pay_rent'],
  confirm_tax:   ['pay_tax'],
  confirm_debt:  ['pay_debt'],
  draw_card:     ['cosecha', 'riesgo'],
  apply_card:    ['apply_card'],
  pay_jail_fine: ['jail_choice'],
  use_jail_card: ['jail_choice'],
  roll_for_jail: ['jail_choice'],
  end_turn:      ['end'],
  build:         ['end'],
  sell_building: RAISING,
  mortgage:      RAISING,
  unmortgage:    ['end'],
}

/** ¿Esta acción corresponde a la etapa actual del turno? Un toque repetido llega cuando ya no. */
export function canActNow(action: TurnAction, pending: string): boolean {
  return STAGES[action].includes(pending)
}

export interface Landing {
  pending: 'end' | 'buy' | 'pay_rent' | 'pay_tax' | 'cosecha' | 'riesgo'
  amount: number    // renta o impuesto que queda por pagar
  salary: number    // lo que se cobra por caer en INICIO
  toJail: boolean
}

/** Qué pasa al caer en una casilla. Quien llama aplica el resultado a su propio estado. */
export function resolveLanding(
  space: BoardSpace | undefined, board: BoardSpace[], players: Player[], playerId: string, diceTotal: number,
): Landing {
  const end: Landing = { pending: 'end', amount: 0, salary: 0, toJail: false }
  if (!space) return end
  switch (space.type) {
    case 'go':       return { ...end, salary: GO_AMOUNT }
    case 'gotojail': return { ...end, toJail: true }
    case 'tax':      return { ...end, pending: 'pay_tax', amount: space.price }
    case 'cosecha':  return { ...end, pending: 'cosecha' }
    case 'riesgo':   return { ...end, pending: 'riesgo' }
    case 'prop':
    case 'station':
    case 'utility': {
      if (!space.ownerId) return { ...end, pending: 'buy' }
      if (space.ownerId === playerId || space.mortgaged) return end
      const owner = players.find(p => p.id === space.ownerId)
      if (!owner || owner.bankrupt) return end
      const rent = space.type === 'utility'
        ? diceTotal * (board.filter(s => s.type === 'utility' && s.ownerId === space.ownerId).length === 2 ? 10 : 4)
        : calcRent(space, board, players)
      return { ...end, pending: 'pay_rent', amount: rent }
    }
    default:
      return end
  }
}

/** Si al avanzar se dio la vuelta (caer justo en INICIO se paga al resolver la casilla). */
export function wrapsPastGo(from: number, to: number): boolean {
  return to < from && to !== 0
}

/** A dónde lleva una tarjeta que mueve la ficha; null si no mueve (o no hay a dónde ir). */
export function cardDestination(
  effect: CardEffect, position: number, board: BoardSpace[],
): { position: number; passedGo: boolean } | null {
  switch (effect.action) {
    case 'move':
      return { position: effect.to, passedGo: wrapsPastGo(position, effect.to) }
    case 'move_relative': {
      const to = (position + effect.steps + board.length) % board.length
      return { position: to, passedGo: effect.steps > 0 && wrapsPastGo(position, to) }
    }
    case 'move_nearest_unowned': {
      const to = findNearestUnowned(position, board)
      return to < 0 ? null : { position: to, passedGo: wrapsPastGo(position, to) }
    }
    default:
      return null
  }
}

/**
 * Para los anuncios: ¿este cambio de posición significó cobrar en INICIO? Retroceder por una
 * tarjeta o ir a Emergencia también bajan el número de casilla, y ahí no se cobra nada.
 */
export function receivedGoSalary(from: number, to: number, jailed: boolean): boolean {
  if (from === to || jailed) return false
  if (to === 0) return true
  return to < from && (to - from + 40) % 40 <= 34
}
