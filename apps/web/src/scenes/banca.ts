// La banca: quien está en Emergencia Climática se sienta bajo la hoja del BFA y mira cómo juegan los demás.
import type { TokenId } from '@agropoly/game-engine'
import type { Mood } from '../components/ui/TokenIcon'
import { LEAF_ARROW, LEAF_OUTLINE } from '../intro/leaf'
import { clamp, mix, noise, smooth } from '../intro/motion'

import { fade, leap, shake } from './moves'
import { corn, leaf, place, rect, umbrella, write } from './props'
import { between, grass, HOURS, type Stage, type V3 } from './stage'
import type { Figure, Scene, SceneData } from './types'

const TILES = ['#8B1A8B', '#009FDF', '#D6006E', '#E8610C', '#C0392B', '#D4AC00', '#00913A', '#00297A']
const HALF = 2.3, FAR = -3.5   // medio lado del tablero y dónde está su centro
const LIGHT = between(HOURS.dia, HOURS.tarde, .35)

function board(st: Stage) {
  const X = st.x, sheet = (x0: number, x1: number, z0: number, z1: number, c: string, y = .02) => st.strip(c, X(x0), X(x1), FAR + z0, FAR + z1, y)
  sheet(-HALF - .1, HALF + .1, -HALF - .12, HALF + .12, '#0A2412', .01); sheet(-HALF, HALF, -HALF, HALF, '#FDF3DC')
  const n = 8, w = 2 * HALF / n, inside = HALF - w
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = -HALF + i * w + .03, b = a + w - .06, c = i === 0 || i === n - 1 ? '#F5C518' : TILES[(i + (s > 0 ? 3 : 0)) % 8]
    sheet(a, b, s > 0 ? inside : -HALF + .05, s > 0 ? inside + .2 : -HALF + .25, c, .024)
    if (i > 0 && i < n - 1) st.strip(TILES[(i + (s > 0 ? 5 : 1)) % 8], X(s > 0 ? inside : -inside - .2), X(s > 0 ? inside + .2 : -inside), FAR + a, FAR + b, .024)
    for (const q of [a - .03]) { sheet(q - .012, q + .012, s > 0 ? inside : -HALF, s > 0 ? HALF : -inside, '#0D2B14', .026); st.strip('#0D2B14', X(s > 0 ? inside : -HALF), X(s > 0 ? HALF : -inside), FAR + q - .012, FAR + q + .012, .026) }
  }
  sheet(-inside, inside, -inside, inside, '#1B6B2F', .025)
  const flat = (p: readonly (readonly [number, number])[], c: string) => st.plane(c, p.map(([x, y]): V3 => [X(x * 2), .03, FAR - y * 2]))
  flat(LEAF_OUTLINE, '#8DB82A'); flat(LEAF_OUTLINE.slice(0, 17), '#F39A2B'); flat(LEAF_ARROW, '#FFFFFF')
}

/** Una vuelta por la orilla del tablero: 0 a 1. */
const around = (u: number): [number, number] => {
  const r = HALF - .29, s = ((u % 1 + 1) % 1) * 4, k = s % 1, a = mix(-r, r, k)
  return s < 1 ? [a, r] : s < 2 ? [r, -a] : s < 3 ? [-a, -r] : [-r, a]
}
/** De dónde sale cada rival en cada vista, para que ninguno tape la banca ni se pegue a la cámara. */
const FROM = [[.93, .2, .84], [.93, .84, .75], [.2, .31, .4]]
/** Las demás fichas avanzan por turnos, a saltitos. */
function rivals(st: Stage, t: number, count: number, view: number, seen: number) {
  for (let i = 0; i < count; i++) {
    const steps = clamp((t - .25 - i * .62) / .24, 0, 3), k = Math.floor(steps), u = steps - k, [x, z] = around(FROM[view][i] + (k + smooth(u)) * .036), y = .34 * 4 * u * (1 - u)
    st.spot('#10200C', st.x(x), FAR + z, .3, .3, .03); st.figure(`rival${i}`, [st.x(x), .03 + y, FAR + z], .92, { alpha: seen, sy: 1 + .08 * Math.sin(u * Math.PI) })
  }
}

function seat(st: Stage, t: number, wobble: number) {
  st.put([0, 0, .3], () => { for (const x of [-1, 1]) { rect('#6B4322', x * 205 - 9, -372, 18, 372, 5); rect('#A9753F', x * 205 - 9, -372, 7, 372, 4) } })
  st.put([0, 2.62, .29], () => umbrella(560, 1, Math.sin(t * 1.9)))
  st.put([0, 2.3, .28], () => place(0, 0, 1, .035 * Math.sin(t * 2.3) + wobble * .05, () => {   // el rótulo cuelga del techo, a la vista por encima de la ficha
    for (const x of [-92, 92]) rect('#4A2D18', x - 2, -26, 4, 30)
    rect('#0F5A2A', -122, 0, 244, 54, 11); rect('#1E8A40', -117, 5, 234, 44, 8); leaf(-90, 27, 33); write('LA BANCA', 17, 28, 30, '#FFFFFF')
  }))
  st.put([0, 0, .2], () => {
    place(0, 0, 1, wobble * .02, () => {
      for (const x of [-140, 140]) { rect('#4A2D18', x - 9, -150, 18, 150, 4); rect('#6B4322', x - 9, -150, 7, 150, 3) }
      for (let i = 0; i < 3; i++) { rect('#8A5A2B', -176, -164 + i * 26, 352, 21, 6); rect('#B9823F', -176, -164 + i * 26, 352, 8, 5) }
      rect('#6B4322', -184, -78, 368, 14, 5); rect('#D39A52', -184, -86, 368, 14, 6); for (const x of [-150, 150]) rect('#4A2D18', x - 8, -66, 16, 66, 3)
    })
  })
}

/** `view`: cada turno perdido se ve desde otro lado. */
export function paintBench(st: Stage, t: number, rich: number, d: SceneData, view: number, arrives: boolean) {
  const back = smooth((t - .75) / 1.25), side = smooth((t - .15) / 1.7)
  st.look(view === 0
    ? { at: [0, mix(1.3, .62, back), mix(0, -1.5, back)], yaw: mix(.16, -.3, smooth(t / 2.1)), el: mix(.02, .4, back), dist: mix(3.1, 8.2, back), w: mix(3, 6.7, back) / st.squeeze ** .2, h: mix(2.5, 4.9, back) }
    : view === 1
      ? { at: [mix(-1.1, 0, side), mix(.55, .95, side), mix(-2.6, -.2, side)], yaw: mix(-1.05, -.42, side), el: mix(.03, .1, side), dist: mix(3.2, 4.6, side), w: mix(3.3, 3.8, side) / st.squeeze ** .25, h: 2.5, roll: mix(-.05, 0, side) }
      : { at: [0, mix(.4, .9, side), mix(-3.4, -.6, side)], yaw: mix(.75, .3, side), el: mix(1.05, .16, side), dist: mix(7.5, 5, side), w: mix(5.4, 4, side) / st.squeeze ** .25, h: mix(4, 2.7, side), roll: mix(.12, 0, side) },
  [0, arrives ? shake(t, .42, 9, 9) * 7 : 0])
  st.frame(() => {
    st.sky(LIGHT, t, { sun: [-.25, .33], rays: rich })
    st.ground(LIGHT, { from: 2.4 }); grass(st, 30, 4, '#7FB02E', t, 2.9); board(st)
    for (let i = 0; i < 26; i++) corn(st, st.x((i % 13 - 6) * .95 + noise(i) * .4), 2.6 + Math.floor(i / 13) * 1.3 + noise(i + 9) * .5, 1.75 + .35 * noise(i + 4), { lean: .05 * Math.sin(t * 1.4 + i) })
    st.shadow(0, .1, 1.35); seat(st, t, arrives ? shake(t, .42, 4, 6) : 0)
    const fall = arrives ? (1 - clamp((t - .12) / .3)) ** 1.6 * 2.6 : 0, land = arrives ? shake(t, .42, 3.4, 5.5) : shake(t, .05, 3, 5) * .5
    st.figure('yo', [0, .52 + fall + leap(t, 1.55, .3, .1), 0], 1.2, { sx: 1 + .16 * land, sy: 1 - .2 * land, rot: .07 * Math.sin(t * 2.6) * fade(t, .8, 1.3) })
    rivals(st, t - (view === 0 ? .7 : 0), d.others.length, view, view === 0 ? fade(t, .85, 1.2) : 1)
  })
  st.vignette(.34)
}

export const benchFigures = (d: SceneData, from: number, wake = 1.15): Figure[] => [
  { name: 'yo', token: d.token, mood: (t): Mood => t < from + wake ? 'sad' : 'wait' },
  ...d.others.map((token: TokenId, i): Figure => ({ name: `rival${i}`, token, mood: (): Mood => i === 0 ? 'turn' : 'wait' })),
]

/** Cada turno perdido en la banca. */
export function banca(d: SceneData): Scene {
  const pays = d.balance >= 50
  return {
    length: 2.5, figures: benchFigures(d, 0, .9),
    captions: [{ from: .1, line: `Turno ${d.benchTurn} en la banca.`, rule: pays ? 'Con ƒ50 de tu reserva volvés antes.' : 'Una reserva te saca antes de la banca.' }],
    cues: [{ at: .1, sound: 'land' }],
    paint: (st, t, rich) => paintBench(st, t, rich, d, 1 + (d.benchTurn + 1) % 2, false),
  }
}
