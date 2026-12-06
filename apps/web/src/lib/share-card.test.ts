import { describe, it, expect, vi } from 'vitest'
import {
  buildShareCardModel, buildLearned, formatFomentos, truncateToWidth, MAX_ROWS,
  type ShareInput, type SharePlayer,
} from './share-card'
import { shareResult, type ShareDeps, type ShareNavigator } from './share-result'

const P = (name: string, netWorth: number, extra: Partial<SharePlayer> = {}): SharePlayer => ({
  name, tokenId: 'maiz', netWorth, propCount: 3, bankrupt: false, ...extra,
})

const base = (over: Partial<ShareInput> = {}): ShareInput => ({
  players: [P('Ana', 5200), P('Beto', 3100, { tokenId: 'vaca' }), P('Caro', 800)],
  winnerIndex: 0,
  humanIndex: 0,
  turns: 42,
  mode: 'solo',
  concepts: [],
  url: 'https://agropoly.example/',
  ...over,
})

describe('formatFomentos', () => {
  it('usa ƒ y separador de miles fijo', () => {
    expect(formatFomentos(0)).toBe('ƒ0')
    expect(formatFomentos(1500)).toBe('ƒ1,500')
    expect(formatFomentos(1234567)).toBe('ƒ1,234,567')
    expect(formatFomentos(99.6)).toBe('ƒ100')
    expect(formatFomentos(-250)).toBe('-ƒ250')
  })
})

describe('truncateToWidth', () => {
  const measure = (s: string) => s.length * 10
  it('no toca lo que cabe', () => expect(truncateToWidth('Hola', 100, measure)).toBe('Hola'))
  it('recorta con … hasta caber', () => {
    const t = truncateToWidth('Nombre larguísimo', 100, measure)
    expect(t.endsWith('…')).toBe(true)
    expect(measure(t)).toBeLessThanOrEqual(100)
  })
  it('no entra en bucle con ancho imposible', () => {
    expect(truncateToWidth('abc', 1, measure).length).toBeGreaterThan(0)
  })
})

describe('buildLearned', () => {
  it('sin conceptos no hay línea', () => {
    expect(buildLearned([])).toBeNull()
    expect(buildLearned(['  ', ''])).toBeNull()
  })
  it('muestra hasta 3 y cuenta el resto', () => {
    expect(buildLearned(['Crédito', 'Interés'])).toBe('Aprendí: Crédito · Interés')
    expect(buildLearned(['A', 'B', 'C', 'D', 'E'])).toBe('Aprendí: A · B · C +2')
  })
})

describe('buildShareCardModel', () => {
  it('si quien comparte ganó: titular en primera persona', () => {
    const m = buildShareCardModel(base())
    expect(m.headline).toBe('¡Gané AGROPOLY!')
    expect(m.subline).toBe('Patrimonio final ƒ5,200 · 3 jugadores')
    expect(m.rows[0]).toMatchObject({ medal: '🥇', isWinner: true, isHuman: true, barPct: 1 })
  })
  it('si perdió: dice quién ganó y en qué lugar terminó', () => {
    const m = buildShareCardModel(base({ humanIndex: 1 }))
    expect(m.headline).toBe('Ana ganó la partida')
    expect(m.subline).toBe('Terminé #2 de 3 con ƒ3,100')
    expect(m.rows[1].isHuman).toBe(true)
  })
  it('el ganador va primero aunque no tenga el mayor patrimonio', () => {
    const m = buildShareCardModel(base({ humanIndex: 0, winnerIndex: 1 }))
    expect(m.rows[0]).toMatchObject({ name: 'Beto', isWinner: true, medal: '🥇' })
    expect(m.headline).toBe('Beto ganó la partida')
    expect(m.subline).toBe('Terminé #2 de 3 con ƒ5,200')
    expect(m.rows[1]).toMatchObject({ name: 'Ana', isHuman: true, rank: 2 })
  })
  it('sin jugador humano (espectador) solo muestra al ganador', () => {
    const m = buildShareCardModel(base({ humanIndex: null }))
    expect(m.headline).toBe('Ana ganó la partida')
    expect(m.rows.some(r => r.isHuman)).toBe(false)
  })
  it('limita las filas y siempre incluye a quien comparte', () => {
    const players = ['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => P(n, 6000 - i * 1000))
    const m = buildShareCardModel(base({ players, humanIndex: 5, winnerIndex: 0 }))
    expect(m.rows).toHaveLength(MAX_ROWS)
    expect(m.rows[MAX_ROWS - 1]).toMatchObject({ name: 'F', rank: 6, isHuman: true })
    expect(m.hiddenCount).toBe(2)
  })
  it('las barras son relativas al mayor patrimonio y quedan entre 0 y 1', () => {
    const m = buildShareCardModel(base({ players: [P('A', 4000), P('B', 1000), P('C', -50)] }))
    expect(m.rows.map(r => r.barPct)).toEqual([1, 0.25, 0])
  })
  it('limpia y acorta nombres largos o vacíos', () => {
    const m = buildShareCardModel(base({
      players: [P('   Nombre   muy   muy   largo   de   prueba  ', 100), P('   ', 50)],
      humanIndex: null,
    }))
    expect(Array.from(m.rows[0].name).length).toBeLessThanOrEqual(18)
    expect(m.rows[0].name.endsWith('…')).toBe(true)
    expect(m.rows[1].name).toBe('Jugador')
  })
  it('un emoji no se parte al acortar', () => {
    const m = buildShareCardModel(base({ players: [P('🌽'.repeat(30), 100)], winnerIndex: 0, humanIndex: null }))
    expect(m.rows[0].name).toBe(`${'🌽'.repeat(17)}…`)
  })
  it('el texto es autodescriptivo, incluye enlace y marca quebrados', () => {
    const m = buildShareCardModel(base({
      players: [P('Ana', 5200), P('Beto', 0, { bankrupt: true })],
      concepts: ['Crédito'],
    }))
    expect(m.text).toContain('AGROPOLY BFA')
    expect(m.text).toContain('¡Gané AGROPOLY!')
    expect(m.text).toContain('🥇 Ana · ƒ5,200')
    expect(m.text).toContain('Beto · ƒ0 (quebrado)')
    expect(m.text).toContain('Aprendí: Crédito')
    expect(m.text.trim().endsWith('https://agropoly.example/')).toBe(true)
  })
  it('no filtra datos que no se muestran en pantalla', () => {
    const m = buildShareCardModel(base())
    expect(JSON.stringify(m)).not.toMatch(/sessionId|id":|email/i)
  })
})

describe('shareResult', () => {
  const blob = new Blob(['x'], { type: 'image/png' })
  const req = { blob, text: 'texto', title: 'AGROPOLY BFA', filename: 'a.png' }
  const mk = (nav: ShareNavigator): ShareDeps & { download: ReturnType<typeof vi.fn> } =>
    ({ nav, download: vi.fn() })
  const abort = () => Object.assign(new Error('cancelado'), { name: 'AbortError' })

  it('comparte imagen con la hoja nativa cuando se puede', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    const deps = mk({ share, canShare: () => true })
    expect(await shareResult(req, deps)).toBe('shared-image')
    expect(share.mock.calls[0][0].files).toHaveLength(1)
    expect(share.mock.calls[0][0].text).toBe('texto')
    expect(deps.download).not.toHaveBeenCalled()
  })
  it('si cancela, no descarga ni insiste', async () => {
    const share = vi.fn().mockRejectedValue(abort())
    const deps = mk({ share, canShare: () => true })
    expect(await shareResult(req, deps)).toBe('cancelled')
    expect(share).toHaveBeenCalledTimes(1)
    expect(deps.download).not.toHaveBeenCalled()
  })
  it('sin soporte de archivos comparte solo texto', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    const deps = mk({ share, canShare: () => false })
    expect(await shareResult(req, deps)).toBe('shared-text')
    expect(share.mock.calls[0][0].files).toBeUndefined()
  })
  it('si falla compartir imagen, prueba con texto', async () => {
    const share = vi.fn()
      .mockRejectedValueOnce(new Error('NotAllowedError'))
      .mockResolvedValueOnce(undefined)
    expect(await shareResult(req, mk({ share, canShare: () => true }))).toBe('shared-text')
  })
  it('sin Web Share API descarga la imagen y copia el texto', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const deps = mk({ clipboard: { writeText } })
    expect(await shareResult(req, deps)).toBe('downloaded')
    expect(writeText).toHaveBeenCalledWith('texto')
    expect(deps.download).toHaveBeenCalledWith(blob, 'a.png')
  })
  it('si el portapapeles falla, igual descarga', async () => {
    const deps = mk({ clipboard: { writeText: () => Promise.reject(new Error('sin permiso')) } })
    expect(await shareResult(req, deps)).toBe('downloaded')
    expect(deps.download).toHaveBeenCalledTimes(1)
  })
  it('si todo falla devuelve "failed" sin lanzar error', async () => {
    const deps = { nav: {}, download: () => { throw new Error('sin DOM') } }
    expect(await shareResult(req, deps)).toBe('failed')
  })
})
