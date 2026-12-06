import { useEffect, useState } from 'react'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { secondsLeft, LOW_TIME_SECONDS } from '../../lib/mp-logic'

/** Cuenta regresiva del turno (solo si la sala tiene temporizador). */
export function TurnTimerChip() {
  const deadline = useMultiplayerStore(s => s.turnDeadline)
  const offset   = useMultiplayerStore(s => s.serverOffset)
  const phase    = useMultiplayerStore(s => s.phase)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!deadline) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [deadline])

  if (phase !== 'playing') return null
  const left = secondsLeft(deadline, now, offset)
  if (left === null) return null
  const low = left <= LOW_TIME_SECONDS
  return (
    <p
      role="timer"
      aria-label={`Quedan ${left} segundos`}
      data-testid="turn-timer"
      className={`font-mono text-xs px-2 py-0.5 rounded-full border ${
        low ? 'text-red-300 border-red-400/60 bg-red-500/10 animate-pulse'
            : 'text-bfa-cream/70 border-white/15 bg-white/5'
      }`}
    >
      ⏱ {left} s
    </p>
  )
}

/** Aviso cuando se perdió la conexión y se está volviendo a la partida. */
export function ReconnectBanner() {
  const reconnecting = useMultiplayerStore(s => s.reconnecting)
  if (!reconnecting) return null
  return (
    <div
      role="status"
      data-testid="reconnect-banner"
      className="fixed top-2 left-1/2 -translate-x-1/2 z-[80] glass-card px-4 py-2 text-xs font-mono text-bfa-gold-500 border border-bfa-gold-500/40"
    >
      📶 Se cortó la conexión… reconectando a tu partida
    </div>
  )
}

/** Aviso breve cuando el piloto automático jugó por alguien ausente o que se pasó del tiempo. */
export function AutopilotNote() {
  const note = useMultiplayerStore(s => s.autopilot)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!note) return
    setVisible(true)
    const id = setTimeout(() => setVisible(false), 3500)
    return () => clearTimeout(id)
  }, [note])

  if (!note || !visible) return null
  const text = note.reason === 'absent'
    ? `${note.playerName} está sin conexión: el piloto avanza su turno (sin comprar)`
    : `Se acabó el tiempo de ${note.playerName}: el piloto avanza su turno`
  return (
    <div
      role="status"
      data-testid="autopilot-note"
      className="fixed top-12 left-1/2 -translate-x-1/2 z-[75] glass-card px-3 py-1.5 text-[11px] font-mono text-bfa-cream/80 max-w-[92vw] text-center"
    >
      🤖 {text}
    </div>
  )
}
