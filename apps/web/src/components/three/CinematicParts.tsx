// Mascota en carreta y escenografía de casillas para la cinemática de viaje.
import { useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { useTexture } from '@react-three/drei'
import { SRGBColorSpace, type Group } from 'three'
import { BOARD_DATA } from '@agropoly/game-engine'

const GROUP_COLOR = ['#8B1A8B', '#009FDF', '#D6006E', '#E8610C', '#C0392B', '#D4AC00', '#00913A', '#00297A']
const BODY: Record<string, string> = {
  maiz: '#F5C518', cafe: '#8A5234', vaca: '#F4F1EA', tractor: '#2E9B52', milpa: '#7FC45C', pez: '#1FA9E8',
  verduras: '#E8473B', cerdo: '#FBB8C8',
}

type V = [number, number, number]
const Mat = ({ c }: { c: string }) => <meshStandardMaterial color={c} roughness={0.75} />
const Box = ({ p, s, c, r }: { p: V; s: V; c: string; r?: V }) => (
  <mesh position={p} rotation={r}><boxGeometry args={s} /><Mat c={c} /></mesh>
)
const Ball = ({ p, r, c, s }: { p: V; r: number; c: string; s?: V }) => (
  <mesh position={p} scale={s}><sphereGeometry args={[r, 16, 12]} /><Mat c={c} /></mesh>
)
const Cone = ({ p, r, h, c, n = 16 }: { p: V; r: number; h: number; c: string; n?: number }) => (
  <mesh position={p}><coneGeometry args={[r, h, n]} /><Mat c={c} /></mesh>
)
const Cyl = ({ p, r, h, c, rot }: { p: V; r: number; h: number; c: string; rot?: V }) => (
  <mesh position={p} rotation={rot}><cylinderGeometry args={[r, r, h, 14]} /><Mat c={c} /></mesh>
)

// ─── Escenografía ────────────────────────────────────────────────────────────

const Palm = ({ p }: { p: V }) => (
  <group position={p}>
    <Cyl p={[0, 0.7, 0]} r={0.08} h={1.4} c="#8B6239" />
    {[0, 1, 2, 3, 4].map(i => (
      <group key={i} position={[0, 1.42, 0]} rotation={[0, i * 1.26, -0.45]}>
        <Ball p={[0.35, 0, 0]} r={0.4} c="#2E8B4A" s={[1, 0.14, 0.35]} />
      </group>
    ))}
  </group>
)
const Corn = ({ p }: { p: V }) => (
  <group position={p}>
    <Cyl p={[0, 0.4, 0]} r={0.035} h={0.8} c="#5D8A3C" />
    <Ball p={[0.09, 0.55, 0]} r={0.1} c="#F5C518" s={[0.8, 1.9, 0.8]} />
    <Box p={[-0.13, 0.4, 0]} s={[0.34, 0.03, 0.1]} r={[0, 0, -0.6]} c="#4CAF50" />
  </group>
)
const Coffee = ({ p }: { p: V }) => (
  <group position={p}>
    <Ball p={[0, 0.32, 0]} r={0.36} c="#2F6B33" />
    {([[0.2, 0.42, 0.26], [-0.18, 0.28, 0.3], [0.02, 0.56, 0.3], [0.22, 0.18, 0.28]] as V[]).map((q, i) => (
      <Ball key={i} p={q} r={0.06} c="#C0392B" />
    ))}
  </group>
)
const Volcano = ({ p, h = 2.6 }: { p: V; h?: number }) => (
  <group position={p}>
    <Cone p={[0, h / 2, 0]} r={h * 0.72} h={h} c="#5E7C55" />
    <Cone p={[0, h * 0.9, 0]} r={h * 0.15} h={h * 0.21} c="#7A5A46" />
    <Ball p={[0.15, h * 1.14, 0]} r={0.2} c="#F2F2F2" />
    <Ball p={[0.38, h * 1.28, 0]} r={0.28} c="#F2F2F2" />
  </group>
)
function Agency({ c }: { c: string }) {
  return (
    <group position={[0.15, 0, -1.25]}>
      <Box p={[0, 0.55, 0]} s={[1.3, 1.1, 0.8]} c="#FDF8EE" />
      <mesh position={[0, 1.37, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.05, 0.55, 4]} /><Mat c={c} /></mesh>
      <Box p={[0, 0.3, 0.41]} s={[0.3, 0.6, 0.04]} c={c} />
      <Box p={[-0.4, 0.62, 0.41]} s={[0.24, 0.24, 0.04]} c="#7FC8F0" />
      <Box p={[0.4, 0.62, 0.41]} s={[0.24, 0.24, 0.04]} c="#7FC8F0" />
    </group>
  )
}
function Wheel({ p, r }: { p: V; r: number }) {
  const ref = useRef<Group>(null)
  useFrame((_, d) => { if (ref.current) ref.current.rotation.z += d * 0.5 })
  return (
    <group position={p}>
      <Box p={[-0.3, -r / 2, 0]} s={[0.08, r * 1.15, 0.08]} r={[0, 0, -0.45]} c="#8B6239" />
      <Box p={[0.3, -r / 2, 0]} s={[0.08, r * 1.15, 0.08]} r={[0, 0, 0.45]} c="#8B6239" />
      <group ref={ref}>
        <mesh><torusGeometry args={[r, 0.05, 8, 40]} /><Mat c="#C0392B" /></mesh>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <group key={i}>
              <Box p={[Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0]} s={[r, 0.025, 0.025]} r={[0, 0, a]} c="#FDF8EE" />
              <Ball p={[Math.cos(a) * r, Math.sin(a) * r, 0.05]} r={0.14} c={GROUP_COLOR[i]} />
            </group>
          )
        })}
      </group>
    </group>
  )
}

export function Scenery({ id }: { id: number }) {
  const s = BOARD_DATA[id]
  switch (s.type) {
    case 'prop': {
      const g = s.group
      return (
        <>
          <Agency c={GROUP_COLOR[g]} />
          {g <= 1 && <><Coffee p={[-1.25, 0, -0.9]} /><Coffee p={[1.35, 0, -1]} /><Coffee p={[1.2, -0.1, 1.2]} /></>}
          {(g === 2 || g >= 6) && <><Box p={[-1.3, 0.6, -1.6]} s={[0.6, 1.2, 0.5]} c="#F3C9A0" /><Box p={[1.35, 0.85, -1.8]} s={[0.55, 1.7, 0.5]} c="#C9D8EA" /><Coffee p={[1.2, -0.1, 1.2]} /></>}
          {g === 3 && <>{[-1.4, -1.1, 1.05, 1.35].map(x => <Corn key={x} p={[x, 0, -0.9]} />)}<Corn p={[-1.2, -0.1, 1.2]} /></>}
          {(g === 4 || g === 5) && <><Palm p={[-1.3, 0, -1]} /><Palm p={[1.4, 0, -1.3]} /></>}
          {id % 3 === 0 && <Volcano p={[-0.6, -0.3, -3.6]} />}
        </>
      )
    }
    case 'station':
      return (
        <group position={[0, 0, -1.1]}>
          <Box p={[0, 0.4, 0]} s={[1.5, 0.8, 0.7]} c="#FDF8EE" />
          <Box p={[0, 1.15, 0.2]} s={[1.9, 0.14, 1]} c="#00913A" />
          <Box p={[0, 0.55, 0.37]} s={[0.9, 0.4, 0.04]} c="#1B3A5A" />
          <Cyl p={[1.25, 0.9, 0]} r={0.04} h={1.8} c="#888888" />
          <Ball p={[1.25, 1.85, 0]} r={0.14} c="#F5C518" />
        </group>
      )
    case 'utility':
      return (
        <group position={[0, 0, -1.2]}>
          <Cyl p={[-0.5, 0.8, 0]} r={0.5} h={1.6} c="#C9CED6" />
          <Ball p={[-0.5, 1.6, 0]} r={0.5} c="#AEB6C2" />
          <Box p={[0.65, 0.45, 0]} s={[1, 0.9, 0.7]} c="#C0392B" />
          <Cone p={[0.65, 1.15, 0]} r={0.75} h={0.5} n={4} c="#8E2618" />
        </group>
      )
    case 'cosecha':
      return (
        <>
          {[-1.4, -1, -0.6, 0.6, 1, 1.4].map(x => <Corn key={x} p={[x, 0, -0.9]} />)}
          {[-0.8, 0, 0.8].map(x => <Cyl key={x} p={[x, 1.7 + Math.abs(x) * -0.3, -1]} r={0.2} h={0.06} rot={[Math.PI / 2, 0, 0]} c="#FFD21F" />)}
        </>
      )
    case 'riesgo':
    case 'jail':
    case 'gotojail':
      return (
        <group position={[0, 0, -1.2]}>
          {([[-0.5, 2.1, 0], [0, 2.3, 0], [0.5, 2.1, 0]] as V[]).map((p, i) => <Ball key={i} p={p} r={0.48} c="#6B6F88" />)}
          <Box p={[0.05, 1.45, 0]} s={[0.14, 0.6, 0.08]} r={[0, 0, -0.5]} c="#FFE14D" />
          <Box p={[0, 1.0, 0]} s={[0.12, 0.55, 0.08]} r={[0, 0, 0.45]} c="#FFE14D" />
          <Coffee p={[-1.2, 0, 0.1]} /><Coffee p={[1.2, 0, 0.1]} />
        </group>
      )
    case 'tax':
      return (
        <group position={[0, 0, -1]}>
          {([[-0.6, 0.35, 0], [0.1, 0.35, 0], [-0.25, 0.92, 0], [0.8, 0.35, 0]] as V[]).map((p, i) => (
            <group key={i} position={p}>
              <Ball p={[0, 0, 0]} r={0.35} c="#C8A165" s={[1, 1.1, 0.8]} />
              <Cyl p={[0, 0.4, 0]} r={0.09} h={0.14} c="#8B6239" />
            </group>
          ))}
        </group>
      )
    case 'free':
      return (
        <>
          <Wheel p={[0.3, 1.75, -1.9]} r={1.35} />
          {[-1.3, 1.45].map((x, i) => (
            <group key={x} position={[x, 0, -0.9]}>
              <Cyl p={[0, 0.3, 0]} r={0.45} h={0.6} c="#FDF8EE" />
              <Cone p={[0, 0.85, 0]} r={0.6} h={0.5} c={i ? '#009FDF' : '#C0392B'} />
            </group>
          ))}
        </>
      )
    default: // INICIO
      return (
        <group position={[0, 0, -0.9]}>
          <Cyl p={[-1.3, 1, 0]} r={0.1} h={2} c="#00297A" />
          <Cyl p={[1.3, 1, 0]} r={0.1} h={2} c="#00297A" />
          <Box p={[0, 2.05, 0]} s={[2.9, 0.34, 0.2]} c="#F5C518" />
          {[-0.8, -0.27, 0.27, 0.8].map((x, i) => <Cone key={x} p={[x, 1.72, 0]} r={0.14} h={0.3} c={GROUP_COLOR[i + 2]} />)}
        </group>
      )
  }
}

// ─── Mascota en carreta ──────────────────────────────────────────────────────

function Extras({ tokenId }: { tokenId: string }) {
  switch (tokenId) {
    case 'maiz':
      return <>{[-1, 1].map(k => <group key={k} position={[k * 0.5, -0.15, 0]} rotation={[0, 0, k * -0.35]}><Ball p={[0, 0, 0]} r={0.42} c="#4CAF50" s={[0.35, 1.3, 0.6]} /></group>)}</>
    case 'cafe':
      return <><Ball p={[0.2, 0.62, 0]} r={0.22} c="#2E8B4A" s={[1.4, 0.35, 0.8]} /><Cyl p={[0, 0.62, 0]} r={0.035} h={0.22} c="#5D8A3C" /></>
    case 'vaca':
      return (
        <>
          {[-1, 1].map(k => <group key={k}><Cone p={[k * 0.3, 0.72, 0]} r={0.09} h={0.24} c="#C8A165" /><Ball p={[k * 0.62, 0.32, 0]} r={0.17} c="#4A3A34" s={[1.3, 0.7, 0.6]} /></group>)}
          <Ball p={[-0.32, 0.38, 0.42]} r={0.16} c="#3A302C" s={[1, 0.8, 0.4]} />
          <Ball p={[0, -0.2, 0.55]} r={0.22} c="#F2A7B0" s={[1.3, 0.8, 0.5]} />
        </>
      )
    case 'tractor':
      return <><Cyl p={[0.3, 0.75, 0]} r={0.08} h={0.34} c="#333333" /><Box p={[0, 0.6, 0]} s={[1.0, 0.1, 0.8]} c="#F5C518" /></>
    case 'milpa':
      // Hojas largas a los lados, espiga dorada arriba y un elote
      return (
        <>
          {[-1, 1].map(k => <group key={k} position={[k * 0.5, 0.1, 0]} rotation={[0, 0, k * -1.0]}><Ball p={[0, 0, 0]} r={0.42} c="#3E9B3A" s={[0.22, 1, 0.22]} /></group>)}
          {[-1, 0, 1].map(k => <group key={k} position={[k * 0.14, 0.82, 0]} rotation={[0, 0, k * -0.6]}><Cone p={[0, 0, 0]} r={0.06} h={0.42} c="#F2C230" /></group>)}
          <Ball p={[0.42, 0.34, 0.2]} r={0.2} c="#FFD43B" s={[0.55, 1.2, 0.55]} />
        </>
      )
    case 'pez':
      return <><Cone p={[-0.78, 0, 0]} r={0.28} h={0.4} n={4} c="#0E7FB8" /><Cone p={[0, 0.7, 0]} r={0.2} h={0.32} n={4} c="#0E7FB8" /></>
    case 'verduras':
      return <>{[-1, 0, 1].map(k => <group key={k} position={[k * 0.2, 0.6, 0]} rotation={[0, 0, k * -0.8]}><Ball p={[0, 0, 0]} r={0.2} c="#3FA34D" s={[0.5, 1, 0.5]} /></group>)}</>
    case 'cerdo':
      return (
        <>
          {[-1, 1].map(k => <Cone key={k} p={[k * 0.36, 0.64, 0]} r={0.16} h={0.3} c="#F48FA8" />)}
          <Ball p={[0, -0.2, 0.55]} r={0.19} c="#F48FA8" s={[1.3, 0.9, 0.5]} />
          {[-0.07, 0.07].map(x => <Ball key={x} p={[x, -0.2, 0.66]} r={0.035} c="#7A3B48" />)}
        </>
      )
    default:
      return null
  }
}

// Mascota oficial: hoja de 24 cuadros (6×4) del salto de un segundo
function Official({ id }: { id: string }) {
  const map = useTexture(`${import.meta.env.BASE_URL}mascotas/${id}-carreta.webp`)
  map.colorSpace = SRGBColorSpace
  map.repeat.set(1 / 6, 1 / 4)
  useFrame(({ clock }) => {
    const i = Math.floor(clock.elapsedTime * 24) % 24
    map.offset.set((i % 6) / 6, 0.75 - Math.floor(i / 6) / 4)
  })
  return (
    <sprite position={[0, 0.55, 0.1]} scale={[1.9 * (240 / 290), 1.9, 1]}>
      <spriteMaterial map={map} transparent alphaTest={0.05} toneMapped={false} />
    </sprite>
  )
}

export function Rider({ tokenId, moving, time }: { tokenId: string; moving: React.MutableRefObject<boolean>; time?: React.MutableRefObject<number> }) {
  const body = useRef<Group>(null)
  const wheels = useRef<Group[]>([])
  const eyes = useRef<Group>(null)
  useFrame(({ clock }, d) => {
    const t = time?.current ?? clock.elapsedTime
    const go = moving.current
    if (body.current) {
      body.current.position.y = 1.15 + Math.abs(Math.sin(t * (go ? 9 : 5))) * (go ? 0.08 : 0.22)
      body.current.rotation.z = Math.sin(t * 4.5) * 0.05
    }
    if (eyes.current) eyes.current.scale.y = t % 2.4 < 0.12 ? 0.15 : 1
    if (go) wheels.current.forEach(w => { w.rotation.z -= d * 9 })
  })
  const dark = '#2A1E1A'
  return (
    <group>
      <Box p={[0, 0.52, 0]} s={[1.55, 0.3, 0.9]} c="#A86B34" />
      <Box p={[0, 0.7, 0.46]} s={[1.65, 0.09, 0.06]} c="#C0392B" />
      <Box p={[1.1, 0.5, 0]} s={[0.7, 0.07, 0.07]} r={[0, 0, -0.2]} c="#8B6239" />
      {[-0.55, 0.55].map((x, i) => (
        <group key={x} position={[x, 0.33, 0.52]} ref={g => { if (g) wheels.current[i] = g }}>
          <mesh><torusGeometry args={[0.27, 0.07, 10, 24]} /><Mat c="#6E4320" /></mesh>
          <Box p={[0, 0, 0]} s={[0.5, 0.06, 0.05]} c="#F5C518" />
          <Box p={[0, 0, 0]} s={[0.06, 0.5, 0.05]} c="#F5C518" />
        </group>
      ))}
      <group ref={body} position={[0, 1.15, 0]}>
        {tokenId === 'ternero' || tokenId === 'ternera' ? (
          <Suspense fallback={null}><Official id={tokenId} /></Suspense>
        ) : (<>
        <Ball p={[0, 0, 0]} r={0.6} c={BODY[tokenId] ?? '#F5C518'} s={[1.05, 1, 0.9]} />
        <group ref={eyes} position={[0, 0.1, 0.52]}>
          {[-0.2, 0.2].map(x => <group key={x}><Ball p={[x, 0, 0]} r={0.085} c={dark} /><Ball p={[x + 0.03, 0.035, 0.075]} r={0.028} c="#FFFFFF" /></group>)}
        </group>
        <mesh position={[0, -0.06, 0.55]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.1, 0.025, 8, 16, Math.PI]} /><Mat c={dark} />
        </mesh>
        <Extras tokenId={tokenId} />
        </>)}
      </group>
    </group>
  )
}
