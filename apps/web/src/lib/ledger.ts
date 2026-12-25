// Ficha de un jugador: de dónde sale su patrimonio. Usa las mismas cuentas que getNetWorth
// (efectivo + contratos sin hipoteca + mejoras), así la suma siempre cuadra con el total.

import { HOTEL_LEVEL, type BoardSpace, type Player } from '@agropoly/game-engine'

export interface LedgerItem {
  spaceId: number
  name: string
  contract: number
  improvements: number
  level: number
  mortgaged: boolean
}

export interface Ledger {
  cash: number
  contracts: number
  improvements: number
  total: number
  items: LedgerItem[]
}

export function playerLedger(player: Player, board: BoardSpace[]): Ledger {
  const items: LedgerItem[] = []
  for (const id of player.properties) {
    const space = board[id]
    if (!space) continue
    const level = Math.min(space.buildings ?? 0, HOTEL_LEVEL)
    const mortgaged = !!space.mortgaged
    items.push({
      spaceId: id,
      name: space.name,
      contract: mortgaged ? 0 : space.price,
      improvements: mortgaged ? 0 : level * space.hcost,
      level,
      mortgaged,
    })
  }
  const contracts = items.reduce((n, i) => n + i.contract, 0)
  const improvements = items.reduce((n, i) => n + i.improvements, 0)
  return { cash: player.balance, contracts, improvements, total: player.balance + contracts + improvements, items }
}
