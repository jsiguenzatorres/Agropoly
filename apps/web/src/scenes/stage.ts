// Escenario de las escenas cortas: una cámara de verdad (gira, sube, se acerca) sobre personajes dibujados.
// El mundo se mide en metros: x a la derecha, y hacia arriba, z hacia el fondo. Todo lo parado mira siempre a la cámara.
import { clamp, mix, noise } from '../intro/motion'
import { curve, g, oval } from '../intro/pen'

const PI = Math.PI
export type V3 = readonly [x: number, y: number, z: number]
/** Una toma: hacia dónde mira, de qué lado (`yaw`), desde qué altura (`el`, negativo = desde el suelo),
 *  a qué distancia y cuánto mundo tiene que caber (ancho × alto). */
export interface Shot { at: V3; yaw?: number; el?: number; dist?: number; w: number; h: number; roll?: number }

/** Cuántos puntos de dibujo miden un metro: las piezas se dibujan paradas en (0, 0). */
export const UNIT = 150
const NEAR = .14

/** Una figura del juego (ficha o mascota): la dibuja la página encima del lienzo. */
export interface FigurePlace { x: number; y: number; size: number; rot: number; sx: number; sy: number; alpha: number; depth: number }
interface Item { depth: number; x: number; y: number; k: number; lean: number; alpha: number; draw: (k: number) => void }

// ── Horas del día ──
export interface Hour {
  sky: readonly [string, string, string]; volcano: string; hills: string; far: string; near: string; row: string
  cloud: string; cloudAlpha: number; sun: string; glow: number; shade: number
}
export const HOURS = {
  alba: { sky: ['#1E6A92', '#8CC5BF', '#FFE3A6'], volcano: '#3F7E8C', hills: '#4C9063', far: '#A5C257', near: '#6F9E2C', row: '#5E8C2A', cloud: '#FFFFFF', cloudAlpha: .75, sun: '#FFF1BF', glow: 1, shade: 0 },
  dia: { sky: ['#3694C4', '#8FD1E4', '#E6F6E0'], volcano: '#4F93A5', hills: '#4D9A5B', far: '#A9CB55', near: '#74A52E', row: '#5E8C2A', cloud: '#FFFFFF', cloudAlpha: .8, sun: '#FFF1BF', glow: .8, shade: 0 },
  tarde: { sky: ['#2C5C86', '#E79A5B', '#FFD88A'], volcano: '#5B5F7D', hills: '#5D8152', far: '#C2B24E', near: '#7F9430', row: '#667F28', cloud: '#FFE2C0', cloudAlpha: .5, sun: '#FFF0C0', glow: 1, shade: .06 },
  tormenta: { sky: ['#182536', '#33475E', '#7D93A3'], volcano: '#26394B', hills: '#2C5350', far: '#557052', near: '#3D5C31', row: '#30491F', cloud: '#2A3A4F', cloudAlpha: .95, sun: '#C9D6DF', glow: 0, shade: .2 },
  seco: { sky: ['#75858F', '#B4B1A6', '#E3D2AC'], volcano: '#8A8F8E', hills: '#9C9474', far: '#CDB57E', near: '#A98650', row: '#8B6A46', cloud: '#FFFFFF', cloudAlpha: .28, sun: '#F6E3B2', glow: .25, shade: .1 },
} satisfies Record<string, Hour>
export type HourName = keyof typeof HOURS

const channel = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
export const tint = (a: string, b: string, u: number) => u <= 0 ? a : u >= 1 ? b : '#' + [0, 1, 2].map(i => Math.round(mix(channel(a, i), channel(b, i), u)).toString(16).padStart(2, '0')).join('')
/** De una hora a otra, para que amanezca o se nuble a la vista. */
export function between(a: Hour, b: Hour, u: number): Hour {
  if (u <= 0) return a
  if (u >= 1) return b
  const c = (k: 'volcano' | 'hills' | 'far' | 'near' | 'row' | 'cloud' | 'sun') => tint(a[k], b[k], u), n = (k: 'cloudAlpha' | 'glow' | 'shade') => mix(a[k], b[k], u)
  return { sky: [0, 1, 2].map(i => tint(a.sky[i], b.sky[i], u)) as unknown as Hour['sky'], volcano: c('volcano'), hills: c('hills'), far: c('far'), near: c('near'), row: c('row'), cloud: c('cloud'), sun: c('sun'), cloudAlpha: n('cloudAlpha'), glow: n('glow'), shade: n('shade') }
}

// Volcanes alrededor: [hacia dónde, qué tan alto, qué tan ancho]
const PEAKS = [[-.62, .15, .42], [-.44, .135, .3], [.52, .185, .36], [1.5, .13, .45], [-1.75, .16, .4], [2.6, .17, .42], [-2.7, .14, .4]] as const
const ridge = (a: number) => { let v = 0; for (const [p, h, w] of PEAKS) { const d = Math.abs(Math.atan2(Math.sin(a - p), Math.cos(a - p))) / w; if (d < 1) v = Math.max(v, Math.min(h * .955, h * (1 - d) ** 1.18)) } return v }
const hill = (a: number) => .034 + .013 * Math.sin(a * 6 + 1) + .008 * Math.sin(a * 15)

export type Stage = ReturnType<typeof createStage>

export function createStage(vw: number, vh: number) {
  /** En pantallas angostas la gente se junta para que nadie quede afuera. */
  const squeeze = clamp(vw / vh / 1.25, .5, 1)
  const cx = vw / 2, cy = vh * (vw < vh ? .5 : .45)
  let pos: V3 = [0, 1, -6], right: V3 = [1, 0, 0], up: V3 = [0, 1, 0], ahead: V3 = [0, 0, 1], f = 500, yaw = 0, el = 0, roll = 0, jx = 0, jy = 0
  let items: Item[] = []
  const figures = new Map<string, FigurePlace>()

  function look(s: Shot, jolt: readonly [number, number] = [0, 0]) {
    yaw = s.yaw ?? 0; el = s.el ?? 0; roll = s.roll ?? 0
    const d = s.dist ?? 6, a = Math.sin(yaw), b = Math.cos(yaw), c = Math.sin(el), e = Math.cos(el)
    ahead = [a * e, -c, b * e]; right = [b, 0, -a]; up = [a * c, e, b * c]
    pos = [s.at[0] * squeeze - ahead[0] * d, Math.max(.07, s.at[1] - ahead[1] * d), s.at[2] - ahead[2] * d]
    f = d * Math.min(vw / (s.w * squeeze ** .7), vh * .8 / s.h)
    ;[jx, jy] = jolt; items = []; figures.clear()
  }
  const view = (x: number, y: number, z: number): V3 => {
    const a = x - pos[0], b = y - pos[1], c = z - pos[2]
    return [a * right[0] + b * right[1] + c * right[2], a * up[0] + b * up[1] + c * up[2], a * ahead[0] + b * ahead[1] + c * ahead[2]]
  }
  const screen = (v: V3): [number, number] => [cx + f * v[0] / v[2], cy - f * v[1] / v[2]]
  /** Un punto del cielo, según hacia dónde queda y qué tan alto. */
  const far = (a: number, h: number): [number, number] => {
    const s = Math.sin(a - yaw), c = Math.cos(a - yaw), z = c * Math.cos(el) - h * Math.sin(el)
    return [cx + f * s / Math.max(z, .05), cy - f * (h * Math.cos(el) + c * Math.sin(el)) / Math.max(z, .05)]
  }
  const reach = vw + vh   // de sobra para que la cámara ladeada no deje esquinas vacías

  function sky(h: Hour, t: number, o: { sun?: readonly [number, number]; clouds?: number; rays?: number; drift?: number } = {}) {
    const y = far(yaw, 0)[1], tall = Math.max(vh * .7, f * .75)
    const q = g.createLinearGradient(0, y - tall, 0, y); q.addColorStop(0, h.sky[0]); q.addColorStop(.58, h.sky[1]); q.addColorStop(1, h.sky[2])
    g.fillStyle = q; g.fillRect(-reach, -reach, reach * 3, reach * 3)
    if (o.sun && Math.cos(o.sun[0] - yaw) > .25) {
      const [x, s] = far(o.sun[0], o.sun[1]), r = f * .055, big = Math.max(vw, vh)
      if (h.glow > 0) {
        g.save(); g.globalAlpha = Math.min(1, h.glow)
        const c = g.createRadialGradient(x, s, r * .5, x, s, r * 9); c.addColorStop(0, 'rgba(255,238,170,.9)'); c.addColorStop(1, 'rgba(255,226,140,0)')
        g.fillStyle = c; g.fillRect(x - r * 9, s - r * 9, r * 18, r * 18)
        if ((o.rays ?? 1) > .02) {
          g.globalAlpha *= o.rays ?? 1
          const w = g.createRadialGradient(x, s, r, x, s, big); w.addColorStop(0, 'rgba(255,242,190,.42)'); w.addColorStop(1, 'rgba(255,242,190,0)')
          g.fillStyle = w; g.beginPath()
          for (let i = 0; i < 14; i++) { const u = i * PI / 7 + t * .07; g.moveTo(x, s); g.lineTo(x + Math.cos(u - .075) * big, s + Math.sin(u - .075) * big); g.lineTo(x + Math.cos(u + .075) * big, s + Math.sin(u + .075) * big) }
          g.fill()
        }
        g.restore()
      }
      oval(h.sun, x, s, r, r)
    }
    const span = Math.min(1.25, Math.atan(reach / 2 / f) + .1), n = 44
    const band = (color: string, height: (a: number) => number) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(...far(yaw - span, -.02))
      for (let i = 0; i <= n; i++) { const a = yaw - span + 2 * span * i / n; g.lineTo(...far(a, height(a))) }
      g.lineTo(...far(yaw + span, -.02)); g.closePath(); g.fill()
    }
    band(h.volcano, ridge)
    const count = o.clouds ?? 7
    g.save(); g.globalAlpha *= h.cloudAlpha
    for (let i = 0; i < count; i++) {
      const a = (noise(i + 3) - .5) * 5.4 + (o.drift ?? .012) * t + i * .13, up2 = .2 + .3 * noise(i + 40)
      if (Math.cos(a - yaw) < .35) continue
      const [x, w] = far(a, up2), e = f * (.0011 + .0009 * noise(i + 8))
      for (const [p, s, r] of [[0, 0, 24], [28, -12, 32], [62, -4, 28], [90, 6, 18], [44, 8, 30]]) oval(h.cloud, x + p * e, w + s * e, r * e, r * e * .7)
    }
    g.restore()
    band(h.hills, hill)
  }

  function clipped(points: readonly (readonly [number, number, number])[]): V3[] {
    const v = points.map(p => view(p[0], p[1], p[2])), out: V3[] = []
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], ia = a[2] > NEAR, ib = b[2] > NEAR
      if (ia) out.push(a)
      if (ia !== ib) { const u = (NEAR - a[2]) / (b[2] - a[2]); out.push([mix(a[0], b[0], u), mix(a[1], b[1], u), NEAR]) }
    }
    return out
  }
  /** Una superficie del mundo (surcos, calle, tablero), en perspectiva. Devuelve si se ve. */
  function plane(color: string | CanvasGradient, points: readonly V3[]) {
    const v = clipped(points)
    if (v.length < 3) return false
    g.fillStyle = color; g.beginPath(); for (const p of v) g.lineTo(...screen(p)); g.closePath(); g.fill()
    return true
  }
  const strip = (color: string, x0: number, x1: number, z0: number, z1: number, y = 0) => plane(color, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]])

  function ground(h: Hour, o: { rows?: number; from?: number; to?: number; center?: number } = {}) {
    const y = far(yaw, 0)[1], low = Math.max(vh * 1.25, y + 10)
    const q = g.createLinearGradient(0, y, 0, low); q.addColorStop(0, h.far); q.addColorStop(1, h.near)
    g.fillStyle = q; g.fillRect(-reach, y, reach * 3, reach * 3)
    if (o.rows !== 0) {
      const wide = o.rows ?? 1.1, mid = Math.round((o.center ?? pos[0]) / wide)
      g.save(); g.globalAlpha *= .3
      for (let i = mid - 26; i <= mid + 26; i++) strip(h.row, i * wide, (i + .5) * wide, o.from ?? pos[2] - 6, o.to ?? pos[2] + 60)
      g.restore()
    }
    // Aire de por medio: lo lejano se aclara y los surcos se funden en el horizonte
    const deep = Math.max(24, f * .11), a = g.createLinearGradient(0, y, 0, y + deep); a.addColorStop(0, h.far); a.addColorStop(1, h.far + '00')
    g.fillStyle = a; g.fillRect(-reach, y - 1, reach * 3, deep + 1)
  }

  /** Mancha redonda en el suelo (sombra, tierra removida, charco de luz). */
  function spot(color: string | CanvasGradient, x: number, z: number, r: number, alpha = 1, y = 0) {
    const v = view(x, y, z)
    if (v[2] < NEAR * 2) return
    const [a, b] = screen(v), k = f / v[2], flat = clamp((pos[1] - y) / Math.hypot(v[2], pos[1] - y), .05, 1)
    g.save(); g.globalAlpha *= alpha; g.fillStyle = color; g.beginPath(); g.ellipse(a, b, r * k, r * k * flat, 0, 0, PI * 2); g.fill(); g.restore()
  }
  const shadow = (x: number, z: number, r: number, height = 0) => spot('#16210A', x, z, r * (1 + height * .12), .28 / (1 + height * 1.4))

  /** Algo parado en el mundo; se dibuja en su lugar cuando toca, de atrás hacia adelante. */
  function put(p: V3, draw: (k: number) => void, o: { lean?: number; alpha?: number; bias?: number } = {}) {
    const v = view(p[0], p[1], p[2])
    if (v[2] < NEAR * 2 || (o.alpha ?? 1) <= 0) return
    const [x, y] = screen(v), k = f / v[2]
    if (x < -5 * k - reach * .2 || x > vw + 5 * k + reach * .2) return
    items.push({ depth: v[2] + (o.bias ?? 0), x, y, k, lean: o.lean ?? 0, alpha: o.alpha ?? 1, draw })
  }
  /** Una ficha o mascota: va en la página, encima del dibujo. `tall` = alto en metros. */
  function figure(name: string, p: V3, tall: number, o: { rot?: number; sx?: number; sy?: number; alpha?: number } = {}) {
    const v = view(p[0], p[1], p[2])
    if (v[2] < NEAR * 2) return
    const [x, y] = screen(v), k = f / v[2], c = Math.cos(roll), s = Math.sin(roll), dx = x - cx, dy = y - cy
    figures.set(name, { x: cx + dx * c - dy * s + jx, y: cy + dx * s + dy * c + jy, size: tall * k, rot: (o.rot ?? 0) + roll, sx: o.sx ?? 1, sy: o.sy ?? 1, alpha: o.alpha ?? 1, depth: v[2] })
  }

  /** Todo lo que se dibuja va aquí adentro: aplica el ladeo y la sacudida de la cámara. */
  function frame(paint: () => void) {
    g.save(); g.translate(cx + jx, cy + jy); g.rotate(roll); g.translate(-cx, -cy)
    paint(); flush(); g.restore()
  }
  function flush() {
    items.sort((a, b) => b.depth - a.depth)
    for (const i of items) {
      g.save(); g.globalAlpha *= i.alpha; g.translate(i.x, i.y); g.scale(i.k / UNIT, i.k / UNIT)
      if (i.lean) g.transform(1, 0, -i.lean, 1, 0, 0)
      i.draw(i.k); g.restore()
    }
    items = []
  }

  // ── Encima de todo ──
  function rain(t: number, power: number, slant = -.3) {
    if (power <= 0) return
    g.save(); g.lineCap = 'round'
    for (let layer = 0; layer < 3; layer++) {
      const n = Math.round(46 * power * Math.max(.5, vw * vh / 1.1e6)), fast = 1.5 + layer * .55, l = 14 + layer * 16
      g.strokeStyle = `rgba(214,232,244,${.2 + layer * .13})`; g.lineWidth = .9 + layer * .7; g.beginPath()
      for (let i = 0; i < n; i++) {
        const u = (noise(i + layer * 90) + t * fast) % 1, y = u * (vh + 120) - 60, x = noise(i + layer * 90 + 400) * (vw + 240) - 60 + slant * y
        g.moveTo(x, y); g.lineTo(x + slant * l, y + l)
      }
      g.stroke()
    }
    g.restore()
  }
  function veil(color: string, alpha: number) { if (alpha > .004) { g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(-40, -40, vw + 80, vh + 80); g.restore() } }
  let corners: CanvasGradient | undefined
  function vignette(alpha = .42) {
    if (!corners) { corners = g.createRadialGradient(cx, vh * .45, Math.min(vw, vh) * .42, cx, vh * .5, Math.hypot(vw, vh) * .62); corners.addColorStop(0, 'rgba(4,16,8,0)'); corners.addColorStop(1, 'rgba(4,16,8,1)') }
    g.save(); g.globalAlpha = alpha; g.fillStyle = corners; g.fillRect(-40, -40, vw + 80, vh + 80); g.restore()
  }

  return {
    vw, vh, squeeze, figures, look, sky, ground, plane, strip, spot, shadow, put, figure, frame, rain, veil, vignette,
    /** Posición lateral, ya acomodada al ancho de la pantalla. */
    x: (v: number) => v * squeeze,
    eye: () => pos, project: (p: V3) => { const v = view(p[0], p[1], p[2]); return v[2] < NEAR * 2 ? null : { at: screen(v), k: f / v[2] } },
  }
}

/** Zacate suelto alrededor de un punto, para que el suelo no se vea liso. `clear` = redondel sin zacate en el centro. */
export function grass(st: Stage, n: number, spread: number, color: string, t: number, z = 0, clear = 0) {
  for (let i = 0; i < n; i++) {
    const x = (noise(i + 11) - .5) * spread * 2, d = z + (noise(i + 57) - .5) * spread * 1.6, s = 5 + 9 * noise(i + 23), w = 3 * Math.sin(t * 2.2 + x * 2)
    if (Math.hypot(x, d * 1.3) < clear) continue
    st.put([x, 0, d], () => { for (const q of [-1, 0, 1]) curve(color, 3, 0, 1, q * 3, -s * .7, q * 7 + w, -s * 1.5) })
  }
}
