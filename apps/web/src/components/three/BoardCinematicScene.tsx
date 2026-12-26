// Cinemática sobre el tablero real: la cámara baja, sigue a la ficha casilla por
// casilla, cada casilla levanta su escenografía y al llegar la cámara la rodea.
// Ambientes: campo (base), feria e invierno (según casilla de llegada y dado del clima).
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { useMemo, useRef, useState } from 'react'
import { AdditiveBlending, Color, Vector3, type AmbientLight, type Group, type InstancedMesh, Object3D } from 'three'
import { BOARD_DATA } from '@agropoly/game-engine'
import { getBoardPosition, getBoardSide } from '../../lib/board-positions'
import { getTileTexture } from '../../lib/tile-texture'
import { getCenterMapTexture } from '../../lib/es-map-texture'
import { sfx } from '../../lib/sfx'
import { Rider, Scenery } from './CinematicParts'

export type Theme = 'campo' | 'feria' | 'invierno'

const K = 3.6                      // escala: 1 casilla del tablero ≈ 3.2 unidades
const INTRO_S = 1.1
const OUTRO_S = 1.9
const QUICK_OUTRO_S = 0.45         // cuando enseguida viene una escena de la casilla
// tiradas largas avanzan más rápido: el recorrido nunca pasa de ~4.5 s
const stepTime = (steps: number) => Math.min(0.55, 4.5 / steps)

const GROUP_COLOR = ['#8B1A8B', '#009FDF', '#D6006E', '#E8610C', '#C0392B', '#D4AC00', '#00913A', '#00297A']
const LOOK = {
  campo:    { sky: '#A9DCF2', fog: '#CDEBF5', table: '#3F8F45', sun: '#FFF2D6', sunI: 1.8, hemiI: 1.5, bloom: 0.15, lamp: 0 },
  feria:    { sky: '#0B1030', fog: '#1A1B45', table: '#14283A', sun: '#8FA8FF', sunI: 0.7, hemiI: 0.75, bloom: 0.85, lamp: 1 },
  invierno: { sky: '#53677F', fog: '#6F8398', table: '#2F5F4C', sun: '#C8D8FF', sunI: 1.0, hemiI: 1.2, bloom: 0.5, lamp: 0.4 },
}

const duration = (route: number[], outro: number) => INTRO_S + (route.length - 1) * stepTime(route.length - 1) + outro

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1)
const smooth = (x: number) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const backOut = (x: number) => { const c = clamp01(x) - 1; return 1 + 2.7 * c * c * c + 1.7 * c * c }
const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 13.3) * 43758.5453; return v - Math.floor(v) }

// Centro de la casilla y giro para que "afuera del tablero" sea +z local
function frame(id: number): { p: Vector3; yaw: number } {
  const side = getBoardSide(id)
  const [x, , z] = getBoardPosition(id)
  let yaw = side === 'left' ? -Math.PI / 2 : side === 'top' ? Math.PI : side === 'right' ? Math.PI / 2 : 0
  if (side === 'corner') yaw = id === 0 ? Math.PI / 4 : id === 10 ? -Math.PI / 4 : id === 20 ? -3 * Math.PI / 4 : 3 * Math.PI / 4
  return { p: new Vector3(x * K, 0, z * K), yaw }
}

type Time = React.MutableRefObject<number>

function Tile({ id, step, progress, theme }: { id: number; step: number; progress: Time; theme: Theme }) {
  const pop = useRef<Group>(null)
  const ring = useRef<Group>(null)
  const tex = useMemo(() => getTileTexture(id, 'bottom'), [id])
  const { p, yaw } = useMemo(() => frame(id), [id])
  const s = BOARD_DATA[id]
  const color = s.group >= 0 ? GROUP_COLOR[s.group] : '#F5C518'
  const side = getBoardSide(id)
  const corner = side === 'corner'
  useFrame(() => {
    // la escenografía brota cuando la ficha se acerca
    const near = step < 0 ? 0 : backOut((progress.current - step + 2.2) / 1.1)
    if (pop.current) { pop.current.scale.setScalar(Math.max(near, 0.001) * 0.9); pop.current.visible = near > 0.01 }
    if (ring.current) {
      const hit = 1 - Math.abs(progress.current - step) * 1.6
      ring.current.visible = step >= 0 && hit > 0
      ring.current.scale.setScalar(1 + (1 - clamp01(hit)) * 0.25)
    }
  })
  const w = corner ? 3.5 : 3.0
  const d = corner ? 3.5 : 3.25
  return (
    <group position={p} rotation={[0, yaw, 0]}>
      <mesh position={[0, -0.25, 0]}>
        <boxGeometry args={[w, 0.5, d]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.95, d * 0.96]} />
        <meshStandardMaterial map={tex} roughness={0.7} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={theme === 'feria' ? 0.2 : 0.06} />
      </mesh>
      <group ref={ring} position={[0, 0.04, 0]}>
        {[[0, d / 2, w, 0.14], [0, -d / 2, w, 0.14], [w / 2, 0, 0.14, d], [-w / 2, 0, 0.14, d]].map(([x, z, a, b], i) => (
          <mesh key={i} position={[x, 0, z]}><boxGeometry args={[a, 0.06, b]} /><meshBasicMaterial color="#FFE45C" toneMapped={false} /></mesh>
        ))}
      </group>
      {/* escenografía en la franja interior del tablero */}
      <group position={[0, 0, corner ? -1.4 : -1.25]}>
        <group ref={pop}><group position={[0, 0, 0.55]}><Scenery id={id} /></group></group>
      </group>
    </group>
  )
}

// ─── Ambientes ───────────────────────────────────────────────────────────────

function Volcano({ p, h, snow }: { p: [number, number, number]; h: number; snow: string }) {
  return (
    <group position={p}>
      <mesh position={[0, h / 2, 0]}><coneGeometry args={[h * 0.85, h, 24]} /><meshStandardMaterial color="#4F7A52" roughness={0.9} /></mesh>
      <mesh position={[0, h * 0.88, 0]}><coneGeometry args={[h * 0.21, h * 0.25, 24]} /><meshStandardMaterial color={snow} roughness={0.9} /></mesh>
    </group>
  )
}

function Landscape({ theme }: { theme: Theme }) {
  const map = useMemo(() => getCenterMapTexture(), [])
  const look = LOOK[theme]
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.52, 0]}><planeGeometry args={[140, 140]} /><meshStandardMaterial color={look.table} roughness={theme === 'invierno' ? 0.35 : 0.95} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.49, 0]}><planeGeometry args={[6.4 * K, 6.4 * K]} /><meshStandardMaterial map={map} transparent roughness={1} /></mesh>
      <Volcano p={[-6, -0.5, -5]} h={4} snow="#8A6A55" />
      <Volcano p={[4, -0.5, 3]} h={2.8} snow="#8A6A55" />
      <Volcano p={[6, -0.5, -7]} h={2.4} snow="#8A6A55" />
      {/* cafetales y palmeras sueltos en el centro del tablero */}
      {Array.from({ length: 90 }, (_, i) => {
        const x = (rnd(i) - 0.5) * 24, z = (rnd(i + 200) - 0.5) * 24
        return (
          <mesh key={i} position={[x, -0.2, z]} scale={0.5 + rnd(i + 7) * 0.7}>
            <icosahedronGeometry args={[0.55, 1]} />
            <meshStandardMaterial color={i % 4 ? '#2F7D3B' : '#4E9B3E'} flatShading />
          </mesh>
        )
      })}
    </>
  )
}

// Partículas deterministas (dependen solo del tiempo)
function Swarm({ count, time, place, color, size, glow }: {
  count: number; time: Time; color: string; size: [number, number, number]; glow?: boolean
  place: (i: number, t: number, o: Object3D, center: Vector3) => void
}) {
  const ref = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const center = useRef(new Vector3())
  useFrame(({ camera }) => {
    if (!ref.current) return
    camera.getWorldDirection(center.current).multiplyScalar(10).add(camera.position)
    for (let i = 0; i < count; i++) {
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1)
      place(i, time.current, dummy, center.current)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={size} />
      <meshBasicMaterial color={color} toneMapped={!glow} transparent opacity={glow ? 1 : 0.75} blending={glow ? AdditiveBlending : 1} />
    </instancedMesh>
  )
}

const wrap = (v: number, c: number, span: number) => c + ((((v - c) % span) + span * 1.5) % span) - span / 2

function Mood({ theme, time, route, storm, rainbow: showRainbow }: { theme: Theme; time: Time; route: number[]; storm?: boolean; rainbow?: boolean }) {
  const rainbow = useRef<Group>(null)
  const flash = useRef<AmbientLight>(null)
  const arrive = INTRO_S + (route.length - 1) * stepTime(route.length - 1)
  const end = useMemo(() => frame(route[route.length - 1]), [route])
  useFrame(() => {
    if (rainbow.current) rainbow.current.scale.setScalar(Math.max(backOut((time.current - arrive) / 1.2), 0.001))
    if (flash.current) flash.current.intensity = (time.current + 0.4) % 1.9 < 0.09 ? 3.5 : 0   // relámpago
  })

  const arc = (
      <group position={end.p} rotation={[0, end.yaw, 0]}>
        <group position={[0, -0.5, -3.5]}>
          <group ref={rainbow}>
            {['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA'].map((c, i) => (
              <mesh key={c}><torusGeometry args={[6.2 - i * 0.3, 0.15, 8, 64, Math.PI]} /><meshBasicMaterial color={c} transparent opacity={0.85} toneMapped={false} /></mesh>
            ))}
          </group>
        </group>
      </group>
  )

  const fireworks = ['#FF4FA3', '#FFD84D', '#4FE3FF'].map((c, b) => (
    <Swarm key={c} count={70} time={time} color={c} size={[0.16, 0.16, 0.16]} glow place={(i, t, o) => {
      const age = (t + b * 0.55) % 1.7
      const burst = Math.floor((t + b * 0.55) / 1.7)
      const a = rnd(i) * Math.PI * 2, e = Math.acos(2 * rnd(i + 99) - 1)
      const r = 3.2 * (1 - Math.exp(-age * 3))
      const cx = end.p.x * 0.55 + (rnd(burst * 3 + b) - 0.5) * 14, cz = end.p.z * 0.55 + (rnd(burst * 5 + b) - 0.5) * 8
      o.position.set(cx + Math.sin(e) * Math.cos(a) * r, 7 + b + Math.cos(e) * r - age * age * 0.8, cz + Math.sin(e) * Math.sin(a) * r)
      o.scale.setScalar(Math.max(1 - age / 1.6, 0))
    }} />
  ))

  if (theme === 'campo') return (
    <>
      {showRainbow && arc}
      {/* nubes y mariposas */}
      <Swarm count={26} time={time} color="#FFD21F" size={[0.2, 0.02, 0.14]} place={(i, t, o, c) => {
        o.position.set(wrap(rnd(i) * 20 + Math.sin(t * 2 + i) * 0.6, c.x, 14), 1 + rnd(i + 3) * 3 + Math.sin(t * 5 + i) * 0.3, wrap(rnd(i + 5) * 20, c.z, 14))
        o.rotation.z = Math.sin(t * 18 + i) * 0.9
      }} />
      {[[-12, 11, -8], [8, 12, 4], [0, 10, -16], [-18, 12, 10], [16, 11, -12]].map((p, i) => (
        <group key={i} position={p as [number, number, number]}>
          {[-1.2, 0, 1.2].map(x => <mesh key={x} position={[x, x === 0 ? 0.3 : 0, 0]}><sphereGeometry args={[x === 0 ? 1.3 : 0.9, 16, 12]} /><meshStandardMaterial color="#ffffff" emissive="#8899aa" emissiveIntensity={0.3} /></mesh>)}
        </group>
      ))}
    </>
  )

  if (theme === 'feria') return (
    <>
      {fireworks}
      <Swarm count={220} time={time} color="#FFFFFF" size={[0.07, 0.07, 0.07]} glow place={(i, _t, o) => {
        o.position.set((rnd(i) - 0.5) * 90, 8 + rnd(i + 1) * 30, (rnd(i + 2) - 0.5) * 90)
      }} />
      <Swarm count={60} time={time} color="#FFB43C" size={[0.11, 0.15, 0.11]} glow place={(i, t, o, c) => {
        o.position.set(wrap(rnd(i) * 30, c.x, 18), (rnd(i + 8) * 7 + t * 0.5) % 7 + 0.8, wrap(rnd(i + 4) * 30, c.z, 18))
      }} />
      {/* guirnaldas de focos sobre el recorrido */}
      {route.map((id, i) => {
        const { p, yaw } = frame(id)
        return (
          <group key={i} position={p} rotation={[0, yaw, 0]}>
            <mesh position={[-1.55, 1.5, -1.55]}><cylinderGeometry args={[0.05, 0.05, 3, 6]} /><meshStandardMaterial color="#6B4A2A" /></mesh>
            {Array.from({ length: 6 }, (_, k) => (
              <mesh key={k} position={[-1.3 + k * 0.52, 3 - Math.sin((k + 0.5) / 6 * Math.PI) * 0.4, -1.55]}>
                <sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color={['#FFD84D', '#FF5A8A', '#5AE0FF'][(k + i) % 3]} toneMapped={false} />
              </mesh>
            ))}
          </group>
        )
      })}
    </>
  )

  return (
    <>
      <Swarm count={storm ? 900 : 600} time={time} color="#CFE6FF" size={[0.015, 0.5, 0.015]} place={(i, t, o, c) => {
        const clearing = storm ? 0 : clamp01((t - arrive + 0.2) / 1.2)
        o.position.set(wrap(rnd(i) * 24, c.x, 18), 9 - ((rnd(i + 1) * 9 + t * 11) % 9.5), wrap(rnd(i + 2) * 24, c.z, 18))
        o.scale.setScalar(rnd(i + 9) < clearing ? 0.001 : 1)
      }} />
      {[[-10, 10, -6], [6, 11, 2], [-2, 10, 12], [14, 10, -10], [-16, 11, 6]].map((p, i) => (
        <group key={i} position={p as [number, number, number]}>
          {[-1.5, 0, 1.5].map(x => <mesh key={x} position={[x, x === 0 ? 0.4 : 0, 0]}><sphereGeometry args={[x === 0 ? 1.7 : 1.2, 16, 12]} /><meshStandardMaterial color="#5C6478" /></mesh>)}
        </group>
      ))}
      {storm && <ambientLight ref={flash} color="#DCE6FF" intensity={0} />}
      {!storm && arc}
    </>
  )
}

function Confetti({ at, start, time }: { at: Vector3; start: number; time: Time }) {
  return (
    <>
      {['#F5C518', '#009FDF', '#D6006E', '#00913A'].map((c, b) => (
        <Swarm key={c} count={45} time={time} color={c} size={[0.14, 0.02, 0.09]} place={(i, t, o) => {
          const age = t - start
          const a = rnd(i + b * 50) * Math.PI * 2, v = 1 + rnd(i + b * 70) * 3
          o.position.set(at.x + Math.cos(a) * v * Math.min(age, 1.2), Math.max(1 + age * (5 + rnd(i + b) * 3) - age * age * 4, 0.05), at.z + Math.sin(a) * v * Math.min(age, 1.2))
          o.rotation.set(age * 6 + i, age * 4, i)
          o.scale.setScalar(age < 0 ? 0.001 : 1)
        }} />
      ))}
    </>
  )
}

// ─── Director de cámara ──────────────────────────────────────────────────────

interface Props { route: number[]; tokenId: string; playerName: string; theme: Theme; storm?: boolean; rainbow?: boolean; owners?: Record<number, { text: string; own: boolean }>; quick?: boolean; onDone: () => void }

function World({ route, tokenId, theme, storm, rainbow, quick, onDone, onTile }: Props & { onTile: (i: number) => void }) {
  const rider = useRef<Group>(null)
  const time = useRef(0)
  const progress = useRef(0)
  const moving = useRef(false)
  const tile = useRef(0)
  const done = useRef(false)
  const look = useRef(new Vector3())
  const size = useThree(s => s.size)
  const frames = useMemo(() => route.map(frame), [route])
  const steps = route.length - 1
  const outro = quick ? QUICK_OUTRO_S : OUTRO_S

  useFrame(({ camera }, delta) => {
    time.current += Math.min(delta, 0.05)
    const t = time.current
    const STEP_S = stepTime(steps)
    const raw = clamp01((t - INTRO_S) / (steps * STEP_S)) * steps
    const i = Math.min(Math.floor(raw), steps - 1)
    const f = raw - i
    const p = i + smooth(f)
    progress.current = p
    moving.current = t > INTRO_S && raw < steps

    const a = frames[i], b = frames[i + 1]
    const pos = a.p.clone().lerp(b.p, smooth(f))
    pos.y = Math.sin(clamp01(f) * Math.PI) * 0.7 * (moving.current ? 1 : 0)
    let dy = b.yaw - a.yaw
    dy = Math.atan2(Math.sin(dy), Math.cos(dy))
    const yaw = a.yaw + dy * smooth(f)
    const out = new Vector3(Math.sin(yaw), 0, Math.cos(yaw))        // hacia afuera del tablero
    const along = new Vector3(-Math.cos(yaw), 0, Math.sin(yaw))     // sentido de avance
    if (rider.current) {
      rider.current.position.copy(pos).addScaledVector(out, 0.85)
      rider.current.rotation.y = yaw
    }

    // cámara: vista de tablero → picada → seguimiento → órbita de llegada
    const end = smooth((t - INTRO_S - steps * STEP_S) / OUTRO_S)
    const portrait = size.width < size.height
    const dist = (portrait ? 13 : 9.5) - end * 1.6
    const swing = -0.35 + 0.35 * clamp01(raw / steps) + end * 0.75
    const chase = pos.clone()
      .addScaledVector(out, Math.cos(swing) * dist)
      .addScaledVector(along, Math.sin(swing) * dist)
    chase.y = 7.2 - end * 2
    const overview = new Vector3(frames[0].p.x * 0.5, 34, frames[0].p.z * 0.5 + 24)
    const intro = smooth(t / INTRO_S)
    camera.position.copy(overview).lerp(chase, intro)
    look.current.set(0, 0, 0).lerp(pos.clone().addScaledVector(out, -0.3).setY(1.9), intro)
    camera.lookAt(look.current)

    const n = Math.round(p)
    if (n !== tile.current) { tile.current = n; onTile(n); sfx.step() }
    if (!done.current && t > duration(route, outro)) { done.current = true; onDone() }
  })

  const l = LOOK[theme]
  return (
    <>
      <color attach="background" args={[l.sky]} />
      <fog attach="fog" args={[new Color(l.fog), 26, 75]} />
      <hemisphereLight args={['#ffffff', theme === 'feria' ? '#3A2A55' : '#9A8F65', l.hemiI]} />
      <directionalLight position={[10, 18, 8]} intensity={l.sunI} color={l.sun} />
      <Landscape theme={theme} />
      {BOARD_DATA.map(s => <Tile key={s.id} id={s.id} step={route.indexOf(s.id)} progress={progress} theme={theme} />)}
      <group ref={rider}>
        <group rotation={[0, 0.25, 0]} scale={0.92}><Rider tokenId={tokenId} moving={moving} time={time} /></group>
        {l.lamp > 0 && <pointLight position={[0, 2.6, 1.6]} color="#FFC56B" intensity={6 * l.lamp} distance={9} />}
      </group>
      <Mood theme={theme} time={time} route={route} storm={storm} rainbow={rainbow} />
      <Confetti at={frames[steps].p} start={INTRO_S + steps * stepTime(steps)} time={time} />
      <EffectComposer>
        <Bloom intensity={l.bloom} luminanceThreshold={0.82} luminanceSmoothing={0.3} mipmapBlur />
        <Vignette eskil={false} offset={0.2} darkness={0.55} />
      </EffectComposer>
    </>
  )
}

export default function BoardCinematicScene(props: Props) {
  const [tile, setTile] = useState(0)
  const space = BOARD_DATA[props.route[tile]]
  const arrived = tile === props.route.length - 1
  const owner = props.owners?.[space.id]
  return (
    <div className="relative h-full w-full">
      <Canvas camera={{ fov: 46, near: 0.1, far: 200 }} dpr={[1, 1.5]}>
        <World {...props} onTile={setTile} />
      </Canvas>
      {/* barras de cine */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[5%] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[5%] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 top-[8%] flex flex-col items-center gap-2 px-4 text-center">
        <span className="rounded-full bg-black/45 px-4 py-1 text-sm text-white">
          {arrived ? `${props.playerName} llegó a` : `${props.playerName} va en camino · ${tile}/${props.route.length - 1}`}
        </span>
        <span className="rounded-2xl border-b-4 bg-[#FDF8EE] px-5 py-2 text-xl font-bold text-[#0D2B14] shadow-xl"
          style={{ borderColor: space.group >= 0 ? GROUP_COLOR[space.group] : '#F5C518' }}>
          {space.name}{arrived && space.price > 0 && !owner ? ` · ƒ${space.price}` : ''}
        </span>
        {owner && (
          <span className="rounded-full px-4 py-1 text-sm font-bold text-white shadow-lg"
            style={{ background: owner.own ? '#1B6B2F' : '#8A4B12' }}>
            {owner.text}
          </span>
        )}
      </div>
    </div>
  )
}
