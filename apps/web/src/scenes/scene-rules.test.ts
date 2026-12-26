import { describe, expect, it } from 'vitest'
import { BOARD_DATA, type GameState, type Player, type TokenId } from '@agropoly/game-engine'
import { enqueue, isBrief, isNewGame, moveScene, sceneData, sceneFor, signName, squareScene, type Queued, type Snap } from './scene-rules'
import type { SceneId } from './types'

const snap = (o: Partial<Snap> = {}): Snap => ({ gameKey: 1, position: 3, jailed: false, jailTurns: 0, bankrupt: false, over: false, won: false, ...o })

describe('qué escena toca', () => {
  it('al entrar, reconectarse o empezar otra partida no se repite nada', () => {
    expect(sceneFor(null, snap({ jailed: true, position: 10 }))).toBeNull()
    expect(sceneFor(snap(), snap({ gameKey: 2, position: 7 }))).toBeNull()
    expect(sceneFor(snap({ over: true }), snap({ position: 0 }))).toBeNull()
  })
  it('Imprevistos solo cuando se cae en la casilla', () => {
    for (const position of [7, 22, 36]) expect(sceneFor(snap(), snap({ position }))).toBe('imprevistos')
    expect(sceneFor(snap({ position: 7 }), snap({ position: 7 }))).toBeNull()
    expect(sceneFor(snap(), snap({ position: 8 }))).toBeNull()
  })
  it('solo de visita en la casilla 10 no hay tormenta', () => {
    expect(sceneFor(snap(), snap({ position: 10 }))).toBeNull()
  })
  it('Emergencia al entrar, la banca en cada turno perdido y nada al salir', () => {
    const inside = snap({ position: 10, jailed: true })
    expect(sceneFor(snap(), inside)).toBe('emergencia')
    expect(sceneFor(inside, { ...inside, jailTurns: 1 })).toBe('banca')
    expect(sceneFor({ ...inside, jailTurns: 1 }, { ...inside, jailTurns: 2 })).toBe('banca')
    expect(sceneFor({ ...inside, jailTurns: 2 }, snap({ position: 16 }))).toBeNull()
  })
  it('un solo final por partida', () => {
    expect(sceneFor(snap(), snap({ over: true, won: true }))).toBe('gana')
    expect(sceneFor(snap(), snap({ over: true }))).toBe('apoyo')
    expect(sceneFor(snap(), snap({ bankrupt: true }))).toBe('apoyo')
    expect(sceneFor(snap({ bankrupt: true }), snap({ bankrupt: true, over: true }))).toBeNull()
    expect(sceneFor(snap(), snap({ bankrupt: true, over: true }))).toBe('apoyo')
    expect(sceneFor(snap({ over: true }), snap({ over: true }))).toBeNull()
  })
  it('revancha: cuenta como partida nueva', () => {
    expect(isNewGame(snap({ over: true }), snap())).toBe(true)
    expect(isNewGame(snap(), snap({ position: 9 }))).toBe(false)
  })
})

describe('las escenas de las casillas', () => {
  const none = new Set<SceneId>()
  it('cada casilla especial tiene la suya', () => {
    expect([0, 2, 4, 38, 5, 35, 12, 28, 20, 7].map(squareScene)).toEqual(['inicio', 'cosecha', 'agrario', 'lujo', 'canal', 'canal', 'agricola', 'ganadero', 'feria', 'imprevistos'])
    expect([1, 10, 30, 39].map(squareScene)).toEqual([null, null, null, null])
  })
  it('una vez por partida, menos Imprevistos', () => {
    const seen = new Set<SceneId>(['cosecha', 'imprevistos'])
    expect(sceneFor(snap(), snap({ position: 17 }), seen)).toBeNull()
    expect(sceneFor(snap(), snap({ position: 5 }), seen)).toBe('canal')
    expect(sceneFor(snap(), snap({ position: 7 }), seen)).toBe('imprevistos')
  })
  it('Inicio: al caer o al dar la vuelta, sin contar los retrocesos de las tarjetas', () => {
    expect(moveScene(33, 0, none)).toBe('inicio')
    expect(moveScene(38, 3, none)).toBe('inicio')
    expect(moveScene(7, 3, none)).toBeNull()
    expect(moveScene(22, 19, none)).toBeNull()
    expect(moveScene(38, 3, new Set<SceneId>(['inicio']))).toBeNull()
  })
  it('al dar la vuelta, primero la escena de donde cae; Inicio queda para la próxima', () => {
    expect(moveScene(38, 5, none)).toBe('canal')
    expect(moveScene(38, 5, new Set<SceneId>(['canal']))).toBe('inicio')
  })
})

describe('versiones cortas y fila de espera', () => {
  it('la segunda vez, solo el remate; los finales y la banca van completos', () => {
    const seen = new Set(['imprevistos', 'banca', 'gana'] as const)
    expect(isBrief('imprevistos', seen)).toBe(true)
    expect(isBrief('emergencia', seen)).toBe(false)
    expect(isBrief('banca', seen)).toBe(false)
    expect(isBrief('gana', seen)).toBe(false)
  })
  it('la más nueva reemplaza a la que esperaba, menos si era un final', () => {
    const q = (id: Queued['id']) => ({ id }) as Queued
    expect(enqueue(null, q('banca')).id).toBe('banca')
    expect(enqueue(q('imprevistos'), q('gana')).id).toBe('gana')
    expect(enqueue(q('gana'), q('banca')).id).toBe('gana')
  })
})

describe('lo que la escena cuenta de la partida', () => {
  const player = (id: string, name: string, tokenId: TokenId): Player => ({ id, name, tokenId, balance: 1500, position: 0, jailed: false, jailTurns: 0, jailFreeCards: 0, bankrupt: false, isAI: id !== 'yo', difficulty: 'easy', properties: [] })
  const game: GameState = {
    players: [player('yo', 'Ana', 'maiz'), player('ia', 'Canche', 'cafe'), player('ib', 'Chepe', 'vaca')], board: BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0 })),
    phase: 'roll', currentPlayerIndex: 0, turnCount: 0, doublesCount: 0, cosechaDeck: [], riesgoDeck: [], logEntries: [], educationalMode: true, winner: null,
  }
  it('agencias, regiones completas y mejoras propias', () => {
    const board = game.board.map(s => [1, 3].includes(s.id) ? { ...s, ownerId: 'yo', buildings: s.id === 3 ? 2 : 1 } : s.id === 6 ? { ...s, ownerId: 'yo' } : s.id === 8 ? { ...s, ownerId: 'ia' } : s)
    const d = sceneData({ ...game, board }, 'yo')!
    expect(d.agencies).toEqual(['Chalchuapa', 'Ahuachapán', 'Atiquizaya'])
    expect(d).toMatchObject({ regions: 1, upgrades: 3, token: 'maiz', name: 'Ana', winnerName: null, benchTurn: 1 })
  })
  it('en la banca se ve jugar a los demás, y no a quien quebró', () => {
    const players = game.players.map(p => p.id === 'ib' ? { ...p, bankrupt: true } : p)
    expect(sceneData({ ...game, players }, 'yo')!.others).toEqual(['cafe'])
  })
  it('dice quién ganó solo si fue otra persona', () => {
    expect(sceneData({ ...game, winner: 'ia' }, 'yo')!.winnerName).toBe('Canche')
    expect(sceneData({ ...game, winner: 'yo' }, 'yo')!.winnerName).toBeNull()
    expect(sceneData(game, 'nadie')).toBeNull()
  })
  it('acorta los nombres para el letrero', () => {
    expect(signName('Agencia Santa Tecla')).toBe('Santa Tecla')
    expect(signName('Canal BFA Centro')).toBe('Canal BFA Centro')
  })
})
