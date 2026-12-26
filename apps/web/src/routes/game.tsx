import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useGameStore } from '../store/gameStore'
import { useMultiplayerStore } from '../store/multiplayerStore'
import { GameModeProvider } from '../store/GameModeContext'
import { GameHUD } from '../components/ui/GameHUD'
import { MascotOverlay } from '../components/ui/MascotOverlay'
import { CoachCard } from '../components/ui/CoachCard'
import { KnowledgeCheck } from '../components/ui/KnowledgeCheck'
import { VictoryScreen } from '../components/ui/VictoryScreen'
import { QuizModal } from '../components/ui/QuizModal'
import { TradeIncomingModal, TradeWaitingModal } from '../components/ui/TradeModal'
import { AchievementToast } from '../components/ui/AchievementToast'
import { ChatPanel } from '../components/ui/ChatPanel'
import { ReconnectBanner, AutopilotNote } from '../components/ui/MultiStatus'
import { ToastStack } from '../components/ui/ToastStack'
import { LogPanel } from '../components/ui/LogPanel'
import { LightningFlash } from '../components/ui/LightningFlash'
import { CardRevealOverlay } from '../components/ui/CardRevealOverlay'
import { TileEffectFX } from '../components/ui/TileEffectFX'
import { PurchaseStamp } from '../components/ui/PurchaseStamp'
import { MoneyFlowLayer } from '../components/ui/MoneyFlowLayer'
import { PropertyInspector } from '../components/ui/PropertyInspector'
import { Celebrations } from '../components/ui/Celebrations'
import { ClimateDieRoll } from '../components/ui/ClimateDieRoll'
import { StoryIntro } from '../components/ui/StoryIntro'
import { DiceRoll3D } from '../components/ui/DiceRoll3D'
import { useScreenShake } from '../components/ui/useScreenShake'
import { useFxSettings } from '../lib/fx-settings'
import { startFpsProbe } from '../lib/fps-probe'
import { setMeasuredLow } from '../lib/device-tier'
import { track } from '../lib/analytics'
import { prefetchVoices } from '../lib/voice-player'
import { TravelCinematic } from '../components/ui/TravelCinematic'
import { SceneDirector } from '../components/ui/SceneDirector'
import { SeedCard } from '../components/ui/SeedCard'
import { AuctionStage } from '../components/ui/AuctionStage'
import { TurnAnnouncer } from '../components/ui/TurnAnnouncer'
import { usePresentationStore } from '../store/presentationStore'
import { useLearningStore } from '../store/learningStore'

const GameScene = lazy(() => import('../components/three/GameScene'))

function ActiveQuizModal() {
  const quiz    = useGameStore(s => s.pendingQuiz)
  const dismiss = useGameStore(s => s.dismissQuiz)
  if (!quiz) return null
  return <QuizModal quiz={quiz} onClose={dismiss} />
}

/** Preguntas del inicio, jugando solo. En línea se ofrecen en la sala de espera, para no gastar el turno. */
function BeforeCheck() {
  const name = useGameStore(s => s.game?.educationalMode ? s.game.players.find(p => !p.isAI)?.name : undefined)
  const asked = useLearningStore(s => s.asked)
  const saveBefore = useLearningStore(s => s.saveBefore)
  const setBusy = usePresentationStore(s => s.setBusy)
  const [open, setOpen] = useState(!asked)
  const show = open && !!name
  useEffect(() => { setBusy('check', show, Infinity); return () => setBusy('check', false) }, [show, setBusy])
  if (!show) return null
  return (
    <KnowledgeCheck
      moment="before"
      onAnswered={answers => saveBefore(name, answers)}
      onClose={() => { if (!useLearningStore.getState().asked) saveBefore(name, null); setOpen(false) }}
    />
  )
}

function ActiveTradeModal() {
  const offer       = useMultiplayerStore(s => s.tradeOffer)
  const mySessionId = useMultiplayerStore(s => s.mySessionId)
  const game        = useMultiplayerStore(s => s.game)
  if (!offer || !game) return null
  if (offer.toId === mySessionId) {
    return <TradeIncomingModal offer={offer} players={game.players} board={game.board} />
  }
  if (offer.fromId === mySessionId) {
    return <TradeWaitingModal fromId={offer.fromId} toId={offer.toId} players={game.players} />
  }
  return null
}

function LoadingBoard() {
  return (
    <div className="flex items-center justify-center h-full bg-bfa-deep">
      <div className="flex flex-col items-center gap-4">
        <img
          src="/widget-bfa.png"
          alt="BFA"
          className="w-16 h-16"
          style={{
            animation: 'bfa-pulse 1.4s ease-in-out infinite',
            filter: 'drop-shadow(0 0 16px rgba(245,197,24,0.4))',
          }}
        />
        <p className="font-mono text-bfa-green-500 text-sm tracking-widest">Cargando tablero…</p>
      </div>
      <style>{`@keyframes bfa-pulse {
        0%, 100% { transform: scale(1);    opacity: 0.85; }
        50%      { transform: scale(1.12); opacity: 1;    }
      }`}</style>
    </div>
  )
}

export function Component() {
  const [params] = useSearchParams()
  const mode = params.get('mode') === 'multi' ? 'multi' : 'solo'

  const soloGame  = useGameStore(s => s.game)
  const soloGameId = useGameStore(s => s.gameId)
  const multiGame = useMultiplayerStore(s => s.game)
  const connected = useMultiplayerStore(s => s.connected)
  const game = mode === 'multi' ? multiGame : soloGame

  const navigate = useNavigate()

  useEffect(() => {
    if (mode === 'multi' && !connected) {
      navigate('/lobby', { replace: true })
    } else if (mode === 'solo' && !soloGame) {
      navigate('/lobby', { replace: true })
    }
  }, [mode, connected, soloGame, navigate])

  // Story intro: show once per fresh partida. We track the most recently introduced gameId
  // so it doesn't replay on re-renders, but DOES replay on a new "Nueva partida".
  const lastIntroGameId = useRef<number>(-1)
  const [showIntro, setShowIntro] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  // La semilla de la partida anterior: jugando solo sale tras la historia; en línea, al arrancar la partida
  const [seedDone, setSeedDone] = useState(false)
  const endSeed = useCallback(() => setSeedDone(true), [])
  const over = !!game?.winner
  useEffect(() => { if (over) setSeedDone(false) }, [over])   // con la revancha vuelve a salir
  useEffect(() => {
    if (!game) return
    const id = mode === 'solo' ? soloGameId : 0  // multi: only on join (no gameId equivalent yet)
    if (id !== lastIntroGameId.current && mode === 'solo') {
      lastIntroGameId.current = id
      setShowIntro(true)
    }
  }, [game, soloGameId, mode])

  // Physics-based dice roll overlay — fire on each new lastDice value
  const lastDice = useGameStore(s => s.lastDice)
  const multiLastDice = useMultiplayerStore(s => s.lastDice)
  const dice = mode === 'multi' ? multiLastDice : lastDice
  const lastDiceKey = useRef<string>('')
  const [activeRoll, setActiveRoll] = useState<{ d1: number; d2: number; key: string } | null>(null)
  useEffect(() => {
    // Sin dados (cambio de turno): la próxima tirada se anima aunque repita los mismos números
    if (!dice) { lastDiceKey.current = ''; return }
    const key = `${dice.d1}-${dice.d2}-${Date.now()}`
    if (lastDiceKey.current === '' || lastDiceKey.current.split('-').slice(0, 2).join('-') !== `${dice.d1}-${dice.d2}`) {
      lastDiceKey.current = key
      setActiveRoll({ d1: dice.d1, d2: dice.d2, key })
    }
  }, [dice?.d1, dice?.d2]) // eslint-disable-line react-hooks/exhaustive-deps

  // Mientras ruedan los dados o corre la intro, narradores y computadora esperan
  const setBusy = usePresentationStore(s => s.setBusy)
  const endRoll = useCallback(() => setActiveRoll(null), [])
  const endIntro = useCallback(() => { setShowIntro(false); setIntroDone(true) }, [])
  useEffect(() => { setBusy('dice', !!activeRoll) }, [activeRoll, setBusy])
  useEffect(() => { setBusy('intro', showIntro, Infinity) }, [showIntro, setBusy])
  useEffect(() => () => usePresentationStore.getState().reset(), [])

  // Voces grabadas: se bajan una vez por sesión al empezar la partida (si hay conexión y no hay ahorro de datos)
  useEffect(() => {
    if (game) void prefetchVoices()
  }, [!!game]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sacudida de pantalla: solo mueve el contenedor del tablero
  const boardRef = useRef<HTMLDivElement>(null)
  useScreenShake(boardRef)

  // Con calidad "Auto", mide los FPS una vez terminada la intro; si va lento, baja la calidad
  const fxQuality = useFxSettings(s => s.quality)
  const hasGame = !!game
  useEffect(() => {
    if (!hasGame || showIntro || fxQuality !== 'auto') return
    return startFpsProbe({
      onResult: (result, medianMs) => {
        if (result === 'low') setMeasuredLow(true)
        track('fx_fps_probe', { result, medianMs: medianMs === null ? null : Math.round(medianMs) })
      },
    })
  }, [hasGame, showIntro, fxQuality])

  if (!game) return <LoadingBoard />

  return (
    <GameModeProvider mode={mode}>
      <div className="w-screen h-screen bg-bfa-deep overflow-hidden relative">
        {showIntro && <StoryIntro players={game.players} onDone={endIntro} />}
        {/* Canvas: full bleed on desktop, vertically constrained on mobile so the board
            sits between the scoreboard (top) and action panel (bottom) without gaps */}
        <div ref={boardRef} className="absolute inset-x-0 top-12 bottom-44 sm:inset-0">
          <Suspense fallback={<LoadingBoard />}>
            <GameScene />
          </Suspense>
        </div>
        <GameHUD mode={mode} />
        <MascotOverlay />
        <CoachCard mode={mode} />
        {!seedDone && !over && (mode === 'solo' ? introDone : (game.round ?? 1) === 1) && <SeedCard onClose={endSeed} />}
        {mode === 'solo' && introDone && seedDone && <BeforeCheck />}
        <ActiveQuizModal />
        {mode === 'multi' && <ActiveTradeModal />}
        {mode === 'multi' && <ChatPanel />}
        {mode === 'multi' && <ReconnectBanner />}
        {mode === 'multi' && <AutopilotNote />}
        <AchievementToast />
        <ToastStack />
        <LogPanel />
        <LightningFlash mode={mode} />
        <CardRevealOverlay mode={mode} />
        <TileEffectFX mode={mode} />
        <PurchaseStamp mode={mode} />
        <MoneyFlowLayer />
        <PropertyInspector mode={mode} />
        <Celebrations mode={mode} />
        <ClimateDieRoll mode={mode} />
        {activeRoll && (
          <DiceRoll3D
            key={activeRoll.key}
            d1={activeRoll.d1}
            d2={activeRoll.d2}
            onDone={endRoll}
          />
        )}
        <TravelCinematic />
        <SceneDirector mode={mode} />
        <AuctionStage mode={mode} />
        <TurnAnnouncer mode={mode} />
        <VictoryScreen mode={mode} />
      </div>
    </GameModeProvider>
  )
}
