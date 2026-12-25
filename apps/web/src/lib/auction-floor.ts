// Lo que pasa en la sala de subastas, deducido de cada cambio de estado (sirve igual en solo y
// en multijugador): quién ofreció cuánto, quién se retiró y qué grita el subastador.

import type { AuctionState } from '../store/gameStore'

export interface Floor {
  spaceId: number
  seats: string[]                  // participantes en el orden en que se sentaron
  bids: Record<string, number>     // última oferta de cada quien
  passed: string[]
  leader: string | null
  amount: number
  turn: string
  call: string                     // lo que dice el subastador
  hits: number                     // golpes de martillo (una oferta = un golpe)
  balances: Record<string, number>
}

export interface FloorContext {
  spaceName: string
  names: Record<string, string>
  balances: Record<string, number>
  minBid: number
}

export function advanceFloor(prev: Floor | null, auction: AuctionState, ctx: FloorContext): Floor {
  const name = (id: string | null) => (id ? ctx.names[id] ?? '' : '')
  const { currentBid: amount, highBidderId: leader, currentBidderId: turn, participants, spaceId } = auction

  if (!prev || prev.spaceId !== spaceId) {
    return {
      spaceId,
      seats: [...participants],
      bids: leader ? { [leader]: amount } : {},
      passed: [],
      leader,
      amount,
      turn,
      call: `¡Se abre la subasta de ${ctx.spaceName}! ¿Quién ofrece ƒ${ctx.minBid}?`,
      hits: 0,
      balances: ctx.balances,
    }
  }

  const gone = prev.seats.filter(id => !participants.includes(id) && !prev.passed.includes(id))
  const bids = { ...prev.bids }
  let { call, hits } = prev

  if (leader && amount > prev.amount) {
    bids[leader] = amount
    hits++
    call = `¡ƒ${amount}, ${name(leader)}! ¿Quién da más?`
  } else if (gone.length > 0) {
    const who = name(gone[0])
    if (leader && participants.length === 2 && participants.includes(leader)) {
      call = `${who} se retira. ƒ${amount} a la una, a las dos… ¿${name(turn)}?`
    } else if (!leader && participants.length === 1) {
      call = `${who} se retira. ${name(turn)}, ¿ofrecés ƒ${ctx.minBid}?`
    } else {
      call = `${who} se retira.`
    }
  }

  return { ...prev, bids, passed: [...prev.passed, ...gone], leader, amount, turn, call, hits, balances: ctx.balances }
}

export interface Sale {
  spaceId: number
  winnerId: string | null
  price: number
}

/**
 * Resultado al cerrarse la subasta. El precio se toma de lo que pagó quien quedó de dueño,
 * porque la última oferta y el cierre pueden llegar en el mismo cambio de estado.
 */
export function closeFloor(floor: Floor, ownerId: string | null, balancesNow: Record<string, number>): Sale {
  if (!ownerId) return { spaceId: floor.spaceId, winnerId: null, price: 0 }
  const price = Math.max(0, (floor.balances[ownerId] ?? 0) - (balancesNow[ownerId] ?? 0))
  return { spaceId: floor.spaceId, winnerId: ownerId, price }
}
