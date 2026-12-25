// Aviso grande y narrado de cada movimiento de dinero: rentas, tarjetas, impuestos y el alivio de
// caer en lo propio. Espera a que terminen los dados y el recorrido, y la computadora lo espera a él.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useActiveGame, useActiveGameId } from '../../store/GameModeContext'
import { useGameStore } from '../../store/gameStore'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { usePresentationStore } from '../../store/presentationStore'
import { useTravelStore } from '../../store/travelStore'
import { speakLine, stopLine } from '../../lib/voice-player'
import {
  cardAnnouncement, cardMoney, isLastRound, landingAnnouncement, lastRoundAnnouncement, taxAnnouncement, viewerId,
  type Announcement, type CardMoney, type Tone,
} from '../../lib/announcements'

const BUSY_KEY = 'announce'
const MAX_QUEUE = 3
const readingTime = (text: string) => Math.min(10_000, Math.max(3500, 1500 + text.length * 70))

const TONE: Record<Tone, { bg: string; border: string }> = {
  good:   { bg: '#1B6B2F', border: '#7ED957' },
  bad:    { bg: '#7A2323', border: '#FF8A75' },
  relief: { bg: '#0B5563', border: '#6FE3F0' },
  info:   { bg: '#0E2F52', border: '#F5C518' },
}

interface Seen {
  gameId: number
  positions: Record<string, number>
  pending: string
  lastRound: boolean
  card: { money: CardMoney; title: string; playerId: string } | null
}

export function TurnAnnouncer({ mode }: { mode: 'solo' | 'multi' }) {
  const game = useActiveGame()
  const gameId = useActiveGameId()
  const soloPending = useGameStore(s => s.pending)
  const soloCard = useGameStore(s => s.pendingCard)
  const soloAmount = useGameStore(s => s.pendingAmount)
  const multiPending = useMultiplayerStore(s => s.pending)
  const multiCard = useMultiplayerStore(s => s.pendingCard)
  const multiAmount = useMultiplayerStore(s => s.pendingAmount)
  const mySessionId = useMultiplayerStore(s => s.mySessionId)
  const pending = mode === 'multi' ? multiPending : soloPending
  const pendingCard = mode === 'multi' ? multiCard : soloCard
  const pendingAmount = mode === 'multi' ? multiAmount : soloAmount

  const setBusy = usePresentationStore(s => s.setBusy)
  const [line, setLine] = useState<Announcement | null>(null)
  const queue = useRef<Announcement[]>([])
  const speaking = useRef(false)
  const timer = useRef<number>()
  const seen = useRef<Seen | null>(null)

  const pump = useCallback(function next() {
    window.clearTimeout(timer.current)
    if (queue.current.length === 0) {
      speaking.current = false
      setLine(null)
      setBusy(BUSY_KEY, false)
      return
    }
    const screen = usePresentationStore.getState()
    const occupied = screen.cardOpen || screen.busy.some(k => k !== BUSY_KEY) || useTravelStore.getState().active
    if (occupied) { timer.current = window.setTimeout(next, 250); return }
    const item = queue.current.shift()!
    speaking.current = true
    setBusy(BUSY_KEY, true)
    setLine(item)
    void speakLine(item.narrator, item.spoken, { mascot: item.narrator })
    timer.current = window.setTimeout(next, readingTime(item.spoken))
  }, [setBusy])

  const positionsKey = game?.players.map(p => p.position).join(',')

  useEffect(() => {
    if (!game) { seen.current = null; return }
    const before = seen.current
    const mover = game.players[game.currentPlayerIndex]
    const money = pending === 'apply_card' && pendingCard ? cardMoney(pendingCard, game, game.currentPlayerIndex) : null
    seen.current = {
      gameId,
      positions: Object.fromEntries(game.players.map(p => [p.id, p.position])),
      pending,
      lastRound: isLastRound(game),
      card: money && pendingCard && mover ? { money, title: pendingCard.title, playerId: mover.id } : null,
    }
    if (!before || before.gameId !== gameId) {
      queue.current = []
      stopLine()
      pump()
      return
    }

    const youId = viewerId(game.players, mode, mySessionId)
    const found: Array<Announcement | null> = []
    const land = (playerId: string) => {
      const player = game.players.find(p => p.id === playerId)
      const space = player && game.board[player.position]
      if (player && space) found.push(landingAnnouncement(space, player, game.players, { youId, pending, pendingAmount }))
    }

    if (before.card && pending !== 'apply_card') {
      const player = game.players.find(p => p.id === before.card!.playerId)
      if (player) found.push(cardAnnouncement(before.card.money, before.card.title, player, youId))
    }
    if (pending === 'pay_rent' && before.pending !== 'pay_rent' && mover) {
      land(mover.id)
    } else if (pending !== 'pay_rent' && before.pending !== 'apply_card') {
      // Caer en lo propio o en algo hipotecado: solo por tirada, no por una tarjeta que mueve la ficha
      game.players.filter(p => before.positions[p.id] !== undefined && before.positions[p.id] !== p.position)
        .forEach(p => land(p.id))
    }
    if (pending === 'pay_tax' && before.pending !== 'pay_tax' && mover) {
      found.push(taxAnnouncement(mover, pendingAmount, youId))
    }

    if (!before.lastRound && isLastRound(game) && pending !== 'game_over') found.push(lastRoundAnnouncement())

    const fresh = found.filter((a): a is Announcement => a !== null)
    if (fresh.length === 0) return
    queue.current = [...queue.current, ...fresh].slice(-MAX_QUEUE)
    setBusy(BUSY_KEY, true)   // desde ya: ni la computadora ni los personajes se adelantan
    if (!speaking.current) {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(pump, 350)
    }
  }, [positionsKey, pending, gameId, game?.round]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    queue.current = []
    speaking.current = false
    seen.current = null
    setBusy(BUSY_KEY, false)
  }, [setBusy])

  if (!line) return null
  const tone = TONE[line.tone]
  return (
    <button
      type="button"
      data-testid="turn-announcement"
      onClick={() => { stopLine(); pump() }}
      className="fixed left-1/2 -translate-x-1/2 top-24 sm:top-4 z-[65] w-[min(92vw,26rem)] rounded-2xl border-2 px-4 py-3 text-left text-white shadow-2xl"
      style={{ background: tone.bg, borderColor: tone.border }}
    >
      <span className="flex items-center gap-3">
        <span className="text-3xl shrink-0">{line.icon}</span>
        <span className="min-w-0">
          <span className="block font-display font-bold text-lg leading-tight">{line.title}</span>
          <span className="block text-sm leading-snug text-white/85">{line.detail}</span>
          {line.quote && (
            <span className="block mt-1.5 pt-1 border-t border-white/20 text-xs italic text-white/80">
              “{line.quote.text}” <span className="not-italic font-bold">{line.quote.who}</span>
            </span>
          )}
        </span>
      </span>
    </button>
  )
}
