// Partidas completas con el store real y una persona que gasta todo: el diario tiene que cuadrar con lo
// que pasó, Maicita no puede cansar y el cierre siempre tiene que poder armarse.
import { test, expect } from 'vitest'

const g = globalThis as Record<string, unknown>
const mem = new Map<string, string>()
g.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
}
g.window = globalThis
g.addEventListener = () => {}
g.removeEventListener = () => {}
g.document = { addEventListener() {}, visibilityState: 'visible', createElement: () => ({}) }
g.fetch = async () => { throw new Error('offline') }
console.warn = () => {}
console.error = () => {}

test('40 partidas: el diario cuadra y los avisos no cansan', async () => {
  const { useGameStore } = await import('./gameStore')
  const { useLearningStore } = await import('./learningStore')
  const { watchGame } = await import('./learningWatch')
  const { buildReport } = await import('../lib/farm-report')
  const { ROUNDS_BETWEEN } = await import('../lib/coach')
  const { aiShouldBuy, aiBuildPicks, aiAuctionBid } = await import('../lib/ai')
  const { mustRaiseFunds, fundingPlan } = await import('@agropoly/game-engine')

  const seen: Record<string, number> = {}
  let shorts = 0, causes = 0, decisions = 0

  for (let n = 0; n < 40; n++) {
    useGameStore.getState().initGame([
      { name: 'Ana', tokenId: 'maiz', isAI: false, difficulty: 'easy' },
      { name: 'Chepe', tokenId: 'cafe', isAI: true, difficulty: 'hard' },
      { name: 'Meche', tokenId: 'vaca', isAI: true, difficulty: 'expert' },
    ], true, 30)
    const stop = watchGame('solo')
    const shown: Array<{ kind: string; round: number }> = []
    let paid = 0
    const unsub = useLearningStore.subscribe((s, old) => {
      if (s.adviceSeq !== old.adviceSeq) {
        shown.push({ kind: s.advice!.kind, round: useGameStore.getState().game!.round! })
        expect(s.advice!.text).not.toMatch(/undefined|NaN|ƒ-|ƒ0\b.*te quedan/)
      }
    })

    for (let steps = 0; steps < 50_000; steps++) {
      const st = useGameStore.getState()
      const game = st.game!
      if (st.pending === 'game_over') break
      const player = game.players[game.currentPlayerIndex]!
      const me = player.id === 'p0'
      const space = game.board[player.position]!
      if (st.pending === 'auction') {
        const a = st.auction!
        const bidder = game.players.find(p => p.id === a.currentBidderId)!
        const bid = aiAuctionBid(bidder, game.board[a.spaceId]!, a.currentBid, game.board)
        if (bid !== null) st.placeBid(bid); else st.passAuction()
        continue
      }
      switch (st.pending) {
        case 'roll': st.rollDice(); break
        case 'buy':
          if (me ? player.balance >= space.price : aiShouldBuy(player, space, game.board)) st.confirmBuy(); else st.skipBuy()
          break
        case 'pay_rent': case 'pay_tax': case 'pay_debt': {
          if (mustRaiseFunds(player.id, player.balance, game.board, st.pendingAmount)) {
            for (const step of fundingPlan(player.id, player.balance, game.board, st.pendingAmount)) {
              if (step.type === 'sell') st.sellBuilding(step.spaceId); else st.mortgage(step.spaceId)
            }
          }
          if (st.pending === 'pay_rent') st.confirmRent()
          else if (st.pending === 'pay_tax') st.confirmTax()
          else st.confirmDebt()
          if (me && !useGameStore.getState().game!.players[0]!.bankrupt) paid += st.pendingAmount
          break
        }
        case 'cosecha': case 'riesgo': st.drawCard(); break
        case 'apply_card': st.applyCard(); break
        case 'jail_choice': st.rollForJail(); break
        case 'end': {
          for (let k = 0; k < 20; k++) {
            const cur = useGameStore.getState().game!
            const picks = aiBuildPicks(cur.players[cur.currentPlayerIndex]!, cur.board, cur.players)
            if (!picks.length) break
            st.build(picks[0]!)
          }
          st.endTurn()
          break
        }
      }
    }
    stop(); unsub()

    const { diary } = useLearningStore.getState()
    const final = useGameStore.getState().game!
    // Todo lo que pagó por renta, impuesto o deuda quedó anotado
    const billed = diary.reduce((sum, e) => sum + (e.type === 'bill' && e.reason !== 'card' ? e.amount : 0), 0)
    const debts = diary.reduce((sum, e) => sum + (e.type === 'bill' && e.reason === 'card' ? e.amount : 0), 0)
    expect(billed).toBeLessThanOrEqual(paid)
    expect(billed + debts).toBeGreaterThanOrEqual(paid)
    // Y si quebró, es lo último que dice el diario
    expect(diary.some(e => e.type === 'bankrupt')).toBe(final.players[0]!.bankrupt)

    // Cada tipo de aviso una vez (el de quedarse sin dinero, dos) y espaciados
    const times = (k: string) => shown.filter(s => s.kind === k).length
    for (const { kind } of shown) {
      expect(times(kind)).toBeLessThanOrEqual(kind === 'short_on_cash' ? 2 : 1)
      seen[kind] = (seen[kind] ?? 0) + 1
    }
    shown.forEach((s, i) => {
      if (i > 0 && s.kind !== 'short_on_cash') expect(s.round - shown[i - 1]!.round).toBeGreaterThanOrEqual(ROUNDS_BETWEEN)
    })

    const report = buildReport(diary, final.board)
    expect(report.decisions.length).toBeLessThanOrEqual(3)
    expect(report.habits).toHaveLength(5)
    for (const d of report.decisions) expect(d.text).not.toMatch(/undefined|NaN|ƒ-/)
    decisions += report.decisions.length
    for (const e of diary) if (e.type === 'short') { shorts++; if (e.cause) causes++ }
  }

  // Quien gasta todo tiene que encontrarse con la consecuencia, y el juego tiene que explicársela
  expect(shorts).toBeGreaterThan(10)
  expect(causes).toBeGreaterThan(3)
  expect(decisions).toBeGreaterThan(40)
  expect(Object.keys(seen).length).toBeGreaterThanOrEqual(5)
}, 120_000)
