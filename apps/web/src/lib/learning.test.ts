// Diario, consejera y cierre: lo que se le dice a la persona tiene que ser cierto.
import { describe, it, expect } from 'vitest'
import { BOARD_DATA, type BoardSpace, type GameState, type Player } from '@agropoly/game-engine'
import { observe, type DiaryEvent, type Moment, type Spend } from './diary'
import { advise, remember, stillApplies, AVERAGE_BILL, EMPTY_MEMORY } from './coach'
import { buildReport, pickDecisions, type Decision } from './farm-report'
import { buildCheck, scoreOf, CHECK_SIZE } from './knowledge-check'
import { HABITS, HABIT_IDS } from './habits'
import { GLOSARIO, QUIZ_BANK, shuffledOptions } from './glosario'
import { DAILY_BANK } from './daily-bank'

const props = BOARD_DATA.filter(s => s.type === 'prop')
const [A, B] = [props[0]!, props[1]!]
const far = props.find(s => s.group !== A.group)!

interface Setup extends Partial<Omit<Moment, 'game'>> {
  me?: Partial<Player>
  rival?: Partial<Player>
  board?: Record<number, Partial<BoardSpace>>
  round?: number
  turn?: 0 | 1
}

function moment({ me, rival, board = {}, round = 5, turn = 0, ...rest }: Setup = {}): Moment {
  const player = (id: string, over?: Partial<Player>): Player => ({
    id, name: id, tokenId: 'maiz', balance: 1000, position: 0, jailed: false, jailTurns: 0, jailFreeCards: 0,
    bankrupt: false, isAI: id !== 'yo', difficulty: 'easy', properties: [], ...over,
  })
  const game: GameState = {
    players: [player('yo', me), player('otra', rival)],
    board: BOARD_DATA.map(s => ({ ...s, ownerId: null, buildings: 0, mortgaged: false, ...board[s.id] })),
    phase: 'roll', currentPlayerIndex: turn, turnCount: 0, round, doublesCount: 0,
    cosechaDeck: [], riesgoDeck: [], logEntries: [], educationalMode: true, winner: null,
  }
  return { game, pending: 'end', pendingAmount: 0, pendingCard: null, auction: null, ...rest }
}

const spend = (over: Partial<Spend> = {}): Spend =>
  ({ type: 'spend', how: 'buy', round: 4, spaceId: A.id, amount: A.price, listPrice: A.price, cashAfter: 30, ...over })
const mine = { ownerId: 'yo' }

describe('diario', () => {
  it('anota una compra con lo que quedó', () => {
    const prev = moment({ pending: 'buy', me: { balance: 200, position: A.id } })
    const next = moment({ me: { balance: 200 - A.price, position: A.id }, board: { [A.id]: mine } })
    expect(observe(prev, next, 'yo', [])).toEqual([spend({ round: 5, cashAfter: 200 - A.price })])
  })

  it('en una subasta anota lo que se pagó y no el precio de lista', () => {
    const auction = { spaceId: A.id, currentBid: 90, highBidderId: 'yo', participants: ['yo'], currentBidderId: 'otra' }
    const [e] = observe(moment({ pending: 'auction', auction, me: { balance: 300 } }),
      moment({ me: { balance: 210 }, board: { [A.id]: mine } }), 'yo', [])
    expect(e).toMatchObject({ how: 'auction', amount: 90, listPrice: A.price, cashAfter: 210 })
  })

  it('lo que llega por la quiebra de otro no es una compra', () => {
    const prev = moment({ turn: 1, pending: 'pay_rent', board: { [A.id]: { ownerId: 'otra' } } })
    const next = moment({ turn: 1, board: { [A.id]: mine } })
    expect(observe(prev, next, 'yo', []).some(e => e.type === 'spend')).toBe(false)
  })

  it('une el apuro con la compra que lo causó, solo si de verdad lo causó', () => {
    const roll = moment({ pending: 'roll', me: { balance: 30 }, board: { [A.id]: mine } })
    const debt = moment({ pending: 'pay_rent', pendingAmount: 50, me: { balance: 30 }, board: { [A.id]: mine } })
    const cause = (diary: DiaryEvent[]) => {
      const e = observe(roll, debt, 'yo', diary).find(x => x.type === 'short')
      return e?.type === 'short' ? e.cause : undefined
    }
    expect(cause([spend()])).toEqual(spend())
    expect(cause([spend({ round: 1 })])).toBeNull()            // hace demasiado
    expect(cause([spend({ amount: 10 })])).toBeNull()          // sin ese gasto tampoco alcanzaba
    expect(cause([spend({ cashAfter: 400 })])).toBeNull()      // después de comprar todavía alcanzaba
  })

  it('distingue hipotecar de apuro de hipotecar por gusto', () => {
    const after = moment({ me: { balance: 80 }, board: { [A.id]: { ...mine, mortgaged: true } } })
    const forced = observe(moment({ pending: 'pay_rent', pendingAmount: 60, me: { balance: 50 }, board: { [A.id]: mine } }),
      { ...after, pending: 'pay_rent', pendingAmount: 60 }, 'yo', [])
    const chosen = observe(moment({ me: { balance: 50 }, board: { [A.id]: mine } }), after, 'yo', [])
    expect(forced[0]).toMatchObject({ type: 'raise', how: 'mortgage', forced: true })
    expect(chosen[0]).toMatchObject({ type: 'raise', how: 'mortgage', forced: false })
  })

  it('anota las rentas que se cobran', () => {
    const board = { [A.id]: mine }
    const prev = moment({ turn: 1, pending: 'pay_rent', pendingAmount: 20, rival: { position: A.id }, board })
    const next = moment({ turn: 1, rival: { position: A.id, balance: 980 }, me: { balance: 1020 }, board })
    expect(observe(prev, next, 'yo', [])).toEqual([{ type: 'rent_in', round: 5, spaceId: A.id, amount: 20 }])
  })
})

describe('Maicita', () => {
  const buying = (balance: number) => moment({ pending: 'buy', me: { balance, position: A.id } })

  it('pregunta antes de una compra que deja sin colchón, con los números de esa persona', () => {
    const a = advise(buying(A.price + 80), 'yo', [], EMPTY_MEMORY)
    expect(a).toMatchObject({ kind: 'buy_low_cash', when: 'before', habit: 'planear' })
    expect(a?.text).toContain('te quedan ƒ80')
    expect(a?.text).toContain(`ƒ${AVERAGE_BILL}`)
    expect(advise(buying(A.price + 500), 'yo', [], EMPTY_MEMORY)).toBeNull()
    expect(advise(buying(A.price - 1), 'yo', [], EMPTY_MEMORY)).toBeNull()   // ni siquiera puede comprar
  })

  it('no habla en el turno de los demás ni a quien quebró', () => {
    expect(advise({ ...buying(80 + A.price), game: { ...buying(80 + A.price).game, currentPlayerIndex: 1 } }, 'yo', [], EMPTY_MEMORY)).toBeNull()
    expect(advise(moment({ pending: 'buy', me: { balance: 80 + A.price, position: A.id, bankrupt: true } }), 'yo', [], EMPTY_MEMORY)).toBeNull()
  })

  it('espera tres turnos entre avisos y no repite', () => {
    const first = advise(buying(A.price + 80), 'yo', [], EMPTY_MEMORY)!
    const lift: DiaryEvent[] = [{ type: 'lift', round: 7, spaceId: A.id, paid: 33, extra: 3 }]
    const memory = remember(EMPTY_MEMORY, first, 5)
    expect(advise(moment({ round: 7 }), 'yo', lift, memory)).toBeNull()
    expect(advise(moment({ round: 8 }), 'yo', lift, memory)?.kind).toBe('lifted')
    const later = moment({ round: 12, pending: 'buy', me: { balance: A.price + 80, position: A.id } })
    expect(advise(later, 'yo', [], memory)).toBeNull()
  })

  it('cuando falta dinero no espera turno y recuerda la compra', () => {
    const m = moment({ pending: 'pay_rent', pendingAmount: 50, me: { balance: 30 }, board: { [A.id]: mine } })
    const short: DiaryEvent = { type: 'short', round: 5, owed: 50, cash: 30, missing: 20, cause: spend() }
    const a = advise(m, 'yo', [short], { lastRound: 5, shown: {} })
    expect(a?.text).toBe(`Te faltan ƒ20. En tu turno 4 compraste ${A.name.replace(/^Agencia /, '')} y te quedaste con ƒ30. ¿Qué harías distinto?`)
    expect(stillApplies(a!, m, 'yo')).toBe(true)
    expect(stillApplies(a!, moment(), 'yo')).toBe(false)
    expect(advise(m, 'yo', [short], { lastRound: 5, shown: { short_on_cash: 2 } })).toBeNull()
  })

  it('avisa si la puja ya pasó el precio, y también felicita', () => {
    const auction = { spaceId: A.id, currentBid: A.price, highBidderId: 'otra', participants: ['yo', 'otra'], currentBidderId: 'yo' }
    expect(advise(moment({ pending: 'auction', auction }), 'yo', [], EMPTY_MEMORY)?.kind).toBe('overbid')
    const paid: DiaryEvent = { type: 'bill', round: 5, reason: 'rent', amount: 200, cashAfter: 90, forced: false }
    expect(advise(moment({ me: { balance: 90 } }), 'yo', [paid], EMPTY_MEMORY)).toMatchObject({ kind: 'resisted', tone: 'praise' })
  })

  it('ante una hipoteca con dinero de sobra pregunta qué conviene', () => {
    const m = moment({ me: { balance: 900 }, board: { [A.id]: { ...mine, mortgaged: true } } })
    expect(advise(m, 'yo', [], EMPTY_MEMORY)?.kind).toBe('idle_mortgage')
    expect(advise(moment({ me: { balance: 100 }, board: { [A.id]: { ...mine, mortgaged: true } } }), 'yo', [], EMPTY_MEMORY)).toBeNull()
  })
})

describe('tu finca en tres decisiones', () => {
  const board = moment().game.board
  const short: DiaryEvent = { type: 'short', round: 5, owed: 50, cash: 30, missing: 20, cause: spend() }

  it('cuenta la decisión con su consecuencia', () => {
    const r = buildReport([
      spend(), short,
      { type: 'raise', round: 5, how: 'mortgage', spaceId: B.id, received: 30, forced: true },
      { type: 'bill', round: 5, reason: 'rent', amount: 50, cashAfter: 10, forced: true },
    ], board)
    const name = (s: BoardSpace) => s.name.replace(/^Agencia /, '')
    expect(r.decisions).toHaveLength(1)
    expect(r.decisions[0]!.text).toBe(
      `Compraste ${name(A)} y te quedaste con ƒ30. Después te faltaron ƒ20 y tuviste que hipotecar ${name(B)}.`)
    expect(r.habits.find(h => h.id === 'ahorrar')!.level).toBe('practicar')
    expect(r.focus).toBe('ahorrar')
  })

  it('no afirma lo que la partida no puso a prueba', () => {
    const r = buildReport([], board)
    expect(r.decisions).toEqual([])
    expect(r.habits.every(h => h.level === 'sin_dato')).toBe(true)
    expect(r.habits.map(h => h.id)).toEqual(HABIT_IDS)
  })

  it('cuenta lo que devolvió cada compra', () => {
    const r = buildReport([
      spend({ cashAfter: 600 }), spend({ spaceId: far.id, amount: 300, cashAfter: 300 }),
      { type: 'rent_in', round: 6, spaceId: A.id, amount: A.price },
      { type: 'rent_in', round: 7, spaceId: far.id, amount: 20 },
    ], board)
    expect(r.decisions).toHaveLength(1)
    expect(r.decisions[0]).toMatchObject({ good: true, impact: A.price })
    expect(r.stats).toMatchObject({ buys: 2, tightBuys: 0, rentPlaces: 2 })
  })

  it('elige tres, con al menos una buena y una mala si las hubo', () => {
    const d = (impact: number, good: boolean): Decision => ({ round: impact, good, impact, text: `${impact}` })
    const top = pickDecisions([d(500, false), d(400, false), d(300, false), d(50, true)])
    expect(top.map(x => x.impact)).toEqual([50, 400, 500])
  })

  it('ofrece tres compromisos distintos y el primero es el hábito principal', () => {
    for (let n = 0; n < 6; n++) {
      const r = buildReport(Array.from({ length: n }, () => short), board)
      expect(new Set(r.commitments).size).toBe(3)
      expect(r.commitments[0]).toBe(r.focus)
    }
  })
})

describe('preguntas', () => {
  it('hay una por hábito y existe su concepto', () => {
    expect(buildCheck(1)).toHaveLength(CHECK_SIZE)
    for (const id of HABIT_IDS) {
      expect(DAILY_BANK.some(q => q.id === HABITS[id].questionId), id).toBe(true)
      expect(GLOSARIO[HABITS[id].concept], id).toBeDefined()
    }
  })

  it('la respuesta correcta cambia de lugar, antes y después y en las tarjetas', () => {
    const places = new Set<number>()
    for (let seed = 0; seed < 30; seed++) {
      for (const q of buildCheck(seed)) {
        expect(q.options.filter(o => o.correct)).toHaveLength(1)
        places.add(q.options.findIndex(o => o.correct))
      }
    }
    expect([...places].sort()).toEqual([0, 1, 2])
    for (const quiz of QUIZ_BANK) {
      const spots = new Set<number>()
      for (let seed = 0; seed < 30; seed++) {
        const options = shuffledOptions(quiz, seed)
        const right = options.findIndex(o => o.correct)
        expect(options[right]!.text).toBe(quiz.opciones[quiz.correcta])
        spots.add(right)
      }
      expect(spots.size, quiz.pregunta).toBe(3)
    }
  })

  it('cuenta los aciertos', () => {
    expect(scoreOf({ ahorrar: true, planear: false, credito: true })).toBe(2)
  })
})

it('ningún hábito promete ganancias ni nombra una tasa del BFA', () => {
  const all = HABIT_IDS.flatMap(id => [HABITS[id].rule, HABITS[id].commitment, HABITS[id].askBfa])
  for (const text of all) expect(text).not.toMatch(/tasa del|interés del|garantiz|segur[oa] que/i)
})
