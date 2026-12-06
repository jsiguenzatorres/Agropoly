// Escenografía viva (Fase 5 · Bloque 4). Todo es procedural y barato:
// geometrías compartidas, una sola textura de degradado y animación por fórmulas (lib/scene-life.ts).
// Cada pieza recibe `living` (escenario vivo activo); sin él se queda la versión estática de siempre.

import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, DoubleSide, PlaneGeometry,
  Vector3,
  type AmbientLight, type DirectionalLight, type Group, type Material, type Mesh,
} from 'three'
import { getBoardPosition, getBoardSide } from '../../lib/board-positions'
import { currentFx } from '../../lib/fx-settings'
import {
  CINEMATIC_PAN, CINEMATIC_SECONDS, CINEMATIC_ZOOM, CLOUD_COUNT, COAST_TILES, HIGHLAND_TILES,
  STATIC_LIGHT, cinematicBump, cloudState, dayLight, flagSwing, fogState, glintState, popScale,
  POP_SECONDS,
} from '../../lib/scene-life'
import { useCameraFxStore } from '../../store/cameraFxStore'

// ─── Recursos compartidos ────────────────────────────────────────────────────

let softTexture: CanvasTexture | null = null
/** Mancha suave (blanco al centro, transparente en el borde). Una sola para nubes, neblina y brillo. */
function getSoftTexture(): CanvasTexture {
  if (softTexture) return softTexture
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.55, 'rgba(255,255,255,0.45)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  softTexture = new CanvasTexture(c)
  return softTexture
}

const PLANE = new PlaneGeometry(1, 1)

export const BUILD_GEO = {
  wall: new BoxGeometry(0.13, 0.13, 0.13),
  roof: new ConeGeometry(0.1, 0.07, 4),
  doorZ: new BoxGeometry(0.035, 0.06, 0.012),
  windowZ: new BoxGeometry(0.03, 0.03, 0.012),
  body: new BoxGeometry(0.34, 0.2, 0.22),
  slab: new BoxGeometry(0.38, 0.03, 0.26),
  band: new BoxGeometry(0.345, 0.03, 0.225),
  door: new BoxGeometry(0.06, 0.09, 0.012),
  window: new BoxGeometry(0.05, 0.045, 0.012),
  pole: new CylinderGeometry(0.008, 0.008, 0.24, 6),
}

// ─── Luz con ciclo suave (4.1) ───────────────────────────────────────────────

export function LivingLights({ living }: { living: boolean }) {
  const sun = useRef<DirectionalLight>(null)
  const amb = useRef<AmbientLight>(null)

  useEffect(() => {
    if (living) return
    // Al apagarlo se vuelve a la luz estática de siempre.
    if (sun.current) {
      sun.current.intensity = STATIC_LIGHT.sun
      sun.current.color.set(STATIC_LIGHT.sunColor)
      sun.current.position.set(...STATIC_LIGHT.sunPos)
    }
    if (amb.current) amb.current.intensity = STATIC_LIGHT.ambient
  }, [living])

  useFrame(({ clock }) => {
    if (!living || !sun.current || !amb.current) return
    const l = dayLight(clock.elapsedTime)
    sun.current.intensity = l.sun
    sun.current.color.set(l.sunColor)
    sun.current.position.set(...l.sunPos)
    amb.current.intensity = l.ambient
  })

  return (
    <>
      <ambientLight ref={amb} intensity={STATIC_LIGHT.ambient} />
      <directionalLight
        ref={sun}
        position={STATIC_LIGHT.sunPos}
        intensity={STATIC_LIGHT.sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        color={STATIC_LIGHT.sunColor}
      />
      <pointLight position={[0, 4, 0]} intensity={1.0} color="#F5C518" distance={10} decay={2} />
    </>
  )
}

// ─── Sombras de nubes (4.1) ──────────────────────────────────────────────────

function CloudShadow({ index }: { index: number }) {
  const ref = useRef<Mesh>(null)
  const tex = useMemo(getSoftTexture, [])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const c = cloudState(index, clock.elapsedTime)
    m.position.set(c.x, 0.075, c.z)
    m.scale.set(c.scale * 1.5, c.scale, 1)
    ;(m.material as Material & { opacity: number }).opacity = c.opacity
  })
  return (
    <mesh ref={ref} geometry={PLANE} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <meshBasicMaterial map={tex} color="#000000" transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

export function CloudShadows({ living }: { living: boolean }) {
  if (!living) return null
  return <>{Array.from({ length: CLOUD_COUNT }, (_, i) => <CloudShadow key={i} index={i} />)}</>
}

// ─── Clima por zona (4.4) ────────────────────────────────────────────────────

function WeatherPatch({ tileId, index, kind }: { tileId: number; index: number; kind: 'fog' | 'glint' }) {
  const ref = useRef<Mesh>(null)
  const tex = useMemo(getSoftTexture, [])
  // Un poco hacia el centro para que cubra la casilla y su paisaje, no el borde del tablero.
  const base = useMemo(() => {
    const p = getBoardPosition(tileId)
    return [p[0] * 0.93, p[2] * 0.93] as const
  }, [tileId])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const s = kind === 'fog' ? fogState(index, clock.elapsedTime) : glintState(index, clock.elapsedTime)
    m.position.set(base[0] + s.dx, kind === 'fog' ? 0.13 : 0.09, base[1] + s.dz)
    ;(m.material as Material & { opacity: number }).opacity = s.opacity
  })
  const size = kind === 'fog' ? 1.9 : 1.3
  return (
    <mesh ref={ref} geometry={PLANE} rotation={[-Math.PI / 2, 0, 0]} scale={[size, size, 1]} renderOrder={3}>
      <meshBasicMaterial
        map={tex}
        color={kind === 'fog' ? '#F2F6F2' : '#FFD966'}
        transparent
        opacity={0}
        depthWrite={false}
      />
    </mesh>
  )
}

/** Neblina en zonas altas y brillo de sol en la costa. Sutil y dentro de la paleta BFA. */
export function RegionWeather({ living }: { living: boolean }) {
  if (!living) return null
  return (
    <>
      {HIGHLAND_TILES.map((id, i) => <WeatherPatch key={`f${id}`} tileId={id} index={i} kind="fog" />)}
      {COAST_TILES.map((id, i) => <WeatherPatch key={`g${id}`} tileId={id} index={i} kind="glint" />)}
    </>
  )
}

// ─── Construcciones (4.3) ────────────────────────────────────────────────────

/** Rotación Y para que el frente (+z local) mire al centro del tablero. */
export function facingRotation(tileId: number): number {
  switch (getBoardSide(tileId)) {
    case 'bottom': return Math.PI
    case 'left':   return Math.PI / 2
    case 'right':  return -Math.PI / 2
    default:       return 0   // top
  }
}

/** Lo recién construido aparece con un pequeño rebote. Sin escenario vivo, aparece de golpe. */
export function PopIn({ living, children }: { living: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null)
  const born = useRef<number | null>(null)
  const done = useRef(!living)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g || done.current) return
    if (born.current === null) born.current = clock.elapsedTime
    const e = clock.elapsedTime - born.current
    if (e >= POP_SECONDS) {
      g.scale.setScalar(1)
      done.current = true
      return
    }
    g.scale.setScalar(popScale(e))
  })
  return <group ref={ref} scale={living ? 0.01 : 1}>{children}</group>
}

/** Bandera del Centro de Servicio BFA: verde con franja dorada, ondea con el escenario vivo. */
export function WavingFlag({ living, position }: { living: boolean; position: [number, number, number] }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.rotation.y = living ? flagSwing(clock.elapsedTime + position[0] * 9) : 0
  })
  return (
    <group position={position}>
      <mesh geometry={BUILD_GEO.pole} position={[0, 0.12, 0]}>
        <meshStandardMaterial color="#D9D4C5" roughness={0.5} metalness={0.3} />
      </mesh>
      <group ref={ref} position={[0, 0.215, 0]}>
        <mesh geometry={PLANE} position={[0.05, 0, 0]} scale={[0.1, 0.06, 1]}>
          <meshStandardMaterial color="#1B6B2F" roughness={0.6} side={DoubleSide} />
        </mesh>
        <mesh geometry={PLANE} position={[0.05, 0, 0.001]} scale={[0.1, 0.014, 1]}>
          <meshStandardMaterial color="#F5C518" roughness={0.5} side={DoubleSide} emissive="#F5C518" emissiveIntensity={0.25} />
        </mesh>
      </group>
    </group>
  )
}

// ─── Cámara cinematográfica corta (4.5) ──────────────────────────────────────

/**
 * Acerca la vista hacia una casilla y vuelve (≤ 1.1 s). Usa zoom + desplazamiento de la vista,
 * no mueve la cámara, así no choca con los controles orbitales. Cualquier toque la omite.
 */
export function CinematicCamera() {
  const { camera, size } = useThree()
  const shot = useRef<{ start: number; ndc: [number, number] } | null>(null)
  const seq = useCameraFxStore(s => s.seq)

  function end() {
    shot.current = null
    const cam = camera as unknown as {
      zoom: number; clearViewOffset: () => void; updateProjectionMatrix: () => void
    }
    if (cam.zoom !== 1) {
      cam.zoom = 1
      cam.clearViewOffset()
      cam.updateProjectionMatrix()
    }
  }

  useEffect(() => {
    if (seq === 0 || !currentFx().cinematic) return
    end()   // si había una toma en curso, se reinicia desde la vista normal
    const [fx, fz] = useCameraFxStore.getState().focus
    const v = new Vector3(fx, 0.1, fz).project(camera)
    shot.current = { start: -1, ndc: [v.x, v.y] }
  }, [seq]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const skip = () => { if (shot.current) end() }
    window.addEventListener('pointerdown', skip, { passive: true })
    return () => { window.removeEventListener('pointerdown', skip); end() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const s = shot.current
    if (!s) return
    if (s.start < 0) s.start = clock.elapsedTime
    const e = clock.elapsedTime - s.start
    if (e >= CINEMATIC_SECONDS) { end(); return }
    const bump = cinematicBump(e)
    const k = CINEMATIC_PAN * bump
    const cam = camera as unknown as {
      zoom: number
      setViewOffset: (fw: number, fh: number, x: number, y: number, w: number, h: number) => void
      updateProjectionMatrix: () => void
    }
    cam.zoom = 1 + CINEMATIC_ZOOM * bump
    cam.setViewOffset(size.width, size.height, s.ndc[0] * (size.width / 2) * k, -s.ndc[1] * (size.height / 2) * k, size.width, size.height)
    cam.updateProjectionMatrix()
  })

  return null
}
