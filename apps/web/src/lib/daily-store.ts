// Almacenamiento local del reto diario (localStorage). Sin servidor: funciona en modo avión.
// Falla en silencio si el navegador no deja guardar (modo privado, cuota).

import { unlock, ACHIEVEMENTS, type Achievement } from './achievements'
import {
  EMPTY_STREAK, completeDay, dailyUnlockIds, scoreAnswers, addDays,
  type DailyChallenge, type StreakState,
} from './daily-challenge'

const KEY = 'agropoly:daily'
const KEEP_DAYS = 45

export interface DayRecord { answers: Record<string, string>; correct: number; total: number }
interface Saved { streak: StreakState; days: Record<string, DayRecord> }

function read(): Saved {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { streak: { ...EMPTY_STREAK }, days: {} }
    const p = JSON.parse(raw) as Partial<Saved>
    return { streak: { ...EMPTY_STREAK, ...(p.streak ?? {}) }, days: p.days ?? {} }
  } catch {
    return { streak: { ...EMPTY_STREAK }, days: {} }
  }
}

function write(s: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* sin espacio o modo privado */ }
}

export function getStreakState(): StreakState { return read().streak }
export function getDayRecord(key: string): DayRecord | null { return read().days[key] ?? null }

/**
 * Guarda el resultado del día (solo cuenta el primer intento) y desbloquea logros.
 * Devuelve la racha resultante y los logros nuevos.
 */
export function saveDayResult(
  today: string, challenge: DailyChallenge, answers: Record<string, string>,
): { record: DayRecord; streak: StreakState; newAchievements: Achievement[]; alreadyDone: boolean } {
  const saved = read()
  const existing = saved.days[today]
  if (existing) return { record: existing, streak: saved.streak, newAchievements: [], alreadyDone: true }

  const correct = scoreAnswers(challenge, answers)
  const total = challenge.questions.length
  const record: DayRecord = { answers, correct, total }
  const streak = completeDay(saved.streak, today, correct, total)

  // Se conservan solo los últimos días para no crecer sin límite.
  const cutoff = addDays(today, -KEEP_DAYS)
  const days: Record<string, DayRecord> = { [today]: record }
  for (const [k, v] of Object.entries(saved.days)) if (k >= cutoff) days[k] = v
  write({ streak, days })

  const newAchievements = dailyUnlockIds(streak, correct, total)
    .map(id => unlock(id))
    .filter((a): a is Achievement => !!a && !!ACHIEVEMENTS[a.id])
  return { record, streak, newAchievements, alreadyDone: false }
}
