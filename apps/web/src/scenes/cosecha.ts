// Tarjeta Cosecha: la mata de hojas BFA se sacude y suelta la tarjeta. Sale antes de robarla,
// así que no promete nada: puede traer premio o gasto.
import { clamp, mix, noise, smooth } from '../intro/motion'
import { bounce, fade, pop, shake } from './moves'
import { airborne, alive, coin, corn, kid, leaf, mom, place, plant, spark, write } from './props'
import { HOURS, type Stage } from './stage'
import { card, mascot, pasture } from './things'
import type { Scene, SceneData } from './types'

const LIGHT = HOURS.dia
const DROP = 1.5, FLIP = DROP + .75, END = 4

const sway = (t: number) => 28 * shake(t, .25, 4.5, 1.7) + 30 * shake(t, DROP - .45, 5.5, 3) + 6 * Math.sin(t * 2)

function tree(st: Stage, t: number) {
  st.shadow(0, .25, .8); st.put([0, 0, .25], () => plant(430, { leaves: 8, coins: 4, bow: sway(t), size: 1.25, spin: t * 3 }))
  for (let i = 0; i < 14; i++) {   // hojitas que se desprenden
    const born = .35 + noise(i) * 1.3, a = t - born
    if (a > 0 && a < 1.6) st.put([(noise(i + 5) - .5) * 1.8 + .25 * Math.sin(a * 5 + i), 2.5 - 1.5 * a - .4 * noise(i + 9), (noise(i + 7) - .5) * .9], () => leaf(0, 0, 24, a * 4 + i))
  }
}

function shaking(st: Stage, t: number, rich: number) {
  const u = smooth(t / DROP)
  st.look({ at: [0, 1.5, 0], yaw: mix(.4, .1, u), el: mix(-.22, -.13, u), dist: mix(5.4, 4.7, u), w: mix(5, 4.6, u), h: mix(3.7, 3.35, u) }, [shake(t, .25, 9, 2) * 5, 0])
  st.frame(() => {
    pasture(st, t, LIGHT, { rays: rich, sun: [-.22, .2] }); tree(st, t)
    st.shadow(st.x(-1.35), -.1, .4); st.put([st.x(-1.35), 0, -.1], () => kid({ ...alive(t, 2), face: [7, -9], head: -.12, mouth: 1.3, armL: [-.8, -1.1, -1], armR: [2.2, 2.35, 2.3] }))
    st.shadow(st.x(1.45), 0, .4); st.put([st.x(1.45), 0, 0], () => mom({ ...alive(t, 3), face: [-7, -7], head: .1, mouth: 1.4 }))
    const b = bounce(t, .36, .3); const [mx, mz] = st.squeeze < .75 ? [-.72, -1.5] : [st.x(-2.15), -.5]; st.shadow(mx, mz, .4, b.y); st.figure('yo', [mx, b.y, mz], st.squeeze < .75 ? .95 : 1.15, { sx: b.sx, sy: b.sy })
  })
  st.vignette(.34)
}

function falling(st: Stage, t: number, rich: number) {
  const u = smooth((t - DROP) / (END - DROP)), down = smooth((t - DROP) / .75), face = fade(t, FLIP, FLIP + .35), y = mix(2.6, st.squeeze < .75 ? 1.3 : .78, down) + .12 * shake(t, DROP + .75, 3, 6)
  st.look({ at: [0, 1.22, -.3], yaw: mix(-.28, .02, u), el: mix(.06, 0, u), dist: mix(4.6, 3.9, u), w: mix(4.3, 3.7, u), h: mix(3, 2.6, u) }, [0, shake(t, FLIP + .2, 9, 9) * 7])
  st.frame(() => {
    pasture(st, t, LIGHT, { rays: rich, sun: [.1, .18] }); st.shadow(st.x(1.6), .9, .5); st.put([st.x(1.6), 0, .9], () => plant(360, { leaves: 8, coins: 3, bow: sway(t), size: 1, spin: t * 3 }))
    for (let i = 0; i < 16; i++) corn(st, st.x((i - 7.5) * .5), 1.9 + .3 * noise(i), 1 + .25 * noise(i + 2))
    st.shadow(0, -.55, .45, Math.max(0, y - .8))
    st.put([0, y, -.55], () => place(0, 0, 1.12 * (1 + .08 * clamp(pop(t, FLIP + .15, 2.4, .35)) ), .9 * (1 - down) * Math.sin(t * 8), () => card(face)))
    const glad = clamp(face)
    if (glad > 0) for (const s of [-1, 1]) {
      st.put([st.squeeze < .75 ? s * .8 : st.x(s * 1.05), 1.55 + .08 * Math.sin(t * 4 + s), -.55], () => { coin(0, 0, 34, t * 3 + s); write(s < 0 ? '+ƒ' : '−ƒ', 0, 54, 34, s < 0 ? '#0D3B1C' : '#9B1C1C') }, { alpha: glad })
      for (let i = 0; i < 5; i++) { const v = (t - FLIP - .15 - i * .06) / .7; if (v > 0 && v < 1) st.put([s * (.45 + v * .7), 1.3 + Math.sin(i * 1.4) * v * .8, -.6], () => spark(0, 0, 24 * Math.sin(Math.PI * v), '#FFF3B8')) }
    }
    const jump = 90 * Math.max(0, pop(t, FLIP, 2, .5) * (1 - fade(t, FLIP + .25, FLIP + .7)))
    st.shadow(st.x(-2.05), .15, .4); st.put([st.x(-2.05), 0, .15], () => kid({ ...alive(t, 2), y: -jump * .9, feet: airborne(-66, 66, jump * .9, -1), face: [7, -5], mouth: 1.3, armL: [-.8, -1.1, -1], armR: [2, 2.2, 2.2] }))
    const b = bounce(t, .42, .24); const [mx, mz] = st.squeeze < .75 ? [-.33, -2.1] : [st.x(-1.05), -.95]; st.shadow(mx, mz, .34, b.y); st.figure('yo', [mx, b.y, mz], st.squeeze < .75 ? .9 : 1, { sx: b.sx, sy: b.sy })
    const [ax, az] = st.squeeze < .75 ? [.5, -1.6] : [st.x(1.05), -.85]; st.shadow(ax, az, .36); st.figure('amigo', [ax, 0, az], st.squeeze < .75 ? .9 : 1.05, { rot: .05 * Math.sin(t * 5) })
  })
  st.vignette(.36)
}

export function cosecha(d: SceneData): Scene {
  return {
    length: END, figures: [{ name: 'yo', token: d.token, mood: () => 'party' }, { name: 'amigo', token: mascot(d.token, 'ternero'), mood: () => 'turn' }],
    captions: [
      { from: .15, line: 'La mata se sacude y suelta tu tarjeta.' },
      { from: FLIP + .15, line: '¿Premio o gasto?', rule: 'Si es premio, aparto algo antes de gastarlo.' },
    ],
    cues: [{ at: .25, sound: 'step' }, { at: DROP, sound: 'card' }, { at: FLIP + .2, sound: 'land' }],
    paint: (st, t, rich) => t < DROP ? shaking(st, t, rich) : falling(st, t, rich),
  }
}
