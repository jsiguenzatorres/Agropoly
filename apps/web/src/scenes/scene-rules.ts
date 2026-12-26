// Qué escena toca según lo que acaba de pasarle a quien juega en este dispositivo.
// Sin pantalla ni relojes: solo compara dos momentos de la partida.
import { BOARD_DATA, HOTEL_LEVEL, type GameState } from '@agropoly/game-engine'
import type { SceneData, SceneId } from './types'

/** Lo que importa de mi jugador en un momento de la partida. */
export interface Snap {
  gameKey: string | number
  position: number; jailed: boolean; jailTurns: number; bankrupt: boolean
  over: boolean; won: boolean
}

export function snapOf(game: GameState, meId: string, over: boolean, gameKey: string | number): Snap | null {
  const me = game.players.find(p => p.id === meId)
  return me ? { gameKey, position: me.position, jailed: me.jailed, jailTurns: me.jailTurns, bankrupt: me.bankrupt, over, won: over && game.winner === meId } : null
}

/** Partida nueva o revancha: lo ya visto deja de contar. */
export const isNewGame = (prev: Snap | null, next: Snap) => !prev || prev.gameKey !== next.gameKey || (prev.over && !next.over)

export function sceneFor(prev: Snap | null, next: Snap): SceneId | null {
  if (!prev || isNewGame(prev, next)) return null   // al entrar o reconectarse no se repite lo que ya pasó
  if (next.over && !prev.over) return next.won ? 'gana' : prev.bankrupt ? null : 'apoyo'   // quien ya había quebrado ya vio su respaldo
  if (next.over) return null
  if (next.bankrupt) return prev.bankrupt ? null : 'apoyo'
  if (next.jailed) return !prev.jailed ? 'emergencia' : next.jailTurns > prev.jailTurns ? 'banca' : null
  if (next.position !== prev.position && BOARD_DATA[next.position]?.type === 'riesgo') return 'imprevistos'
  return null
}

const ENDING = new Set<SceneId>(['gana', 'apoyo'])
const REPEATS_BRIEFLY = new Set<SceneId>(['emergencia', 'imprevistos'])
/** La segunda vez en la misma partida se ve solo el remate. */
export const isBrief = (id: SceneId, seen: ReadonlySet<SceneId>) => REPEATS_BRIEFLY.has(id) && seen.has(id)

export interface Queued { id: SceneId; data: SceneData; brief: boolean; at: number }
/** Nadie quiere ver escenas atrasadas: solo espera la más nueva, y un final nunca se pierde. */
export const enqueue = (waiting: Queued | null, fresh: Queued) => waiting && ENDING.has(waiting.id) && !ENDING.has(fresh.id) ? waiting : fresh

/** «Agencia Santa Tecla» cabe en el letrero como «Santa Tecla». */
export const signName = (name: string) => name.replace(/^Agencia\s+/i, '').replace(/^Centro de Servicio\s+/i, '')

export function sceneData(game: GameState, meId: string): SceneData | null {
  const me = game.players.find(p => p.id === meId)
  if (!me) return null
  const mine = game.board.filter(s => s.ownerId === meId), groups = new Map<number, [mine: number, all: number]>()
  for (const s of game.board) if (s.group >= 0) { const g = groups.get(s.group) ?? [0, 0]; groups.set(s.group, [g[0] + (s.ownerId === meId ? 1 : 0), g[1] + 1]) }
  const winner = game.players.find(p => p.id === game.winner)
  return {
    token: me.tokenId, name: me.name, balance: me.balance,
    others: game.players.filter(p => p.id !== meId && !p.bankrupt && !p.jailed).sort((a, b) => Number(b === game.players[game.currentPlayerIndex]) - Number(a === game.players[game.currentPlayerIndex])).slice(0, 3).map(p => p.tokenId),
    // En los letreros salen primero las más valiosas
    agencies: mine.filter(s => s.type === 'prop').sort((a, b) => b.price - a.price).map(s => signName(s.name)),
    regions: [...groups.values()].filter(([own, all]) => own === all).length,
    upgrades: mine.reduce((n, s) => n + Math.min(s.buildings ?? 0, HOTEL_LEVEL), 0),
    bankrupt: me.bankrupt, winnerName: winner && winner.id !== meId ? winner.name : null,
    benchTurn: Math.max(1, me.jailTurns),
  }
}
