// Reto diario educativo (Fase 5 · Bloque 7) — lógica pura, sin DOM ni red.
// El reto depende solo de la fecha local del dispositivo: funciona sin conexión y es el mismo
// para todos los que juegan ese día. 3 preguntas ≈ 3 minutos.

import { DAILY_BANK, type DailyQuestion } from './daily-bank'

export const QUESTIONS_PER_DAY = 3
export const OPTION_IDS = ['a', 'b', 'c'] as const

// ── Fechas ───────────────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, '0')

/** Fecha local del dispositivo como YYYY-MM-DD. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Días enteros desde 1970-01-01 para una clave YYYY-MM-DD (sin husos horarios). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

export function addDays(key: string, delta: number): string {
  const t = new Date((dayNumber(key) + delta) * 86_400_000)
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

// ── Aleatoriedad determinística ──────────────────────────────────────────────

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const out = [...arr]
  const rnd = mulberry32(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

// ── Reto del día ─────────────────────────────────────────────────────────────

export interface ChallengeOption { id: (typeof OPTION_IDS)[number]; text: string }
export interface ChallengeQuestion {
  id: string
  concept: string
  scenario: string
  options: ChallengeOption[]
  correctId: ChallengeOption['id']
  why: string
}
export interface DailyChallenge { dateKey: string; questions: ChallengeQuestion[] }

function viewOf(q: DailyQuestion, key: string): ChallengeQuestion {
  // Las opciones llegan con la correcta primero; se barajan por fecha para no delatarla.
  const shuffled = seededShuffle([0, 1, 2], hashString(`${key}|${q.id}`))
  const options = shuffled.map((orig, i) => ({ id: OPTION_IDS[i]!, text: q.options[orig]! }))
  const correctId = OPTION_IDS[shuffled.indexOf(0)]!
  return { id: q.id, concept: q.concept, scenario: q.scenario, options, correctId, why: q.why }
}

/**
 * Preguntas de una fecha. El banco se recorre en "ciclos" barajados: en cada ciclo no se
 * repite ninguna pregunta (30 preguntas → 10 días por ciclo).
 */
export function challengeForDate(key: string, bank: readonly DailyQuestion[] = DAILY_BANK): DailyChallenge {
  const perCycle = Math.max(1, Math.floor(bank.length / QUESTIONS_PER_DAY))
  const dn = dayNumber(key)
  const cycle = Math.floor(dn / perCycle)
  const pos = dn - cycle * perCycle
  const order = seededShuffle(bank.map((_, i) => i), hashString(`ciclo-${cycle}`))
  const picks = order.slice(pos * QUESTIONS_PER_DAY, pos * QUESTIONS_PER_DAY + QUESTIONS_PER_DAY)
  return { dateKey: key, questions: picks.map(i => viewOf(bank[i]!, key)) }
}

export function scoreAnswers(ch: DailyChallenge, answers: Record<string, string>): number {
  return ch.questions.filter(q => answers[q.id] === q.correctId).length
}

// ── Racha amable ─────────────────────────────────────────────────────────────

export interface StreakState {
  /** Días seguidos terminando en `lastDone`. */
  current: number
  /** Mejor racha de toda la vida: nunca baja. */
  best: number
  lastDone: string | null
  /** Retos completados en total (días distintos). */
  totalDone: number
  perfectDays: number
}

export const EMPTY_STREAK: StreakState = { current: 0, best: 0, lastDone: null, totalDone: 0, perfectDays: 0 }

/** Registra el reto de `today`. Es idempotente: repetir el mismo día no cambia nada. */
export function completeDay(prev: StreakState, today: string, correct: number, total: number): StreakState {
  if (prev.lastDone === today) return prev
  const continues = prev.lastDone !== null && prev.lastDone === addDays(today, -1)
  const current = continues ? prev.current + 1 : 1   // faltar un día solo reinicia el contador actual
  return {
    current,
    best: Math.max(prev.best, current),
    lastDone: today,
    totalDone: prev.totalDone + 1,
    perfectDays: prev.perfectDays + (total > 0 && correct === total ? 1 : 0),
  }
}

/** Racha que se muestra hoy: si ayer o hoy se completó, la actual; si no, 0 (sin mensajes de pérdida). */
export function streakToShow(s: StreakState, today: string): number {
  if (!s.lastDone) return 0
  return s.lastDone === today || s.lastDone === addDays(today, -1) ? s.current : 0
}

// ── Mensajes (siempre en positivo) ───────────────────────────────────────────

export function resultMessage(correct: number, total: number): string {
  if (total > 0 && correct === total) return '¡Perfecto! Hoy aprendiste de verdad.'
  if (correct >= Math.ceil(total / 2)) return '¡Muy bien! Cada reto suma a lo que sabés.'
  return 'Aprender es así: lo importante es lo que te llevás hoy. ¡Mañana hay uno nuevo!'
}

export function streakMessage(shown: number, best: number, doneToday: boolean): string {
  if (shown <= 0) return best > 0 ? `Hoy empezás una racha nueva. Tu mejor: ${best} día${best === 1 ? '' : 's'}.` : 'Hoy empieza tu primera racha.'
  const days = `${shown} día${shown === 1 ? '' : 's'} seguido${shown === 1 ? '' : 's'}`
  return doneToday ? `¡${days}! Tu mejor: ${best}.` : `Llevás ${days}. ¡Hoy podés sumar uno más!`
}

// ── Logros de aprendizaje ────────────────────────────────────────────────────

export type DailyAchievementId = 'aprendiz_diario' | 'racha_3' | 'racha_7' | 'reto_perfecto' | 'estudioso'

export function dailyUnlockIds(s: StreakState, lastCorrect: number, lastTotal: number): DailyAchievementId[] {
  const ids: DailyAchievementId[] = []
  if (s.totalDone >= 1) ids.push('aprendiz_diario')
  if (s.best >= 3) ids.push('racha_3')
  if (s.best >= 7) ids.push('racha_7')
  if (lastTotal > 0 && lastCorrect === lastTotal) ids.push('reto_perfecto')
  if (s.totalDone >= 10) ids.push('estudioso')
  return ids
}

// ── Texto para compartir ─────────────────────────────────────────────────────

export function dailyShareText(key: string, results: boolean[], streak: number, url: string): string {
  const marks = results.map(r => (r ? '🟩' : '🟨')).join('')
  const correct = results.filter(Boolean).length
  const lines = [
    `🌽 Reto diario AGROPOLY BFA · ${key}`,
    `${marks}  ${correct}/${results.length}`,
    streak > 1 ? `🔥 ${streak} días seguidos aprendiendo` : null,
    `Probalo: ${url}`,
  ]
  return lines.filter((l): l is string => !!l).join('\n')
}
