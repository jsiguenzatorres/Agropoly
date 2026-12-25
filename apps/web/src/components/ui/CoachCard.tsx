// Maicita pregunta en el momento justo. No tapa los botones ni detiene la partida: si es sobre una
// decisión, se queda hasta que se decida; si comenta algo que ya pasó, se va sola.

import { useEffect, useState } from 'react'
import { HABITS } from '../../lib/habits'
import { speakLine, stopLine } from '../../lib/voice-player'
import { useGameStore } from '../../store/gameStore'
import { useLearningStore } from '../../store/learningStore'
import { watchGame } from '../../store/learningWatch'
import { isScreenBusy, usePresentationStore } from '../../store/presentationStore'
import { MaicitaSVG } from './MascotOverlay'

const readingTime = (text: string) => Math.min(14_000, Math.max(7000, 2500 + text.length * 70))

const screenFree = () =>
  !isScreenBusy() && !usePresentationStore.getState().cardOpen && !useGameStore.getState().pendingQuiz

export function CoachCard({ mode }: { mode: 'solo' | 'multi' }) {
  useEffect(() => watchGame(mode), [mode])

  const advice = useLearningStore(s => s.advice)
  const seq = useLearningStore(s => s.adviceSeq)
  const dismiss = useLearningStore(s => s.dismissAdvice)
  const setCoachOpen = usePresentationStore(s => s.setCoachOpen)
  const [readySeq, setReadySeq] = useState(0)
  // La puja se comenta dentro de la subasta, que ocupa toda la pantalla
  const waiting = !!advice && advice.kind !== 'overbid'

  // Espera a que terminen los dados, el recorrido y los avisos
  useEffect(() => {
    if (!waiting) return
    const t = window.setInterval(() => { if (screenFree()) { window.clearInterval(t); setReadySeq(seq) } }, 250)
    return () => window.clearInterval(t)
  }, [waiting, seq])

  const shown = waiting && readySeq === seq ? advice : null

  useEffect(() => {
    if (!shown) return
    setCoachOpen(true)
    void speakLine('maicita', shown.text, { mascot: 'maicita' })
    const t = shown.when === 'after' ? window.setTimeout(dismiss, readingTime(shown.text)) : undefined
    return () => { window.clearTimeout(t); stopLine(); setCoachOpen(false) }
  }, [shown, dismiss, setCoachOpen])

  if (!shown) return null
  const habit = HABITS[shown.habit]
  const praise = shown.tone === 'praise'

  return (
    <div
      role="status" data-testid="coach-card"
      className={`fixed z-[62] left-2 right-2 top-[10.5rem] sm:top-[40%] sm:right-auto sm:left-3 sm:w-[20rem] xl:top-auto xl:bottom-4 xl:w-[25rem]
        flex items-end gap-2 rounded-2xl border-2 p-3 shadow-2xl motion-safe:animate-fade-in-up ${
        praise ? 'bg-[#14532d] border-[#7ED957]' : 'bg-[#12351c] border-bfa-gold-500'
      }`}
    >
      <div className="shrink-0 overflow-hidden" style={{ width: 62, height: 98 }} aria-hidden>
        <div style={{ transform: 'scale(0.62)', transformOrigin: 'top left' }}>
          <MaicitaSVG mood={praise ? 'excited' : 'neutral'} />
        </div>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <p className="text-[11px] font-mono text-bfa-gold-500">{habit.icon} {habit.name}</p>
        <p className="text-sm text-bfa-cream leading-snug">{shown.text}</p>
        <div className="flex items-end justify-between gap-2">
          <p className="text-[11px] italic text-bfa-cream/70 leading-tight">“{habit.rule}”</p>
          <button
            type="button" onClick={dismiss}
            className="shrink-0 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-[11px] text-bfa-cream"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  )
}

/** El mismo consejo, dentro de la subasta. Sin voz: el que habla ahí es el subastador. */
export function AuctionCoach() {
  const text = useLearningStore(s => s.advice?.kind === 'overbid' ? s.advice.text : null)
  if (!text) return null
  return (
    <p
      role="status" data-testid="coach-auction"
      className="mb-2 rounded-xl border border-bfa-gold-500 bg-[#12351c] px-3 py-2 text-xs text-bfa-cream leading-snug"
    >
      {HABITS.planear.icon} <strong className="text-bfa-gold-500">Maicita:</strong> {text}
    </p>
  )
}
