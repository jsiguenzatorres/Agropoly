// Cinemática de viaje: cuando un jugador humano avanza, su mascota recorre en
// carreta las casillas reales de la tirada antes de que la ficha se mueva.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { BOARD_DATA } from '@agropoly/game-engine'
import { useActiveGame, useActiveGameId, useActiveLastDice, useGameMode } from '../../store/GameModeContext'
import { useMultiplayerStore } from '../../store/multiplayerStore'
import { scenesOn, seen } from '../../scenes/when'
import { moveScene } from '../../scenes/scene-rules'
import { useTravelStore } from '../../store/travelStore'
import { ownerTag } from '../../lib/announcements'

const BoardCinematicScene = lazy(() => import('../three/BoardCinematicScene'))

// La casilla de llegada manda; si no es especial, decide el dado del clima.
function ambiance(dest: number, climate?: string) {
  const type = BOARD_DATA[dest].type
  if (type === 'free' || type === 'go') return { theme: 'feria' as const }
  if (type === 'riesgo' || type === 'jail' || type === 'gotojail') return { theme: 'invierno' as const, storm: true }
  if (climate === 'tormenta') return { theme: 'invierno' as const, storm: true }
  if (climate === 'lluvia') return { theme: 'invierno' as const }
  return { theme: 'campo' as const, rainbow: climate === 'arcoiris' }
}

const DICE_SETTLE_MS = 2600   // esperar a los dados y al dado del clima
const MAX_STEPS = 12          // en saltos largos por carta solo se ve el tramo final

function path(from: number, to: number): number[] {
  const fwd = (to - from + 40) % 40
  const back = fwd > 34            // retrocesos cortos por carta
  const count = back ? 40 - fwd : fwd
  const out = [from]
  for (let i = 1; i <= count; i++) out.push((from + (back ? -i : i) + 40) % 40)
  return out.slice(-(MAX_STEPS + 1))
}

type Trip = {
  key: number; route: number[]; tokenId: string; name: string; quick: boolean
  owners: Record<number, { text: string; own: boolean }>
} & ReturnType<typeof ambiance>

export function TravelCinematic() {
  const game = useActiveGame()
  const gameId = useActiveGameId()
  const lastDice = useActiveLastDice()
  const mode = useGameMode()
  const mySessionId = useMultiplayerStore(s => s.mySessionId)
  const setActive = useTravelStore(s => s.setActive)
  const positions = useRef<Record<string, number>>({})
  const seenDice = useRef<unknown>(null)
  const seenGame = useRef<unknown>(null)
  const timer = useRef<number>()
  const [trip, setTrip] = useState<Trip | null>(null)

  const finish = useCallback(() => {
    window.clearTimeout(timer.current)
    setTrip(null)
    setActive(false)
  }, [setActive])

  useEffect(() => {
    positions.current = {}
    finish()
  }, [gameId, finish])

  useEffect(() => {
    if (!game) return
    const rolled = lastDice !== null && lastDice !== seenDice.current
    seenDice.current = lastDice
    const newGame = seenGame.current !== gameId
    seenGame.current = gameId
    for (const p of game.players) {
      const prev = positions.current[p.id]
      positions.current[p.id] = p.position
      if (newGame || prev === undefined || prev === p.position || p.isAI) continue
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) continue
      // Lo que a mi ficha le cuenta una escena, la carreta no lo repite ni lo alarga
      const mine = scenesOn() && (mode === 'solo' || p.id === mySessionId)
      if (mine && p.jailed) continue
      // Al pasar se ve de quién es cada casilla, sin narrarlo
      const owners: Trip['owners'] = {}
      for (const space of game.board) {
        const tag = ownerTag(space, game.players, p.id)
        if (tag) owners[space.id] = tag
      }
      const next = { key: Date.now(), route: path(prev, p.position), tokenId: p.tokenId, name: p.name, owners, quick: mine && moveScene(prev, p.position, seen) !== null, ...ambiance(p.position, game.climate) }
      window.clearTimeout(timer.current)
      setActive(true)
      timer.current = window.setTimeout(() => setTrip(next), rolled ? DICE_SETTLE_MS : 0)
    }
  }, [game?.players.map(p => p.position).join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => finish(), [finish])

  if (!trip) return null
  return (
    <div className="fixed inset-0 z-[80]">
      <Suspense fallback={null}>
        <BoardCinematicScene
          key={trip.key} route={trip.route} tokenId={trip.tokenId} playerName={trip.name}
          theme={trip.theme} storm={trip.storm} rainbow={trip.rainbow} quick={trip.quick} owners={trip.owners} onDone={finish}
        />
      </Suspense>
      <button
        onClick={finish}
        className="absolute bottom-8 right-5 rounded-full bg-black/50 px-5 py-2 text-sm text-white backdrop-blur"
      >
        Saltar ⏭
      </button>
    </div>
  )
}
