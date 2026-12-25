import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { TURN_LIMITS } from '@agropoly/game-engine'
import { type TokenId } from '../lib/design-tokens'
import { TokenIcon } from '../components/ui/TokenIcon'
import { useGameStore, type PlayerSetup } from '../store/gameStore'
import { useMultiplayerStore } from '../store/multiplayerStore'
import { createRoom, joinRoomByCode, readReconnectToken } from '../lib/colyseus'
import { extractRoomRef, TURN_OPTIONS, type ChatMode } from '../lib/mp-logic'
import { shouldOfferTutorial, markTutorialOffered } from '../lib/stats'
import { TutorialModal } from '../components/ui/TutorialModal'

const TOKENS: { id: TokenId; label: string }[] = [
  { id: 'maiz',    label: 'La Mazorca' },
  { id: 'cafe',    label: 'El Cafetal' },
  { id: 'vaca',    label: 'La Vaca'    },
  { id: 'tractor', label: 'El Tractor' },
  { id: 'milpa',   label: 'La Milpa'   },
  { id: 'pez',     label: 'El Pez'     },
  { id: 'verduras', label: 'Las Verduras' },
  { id: 'cerdo',   label: 'El Cerdito' },
  { id: 'ternero', label: 'El Ternerito' },
  { id: 'ternera', label: 'La Ternerita' },
]

// Distintos de los narradores, para que no se confunda quién juega con quién habla
const AI_NAMES = ['Chepe', 'Lupita', 'Toño', 'Meche', 'Neto']
const AI_TOKENS: TokenId[] = ['cafe', 'vaca', 'tractor', 'milpa', 'pez', 'verduras', 'cerdo', 'ternero', 'ternera']

type Mode = 'solo' | 'multi'

export function Component() {
  const navigate = useNavigate()
  const initGame = useGameStore(s => s.initGame)
  const setMpRoom = useMultiplayerStore(s => s.setRoom)
  const resumeMp  = useMultiplayerStore(s => s.resume)
  const [params]  = useSearchParams()
  const codeFromUrl = extractRoomRef(params.get('code') ?? '')

  const [mode, setMode]       = useState<Mode>(codeFromUrl ? 'multi' : 'solo')
  const [name, setName]       = useState('')
  const [token, setToken]     = useState<TokenId>('maiz')
  const [aiCount, setAiCount] = useState(2)
  const [eduMode, setEduMode] = useState(true)
  const [roomCode, setRoomCode] = useState(codeFromUrl)
  const [turnSeconds, setTurnSeconds] = useState(0)
  const [turnLimit, setTurnLimit] = useState(0)
  const [chatMode, setChatMode] = useState<ChatMode>('free')
  const [resuming, setResuming] = useState(() => !!readReconnectToken())
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showTutorial, setShowTutorial] = useState(false)

  // Si la pestaña tenía una partida multijugador en curso (recarga o corte), volver a ella.
  useEffect(() => {
    if (!resuming) return
    let alive = true
    resumeMp().then(ok => {
      if (!alive) return
      // La sala decide: se queda en espera o pasa sola a la partida
      const roomId = useMultiplayerStore.getState().room?.roomId
      if (ok && roomId) navigate(`/room/${roomId}`, { replace: true })
      else setResuming(false)
    })
    return () => { alive = false }
  }, [resuming, resumeMp, navigate])

  // Offer the tutorial automatically after the user has lost 3 games in a row
  useEffect(() => {
    if (shouldOfferTutorial()) {
      setShowTutorial(true)
      markTutorialOffered()
    }
  }, [])

  function handleStartSolo() {
    const humanSetup: PlayerSetup = { name: name.trim(), tokenId: token, isAI: false, difficulty: 'easy' }
    const usedTokens = new Set([token])
    // Mix of difficulties for variety: rotate easy → hard → expert across AI slots
    const difficulties: Array<'easy' | 'hard' | 'expert'> = ['easy', 'hard', 'expert']
    const aiSetups: PlayerSetup[] = Array.from({ length: aiCount }, (_, i) => {
      const aiToken = AI_TOKENS.find(t => !usedTokens.has(t)) ?? AI_TOKENS[i % AI_TOKENS.length]
      usedTokens.add(aiToken)
      return {
        name: AI_NAMES[i] ?? `IA ${i + 1}`,
        tokenId: aiToken,
        isAI: true,
        difficulty: difficulties[i % difficulties.length],
      }
    })
    initGame([humanSetup, ...aiSetups], eduMode, turnLimit)
    navigate('/game')
  }

  async function handleCreateRoom() {
    setError(null); setConnecting(true)
    try {
      const room = await createRoom({
        name: name.trim(), tokenId: token, educationalMode: eduMode, turnSeconds, chatMode, turnLimit,
      })
      setMpRoom(room)
      navigate(`/room/${room.roomId}`)
    } catch (e) {
      setError((e as Error).message ?? 'No se pudo crear la sala')
    } finally {
      setConnecting(false)
    }
  }

  async function handleJoinRoom(asSpectator = false) {
    setError(null); setConnecting(true)
    try {
      const room = await joinRoomByCode(extractRoomRef(roomCode), {
        name: name.trim(), tokenId: token, spectator: asSpectator,
      })
      setMpRoom(room, { spectator: asSpectator })
      navigate(asSpectator ? `/game?mode=multi` : `/room/${room.roomId}`)
    } catch (e) {
      setError((e as Error).message ?? 'No se pudo unir a la sala')
    } finally {
      setConnecting(false)
    }
  }

  const canSubmit = name.trim().length > 0 && !connecting

  if (resuming) {
    return (
      <div className="min-h-screen bg-bfa-dark flex items-center justify-center p-6">
        <p data-testid="resuming" className="text-bfa-gold-500 font-mono text-sm animate-pulse">
          📶 Volviendo a tu partida…
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bfa-dark flex flex-col items-center justify-center p-6">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(46,139,74,0.2)_0%,transparent_70%)]" />

      <div className="relative z-10 w-full max-w-md glass-card p-8 flex flex-col gap-6">
        <div className="flex items-center gap-3 -mb-1">
          <img src="/logo-bfa.png" alt="BFA" className="h-9 w-auto" style={{ filter: 'drop-shadow(0 2px 6px rgba(245,197,24,0.25))' }} />
          <h2 className="font-display font-bold text-2xl text-bfa-gold-500">Configurar Partida</h2>
        </div>

        {/* Tabs Solo / Multi */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/5">
          <button
            onClick={() => setMode('solo')}
            className={`py-2 rounded-lg text-sm font-mono tracking-wider transition-all ${
              mode === 'solo' ? 'bg-bfa-green-500 text-white' : 'text-bfa-cream/50 hover:text-bfa-cream/80'
            }`}
          >
            🎮 SOLO
          </button>
          <button
            onClick={() => setMode('multi')}
            className={`py-2 rounded-lg text-sm font-mono tracking-wider transition-all ${
              mode === 'multi' ? 'bg-bfa-green-500 text-white' : 'text-bfa-cream/50 hover:text-bfa-cream/80'
            }`}
          >
            🌐 MULTIJUGADOR
          </button>
        </div>

        {/* Nombre */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">Tu nombre</label>
          <input
            className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-bfa-cream placeholder:text-bfa-cream/30 outline-none focus:border-bfa-green-500/50"
            placeholder="Nombre del jugador"
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </div>

        {/* Token */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">Tu token</label>
          <div className="grid grid-cols-4 gap-2">
            {TOKENS.map(t => (
              <button
                key={t.id}
                onClick={() => setToken(t.id)}
                className={`flex flex-col items-center gap-1 p-3 rounded-xl border transition-all ${
                  token === t.id
                    ? 'border-bfa-green-500 bg-bfa-green-500/10'
                    : 'border-white/10 bg-white/3 hover:border-white/20'
                }`}
              >
                <TokenIcon id={t.id} size={44} hop={token === t.id} />
                <span className="text-[10px] text-bfa-cream/60">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {mode === 'solo' && (
          <div className="flex flex-col gap-2">
            <label className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">
              Jugadores IA: {aiCount}
            </label>
            <input
              type="range" min={1} max={5} value={aiCount}
              onChange={e => setAiCount(Number(e.target.value))}
              className="accent-bfa-green-500"
            />
            <p className="text-xs text-bfa-cream/30">{1 + aiCount} jugadores en total (1 humano + {aiCount} IA)</p>
          </div>
        )}

        {/* Modo educativo */}
        <button
          type="button" role="switch" aria-checked={eduMode}
          onClick={() => setEduMode(v => !v)}
          className="flex items-center gap-3 cursor-pointer w-fit text-left"
        >
          <div className={`w-10 h-6 rounded-full transition-colors ${eduMode ? 'bg-bfa-green-500' : 'bg-white/20'} relative`}>
            <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${eduMode ? 'left-5' : 'left-1'}`} />
          </div>
          <span className="text-sm text-bfa-cream/70">Modo Educativo BFA</span>
        </button>
        <p className="text-[10px] text-bfa-cream/50 -mt-4">
          Maicita te pregunta según tu jugada y al final ves qué decidiste.{' '}
          <Link to="/facilitador" className="underline text-bfa-gold-500">Hoja del facilitador</Link>
        </p>

        {/* Límite de turnos (opcional) */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">Límite de turnos</label>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Límite de turnos">
            {[0, ...TURN_LIMITS].map(n => (
              <button
                key={n} type="button" role="radio" aria-checked={turnLimit === n}
                onClick={() => setTurnLimit(n)}
                className={`py-1.5 rounded-lg text-[11px] font-mono border transition-all ${
                  turnLimit === n ? 'border-bfa-green-500 bg-bfa-green-500/10 text-bfa-cream'
                                  : 'border-white/10 text-bfa-cream/50'
                }`}
              >{n === 0 ? 'Sin límite' : n}</button>
            ))}
          </div>
          <p className="text-[10px] text-bfa-cream/35">
            {turnLimit === 0
              ? 'Se juega hasta llegar a ƒ5,000 de patrimonio o quedar en pie.'
              : `Cada jugador juega ${turnLimit} turnos; al terminar gana quien tenga más patrimonio.`}
          </p>
        </div>

        {mode === 'multi' && (
          <div className="flex flex-col gap-3 rounded-xl bg-white/5 border border-white/10 p-3">
            <p className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">Opciones de la sala (al crearla)</p>
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] text-bfa-cream/60">Tiempo por turno</label>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Tiempo por turno">
                {TURN_OPTIONS.map(o => (
                  <button
                    key={o.seconds} type="button" role="radio" aria-checked={turnSeconds === o.seconds}
                    onClick={() => setTurnSeconds(o.seconds)}
                    className={`py-1.5 rounded-lg text-[11px] font-mono border transition-all ${
                      turnSeconds === o.seconds ? 'border-bfa-green-500 bg-bfa-green-500/10 text-bfa-cream'
                                                : 'border-white/10 text-bfa-cream/50'
                    }`}
                  >{o.label}</button>
                ))}
              </div>
              <p className="text-[10px] text-bfa-cream/35">
                Si alguien se pasa del tiempo, el piloto avanza su turno (nunca compra por él).
              </p>
            </div>
            <button
              type="button" role="switch" aria-checked={chatMode === 'reactions'}
              onClick={() => setChatMode(m => m === 'reactions' ? 'free' : 'reactions')}
              className="flex items-center gap-3 cursor-pointer w-fit text-left"
            >
              <div className={`w-10 h-6 rounded-full transition-colors ${chatMode === 'reactions' ? 'bg-bfa-green-500' : 'bg-white/20'} relative`}>
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${chatMode === 'reactions' ? 'left-5' : 'left-1'}`} />
              </div>
              <span className="text-sm text-bfa-cream/70">Solo reacciones (sin chat de texto)</span>
            </button>
          </div>
        )}

        {error && (
          <p className="text-red-400 text-xs font-mono">{error}</p>
        )}

        {mode === 'solo' ? (
          <button className="btn-gold mt-2" disabled={!canSubmit} onClick={handleStartSolo}>
            Iniciar Partida ƒ1,500
          </button>
        ) : (
          <div className="flex flex-col gap-3 mt-2">
            <button className="btn-gold" disabled={!canSubmit} onClick={handleCreateRoom}>
              {connecting ? '…' : '✨ Crear Sala'}
            </button>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-xs text-bfa-cream/30 font-mono">o</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>
            <input
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-bfa-cream placeholder:text-bfa-cream/30 outline-none focus:border-bfa-green-500/50 font-mono tracking-wider text-center uppercase"
              placeholder="Código de sala (ej. K7P2QX)"
              maxLength={120}
              value={roomCode}
              onChange={e => setRoomCode(e.target.value)}
            />
            <button
              className="btn-secondary"
              disabled={!canSubmit || roomCode.trim().length === 0}
              onClick={() => handleJoinRoom(false)}
            >
              {connecting ? '…' : '🚪 Unirse a Sala'}
            </button>
            <button
              className="btn-secondary opacity-80 text-sm"
              disabled={!canSubmit || roomCode.trim().length === 0}
              onClick={() => handleJoinRoom(true)}
              title="Solo observar la partida (facilitadores BFA)"
            >
              {connecting ? '…' : '👁️ Espectador'}
            </button>
          </div>
        )}
      </div>
      {showTutorial && <TutorialModal onClose={() => setShowTutorial(false)} />}
    </div>
  )
}
