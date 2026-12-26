// Decide cuándo se ve cada escena corta: espera a que terminen los dados y la carreta, la muestra solo a quien le pasó
// y mientras tanto pone a esperar a los personajes, a la computadora y a la pantalla final.
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { useGameSource } from '../../store/useGameSource'
import { useGameStore } from '../../store/gameStore'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { usePresentationStore } from '../../store/presentationStore'
import { useTravelStore } from '../../store/travelStore'
import { useLearningStore } from '../../store/learningStore'
import { buildReport } from '../../lib/farm-report'
import { plantSeed } from '../../lib/seed'
import { enqueue, isBrief, isNewGame, sceneData, sceneFor, snapOf, type Queued, type Snap } from '../../scenes/scene-rules'
import { scenesOn } from '../../scenes/when'
import type { SceneId } from '../../scenes/types'

type Player = ComponentType<{ id: SceneId; data: Queued['data']; brief?: boolean; onEnd: () => void }>
let loading: Promise<Player | null> | undefined
/** Se baja aparte y con calma; si la red falla, la partida sigue sin escena. */
const loadPlayer = () => loading ??= import('../../scenes/ScenePlayer').then(m => m.ScenePlayer as Player).catch(() => { loading = undefined; return null })

const KEY = 'scene'
const MAX_WAIT_MS = 25_000   // dados + carreta más lentos; después de eso, la escena ya no viene al caso
const SETTLE_MS = 300        // los dados avisan que están rodando un instante después de la jugada
const WAIT_FOR = ['dice', 'climate', 'auction', 'check', 'intro', 'exit', 'seed']

const mustWait = () => useTravelStore.getState().active || usePresentationStore.getState().busy.some(k => WAIT_FOR.includes(k))

export function SceneDirector({ mode }: { mode: 'solo' | 'multi' }) {
  const { game, pending, mySessionId } = useGameSource(mode)
  const soloId = useGameStore(s => s.gameId), spectator = useMultiplayerStore(s => s.isSpectator)
  const setBusy = usePresentationStore(s => s.setBusy)
  const last = useRef<Snap | null>(null), seen = useRef(new Set<SceneId>()), waiting = useRef<Queued | null>(null), busyPlaying = useRef(false)
  const [playing, setPlaying] = useState<(Queued & { Player: Player }) | null>(null)

  const meId = mode === 'multi' ? spectator ? undefined : mySessionId : game?.players.find(p => !p.isAI)?.id
  const now = game && meId ? snapOf(game, meId, pending === 'game_over', mode === 'solo' ? soloId : 'sala') : null

  useEffect(() => {
    if (!game || !meId || !now) return
    const prev = last.current, id = sceneFor(prev, now)
    last.current = now
    if (isNewGame(prev, now)) { seen.current.clear(); waiting.current = null; if (!busyPlaying.current) setBusy(KEY, false) }
    if (id === 'apoyo') {
      const { diary } = useLearningStore.getState()
      plantSeed(buildReport(diary, game.board).focus)   // la semilla queda aunque no se vea la escena
    }
    const data = id && scenesOn() ? sceneData(game, meId) : null
    if (!id || !data) return
    waiting.current = enqueue(waiting.current, { id, data, brief: isBrief(id, seen.current), at: Date.now() })
    setBusy(KEY, true, 60_000)
    void loadPlayer()
  }, [now?.gameKey, now?.position, now?.jailed, now?.jailTurns, now?.bankrupt, now?.over]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let alive = true
    const free = () => { if (!waiting.current && !busyPlaying.current) setBusy(KEY, false) }
    const timer = window.setInterval(() => {
      const next = waiting.current
      if (!next || busyPlaying.current) return
      const age = Date.now() - next.at
      if (age > MAX_WAIT_MS) { waiting.current = null; free(); return }
      if (age < SETTLE_MS || mustWait()) return
      busyPlaying.current = true
      void loadPlayer().then(Player => {
        if (!alive) return
        const scene = waiting.current
        waiting.current = null
        if (!Player || !scene) { busyPlaying.current = false; free(); return }
        seen.current.add(scene.id)
        setPlaying({ ...scene, Player })
      })
    }, 100)
    const early = window.setTimeout(() => { if (scenesOn()) void loadPlayer() }, 5000)
    return () => { alive = false; window.clearInterval(timer); window.clearTimeout(early); setBusy(KEY, false) }
  }, [setBusy])

  const end = useCallback(() => {
    setPlaying(null)
    busyPlaying.current = false
    if (!waiting.current) setBusy(KEY, false)
  }, [setBusy])

  if (!playing) return null
  const { Player, id, data, brief, at } = playing
  return <Player key={at} id={id} data={data} brief={brief} onEnd={end} />
}
