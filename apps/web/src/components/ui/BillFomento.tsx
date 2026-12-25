// Los billetes del juego de mesa del BFA (Diseño/Billetes): fondo pastel, marco, rótulo AGROPOLY
// y la hoja con la denominación. SVG puro, nítido a cualquier tamaño. Sin nombre de moneda impreso,
// igual que los originales.

import { useState } from 'react'

export type Denomination = 1 | 5 | 10 | 20 | 50 | 100 | 500

interface BillProps {
  denomination: Denomination
  size?: 'sm' | 'md' | 'lg'
  flippable?: boolean   // al tocarlo muestra el reverso (colores invertidos)
}

const SIZE: Record<NonNullable<BillProps['size']>, { w: number; h: number }> = {
  sm: { w: 64, h: 32 },
  md: { w: 128, h: 64 },
  lg: { w: 200, h: 100 },
}

export const BILL_COLORS: Record<Denomination, { ink: string; paper: string }> = {
  1:   { ink: '#000000', paper: '#CCCCCC' },
  5:   { ink: '#669033', paper: '#C3DD97' },
  10:  { ink: '#C4D500', paper: '#EEF4CC' },
  20:  { ink: '#00635A', paper: '#C0D9D7' },
  50:  { ink: '#033153', paper: '#C2CDD6' },
  100: { ink: '#EFD200', paper: '#FCF3C2' },
  500: { ink: '#F28C2A', paper: '#FCE3CC' },
}

/** Hoja BFA: esquinas redondeadas arriba-izquierda y abajo-derecha. */
function leaf(x: number, y: number, s: number) {
  const r = s / 2
  return `M${x},${y + r} A${r},${r} 0 0 1 ${x + r},${y} H${x + s} V${y + s - r} A${r},${r} 0 0 1 ${x + s - r},${y + s} H${x} Z`
}

function Face({ value, ink, paper }: { value: number; ink: string; paper: string }) {
  const bold = { fontFamily: 'Montserrat, system-ui, sans-serif', fontWeight: 900, textAnchor: 'middle' as const }
  return (
    <svg viewBox="0 0 200 100" width="100%" height="100%" style={{ display: 'block' }}>
      <rect width="200" height="100" fill={paper} />
      <rect x="4" y="7" width="192" height="88" fill="none" stroke={ink} strokeWidth="2.5" />
      <rect x="66" y="6" width="68" height="15" fill={paper} stroke={ink} strokeWidth="2.5" />
      <text x="100" y="17.5" fontSize="11" fill={ink} {...bold}>AGROPOLY</text>
      <path d={leaf(75, 28, 50)} fill="none" stroke={ink} strokeWidth="2.5" />
      <text x="100" y={value >= 100 ? 61 : 63} fontSize={value >= 100 ? 21 : 27} fill={ink} {...bold}>{value}</text>
      {[23, 151].map(x => (
        <g key={x}>
          <path d={leaf(x, 40, 26)} fill={ink} />
          <text x={x + 13} y="57" fontSize={value >= 100 ? 10 : 13} fill={paper} {...bold}>{value}</text>
        </g>
      ))}
      <text x="100" y="89" fontSize="6.5" fill={ink} textAnchor="middle" fontFamily="system-ui, sans-serif">
        BANCO DE FOMENTO AGROPECUARIO
      </text>
    </svg>
  )
}

export function BillFomento({ denomination, size = 'md', flippable = false }: BillProps) {
  const [flipped, setFlipped] = useState(false)
  const dim = SIZE[size]
  const { ink, paper } = BILL_COLORS[denomination]
  const face: React.CSSProperties = {
    position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: 3,
    backfaceVisibility: 'hidden', boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
  }
  return (
    <div
      onClick={() => flippable && setFlipped(v => !v)}
      title={`Billete de ƒ${denomination}`}
      style={{
        width: dim.w, height: dim.h, position: 'relative', transformStyle: 'preserve-3d',
        transition: 'transform 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
        transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
        cursor: flippable ? 'pointer' : 'default',
      }}
    >
      <div style={face}><Face value={denomination} ink={ink} paper={paper} /></div>
      <div style={{ ...face, transform: 'rotateY(180deg)' }}><Face value={denomination} ink={paper} paper={ink} /></div>
    </div>
  )
}

// Break a balance into the largest available denominations.
// E.g. 1500 → [500, 500, 500] · 87 → [50, 20, 10, 5, 1, 1]
const DENOMS: Denomination[] = [500, 100, 50, 20, 10, 5, 1]
export function decomposeBalance(amount: number): Denomination[] {
  const result: Denomination[] = []
  let remaining = Math.max(0, Math.floor(amount))
  for (const d of DENOMS) {
    while (remaining >= d) {
      result.push(d)
      remaining -= d
    }
    if (result.length >= 12) break  // cap so a million-dollar stack doesn't explode the DOM
  }
  return result
}

// Render a fanned-out stack of bills representing a balance.
// Used in StoryIntro PlayerScene to make the "ƒ1,500 starting credit" visual.
export function BillStack({ amount, size = 'sm', maxBills = 6 }: { amount: number; size?: 'sm' | 'md' | 'lg'; maxBills?: number }) {
  const bills = decomposeBalance(amount).slice(0, maxBills)
  return (
    <div style={{ position: 'relative', height: SIZE[size].h + 8, width: SIZE[size].w + (bills.length - 1) * 12 }}>
      {bills.map((d, i) => (
        <div
          key={`${d}-${i}`}
          style={{
            position: 'absolute',
            left: i * 12, top: 0,
            transform: `rotate(${(i - bills.length / 2) * 4}deg)`,
            transformOrigin: 'bottom center',
            zIndex: i,
          }}
        >
          <BillFomento denomination={d} size={size} />
        </div>
      ))}
    </div>
  )
}
