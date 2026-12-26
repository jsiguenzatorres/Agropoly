import { TokenIcon } from './TokenIcon'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getNetWorth, HOTEL_LEVEL, WEALTH_VICTORY } from '@agropoly/game-engine'
import type { Player, BoardSpace } from '@agropoly/game-engine'
import { useGameStore } from '../../store/gameStore'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { GLOSARIO } from '../../lib/glosario'
import { recordResult } from '../../lib/stats'
import { checkGameEndUnlocks } from '../../lib/achievements'
import { dispatchUnlocks } from '../../store/achievementToastStore'
import { track } from '../../lib/analytics'
import { buildShareCardModel } from '../../lib/share-card'
import { shareResult, SHARE_MESSAGES } from '../../lib/share-result'
import { playHaptic } from '../../lib/haptics'
import { Confetti } from './Confetti'
import { PlayerLedger } from './PlayerLedger'
import { LearningReport } from './LearningReport'
import { RIGHTS_LINE } from '../../lib/rights'
import { usePresentationStore } from '../../store/presentationStore'


const VICTORY_KEYFRAMES = `
@keyframes victory-enter {
  0%   { opacity: 0; transform: scale(0.85); }
  60%  { opacity: 1; transform: scale(1.04); }
  100% { opacity: 1; transform: scale(1); }
}
`

interface PlayerStats {
  player: Player
  netWorth: number
  propCount: number
  houseCount: number
  hotelCount: number
  isWinner: boolean
}

function computeStats(players: Player[], board: BoardSpace[], winnerId: string | null): PlayerStats[] {
  return players.map(p => {
    let propCount = 0, houseCount = 0, hotelCount = 0
    board.forEach(sp => {
      if (sp.ownerId !== p.id) return
      propCount++
      const lvl = sp.buildings ?? 0
      if (lvl >= HOTEL_LEVEL) hotelCount++
      else if (lvl > 0) houseCount += lvl
    })
    return {
      player: p,
      netWorth: getNetWorth(p, board),
      propCount,
      houseCount,
      hotelCount,
      isWinner: p.id === winnerId,
    }
  }).sort((a, b) => Number(b.isWinner) - Number(a.isWinner) || b.netWorth - a.netWorth)
}

export function VictoryScreen({ mode }: { mode: 'solo' | 'multi' }) {
  const navigate = useNavigate()

  const soloGame      = useGameStore(s => s.game)
  const soloPending   = useGameStore(s => s.pending)
  const soloReset     = useGameStore(s => s.reset)
  const conceptosVist = useGameStore(s => s.conceptosVistos)

  const multiGame    = useMultiplayerStore(s => s.game)
  const multiPending = useMultiplayerStore(s => s.pending)
  const multiDisc    = useMultiplayerStore(s => s.disconnect)
  const rematch      = useMultiplayerStore(s => s.rematch)
  const rematchVotes = useMultiplayerStore(s => s.rematchVotes)
  const absentIds    = useMultiplayerStore(s => s.absentIds)
  const isSpectator  = useMultiplayerStore(s => s.isSpectator)

  const game    = mode === 'multi' ? multiGame    : soloGame
  const pending = mode === 'multi' ? multiPending : soloPending

  const isOver = pending === 'game_over' && !!game

  // Antes del resultado se ve la escena del final (la cosecha o el respaldo)
  const inScene = usePresentationStore(s => s.busy.includes('scene'))
  const [ready, setReady] = useState(false)
  const [show, setShow] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [shareMsg, setShareMsg] = useState('')
  useEffect(() => {
    if (!isOver) { setReady(false); setShow(false); return }
    if (inScene) return
    const t = setTimeout(() => setReady(true), 50)
    const t2 = setTimeout(() => setShow(true), 100)
    return () => { clearTimeout(t); clearTimeout(t2) }
  }, [isOver, inScene])

  // Record local stats for adaptive onboarding (solo mode only; multi handled server-side)
  const myId = useMultiplayerStore.getState().mySessionId
  useEffect(() => {
    if (!isOver || !game) return
    const winnerId = game.winner ?? null
    const humanPlayer = mode === 'solo'
      ? game.players.find(p => !p.isAI)
      : game.players.find(p => p.id === myId)
    if (!humanPlayer) return
    const isWinner = humanPlayer.id === winnerId
    recordResult(isWinner)
    // Analytics: game ended event
    const winnerObj = game.players.find(p => p.id === winnerId)
    const survivors = game.players.filter(p => !p.bankrupt).length
    // La victoria es por patrimonio (efectivo + propiedades), no solo por efectivo
    const reason = winnerObj && getNetWorth(winnerObj, game.board) >= WEALTH_VICTORY
      ? 'wealth'
      : survivors <= 1
        ? 'last_standing'
        : 'timeout'
    track('game_ended', {
      mode,
      reason,
      winnerName: winnerObj?.name ?? null,
      winnerToken: winnerObj?.tokenId ?? null,
      humanWon: isWinner,
      bankruptCount: game.players.filter(p => p.bankrupt).length,
      turns: game.turnCount,
      durationMs: Date.now() - (useGameStore.getState().startedAt || Date.now()),
    })
    // Achievement end-of-game checks
    const myStats = stats.find(s => s.player.id === humanPlayer.id)
    if (myStats) {
      const wasMortgaged = game.board.some(sp => sp.ownerId === humanPlayer.id && sp.mortgaged)
      const unlocks = checkGameEndUnlocks({
        isWinner, netWorth: myStats.netWorth,
        wasMortgaged, hadEduMode: !!game.educationalMode,
      })
      dispatchUnlocks(unlocks)
    }
  }, [isOver, game?.winner]) // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo<PlayerStats[]>(() => {
    if (!game) return []
    return computeStats(game.players, game.board, game.winner ?? null)
  }, [game])

  if (!isOver || !game || !ready) return null
  const winner = stats.find(s => s.isWinner) ?? stats[0]
  // Ganó por límite de turnos: nadie llegó a la meta y todavía quedaban varios en juego
  const byTurnLimit = !!game.turnLimit && (game.round ?? 1) >= game.turnLimit
    && !!winner && winner.netWorth < WEALTH_VICTORY && game.players.filter(p => !p.bankrupt).length > 1

  const mine = mode === 'solo' ? game.players.find(p => !p.isAI) : isSpectator ? undefined : game.players.find(p => p.id === myId)
  const seeded = !!mine && mine.id !== game.winner

  // Tarjeta de resultado: se dibuja en el navegador y se comparte con la hoja nativa
  // (WhatsApp, etc.). Sin soporte, se descarga la imagen y se copia el texto.
  const handleShare = async () => {
    if (sharing) return
    setSharing(true)
    setShareMsg('')
    try {
      const myIdNow = useMultiplayerStore.getState().mySessionId
      const human = mode === 'solo'
        ? game.players.find(p => !p.isAI)
        : game.players.find(p => p.id === myIdNow)
      const humanIndex = human ? stats.findIndex(s => s.player.id === human.id) : -1
      const winnerIndex = Math.max(0, stats.findIndex(s => s.isWinner))
      const model = buildShareCardModel({
        players: stats.map(s => ({
          name: s.player.name, tokenId: s.player.tokenId, netWorth: s.netWorth,
          propCount: s.propCount, bankrupt: s.player.bankrupt,
        })),
        winnerIndex,
        humanIndex: humanIndex >= 0 ? humanIndex : null,
        turns: game.turnCount,
        mode,
        concepts: mode === 'solo' && game.educationalMode
          ? conceptosVist.map(id => GLOSARIO[id]?.termino ?? id)
          : [],
        url: `${window.location.origin}/`,
      })
      const { renderShareCard } = await import('../../lib/share-card-render')
      const blob = await renderShareCard(model)
      track('share_card_generated', { mode, players: stats.length, humanWon: humanIndex >= 0 && humanIndex === winnerIndex })
      const outcome = await shareResult({
        blob, text: model.text, title: 'AGROPOLY BFA', filename: 'agropoly-resultado.jpg',
      })
      if (outcome !== 'cancelled' && outcome !== 'failed') {
        track('share_card_shared', { mode, method: outcome })
        playHaptic('achievement')
      }
      setShareMsg(SHARE_MESSAGES[outcome])
    } catch {
      setShareMsg(SHARE_MESSAGES.failed)
    } finally {
      setSharing(false)
    }
  }

  const handleHome = () => {
    if (mode === 'multi') multiDisc()
    else soloReset()
    navigate('/')
  }
  const handleAgain = () => {
    if (mode === 'multi') { multiDisc(); navigate('/lobby') }
    else { soloReset(); navigate('/lobby') }
  }

  return (
    <>
      <style>{VICTORY_KEYFRAMES}</style>
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'radial-gradient(ellipse at center, rgba(13,43,20,0.92) 0%, rgba(0,0,0,0.94) 75%)',
          backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
          overflowY: 'auto',
          padding: '16px',
          opacity: show ? 1 : 0,
          transition: 'opacity 0.4s ease',
        }}
      >
        <Confetti />

        <div
          style={{
            position: 'relative', zIndex: 1,
            maxWidth: '560px', width: '100%', margin: 'auto 0',
            background: 'linear-gradient(180deg, rgba(27,107,47,0.4) 0%, rgba(13,43,20,0.6) 100%)',
            border: '2px solid rgba(245,197,24,0.5)',
            borderRadius: '24px',
            padding: '20px',
            boxShadow: '0 30px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(245,197,24,0.15) inset',
            animation: show ? 'victory-enter 0.6s cubic-bezier(0.34,1.56,0.64,1) both' : 'none',
            display: 'flex', flexDirection: 'column', gap: '20px',
          }}
        >
          {/* Trophy + winner */}
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '72px', lineHeight: 1, filter: 'drop-shadow(0 0 24px rgba(245,197,24,0.5))' }}>
              🏆
            </div>
            <p style={{
              color: 'rgba(245,232,200,0.6)', fontSize: '11px',
              letterSpacing: '0.25em', fontFamily: 'monospace',
              margin: '12px 0 4px',
            }}>
              GANADOR
            </p>
            <h2 style={{
              color: '#F5C518', fontSize: '32px', fontWeight: 800,
              margin: 0, textShadow: '0 0 24px rgba(245,197,24,0.3)',
            }}>
              <TokenIcon id={winner.player.tokenId} size={56} mood="party" /> {winner.player.name}
            </h2>
            <p style={{ color: 'rgba(245,232,200,0.7)', fontSize: '13px', margin: '6px 0 0' }}>
              Patrimonio final: <span style={{ color: '#F5C518', fontWeight: 700 }}>ƒ{winner.netWorth.toLocaleString()}</span>
            </p>
            {byTurnLimit && (
              <p style={{ color: 'rgba(245,232,200,0.6)', fontSize: '12px', margin: '4px 0 0' }}>
                🏁 Se cumplieron los {game.turnLimit} turnos: gana el mayor patrimonio.
              </p>
            )}
          </div>

          {/* Stats per player */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <p style={{
              color: 'rgba(245,232,200,0.5)', fontSize: '10px',
              letterSpacing: '0.2em', fontFamily: 'monospace', margin: 0,
            }}>
              RESULTADO FINAL
            </p>
            {stats.map((s, i) => (
              <PlayerLedger key={s.player.id} player={s.player} board={game.board} place={i + 1} isWinner={s.isWinner} />
            ))}
          </div>

          {/* Quien no ganó tiene su semilla sembrada para la próxima */}
          {seeded && (
            <p data-testid="seed-waiting" style={{
              margin: 0, padding: '10px 12px', textAlign: 'center', fontSize: '13px', fontWeight: 700, color: '#CFEFA0',
              background: 'rgba(141,184,42,0.14)', border: '1px solid rgba(141,184,42,0.4)', borderRadius: '10px',
            }}>
              🌱 Tu semilla ya está sembrada: te espera en la próxima partida.
            </p>
          )}

          {/* Cierre educativo: lo que decidió quien juega y lo que se lleva a casa */}
          {game.educationalMode && !(mode === 'multi' && isSpectator) && <LearningReport mode={mode} />}

          {/* Concepts seen (educational mode only) */}
          {mode === 'solo' && game.educationalMode && conceptosVist.length > 0 && (
            <div style={{
              padding: '10px 12px',
              background: 'rgba(46,139,74,0.1)',
              border: '1px solid rgba(46,139,74,0.3)',
              borderRadius: '10px',
            }}>
              <p style={{ color: '#F5C518', fontSize: '11px', fontWeight: 700,
                          margin: '0 0 6px', fontFamily: 'monospace', letterSpacing: '0.1em' }}>
                📚 CONCEPTOS QUE PRACTICASTE ({conceptosVist.length})
              </p>
              <p style={{ color: 'rgba(245,232,200,0.75)', fontSize: '11px',
                          margin: 0, lineHeight: 1.5 }}>
                {conceptosVist.map(id => GLOSARIO[id]?.termino ?? id).join(' · ')}
              </p>
            </div>
          )}

          {/* Meta */}
          <p style={{
            color: 'rgba(245,232,200,0.4)', fontSize: '11px',
            margin: 0, textAlign: 'center', fontFamily: 'monospace',
          }}>
            {game.turnCount} turnos jugados · modo {mode}
          </p>

          {/* Compartir resultado */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
            <button onClick={handleShare} disabled={sharing} className="btn-secondary" style={{ width: '100%' }}>
              {sharing ? 'Preparando tarjeta…' : '📤 Compartir resultado'}
            </button>
            <p role="status" aria-live="polite" style={{
              color: 'rgba(245,232,200,0.7)', fontSize: '11px', margin: 0,
              textAlign: 'center', minHeight: '14px', fontFamily: 'monospace',
            }}>
              {shareMsg}
            </p>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '0' }}>
            <button onClick={handleHome} className="btn-secondary" style={{ flex: 1 }}>
              Inicio
            </button>
            <button onClick={handleAgain} className="btn-gold" style={{ flex: 1 }}>
              🔄 Nueva partida
            </button>
          </div>
          {mode === 'multi' && !isSpectator && (() => {
            const meVoted = rematchVotes.includes(myId)
            const here = (multiGame?.players ?? []).filter(p => !absentIds.includes(p.id))
            const voted = here.filter(p => rematchVotes.includes(p.id)).length
            return (
              <button
                onClick={rematch}
                disabled={meVoted || here.length < 2}
                data-testid="rematch-btn"
                className="btn-gold"
                style={{ width: '100%', marginTop: '10px' }}
              >
                {meVoted ? `✋ Esperando revancha… ${voted}/${here.length}` : `⚔️ Revancha con la misma sala (${voted}/${here.length})`}
              </button>
            )
          })()}

          {/* Brand footer */}
          <div style={{
            marginTop: '14px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            opacity: 0.5,
          }}>
            <img src="/logo-bfa.png" alt="BFA" style={{ height: '26px', width: 'auto' }} />
            <span style={{ color: '#FDF8EE', fontSize: '10px', fontFamily: 'monospace', letterSpacing: '0.2em' }}>
              PRESENTADO POR BFA · EL SALVADOR
            </span>
          </div>
          <p style={{ marginTop: '6px', textAlign: 'center', color: 'rgba(253,248,238,0.55)', fontSize: '10px', lineHeight: 1.4 }}>
            {RIGHTS_LINE}
          </p>
        </div>
      </div>
    </>
  )
}
