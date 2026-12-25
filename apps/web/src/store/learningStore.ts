// Lo que se aprende en la partida: diario, consejo en pantalla y preguntas de antes y después.
// Vive solo en memoria y en este dispositivo: el nombre sirve para saber si cambió la persona que
// juega, y nunca se guarda ni se envía.

import { create } from 'zustand'
import { observe, roundOf, type DiaryEvent, type Moment } from '../lib/diary'
import { advise, remember, stillApplies, EMPTY_MEMORY, type Advice, type CoachMemory } from '../lib/coach'
import { scoreOf, PASS_SCORE, type CheckAnswers } from '../lib/knowledge-check'
import type { HabitId } from '../lib/habits'

interface LearningState {
  gameKey: string
  diary: DiaryEvent[]
  /** Se entró con la partida empezada (reconexión): el diario no está completo. */
  partial: boolean
  memory: CoachMemory
  advice: Advice | null
  adviceSeq: number
  commitment: HabitId | null
  closed: boolean                 // el cierre de esta partida ya se contó

  person: string | null
  asked: boolean                  // ya se le ofrecieron las preguntas del inicio
  games: number                   // partidas que terminó esta persona desde que abrió el juego
  before: CheckAnswers | null
  after: CheckAnswers | null
  trained: boolean

  startGame: (gameKey: string, person: string, partial: boolean) => void
  /** Un paso de la partida: anota lo que pasó y decide si Maicita tiene algo que preguntar. */
  step: (prev: Moment, next: Moment, meId: string) => void
  dismissAdvice: () => void
  /** Cuenta el cierre una sola vez. Devuelve qué número de partida es, o null si ya se había contado. */
  closeGame: () => number | null
  commit: (habit: HabitId) => void
  saveBefore: (person: string, answers: CheckAnswers | null) => void
  /** Devuelve si con esto pasa a contar como persona capacitada (solo la primera vez). */
  saveAfter: (answers: CheckAnswers) => boolean
}

const NEW_GAME = {
  diary: [] as DiaryEvent[], memory: EMPTY_MEMORY, advice: null, commitment: null, closed: false, after: null,
}
const NEW_PERSON = { asked: false, games: 0, before: null, after: null, trained: false }

export const useLearningStore = create<LearningState>((set, get) => ({
  gameKey: '', partial: false, adviceSeq: 0, person: null,
  ...NEW_PERSON,
  ...NEW_GAME,

  startGame(gameKey, person, partial) {
    if (get().gameKey === gameKey) return
    set({ ...(person !== get().person && NEW_PERSON), ...NEW_GAME, gameKey, person, partial })
  },

  step(prev, next, meId) {
    const { diary, memory, advice } = get()
    const fresh = observe(prev, next, meId, diary)
    const found = advise(next, meId, fresh, memory)
    const current = found ?? (advice && stillApplies(advice, next, meId) ? advice : null)
    if (fresh.length === 0 && !found && current === advice) return
    set({
      diary: fresh.length > 0 ? [...diary, ...fresh] : diary,
      advice: current,
      ...(found && { memory: remember(memory, found, roundOf(next.game)), adviceSeq: get().adviceSeq + 1 }),
    })
  },

  dismissAdvice() { set({ advice: null }) },

  closeGame() {
    if (get().closed) return null
    const games = get().games + 1
    set({ closed: true, games })
    return games
  },

  commit(commitment) { set({ commitment }) },

  saveBefore(person, before) {
    set({ ...(person !== get().person && NEW_PERSON), person, asked: true, before })
  },

  saveAfter(after) {
    const nowTrained = !get().trained && scoreOf(after) >= PASS_SCORE
    set({ after, trained: get().trained || nowTrained })
    return nowTrained
  },
}))

if (import.meta.env.DEV) {
  ;(window as unknown as { __learningStore: typeof useLearningStore }).__learningStore = useLearningStore
}
