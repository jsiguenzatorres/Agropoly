// Los dos impuestos. El agrario tapa el bache del camino a la escuela; el de lujo es la tentación que cuesta.
import { BOARD_DATA } from '@agropoly/game-engine'
import { clamp, mix, noise, smooth } from '../intro/motion'
import { g, oval, polygon } from '../intro/pen'
import { bounce, fade, pop, strideFeet } from './moves'
import { alive, coin, corn, dad, kid, mom, pig, place, sis, spark } from './props'
import { grass, HOURS, type Hour, type Stage } from './stage'
import { cart, clock, mascot, pickup, priceTag, school } from './things'
import type { Scene, SceneData } from './types'

const price = (luxury: boolean) => BOARD_DATA.find(s => s.type === 'tax' && /lujo/i.test(s.name) === luxury)?.price ?? 0

// ── Impuesto Agrario ──
const FILL = 1.05, ROLL = 2.25, AGRO_END = 4.3
const HOLE = .55, STOP = -2

function road(st: Stage, t: number) {
  st.strip('#59616B', -30, 30, -.55, .75, .01); st.strip('#7A838D', -30, 30, .68, .75, .012); st.strip('#7A838D', -30, 30, -.55, -.48, .012)
  for (let i = -16; i <= 16; i++) if (Math.abs(i * .8 - HOLE) > .8) st.strip('#F4D35E', i * .8, i * .8 + .42, .07, .13, .014)
  st.spot('#2E1C0E', HOLE, .06, .62)
  const full = fade(t, FILL + .35, ROLL - .1)
  if (full > 0) st.spot('#6D7580', HOLE, .06, .62 * full)
  for (let i = 0; i < 7; i++) if (t > FILL + .3 + i * .12 && full < 1) st.put([HOLE + (noise(i) - .5) * .7, .03, .06 + (noise(i + 3) - .5) * .4], () => coin(0, 0, 17, .2 + i), { alpha: 1 - full })
}

function hole(st: Stage, t: number, rich: number) {
  const u = smooth(t / ROLL), x = mix(-4.4, STOP, smooth(t / 1.15)), moving = t < 1.1
  st.look({ at: [mix(-.6, .1, u), .9, 0], yaw: mix(-.38, -.1, u), el: mix(.17, .12, u), dist: 5.8, w: mix(6.4, 5.9, u), h: mix(3.5, 3.3, u) })
  st.frame(() => {
    st.sky(HOURS.dia, t, { sun: [.16, .2], rays: rich }); st.ground(HOURS.dia, { from: 1.4 }); road(st, t); grass(st, 24, 5, '#8FB52C', t, 1.8)
    for (let i = 0; i < 14; i++) corn(st, st.x(-5.5 + i * .55 + noise(i) * .3), 2.3 + noise(i + 4), 1.6 + .3 * noise(i))
    st.shadow(st.x(2.4), 2.1, 1.8); st.put([st.x(2.4), 0, 2.1], () => place(0, 0, 1.45, 0, school))
    const jolt = moving ? 4 * Math.abs(Math.sin(t * 17)) : 0
    st.shadow(x, .06, .8); st.put([x, jolt / 150, .06], () => place(0, 0, 1.2, 0, () => cart(x * 3.2)))
    for (let i = 0; i < 6; i++) {   // las monedas del impuesto caen en el bache
      const v = (t - FILL - i * .12) / .5
      if (v > 0 && v < 1) st.put([mix(st.x(1.15), HOLE + (noise(i) - .5) * .5, v), 1.25 * (1 - v) + .03 + 1.2 * 4 * v * (1 - v) * .4, mix(-.5, .05, v)], () => coin(0, 0, 17, t * 10 + i))
    }
    const toss = t > FILL && t < FILL + 1.1
    st.shadow(st.x(1.3), -.6, .45); st.put([st.x(1.3), 0, -.6], () => dad({ ...alive(t, 1), flip: true, face: [9, 7], head: .08, lean: .05, mouth: 1.1, arm: toss ? [.9 + .2 * Math.sin(t * 20), 1.35, 1.15] : [.3, .5, .45], grip: [250, 1270] }))
    const b = bounce(t, .4, .22); const [mx, mz] = st.squeeze < .75 ? [-.55, -1.7] : [st.x(2.4), -.5]; st.shadow(mx, mz, .34, b.y); st.figure('yo', [mx, b.y, mz], st.squeeze < .75 ? .95 : 1.15, { sx: b.sx, sy: b.sy })
    st.shadow(x + 1.45, -.1, .42); st.figure('buey', [x + 1.45, moving ? .03 * Math.abs(Math.sin(t * 12)) : 0, -.1], 1.2)
  })
  st.vignette(.34)
}

function toSchool(st: Stage, t: number, rich: number) {
  const u = smooth((t - ROLL) / (AGRO_END - ROLL)), x = mix(STOP, 1.4, smooth((t - ROLL) / 1.7))
  st.look({ at: [mix(.3, 1.25, u), mix(.95, 1.05, u), mix(0, .8, u)], yaw: mix(.1, .42, u), el: mix(.15, .07, u), dist: mix(5.6, 6, u), w: mix(5.6, 6, u), h: 3.4 })
  st.frame(() => {
    st.sky(HOURS.dia, t, { sun: [.34, .2], rays: rich }); st.ground(HOURS.dia, { from: 1.4 }); road(st, t); grass(st, 24, 5, '#8FB52C', t, 1.8)
    for (let i = 0; i < 16; i++) corn(st, st.x(-4.5 + i * .5 + noise(i) * .3), 3.1 + noise(i + 4), 1.6 + .3 * noise(i))
    st.shadow(st.x(2.4), 2.1, 1.8); st.put([st.x(2.4), 0, 2.1], () => place(0, 0, 1.45, 0, school))
    st.shadow(x, .06, .8); st.put([x, .015 * Math.abs(Math.sin(t * 17)), .06], () => place(0, 0, 1.2, 0, () => cart(x * 3.2)))
    const walk = smooth((t - ROLL) / 1.8)
    for (const [who, dx, z, seed] of [['nino', -.2, -.75, 2], ['nina', .55, -.6, 4]] as const) {
      const px = st.x(mix(-.6, 1.25, walk) + dx), stride = walk < .97 ? { feet: strideFeet(t + seed, 2.4, 110, 40, 1) } : {}
      st.shadow(px, z, .34); st.put([px, 0, z], () => who === 'nino' ? kid({ ...alive(t, seed), size: .22, mouth: 1.3, ...stride }) : sis({ ...alive(t, seed), size: .22, mouth: 1.3, ...stride }))
    }
    const me = st.squeeze < .75 ? mix(-1, -.6, walk) : st.x(mix(-1.7, -.15, walk)), mz = st.squeeze < .75 ? -1.9 : -.7; st.shadow(me, mz, .34); st.figure('yo', [me, bounce(t, .38, .28).y, mz], st.squeeze < .75 ? .95 : 1.1)
    st.shadow(x + 1.45, -.1, .42); st.figure('buey', [x + 1.45, .03 * Math.abs(Math.sin(t * 12)) * (1 - fade(t, ROLL + 1.4, ROLL + 1.7)), -.1], 1.2)
  })
  st.vignette(.34)
}

export function agrario(d: SceneData): Scene {
  return {
    length: AGRO_END, figures: [{ name: 'yo', token: d.token, mood: t => t < ROLL ? 'turn' : 'party' }, { name: 'buey', token: mascot(d.token, 'ternera'), mood: () => 'turn' }],
    captions: [
      { from: .15, line: `Impuesto de ƒ${price(false)}: con eso se tapa el bache.` },
      { from: ROLL + .2, line: 'Pasa la cosecha y se llega a la escuela.', rule: 'Este pago ya se sabe: lo aparto antes.' },
    ],
    cues: [{ at: FILL, sound: 'tax' }, { at: ROLL, sound: 'land' }],
    paint: (st, t, rich) => t < ROLL ? hole(st, t, rich) : toSchool(st, t, rich),
  }
}

// ── Impuesto de Lujo ──
const RUN = 2.15, LUXE_END = 4.3
const GALA: Hour = { sky: ['#2A0F42', '#57215C', '#9C3F6E'], volcano: '#4A1B55', hills: '#3E1649', far: '#7B2A5C', near: '#3B1B38', row: '#5E2450', cloud: '#FFFFFF', cloudAlpha: 0, sun: '#FFE9F4', glow: 0, shade: 0 }

/** Rayos de vitrina que giran detrás del carro. */
function beams(st: Stage, t: number, power: number) {
  const c = st.project([0, 1, .2])
  if (!c || power <= 0) return
  const [x, y] = c.at, far = st.vw + st.vh
  g.save(); g.globalAlpha *= .14 * power
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + t * .16; polygon('#FFD9F0', [[x, y], [x + Math.cos(a) * far, y + Math.sin(a) * far], [x + Math.cos(a + .2) * far, y + Math.sin(a + .2) * far]]) }
  g.restore()
}
function podium(st: Stage) {
  st.spot('#8E5A78', 0, .3, 2.2); st.spot('#E7AE47', 0, .3, 2.05); st.spot('#FFD97A', 0, .3, 1.85)
}

function tempted(st: Stage, t: number, rich: number) {
  const u = smooth(t / RUN), shine = (i: number) => Math.max(0, Math.sin(t * 5 + i * 2.1))
  st.look({ at: [0, .95, 0], yaw: mix(-.52, .3, u), el: mix(.16, .06, u), dist: mix(5.8, 4.9, u), w: mix(5.5, 4.7, u), h: mix(3.4, 3, u) })
  st.frame(() => {
    st.sky(GALA, t, { clouds: 0 }); beams(st, t, rich); st.ground(GALA, { from: 1.2 }); podium(st)
    st.put([0, .02, .25], () => place(0, 0, 1.42, 0, pickup))
    for (let i = 0; i < 6; i++) st.put([[-1.4, 1.1, 1.6, -.5, .35, -1.75][i], [1.4, 1.95, .6, 2.05, .4, .6][i], -.35], () => spark(0, 0, 38 * shine(i), '#FFFFFF'))
    const drop = pop(t, .55, 2, .3)
    if (drop > 0) st.put([st.x(1.5), 3.05 - .9 * Math.min(1.08, drop), -.2], () => { g.rotate(.14 + .12 * Math.sin(t * 3.4)); priceTag(`ƒ${price(true)}`) })
    const wow = fade(t, .7, 1)
    st.shadow(st.x(-2.1), -.4, .45); st.put([st.x(-2.1), 0, -.4], () => dad({ ...alive(t, 1), face: [9, -2], head: .06, lean: .08 * wow, eye: 1 + .25 * wow, mouth: mix(1, 1.45, wow), arm: [1.3, 1.65, 1.6], grip: [236, 1240], hatY: -16 * wow, hat: .1 * wow }))
    const [mx, mz] = st.squeeze < .75 ? [.45, -1.6] : [st.x(2.15), -.5]; st.shadow(mx, mz, .38); st.figure('yo', [mx, bounce(t, .34, .3).y, mz], st.squeeze < .75 ? .95 : 1.15)
  })
  st.vignette(.5)
}

function wait24(st: Stage, t: number, rich: number) {
  const u = smooth((t - RUN) / (LUXE_END - RUN)), v = clamp((t - RUN - .05) / 1.55)
  st.look({ at: [mix(.25, -.1, u), .9, -.4], yaw: mix(.26, -.2, u), el: mix(.14, .08, u), dist: 5, w: mix(5.6, 5, u), h: mix(3.3, 3.05, u) })
  st.frame(() => {
    st.sky(GALA, t, { clouds: 0 }); beams(st, t, rich * .6); st.ground(GALA, { from: 1.2 }); podium(st)
    st.put([0, .02, 1.1], () => place(0, 0, 1.42, 0, pickup))
    // La alcancía sale corriendo antes de que la vacíen
    const px = mix(.25, -3.8, v ** 1.3)
    st.shadow(st.x(px), -.55, .5); st.put([st.x(px), 0, -.55], () => pig(.35, { flip: true, run: t * 15, size: 1.1 }))
    for (let i = 0; i < 9; i++) { const a = t - i * .08, age = i * .08 / .7, q = clamp((a - RUN - .05) / 1.55); if (a > RUN + .1 && v < 1) st.put([st.x(mix(.25, -3.8, q ** 1.3)) + .45, .12 + .3 * age, -.5], () => oval('#C9A3BE', 0, 0, 14 + 30 * age, 11 + 20 * age), { alpha: .6 * (1 - age) }) }
    const think = pop(t, RUN + .7, 2, .4), still = bounce(t, .6, .08)
    const [mx, mz] = st.squeeze < .75 ? [.5, -1.7] : [st.x(1.25), -.7]; st.shadow(mx, mz, .4); st.figure('yo', [mx, still.y, mz], st.squeeze < .75 ? 1 : 1.25, { sx: still.sx, sy: still.sy })
    if (think > 0) st.put([st.x(1.25), 1.95, -.7], () => { g.scale(Math.min(1.15, think), Math.min(1.15, think)); clock((t - RUN) * 4) })
    st.shadow(st.x(-1.9), .1, .45); st.put([st.x(-1.9), 0, .1], () => dad({ ...alive(t, 1), face: [-7, 2], head: -.1, mouth: .9, arm: [.3, .5, .45] }))
    st.shadow(st.x(2.25), .15, .4); st.put([st.x(2.25), 0, .15], () => mom({ ...alive(t, 3), face: [-7, -2], head: -.06, mouth: 1.1 }))
  })
  st.vignette(.5)
}

export function lujo(d: SceneData): Scene {
  return {
    length: LUXE_END, figures: [{ name: 'yo', token: d.token, mood: t => t < RUN ? 'party' : 'turn' }],
    captions: [
      { from: .2, line: `¡Qué tentación! Los lujos también se pagan: ƒ${price(true)}.` },
      { from: RUN + .25, line: 'La alcancía sale corriendo…', rule: '¿Lo necesito o lo deseo? Me doy 24 horas.' },
    ],
    cues: [{ at: .55, sound: 'tax' }, { at: RUN + .05, sound: 'step' }, { at: RUN + .75, sound: 'card' }],
    paint: (st, t, rich) => t < RUN ? tempted(st, t, rich) : wait24(st, t, rich),
  }
}
