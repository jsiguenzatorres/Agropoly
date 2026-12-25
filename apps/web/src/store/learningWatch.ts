// Conecta la partida (solitario o en línea) con el diario. Escucha el store y no los renders: así no se
// pierde ningún paso cuando varios cambios ocurren seguidos.

import { roundOf, findMe, type Moment } from '../lib/diary'
import { viewerId } from '../lib/announcements'
import { useGameStore } from './gameStore'
import { useMultiplayerStore } from './multiplayerStore'
import { useLearningStore } from './learningStore'

interface Snapshot { key: string; meId: string; name: string; moment: Moment }

function read(mode: 'solo' | 'multi'): Snapshot | null {
  const multi = mode === 'multi' ? useMultiplayerStore.getState() : null
  const s = multi ?? useGameStore.getState()
  if (!s.game?.educationalMode) return null
  const meId = viewerId(s.game.players, mode, multi?.mySessionId)
  const me = meId ? findMe(s.game, meId) : undefined
  if (!meId || !me) return null   // quien solo mira no lleva diario
  return {
    key: multi ? `${multi.roomCode}#${multi.gameNumber}` : `solo#${useGameStore.getState().gameId}`,
    meId,
    name: me.name,
    moment: {
      game: s.game, pending: s.pending, pendingAmount: s.pendingAmount, pendingCard: s.pendingCard, auction: s.auction,
    },
  }
}

const same = (a: Moment, b: Moment) =>
  a.game === b.game && a.pending === b.pending && a.pendingAmount === b.pendingAmount && a.auction === b.auction

/** Empieza a llevar el diario. Devuelve cómo dejar de hacerlo. */
export function watchGame(mode: 'solo' | 'multi'): () => void {
  let prev: Snapshot | null = null
  const onChange = () => {
    const next = read(mode)
    if (next) {
      if (!prev || prev.key !== next.key) {
        useLearningStore.getState().startGame(next.key, next.name, roundOf(next.moment.game) > 1)
      } else if (!same(prev.moment, next.moment)) {
        useLearningStore.getState().step(prev.moment, next.moment, next.meId)
      }
    }
    prev = next
  }
  onChange()
  return mode === 'multi' ? useMultiplayerStore.subscribe(onChange) : useGameStore.subscribe(onChange)
}
