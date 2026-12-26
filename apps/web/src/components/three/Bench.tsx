// La banca del tablero: aquí esperan, bajo la hoja del BFA, quienes están en Emergencia Climática.
import { useMemo } from 'react'
import { DoubleSide, Shape } from 'three'
import { Text } from '@react-three/drei'
import boardFontUrl from '@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff?url'
import { LEAF_ARROW, LEAF_OUTLINE } from '../../intro/leaf'
import { BENCH } from '../../lib/board-positions'

type Points = readonly (readonly [number, number])[]
const shape = (points: Points) => { const s = new Shape(); points.forEach(([x, y], i) => { if (i) s.lineTo(x, -y); else s.moveTo(x, -y) }); return s }
const HALF = 17   // el contorno de la hoja: primero la mitad naranja, después la verde

function Leaf() {
  const [green, orange, arrow] = useMemo(() => [shape(LEAF_OUTLINE), shape(LEAF_OUTLINE.slice(0, HALF)), shape(LEAF_ARROW)], [])
  return (
    <>
      {([[green, '#7FB02E', 0], [orange, '#F39A2B', 0.006], [arrow, '#FFFFFF', 0.012]] as const).map(([s, color, z]) => (
        <mesh key={color} position={[0, 0, z]}>
          <shapeGeometry args={[s]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.18} roughness={0.6} side={DoubleSide} />
        </mesh>
      ))}
    </>
  )
}

const WOOD = '#B9823F', DARK = '#6B4322'

export function Bench() {
  return (
    <group position={[BENCH.x, 0, BENCH.z]} rotation={[0, BENCH.turn, 0]}>
      {[-0.08, 0.05].map(z => (
        <mesh key={z} position={[0, 0.2, z]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.035, 0.11]} />
          <meshStandardMaterial color={WOOD} roughness={0.7} />
        </mesh>
      ))}
      {[-0.62, 0.62].map(x => (
        <mesh key={x} position={[x, 0.1, 0]} castShadow>
          <boxGeometry args={[0.06, 0.2, 0.24]} />
          <meshStandardMaterial color={DARK} roughness={0.8} />
        </mesh>
      ))}
      {[0.34, 0.47].map(y => (
        <mesh key={y} position={[0, y, -0.17]} rotation={[-0.15, 0, 0]} castShadow>
          <boxGeometry args={[1.5, 0.08, 0.03]} />
          <meshStandardMaterial color={WOOD} roughness={0.7} />
        </mesh>
      ))}
      {[-0.66, 0.66].map(x => (
        <mesh key={x} position={[x, 0.3, -0.18]} castShadow>
          <boxGeometry args={[0.05, 0.6, 0.05]} />
          <meshStandardMaterial color={DARK} roughness={0.8} />
        </mesh>
      ))}
      <group position={[0, 0.82, -0.26]} rotation={[-0.35, 0, 0]} scale={0.78}><Leaf /></group>
      <Text
        font={boardFontUrl} position={[0, 0.02, 0.42]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.2} color="#F5C518"
        anchorX="center" anchorY="middle" letterSpacing={0.06} outlineWidth={0.008} outlineColor="#0D2B14"
      >
        LA BANCA
      </Text>
    </group>
  )
}
