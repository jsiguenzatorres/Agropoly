// Cuánto se recibe o se paga con la tarjeta que está en juego (con el clima ya aplicado).

import { useActiveCurrentIdx, useActiveGame } from '../../store/GameModeContext'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { cardAnnouncement, cardMoney, viewerId } from '../../lib/announcements'
import type { Card } from '@agropoly/game-engine'

export function CardMoneyLine({ card, mode, large }: { card: Card; mode: 'solo' | 'multi'; large?: boolean }) {
  const game = useActiveGame()
  const index = useActiveCurrentIdx()
  const mySessionId = useMultiplayerStore(s => s.mySessionId)
  const player = game?.players[index]
  const money = game && player ? cardMoney(card, game, index) : null
  if (!game || !player || !money) return null
  const notice = cardAnnouncement(money, card.title, player, viewerId(game.players, mode, mySessionId))
  return (
    <div className="text-center" data-testid="card-money">
      <span
        className={`inline-block rounded-full font-bold text-white ${large ? 'text-xl px-6 py-2 shadow-2xl' : 'text-sm px-3 py-1 mt-2'}`}
        style={{ background: money.amount > 0 ? '#1B6B2F' : money.amount < 0 ? '#8A2525' : '#0E2F52' }}
      >
        {notice.icon} {notice.title}
      </span>
      {money.note && <p className={`mt-1 text-white/80 ${large ? 'text-sm' : 'text-xs'}`}>{money.note}</p>}
    </div>
  )
}
