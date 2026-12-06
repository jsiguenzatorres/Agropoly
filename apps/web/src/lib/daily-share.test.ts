import { describe, it, expect } from 'vitest'
import { buildDailyShareModel } from './daily-share'

const base = { dateKey: '2026-12-05', streak: 3, url: 'https://x.app' }

describe('tarjeta del reto diario', () => {
  it('perfecto: titular festivo y todas las filas aprendidas', () => {
    const m = buildDailyShareModel({ ...base, questions: [
      { concept: 'Ahorro', correct: true }, { concept: 'Crédito', correct: true }, { concept: 'Interés', correct: true },
    ] })
    expect(m.headline).toBe('¡Reto diario perfecto!')
    expect(m.subline).toContain('3/3 correctas')
    expect(m.subline).toContain('3 días seguidos')
    expect(m.rows.every(r => r.detail === 'Aprendido' && r.medal === '🟩')).toBe(true)
    expect(m.learned).toBe('Aprendí: Ahorro · Crédito · Interés')
  })
  it('con errores: "A repasar", sin lenguaje de fracaso', () => {
    const m = buildDailyShareModel({ ...base, streak: 1, questions: [
      { concept: 'Ahorro', correct: false }, { concept: 'Crédito', correct: true }, { concept: 'Interés', correct: false },
    ] })
    expect(m.headline).toBe('Reto diario BFA')
    expect(m.rows.map(r => r.detail)).toEqual(['A repasar', 'Aprendido', 'A repasar'])
    expect(m.subline).not.toContain('seguidos')
    expect(JSON.stringify(m).toLowerCase()).not.toMatch(/fall|perd|fracas/)
  })
  it('el texto para compartir lleva los cuadros y el enlace; las filas usan modo simple', () => {
    const m = buildDailyShareModel({ ...base, questions: [{ concept: 'A', correct: true }] })
    expect(m.text).toContain('🟩')
    expect(m.text).toContain('https://x.app')
    expect(m.rows[0]!.detail).toBeDefined()
    expect(m.rows[0]!.barPct).toBe(0)
  })
})
