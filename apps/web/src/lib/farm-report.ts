// "Tu finca en tres decisiones": resume el diario de la partida. Lógica pura, sin pantalla.
// Regla: no afirmar nada que el diario no pruebe; lo que la partida no puso a prueba se dice así.

import type { BoardSpace } from '@agropoly/game-engine'
import { HABIT_IDS, type HabitId } from './habits'
import { CUSHION, spendPhrase } from './coach'
import type { DiaryEvent, EventOf, Spend } from './diary'

export interface Decision { round: number; good: boolean; impact: number; text: string }

export type Level = 'bien' | 'medias' | 'practicar' | 'sin_dato'
export const LEVEL_LABEL: Record<Level, string> = {
  bien: 'Bien', medias: 'A medias', practicar: 'Por practicar', sin_dato: 'No salió esta vez',
}

export interface HabitResult { id: HabitId; level: Level; why: string }

export interface LearningStats {
  bills: number; forcedBills: number
  buys: number; tightBuys: number
  mortgages: number; lifted: number
  rentPlaces: number
}

export interface FarmReport {
  decisions: Decision[]
  habits: HabitResult[]
  /** El hábito para llevarse a casa: el que más falta practicar. */
  focus: HabitId
  /** Tres compromisos para elegir; el primero es el del hábito principal. */
  commitments: HabitId[]
  stats: LearningStats
}

const MAX_DECISIONS = 3
const only = <T extends DiaryEvent['type']>(diary: readonly DiaryEvent[], type: T) =>
  diary.filter((e): e is EventOf<T> => e.type === type)
const place = (board: BoardSpace[], id: number) => (board[id]?.name ?? '').replace(/^Agencia /, '')
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const REASON = { rent: 'de renta', tax: 'de impuesto', card: 'por un imprevisto' } as const

function findDecisions(diary: readonly DiaryEvent[], board: BoardSpace[]): Decision[] {
  const out: Decision[] = []

  // Lo que se vendió o hipotecó después de cada apuro, hasta que se pagó
  diary.forEach((e, i) => {
    if (e.type !== 'short') return
    const end = diary.findIndex((x, j) => j > i && (x.type === 'bill' || x.type === 'bankrupt'))
    const raised = diary.slice(i, end < 0 ? undefined : end + 1).filter((x): x is EventOf<'raise'> => x.type === 'raise')
    const first = raised[0]
    const did = !first ? 'tuviste que juntar dinero de apuro'
      : `tuviste que ${first.how === 'mortgage' ? 'hipotecar' : 'vender una mejora de'} ${place(board, first.spaceId)}`
        + (raised.length > 1 ? ` y ${raised.length - 1} cosa${raised.length > 2 ? 's' : ''} más` : '')
    const impact = Math.max(e.missing, raised.reduce((n, r) => n + r.received, 0))
    out.push({
      round: e.round, good: false, impact,
      text: e.cause
        ? `${capital(spendPhrase(e.cause, board))} y te quedaste con ƒ${e.cause.cashAfter}. Después te faltaron ƒ${e.missing} y ${did}.`
        : `Te faltaron ƒ${e.missing} para pagar y ${did}.`,
    })
  })

  // Pagos que se aguantaron con lo guardado
  for (const e of only(diary, 'bill')) {
    if (!e.forced && e.amount >= 100 && e.cashAfter < CUSHION * 2) {
      out.push({
        round: e.round, good: true, impact: e.amount,
        text: `Pagaste ƒ${e.amount} ${REASON[e.reason]} con lo que tenías guardado, sin vender nada.`,
      })
    }
  }

  // Compras que se pagaron solas (o casi)
  const earned = new Map<number, number>()
  for (const e of only(diary, 'rent_in')) earned.set(e.spaceId, (earned.get(e.spaceId) ?? 0) + e.amount)
  const bought = new Map<number, Spend>()
  for (const e of only(diary, 'spend')) {
    if (e.how === 'build') continue
    bought.set(e.spaceId, e)
    if (e.how === 'auction' && e.amount > e.listPrice) {
      out.push({
        round: e.round, good: false, impact: e.amount - e.listPrice,
        text: `En la subasta pagaste ƒ${e.amount} por ${place(board, e.spaceId)}, que vale ƒ${e.listPrice}.`,
      })
    }
  }
  for (const [id, spend] of bought) {
    const total = earned.get(id) ?? 0
    if (total >= spend.amount / 2) {
      out.push({
        round: spend.round, good: true, impact: total,
        text: `${capital(spendPhrase(spend, board))} por ƒ${spend.amount} y te dio ƒ${total} en rentas.`,
      })
    }
  }

  for (const e of only(diary, 'lift')) {
    out.push({
      round: e.round, good: true, impact: e.paid,
      text: `Recuperaste ${place(board, e.spaceId)} pagando ƒ${e.extra} de más por el dinero prestado.`,
    })
  }

  for (const e of only(diary, 'bankrupt')) {
    out.push({
      round: e.round, good: false, impact: Number.MAX_SAFE_INTEGER,
      text: e.owed > e.had
        ? `Debías ƒ${e.owed}, tenías ƒ${e.had} y ya no quedaba qué vender: ahí quebraste.`
        : 'Te quedaste sin dinero ni bienes: ahí quebraste.',
    })
  }
  return out
}

/** Las tres que más pesaron. Si hubo buenas y malas, sale al menos una de cada una. */
export function pickDecisions(all: readonly Decision[]): Decision[] {
  const byImpact = [...all].sort((a, b) => b.impact - a.impact)
  const top = byImpact.slice(0, MAX_DECISIONS)
  for (const good of [true, false]) {
    const best = byImpact.find(d => d.good === good)
    if (best && !top.some(d => d.good === good)) top[top.length - 1] = best
  }
  return top.sort((a, b) => a.round - b.round)
}

const byRatio = (bad: number, total: number, ok: number, half: number): Level =>
  bad / total <= ok ? 'bien' : bad / total <= half ? 'medias' : 'practicar'
const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function learningStats(diary: readonly DiaryEvent[]): LearningStats {
  const bills = only(diary, 'bill')
  const spends = only(diary, 'spend')
  return {
    bills: bills.length,
    forcedBills: bills.filter(b => b.forced).length,
    buys: spends.length,
    tightBuys: spends.filter(s => s.cashAfter < CUSHION).length,
    mortgages: only(diary, 'raise').filter(r => r.how === 'mortgage').length,
    lifted: only(diary, 'lift').length,
    rentPlaces: new Set(only(diary, 'rent_in').map(r => r.spaceId)).size,
  }
}

function judgeHabits(s: LearningStats, broke: boolean): HabitResult[] {
  const paidOk = s.bills - s.forcedBills
  return [
    s.bills === 0 && !broke
      ? { id: 'ahorrar', level: 'sin_dato', why: 'No te tocó pagar nada en esta partida.' }
      : {
        id: 'ahorrar',
        level: broke ? 'practicar' : byRatio(s.forcedBills, s.bills, 0.1, 0.34),
        why: broke ? 'No alcanzó lo guardado para el último pago.'
          : `Cubriste ${paidOk} de ${times(s.bills, 'pago', 'pagos')} sin vender ni hipotecar.`,
      },
    s.buys === 0
      ? { id: 'planear', level: 'sin_dato', why: 'No compraste nada en esta partida.' }
      : {
        id: 'planear', level: byRatio(s.tightBuys, s.buys, 0.2, 0.5),
        why: s.tightBuys === 0 ? (s.buys === 1 ? 'Compraste una vez y te quedó dinero para un imprevisto.' : `En tus ${s.buys} compras siempre te quedó dinero para un imprevisto.`)
          : `En ${s.tightBuys} de ${times(s.buys, 'compra', 'compras')} te quedaste con menos de ƒ${CUSHION}.`,
      },
    s.mortgages === 0
      ? { id: 'credito', level: 'sin_dato', why: 'No necesitaste hipotecar en esta partida.' }
      : {
        id: 'credito', level: s.lifted >= s.mortgages ? 'bien' : s.lifted > 0 ? 'medias' : 'practicar',
        why: `Hipotecaste ${times(s.mortgages, 'vez', 'veces')} y recuperaste ${s.lifted}.`,
      },
    s.rentPlaces === 0
      ? { id: 'proteger', level: 'sin_dato', why: 'No cobraste rentas en esta partida.' }
      : {
        id: 'proteger', level: s.rentPlaces >= 3 ? 'bien' : s.rentPlaces === 2 ? 'medias' : 'practicar',
        why: `Tus rentas vinieron de ${times(s.rentPlaces, 'lugar', 'lugares distintos')}.`,
      },
    { id: 'preguntar', level: 'sin_dato', why: 'El tablero todavía no lo pone a prueba; la vida real, sí.' },
  ]
}

const WORST: Level[] = ['practicar', 'medias']

export function buildReport(diary: readonly DiaryEvent[], board: BoardSpace[]): FarmReport {
  const stats = learningStats(diary)
  const habits = judgeHabits(stats, diary.some(e => e.type === 'bankrupt'))
  const focus = WORST.map(level => habits.find(h => h.level === level)).find(Boolean)?.id ?? 'ahorrar'
  const others = HABIT_IDS.filter(id => id !== focus)
  // El segundo compromiso es el siguiente más flojo; el tercero rota para que no sea siempre igual
  const second = habits.find(h => h.id !== focus && WORST.includes(h.level))?.id ?? others[0]!
  const rest = others.filter(id => id !== second)
  const third = rest[diary.length % rest.length]!
  return { decisions: pickDecisions(findDecisions(diary, board)), habits, focus, commitments: [focus, second, third], stats }
}
