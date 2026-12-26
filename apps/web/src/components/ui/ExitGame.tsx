import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useGameStore } from '../../store/gameStore'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { usePresentationStore } from '../../store/presentationStore'
import { LearningReport } from './LearningReport'

// Botón para salir de la partida y cierre para quien quiebra (que si no, solo se queda mirando).

export function ExitGame({ mode }: { mode: 'solo' | 'multi' }) {
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const [watching, setWatching] = useState(false)   // quebró y eligió seguir mirando

  const soloBankrupt = useGameStore(s => s.pending !== 'game_over' && !!s.game?.players.find(p => !p.isAI)?.bankrupt)
  const multiBankrupt = useMultiplayerStore(s => s.pending !== 'game_over' && !!s.game?.players.find(p => p.id === s.mySessionId)?.bankrupt)
  const bankrupt = mode === 'multi' ? multiBankrupt : soloBankrupt
  // El aviso de quiebra espera a que terminen los dados, la ficha y las tarjetas
  const animating = usePresentationStore(s => s.busy.some(k => k !== 'exit'))
  const showBankrupt = bankrupt && !watching && !animating && !asking
  // Quebrar es cuando más se aprende, y muchos se van sin ver el final: el cierre también sale aquí
  const soloEdu = useGameStore(s => !!s.game?.educationalMode)
  const multiEdu = useMultiplayerStore(s => !!s.game?.educationalMode)
  const withReport = showBankrupt && (mode === 'multi' ? multiEdu : soloEdu)

  useEffect(() => { if (!bankrupt) setWatching(false) }, [bankrupt])

  // Mientras se decide, la computadora espera
  const setBusy = usePresentationStore(s => s.setBusy)
  const open = asking || showBankrupt
  useEffect(() => { setBusy('exit', open, Infinity) }, [open, setBusy])
  useEffect(() => () => setBusy('exit', false), [setBusy])

  function leave() {
    setAsking(false)
    if (mode === 'multi') useMultiplayerStore.getState().disconnect()
    else useGameStore.getState().reset()
    navigate('/lobby', { replace: true })
  }

  return (
    <>
      <button
        type="button" data-testid="exit-game" onClick={() => setAsking(true)}
        className="glass-card px-2 py-0.5 text-[10px] font-mono text-bfa-cream/50 hover:text-bfa-cream"
      >
        🚪 Salir
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-6 bg-black/70 overflow-y-auto" role="dialog" aria-modal="true">
          <div className={`glass-card w-full ${withReport ? 'max-w-md' : 'max-w-xs'} my-auto p-5 flex flex-col gap-3 text-center`}>
            <p className="font-display text-bfa-gold-500 text-lg">
              {asking ? '¿Salir de la partida?' : '😔 Quebraste'}
            </p>
            <p className="text-bfa-cream/70 text-sm">
              {asking
                ? mode === 'multi'
                  ? 'Los demás siguen jugando y tus propiedades vuelven al Banco.'
                  : 'Se pierde el avance de esta partida.'
                : 'Tus propiedades cambiaron de manos. Podés quedarte a ver cómo termina o empezar otra.'}
            </p>
            {!asking && <p className="text-sm font-bold text-[#CFEFA0]">🌱 Tu semilla ya está sembrada: te espera en la próxima partida.</p>}
            {withReport && <LearningReport mode={mode} />}
            {asking ? (
              <>
                <button type="button" data-testid="exit-confirm" onClick={leave} className="btn-primary w-full">Sí, salir</button>
                <button type="button" onClick={() => setAsking(false)} className="btn-secondary w-full">Seguir jugando</button>
              </>
            ) : (
              <>
                <button type="button" onClick={leave} className="btn-gold w-full">🌱 Nueva partida</button>
                <button type="button" onClick={() => setWatching(true)} className="btn-secondary w-full">👀 Seguir mirando</button>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
