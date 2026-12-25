// Las mismas cinco preguntas antes y después de jugar, una por hábito. Salen del banco del reto diario.
// Antes no se dicen las respuestas correctas (si no, la segunda vez mediría memoria y no aprendizaje).

import { DAILY_BANK } from './daily-bank'
import { hashString, seededShuffle } from './daily-challenge'
import { HABITS, HABIT_IDS, type HabitId } from './habits'

export interface CheckQuestion {
  habit: HabitId
  scenario: string
  options: Array<{ text: string; correct: boolean }>
  why: string
}

export type CheckAnswers = Partial<Record<HabitId, boolean>>

/** Respuestas correctas (de 5) para contar a alguien como persona capacitada. */
export const PASS_SCORE = 4
export const CHECK_SIZE = HABIT_IDS.length

export function buildCheck(seed: number): CheckQuestion[] {
  return HABIT_IDS.map(habit => {
    const q = DAILY_BANK.find(x => x.id === HABITS[habit].questionId)!
    // En el banco la correcta es siempre la primera
    const options = q.options.map((text, i) => ({ text, correct: i === 0 }))
    return { habit, scenario: q.scenario, why: q.why, options: seededShuffle(options, hashString(`${seed}|${q.id}`)) }
  })
}

export const scoreOf = (answers: CheckAnswers) => Object.values(answers).filter(Boolean).length
