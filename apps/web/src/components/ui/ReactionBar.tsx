import { useEffect, useState } from 'react'
import { REACTIONS, REACTION_LABELS, REACTION_COOLDOWN_MS } from '../../lib/mp-logic'
import { useMultiplayerStore } from '../../store/multiplayerStore'

/** Cuatro reacciones de un toque: lista cerrada, sin texto libre. */
export function ReactionBar() {
  const sendReact   = useMultiplayerStore(s => s.sendReact)
  const isSpectator = useMultiplayerStore(s => s.isSpectator)
  const [cool, setCool] = useState(false)

  useEffect(() => {
    if (!cool) return
    const id = setTimeout(() => setCool(false), REACTION_COOLDOWN_MS)
    return () => clearTimeout(id)
  }, [cool])

  if (isSpectator) return null
  return (
    <div
      data-testid="reaction-bar"
      className="fixed z-30 flex gap-1 glass-card px-1.5 py-1 right-2 top-11 sm:top-14 sm:right-32"
      style={{ opacity: cool ? 0.6 : 1 }}
    >
      {REACTIONS.map(e => (
        <button
          key={e}
          type="button"
          disabled={cool}
          aria-label={`Reaccionar: ${REACTION_LABELS[e]}`}
          onClick={() => { sendReact(e); setCool(true) }}
          className="text-lg w-8 h-8 rounded-lg hover:bg-white/10 active:scale-90 transition-transform"
        >
          {e}
        </button>
      ))}
    </div>
  )
}
