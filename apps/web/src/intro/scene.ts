// La introducción completa, dibujada en vivo: la hoja del BFA se abre, la familia siembra una moneda,
// crece la mata con hojas del BFA y todo se cierra justo sobre el logo del menú.
// `t` va en segundos; `render` puede dibujar cualquier instante. Medidas de la escena: el suelo está en y = 1085.
import { AMP, COIN_SIGN, LAYERS, PHRASE, PHRASE_WIDTH, SLOGAN, SLOGAN_GLYPHS } from './artwork'
import { bentLeaf, flatLeaf, LEAF, leafSprites } from './leaf'
import {
  at, blink, blur, clamp, drag, firstTime, jumps, keys, mix, noise, ramp, smooth, spring, sum, track, walk, wind,
  type Fn, type Jump, type Track, type WalkPlan,
} from './motion'
import { box, curve, F, g, oval, path, polygon, setBrush } from './pen'
import { boy, farmer, FLOOR, girl, mother, pitchfork, type Pose } from './puppets'

export interface Rect { x: number; y: number; w: number; h: number }
export interface Art { layers: CanvasImageSource; bank: CanvasImageSource; cover: CanvasImageSource }

const PI = Math.PI, S = .56, GROUND = 1085, PLANT_X = 546, GRAVITY = 2100

// ── Guion ──
export const OPEN = -2.8                 // aparece la hoja
export const DIVE = OPEN + 1.25          // la cámara entra por la flecha
const PART = OPEN + 1.66, OPENED = PART + .95
const T_COIN = 2.78, T_TOSS = 3.62, T_LAND = 4.5, T_SPROUT = 4.85, T_GROW = 5.5, T_SIGN = 6.6, T_HIT = T_SIGN + .33
const T_PHRASE = 8, T_DROP = 8.75, T_CRATE = 9.6, T_SLOGAN = 9.25, T_BANK = 10
export const GUST = 11.55                // el viento de hojas empieza el cierre
const SWAP = GUST + 1.02
export const REVEAL = GUST + 2.05        // el menú ya puede aparecer
export const FINISH = GUST + 4.6

const punch = (x: number, y: number, a: number, l: number): [number, number] => [x + Math.sin(a) * l, y + Math.cos(a) * l]
const toss = (a: readonly number[], b: readonly number[], D: number) => {
  const vx = (b[0] - a[0]) / D, vy = (b[1] - a[1] - .5 * GRAVITY * D * D) / D
  return (s: number): [number, number] => [a[0] + vx * s, a[1] + vy * s + .5 * GRAVITY * s * s]
}

// ══ Reparto ══
type Keys = readonly (readonly [number, number])[]
interface Cast { tall: number; lean: number; walk: WalkPlan; jumps: readonly Jump[]; sway: Keys; head: Keys; look: readonly (readonly [number, number, number])[]; blinks: number[]; mouth: Keys }

function actor(c: Cast) {
  const w = walk(c.walk, S), j = jumps(c.jumps), dir = c.walk.dir
  const y = sum(w.y, j.crouch, j.air.map(v => -v))
  const lean = sum(spring(t => dir * c.lean * w.going(t) + keys(c.sway)(t), 2, .55), drag(w.x, 1.5, .55, -.00042))
  const headX = w.x.map((v, i) => v + Math.sin(lean[i]) * c.tall), headX2 = blur(headX, .02), headY = blur(y, .015)
  return {
    c, w, j, y, lean, headX, headY,
    head: sum(spring(keys(c.head), 2.1, .62), lean.map(v => -v * .55), drag(headX2, 2.4, .4, .00009)),
    lookX: spring(keys(c.look.map(k => [k[0], k[1]] as const)), 3, .75), lookY: spring(keys(c.look.map(k => [k[0], k[2]] as const)), 3, .75),
    eye: blink(c.blinks), mouth: spring(keys(c.mouth), 4, .5),
    hatY: drag(headY, 4.2, .35, 1.5), hat: drag(headX2, 2.6, .3, .00012), hair: sum(drag(headX2, 1.7, .22, -.00022), drag(headY, 2.1, .25, -.00016)),
  }
}
type Actor = ReturnType<typeof actor>

function pose(o: Actor, t: number): Pose & { x: number; air: number } {
  const air = at(o.j.air, t), x = at(o.w.x, t)
  const feet = [0, 1].map(i => { const p = o.w.foot(i, t); return { x: p.x - x, lift: p.lift + air + Math.min(14, air * .25), pitch: p.pitch + p.dir * Math.min(.45, air * .008), dir: p.dir } })
  return {
    x, air, feet, y: at(o.y, t) + 1.5, lean: at(o.lean, t), head: at(o.head, t) + .012 * Math.sin(t * 1.7 + o.c.tall),
    face: [at(o.lookX, t), at(o.lookY, t)], eye: o.eye(t), mouth: at(o.mouth, t), breath: 1 + .006 * Math.sin(t * 2.4 + o.c.tall),
    hat: at(o.hat, t), hatY: Math.min(1, at(o.hatY, t)), hair: at(o.hair, t), knee: o.c.walk.dir,
  }
}
const limb = (k1: Fn, k2: Fn, k3: Fn, f = 2.6, z = .5) => [spring(k1, f, z), spring(k2, f * .85, z * .9), spring(k3, f * .75, z * .8)]

/** `wide`: en pantallas anchas la familia se separa para que la mata luzca. */
function castFamily(wide: boolean) {
  const [dadX, sisX, kidX, momX] = wide ? [70, 292, 800, 1022] : [138, 338, 752, 962]
  const dad = actor({
    tall: 420, lean: .055, walk: { t0: -2.6, T: .43, n: 10, stride: 192, x1: dadX, dir: 1, stance: [-80, 82], lift: 46, dip: 15 },
    jumps: [[7.25, .42, 34]], sway: [[0, 0], [1.85, -.03], [2.02, .05], [2.4, 0], [4.35, .05], [4.85, -.05], [5.5, 0], [GUST + .05, .05], [GUST + .4, 0]],
    head: [[0, 0], [2.3, .06], [2.8, .1], [3.6, -.02], [4.3, .14], [4.9, .1], [5.5, -.1], [6.2, -.2], [7.8, -.06], [9.6, .02], [10.4, .06], [11.1, -.03], [GUST, -.12]],
    look: [[0, 5, 0], [2.3, 9, 5], [3.6, 9, -3], [4.2, 9, 8], [5.5, 9, -4], [6.1, 8, -9], [7.9, 5, -6], [9.7, 0, 0], [GUST, 6, -6]],
    blinks: [-.7, 1, 2.5, 4.05, 5, 6.4, 8.1, 9.7, 11.2], mouth: [[0, .85], [4.8, .6], [5.5, 1.1], [7, 1.35], [8.2, 1], [GUST, 1.3], [SWAP, 1]],
  })
  const dadArm = limb(
    t => keys([[0, .2], [2.75, .55], [3.6, .3], [4.85, .3], [5.4, .4], [7.05, 2.55], [8.3, .3], [9.95, 1.82], [GUST + .05, .5], [GUST + .36, 2.6]])(t) - .42 * dad.w.phase(t),
    t => keys([[0, .35], [2.75, 1.5], [3.6, .5], [4.85, .95], [5.4, .7], [7.05, 2.9], [8.3, .5], [9.95, 2.75], [GUST + .05, 1], [GUST + .36, 2.9]])(t) - .5 * dad.w.phase(t - .06) + (t > 10.05 && t < GUST ? .3 * Math.sin((t - 10.05) * 9.5) : 0),
    t => keys([[0, .35], [2.75, 1.9], [3.6, .5], [4.85, 1.35], [5.4, .7], [7.05, 2.9], [8.3, .45], [9.95, 2.85], [GUST + .36, 2.9]])(t) + (t > 10.05 && t < GUST ? .5 * Math.sin((t - 10.15) * 9.5) : 0))
  const wheat = sum(drag(dad.headX, 2.6, .18, -.0002), drag(dad.headY, 3, .18, .0004))

  // El trinche va de bastón: la punta queda clavada mientras el cuerpo avanza y después se adelanta
  const { t0, T, n, stride, x1 } = dad.c.walk, X = x1 / S - 205, ready = dad.w.end - .3
  const cane = (t: number) => {
    const c = Math.max(0, (t - t0) / (2 * T)), k = Math.floor(c), w = clamp((c - k - .64) / .36)
    return [X - stride * (n - 2 * k) + 120 + 2 * stride * smooth(w), 44 * Math.sin(PI * w)]
  }
  const last = cane(ready - .001)[0]
  const forkX = track(t => t < ready ? cane(t)[0] : mix(last, X, smooth((t - ready) / .5)))
  const fork = {
    x: forkX,
    lift: sum(track(t => t < ready ? cane(t)[1] : 0), spring(keys([[0, 0], [ready, 50], [1.8, 125], [2.06, -14]]), 5.5, .62)),
    lean: sum(track(t => Math.atan((at(dad.w.x, t) - 205 - at(forkX, t)) / 575)), spring(keys([[0, 0], [1.8, -.04], [2.06, .02], [2.14, 0]]), 3, .35)),
  }

  const mom = actor({
    tall: 420, lean: .045, walk: { t0: -.78, T: .43, n: 6, stride: 178, x1: momX, dir: -1, stance: [-42, 92], lift: 40, dip: 13 },
    jumps: [[7.33, .36, 20]], sway: [[0, 0], [4.35, -.04], [4.85, .05], [5.5, 0], [GUST + .05, -.05], [GUST + .4, 0]],
    head: [[0, 0], [2.3, -.08], [3.5, -.05], [4.3, -.14], [4.9, -.08], [5.5, .06], [6.2, .15], [8, .04], [8.8, -.05], [9.55, -.13], [10.3, .02], [11, -.05], [GUST, .08]],
    look: [[0, -5, 0], [2.4, -7, 3], [3.6, -7, -2], [4.2, -7, 6], [5.5, -6, -4], [6.2, -4, -6], [8.8, -7, -4], [9.5, -5, 7], [10.3, -1, 0], [GUST, -5, -5]],
    blinks: [.9, 2.2, 3.9, 5.05, 6.7, 8.4, 10.1, 11.4], mouth: [[0, .9], [5.4, 1.15], [7, 1.35], [8.2, 1], [9.6, 1.3], [10.4, 1], [GUST, 1.3], [SWAP, 1]],
  })
  const thump = track(t => t > T_CRATE ? 24 * Math.exp(-(t - T_CRATE) * 7) * Math.sin((t - T_CRATE) * 20) : 0)
  const crate = {
    skirt: sum(drag(mom.w.x, 1.5, .28, -.00016), track(t => .035 * mom.w.phase(t))),
    y: sum(drag(mom.headY, 3, .3, .5), thump), tilt: sum(drag(mom.w.x, 2, .3, .00003), thump.map(v => -v * .0022)),
    veg: sum(drag(mom.w.x, 2.8, .16, -.00022), drag(mom.headY, 3.2, .16, .00035), thump.map(v => v * .006)),
  }

  const sis = actor({
    tall: 260, lean: .11, walk: { t0: -1.4, T: .275, n: 14, stride: 165, x1: sisX, dir: 1, stance: [-56, 74], lift: 58, dip: 12, float: 26 },
    jumps: [[7.07, .42, 66], [7.65, .42, 58], [8.2, .38, 40]], sway: [[0, 0], [4.35, .08], [4.85, -.04], [5.5, 0]],
    head: [[0, 0], [2.7, .07], [3.6, -.05], [4.3, .16], [4.9, .1], [5.5, -.14], [6.1, -.24], [8.3, -.08], [9.8, .05], [10.6, -.07], [11.2, .04], [GUST, -.18]],
    look: [[0, 5, 0], [2.6, 7, 0], [3.6, 7, -4], [4.2, 7, 6], [5.5, 6, -5], [6.1, 5, -8], [8.4, 3, -5], [9.8, 0, 0], [GUST + .2, 3, -7]],
    blinks: [-.2, 1.6, 2.75, 4, 5.3, 6.5, 8.6, 10, 11.4], mouth: [[0, 1.05], [3, .85], [4.85, .6], [5.4, 1.2], [7, 1.45], [8.6, 1], [GUST, 1.35]],
  })
  const carrots = {
    arm: sum(spring(keys([[0, -.03], [2.6, 0], [5.4, -.05], [7, -.24], [8.4, 0], [10.4, -.09], [11.1, 0], [GUST + .3, -.24]]), 2.6, .42), drag(sis.headY, 2.8, .3, .00012)),
    load: sum(drag(sis.headY, 3.2, .35, .35), spring(keys([[0, 0], [7, -26], [8.4, 0], [GUST + .3, -26]]), 2.4, .5)),
    fronds: sum(drag(sis.headX, 2.4, .16, -.0002), drag(sis.headY, 3, .14, .0005), track(t => .16 * ramp(t, GUST, GUST + .4) * Math.sin(t * 17))),
  }

  const kid = actor({
    tall: 260, lean: .12, walk: { t0: -.09, T: .27, n: 10, stride: 172, x1: kidX, dir: -1, stance: [-66, 66], lift: 60, dip: 12, float: 28 },
    jumps: [[7.15, .42, 72], [7.71, .42, 62]], sway: [[0, 0], [3.3, .09], [3.55, -.13], [4, -.03], [4.35, -.08], [4.86, .04], [5.5, 0]],
    head: [[0, 0], [2.9, -.1], [3.35, .03], [3.65, .06], [4, -.05], [4.3, -.18], [4.9, -.1], [5.5, .14], [6.1, .22], [8.3, .06], [9.9, -.04], [10.8, .06], [GUST, .18]],
    look: [[0, -5, 0], [2.85, -7, 4], [3.6, -7, -4], [4.2, -7, 6], [5.5, -5, -5], [6.1, -4, -8], [8.4, -1, -4], [9.9, 1, 0], [GUST + .2, -3, -7]],
    blinks: [1.4, 2.8, 4.05, 5.35, 6.3, 8.3, 9.9, 11.3], mouth: [[0, 1], [3, .8], [3.7, 1.1], [4.85, .6], [5.4, 1.2], [7, 1.4], [8.5, 1], [GUST, 1.3]],
  })
  const armL = limb(
    t => keys([[0, -.25], [2.72, -.75], [3.28, .5], [3.52, -1.95], [3.95, -.9], [4.4, -.35], [5.4, -.3], [7.03, -2.6], [8.25, -.3], [9.1, -.25], [GUST + .25, -2.35]])(t) - .75 * kid.w.phase(t),
    t => keys([[0, -1.2], [2.6, -.4], [2.72, -2.35], [3.28, .1], [3.52, -2.15], [3.95, -1.3], [4.4, -.5], [5.4, -.45], [7.03, -2.95], [8.25, -.4], [GUST + .25, -2.75]])(t) - .5 * kid.w.phase(t) + (t > GUST + .4 ? .35 * Math.sin((t - GUST) * 13) : 0),
    t => keys([[0, -1.2], [2.6, -.3], [2.72, -2.5], [3.28, 0], [3.52, -2.3], [3.95, -1], [4.4, -.4], [5.4, -.4], [7.03, -2.95], [8.25, -.3], [GUST + .25, -2.8]])(t) + (t > GUST + .4 ? .5 * Math.sin((t - GUST) * 13 - .5) : 0), 2.9, .62)
  const armR = limb(
    t => keys([[0, .25], [2.7, .3], [3.3, .5], [3.55, .75], [4.2, .25], [5.4, .3], [7.07, 2.6], [8.3, .3], [10, .35]])(t) + .75 * kid.w.phase(t),
    t => keys([[0, 1.2], [2.6, .4], [3.55, 1.1], [4.2, .4], [5.4, .5], [7.07, 2.95], [8.3, .5]])(t) + .5 * kid.w.phase(t),
    t => keys([[0, 1.2], [2.6, .4], [3.55, 1.1], [4.2, .4], [5.4, .5], [7.07, 2.95], [8.3, .45]])(t), 3, .52)
  /** Dónde va la palma del niño, para que la moneda viaje pegada a ella. */
  const palm = (t: number): [number, number] => {
    const [a, b] = punch(1104, 1248, at(armL[0], t), 100), [c, d] = punch(a, b, at(armL[1], t), 88), [x, y] = punch(c, d, at(armL[2], t), 34)
    const i = at(kid.lean, t), dx = x - 1166, dy = y - 1470
    return [(at(kid.w.x, t) + dx * Math.cos(i) - dy * Math.sin(i)) * S, GROUND + (1470 + at(kid.y, t) + 1.5 + dx * Math.sin(i) + dy * Math.cos(i) - FLOOR) * S]
  }
  return { dad, dadArm, wheat, fork, mom, crate, sis, carrots, kid, armL, armR, palm }
}
const families = new Map<boolean, ReturnType<typeof castFamily>>()

// ══ Piezas sueltas ══
function coin(x: number, y: number, r: number, spin: number, a = 0) {
  const c = Math.cos(spin), w = Math.max(.12, Math.abs(c))
  g.save(); g.translate(x, y); g.rotate(a)
  oval('#B97A14', (c > 0 ? -1 : 1) * r * .13 * (1 - w), 0, r * w + r * .06, r); g.scale(w, 1)
  oval('#FFD04A', 0, 0, r, r); oval('#E9A92B', 0, 0, r * .78, r * .78); oval('#FFDD73', 0, 0, r * .7, r * .7)
  g.scale(r * .0125, r * .0125); g.translate(-29, 27); F('#B97A14', COIN_SIGN)
  g.restore()
}
function sparkle(x: number, y: number, r: number, u: number) {
  if (u <= 0 || u >= 1) return
  const e = r * Math.sin(PI * u)
  g.save(); g.translate(x, y); g.rotate(u * 1.2)
  polygon('rgba(255,248,214,.95)', Array.from({ length: 8 }, (_, i) => { const q = i % 2 ? e * .16 : e, a = i * PI / 4; return [Math.cos(a) * q, Math.sin(a) * q] }))
  g.restore()
}
function dust(t: number, t0: number, x: number, y: number, n: number, force: number, seed: number) {
  const s = t - t0
  if (s < 0 || s > 1.1) return
  for (let i = 0; i < n; i++) {
    const b = noise(seed + i + 50), side = (noise(seed + i) - .5) * 2, v = force * (.5 + b), f = 1 - Math.exp(-s * 4.5), r = (7 + 17 * b) * (.35 + f) * (force / 90)
    g.globalAlpha = .55 * (1 - s / 1.1) ** 1.6; oval('#C89B6A', x + side * v * f * 1.2, y - v * .42 * f * (1 - Math.abs(side) * .5) + 10 * s, r, r * .8)
  }
  g.globalAlpha = 1
}
function clods(t: number, t0: number, x: number, y: number, n: number, v: number, seed: number) {
  const s = t - t0
  if (s < 0 || s > 1) return
  for (let i = 0; i < n; i++) {
    const a = -PI / 2 + (noise(seed + i) - .5) * 1.9, q = v * (.5 + noise(seed + i + 30) * .7), py = y + Math.sin(a) * q * s + 700 * s * s
    if (py < y + 6) oval('#6B4522', x + Math.cos(a) * q * s, py, 3 + 4 * noise(seed + i + 70), 3 + 3 * noise(seed + i + 90), s * 9)
  }
}
/** Hoja de maíz común, para la milpa del fondo. */
function cornLeaf(x: number, y: number, side: number, length: number, sway: number, dark: string, light: string) {
  const a = -PI / 2 + side * (1.08 + sway), x1 = x + Math.cos(a) * length * .55, y1 = y + Math.sin(a) * length * .62, x2 = x + side * length * .93, y2 = y1 + length * (.25 + sway * .5)
  const top: number[][] = [], bottom: number[][] = [], rib: number[][] = [], n = 8
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u, X = v * v * x + 2 * u * v * x1 + u * u * x2, Y = v * v * y + 2 * u * v * y1 + u * u * y2
    const dx = 2 * v * (x1 - x) + 2 * u * (x2 - x1), dy = 2 * v * (y1 - y) + 2 * u * (y2 - y1), d = Math.hypot(dx, dy) || 1, q = 14 * Math.sin(PI * Math.min(1, .16 + u * .84)) ** .8
    top.push([X - dy / d * q, Y + dx / d * q]); bottom.push([X + dy / d * q, Y - dx / d * q]); rib.push([X, Y])
  }
  polygon(dark, [...top, ...bottom.slice().reverse()]); polygon(light, [...bottom, ...rib.reverse()])
}

const CLOUDS = [[140, 560, 1], [900, 520, 1.25], [560, 610, .75], [1240, 640, 1], [-160, 660, .8]]
const TUFTS = Array.from({ length: 98 }, (_, i) => ({ x: -1700 + i * 39 + noise(i) * 22, y: 1112 + noise(i + 9) * 16, h: 17 + noise(i + 20) * 20, f: noise(i + 33) * 6 }))
const CORN = [...Array.from({ length: 17 }, (_, i) => -1330 + i * 74), ...Array.from({ length: 11 }, (_, i) => 1235 + i * 78)]
  .map((x, i) => ({ x: x + noise(i + 3) * 18, h: 190 + noise(i + 13) * 60, f: noise(i + 23) * 6 }))
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: noise(i + 200), y: noise(i + 300) ** 1.4, r: .8 + noise(i + 400) * 1.8, f: noise(i + 500) * 6 }))
const MOTES = Array.from({ length: 26 }, (_, i) => ({ x: noise(i + 600), y: noise(i + 700), r: 1.6 + noise(i + 800) * 3.4, f: noise(i + 900) * 6 }))
const STONES = Array.from({ length: 78 }, (_, i) => ({ x: -1700 + i * 57 + noise(i) * 30, y: 1290 + noise(i + 5) * 620, r: 9 + noise(i + 2) * 12 }))

// ══ La escena para una pantalla y un logo concretos ══
export function createScene(vw: number, vh: number, cover: Rect, art: Art) {
  const wide = vw / vh > 1.05, family = families.get(wide) ?? castFamily(wide)
  families.set(wide, family)
  const { dad, dadArm, wheat, fork, mom, crate, sis, carrots, kid, armL, armR, palm } = family

  // ── Encuadre: en pantallas altas el letrero sube y la mata crece más ──
  const fit = (w: number, h: number) => Math.min(vw / w, vh / h)
  const zEnd = fit(1112, 1290), Hf = vh / zEnd, tallView = vh / vw > 1.35
  const up = clamp((Hf - 1350) * .5, 0, 520), signY = 208 - up, height = 520 + up
  const K = 860 / 1161, toX = (x: number) => 540 + (x - 932.5) * K, toY = (y: number) => signY + (y - 390) * K
  const card = { x: toX(0), y: toY(0), w: 1848 * K, h: 784 * K }
  const bottom = tallView ? 1500 : 1300
  const frame = (w: number, h: number, x: number, ground: number) => { const z = fit(w, h); return [x, GROUND - (ground - .5) * vh / z, Math.log(z)] }

  // ── La mata ──
  const seedling = 92 / height
  const grow = spring(t => t < T_SPROUT ? 0 : t < T_GROW ? seedling : seedling + (1 - seedling) * ramp(t, T_GROW - .15, T_GROW + .8), 2, .5)
  const jolt = track(t => t > T_HIT ? Math.exp(-(t - T_HIT) * 2.4) * Math.sin((t - T_HIT) * 9) : 0)
  const gust = track(t => t < GUST ? 0 : ramp(t, GUST, GUST + .35) * (1 - .6 * ramp(t, GUST + 1.2, GUST + 2)))
  const bow = sum(spring(keys([[0, 0], [T_SPROUT, 22], [T_GROW, -26], [T_GROW + .5, 10], [T_GROW + 1, 0]]), 1.1, .3), jolt.map(v => v * 16), spring(t => 120 * at(gust, t), 1.6, .35))
  const stem = (s: number, t: number): [number, number] => [PLANT_X + 20 * Math.sin(s * 3.6) * s + s * s * (at(bow, t) + 9 * wind(t)), GROUND + 6 - height * s]
  const count = 6 + Math.round(up / 90)
  const leaves = [
    ...[-1, 1].map(side => ({ s: seedling * (side < 0 ? .8 : .92), side, length: 118, born: T_SPROUT + (side < 0 ? .16 : .3), f: side })),
    ...Array.from({ length: count }, (_, i) => { const s = .22 + i * .69 / (count - 1); return { s, side: i % 2 ? 1 : -1, length: 212 - 84 * i / (count - 1), born: firstTime(grow, Math.min(s, .97)), f: i * 1.3 } }),
  ].map((l, i) => ({ ...l, open: spring(t => t > l.born ? 1 : 0, i < 2 ? 1.2 : 1.45, .34), gone: GUST + .22 + .055 * i }))
  const fruits = Array.from({ length: 5 + Math.round(up / 260) }, (_, i) => {
    const s = [.6, .73, .42, .86, .33, .52, .8][i], side = i % 2 ? 1 : -1, born = T_GROW + .75 + i * .1
    return { s, side, d: 62 + 16 * noise(i + 4), out: spring(t => t > born ? 1 : 0, 2.4, .32), i }
  })
  const swing = drag(track(t => stem(.8, t)[0]), 1.6, .1, -.02)
  const fruitAt = (f: typeof fruits[number], t: number) => { const [x, y] = stem(f.s, t), k = clamp(at(f.out, t)); return [x + f.side * f.d * k, y - 16 * k] }
  const inCrate = [mom.c.walk.x1 + (1392 - 1432) * S, GROUND + (1140 - FLOOR) * S]
  const picked = fruitAt(fruits[1], T_DROP), toCrate = toss([picked[0], picked[1] + 30], inCrate, T_CRATE - T_DROP)
  const coinPath = toss(palm(T_TOSS), [PLANT_X, GROUND + 14], T_LAND - T_TOSS)

  // ── Letrero: cae, las cuerdas lo frenan y queda meciéndose ──
  const signDrop = (() => {
    let y = -640, v = 0
    return track(t => { const now = y; if (t >= T_SIGN) for (let s = 0; s < 4; s++) { const h = 1 / 480; v += (4300 + (y > 0 ? -300 * y - 9 * v : 0)) * h; y += v * h } return now - 14 })
  })()
  const calm = (a: Track) => a.map((v, i) => v * (1 - ramp(i / 120 - 3, GUST + .2, GUST + 1.5)))
  const signSwing = calm(spring(keys([[0, .1], [T_HIT - .03, 0]]), .8, .13))
  const signTilt = calm(sum(spring(keys([[0, -.05], [T_HIT - .03, 0]]), 1.7, .13), track(t => .004 * Math.sin(t * 1.3))))
  const loose = Array.from({ length: 8 }, (_, i) => drag(signDrop, 3.4 + noise(i) * 1.4, .16, .55))

  // ── Letras: cada una con su propio resorte ──
  const phrase = PHRASE.map(l => ({ ...l, out: spring(t => t > T_PHRASE + .2 + l.x / PHRASE_WIDTH * 1.05 ? 1 : 0, 2.7, .36) }))
  const amp = spring(t => t > T_PHRASE ? 1 : 0, 2.4, .32)
  const sloganScale = tallView ? 1.36 : 1, lineH = 72 * sloganScale, sloganX = tallView ? 540 : 345, sloganY = tallView ? 1222 : 1196
  const slogan = SLOGAN.flatMap(({ text, x }, line) => [...text].map((c, i) => ({
    c, x: sloganX + (x[i] - x[text.length] / 2) * sloganScale, w: (x[i + 1] - x[i]) * sloganScale, y: sloganY + line * lineH, n: i + line * 9,
    out: spring(t => t > T_SLOGAN + line * .5 + i * .028 ? 1 : 0, 2.3, .5),
  })))
  const bankIn = spring(keys([[0, 0], [T_BANK, 1]]), 1.9, .4)
  const bankFrom = tallView ? { x: 540, y: 1412, w: 330 } : { x: 838, y: 1227, w: 292 }, bankTo = { x: toX(1430), y: toY(675), w: 300 * K }

  // ── Cámara ──
  const tipY = (t: number) => GROUND - height * at(grow, t)
  const end = [540, (104 - up + bottom) / 2, Math.log(zEnd)]
  const shot = (t: number) => {
    if (t < .7) { const s = frame(tallView ? 600 : 720, 900, 0, .8); return [at(dad.w.x, t) * S + (tallView ? 195 : 225), s[1], s[2]] }
    if (t < 2.7) return frame(tallView ? 1100 : 1260, 1160, 546, tallView ? .78 : .74)
    if (t < 3.6) return frame(600, 640, 690, tallView ? .82 : .9)
    if (t < T_GROW - .08) return frame(330, 390, PLANT_X, .74)
    if (t < T_GROW + .72) { const z = fit(620, 700); return [PLANT_X, tipY(t + .28) + 70, Math.log(z)] }
    return end
  }
  const pace: Fn = t => t < 2.6 ? .5 : t < 3.6 ? .72 : t < T_GROW ? .8 : t < T_GROW + .9 ? .85 : .62
  const camX = spring(t => shot(t)[0], pace, 1), camY = spring(t => shot(t)[1], pace, 1), camZ = spring(t => shot(t)[2], pace, 1)
  const shake = (t: number, t0: number, f: number) => t > t0 && t < t0 + .5 ? f * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 70) : 0

  // ── Cierre: papá y mamá suben con el viento hasta su lugar en el logo ──
  const leapDad = spring(keys([[0, 0], [GUST + .4, 1]]), 1.02, .66), leapMom = spring(keys([[0, 0], [GUST + .48, 1]]), 1.02, .66)
  const duck = spring(t => t > GUST + .1 && t < GUST + .38 ? 1 : 0, 3.4, .6)
  const SC = .59 * K                       // tamaño de los personajes dentro del logo
  const seats = [
    { from: dad.c.walk.x1, x: toX(308 + 5 * .59), y: toY(243 + (FLOOR - 846) * .59), leap: leapDad, C: 405, layer: LAYERS.farmer },
    { from: mom.c.walk.x1, x: toX(1516 + 19 * .585), y: toY(299 + (FLOOR - 893) * .585), leap: leapMom, C: 1432, layer: LAYERS.mother },
  ]
  const seatAt = (i: number, t: number) => { const s = seats[i], k = at(s.leap, t), a = Math.sin(PI * clamp(k)); return { x: mix(s.from, s.x, k) + (i ? 1 : -1) * 34 * a, y: mix(GROUND, s.y, k), k, scale: mix(S, SC, clamp(k)), tilt: (i ? 1 : -1) * .16 * a * (1 - k * .5) } }

  // ── Hojas del BFA que vuelan ──
  const unit = Math.min(vw, vh), R = Math.hypot(vw, vh) / 2, sprites = leafSprites(Math.round(clamp(unit * .4, 128, 320)))
  const toScreen = (x: number, y: number, t: number): [number, number] => { const c = camera(t, cover); return [(x - c.x) * c.z + vw / 2, (y - c.y) * c.z + vh / 2] }

  function camera(t: number, logo: Rect) {
    let x = at(camX, t) + 3 * Math.sin(t * .9), y = at(camY, t) + 2.5 * Math.sin(t * 1.3 + 1), z = Math.exp(at(camZ, t))
    x += (vw * .012 * at(gust, t) * Math.sin(t * 23)) * (1 - ramp(t, GUST + .3, GUST + .9)) / z
    y += shake(t, 2.12, 7) + shake(t, T_HIT, 7) + shake(t, T_LAND, 3)
    const k = ramp(t, GUST + .32, GUST + 1.72)
    if (k > 0) {
      // El rectángulo de la portada viaja desde donde se ve en la escena hasta el logo del menú
      const cx = card.x + card.w / 2, cy = card.y + card.h / 2
      const px = mix((cx - x) * z + vw / 2, logo.x + logo.w / 2, k), py = mix((cy - y) * z + vh / 2, logo.y + logo.h / 2, k)
      z = Math.exp(mix(Math.log(z), Math.log(logo.w / card.w), k)); x = cx - (px - vw / 2) / z; y = cy - (py - vh / 2) / z
    }
    return { x, y, z }
  }

  const flying = (() => {
    const gale = clamp(Math.round(vw * vh / 9000), 46, 84), total = gale + 16   // las últimas caen suaves sobre el menú
    const step = 1 / 60, steps = Math.ceil((FINISH - GUST) / step) + 2
    return Array.from({ length: total }, (_, i) => {
      const n = (k: number) => noise(i * 17 + k), own = leaves[i], late = i >= gale, born = own ? own.gone : late ? GUST + 1.55 + 1.3 * n(1) : GUST + .02 + .85 * n(1)
      let [x, y] = own ? toScreen(...stem(own.s, own.gone), own.gone) : late ? [vw * (i - gale + n(2)) / 16, -unit * .1] : i % 3 === 0 ? [vw * (1.1 + .2 * n(2)), vh * (.1 + .8 * n(3))] : i % 3 === 1 ? [-vw * (.1 + .2 * n(2)), vh * (.25 + .8 * n(3))] : [vw * n(2), vh * (1.08 + .12 * n(3))]
      let vx = own ? unit * .2 : late ? 0 : i % 3 === 0 ? -unit * 1.4 : i % 3 === 1 ? unit * 1.6 : 0, vy = late ? unit * .3 : -unit * (i % 3 === 2 ? 1.8 : .3 + n(4))
      const close = !own && !late && i % 11 === 4, size = unit * (close ? .2 + .1 * n(5) : own ? .14 : .055 + (late ? .04 : .08) * n(5)), xs = new Float32Array(steps), ys = new Float32Array(steps)
      for (let s = 0; s < steps; s++) {
        const t = GUST + s * step
        xs[s] = x; ys[s] = y
        if (t < born) continue
        if (late) { x += unit * .2 * Math.sin((t - born) * (1.8 + n(9)) + i) * step; y += unit * (.42 + .22 * n(10)) * step; continue }
        const k = ramp(t, GUST + .5, GUST + 1.3), cx = mix(vw / 2, cover.x + cover.w / 2, k), cy = mix(vh * .52, cover.y + cover.h / 2, k)
        const dx = (x - cx) / (vw * .5), dy = (y - cy) / (vh * .42), d = Math.hypot(dx, dy) + .001, burst = ramp(t, GUST + 1.15, GUST + 1.5), fall = ramp(t, GUST + 1.7, GUST + 2.4)
        const whirl = R * (1.9 + .8 * n(6)) * Math.exp(-d * d * .55) * (1 - burst * .75) * (1 - fall), pull = (d - .62 - .3 * n(7)) * R * .9 * (1 - burst)
        const push = burst * (1 - fall) * R * (.55 + .5 * n(8)), flutter = unit * .32 * Math.sin(t * (4 + 3 * n(9)) + i)
        const wx = -dy / d * whirl - dx / d * pull + dx / d * push + R * .35 * (1 - k) + flutter * fall, wy = dx / d * whirl - dy / d * pull + dy / d * push - R * .3 * (1 - k) + unit * (.5 + .3 * n(10)) * fall
        const grip = own || t - born > .25 ? 5.5 : 3
        vx += (wx - vx) * grip * step; vy += (wy - vy) * grip * step; x += vx * step; y += vy * step
      }
      return { xs, ys, born, size, close, step, spin: (n(11) - .5) * 9, roll: 3 + 5 * n(12), a: n(13) * 6 }
    })
  })()
  function flight(t: number, near: boolean) {
    for (const f of flying) {
      if (f.close !== near || t < f.born || t > FINISH) continue
      const u = (t - GUST) / f.step, i = Math.min(Math.floor(u), f.xs.length - 2), x = mix(f.xs[i], f.xs[i + 1], u - i), y = mix(f.ys[i], f.ys[i + 1], u - i), age = t - f.born
      if (x < -f.size || x > vw + f.size || y < -f.size || y > vh + f.size) continue
      const c = Math.cos(f.a + age * f.roll), s = f.size * Math.min(1, .35 + age * 2.4)
      g.save(); g.globalAlpha = clamp((FINISH - t) / .9) * (near ? .94 : 1); g.translate(x, y); g.rotate(f.a + age * f.spin * (1 - .6 * ramp(t, GUST + 1.7, GUST + 2.4))); 
      g.rotate(-PI / 4); g.scale(1, Math.abs(c) < .12 ? .12 : Math.abs(c)); g.rotate(PI / 4)
      g.drawImage(sprites[c < 0 ? 1 : 0], -s / 2, -s / 2, s, s); g.restore()
    }
  }

  // ── Primer plano desenfocado: matas que pasan cerca de la cámara ──
  const nearBush = (() => {
    const c = document.createElement('canvas'); c.width = 56; c.height = 72
    const ctx = c.getContext('2d')
    if (ctx) { const before = g; setBrush(ctx); ctx.scale(.2, .2); for (let i = 0; i < 9; i++) { const a = (i - 4) * .22; bentLeaf({ x: 140, y: 372, angle: -PI / 2 + a, length: 300 - 26 * Math.abs(i - 4), bend: a * .9, width: .34, side: 1 }) } ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(8,34,26,.8)'; ctx.fillRect(0, 0, 400, 400); setBrush(before) }
    return c
  })()

  // ══ Dibujo ══
  let richness = 1
  function sky(t: number, cam: { x: number; y: number; z: number }, left: number, right: number, top: number, base: number) {
    const day = ramp(t, -1, 5), dusk = ramp(t, GUST + .7, GUST + 1.45), c = (a: number, b: number, n: number) => Math.round(mix(mix(a, b, day), n, dusk))
    const q = g.createLinearGradient(0, -up, 0, 1100)
    q.addColorStop(0, '#0E3250'); q.addColorStop(.62, `rgb(${c(16, 27, 14)},${c(54, 92, 51)},${c(84, 122, 80)})`); q.addColorStop(1, `rgb(${c(40, 120, 14)},${c(84, 150, 51)},${c(100, 128, 80)})`)
    g.fillStyle = q; g.fillRect(left, top, right - left, base - top)
    const w = right - left
    for (const s of STARS) { const a = (.75 - .45 * day) * (1 - dusk) * (.6 + .4 * Math.sin(t * 2 + s.f)); if (a < .02) continue; g.globalAlpha = a; oval('#FFF6DA', left + s.x * w, top + s.y * Math.max(0, 620 - top), s.r / cam.z * .8, s.r / cam.z * .8) }
    g.globalAlpha = 1
    const far = (cam.x - 540) * .88, sunY = mix(1130, 905, ramp(t, -.5, 6))
    g.save(); g.translate(far, 0); g.globalAlpha = 1 - dusk
    const glow = g.createRadialGradient(545, sunY, 60, 545, sunY, 640)
    glow.addColorStop(0, `rgba(255,208,74,${.55 * day + .15})`); glow.addColorStop(.35, `rgba(242,140,40,${.22 * day + .06})`); glow.addColorStop(1, 'rgba(242,140,40,0)')
    g.fillStyle = glow; g.fillRect(-100, sunY - 640, 1290, 1280)
    // Rayos del amanecer
    const rays = .1 * ramp(t, 4.5, 7.5) * richness
    if (rays > .004) {
      const beam = g.createRadialGradient(545, sunY, 120, 545, sunY, 1150)
      beam.addColorStop(0, `rgba(255,226,140,${rays * 1.7})`); beam.addColorStop(1, 'rgba(255,226,140,0)'); g.fillStyle = beam
      g.beginPath()
      for (let i = 0; i < 14; i++) { const a = i * PI / 7 + t * .045, h = .085 + .045 * Math.sin(i * 2.4 + t * .5); g.moveTo(545, sunY); g.lineTo(545 + Math.cos(a - h) * 1150, sunY + Math.sin(a - h) * 1150); g.lineTo(545 + Math.cos(a + h) * 1150, sunY + Math.sin(a + h) * 1150) }
      g.fill()
    }
    oval('#FFDF8A', 545, sunY, 128, 128); oval('#FFEDB8', 545, sunY, 104, 104)
    for (const [x, y, e] of CLOUDS) { const X = ((x + t * 9 * e + 500) % 1900) - 400; g.globalAlpha = .17 * (1 - dusk); for (const [a, b, r] of [[0, 0, 34], [38, -14, 42], [84, -2, 36], [120, 8, 24]]) oval('#DCEAF0', X + a * e, y - up * .35 + b * e, r * e, r * e * .62) }
    g.restore()
  }
  function ridge(y: number, a: number, b: number, color: string, f: number, k: number, x0: number, x1: number, base: number) {
    g.fillStyle = color; g.beginPath(); g.moveTo(x0, base)
    for (let x = x0; x <= x1 + 24; x += 24) g.lineTo(x, y + a * Math.sin(x / b + f) + k * Math.sin(x / 61))
    g.lineTo(x1 + 24, base); g.fill()
  }
  function land(t: number, cam: { x: number }, left: number, right: number, base: number) {
    const layer = (depth: number, draw: (x0: number, x1: number) => void) => { const d = (cam.x - 540) * depth; g.save(); g.translate(d, 0); draw(Math.floor((left - d) / 24) * 24, right - d); g.restore() }
    // Volcanes al fondo
    layer(.72, () => {
      polygon('#1D4F66', [[-900, 1010], [-560, 800], [-470, 742], [-445, 750], [-420, 742], [-330, 800], [40, 1010]])
      polygon('#1A485F', [[700, 1010], [1010, 830], [1130, 716], [1158, 728], [1190, 714], [1310, 826], [1660, 1010]])
      polygon('#24596E', [[1190, 714], [1310, 826], [1660, 1010], [1290, 1010], [1240, 850]])
    })
    layer(.35, (a, b) => { ridge(955, 34, 190, '#2D6A55', .6, 0, a, b, 1120); ridge(1000, 26, 150, '#4C8A3F', 2.4, 0, a, b, 1120) })
    layer(.15, (a, b) => {
      ridge(1040, 12, 230, '#7DA82F', 1.1, 0, a, b, 1130)
      for (let x = Math.ceil(a / 36) * 36; x < b; x += 36) { const y = 1044 + 12 * Math.sin(x / 230 + 1.1), w = .16 * wind(t - x * .0016); for (const s of [-.5, 0, .5]) curve('#5E8C2A', 4, x, y, x + s * 9, y - 12, x + (s + w) * 22, y - 23) }
      for (const m of CORN) {
        if (m.x < a - 130 || m.x > b + 130) continue
        const y0 = 1046 + 12 * Math.sin(m.x / 230 + 1.1), w = 10 * wind(t - m.x * .002) + 3 * Math.sin(t * 2.1 + m.f) + 40 * at(gust, t), px = (s: number) => m.x + w * s * s, py = (s: number) => y0 - m.h * s
        curve('#4C7A2B', 9, m.x, y0, m.x, py(.5), px(1), py(1))
        for (let i = 0; i < 6; i++) cornLeaf(px(.14 + i * .14), py(.14 + i * .14), i % 2 ? 1 : -1, 92 - i * 6, .05 * wind(t - m.x * .002 + i * .1), i % 2 ? '#6E9E2E' : '#86B534', i % 2 ? '#86B534' : '#9CCB3B')
        oval('#DFB947', px(.55) + 9, py(.55) - 10, 8, 21, .3)
        for (const s of [-1, 0, 1]) curve('#D9AE45', 4, px(1), py(1), px(1) + s * 6, py(1) - 16, px(1) + s * 15 + w * .3, py(1) - 26 + Math.abs(s) * 7)
      }
    })
    const a = Math.floor(left / 24) * 24
    ridge(1066, 3, 90, '#A9C52C', 0, 2, a, right, 1160); ridge(1104, 4, 120, '#6B4423', 1, 2, a, right, base); ridge(1118, 4, 120, '#4A2D18', 1, 2, a, right, base)
    for (const s of STONES) if (s.x > left - 30 && s.x < right + 30 && s.y < base) oval('#5C3A20', s.x, s.y, s.r, 4)
  }
  // Las raíces crecen junto con la mata
  function roots(t: number) {
    const k = clamp(at(grow, t)) * (tallView ? 1 : .8)
    if (k < .02) return
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .36, l = (120 + 60 * noise(i + 60)) * k; curve('#8A5A33', 7 - Math.abs(i - 3), PLANT_X, GROUND + 26, PLANT_X + Math.sin(a) * l * .4, GROUND + 26 + l * .35, PLANT_X + Math.sin(a * 1.6) * l * 1.25, GROUND + 26 + Math.cos(a) * l * .62) }
  }
  function plant(t: number) {
    const G = at(grow, t)
    if (G < .01) return
    const reach = Math.min(G, 1.12), left: number[][] = [], right: number[][] = [], n = 30, storm = at(gust, t)
    const thick = 11 * Math.min(1, .5 + G * .9)
    for (const l of leaves) {
      if (l.s > reach || t > l.gone) continue
      const k = at(l.open, t), [x, y] = stem(l.s, t), sway = .05 * Math.sin(t * 1.9 + l.f) + .04 * wind(t - .2) + at(jolt, t) * .1 + storm * (.35 * Math.sin(t * 26 + l.f) - (l.side > 0 ? .5 : -.5))
      const angle = -PI / 2 + l.side * (.12 + .82 * k) + sway, grown = l.length * clamp(k, 0, 1.15) * (l.s < seedling ? .62 + .38 * ramp(t, T_GROW, T_GROW + 1) : 1)
      bentLeaf({ x, y, angle, length: grown, bend: l.side * (.15 + .5 * k) + sway * 1.5, width: .84 * (.35 + .65 * clamp(k, 0, 1.1)), side: l.side })
    }
    for (let i = 0; i <= n; i++) { const s = reach * i / n, [x, y] = stem(s, t), w = thick * (1 - s / reach * .72); left.push([x - w, y]); right.push([x + w, y]) }
    polygon('#5E8C2A', [...left, ...right.reverse()]); polygon('#7DAE33', [...left, ...left.map(q => [q[0] + thick * .75, q[1]]).reverse()])
    const [px, py] = stem(reach, t), e = clamp((G - .75) * 5, 0, 1.15)
    for (let i = -2; i <= 2 && e > 0; i++) { const a = i * .33 * e + .05 * Math.sin(t * 2.2 + i) + at(jolt, t) * .15 + storm * .5; curve('#E9B93B', 7, px, py + 4, px + Math.sin(a) * 26 * e, py - 34 * e, px + Math.sin(a * 1.7) * 58 * e, py - 56 * e * Math.cos(a)) }
    if (G < .5) sparkle(px, py - 6, 26, (t - T_SPROUT - .1) / .5)
    for (const f of fruits) {
      const k = at(f.out, t)
      if (k < .02) continue
      const [x, y] = stem(f.s, t), [X, Y] = fruitAt(f, t), a = at(swing, t) * .9 + .06 * Math.sin(t * 2 + f.i * 1.7) + storm * .4 * Math.sin(t * 14 + f.i)
      curve('#7DAE33', 5, x, y, (x + X) / 2, Y - 34, X, Y)
      if (f.i === 1 && t > T_DROP) continue
      const cx = X - Math.sin(a) * 30, cy = Y + Math.cos(a) * 30
      coin(cx, cy, 27 * k, .35 * Math.sin(t * 1.5 + f.i), a); sparkle(cx + 12, cy - 12, 24, (t * .55 + f.i * .37) % 1.6)
    }
  }
  const layer = (l: readonly number[], x: number, y: number, w: number, h: number) => g.drawImage(art.layers, l[0], l[1], l[2], l[3], x, y, w, h)
  const placed = (l: readonly number[]) => layer(l, toX(l[4]), toY(l[5]), l[2] * K, l[3] * K)
  function sign(t: number) {
    if (t < T_SIGN) return
    const a = at(signSwing, t), w = 1161 * K, h = 282 * K, away = ramp(t, GUST + .5, GUST + 1.2)
    g.save(); g.translate(540, signY - 538); g.rotate(a); g.translate(0, 538 + at(signDrop, t) * (1 - ramp(t, GUST + .2, GUST + 1.5))); g.rotate(at(signTilt, t) - a * .5)
    if (away < 1) for (const s of [-1, 1]) { const x = s * w * .4, y0 = -h / 2 + 12 - 900 * away * away; for (const [c, q, d] of [['#6B4522', 9, 0], ['#A9753F', 4, -1]] as const) curve(c, q, x + d, y0, x - s * 3 + d + away * 60, y0 - 500, x - s * 8 + d, y0 - 1000 - up) }
    g.save(); g.shadowColor = `rgba(0,0,0,${.28 * (1 - away)})`; g.shadowBlur = 18; g.shadowOffsetY = 9; layer(LAYERS.band, -w / 2, -h / 2, w, h); g.restore()
    if (away < 1) for (const s of [-1, 1]) { g.globalAlpha = 1 - away; oval('#6B4522', s * w * .4, -h / 2 + 12, 9, 9); oval('#E7AE47', s * w * .4, -h / 2 + 11, 5, 5); g.globalAlpha = 1 }
    // En el logo, el mango del trinche pasa por detrás de las letras
    const grip = ramp(t, SWAP, SWAP + .12)
    if (grip > 0) { const s = seats[0], seat = seatAt(0, t); g.save(); g.globalAlpha = grip; g.translate(seat.x - s.x - 540, seat.y - s.y - signY); placed(LAYERS.handle); g.restore() }
    const hold = 1 - ramp(t, GUST, GUST + 1.2)
    for (let i = 0; i < 8; i++) {
      const c = LAYERS[`l${i}` as 'l0'], q = at(loose[i], t) * hold, e = clamp(1 - q * .006, .8, 1.25), x = (c[4] - 352 + c[2] / 2) * K - w / 2, y = (c[5] - 249 + c[3]) * K - h / 2
      g.save(); g.translate(x, y + Math.min(0, q * .5)); g.scale(1 / Math.sqrt(e), e); g.rotate(q * .0016 * (i % 2 ? 1 : -1)); layer(c, -c[2] * K / 2, -c[3] * K, c[2] * K, c[3] * K); g.restore()
    }
    g.restore()
  }
  // «& Educación Financiera», en el mismo lugar que ocupa en el logo
  function motto(t: number) {
    const u = clamp((t - T_PHRASE - .05) / 1.25), k0 = at(amp, t)
    if (t < T_PHRASE) return
    g.save(); g.translate(toX(0), toY(0)); g.scale(K, K); g.translate(922, 570); g.rotate(-4 * PI / 180 + .004 * Math.sin(t * 1.2) * (1 - ramp(t, GUST, GUST + 1))); g.translate(-922, -570)
    // La línea naranja usa las dos curvas del logo y se traza de izquierda a derecha
    const q = 1 - (1 - u) ** 1.8, bez = (a: number, b: number, c: number, d: number, v: number) => { const w = 1 - v; return w * w * w * a + 3 * w * w * v * b + 3 * w * v * v * c + v * v * v * d }
    const over: number[][] = [], under: number[][] = []
    for (let i = 0; i <= 30; i++) { const v = q * i / 30; over.push([bez(428, 640, 940, 1220, v), bez(644, 622, 618, 628, v)]); under.push([bez(428, 740, 1000, 1220, v), bez(644, 636, 632, 628, v)]) }
    if (u > 0) polygon('#F28C28', [...over, ...under.reverse()])
    const place = (x: number, y: number, w: number, k: number) => { g.translate(x + w / 2, y); g.rotate((1 - k) * -.7); g.scale(Math.max(.01, k), Math.max(.01, k)); g.translate(-w / 2, 0) }
    g.lineJoin = 'round'; g.strokeStyle = '#10314F'
    for (const fill of [false, true]) {
      if (k0 > .02) { g.save(); place(278, 604, 92, k0); if (fill) { g.fillStyle = '#F28C28'; g.fill(path(AMP)) } else { g.lineWidth = 20; g.stroke(path(AMP)) } g.restore() }
      for (const l of phrase) {
        const k = at(l.out, t)
        if (k < .02) continue
        g.save(); place(894 - PHRASE_WIDTH / 2 + l.x, 596, l.w, k)
        if (fill) { g.fillStyle = '#FFD04A'; g.fill(path(l.d)) } else { g.lineWidth = 26; g.stroke(path(l.d)) }
        g.restore()
      }
    }
    g.restore()
  }
  function soilText(t: number) {
    for (const l of slogan) {
      const k = at(l.out, t)
      if (k < .02 || l.c === ' ') continue
      const b = clamp((t - GUST - .08 - (30 - l.n) * .011) / .5), f = b * b   // el viento lo barre en orden, desde el final
      if (b >= 1) continue
      g.save(); g.globalAlpha = clamp(k * 1.6) * (1 - b); g.translate(l.x + l.w / 2 + 420 * f, l.y + 34 * (1 - k) - 150 * f - 40 * Math.sin(b * PI)); g.rotate((1 - k) * .35 - .5 * f); g.scale(sloganScale, sloganScale); g.translate(-l.w / 2 / sloganScale, 0)
      F('#FFD04A', SLOGAN_GLYPHS[l.c]); g.restore()
    }
  }
  function bankLogo(t: number) {
    const k = at(bankIn, t)
    if (k < .01) return
    const m = ramp(t, GUST + .35, GUST + 1.55), w = mix(bankFrom.w, bankTo.w, m), h = w * 787 / 2081, a = Math.sin(PI * m)
    g.save(); g.globalAlpha = clamp(k * 2); g.translate(mix(bankFrom.x, bankTo.x, m) + 90 * a, mix(bankFrom.y, bankTo.y, m)); g.rotate(-.14 * a); g.scale(mix(.7, 1, k), Math.max(.01, k)); g.drawImage(art.bank, -w / 2, -h / 2, w, h); g.restore()
  }

  function actorAt(x: number, y: number, scale: number, C: number, tilt: number, draw: () => void) {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(scale, scale); g.translate(-C, -FLOOR); draw(); g.restore()
  }
  const shadow = (x: number, w: number, air: number) => { if (air > 380) return; g.globalAlpha = .26 * (1 - clamp(air / 160)); oval('#2C3A10', x, GROUND + 5, w * (1 - air / 420), 9); g.globalAlpha = 1 }
  /** Papá o mamá: en el suelo, en el salto y, ya arriba, con el dibujo exacto del logo. */
  function parent(i: number, t: number, draw: (p: ReturnType<typeof pose>) => void) {
    const o = i ? mom : dad, p = pose(o, t), seat = seatAt(i, t), lifted = seat.k > .001, swap = ramp(t, SWAP - .07 + i * .05, SWAP + .09 + i * .05)
    p.y += 26 * at(duck, t)
    if (lifted) for (const [n, f] of p.feet.entries()) { const a = Math.sin(PI * clamp(seat.k)); f.lift += (22 + 26 * n) * a; f.pitch += f.dir * .55 * a; f.x *= 1 - .3 * a }
    if (swap < 1) {
      const x = lifted ? seat.x : p.x * S, y = lifted ? seat.y : GROUND
      if (!lifted) shadow(p.x * S, 78, p.air)
      g.save(); g.globalAlpha = 1 - swap ** 3; actorAt(x, y, seat.scale, seats[i].C, seat.tilt, () => draw(p)); g.restore()
    }
    if (swap > 0) {
      const s = seats[i]
      g.save(); g.globalAlpha = Math.min(1, swap * 1.6); g.translate(seat.x - s.x, seat.y - s.y); placed(s.layer); g.restore()
    }
  }
  // Un torbellino de hojas los envuelve mientras suben; ahí adentro cambian al dibujo del logo
  function orbit(i: number, t: number, front: boolean) {
    const from = GUST + .3 + i * .05, away = ramp(t, SWAP + .16 + i * .05, SWAP + .85)
    if (t < from || away >= 1) return
    const seat = seatAt(i, t), q = seat.scale
    for (let n = 0; n < 22; n++) {
      const r = (k: number) => noise(n * 13 + i * 97 + k), born = from + .5 * r(1), k = smooth((t - born) / .3)
      if (k <= 0) continue
      const a = r(2) * 6.3 + (t - born) * (9 + 3 * r(3)) * (i ? -1 : 1), depth = Math.sin(a)
      if (depth > 0 !== front) continue
      const high = 40 + 560 * r(4) ** 1.5 + 260 * away * (r(5) - .3), wide2 = (150 + 90 * r(6)) * (1 + 3.2 * away), size = (150 + 90 * r(7)) * q * k * (1 - away * .5), turn = Math.cos(a * 1.3 + n)
      g.save(); g.globalAlpha = 1 - away; g.translate(seat.x + Math.cos(a) * wide2 * q, seat.y - high * q + depth * 34 * q); g.rotate(a * .8 + n); g.rotate(-PI / 4); g.scale(1, Math.max(.2, Math.abs(turn))); g.rotate(PI / 4)
      g.drawImage(sprites[turn < 0 ? 1 : 0], -size / 2, -size / 2, size, size); g.restore()
    }
  }
  function people(t: number) {
    const flown = t > GUST + .4
    const drawFork = () => {
      const seat = seatAt(0, t), x = at(fork.x, t) * S, a = at(fork.lean, t), l = at(fork.lift, t)
      if (!flown) { g.save(); g.translate(x, GROUND + 4 - l * S); g.rotate(a); g.scale(S, S); pitchfork(); g.restore(); if (t > 2.08) oval('#6B4423', x, GROUND + 7, 22, 7); return }
      g.globalAlpha = 1 - ramp(t, SWAP - .07, SWAP + .06)
      actorAt(seat.x, seat.y, seat.scale, 405, seat.tilt, () => { g.save(); g.translate(200, FLOOR + 7 - l); g.rotate(a); pitchfork(); g.restore() }); g.globalAlpha = 1
    }
    const drawDad = () => { drawFork(); parent(0, t, p => { const a = at(fork.lean, t), l = at(fork.lift, t); farmer({ ...p, arm: dadArm.map(q => at(q, t)), wheat: at(wheat, t), grip: [405 - p.x + at(fork.x, t) + Math.sin(a) * 575, FLOOR + 7 - l - Math.cos(a) * 575] }) }) }
    const drawMom = () => parent(1, t, p => mother({ ...p, skirt: at(crate.skirt, t) + .08 * at(gust, t) * Math.sin(t * 15), crate: at(crate.tilt, t), crateY: at(crate.y, t), veg: at(crate.veg, t) + .1 * at(gust, t) * Math.sin(t * 19), inCrate: t >= T_CRATE ? () => coin(1392, 1140, 44, .3, .25) : null }))
    if (!flown) { drawDad(); drawMom() }
    const p = pose(sis, t); shadow(p.x * S, 62, p.air)
    actorAt(p.x * S, GROUND, S, 722, 0, () => girl({ ...p, hair: p.hair + .3 * at(gust, t) + .1 * at(gust, t) * Math.sin(t * 21), arm: at(carrots.arm, t), load: at(carrots.load, t), fronds: at(carrots.fronds, t) }))
    if (t > T_COIN && t < T_TOSS) { const [x, y] = palm(t); coin(x, y, 24 * smooth((t - T_COIN) / .12), (t - 2.8) * 2.2); sparkle(x + 9, y - 11, 34, (t - 2.95) / .4) }
    const b = pose(kid, t); shadow(b.x * S, 62, b.air)
    actorAt(b.x * S, GROUND, S, 1166, 0, () => boy({ ...b, armL: armL.map(q => at(q, t)), armR: armR.map(q => at(q, t)) }))
    if (t >= T_TOSS && t < T_LAND + .1) { const [x, y] = coinPath(t - T_TOSS); g.save(); g.beginPath(); g.rect(x - 200, y - 400, 400, GROUND + 8 - y + 400); g.clip(); coin(x, y, 24, (t - 2.8) * 2.2 + (t - T_TOSS) * 13); g.restore() }
    if (t > T_DROP && t < T_CRATE) { const [x, y] = toCrate(t - T_DROP); coin(x, y, 27, (t - T_DROP) * 10) }
    sparkle(inCrate[0], inCrate[1] - 7, 48, (t - T_CRATE) / .5)
    // Al llegar al logo la frase queda delante de ellos, como en la portada
    const seated = t > SWAP + .06
    sign(t)
    if (!seated) motto(t)
    if (flown) { orbit(0, t, false); drawDad(); orbit(1, t, false); drawMom() }
    if (seated) motto(t)
    if (flown) { orbit(0, t, true); orbit(1, t, true) }
  }
  const corner = [[LAYERS.tr, 1, -1, 0], [LAYERS.bl, -1, 1, .08], [LAYERS.br, 1, 1, .16]] as const
  const cornerIn = corner.map(c => spring(t => t > GUST + 1.18 + c[3] * .6 ? 1 : 0, 2.7, .64))

  function world(t: number, logo: Rect, win: Rect) {
    const cam = camera(t, logo)
    const edge = { left: (win.x - vw / 2) / cam.z + cam.x, right: (win.x + win.w - vw / 2) / cam.z + cam.x, top: (win.y - vh / 2) / cam.z + cam.y, bottom: (win.y + win.h - vh / 2) / cam.z + cam.y }
    g.save(); g.translate(vw / 2, vh / 2); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y)
    const hw = vw / 2 / cam.z + 4, hh = vh / 2 / cam.z + 4, left = cam.x - hw, right = cam.x + hw, top = cam.y - hh, base = cam.y + hh
    sky(t, cam, left, right, top, base); land(t, cam, left, right, Math.max(base, 1130)); roots(t); plant(t)
    const seen = clamp((t - T_LAND) * 6) * (1 + (t > T_SPROUT - .28 && t < T_SPROUT + .1 ? .16 * Math.sin(t * 75) : 0))
    if (seen > 0) { oval('#6B4423', PLANT_X, GROUND + 9, 40 * seen, 14 * seen); oval('#7D522D', PLANT_X - 6, GROUND + 5, 25 * seen, 7 * seen) }
    people(t)
    const forkX = at(fork.x, 2.4) * S
    dust(t, 2.12, forkX, GROUND + 6, 9, 80, 3); clods(t, 2.12, forkX, GROUND, 7, 260, 8)
    dust(t, T_LAND, PLANT_X, GROUND + 6, 8, 60, 20); clods(t, T_LAND, PLANT_X, GROUND, 9, 270, 26)
    clods(t, T_SPROUT, PLANT_X, GROUND, 7, 190, 44); dust(t, T_GROW, PLANT_X, GROUND + 6, 14, 125, 40); clods(t, T_GROW, PLANT_X, GROUND, 16, 430, 60)
    for (const o of [sis, kid, dad]) o.c.jumps.forEach(([a, b], i) => dust(t, a + b, o.c.walk.x1, GROUND + 6, 6, 46, 80 + i * 7))
    for (const o of [sis, kid]) for (let i = 4; i <= o.c.walk.n; i++) { const s = o.c.walk.t0 + i * o.c.walk.T; dust(t, s, at(o.w.x, s) * S, GROUND + 5, 3, 34, 120 + i * 5) }
    dust(t, GUST + .42, seats[0].from, GROUND + 6, 9, 95, 210); dust(t, GUST + .5, seats[1].from, GROUND + 6, 9, 95, 230)
    for (const m of TUFTS) if (m.x > left - 40 && m.x < right + 40) { const a = .5 * wind(t - m.x * .0016 + m.f * .1) + 1.4 * at(gust, t); for (const s of [-.6, 0, .6]) curve(s ? '#86B534' : '#A9C52C', 5, m.x, m.y, m.x + s * 8, m.y - m.h * .5, m.x + s * 17 + a * 12, m.y - m.h) }
    soilText(t)
    corner.forEach(([l, sx, sy], i) => { const k = at(cornerIn[i], t); if (k > .001) { g.save(); g.translate((sx > 0 ? edge.right - card.x - card.w : edge.left - card.x) + sx * 190 * (1 - k), (sy > 0 ? edge.bottom - card.y - card.h : edge.top - card.y) + sy * 190 * (1 - k)); placed(l); g.restore() } })
    const bank = () => bankLogo(t)
    g.restore()
    return { cam, bank }
  }
  function atmosphere(t: number, cam: { x: number }) {
    const a = ramp(t, -1, 1) * (1 - ramp(t, GUST + .4, GUST + 1))
    if (a <= 0) return
    // Polen dorado a contraluz
    for (const m of MOTES) { const x = (((m.x + t * .012 - (cam.x - 540) * .0009) % 1) + 1) % 1, y = (m.y - t * .018 + 2) % 1; g.globalAlpha = a * (.25 + .3 * Math.sin(t * 1.8 + m.f)); if (g.globalAlpha > .02) oval('#FFE08A', x * vw, y * vh * .8, m.r, m.r) }
    g.globalAlpha = 1
    // Matas desenfocadas muy cerca de la cámara mientras los sigue
    const near = 1 - ramp(t, 1.6, 2.6)
    if (near > 0) for (let i = 0; i < 5; i++) { const h = vh * (.34 + .1 * noise(i + 70)), w = h * .8, x = vw * (.15 + i * .85) - (at(camX, t) - at(camX, -1.2)) * Math.exp(at(camZ, t)) * 1.75; if (x > -w && x < vw + w) { g.globalAlpha = near; g.drawImage(nearBush, x - w / 2, vh - h * (.62 + .04 * Math.sin(t * 1.4 + i)), w, h) } }
    g.globalAlpha = 1
  }
  const vignette = (a: number) => {
    if (a <= 0) return
    const q = g.createRadialGradient(vw / 2, vh * .48, R * .55, vw / 2, vh * .48, R * 1.08)
    q.addColorStop(0, 'rgba(4,14,22,0)'); q.addColorStop(1, `rgba(4,14,22,${.5 * a})`); g.fillStyle = q; g.fillRect(0, 0, vw, vh)
  }

  // ── Apertura: la hoja del BFA con su resplandor; la cámara entra por la flecha ──
  const rise = spring(keys([[0, 0], [OPEN + .1, 1]]), 1.5, .5), squash = spring(t => t > DIVE - .22 && t < DIVE ? 1 : 0, 3, .6)
  function opening(t: number) {
    const o = t - OPEN, dive = clamp((t - DIVE) / .55), part = clamp((t - PART) / .95), a0 = unit * .3, size = a0 * (Math.max(vw, vh) * 3.7 / a0) ** (dive ** 1.7) * (1 - .1 * at(squash, t))
    if (part <= 0) {
      g.fillStyle = '#0D2B14'; g.fillRect(0, 0, vw, vh)
      const glow = clamp(o / .55) * (1.1 - .3 * ramp(o, .55, 1.2)), r = unit * (.3 + .45 * smooth(o / .7)) * (1 + dive * 2)
      const q = g.createRadialGradient(vw / 2, vh / 2, 0, vw / 2, vh / 2, r)
      q.addColorStop(0, `rgba(245,197,24,${.34 * glow})`); q.addColorStop(1, 'rgba(245,197,24,0)'); g.fillStyle = q; g.fillRect(0, 0, vw, vh)
      for (let i = 0; i < 22; i++) { const a = i * 2.4, d = unit * (.16 + .5 * noise(i + 40)) * smooth((o - .35) / 1.1) * (1 + dive * 3); g.globalAlpha = .8 * clamp((o - .4) * 3) * (.4 + .6 * noise(i + 90)); oval('#FFE08A', vw / 2 + Math.cos(a) * d, vh / 2 + Math.sin(a) * d, 1 + 2.4 * noise(i + 60), 1 + 2.4 * noise(i + 60)) }
      g.globalAlpha = 1
    } else { g.globalAlpha = 1 - smooth(part * 2.1); g.fillStyle = '#FFF4D2'; g.fillRect(0, 0, vw, vh); g.globalAlpha = 1 }
    const k = at(rise, t), e = size / LEAF, focus = smooth(dive * 1.5), fx = mix(251, 236, focus), fy = mix(251, 262, focus)
    g.save(); g.globalAlpha = clamp((o - .08) * 4); g.translate(vw / 2, vh / 2 + unit * .1 * (1 - k)); g.rotate(-.12 * (1 - k) + .1 * dive * (1 - part)); g.scale(e * mix(.8, 1, k), e * mix(.8, 1, k)); g.translate(-fx, -fy)
    if (part > 0) flatLeaf(1, 250 * part ** 2.3)
    else {
      if (dive === 0) { g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = unit * .03 }
      flatLeaf(1.06 * (1 - (1 - clamp((o - .38) / .5)) ** 2.6))
      g.shadowColor = 'transparent'
    }
    g.restore()
    if (part <= 0 && dive === 0) sparkle(vw / 2 + size * .3, vh / 2 - size * .31, unit * .09, (o - .8) / .4)
  }

  /** Dibuja el instante `t`. `logo`: lugar actual del logo del menú, en puntos de pantalla. `rich` 1→0 apaga las luces más costosas. */
  function render(ctx: CanvasRenderingContext2D, t: number, logo: Rect, rich = 1) {
    setBrush(ctx); richness = rich
    g.clearRect(0, 0, vw, vh)
    if (t < PART) { opening(t); return }
    const shut = ramp(t, GUST + 1.02, GUST + 1.78), done = ramp(t, REVEAL - .22, REVEAL)
    if (done < 1) {
      g.save()
      const x = mix(0, logo.x, shut), y = mix(0, logo.y, shut), win = { x, y, w: mix(vw, logo.x + logo.w, shut) - x, h: mix(vh, logo.y + logo.h, shut) - y }
      if (shut > 0) { g.beginPath(); box(win.x, win.y, win.w, win.h, 16 * shut); g.clip() }
      const { cam, bank } = world(t, logo, win)
      atmosphere(t, cam); vignette((1 - ramp(t, GUST + .4, GUST + 1.2)) * rich); g.restore()
      g.save(); g.translate(vw / 2, vh / 2); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y); bank(); g.restore()
    }
    if (done > 0) { g.save(); g.beginPath(); box(logo.x, logo.y, logo.w, logo.h, 16); g.clip(); g.globalAlpha = done * (1 - ramp(t, REVEAL + .1, REVEAL + .35)); g.drawImage(art.cover, logo.x, logo.y, logo.w, logo.h); g.restore() }
    flight(t, false); flight(t, true)
    if (t < OPENED) opening(t)
  }
  return { render }
}
export type Scene = ReturnType<typeof createScene>
