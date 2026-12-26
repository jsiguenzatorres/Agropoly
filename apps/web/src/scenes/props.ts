// Utilería y reparto de las escenas cortas. Cada pieza se dibuja parada en (0, 0), a 150 puntos por metro.
import { COIN_SIGN } from '../intro/artwork'
import { bentLeaf, flatLeaf, LEAF } from '../intro/leaf'
import { noise } from '../intro/motion'
import { box, curve, F, g, L, oval, polygon, setBrush } from '../intro/pen'
import { boy, farmer, FLOOR, girl, mother, pitchfork, type BoyPose, type FarmerPose, type Foot, type GirlPose, type MotherPose } from '../intro/puppets'
import type { Stage } from './stage'

const PI = Math.PI
export const place = (x: number, y: number, s: number, a: number, draw: () => void, sx = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s * sx, s); draw(); g.restore() }
export const rect = (c: string | CanvasGradient, x: number, y: number, w: number, h: number, r = 0) => { g.fillStyle = c; g.beginPath(); box(x, y, w, h, r); g.fill() }
export function write(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', max?: number) {
  g.font = `700 ${size}px "DM Sans", sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y, max)
}
/** Una hojita del BFA centrada en el punto. */
export const leaf = (x: number, y: number, size: number, a = 0) => place(x, y, size / LEAF, a, () => { g.translate(-LEAF / 2, -LEAF / 2); flatLeaf(1, 0) })

// ── Matas de fondo: se pintan una vez y después solo se copian ──
export type CornKind = 'verde' | 'seca'
const SPRITE_H = 330, BASE = 300, sprites = new Map<string, HTMLCanvasElement>()
function cornSprite(kind: CornKind, n: number, blurry: boolean) {
  const key = `${kind}${n}${blurry}`, known = sprites.get(key)
  if (known) return known
  const canvas = document.createElement('canvas'), z = blurry ? .055 : 1
  canvas.width = Math.ceil(260 * z); canvas.height = Math.ceil(SPRITE_H * z)
  const ctx = canvas.getContext('2d')
  if (ctx) { const before = g; setBrush(ctx); ctx.scale(z, z); ctx.translate(130, BASE); paintCorn(262 + 8 * n, kind === 'seca', n); setBrush(before) }
  sprites.set(key, canvas)
  return canvas
}
function paintCorn(h: number, dry: boolean, seed: number) {
  const [a, b, c] = dry ? ['#9A7B45', '#B08E52', '#C6A566'] : ['#4F7E26', '#6FA02E', '#94C53A'], w = h / 210, k = (noise(seed + 5) - .5) * 26, px = (s: number) => k * s * s, py = (s: number) => -h * s
  curve(a, 7 * w + 1, 0, 0, 0, py(.5), px(1), py(1))
  for (let i = 0; i < 6; i++) {
    const s = (i + seed) % 2 ? 1 : -1, q = .14 + i * .13, l = (86 - i * 6) * w, X = px(q), Y = py(q), u = -PI / 2 + s * (dry ? 1.5 : 1.05)
    const x1 = X + Math.cos(u) * l * .5, y1 = Y + Math.sin(u) * l * .6, x2 = X + s * l * (dry ? .6 : .95), y2 = y1 + l * (dry ? .75 : .25)
    const T: number[][] = [], B: number[][] = [], R: number[][] = []
    for (let j = 0; j <= 8; j++) {
      const v = j / 8, z = 1 - v, x = z * z * X + 2 * v * z * x1 + v * v * x2, y = z * z * Y + 2 * v * z * y1 + v * v * y2, dx = 2 * z * (x1 - X) + 2 * v * (x2 - x1), dy = 2 * z * (y1 - Y) + 2 * v * (y2 - y1)
      const d = Math.hypot(dx, dy) || 1, o = 11 * w * Math.sin(PI * Math.min(1, .16 + v * .84)) ** .8
      T.push([x - dy / d * o, y + dx / d * o]); B.push([x + dy / d * o, y - dx / d * o]); R.push([x, y])
    }
    polygon(b, [...T, ...B.slice().reverse()]); polygon(c, [...B, ...R.reverse()])
  }
  if (!dry) { oval('#E6BE4C', px(.55) + 8 * w, py(.55) - 8 * w, 7 * w, 18 * w, .3); oval('#6FA02E', px(.55) + 10 * w, py(.55), 6 * w, 12 * w, .3) }
  for (const s of [-1, 0, 1]) curve(dry ? '#8F7440' : '#D9AE45', 3 * w + 1, px(1), py(1), px(1) + s * 5 * w, py(1) - 14 * w, px(1) + s * 13 * w, py(1) - 22 * w)
}
/** Una mata de maíz en el mundo. Si le queda pegada a la cámara, sale fuera de foco. */
export function corn(st: Stage, x: number, z: number, tall: number, o: { kind?: CornKind; lean?: number; alpha?: number } = {}) {
  if (tall <= .02) return
  const eye = st.eye(), close = Math.hypot(x - eye[0], z - eye[2]) < 2.1, im = cornSprite(o.kind ?? 'verde', Math.abs(Math.round(x * 7 + z * 13)) % 4, close), s = tall * 150 / 285
  st.put([x, 0, z], () => g.drawImage(im, -130 * s, -BASE * s, 260 * s, SPRITE_H * s), { lean: o.lean, alpha: o.alpha })
}

// ── La mata con hojas del BFA ──
export function plant(tall: number, o: { leaves?: number; coins?: number; bow?: number; size?: number; spin?: number } = {}) {
  const n = o.leaves ?? 7, bow = o.bow ?? 0, z = o.size ?? tall / 330, stem = (s: number): [number, number] => [12 * z * Math.sin(s * 3.6) * s + bow * s * s, -tall * s]
  const A: number[][] = [], B: number[][] = []
  for (let i = 0; i <= 24; i++) { const s = i / 24, [a, b] = stem(s), w = 7.5 * z * (1 - s * .7); A.push([a - w, b]); B.push([a + w, b]) }
  for (let i = 0; i < n; i++) { const s = n < 3 ? .95 : .2 + i * .68 / (n - 1), side = i % 2 ? 1 : -1, [a, b] = stem(s), l = (150 - 60 * i / Math.max(1, n - 1)) * z; bentLeaf({ x: a, y: b, angle: -PI / 2 + side * .92 + bow * .0016, length: l, bend: side * .65, width: .84, side }) }
  polygon('#5E8C2A', [...A, ...B.slice().reverse()]); polygon('#7DAE33', [...A, ...A.map(q => [q[0] + 5.5 * z, q[1]]).reverse()])
  if (n > 3) { const [a, b] = stem(1); for (let i = -2; i <= 2; i++) curve('#E9B93B', 5 * z, a, b + 3, a + Math.sin(i * .33) * 18 * z, b - 24 * z, a + Math.sin(i * .56) * 40 * z, b - 40 * z * Math.cos(i * .33)) }
  for (let i = 0; i < (o.coins ?? 0); i++) { const s = [.62, .75, .44, .86, .34, .53][i], side = i % 2 ? 1 : -1, [a, b] = stem(s), X = a + side * 46 * z, Y = b - 6 * z; curve('#7DAE33', 3.5 * z, a, b, (a + X) / 2, Y - 22 * z, X, Y); coin(X, Y + 18 * z, 18 * z, (o.spin ?? .25) + i) }
}
export function coin(x: number, y: number, r: number, spin = .2, a = 0) {
  const c = Math.cos(spin), w = Math.max(.12, Math.abs(c)); g.save(); g.translate(x, y); g.rotate(a)
  oval('#B97A14', -r * .14 * (1 - w), 0, r * w + r * .06, r); g.scale(w, 1); oval('#FFD04A', 0, 0, r, r); oval('#E9A92B', 0, 0, r * .78, r * .78); oval('#FFDD73', 0, 0, r * .7, r * .7)
  g.scale(r * .0125, r * .0125); g.translate(-29, 27); F('#B97A14', COIN_SIGN); g.restore()
}
export function spark(x: number, y: number, r: number, c = 'rgba(255,250,220,.95)', a = .3) { if (r > .5) place(x, y, 1, a, () => polygon(c, Array.from({ length: 8 }, (_, i) => { const q = i % 2 ? r * .17 : r, u = i * PI / 4; return [Math.cos(u) * q, Math.sin(u) * q] }))) }

// ── Reparto ──
const stand = (a: number, b: number, dir = 1): Foot[] => [{ x: a, lift: 0, pitch: 0, dir }, { x: b, lift: 0, pitch: 0, dir }]
const CALM = { y: 1.5, lean: 0, head: 0, face: [0, 0] as [number, number], eye: 1, mouth: 1, breath: 1, hat: 0, hatY: 0, hair: 0, knee: 1 }
/** Con esta escala el agricultor mide 1.82 m. */
export const BODY = .27
const body = (center: number, flip: boolean | undefined, s: number | undefined, draw: () => void) => place(0, 0, s ?? BODY, 0, () => { g.translate(-center, -FLOOR); draw() }, flip ? -1 : 1)
interface Look { flip?: boolean; size?: number }
/** Respiración y parpadeo propios de cada quien. */
export const alive = (t: number, seed: number) => {
  const u = (t + seed * 1.7) % 2.7
  return { breath: 1 + .007 * Math.sin(t * 2.4 + seed), eye: u < .16 ? Math.max(.06, Math.abs(1 - 2 * u / .16)) : 1, head: .02 * Math.sin(t * 1.6 + seed * 2), hair: .03 * Math.sin(t * 2 + seed) }
}
export const dad = (p: Partial<FarmerPose> & Look = {}, held?: () => void) => body(405, p.flip, p.size, () => {
  const grip = p.grip ?? [200, 1209]
  if (held) { g.save(); g.translate(grip[0], grip[1]); held(); g.restore() }
  farmer({ ...CALM, feet: stand(-80, 82), arm: [.2, .35, .35], wheat: 0, ...p, grip })
})
export const fork = () => { g.translate(0, 575); pitchfork() }
export const sis = (p: Partial<GirlPose> & Look = {}) => body(722, p.flip, p.size, () => girl({ ...CALM, feet: stand(-56, 74), arm: 0, load: 0, fronds: .04, ...p }))
export const kid = (p: Partial<BoyPose> & Look = {}) => body(1166, p.flip, p.size, () => boy({ ...CALM, knee: -1, feet: stand(-66, 66, -1), armL: [-.3, -.45, -.4], armR: [.3, .5, .45], ...p }))
export const mom = (p: Partial<MotherPose> & Look = {}) => body(1432, p.flip, p.size, () => mother({ ...CALM, knee: -1, feet: stand(-42, 92, -1), skirt: 0, crate: 0, crateY: 0, veg: 0, ...p }))
/** Pies en el aire durante un salto (altura en puntos del personaje). */
export const airborne = (a: number, b: number, up: number, dir = 1): Foot[] => [{ x: a, lift: up * 1.12, pitch: Math.min(.4, up * .006) * dir, dir }, { x: b, lift: up, pitch: Math.min(.3, up * .004) * dir, dir }]
export const CHEER = { armL: [-2.6, -2.95, -2.95], armR: [2.6, 2.95, 2.95] }

// ── La alcancía de barro: engorda o adelgaza según la reserva de quien juega ──
export function pig(fat: number, o: { run?: number; sad?: boolean; flip?: boolean; tilt?: number; size?: number } = {}) {
  const w = 40 + 34 * fat, h = 30 + 26 * fat, run = o.run, back = run === undefined ? 0 : Math.sin(run) * .13
  place(0, 0, o.size ?? 1, 0, () => {
    g.translate(0, -h - 16 - (run === undefined ? 0 : 13 * Math.abs(Math.sin(run)))); g.rotate((o.tilt ?? 0) + back)
    const legs = run === undefined ? [[-.55, 0], [-.25, 0], [.25, 0], [.55, 0]] : [[-.62, Math.sin(run) * 1.05], [-.3, Math.sin(run + .7) * 1.05], [.35, -Math.sin(run + .4) * 1.05], [.6, -Math.sin(run) * 1.05]]
    for (const [a, r] of legs) place(w * a, h * .72, 1, r, () => rect('#A9522E', -8, 0, 16, 28, 6))
    curve('#A9522E', 6, -w * .95, -6, -w * 1.32, -14, -w * 1.1, 3); curve('#A9522E', 6, -w * 1.1, 3, -w * .98, -12, -w * 1.34, -20)
    const c = g.createRadialGradient(-w * .2, -h * .4, 4, 0, 0, w * 1.3); c.addColorStop(0, '#E98C58'); c.addColorStop(.6, '#CE6B3B'); c.addColorStop(1, '#A9522E')
    g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, PI * 2); g.fill()
    const ear = run === undefined ? 0 : Math.sin(run + 1) * 5
    polygon('#A9522E', [[w * .38, -h * .75], [w * .62 - ear, -h * 1.3], [w * .82, -h * .5]]); polygon('#E98C58', [[w * .46, -h * .72], [w * .62 - ear, -h * 1.1], [w * .76, -h * .55]])
    oval('#B85B33', w * .98, h * .05, 13 + 3 * fat, 15 + 3 * fat); oval('#7A3517', w * .98 - 4, h * .05, 3, 4.5); oval('#7A3517', w * .98 + 6, h * .05, 3, 4.5)
    oval('#2A160C', w * .66, -h * .22, 4.6, o.sad ? 3 : 6); oval('#fff', w * .66 + 1.6, -h * .22 - 2, 1.6, 1.8)
    if (o.sad) curve('#7A3517', 3, w * .62, h * .5, w * .73, h * .3, w * .84, h * .46); else curve('#7A3517', 3, w * .58, h * .3, w * .72, h * .6, w * .84, h * .36)
    rect('#5C2610', -14, -h - 1, 28, 6, 3)
    g.save(); g.translate(-w * .22, h * .02); if (o.flip) g.scale(-1, 1); leaf(0, 0, 30 + 16 * fat); g.restore()   // el logo nunca se ve al revés
    for (const [a, b] of [[-.7, -.3], [.24, .55], [-.55, .6], [.2, -.55]]) for (let i = 0; i < 5; i++) oval('#FFE3A8', w * a + Math.cos(i * 1.257) * 5, h * b + Math.sin(i * 1.257) * 5, 2.4, 2.4)
  }, o.flip ? -1 : 1)
}

// ── Utilería ──
/** La hoja del BFA hecha paraguas. `open` 0 = cerrada y parada, 1 = abierta. */
export function umbrella(wide: number, open: number, flutter = 0) {
  const o = Math.max(0, open), l = wide * (.42 + .67 * o), bend = 1.4 * o + flutter * .12, a = -PI / 2 + (PI / 2 - .7) * o + flutter * .02
  bentLeaf({ x: -wide * .5 * o, y: wide * .125 * o, angle: a, length: l, bend, width: .3 + .3 * (1 - Math.min(1, o)), side: -1 })
}
export function sack(o: { size?: number } = {}) {
  place(0, 0, o.size ?? 1, 0, () => {
    F('#C99B5C', 'M-40 0C-52 -30 -46 -70 -24 -84L24 -84C46 -70 52 -30 40 0C20 6 -20 6 -40 0Z'); F('#B4854A', 'M18 -84C46 -70 52 -30 40 0C32 3 22 4 12 5C30 -26 30 -62 18 -84Z')
    F('#DDB67A', 'M-30 -84C-26 -104 -34 -108 -30 -116L30 -116C34 -108 26 -104 30 -84Z'); L('#8A5A2B', 6, 'M-27 -86C-10 -80 10 -80 27 -86'); leaf(-2, -42, 46)
  })
}
export function house() {
  rect('#F4E3C1', -70, -86, 140, 86, 2); rect('#D9BE90', 34, -86, 36, 86, 2); rect('#2E7D4A', -70, -16, 140, 16); polygon('#B5532D', [[-88, -82], [-58, -128], [58, -128], [88, -82]])
  for (let i = -5; i <= 5; i++) curve('#8F3E1F', 3, i * 10.5, -128, i * 13, -105, i * 15.5, -83)
  rect('#7A4B22', -18, -56, 34, 56, 3); oval('#E7AE47', 9, -28, 2.6, 2.6)
  for (const q of [-56, 30]) { rect('#9ED3E0', q, -60, 28, 26, 2); rect('#7A4B22', q + 12.5, -60, 3, 26); rect('#7A4B22', q, -48.5, 28, 3) }
}
export function agency(logo: CanvasImageSource | null) {
  rect('#FFFFFF', -80, -104, 160, 104, 3); rect('#E6EFE4', 46, -104, 34, 104, 3); rect('#0F6B34', -88, -122, 176, 34, 6); rect('#F28C28', -88, -90, 176, 5)
  if (logo) g.drawImage(logo, -40, -120, 80, 80 * 787 / 2081); else leaf(0, -105, 26)
  rect('#8CCBDD', -66, -66, 42, 44, 3); rect('#8CCBDD', 28, -66, 40, 44, 3); rect('#0F6B34', -16, -70, 32, 70, 3); rect('#B9E3EC', -12, -66, 24, 60, 2); rect('#C9D6C6', -88, -5, 176, 7)
}
/** `roll` = giro de las ruedas; `sag` = cuánto se hunde al vararse. */
export function tractor(roll: number, sag = 0, size = 1, driver?: () => void) {
  const wheel = (a: number, b: number, r: number) => {
    oval('#23272F', a, b, r, r); for (let i = 0; i < 12; i++) place(a, b, 1, i * PI / 6 + roll * 46 / r, () => rect('#23272F', r - 4, -5, 9, 10, 2))
    oval('#3C4350', a, b, r * .82, r * .82); oval('#F2C230', a, b, r * .52, r * .52)
    for (let i = 0; i < 5; i++) place(a, b, 1, i * PI / 2.5 + roll * 46 / r, () => oval('#D19A17', r * .33, 0, r * .07, r * .07)); oval('#D19A17', a, b, r * .16, r * .16)
  }
  place(0, 0, size, 0, () => {
    g.save(); g.translate(-50, 0); g.rotate(sag * .07); g.translate(50, 0)
    if (driver) driver()
    rect('#2E3440', 36, -150, 9, 46, 3); rect('#C8471F', -8, -108, 118, 52, 12); rect('#E45F2B', -8, -108, 118, 24, 10); rect('#FFD04A', 88, -84, 16, 12, 5); for (let i = 0; i < 4; i++) rect('#8E2F12', 20 + i * 14, -78, 6, 18, 2)
    rect('#C8471F', -84, -88, 84, 40, 8); L('#2E3440', 7, 'M-78 -88L-70 -166M4 -166L-2 -104'); rect('#E45F2B', -86, -176, 100, 14, 6); curve('#2E3440', 5, -4, -104, -10, -116, -20, -122)
    g.restore(); wheel(-50, -46, 46); wheel(84, -28 + 4 * sag, 28)
  })
}
/** Letrero de agencia, con la hojita del BFA. */
export function roadSign(name: string) {
  rect('#7A4B22', -5, -150, 10, 150, 3); rect('rgba(0,0,0,.22)', -96, -196, 200, 56, 11); rect('#0F5A2A', -100, -202, 200, 56, 11); rect('#1E8A40', -96, -198, 192, 48, 8)
  leaf(-70, -174, 32); write(name, 16, -173, 25, '#FFFFFF', 'center', 136)
}
export function cloudPuff(r: number, color: string) { for (const [a, b, s] of [[0, 0, 1], [-.7, .25, .7], [.7, .2, .75], [.2, -.5, .7]]) oval(color, a * r, b * r, r * s, r * s) }
/** Llave de tuercas. */
export function wrench() { rect('#9AA5B1', -5, -8, 10, 62, 4); oval('#9AA5B1', 0, -18, 17, 17); polygon('#5B6470', [[-7, -40], [7, -40], [6, -18], [-6, -18]]) }
export function wateringCan() {
  rect('#2B8FD0', -26, -24, 52, 46, 7); rect('#1C6CA3', -26, 8, 52, 14, 5); L('#1C6CA3', 8, 'M24 4L62 -26'); oval('#2B8FD0', 66, -30, 11, 8, -.7); curve('#1C6CA3', 7, -26, -16, -56, -6, -26, 14)
}
