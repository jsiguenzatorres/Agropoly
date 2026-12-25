import { useEffect, useRef, useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { TurnTimerChip } from './MultiStatus'
import { useGameSource } from '../../store/useGameSource'
import { sfx } from '../../lib/sfx'
import { DIALOGUES } from '../../lib/mascot-dialogues'
import { EDU_TIPS } from '../../lib/edu-tips'
import { postSoloSession } from '../../lib/sessions-api'
import {
  HOTEL_LEVEL, getNetWorth, receivedGoSalary, mustRaiseFunds, fundingPlan,
} from '@agropoly/game-engine'
import { TradeComposeModal } from './TradeModal'
import { VoiceSettingsButton } from './VoiceSettingsButton'
import { FxSettingsButton } from './FxSettingsButton'
import { ExitGame } from './ExitGame'
import { isLastRound } from '../../lib/announcements'
import { PropertyList } from './PropertyList'
import { AnimatedFomentos } from './AnimatedFomentos'
import { shakeScreen } from '../../store/shakeStore'
import { lossShakeIntensity } from '../../lib/fx-math'
import { track } from '../../lib/analytics'
import { aiShouldBuy, aiBuildPicks, aiUnmortgagePicks, aiAuctionBid } from '../../lib/ai'
import { isVoiceCommandSupported, startVoiceCommands, type VoiceCommandHandle } from '../../lib/voice-command'
import { toastMoneyIn, toastMoneyOut } from '../../store/toastStore'
import { logEvent } from '../../store/eventLogStore'
import { emitMoneyFlow } from '../../store/moneyFlowStore'
import { useChipFxStore } from '../../store/chipFxStore'
import { startMusic, stopMusic, setTrack, isMusicEnabled } from '../../lib/music'
import { startAmbience, stopAmbience, setAmbienceTile } from '../../lib/ambience'
import { chooseTrack, nextTension } from '../../lib/audio-mix'
import { WeatherMeter } from './WeatherMeter'
import { isContract } from './ContractCard'
import { useInspectorStore } from '../../store/inspectorStore'
import { usePresentationStore } from '../../store/presentationStore'
import { CardMoneyLine } from './CardMoneyLine'

const GROUP_NAMES: Record<number, string> = {
  0: 'Occidente I', 1: 'Occidente II', 2: 'Centro Norte',
  3: 'Paracentral', 4: 'Oriente I', 5: 'Oriente II',
  6: 'Gran S.S.', 7: 'Casa Matriz',
}

function Die({ value }: { value: number }) {
  const dots: Record<number, string> = {
    1: '⚀', 2: '⚁', 3: '⚂', 4: '⚃', 5: '⚄', 6: '⚅',
  }
  return <span className="text-3xl">{dots[value] ?? '?'}</span>
}

export function GameHUD({ mode = 'solo' }: { mode?: 'solo' | 'multi' }) {
  const src = useGameSource(mode)
  const { game, pending, lastDice, pendingCard, pendingAmount, isMoving,
    rollDice, confirmBuy, skipBuy, confirmRent, confirmTax,
    drawCard, applyCard, payJailFine, rollForJail, endTurn, confirmDebt,
    build, sellBuilding, mortgage, unmortgage,
    placeBid, passAuction, auction,
    useJailFreeCard: playJailFreeCard,
  } = src
  // Mascot/EduTip state lives only in the local gameStore — both modes use it
  const showMascot = useGameStore(s => s.showMascot)
  const showEduTip = useGameStore(s => s.showEduTip)
  const absentIds = useMultiplayerStore(s => s.absentIds)

  const player = game?.players[game?.currentPlayerIndex ?? 0] ?? null
  // Con dados, clima o subasta en pantalla, los botones y la computadora esperan
  const boardBusy = usePresentationStore(s => s.busy.length > 0)
  // Un aviso en pantalla hace esperar a la computadora, pero no le bloquea los botones a la persona
  const animating = usePresentationStore(s => s.busy.some(k => k !== 'announce'))
  const locked = isMoving || animating
  // Con el aviso de salida abierto todo espera, pero no es una animación
  const exiting = usePresentationStore(s => s.busy.includes('exit'))
  // Spectators never have a turn — always view-only
  const isSpectator = mode === 'multi' && useMultiplayerStore.getState().isSpectator
  // In multi mode, "isHuman" means "this is MY turn"; in solo, !player.isAI
  const isMyTurn = isSpectator ? false : (mode === 'multi'
    ? !!(player && src.mySessionId && player.id === src.mySessionId)
    : !!(player && !player.isAI))
  const [showTrade, setShowTrade] = useState(false)
  const [voiceOn, setVoiceOn] = useState(false)
  const voiceHandle = useRef<VoiceCommandHandle | null>(null)
  const [musicOn, setMusicOn] = useState(false)
  const chipFx = useChipFxStore(s => s.fx)
  const lockedRef = useRef(locked)
  lockedRef.current = locked

  // Juntando dinero para una deuda: la lista necesita el espacio que usa el globo del personaje
  const setPanelOpen = usePresentationStore(s => s.setPanelOpen)
  const raisingNow = !!game && !!player && isMyTurn
    && (pending === 'pay_rent' || pending === 'pay_tax' || pending === 'pay_debt')
    && mustRaiseFunds(player.id, player.balance, game.board, pendingAmount)
  useEffect(() => { setPanelOpen(raisingNow) }, [raisingNow, setPanelOpen])
  useEffect(() => () => setPanelOpen(false), [setPanelOpen])

  // Keyboard shortcuts: ESPACIO/R = roll, B = buy, P = pass, E = end turn, T = trade, L = log, M = mute hint
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.target instanceof HTMLTextAreaElement) return
      if (!isMyTurn) return
      // Con dados, clima o subasta en pantalla los botones esperan; el teclado también
      if (locked && ['r', ' ', 'b', 'p', 'e'].includes(e.key.toLowerCase())) return
      switch (e.key.toLowerCase()) {
        case ' ':
        case 'r':
          if (pending === 'roll') { e.preventDefault(); rollDice() }
          break
        case 'b':
          if (pending === 'buy') { e.preventDefault(); confirmBuy() }
          break
        case 'p':
          if (pending === 'buy') { e.preventDefault(); skipBuy() }
          break
        case 'e':
          if (pending === 'end') { e.preventDefault(); endTurn() }
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pending, isMyTurn, locked]) // eslint-disable-line react-hooks/exhaustive-deps

  // Money toast: track human player balance delta across turns
  const humanPlayer = game?.players.find(p => mode === 'multi' ? p.id === src.mySessionId : !p.isAI)

  // Music: lifecycle + adaptive track selection
  // Tensión: sube si ALGUIEN tiene saldo bajo o está cerca de la meta de patrimonio (con histéresis)
  const tenseRef = useRef(false)
  const tensionEntries = (game?.players ?? [])
    .filter(p => !p.bankrupt)
    .map(p => ({ balance: p.balance, netWorth: getNetWorth(p, game!.board) }))
  const tensionKey = tensionEntries.map(e => `${e.balance}:${e.netWorth}`).join('|')
  // Región sonora: la casilla de la ficha activa
  const ambienceTile = game ? game.players[game.currentPlayerIndex]?.position ?? 0 : 0

  useEffect(() => {
    if (musicOn) {
      startMusic().then(() => {
        setTrack('playing')
        startAmbience()
        setAmbienceTile(ambienceTile)
      })
    } else {
      stopAmbience()
      stopMusic()
    }
    return () => { stopAmbience() }
  }, [musicOn]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isMusicEnabled()) return
    tenseRef.current = nextTension(tenseRef.current, tensionEntries)
    setTrack(chooseTrack({
      gameOver: pending === 'game_over',
      humanBankrupt: !!humanPlayer?.bankrupt,
      tense: tenseRef.current,
    }))
  }, [pending, tensionKey, humanPlayer?.bankrupt]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isMusicEnabled()) setAmbienceTile(ambienceTile)
  }, [ambienceTile])

  const prevBalance = useRef<number | null>(null)
  const prevBalances = useRef<Record<string, number>>({})
  useEffect(() => {
    if (!humanPlayer) return
    const prev = prevBalance.current
    if (prev !== null && humanPlayer.balance !== prev) {
      const delta = humanPlayer.balance - prev
      if (delta > 0) toastMoneyIn(delta)
      else if (delta < 0) toastMoneyOut(-delta)
    }
    prevBalance.current = humanPlayer.balance
  }, [humanPlayer?.balance]) // eslint-disable-line react-hooks/exhaustive-deps

  // Detect player-to-player money transfers (rent, collect_from_players) and tax/bank flows.
  // Pair a loser delta with a winner delta of the same magnitude.
  const flashChip = useChipFxStore(s => s.flash)
  useEffect(() => {
    if (!game) return
    const losses: Array<{ id: string; amt: number }> = []
    const gains:  Array<{ id: string; amt: number }> = []
    game.players.forEach(p => {
      const prev = prevBalances.current[p.id]
      if (prev !== undefined && prev !== p.balance) {
        const delta = p.balance - prev
        if (delta > 0) gains.push({ id: p.id, amt: delta })
        else losses.push({ id: p.id, amt: -delta })
      }
      prevBalances.current[p.id] = p.balance
    })
    // Pair matched amounts (rent/trade); unpaired losses → bank (taxes), unpaired gains → bank
    const usedG = new Set<number>()
    losses.forEach(l => {
      const matchIdx = gains.findIndex((g, i) => !usedG.has(i) && g.amt === l.amt && g.id !== l.id)
      if (matchIdx >= 0) {
        usedG.add(matchIdx)
        const winnerId = gains[matchIdx].id
        emitMoneyFlow(l.id, winnerId, l.amt)
        // Chip animations for both players involved
        flashChip(l.id, 'loss')
        flashChip(winnerId, 'gain')
        // Pérdida grande de la persona que juega: sacudida del tablero
        if (humanPlayer && l.id === humanPlayer.id) shakeScreen(lossShakeIntensity(l.amt))
      } else {
        emitMoneyFlow(l.id, 'bank', l.amt)
        flashChip(l.id, 'loss')
        if (humanPlayer && l.id === humanPlayer.id) shakeScreen(lossShakeIntensity(l.amt))
      }
    })
    gains.forEach((g, i) => {
      if (!usedG.has(i)) {
        emitMoneyFlow('bank', g.id, g.amt)
        flashChip(g.id, 'gain')
      }
    })
  }, [game?.players.map(p => p.balance).join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Mascot commentary: narrator for important events ─────────────────────
  const lastBuildingsRef = useRef<Record<number, number>>({})
  const lastBankruptRef  = useRef<Set<string>>(new Set())
  const lastClimateRef   = useRef<string | null>(null)
  const lastJailedRef    = useRef<Record<string, number>>({})    // jailFreeCards per player
  useEffect(() => {
    if (!game) return

    // Hotel built → commentary (independent of Celebrations which also fires)
    game.board.forEach(sp => {
      const prev = lastBuildingsRef.current[sp.id] ?? 0
      const cur  = sp.buildings ?? 0
      if (cur === 5 && prev < 5) {
        const owner = game.players.find(p => p.id === sp.ownerId)
        if (owner) {
          setTimeout(() => showMascot(DIALOGUES.commentary_hotel(owner.name, sp.name)), 3000)
        }
      }
      lastBuildingsRef.current[sp.id] = cur
    })

    // Bankruptcy detected
    game.players.forEach(p => {
      if (p.bankrupt && !lastBankruptRef.current.has(p.id)) {
        lastBankruptRef.current.add(p.id)
        track('bankruptcy', { name: p.name, tokenId: p.tokenId, isAI: p.isAI })
        shakeScreen(0.8)
        setTimeout(() => showMascot(DIALOGUES.commentary_bankruptcy(p.name)), 1500)
      }
    })

    // Cambio de clima (el primero solo se registra: es el de arranque)
    if (game.climate && game.climate !== lastClimateRef.current) {
      const face = game.climate
      if (lastClimateRef.current !== null) setTimeout(() => showMascot(DIALOGUES.commentary_climate(face)), 500)
      lastClimateRef.current = face
    }

    // Jail-free card used (jailFreeCards decreased AND player no longer jailed)
    game.players.forEach(p => {
      const prevCards = lastJailedRef.current[p.id] ?? 0
      if (prevCards > p.jailFreeCards && !p.jailed) {
        setTimeout(() => showMascot(DIALOGUES.commentary_jail_free_used(p.name)), 800)
      }
      lastJailedRef.current[p.id] = p.jailFreeCards
    })
  /* eslint-disable react-hooks/exhaustive-deps -- deps derivadas a propósito: solo reaccionar a cambios reales */
  }, [
    game?.board.map(s => s.buildings).join(','),
    game?.players.map(p => `${p.bankrupt}-${p.jailFreeCards}-${p.jailed}`).join(','),
    game?.climate,
  ])
  /* eslint-enable react-hooks/exhaustive-deps */

  // Event log: capture turn transitions and dice rolls
  const lastTurnLogged = useRef<number>(-1)
  useEffect(() => {
    if (!game || !player) return
    if (game.currentPlayerIndex !== lastTurnLogged.current) {
      logEvent(`Turno de ${player.name}`, { icon: player.isAI ? '🤖' : '👤' })
      lastTurnLogged.current = game.currentPlayerIndex
    }
  }, [game?.currentPlayerIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (lastDice && lastDice.d1) {
      logEvent(`Dados: ${lastDice.d1}+${lastDice.d2}=${lastDice.d1+lastDice.d2}${lastDice.doubles ? ' 🎯' : ''}`, { icon: '🎲' })
    }
  }, [lastDice?.d1, lastDice?.d2]) // eslint-disable-line react-hooks/exhaustive-deps

  // Voice commands: lifecycle bound to voiceOn toggle
  useEffect(() => {
    if (!voiceOn) {
      voiceHandle.current?.stop(); voiceHandle.current = null
      return
    }
    voiceHandle.current = startVoiceCommands(intent => {
      // Estado del momento en que se habla, no el de cuando se activó el micrófono
      const s = mode === 'multi' ? useMultiplayerStore.getState() : useGameStore.getState()
      const current = s.game?.players[s.game.currentPlayerIndex]
      const mine = mode === 'multi'
        ? current?.id === useMultiplayerStore.getState().mySessionId
        : !!current && !current.isAI
      if (!mine || lockedRef.current) return
      if (intent === 'roll' && s.pending === 'roll')   s.rollDice()
      else if (intent === 'end'  && s.pending === 'end')  s.endTurn()
      else if (intent === 'buy'  && s.pending === 'buy')  s.confirmBuy()
      else if (intent === 'pass' && s.pending === 'buy')  s.skipBuy()
    })
    return () => { voiceHandle.current?.stop(); voiceHandle.current = null }
  }, [voiceOn]) // eslint-disable-line react-hooks/exhaustive-deps

  // SFX on game over + persist solo session to server
  useEffect(() => {
    if (pending !== 'game_over') return
    sfx.win()
    if (mode === 'solo') {
      const s = useGameStore.getState()
      if (s.game && s.sessionId) {
        postSoloSession(s.game, s.sessionId, s.startedAt)
      }
    }
  }, [pending, mode])

  // Mascot trigger — fires whenever pending action or active player changes
  // La Vaquita BFA owns the GO event; La Tormenta only appears in Riesgo events
  // La última casilla se recuerda POR JUGADOR: con una sola para todos se anunciaban cobros falsos
  const lastPositions = useRef<Record<string, number>>({})
  useEffect(() => {
    if (!game || !player) return
    const prev = lastPositions.current[player.id] ?? player.position
    lastPositions.current[player.id] = player.position
    if (receivedGoSalary(prev, player.position, player.jailed)) { showMascot(DIALOGUES.go_pass()); return }

    if (isMyTurn) {
      if      (pending === 'roll')        showMascot(DIALOGUES.roll_human())
      else if (pending === 'buy')         showMascot(DIALOGUES.buy())
      else if (pending === 'cosecha')     showMascot(DIALOGUES.cosecha())
      else if (pending === 'riesgo')      showMascot(DIALOGUES.riesgo())
      else if (pending === 'jail_choice') showMascot(DIALOGUES.jail())
    } else if (pending === 'cosecha' || pending === 'riesgo') {
      if (Math.random() < 0.4) showMascot(pending === 'cosecha' ? DIALOGUES.cosecha() : DIALOGUES.riesgo())
    }
    if (pending === 'game_over') {
      const winner = game.players.find(p => p.id === game.winner)
      if (winner) showMascot(DIALOGUES.win(winner.name))
    }
  }, [pending, game?.currentPlayerIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Educational mode: BFA tips on key events ────────────────────────────────
  // Track each player's previous position to detect "passed GO"
  const prevPositions = useRef<Record<string, number>>({})
  useEffect(() => {
    if (!game?.educationalMode || !player) return

    const prev = prevPositions.current[player.id] ?? player.position
    const passedGo = receivedGoSalary(prev, player.position, player.jailed)
    prevPositions.current[player.id] = player.position

    if (passedGo)                       { showEduTip(EDU_TIPS.go_pass()); return }
    if (pending === 'buy'      && Math.random() < 0.6) showEduTip(EDU_TIPS.buy())
    else if (pending === 'pay_rent' && Math.random() < 0.5) showEduTip(EDU_TIPS.pay_rent())
    else if (pending === 'pay_tax'  && Math.random() < 0.7) showEduTip(EDU_TIPS.pay_tax())
    else if (pending === 'cosecha'  && Math.random() < 0.5) showEduTip(EDU_TIPS.cosecha())
    else if (pending === 'riesgo'   && Math.random() < 0.6) showEduTip(EDU_TIPS.riesgo())
    else if (pending === 'jail_choice')                     showEduTip(EDU_TIPS.jail())
  }, [pending, game?.currentPlayerIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // AI auto-play — waits until animation finishes; only in solo mode
  useEffect(() => {
    if (mode !== 'solo') return
    if (!game || !player?.isAI || pending === 'game_over' || isMoving || boardBusy) return
    // La tarjeta de la computadora se deja un rato más para que se alcance a leer
    const delay = pending === 'roll' ? 1400 : pending === 'apply_card' ? 4200 : 900
    const t = setTimeout(() => {
      const space = game.board[player.position]
      if      (pending === 'roll')       rollDice()
      else if (pending === 'buy')        { if (space && aiShouldBuy(player, space, game.board)) confirmBuy(); else skipBuy() }
      else if (pending === 'pay_rent' || pending === 'pay_tax' || pending === 'pay_debt') {
        if (mustRaiseFunds(player.id, player.balance, game.board, pendingAmount)) {
          for (const step of fundingPlan(player.id, player.balance, game.board, pendingAmount)) {
            if (step.type === 'sell') sellBuilding(step.spaceId)
            else mortgage(step.spaceId)
          }
        }
        if (pending === 'pay_rent') confirmRent()
        else if (pending === 'pay_tax') confirmTax()
        else confirmDebt()
      }
      else if (pending === 'cosecha' || pending === 'riesgo') drawCard()
      else if (pending === 'apply_card') applyCard()
      else if (pending === 'jail_choice') { if (player.jailFreeCards > 0) playJailFreeCard(); else rollForJail() }
      else if (pending === 'end') {
        // Difficulty-aware build loop (uses aiBuildPicks). Re-query store after each build.
        const { game: before } = useGameStore.getState()
        const me = before?.players[before.currentPlayerIndex]
        if (before && me) aiUnmortgagePicks(me, before.board).forEach(unmortgage)
        let safety = 20
        while (safety-- > 0) {
          const { game: g } = useGameStore.getState()
          if (!g) break
          const p = g.players[g.currentPlayerIndex]
          if (!p) break
          const picks = aiBuildPicks(p, g.board, g.players)
          if (picks.length === 0) break
          build(picks[0])
        }
        endTurn()
      }
    }, delay)
    return () => clearTimeout(t)
  }, [pending, game?.currentPlayerIndex, isMoving, boardBusy]) // eslint-disable-line react-hooks/exhaustive-deps

  // AI auction bidder — solo mode only. Triggers whenever the bidder changes.
  // Uses difficulty-aware aiAuctionBid (easy=conservative, hard=normal, expert=aggressive on completing groups).
  useEffect(() => {
    if (mode !== 'solo') return
    if (!game || !auction || pending !== 'auction') return
    const bidder = game.players.find(p => p.id === auction.currentBidderId)
    if (!bidder?.isAI || bidder.bankrupt) return
    const space = game.board[auction.spaceId]
    if (!space) return
    // Ritmo de subasta: primero se anuncia la propiedad y cada puja se alcanza a escuchar
    const t = setTimeout(() => {
      const bid = aiAuctionBid(bidder, space, auction.currentBid, game.board)
      if (bid !== null) placeBid(bid)
      else passAuction()
    }, auction.currentBid === 0 ? 2800 : 2000)
    return () => clearTimeout(t)
  }, [pending, auction?.currentBidderId, auction?.currentBid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!game || !player) return null
  const space = game.board[player.position]

  const isHuman = isMyTurn

  return (
    <>
      {/* Scoreboard — top: column on desktop, horizontal scroll on mobile */}
      <div className="absolute top-2 left-2 right-2 sm:right-auto sm:top-4 sm:left-4 flex flex-row sm:flex-col gap-1.5 sm:gap-2 z-20 overflow-x-auto sm:overflow-visible scrollbar-hide">
        {game.players.map((p, i) => {
          const fx = chipFx[p.id]
          return (
          <div
            key={p.id}
            data-player-id={p.id}
            className={`glass-card px-2.5 py-1 sm:px-3 sm:py-1.5 flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs transition-all shrink-0 ${
              i === game.currentPlayerIndex
                ? 'border-bfa-gold-500/60 bg-bfa-gold-500/10'
                : 'opacity-50'
            } ${p.bankrupt ? 'line-through opacity-20' : ''} ${fx === 'loss' ? 'chip-loss' : fx === 'gain' ? 'chip-gain' : ''}`}
          >
            <span className="font-mono text-bfa-gold-500 font-bold max-w-[60px] sm:w-20 truncate">{p.name}</span>
            {p.isAI && (
              <span className="text-[8px] sm:text-[9px] font-mono text-bfa-cream/40 uppercase">
                {p.difficulty === 'easy' ? 'EZ' : p.difficulty === 'hard' ? 'HARD' : 'EXP'}
              </span>
            )}
            <span className="text-bfa-cream/70 whitespace-nowrap">ƒ<AnimatedFomentos value={p.balance} /></span>
            {p.jailed && <span title="En Emergencia">🔒</span>}
            {mode === 'multi' && absentIds.includes(p.id) && <span title="Sin conexión: el piloto juega por él" data-testid="absent-badge">📵</span>}
          </div>
        )})}
      </div>

      {/* Spectator indicator */}
      {isSpectator && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 glass-card px-3 py-1 text-[10px] sm:text-xs font-mono text-bfa-amber border border-bfa-amber/40 bg-bfa-amber/10">
          👁️ MODO ESPECTADOR
        </div>
      )}

      {/* Voice toggle — top left below scoreboard on mobile, hidden if not supported */}
      {isVoiceCommandSupported() && (
        <button
          onClick={() => setVoiceOn(v => !v)}
          className={`absolute top-12 left-2 sm:top-4 sm:left-72 z-20 glass-card px-2 py-1 text-[10px] sm:text-xs font-mono transition-all ${
            voiceOn ? 'border-bfa-gold-500/60 text-bfa-gold-500 bg-bfa-gold-500/10 animate-pulse' : 'text-bfa-cream/50'
          }`}
          title='Comandos: "lanzar dados", "comprar", "pasar", "terminar turno"'
        >
          {voiceOn ? '🎙️ ON' : '🎙️ off'}
        </button>
      )}

      {/* Music toggle */}
      <button
        onClick={() => setMusicOn(v => !v)}
        className={`absolute top-12 left-20 sm:top-4 sm:left-[340px] z-20 glass-card px-2 py-1 text-[10px] sm:text-xs font-mono transition-all ${
          musicOn ? 'border-bfa-gold-500/60 text-bfa-gold-500 bg-bfa-gold-500/10' : 'text-bfa-cream/50'
        }`}
        title="Música ambiental adaptativa"
      >
        {musicOn ? '🎵 ON' : '🎵 off'}
      </button>

      {/* Voice settings — adjacent to music toggle. z-30 so the scoreboard's
          horizontal-scroll container (z-20, mobile) doesn't intercept its clicks. */}
      <div className="absolute top-12 left-36 sm:top-4 sm:left-[420px] z-30">
        <VoiceSettingsButton />
      </div>

      {/* Ajustes de efectos (vibración, calidad) — junto al botón de voz */}
      <div className="absolute top-12 left-[15.5rem] sm:top-4 sm:left-[560px] z-30">
        <FxSettingsButton />
      </div>

      {/* BFA brand watermark — desktop only, bottom-right corner, subtle */}
      <img
        src="/widget-bfa.png"
        alt="BFA"
        title="Banco de Fomento Agropecuario"
        className="hidden sm:block absolute bottom-3 right-3 w-7 h-7 opacity-40 hover:opacity-90 transition-opacity pointer-events-auto z-20"
      />

      {/* Clima y dados — columna derecha */}
      <div className="absolute top-[5.5rem] right-2 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-2 pointer-events-none">
        {!!game.turnLimit && (
          <p data-testid="round-counter" className="glass-card px-3 py-1 text-[11px] font-mono text-bfa-gold-500">
            {isLastRound(game) ? '🏁 ¡Última ronda!' : `🏁 Ronda ${game.round ?? 1} de ${game.turnLimit}`}
          </p>
        )}
        <WeatherMeter face={game.climate ?? 'sol'} age={game.climateAge ?? 0} />
        {lastDice && (
          <div className="glass-card px-3 py-2 sm:px-4 sm:py-3 flex flex-col items-center gap-0.5 sm:gap-1">
            <div className="flex gap-1 sm:gap-2 items-center">
              <Die value={lastDice.d1} />
              <Die value={lastDice.d2} />
            </div>
            <p className="font-mono text-bfa-gold-500 text-[10px] sm:text-xs">
              = {lastDice.d1 + lastDice.d2}
              {lastDice.doubles && ' 🎯'}
            </p>
          </div>
        )}
      </div>

      {/* Space info — top center, above the board so it doesn't overlap the bottom row of tiles */}
      {space && (
        <button
          type="button"
          onClick={() => isContract(space) && useInspectorStore.getState().open(space.id)}
          className={`absolute top-[5.5rem] left-2 max-w-[60vw] sm:top-20 sm:left-1/2 sm:-translate-x-1/2 sm:max-w-[80vw] z-20 glass-card px-4 py-1.5 text-center ${isContract(space) ? '' : 'pointer-events-none'}`}
        >
          <p className="text-bfa-gold-500 font-display font-bold text-sm whitespace-nowrap overflow-hidden text-ellipsis">{space.name}</p>
          {space.type === 'prop' && (
            <p className="text-bfa-cream/50 text-[10px] sm:text-xs whitespace-nowrap">{GROUP_NAMES[space.group]} · ƒ{space.price}</p>
          )}
          {isContract(space) && <p className="text-bfa-green-300 text-[10px] underline">ver contrato</p>}
        </button>
      )}

      {/* Action panel — bottom center */}
      <div className="absolute bottom-3 sm:bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 sm:gap-3 w-full max-w-sm px-3 sm:px-4">

        {/* Turn indicator */}
        <div className="flex items-center gap-3">
          <p className="text-bfa-cream/60 text-xs font-mono tracking-wider">
            {player.isAI ? '🤖' : '👤'} {player.name} · ƒ<AnimatedFomentos value={player.balance} />
          </p>
          <ExitGame mode={mode} />
        </div>
        {mode === 'multi' && <TurnTimerChip />}

        {/* Animation indicator */}
        {locked && !exiting && (
          <div className="glass-card px-4 py-1.5 text-center">
            <p className="text-bfa-gold-500 font-mono text-xs tracking-widest animate-pulse">
              moviendo…
            </p>
          </div>
        )}

        {/* Buttons */}
        {isHuman && !locked && pending !== 'auction' && (
          <div className="flex flex-col gap-2 w-full">

            {pending === 'roll' && (
              <button onClick={() => { sfx.dice(); rollDice() }} className="btn-gold w-full">
                🎲 Lanzar Dados
              </button>
            )}

            {pending === 'buy' && space && (
              <>
                <button
                  onClick={() => { sfx.buy(); confirmBuy(); showMascot(DIALOGUES.property_bought()) }}
                  disabled={player.balance < space.price}
                  className="btn-gold w-full"
                >
                  {player.balance < space.price
                    ? `Cuesta ƒ${space.price} · te faltan ƒ${space.price - player.balance}`
                    : `🏠 Comprar por ƒ${space.price}`}
                </button>
                <button onClick={skipBuy} className="btn-secondary w-full">
                  {player.balance < space.price ? 'Pasar y subastar' : 'Pasar'}
                </button>
              </>
            )}

            {(pending === 'pay_rent' || pending === 'pay_tax' || pending === 'pay_debt') && (() => {
              const short = pendingAmount - player.balance
              const raising = mustRaiseFunds(player.id, player.balance, game.board, pendingAmount)
              const [label, pay] = pending === 'pay_rent'
                ? [`💸 Pagar renta ƒ${pendingAmount}`, () => { sfx.rent(); confirmRent() }] as const
                : pending === 'pay_tax'
                  ? [`🧾 Pagar impuesto ƒ${pendingAmount}`, () => { sfx.tax(); confirmTax() }] as const
                  : [`💰 Pagar ƒ${pendingAmount}`, () => { sfx.tax(); confirmDebt() }] as const
              return (
                <>
                  {raising && (
                    <PropertyList
                      raising game={game} player={player}
                      title={`Te faltan ƒ${short}: vendé mejoras o hipotecá`}
                      onSell={sellBuilding} onMortgage={mortgage}
                    />
                  )}
                  <button onClick={pay} disabled={raising} className="btn-primary w-full">
                    {short > 0 && !raising ? `😔 Declarar quiebra (debés ƒ${pendingAmount})` : label}
                  </button>
                </>
              )
            })()}

            {(pending === 'cosecha' || pending === 'riesgo') && (
              <button onClick={() => { sfx.card(); drawCard() }} className="btn-gold w-full">
                {pending === 'cosecha' ? '🌾 Robar Tarjeta Cosecha' : '⚡ Robar Imprevisto'}
              </button>
            )}

            {pending === 'apply_card' && pendingCard && (
              <div className="glass-card p-4 w-full flex flex-col gap-3">
                <div className="text-center">
                  <p className="text-2xl">{pendingCard.icon}</p>
                  <p className="text-bfa-gold-500 font-bold text-sm">{pendingCard.title}</p>
                  <p className="text-bfa-cream/70 text-xs mt-1">{pendingCard.text}</p>
                  <CardMoneyLine card={pendingCard} mode={mode} />
                </div>
                <button onClick={applyCard} className="btn-gold w-full">Aceptar</button>
              </div>
            )}

            {pending === 'jail_choice' && (
              <>
                {player.jailFreeCards > 0 && (
                  <button
                    onClick={() => { sfx.jail(); playJailFreeCard() }}
                    className="btn-gold w-full"
                  >
                    🎟️ Usar Carta Libre ({player.jailFreeCards})
                  </button>
                )}
                <button
                  onClick={() => { sfx.jail(); payJailFine() }}
                  disabled={player.balance < 50}
                  className="btn-gold w-full"
                >
                  💰 Pagar fianza ƒ50
                </button>
                <button onClick={() => { sfx.dice(); rollForJail() }} className="btn-secondary w-full">
                  🎲 Intentar dobles
                </button>
              </>
            )}

            {pending === 'end' && (() => {
              return (
                <>
                  <PropertyList
                    game={game} player={player} title="🏘️ TUS PROPIEDADES"
                    onSell={sellBuilding} onMortgage={mortgage} onUnmortgage={unmortgage}
                    onBuild={(spaceId, level) => {
                      sfx.buy(); build(spaceId)
                      // If this build creates a hotel (level 5), La Vaquita reacts
                      if (level + 1 >= HOTEL_LEVEL) showMascot(DIALOGUES.hotel_built())
                      if (game.educationalMode && Math.random() < 0.4) showEduTip(EDU_TIPS.build())
                    }}
                  />
                  {mode === 'multi' && (
                    <button
                      onClick={() => setShowTrade(true)}
                      className="btn-secondary w-full text-sm py-2"
                    >
                      💱 Proponer Trade
                    </button>
                  )}
                  <button onClick={endTurn} className="btn-primary w-full">
                    ✓ Terminar turno
                  </button>
                </>
              )
            })()}

          </div>
        )}

        {/* AI turn indicator */}
        {!isHuman && pending !== 'game_over' && (
          <div className="glass-card px-6 py-3 text-center animate-pulse">
            <p className="text-bfa-cream/60 text-sm">🤖 Turno de {player.name}…</p>
          </div>
        )}
      </div>

      {/* Trade composer modal (multi only) */}
      {mode === 'multi' && showTrade && player && (() => {
        const others = game.players.filter(p => p.id !== player.id && !p.bankrupt)
        if (others.length === 0) { setShowTrade(false); return null }
        return (
          <TradeComposeModal
            me={player}
            others={others}
            board={game.board}
            onClose={() => setShowTrade(false)}
          />
        )
      })()}
    </>
  )
}
