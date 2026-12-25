import { describe, it, expect } from 'vitest'
import { BOARD_DATA, getNetWorth, type BoardSpace, type Player } from '@agropoly/game-engine'
import { playerLedger } from './ledger'

const board: BoardSpace[] = BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0, mortgaged: false }))
board[1] = { ...board[1], ownerId: 'a', buildings: 2 }
board[6] = { ...board[6], ownerId: 'a', mortgaged: true }
board[8] = { ...board[8], ownerId: 'a', buildings: 5 }
const player = { id: 'a', balance: 850, properties: [1, 6, 8] } as unknown as Player

describe('ficha del jugador', () => {
  it('suma efectivo, contratos y mejoras, y cuadra con el patrimonio del motor', () => {
    const l = playerLedger(player, board)
    expect(l.cash).toBe(850)
    expect(l.contracts).toBe(board[1].price + board[8].price)
    expect(l.total).toBe(l.cash + l.contracts + l.improvements)
    expect(l.total).toBe(getNetWorth(player, board))
  })
  it('lo hipotecado aparece en la lista pero no suma', () => {
    const item = playerLedger(player, board).items.find(i => i.spaceId === 6)!
    expect(item).toMatchObject({ mortgaged: true, contract: 0, improvements: 0 })
  })
})
