import { TokenIcon, type Mood } from '../ui/TokenIcon'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Environment, Text, Html } from '@react-three/drei'
// Fuente local para el texto 3D: sin esto troika la descarga de un CDN y falla sin internet.
import boardFontUrl from '@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff?url'
import { EffectComposer, Bloom, Vignette, SMAA } from '@react-three/postprocessing'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { Group, Mesh } from 'three'
import { BOARD_DATA } from '@agropoly/game-engine'
import {
  useActiveGame, useActiveBoardSpace, useActivePlayers,
  useActiveCurrentIdx, useActiveGameId, useActiveSetMoving, useActiveLastDice,
} from '../../store/GameModeContext'
import { BENCH, getBenchSeat, getBoardPosition, getBoardSide, getTokenOffset } from '../../lib/board-positions'
import { sfx } from '../../lib/sfx'
import { getTileTexture } from '../../lib/tile-texture'
import { getCenterMapTexture } from '../../lib/es-map-texture'
import { useInspectorStore } from '../../store/inspectorStore'
import { currentFx } from '../../lib/fx-settings'
import { useResolvedFx } from '../../lib/use-resolved-fx'
import { tokenIdle } from '../../lib/scene-life'
import { requestCameraShot } from '../../store/cameraFxStore'
import {
  BUILD_GEO, CinematicCamera, CloudShadows, LivingLights, PopIn, RegionWeather, WavingFlag,
  facingRotation,
} from './LivingScene'
import { useTravelStore } from '../../store/travelStore'
import { Bench } from './Bench'
import { usePresentationStore } from '../../store/presentationStore'

// ─── Colors ───────────────────────────────────────────────────────────────────

const GROUP_COLOR: Record<number, string> = {
  0: '#8B1A8B', 1: '#009FDF', 2: '#D6006E', 3: '#E8610C',
  4: '#C0392B', 5: '#D4AC00', 6: '#00913A', 7: '#00297A',
}
const SPACE_COLOR: Record<string, string> = {
  go: '#F5C518', jail: '#E8A020', free: '#2E8B4A', gotojail: '#C0392B',
  tax: '#7B5228', cosecha: '#1B6B2F', riesgo: '#4A1A4A',
  station: '#555555', utility: '#888888',
}
const TOKEN_COLOR: Record<string, string> = {
  maiz: '#F5C518', cafe: '#7B4A2D', vaca: '#EEEEEE',
  tractor: '#2E8B4A', milpa: '#80C070', pez: '#009FDF',
  verduras: '#E8473B', cerdo: '#F48FA8', ternero: '#F28C1B', ternera: '#1D3F7E',
}

// ─── Tile ─────────────────────────────────────────────────────────────────────

function BoardTile({ id }: { id: number }) {
  const space = BOARD_DATA[id]
  const side = getBoardSide(id)
  const corner = side === 'corner'
  const texture = useMemo(() => getTileTexture(id, side), [id, side])
  const openInspector = useInspectorStore(s => s.open)
  if (!space) return null
  const pos  = getBoardPosition(id)
  const color  = space.type === 'prop' ? GROUP_COLOR[space.group] : SPACE_COLOR[space.type] ?? '#444'
  const w = corner ? 1.05 : 0.83
  const d = corner ? 1.05 : 0.90
  const inset = corner ? 0 : 0.44
  let x = pos[0], z = pos[2]
  if (side === 'bottom') z -= inset
  if (side === 'top')    z += inset
  if (side === 'left')   x += inset
  if (side === 'right')  x -= inset
  const vert = side === 'left' || side === 'right'

  // Y-rotation so the printed face points toward the board center
  let yRot = 0
  if (side === 'top')    yRot = Math.PI       // tile prints upside-down so it reads from outside
  if (side === 'left')   yRot = Math.PI / 2
  if (side === 'right')  yRot = -Math.PI / 2

  // BoxGeometry face order: [+X, -X, +Y, -Y, +Z, -Z].
  // The top face is index 2 — we give it the printed texture, sides get the group color.
  return (
    <mesh
      position={[x, 0.03, z]}
      rotation={[0, yRot, 0]}
      receiveShadow
      onClick={(e) => { e.stopPropagation(); openInspector(id) }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <boxGeometry args={vert ? [d, 0.06, w] : [w, 0.06, d]} />
      {/* Side materials (5 of them) share the group/space color; top face uses the printed texture */}
      <meshStandardMaterial attach="material-0" color={color} roughness={0.55} />
      <meshStandardMaterial attach="material-1" color={color} roughness={0.55} />
      <meshStandardMaterial attach="material-2" map={texture} roughness={0.45} metalness={0.05} />
      <meshStandardMaterial attach="material-3" color={color} roughness={0.55} />
      <meshStandardMaterial attach="material-4" color={color} roughness={0.55} />
      <meshStandardMaterial attach="material-5" color={color} roughness={0.55} />
    </mesh>
  )
}

function OwnerDot({ id }: { id: number }) {
  const space = useActiveBoardSpace(id)
  const players = useActivePlayers()
  if (!space?.ownerId || space.type !== 'prop') return null
  const owner = players?.find(p => p.id === space.ownerId)
  if (!owner) return null
  const pos = getBoardPosition(id)
  const color = TOKEN_COLOR[owner.tokenId] ?? '#fff'
  const isMortgaged = !!space.mortgaged
  return (
    <group>
      <mesh position={[pos[0], 0.13, pos[2]]}>
        <cylinderGeometry args={[0.07, 0.07, 0.07, 8]} />
        <meshStandardMaterial
          color={isMortgaged ? '#555' : color}
          emissive={isMortgaged ? '#000' : color}
          emissiveIntensity={isMortgaged ? 0 : 0.5}
        />
      </mesh>
      {isMortgaged && (
        // Red "MORTGAGED" tag floating above the tile
        <mesh position={[pos[0], 0.30, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.10, 0.16, 16]} />
          <meshBasicMaterial color="#C0392B" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  )
}

const HOUSE_WALL = '#4CAF70'
const HOUSE_ROOF = '#2E5C3A'
const HOUSE_DOOR = '#6B4423'
const HOUSE_WINDOW = '#F5C518'

function Buildings({ id, living }: { id: number; living: boolean }) {
  const space = useActiveBoardSpace(id)
  if (!space || space.type !== 'prop' || !space.buildings) return null
  const pos  = getBoardPosition(id)
  const side = getBoardSide(id)
  const lvl  = space.buildings
  const isHotel = lvl >= 5
  const rotY = facingRotation(id)

  // Place buildings along the inner edge of the tile (toward board center)
  const inset = 0.30
  let cx = pos[0], cz = pos[2]
  if (side === 'bottom') cz -= inset
  if (side === 'top')    cz += inset
  if (side === 'left')   cx += inset
  if (side === 'right')  cx -= inset

  if (isHotel) {
    // Centro de Servicio BFA: edificio dorado con techo verde, franja crema, puerta, ventanas y bandera.
    return (
      <group position={[cx, 0.16, cz]} rotation={[0, rotY, 0]}>
        <PopIn key="hotel" living={living}>
          <mesh geometry={BUILD_GEO.body} castShadow>
            <meshStandardMaterial color="#EFC03A" roughness={0.5} />
          </mesh>
          <mesh geometry={BUILD_GEO.slab} position={[0, 0.115, 0]} castShadow>
            <meshStandardMaterial color="#1B6B2F" roughness={0.5} />
          </mesh>
          <mesh geometry={BUILD_GEO.band} position={[0, 0.06, 0]}>
            <meshStandardMaterial color="#FDF8EE" roughness={0.4} />
          </mesh>
          <mesh geometry={BUILD_GEO.door} position={[0, -0.055, 0.112]}>
            <meshStandardMaterial color="#1B6B2F" roughness={0.6} />
          </mesh>
          <mesh geometry={BUILD_GEO.window} position={[-0.11, -0.02, 0.112]}>
            <meshStandardMaterial color="#9ED3F0" roughness={0.2} metalness={0.3} />
          </mesh>
          <mesh geometry={BUILD_GEO.window} position={[0.11, -0.02, 0.112]}>
            <meshStandardMaterial color="#9ED3F0" roughness={0.2} metalness={0.3} />
          </mesh>
          <WavingFlag living={living} position={[0.14, 0.13, -0.06]} />
        </PopIn>
      </group>
    )
  }

  // 1-4 Puntos de Atención: casitas con puerta y ventana, repartidas a lo largo de la casilla
  const vert = side === 'left' || side === 'right'
  const spacing = 0.16
  const start = -((lvl - 1) * spacing) / 2
  const houses = Array.from({ length: lvl }, (_, i) => {
    const off = start + i * spacing
    const hx = vert ? cx : cx + off
    const hz = vert ? cz + off : cz
    return (
      <group key={i} position={[hx, 0.08, hz]} rotation={[0, rotY, 0]}>
        <PopIn living={living}>
          <mesh geometry={BUILD_GEO.wall} castShadow>
            <meshStandardMaterial color={HOUSE_WALL} roughness={0.5} metalness={0.1} />
          </mesh>
          <mesh geometry={BUILD_GEO.roof} position={[0, 0.10, 0]} rotation={[0, Math.PI / 4, 0]}>
            <meshStandardMaterial color={HOUSE_ROOF} roughness={0.6} />
          </mesh>
          <mesh geometry={BUILD_GEO.doorZ} position={[-0.025, -0.03, 0.067]}>
            <meshStandardMaterial color={HOUSE_DOOR} roughness={0.7} />
          </mesh>
          <mesh geometry={BUILD_GEO.windowZ} position={[0.03, 0.02, 0.067]}>
            <meshStandardMaterial color={HOUSE_WINDOW} emissive={HOUSE_WINDOW} emissiveIntensity={0.35} />
          </mesh>
        </PopIn>
      </group>
    )
  })
  return <>{houses}</>
}

// Per-token mascot emoji shown on a billboard above each piece so the player
// can identify their mascot at a glance from any camera angle.

// La ficha reacciona a su saldo: celebra al cobrar y se entristece al pagar.
function BadgeIcon({ id, balance, active }: { id: string; balance: number; active: boolean }) {
  const prev = useRef(balance)
  const [mood, setMood] = useState<Mood | null>(null)
  useEffect(() => {
    if (balance !== prev.current) setMood(balance > prev.current ? 'party' : 'sad')
    prev.current = balance
    const t = setTimeout(() => setMood(null), 2700)
    return () => clearTimeout(t)
  }, [balance])
  return <TokenIcon id={id} mood={mood ?? (active ? 'turn' : 'wait')} />
}

// ─── Token shapes per tokenId ──────────────────────────────────────────────

function TokenShape({ tokenId, color, tailRef }: { tokenId: string; color: string; tailRef?: React.RefObject<Group> }) {
  switch (tokenId) {
    case 'maiz':
      return (
        <group>
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.10, 0.12, 0.28, 10]} />
            <meshStandardMaterial color={color} roughness={0.2} metalness={0.4} emissive={color} emissiveIntensity={0.2} />
          </mesh>
          {/* hoja */}
          <mesh position={[0.09, 0.14, 0]} rotation={[0, 0, 0.5]}>
            <coneGeometry args={[0.06, 0.20, 6]} />
            <meshStandardMaterial color="#4CAF70" roughness={0.4} />
          </mesh>
        </group>
      )
    case 'cafe':
      return (
        <mesh>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color={color} roughness={0.15} metalness={0.5} emissive={color} emissiveIntensity={0.15} />
        </mesh>
      )
    case 'vaca':
      return (
        <group>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.22, 0.18, 0.14]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          {/* cabeza */}
          <mesh position={[0, 0.14, 0.07]}>
            <boxGeometry args={[0.14, 0.12, 0.12]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          {/* cola (se mueve con el escenario vivo) */}
          <group ref={tailRef} position={[0, 0.05, -0.075]}>
            <mesh position={[0, -0.05, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.1, 6]} />
              <meshStandardMaterial color="#C9C9C9" roughness={0.6} />
            </mesh>
          </group>
        </group>
      )
    case 'tractor':
      return (
        <group>
          {/* cuerpo */}
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.24, 0.12, 0.18]} />
            <meshStandardMaterial color={color} roughness={0.3} metalness={0.6} />
          </mesh>
          {/* cabina */}
          <mesh position={[-0.04, 0.08, 0]}>
            <boxGeometry args={[0.14, 0.10, 0.14]} />
            <meshStandardMaterial color="#1B4A25" roughness={0.3} metalness={0.5} />
          </mesh>
          {/* rueda trasera */}
          <mesh position={[0.10, -0.04, 0.10]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.07, 0.025, 6, 12]} />
            <meshStandardMaterial color="#222" roughness={0.8} />
          </mesh>
          <mesh position={[0.10, -0.04, -0.10]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.07, 0.025, 6, 12]} />
            <meshStandardMaterial color="#222" roughness={0.8} />
          </mesh>
        </group>
      )
    case 'milpa':
      // Mata de maíz: caña, dos hojas, espiga dorada y elote
      return (
        <group>
          <mesh>
            <cylinderGeometry args={[0.04, 0.055, 0.34, 8]} />
            <meshStandardMaterial color={color} roughness={0.5} emissive={color} emissiveIntensity={0.15} />
          </mesh>
          {[-1, 1].map(k => (
            <mesh key={k} position={[k * 0.11, -0.02 + k * 0.03, 0]} rotation={[0, 0, k * -0.95]} scale={[0.28, 1, 0.18]}>
              <sphereGeometry args={[0.14, 8, 8]} />
              <meshStandardMaterial color="#3E9B3A" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[0, 0.23, 0]}>
            <coneGeometry args={[0.06, 0.13, 6]} />
            <meshStandardMaterial color="#F2C230" emissive="#F2C230" emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[0.06, 0.03, 0.04]} rotation={[0, 0, -0.45]} scale={[0.5, 1, 0.5]}>
            <sphereGeometry args={[0.085, 8, 8]} />
            <meshStandardMaterial color="#FFD43B" roughness={0.4} />
          </mesh>
        </group>
      )
    case 'verduras':
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.13, 10, 10]} />
            <meshStandardMaterial color={color} roughness={0.3} emissive={color} emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <coneGeometry args={[0.07, 0.08, 6]} />
            <meshStandardMaterial color="#3FA34D" />
          </mesh>
        </group>
      )
    case 'cerdo':
      return (
        <group>
          <mesh>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshStandardMaterial color={color} roughness={0.4} />
          </mesh>
          {[-0.08, 0.08].map(x => (
            <mesh key={x} position={[x, 0.15, 0]}>
              <coneGeometry args={[0.045, 0.09, 6]} />
              <meshStandardMaterial color={color} />
            </mesh>
          ))}
          <mesh position={[0, -0.02, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.05, 10]} />
            <meshStandardMaterial color="#E06C8A" />
          </mesh>
        </group>
      )
    case 'pez':
      return (
        <group rotation={[0, Math.PI / 4, 0]}>
          <mesh scale={[1.5, 0.75, 1.0]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color={color} roughness={0.15} metalness={0.5} emissive={color} emissiveIntensity={0.2} />
          </mesh>
          {/* cola (aleteo con el escenario vivo) */}
          <group ref={tailRef} position={[-0.14, 0, 0]}>
            <mesh position={[-0.02, 0, 0]} rotation={[0, 0, Math.PI / 4]}>
              <coneGeometry args={[0.06, 0.10, 4]} />
              <meshStandardMaterial color={color} roughness={0.2} metalness={0.4} />
            </mesh>
          </group>
        </group>
      )
    default:
      return (
        <mesh>
          <capsuleGeometry args={[0.09, 0.22, 4, 8]} />
          <meshStandardMaterial color={color} roughness={0.25} emissive={color} emissiveIntensity={0.15} />
        </mesh>
      )
  }
}

// ─── Animated Player Token ────────────────────────────────────────────────────

function computeSteps(from: number, to: number): number[] {
  if (from === to) return []
  const fwd = (to - from + 40) % 40
  const bwd = 40 - fwd
  const useBack = bwd < fwd && bwd <= 6  // only go backward for short card moves
  const count = useBack ? bwd : fwd
  const dir   = useBack ? -1 : 1
  const steps: number[] = []
  let p = from
  for (let i = 0; i < count; i++) {
    p = (p + dir + 40) % 40
    steps.push(p)
  }
  return steps
}

const STEP_INTERVAL = 0.13  // seconds per space

// Wait for the Rapier dice overlay to settle before the token starts walking
// when the position change was caused by a dice roll. Card-driven teleports
// (move_to, go_to_jail) skip this wait because lastDice didn't change.
const DICE_SETTLE_MS = 2000

function AnimatedPlayerToken({ playerIndex, living }: { playerIndex: number; living: boolean }) {
  const game      = useActiveGame()
  const gameId    = useActiveGameId()
  const setMoving = useActiveSetMoving()
  const curIdx    = useActiveCurrentIdx()
  const lastDice  = useActiveLastDice()

  const player = game?.players[playerIndex]

  const [visualPos, setVisualPos] = useState(player?.position ?? 0)
  const stepQueue  = useRef<number[]>([])
  const stepTimer  = useRef(0)
  const lastTarget = useRef(player?.position ?? 0)
  const groupRef   = useRef<Group>(null)
  const bobTimer   = useRef(0)
  const lastDiceRef = useRef<string | null>(null)
  const shapeRef   = useRef<Mesh>(null)
  const tailRef    = useRef<Group>(null)
  const seated     = useRef(0)   // 0 = parada en su casilla, 1 = sentada en la banca

  const busyKey = `walk:${playerIndex}`
  const setBusy = usePresentationStore(s => s.setBusy)
  useEffect(() => () => setBusy(`walk:${playerIndex}`, false), [playerIndex, setBusy])

  // Reset visual pos when new game starts
  useEffect(() => {
    setVisualPos(0); stepQueue.current = []; lastTarget.current = 0; lastDiceRef.current = null
  }, [gameId])

  // Queue steps when game position changes. When the change coincides with a
  // brand-new dice roll, delay the start so the Rapier dice can settle first.
  useEffect(() => {
    if (!player) return
    const to = player.position
    if (to === lastTarget.current) return
    const steps = computeSteps(lastTarget.current, to)
    lastTarget.current = to
    if (steps.length === 0) return

    const diceKey = lastDice ? `${lastDice.d1}-${lastDice.d2}` : null
    const diceJustRolled = diceKey !== null && diceKey !== lastDiceRef.current
    lastDiceRef.current = diceKey
    const delay = diceJustRolled ? DICE_SETTLE_MS : 0

    setMoving(true)
    setBusy(busyKey, true)
    const t = setTimeout(() => {
      stepQueue.current = steps
      stepTimer.current = 0
    }, delay)
    return () => clearTimeout(t)
  }, [player?.position]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }, delta) => {
    if (!groupRef.current || !player) return

    // Step animation
    if (stepQueue.current.length > 0 && !useTravelStore.getState().active
        && !usePresentationStore.getState().busy.includes('dice')) {
      stepTimer.current += delta
      if (stepTimer.current >= STEP_INTERVAL) {
        stepTimer.current -= STEP_INTERVAL
        const next = stepQueue.current.shift()!
        setVisualPos(next)
        sfx.step()
        if (stepQueue.current.length === 0) {
          setMoving(false)
          setBusy(busyKey, false)
          // Toma corta de cámara al caer en Riesgo (4.5); las compras la piden desde PurchaseStamp.
          if (BOARD_DATA[next]?.type === 'riesgo') {
            const p = getBoardPosition(next)
            requestCameraShot('riesgo', [p[0], p[2]], currentFx().cinematic)
          }
        }
      }
      // Arc Y during movement
      const progress = stepTimer.current / STEP_INTERVAL
      groupRef.current.position.y = 0.06 + Math.sin(progress * Math.PI) * 0.25
      resetIdle()
    } else {
      // Animación propia en reposo (4.2): cada ficha con su gesto, desfasadas entre sí
      if (living && shapeRef.current) {
        const idle = tokenIdle(player.tokenId, clock.elapsedTime + playerIndex * 1.7)
        shapeRef.current.rotation.z = idle.rotZ
        shapeRef.current.rotation.y = idle.rotY
        shapeRef.current.scale.y = idle.scaleY
        if (tailRef.current) {
          // la cola de la vaca se mece de lado; la del pez aletea
          if (player.tokenId === 'vaca') tailRef.current.rotation.z = idle.tail
          else tailRef.current.rotation.y = idle.tail
        }
      } else {
        resetIdle()
      }
      // Idle bob for active player
      const isActive = playerIndex === curIdx
      if (isActive) {
        bobTimer.current += delta
        groupRef.current.position.y = 0.04 + Math.sin(bobTimer.current * 2.8) * 0.05
      } else {
        groupRef.current.position.y = 0.04
      }
    }
    sitOnBench(groupRef.current, delta)
  })

  /** Con turnos perdidos, la ficha salta a la banca y desde ahí sigue con la vista a quien juega. */
  function sitOnBench(token: Group, delta: number) {
    const goal = player?.jailed && visualPos === 10 && stepQueue.current.length === 0 ? 1 : 0
    if (goal === 0 && seated.current === 0) return
    const speed = delta * (living ? 1.7 : 100)
    seated.current = goal > seated.current ? Math.min(1, seated.current + speed) : Math.max(0, seated.current - speed)
    const u = seated.current * seated.current * (3 - 2 * seated.current)
    const slot = game?.players.filter(p => p.jailed).findIndex(p => p.id === player?.id) ?? 0
    const [sx, sz] = getBenchSeat(Math.max(0, slot)), [bx, , bz] = getBoardPosition(visualPos), [ox, oz] = getTokenOffset(playerIndex)
    token.position.set(bx + ox + (sx - bx - ox) * u, token.position.y * (1 - u) + (BENCH.seat + 0.04) * u + Math.sin(u * Math.PI) * 0.7, bz + oz + (sz - bz - oz) * u)
    const playing = game?.players[curIdx]
    if (shapeRef.current && playing && playing.id !== player?.id) {
      const [x, , z] = getBoardPosition(playing.position)
      shapeRef.current.rotation.y += Math.atan2(x - sx, z - sz) * u
    }
  }

  function resetIdle() {
    const m = shapeRef.current
    if (m && (m.rotation.z !== 0 || m.rotation.y !== 0 || m.scale.y !== 1)) {
      m.rotation.set(0, 0, 0)
      m.scale.y = 1
    }
    if (tailRef.current) tailRef.current.rotation.set(0, 0, 0)
  }

  if (!player || player.bankrupt) return null
  const basePos  = getBoardPosition(visualPos)
  const [ox, oz] = getTokenOffset(playerIndex)
  const color    = TOKEN_COLOR[player.tokenId] ?? '#ffffff'
  const isActive = playerIndex === curIdx

  return (
    <group ref={groupRef} position={[basePos[0] + ox, 0.04, basePos[2] + oz]}>
      {/* Base disk */}
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.17, 0.20, 0.06, 12]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.5} />
      </mesh>
      {/* Token shape */}
      <mesh ref={shapeRef} castShadow position={[0, 0.14, 0]}>
        <TokenShape tokenId={player.tokenId} color={color} tailRef={tailRef} />
      </mesh>
      {/* Mascot emoji badge above the piece — HTML overlay so OS emoji renders.
          The active player's badge is larger, gold-ringed and pulses so it's
          immediately obvious whose turn it is. */}
      <Html
        position={[0, isActive ? 0.7 : 0.55, 0]}
        center
        distanceFactor={6}
        zIndexRange={[10, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <style>{`@keyframes token-badge-pulse {
          0%, 100% { transform: scale(1);    box-shadow: 0 0 0 3px rgba(245,197,24,0.55), 0 0 18px 4px rgba(245,197,24,0.55), 0 2px 6px rgba(0,0,0,0.4); }
          50%      { transform: scale(1.08); box-shadow: 0 0 0 5px rgba(245,197,24,0.75), 0 0 26px 8px rgba(245,197,24,0.7),  0 2px 6px rgba(0,0,0,0.4); }
        }`}</style>
        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width:  isActive ? '50px' : '38px',
            height: isActive ? '50px' : '38px',
            background: '#FDF8EE',
            border: isActive ? '3px solid #F5C518' : `2px solid ${color}`,
            borderRadius: '50%',
            boxShadow: isActive
              ? '0 0 0 3px rgba(245,197,24,0.55), 0 0 18px 4px rgba(245,197,24,0.55), 0 2px 6px rgba(0,0,0,0.4)'
              : '0 2px 6px rgba(0,0,0,0.4), 0 0 0 2px rgba(255,255,255,0.3)',
            fontSize: isActive ? '30px' : '22px',
            lineHeight: 1,
            userSelect: 'none',
            animation: isActive ? 'token-badge-pulse 1.6s ease-in-out infinite' : 'none',
            transition: 'width 0.25s ease, height 0.25s ease, font-size 0.25s ease',
          }}
          title={player.name + (isActive ? ' · turno' : '')}
        >
          <BadgeIcon id={player.tokenId} balance={player.balance} active={isActive} />
        </div>
      </Html>
      {/* Active glow ring */}
      {isActive && (
        <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.20, 0.26, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.6} />
        </mesh>
      )}
    </group>
  )
}

// ─── Board & Lights ───────────────────────────────────────────────────────────

function Board() {
  const mapTex = useMemo(() => getCenterMapTexture(), [])
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[9.8, 9.8]} />
        <meshStandardMaterial color="#0D2B14" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[11.2, 11.2]} />
        <meshStandardMaterial color="#1B6B2F" roughness={0.6} metalness={0.1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <planeGeometry args={[7.1, 7.1]} />
        <meshStandardMaterial color="#111F13" roughness={0.95} />
      </mesh>
      {/* Center: El Salvador map overlay */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[6.4, 6.4]} />
        <meshStandardMaterial map={mapTex} transparent opacity={0.85} roughness={1} />
      </mesh>
      {/* AGROPOLY text floating subtly above center */}
      <Text
        font={boardFontUrl}
        position={[0, 0.05, -2.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.55}
        color="#F5C518"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.04}
        outlineWidth={0.012}
        outlineColor="#0D2B14"
      >
        AGROPOLY
      </Text>
      <Text
        font={boardFontUrl}
        position={[0, 0.05, 2.7]}
        rotation={[-Math.PI / 2, 0, Math.PI]}
        fontSize={0.32}
        color="#F5C518"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.15}
        outlineWidth={0.008}
        outlineColor="#0D2B14"
      >
        BFA · EL SALVADOR
      </Text>
    </>
  )
}

// Expanding ring + bounce highlight when a player lands on a tile.
// Tracks isMoving false→true edges per current player.
function LandingPulse() {
  const game     = useActiveGame()
  const players  = useActivePlayers()
  const [pulses, setPulses] = useState<Array<{ id: number; x: number; z: number; color: string; ttl: number }>>([])
  const lastPos  = useRef<Record<string, number>>({})

  useEffect(() => {
    if (!players) return
    players.forEach(p => {
      const prev = lastPos.current[p.id]
      if (prev !== undefined && prev !== p.position) {
        const pos = getBoardPosition(p.position)
        const space = game?.board[p.position]
        const color = space?.type === 'prop'
          ? (GROUP_COLOR[space.group] ?? '#F5C518')
          : (SPACE_COLOR[space?.type ?? 'free'] ?? '#F5C518')
        const id = Date.now() + Math.random()
        setPulses(ps => [...ps, { id, x: pos[0], z: pos[2], color, ttl: id + 1200 }])
        setTimeout(() => setPulses(ps => ps.filter(pl => pl.id !== id)), 1200)
      }
      lastPos.current[p.id] = p.position
    })
  }, [players?.map(p => p.position).join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {pulses.map(p => <PulseRing key={p.id} x={p.x} z={p.z} color={p.color} />)}
    </>
  )
}

function PulseRing({ x, z, color }: { x: number; z: number; color: string }) {
  const ref = useRef<Group>(null)
  const startTime = useRef(0)
  useFrame((state) => {
    if (!ref.current) return
    if (startTime.current === 0) startTime.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - startTime.current
    const k = Math.min(t / 1.0, 1)
    const scale = 0.6 + k * 2.4
    ref.current.scale.set(scale, scale, scale)
    const mat = (ref.current.children[0] as unknown as { material: { opacity: number; transparent: boolean } }).material
    mat.transparent = true
    mat.opacity = (1 - k) * 0.85
  })
  return (
    <group ref={ref} position={[x, 0.05, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[0.35, 0.5, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
    </group>
  )
}

// Ambient floating gold particles — 150 small dots drifting upward, recycled.
// Particle color/speed by climate. Default gold matches the brand.
const CLIMATE_PARTICLE: Record<string, { color: string; speed: number; size: number }> = {
  sol:      { color: '#F5C518', speed: 0.30, size: 0.05 },
  lluvia:   { color: '#5AA8E0', speed: 0.85, size: 0.04 },   // raindrops falling fast
  tormenta: { color: '#8888AA', speed: 1.10, size: 0.06 },   // agitated grey wind
  arcoiris: { color: '#F5C518', speed: 0.35, size: 0.06 },   // calm gold; rainbow handled by hue-rotate per particle index
  default:  { color: '#F5C518', speed: 0.30, size: 0.05 },
}

function AmbientParticles() {
  const game = useActiveGame()
  const climate = game?.climate ?? 'default'
  const cfg = CLIMATE_PARTICLE[climate] ?? CLIMATE_PARTICLE.default
  const groupRef = useRef<Group>(null)
  const count = 150
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 0] = (Math.random() - 0.5) * 24
      arr[i * 3 + 1] = Math.random() * 14 - 1
      arr[i * 3 + 2] = (Math.random() - 0.5) * 24
    }
    return arr
  }, [count])

  const isRain  = climate === 'lluvia'
  const isStorm = climate === 'tormenta'

  useFrame((_, delta) => {
    if (!groupRef.current) return
    const arr = (groupRef.current.children[0] as unknown as { geometry: { attributes: { position: { array: Float32Array; needsUpdate: boolean } } } })
      .geometry.attributes.position.array
    for (let i = 0; i < count; i++) {
      if (isRain) {
        // Falls DOWN instead of up
        arr[i * 3 + 1] -= delta * cfg.speed * 6
        if (arr[i * 3 + 1] < -1) {
          arr[i * 3 + 1] = 14
          arr[i * 3 + 0] = (Math.random() - 0.5) * 24
          arr[i * 3 + 2] = (Math.random() - 0.5) * 24
        }
      } else {
        arr[i * 3 + 1] += delta * cfg.speed
        if (isStorm) {
          // Agitated horizontal sway
          arr[i * 3 + 0] += Math.sin(i + arr[i * 3 + 1]) * delta * 0.4
        }
        if (arr[i * 3 + 1] > 14) {
          arr[i * 3 + 1] = -1
          arr[i * 3 + 0] = (Math.random() - 0.5) * 24
          arr[i * 3 + 2] = (Math.random() - 0.5) * 24
        }
      }
    }
    ;(groupRef.current.children[0] as unknown as { geometry: { attributes: { position: { needsUpdate: boolean } } } })
      .geometry.attributes.position.needsUpdate = true
  })

  return (
    <group ref={groupRef}>
      <points key={climate /* re-key on climate change so material refreshes */}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial color={cfg.color} size={cfg.size} transparent opacity={0.55} sizeAttenuation />
      </points>
    </group>
  )
}

// ─── Scene ────────────────────────────────────────────────────────────────────

function ResponsiveCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const isPortrait = size.width < size.height
    const isMobile   = size.width < 640
    if (isPortrait || isMobile) {
      // Tight overhead framing for portrait — board fills most of the screen
      camera.position.set(0, 8, 6)
      if ('fov' in camera) {
        ;(camera as { fov: number }).fov = 78
      }
    } else {
      camera.position.set(0, 9, 9)
      if ('fov' in camera) {
        ;(camera as { fov: number }).fov = 48
      }
    }
    if ('updateProjectionMatrix' in camera) (camera as { updateProjectionMatrix: () => void }).updateProjectionMatrix()
  }, [camera, size.width, size.height])
  return null
}

function Scene() {
  const game = useActiveGame()
  const fx = useResolvedFx()
  const living = fx.scenery
  return (
    <>
      <ResponsiveCamera />
      <CinematicCamera />
      <LivingLights living={living} />
      <Board />
      <CloudShadows living={living} />
      <RegionWeather living={living} />
      {BOARD_DATA.map(s => <BoardTile  key={s.id}        id={s.id} />)}
      {BOARD_DATA.map(s => <OwnerDot   key={`d${s.id}`}  id={s.id} />)}
      {BOARD_DATA.map(s => <Buildings  key={`b${s.id}`}  id={s.id} living={living} />)}
      {game?.players.map((_, i) => (
        <AnimatedPlayerToken key={i} playerIndex={i} living={living} />
      ))}
      <Bench />
      <LandingPulse />
      <Environment files="/hdri/forest_slope_1k.hdr" />
      <AmbientParticles />
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.55} luminanceThreshold={0.62} luminanceSmoothing={0.4} mipmapBlur />
        <Vignette eskil={false} offset={0.15} darkness={0.55} />
        <SMAA />
      </EffectComposer>
      <OrbitControls enablePan={false} minDistance={4} maxDistance={18}
        maxPolarAngle={Math.PI / 2.1} target={[0, 0, 0]} />
    </>
  )
}

export default function GameScene() {
  return (
    <Canvas shadows camera={{ position: [0, 9, 9], fov: 48, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: false }}
      style={{ background: '#060E08', width: '100%', height: '100%' }}>
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  )
}
