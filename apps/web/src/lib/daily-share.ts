// Tarjeta compartible del reto diario: reutiliza el generador del Bloque 2 (share-card-render)
// con filas en modo simple. Solo incluye lo que el jugador ve en pantalla.

import { buildLearned, FOOTER_TEXT, type ShareCardModel, type ShareRow } from './share-card'
import { dailyShareText } from './daily-challenge'

export interface DailyShareInput {
  dateKey: string
  /** Una entrada por pregunta, en orden. `concept` es el nombre legible del concepto. */
  questions: { concept: string; correct: boolean }[]
  streak: number
  url: string
}

export function buildDailyShareModel(input: DailyShareInput): ShareCardModel {
  const total = input.questions.length
  const correct = input.questions.filter(q => q.correct).length
  const perfect = total > 0 && correct === total

  const rows: ShareRow[] = input.questions.map((q, i) => ({
    rank: i + 1,
    medal: q.correct ? '🟩' : '🟨',
    name: q.concept,
    emoji: '📖',
    netWorth: 0,
    propCount: 0,
    bankrupt: false,
    isWinner: q.correct,
    isHuman: false,
    barPct: 0,
    detail: q.correct ? 'Aprendido' : 'A repasar',
  }))

  const sub = [`${correct}/${total} correctas`, input.dateKey]
  if (input.streak > 1) sub.push(`🔥 ${input.streak} días seguidos`)

  return {
    headline: perfect ? '¡Reto diario perfecto!' : 'Reto diario BFA',
    subline: sub.join(' · '),
    rows,
    hiddenCount: 0,
    learned: buildLearned(input.questions.map(q => q.concept)),
    footer: FOOTER_TEXT,
    url: input.url,
    text: dailyShareText(input.dateKey, input.questions.map(q => q.correct), input.streak, input.url),
  }
}
