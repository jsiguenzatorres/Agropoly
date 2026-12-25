import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMultiplayerStore } from '../store/multiplayerStore'
import { ReconnectBanner } from '../components/ui/MultiStatus'
import { extractRoomRef, isRoomCode, roomShareUrl, whatsappShareLink } from '../lib/mp-logic'
import { copyText } from '../lib/clipboard'
import { KnowledgeCheck } from '../components/ui/KnowledgeCheck'
import { useLearningStore } from '../store/learningStore'

export function Component() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const game        = useMultiplayerStore(s => s.game)
  const phase       = useMultiplayerStore(s => s.phase)
  const isHost      = useMultiplayerStore(s => s.isHost)
  const connected   = useMultiplayerStore(s => s.connected)
  const startGame   = useMultiplayerStore(s => s.startGame)
  const disconnect  = useMultiplayerStore(s => s.disconnect)
  const roomCode    = useMultiplayerStore(s => s.roomCode)
  const turnSeconds = useMultiplayerStore(s => s.turnSeconds)
  const chatMode    = useMultiplayerStore(s => s.chatMode)
  const turnLimit   = useMultiplayerStore(s => s.turnLimit)
  const mySessionId = useMultiplayerStore(s => s.mySessionId)
  const person      = useLearningStore(s => s.person)
  const asked       = useLearningStore(s => s.asked)
  const saveBefore  = useLearningStore(s => s.saveBefore)
  const [checking, setChecking] = useState(false)
  const [copied, setCopied] = useState(false)
  const [manualLink, setManualLink] = useState('')   // si el navegador no deja copiar

  useEffect(() => {
    if (connected) return
    // Enlace compartido (/room/K7P2) abierto sin estar dentro: ir al lobby con el código ya puesto.
    const ref = extractRoomRef(roomId ?? '')
    navigate(isRoomCode(ref) ? `/lobby?code=${ref}` : '/lobby', { replace: true })
  }, [connected, navigate, roomId])

  useEffect(() => {
    if (phase !== 'waiting') navigate('/game?mode=multi', { replace: true })
  }, [phase, navigate])

  if (!connected) return null

  const players = game?.players ?? []
  const code = roomCode || roomId || ''
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const canStart = isHost && players.length >= 2
  const myName = players.find(p => p.id === mySessionId)?.name
  const offerCheck = !!game?.educationalMode && !!myName && !(asked && person === myName)

  return (
    <div className="min-h-screen bg-bfa-dark flex flex-col items-center justify-center p-6">
      <ReconnectBanner />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(46,139,74,0.2)_0%,transparent_70%)]" />

      <div className="relative z-10 w-full max-w-md glass-card p-8 flex flex-col gap-6">
        <div>
          <p className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">Sala</p>
          <p data-testid="room-code" className="font-display font-bold text-4xl text-bfa-gold-500 tracking-[0.3em] select-all">{code}</p>
          <p className="text-xs text-bfa-cream/40 mt-1">Comparte este código con tus amigos</p>
          <div className="flex gap-2 mt-3">
            <a
              href={whatsappShareLink(origin, code)} target="_blank" rel="noopener noreferrer"
              data-testid="share-whatsapp"
              className="btn-secondary text-xs flex-1 text-center"
            >💬 WhatsApp</a>
            <button
              type="button" data-testid="share-copy"
              className="btn-secondary text-xs flex-1"
              onClick={async () => {
                const url = roomShareUrl(origin, code)
                if (await copyText(url)) {
                  setManualLink(''); setCopied(true); setTimeout(() => setCopied(false), 1800)
                } else {
                  setManualLink(url)
                }
              }}
            >{copied ? '✓ Copiado' : '🔗 Copiar enlace'}</button>
          </div>
          {manualLink && (
            <input
              readOnly value={manualLink} onFocus={e => e.currentTarget.select()} autoFocus
              aria-label="Enlace de la sala para copiar a mano"
              className="mt-2 w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-bfa-cream font-mono"
            />
          )}
          <p className="text-[10px] text-bfa-cream/35 mt-2">
            {turnSeconds > 0 ? `⏱ ${turnSeconds} s por turno` : '⏱ Sin límite de tiempo'} · {chatMode === 'reactions' ? '💬 solo reacciones' : '💬 chat libre'}
            {turnLimit > 0 && ` · 🏁 ${turnLimit} turnos por jugador`}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">
            Jugadores ({players.length})
          </p>
          <div className="flex flex-col gap-2">
            {players.map(p => (
              <div key={p.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
                <span className="font-mono text-bfa-gold-500 font-bold flex-1 truncate">{p.name}</span>
                <span className="text-xs text-bfa-cream/40 font-mono">{p.tokenId}</span>
                {p.id === game?.players[0].id && (
                  <span className="text-[9px] font-mono tracking-wider text-bfa-green-500 px-1.5 py-0.5 rounded bg-bfa-green-500/10">
                    HOST
                  </span>
                )}
              </div>
            ))}
            {players.length < 2 && (
              <p className="text-xs text-bfa-cream/30 italic text-center mt-2">
                Esperando al menos un jugador más…
              </p>
            )}
          </div>
        </div>

        {offerCheck && (
          <button type="button" onClick={() => setChecking(true)} className="btn-secondary text-sm" data-testid="open-before-check">
            🧠 Mientras esperás: 5 preguntas
          </button>
        )}
        {checking && myName && (
          <KnowledgeCheck
            moment="before"
            onAnswered={answers => saveBefore(myName, answers)}
            onClose={() => setChecking(false)}
          />
        )}

        {isHost ? (
          <button onClick={startGame} disabled={!canStart} className="btn-gold mt-2">
            🎲 Iniciar Partida
          </button>
        ) : (
          <p className="text-center text-bfa-cream/40 text-sm font-mono">
            Esperando al host…
          </p>
        )}

        <button
          onClick={() => { disconnect(); navigate('/lobby') }}
          className="btn-secondary text-sm"
        >
          Salir
        </button>
      </div>
    </div>
  )
}
