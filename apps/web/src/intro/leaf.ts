// La hoja del BFA: naranja arriba, verde abajo y la flecha blanca. Contorno medido del logo oficial (cuadro de 502).
// Aquí también crece en la mata: la flecha hace de nervadura y la hoja se dobla como una hoja de verdad.
import { g, path, polygon, setBrush } from './pen'

type Pt = readonly [number, number]
export const LEAF = 502

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt })

// Bordes de la flecha con cada mitad, de la cabeza hacia la base
const UPPER: Pt[] = [[322, 136], [287, 160], [255, 184], [225, 208], [197, 232], [170, 256], [146, 280], [123, 304], [101, 328], [81, 352], [62, 376], [45, 400], [28, 424], [13, 448], [0, 471]]
const LOWER: Pt[] = [[354, 176], [325, 200], [297, 224], [272, 248], [250, 272], [229, 296], [210, 320], [193, 344], [177, 368], [163, 392], [151, 416], [140, 440], [129, 464], [120, 488], [116, 502]]
const HEAD: Pt[] = [[303, 105], [303, 97], [310, 94], [412, 84], [419, 91], [394, 203], [386, 209], [380, 206]]
const topLeft = (n: number): Pt[] => [[0, 360], ...arc(250, 250, 250, Math.PI, Math.PI * 1.5, n), [376, 0], [502, 0]]
const bottomRight = (n: number): Pt[] => [[502, 126], ...arc(252, 250, 250, 0, Math.PI / 2, n), [185, 502]]

// `n` = finura de las esquinas redondas: mucha para la hoja grande, poca para las de la mata
const orangeHalf = (n: number): Pt[] => [[0, 471], ...topLeft(n), [416, 85], ...HEAD.slice(0, 4).reverse(), ...UPPER]
const greenHalf = (n: number): Pt[] => [[502, 0], ...bottomRight(n), ...[...LOWER].reverse(), ...HEAD.slice(4).reverse(), [417, 86]]
const ARROW: Pt[] = [...HEAD, ...LOWER, [40, 499], ...[...UPPER].reverse()]
const SHADE: Pt[] = [...LOWER, ...LOWER.map(([x, y], i): Pt => [x + 34 * Math.sin(Math.PI * i / (LOWER.length - 1)), y + 10 * Math.sin(Math.PI * i / (LOWER.length - 1))]).reverse()]

const toPath = (p: readonly Pt[]) => 'M' + p.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L') + 'Z'
/** La hoja plana en trazos, para dibujarla también fuera del lienzo. */
export const FLAT = {
  orange: toPath(orangeHalf(40)), green: toPath(greenHalf(40)), arrow: toPath(ARROW), shade: toPath(SHADE),
  body: toPath([[0, 502], ...topLeft(40), ...bottomRight(40)]), upper: toPath([[0, 502], ...topLeft(40)]), lower: toPath([[502, 0], ...bottomRight(40), [0, 502]]),
}

/** Contorno de la hoja, centrado y de lado 1: sirve de ventana para abrir y cerrar escenas. */
export const LEAF_OUTLINE = ([[0, 502], ...topLeft(12), ...bottomRight(12)] as Pt[]).map(([x, y]): Pt => [x / LEAF - .5, y / LEAF - .5])

/** La flecha del logo, en la misma medida que el contorno. */
export const LEAF_ARROW = ARROW.map(([x, y]): Pt => [x / LEAF - .5, y / LEAF - .5])

const upright = (from: string, to: string) => { const c = g.createLinearGradient(0, 0, 0, LEAF); c.addColorStop(0, from); c.addColorStop(.72, to); return c }

/** La hoja plana, como en el logo, en un cuadro de 502. `arrow` 0→1 traza la flecha; `split` separa las dos mitades. */
export function flatLeaf(arrow = 1, split = 0) {
  const orange = upright('#EA8130', '#FBCA05'), green = upright('#4FA52B', '#AAC400')
  if (split > 0) {
    g.save(); g.translate(-split, -split); g.fillStyle = orange; g.fill(path(FLAT.orange)); g.restore()
    g.save(); g.translate(split, split); g.fillStyle = green; g.fill(path(FLAT.green)); g.restore()
    return
  }
  g.fillStyle = green; g.fill(path(FLAT.lower)); g.fillStyle = orange; g.fill(path(FLAT.upper))
  if (arrow <= 0) return
  // La flecha sale de la esquina de abajo y la cabeza llega de último
  g.save()
  if (arrow < 1) { g.clip(path(FLAT.body)); g.beginPath(); const d = -40 + 1090 * arrow; g.moveTo(-40, 542); g.lineTo(-40, 542 - d); g.lineTo(-40 + d, 542); g.closePath(); g.clip(); const back = (1 - arrow) * 60; g.translate(-back, back) }
  g.globalAlpha *= .55; g.fillStyle = '#1D6B2B'; g.fill(path(FLAT.shade)); g.globalAlpha /= .55
  g.fillStyle = '#fff'; g.fill(path(FLAT.arrow)); g.restore()
}

// ── Hoja que se dobla: cada punto se pasa a (avance por la nervadura, distancia al costado) ──
const bendable = (p: readonly Pt[]) => p.map(([x, y]): Pt => [(x + LEAF - y) / (2 * LEAF), (x - LEAF + y) / (2 * LEAF)])
const B_ORANGE = bendable(orangeHalf(7)), B_GREEN = bendable(greenHalf(7)), B_ARROW = bendable(ARROW), B_SHADE = bendable(SHADE)

export interface LeafShape { x: number; y: number; angle: number; length: number; bend: number; width: number; side: number }

export function bentLeaf({ x, y, angle, length, bend, width, side }: LeafShape) {
  if (length < 1) return
  const k = Math.abs(bend) < .001 ? .001 : bend, r = length / k, sin0 = Math.sin(angle), cos0 = Math.cos(angle), w = length * width * side
  const map = (pts: readonly Pt[]) => pts.map(([u, v]) => {
    const a = angle + k * u, s = Math.sin(a), c = Math.cos(a)
    return [x + r * (s - sin0) - s * v * w, y - r * (c - cos0) + c * v * w]
  })
  const a1 = angle + k, ex = x + r * (Math.sin(a1) - sin0), ey = y - r * (Math.cos(a1) - cos0)
  const tone = (from: string, to: string) => { const q = g.createLinearGradient(x, y, ex, ey); q.addColorStop(.12, from); q.addColorStop(1, to); return q }
  polygon(tone('#FBCA05', '#EA7A2C'), map(B_ORANGE))
  polygon(tone('#AAC400', '#4FA52B'), map(B_GREEN))
  polygon('rgba(29,107,43,.5)', map(B_SHADE))
  polygon('#fff', map(B_ARROW))
}

/** Copias ya pintadas para las hojas que vuelan: frente y reverso. */
export function leafSprites(size: number) {
  return [false, true].map(back => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas
    const before = g
    setBrush(ctx); ctx.scale(size / LEAF, size / LEAF); flatLeaf(back ? 0 : 1); setBrush(before)
    if (back) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(38,128,32,.3)'; ctx.fillRect(0, 0, LEAF, LEAF) }
    return canvas
  })
}
