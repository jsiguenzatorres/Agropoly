// Prueba de regresión: partidas completas IA vs IA con el store real, sin red.
// Atrapa (1) partidas que quedan congeladas (p. ej. mazo de cartas agotado) y
// (2) estados inconsistentes (quebrados con propiedades, edificios fuera de rango).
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
console.warn = () => {}    // analytics avisa en cada reintento sin red
console.error = () => {}

const MAX_STEPS = 100_000   // una partida normal usa ~1.000; si llega aquí está congelada

test('30 partidas completas IA vs IA terminan y mantienen el estado consistente', async () => {
  const { useGameStore } = await import('./gameStore')
  const { aiShouldBuy, aiBuildPicks, aiAuctionBid, aiUnmortgagePicks } = await import('../lib/ai')
  const { mustRaiseFunds, fundingPlan, raisableCash } = await import('@agropoly/game-engine')
  const diffs = ['easy', 'hard', 'expert'] as const
  const tokens = ['mazorca', 'cafetal', 'vaca', 'tractor'] as const
  const problems: string[] = []

  for (let n = 0; n < 30; n++) {
    const count = 2 + (n % 3)
    const setups = Array.from({ length: count }, (_, i) => ({
      name: `IA${i}`, tokenId: tokens[i], isAI: true, difficulty: diffs[(n + i) % 3],
    }))
    useGameStore.getState().initGame(setups as never, n % 2 === 0)

    let steps = 0
    while (steps++ < MAX_STEPS) {
      const st = useGameStore.getState()
      const game = st.game!
      if (st.pending === 'game_over') break
      const player = game.players[game.currentPlayerIndex]
      const space = game.board[player.position]

      if (st.pending === 'auction') {
        const a = st.auction!
        const bidder = game.players.find(p => p.id === a.currentBidderId)!
        const bid = aiAuctionBid(bidder, game.board[a.spaceId], a.currentBid, game.board)
        if (bid !== null) st.placeBid(bid); else st.passAuction()
        continue
      }
      switch (st.pending) {
        case 'roll': st.rollDice(); break
        case 'buy': if (space && aiShouldBuy(player, space, game.board)) st.confirmBuy(); else st.skipBuy(); break
        case 'pay_rent': case 'pay_tax': case 'pay_debt': {
          if (mustRaiseFunds(player.id, player.balance, game.board, st.pendingAmount)) {
            for (const step of fundingPlan(player.id, player.balance, game.board, st.pendingAmount)) {
              if (step.type === 'sell') useGameStore.getState().sellBuilding(step.spaceId)
              else useGameStore.getState().mortgage(step.spaceId)
            }
          }
          const ready = useGameStore.getState()
          const me = ready.game!.players[ready.game!.currentPlayerIndex]
          // Nadie quiebra si vendiendo o hipotecando le alcanzaba
          const couldPay = me.balance + raisableCash(me.id, ready.game!.board) >= ready.pendingAmount
          if (ready.pending === 'pay_rent') ready.confirmRent()
          else if (ready.pending === 'pay_tax') ready.confirmTax()
          else ready.confirmDebt()
          if (couldPay && useGameStore.getState().game!.players.find(p => p.id === me.id)!.bankrupt) {
            problems.push(`partida ${n}: ${me.name} quebró aunque podía pagar`)
          }
          break
        }
        case 'cosecha': case 'riesgo': st.drawCard(); break
        case 'apply_card': st.applyCard(); break
        case 'jail_choice': if (player.jailFreeCards > 0) st.useJailFreeCard(); else st.rollForJail(); break
        case 'end': {
          aiUnmortgagePicks(player, game.board).forEach(id => useGameStore.getState().unmortgage(id))
          for (let k = 0; k < 20; k++) {
            const cur = useGameStore.getState().game!
            const picks = aiBuildPicks(cur.players[cur.currentPlayerIndex], cur.board, cur.players)
            if (!picks.length) break
            useGameStore.getState().build(picks[0])
          }
          useGameStore.getState().endTurn()
          break
        }
        default: throw new Error(`estado desconocido: ${st.pending}`)
      }

      const gm = useGameStore.getState().game!
      for (const p of gm.players) {
        if (!Number.isFinite(p.balance)) problems.push(`partida ${n}: saldo no finito (${p.name})`)
        if (p.bankrupt && gm.board.some(s => s.ownerId === p.id)) problems.push(`partida ${n}: ${p.name} está quebrado pero conserva propiedades`)
      }
      for (const s of gm.board) {
        if ((s.buildings ?? 0) < 0 || (s.buildings ?? 0) > 5) problems.push(`partida ${n}: edificios fuera de rango en casilla ${s.id}`)
        if (s.mortgaged && !s.ownerId) problems.push(`partida ${n}: casilla ${s.id} hipotecada sin dueño`)
      }
      if (problems.length) break
    }
    if (useGameStore.getState().pending !== 'game_over' && !problems.length) problems.push(`partida ${n}: no terminó en ${MAX_STEPS} pasos (congelada)`)
    if (problems.length) break
  }
  expect(problems).toEqual([])
}, 120_000)
