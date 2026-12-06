import { describe, it, expect } from 'vitest'
import {
  dateKey, dayNumber, addDays, seededShuffle, hashString, challengeForDate, scoreAnswers, QUESTIONS_PER_DAY,
  EMPTY_STREAK, completeDay, streakToShow, resultMessage, streakMessage, dailyUnlockIds, dailyShareText,
} from './daily-challenge'
import { DAILY_BANK } from './daily-bank'
import { GLOSARIO } from './glosario'

describe('banco', () => {
  it('30 preguntas con ids únicos y conceptos que existen en el glosario', () => {
    expect(DAILY_BANK).toHaveLength(30)
    expect(new Set(DAILY_BANK.map(q => q.id)).size).toBe(30)
    for (const q of DAILY_BANK) expect(GLOSARIO[q.concept], q.id).toBeDefined()
  })
  it('largos razonables para pantalla de celular y 3 opciones distintas', () => {
    for (const q of DAILY_BANK) {
      expect(q.scenario.length, q.id).toBeLessThanOrEqual(200)
      expect(q.why.length, q.id).toBeLessThanOrEqual(220)
      expect(new Set(q.options).size, q.id).toBe(3)
      for (const o of q.options) expect(o.length, q.id).toBeLessThanOrEqual(90)
    }
  })
  it('sin lenguaje de azar ni de castigo', () => {
    const all = JSON.stringify(DAILY_BANK).toLowerCase()
    for (const w of ['apuesta', 'casino', 'lotería', 'loteria', 'culpa', 'castigo', 'fracas']) expect(all).not.toContain(w)
  })
})

describe('fechas', () => {
  it('dateKey usa la fecha local', () => {
    expect(dateKey(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05')
    expect(dateKey(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
  })
  it('addDays cruza meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(dayNumber('2026-12-06') - dayNumber('2026-12-05')).toBe(1)
  })
})

describe('reto del día', () => {
  it('es determinístico por fecha', () => {
    expect(challengeForDate('2026-12-05')).toEqual(challengeForDate('2026-12-05'))
  })
  it('da 3 preguntas distintas, cada una con 3 opciones y una sola correcta', () => {
    const ch = challengeForDate('2026-12-05')
    expect(ch.questions).toHaveLength(QUESTIONS_PER_DAY)
    expect(new Set(ch.questions.map(q => q.id)).size).toBe(3)
    for (const q of ch.questions) {
      expect(q.options.map(o => o.id)).toEqual(['a', 'b', 'c'])
      expect(q.options.some(o => o.id === q.correctId)).toBe(true)
      const orig = DAILY_BANK.find(b => b.id === q.id)!
      expect(q.options.find(o => o.id === q.correctId)!.text).toBe(orig.options[0])   // la correcta sigue siendo la original
    }
  })
  it('cambia cada día', () => {
    const ids = (k: string) => challengeForDate(k).questions.map(q => q.id).join()
    expect(ids('2026-12-05')).not.toBe(ids('2026-12-06'))
  })
  it('no repite ninguna pregunta durante un ciclo de 10 días', () => {
    // buscar un inicio de ciclo: días con dayNumber % 10 === 0
    let start = '2026-12-01'
    while (dayNumber(start) % 10 !== 0) start = addDays(start, 1)
    const seen: string[] = []
    for (let i = 0; i < 10; i++) seen.push(...challengeForDate(addDays(start, i)).questions.map(q => q.id))
    expect(seen).toHaveLength(30)
    expect(new Set(seen).size).toBe(30)
  })
  it('la posición de la respuesta correcta varía (no siempre la misma letra)', () => {
    const letters = new Set<string>()
    for (let i = 0; i < 30; i++) challengeForDate(addDays('2026-12-01', i)).questions.forEach(q => letters.add(q.correctId))
    expect(letters.size).toBe(3)
  })
  it('puntúa respuestas', () => {
    const ch = challengeForDate('2026-12-05')
    const all = Object.fromEntries(ch.questions.map(q => [q.id, q.correctId]))
    expect(scoreAnswers(ch, all)).toBe(3)
    expect(scoreAnswers(ch, {})).toBe(0)
    const one = { ...all, [ch.questions[0]!.id]: 'z' }
    expect(scoreAnswers(ch, one)).toBe(2)
  })
  it('seededShuffle conserva los elementos y es estable', () => {
    const a = seededShuffle([1, 2, 3, 4, 5], hashString('x'))
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5])
    expect(seededShuffle([1, 2, 3, 4, 5], hashString('x'))).toEqual(a)
  })
})

describe('racha amable', () => {
  it('el primer día empieza en 1', () => {
    const s = completeDay(EMPTY_STREAK, '2026-12-05', 2, 3)
    expect(s).toMatchObject({ current: 1, best: 1, lastDone: '2026-12-05', totalDone: 1, perfectDays: 0 })
  })
  it('días seguidos suman', () => {
    let s = completeDay(EMPTY_STREAK, '2026-12-05', 3, 3)
    s = completeDay(s, '2026-12-06', 1, 3)
    s = completeDay(s, '2026-12-07', 3, 3)
    expect(s).toMatchObject({ current: 3, best: 3, totalDone: 3, perfectDays: 2 })
  })
  it('repetir el mismo día no cambia nada', () => {
    const s = completeDay(EMPTY_STREAK, '2026-12-05', 3, 3)
    expect(completeDay(s, '2026-12-05', 0, 3)).toBe(s)
  })
  it('faltar un día reinicia solo el contador actual: la mejor racha se conserva', () => {
    let s = EMPTY_STREAK
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) s = completeDay(s, d, 2, 3)
    expect(s.best).toBe(4)
    s = completeDay(s, '2026-12-08', 2, 3)   // faltó 05, 06 y 07
    expect(s.current).toBe(1)
    expect(s.best).toBe(4)
    expect(s.totalDone).toBe(5)              // nada se "borra"
  })
  it('streakToShow: 0 si pasó más de un día, sin mensaje de pérdida', () => {
    const s = completeDay(EMPTY_STREAK, '2026-12-05', 2, 3)
    expect(streakToShow(s, '2026-12-05')).toBe(1)
    expect(streakToShow(s, '2026-12-06')).toBe(1)
    expect(streakToShow(s, '2026-12-07')).toBe(0)
    expect(streakToShow(EMPTY_STREAK, '2026-12-07')).toBe(0)
  })
  it('los mensajes nunca usan lenguaje de culpa', () => {
    const msgs = [
      resultMessage(0, 3), resultMessage(1, 3), resultMessage(2, 3), resultMessage(3, 3),
      streakMessage(0, 0, false), streakMessage(0, 5, false), streakMessage(1, 1, false),
      streakMessage(4, 6, true), streakMessage(4, 6, false),
    ].join(' ').toLowerCase()
    for (const w of ['perdiste', 'perdió', 'fallaste', 'fallo', 'culpa', 'castigo', 'rompiste', 'olvidaste', 'faltaste', 'racha perdida']) {
      expect(msgs).not.toContain(w)
    }
  })
  it('streakMessage singulariza y pluraliza', () => {
    expect(streakMessage(1, 1, true)).toContain('1 día seguido')
    expect(streakMessage(3, 3, true)).toContain('3 días seguidos')
    expect(streakMessage(0, 4, false)).toContain('Tu mejor: 4 días')
  })
})

describe('logros del reto', () => {
  it('se desbloquean por aprender, y la mejor racha cuenta aunque se haya reiniciado', () => {
    let s = EMPTY_STREAK
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) s = completeDay(s, d, 2, 3)
    expect(dailyUnlockIds(s, 2, 3)).toEqual(['aprendiz_diario', 'racha_3'])
    s = completeDay(s, '2026-12-20', 3, 3)   // racha reiniciada
    expect(dailyUnlockIds(s, 3, 3)).toEqual(['aprendiz_diario', 'racha_3', 'reto_perfecto'])
  })
  it('estudioso a los 10 retos y racha_7 a los 7 días seguidos', () => {
    let s = EMPTY_STREAK
    for (let i = 0; i < 10; i++) s = completeDay(s, addDays('2026-12-01', i), 2, 3)
    const ids = dailyUnlockIds(s, 2, 3)
    expect(ids).toContain('racha_7')
    expect(ids).toContain('estudioso')
  })
})

describe('compartir', () => {
  it('arma el texto con cuadros y racha', () => {
    const t = dailyShareText('2026-12-05', [true, false, true], 4, 'https://x.app')
    expect(t).toContain('🟩🟨🟩  2/3')
    expect(t).toContain('4 días seguidos')
    expect(t).toContain('https://x.app')
  })
  it('sin racha no la menciona', () => {
    expect(dailyShareText('2026-12-05', [true, true, true], 1, 'u')).not.toContain('seguidos')
  })
})
