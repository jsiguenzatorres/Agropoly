// Antes de quebrar se puede juntar dinero vendiendo mejoras e hipotecando. Aquí está cuánto se
// puede juntar y en qué orden conviene (para la computadora, el piloto automático y quien paga
// sin ser su turno). Quien juega elige a mano.

import type { BoardSpace } from './types'
import {
  canMortgage, canSellBuilding, checkGroupOwnership, mortgageValue, sellBuildingValue,
} from './rules'

export interface FundingStep { type: 'sell' | 'mortgage'; spaceId: number }

/** Todo lo que podría juntar vendiendo cada mejora e hipotecando cada propiedad. */
export function raisableCash(playerId: string, board: BoardSpace[]): number {
  return board.reduce((total, space) => {
    if (space.ownerId !== playerId) return total
    const buildings = (space.buildings ?? 0) * sellBuildingValue(space)
    return total + buildings + (space.mortgaged ? 0 : mortgageValue(space))
  }, 0)
}

/** No le alcanza el efectivo, pero juntando sí: no quiebra todavía. */
export function mustRaiseFunds(playerId: string, balance: number, board: BoardSpace[], amount: number): boolean {
  return balance < amount && balance + raisableCash(playerId, board) >= amount
}

/**
 * Pasos hasta cubrir la deuda, cuidando lo que más renta da: primero hipoteca propiedades sueltas,
 * después vende mejoras y al final hipoteca las de grupos completos.
 */
export function fundingPlan(playerId: string, balance: number, board: BoardSpace[], amount: number): FundingStep[] {
  const sim = board.map(s => ({ ...s }))
  const steps: FundingStep[] = []
  let cash = balance

  while (cash < amount) {
    const mortgageable = sim.filter(s => canMortgage(s.id, playerId, sim).canDo).sort((a, b) => a.price - b.price)
    const loose = mortgageable.find(s => !(s.type === 'prop' && checkGroupOwnership(playerId, s.group, sim)))
    const sellable = sim.filter(s => canSellBuilding(s.id, playerId, sim).canDo).sort((a, b) => a.hcost - b.hcost)[0]

    const space = loose ?? sellable ?? mortgageable[0]
    if (!space) break
    if (!loose && sellable) {
      space.buildings = (space.buildings ?? 0) - 1
      cash += sellBuildingValue(space)
      steps.push({ type: 'sell', spaceId: space.id })
    } else {
      space.mortgaged = true
      cash += mortgageValue(space)
      steps.push({ type: 'mortgage', spaceId: space.id })
    }
  }
  return steps
}

interface FundableSpace { price: number; hcost: number; buildings?: number; mortgaged?: boolean }

/** Aplica los pasos sobre el tablero (sirve para el modo solo y para el estado del servidor). */
export function applyFunding(
  player: { balance: number }, board: { [id: number]: FundableSpace | undefined }, steps: FundingStep[],
): void {
  for (const step of steps) {
    const space = board[step.spaceId]
    if (!space) continue
    if (step.type === 'sell') {
      space.buildings = (space.buildings ?? 0) - 1
      player.balance += sellBuildingValue(space as BoardSpace)
    } else {
      space.mortgaged = true
      player.balance += mortgageValue(space as BoardSpace)
    }
  }
}
