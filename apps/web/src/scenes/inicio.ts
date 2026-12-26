// Inicio: otra vuelta al campo. El arco con las hojas del BFA, el sueldo que llueve y lo primero va a la alcancía.
import { GO_AMOUNT } from '@agropoly/game-engine'
import { mix, noise, smooth } from '../intro/motion'
import { bounce, fade, strideFeet, swing } from './moves'
import { alive, coin, dad, fork, kid, mom, pig, spark } from './props'
import { HOURS, type Stage } from './stage'
import { goArch, pasture } from './things'
import type { Scene, SceneData } from './types'

const LIGHT = HOURS.alba
const SAVE = 1.9, END = 4

/** Se cruza el arco: el trabajo del año ya pagó. */
function arrive(st: Stage, t: number, rich: number) {
  const u = smooth(t / SAVE), walk = smooth(t / 1.5)
  st.look({ at: [0, 1.3, 0], yaw: mix(-.44, -.08, u), el: mix(-.1, .03, u), dist: mix(6.6, 5.4, u), w: mix(6.2, 5.1, u), h: mix(3.7, 3.25, u), roll: mix(.035, 0, u) })
  st.frame(() => {
    pasture(st, t, LIGHT, { rays: rich })
    st.shadow(0, .5, 1.3); st.put([0, 0, .5], () => goArch('INICIO'))
    const x = mix(-3.4, -1.45, walk), going = walk < .98
    st.shadow(st.x(x), 0, .45); st.put([st.x(x), 0, 0], () => dad({ ...alive(t, 1), y: going ? -8 * Math.abs(swing(t, 2.3)) : 0, lean: going ? .08 : .02, face: [9, -3], head: -.04, mouth: 1.2, ...(going ? { feet: strideFeet(t, 2.3, 150, 52, 1) } : {}), arm: [1.1, 1.7, 1.9], grip: [230, 1230] }, fork))
    st.shadow(st.x(1.5), .15, .4); st.put([st.x(1.5), 0, .15], () => mom({ ...alive(t, 3), face: [-6, -2], head: .03, mouth: 1.3 }))
    for (let i = 0; i < 18; i++) {   // el sueldo que cae
      const v = (t * .75 + noise(i)) % 1, born = (t - .15 - noise(i + 2) * .5)
      if (born > 0) st.put([st.x((noise(i + 3) - .5) * 3.4), 3.1 * (1 - v), -.25 + .4 * noise(i + 5)], () => coin(0, 0, 14, t * 8 + i), { alpha: Math.min(1, born * 3) })
    }
    const b = bounce(t, .38, .34), tx = mix(-.9, .15, smooth(t / 1.6)), tz = st.squeeze < .75 ? -1.7 : -.65; st.shadow(st.x(tx), tz, .4, b.y); st.figure('yo', [st.x(tx), b.y, tz], st.squeeze < .75 ? .95 : 1.15, { sx: b.sx, sy: b.sy })
  })
  st.vignette(.36)
}

/** Antes de gastar, una parte va a la alcancía y la engorda. */
function save(st: Stage, t: number, rich: number) {
  const u = smooth((t - SAVE) / (END - SAVE)), fat = mix(.22, .75, fade(t, SAVE + .3, SAVE + 1.5))
  st.look({ at: [mix(.25, .45, u), mix(1, .9, u), 0], yaw: mix(.4, .1, u), el: mix(.12, .05, u), dist: mix(4.8, 4.2, u), w: mix(4.8, 4.1, u), h: mix(2.9, 2.55, u) })
  st.frame(() => {
    pasture(st, t, LIGHT, { rays: rich, sun: [.14, .15] })
    st.put([-.6, 0, 2], () => goArch('INICIO'))
    st.shadow(st.x(-1.05), .2, .45); st.put([st.x(-1.05), 0, .2], () => dad({ ...alive(t, 1), face: [9, 5], head: .08, mouth: 1.1, arm: [1.15, 1.7, 1.75], grip: [215, 1140] }))
    st.shadow(st.x(.9), -.1, .55); st.put([st.x(.9), 0, -.1], () => pig(fat, { size: 1.15 }))
    st.shadow(st.x(1.95), .2, .4); st.put([st.x(1.95), 0, .2], () => kid({ ...alive(t, 2), face: [-7, 8], head: -.12, lean: -.1, mouth: 1.3, armL: [-1.2, -1.7, -1.4] }))
    for (let i = 0; i < 8; i++) {   // las monedas van de la mano a la ranura
      const v = (t - SAVE - .2 - i * .15) / .55
      if (v > 0 && v < 1) st.put([mix(st.x(-.6), st.x(.9), v), mix(1.15, .82, v) + 1.1 * 4 * v * (1 - v) * .55, mix(.05, -.12, v)], () => coin(0, 0, 16, t * 11 + i))
      if (v >= 1 && v < 1.5) st.put([st.x(.9), .95, -.2], () => spark(0, 0, 26 * Math.sin(Math.PI * (v - 1) / .5), '#FFF3B8'))
    }
    const b = bounce(t, .44, .26), [px, pz] = st.squeeze < .75 ? [-.66, -1.7] : [st.x(-2), -.5]; st.shadow(px, pz, .36, b.y); st.figure('yo', [px, b.y, pz], st.squeeze < .75 ? .9 : 1.05, { sx: b.sx, sy: b.sy })
  })
  st.vignette(.36)
}

export function inicio(d: SceneData): Scene {
  return {
    length: END, figures: [{ name: 'yo', token: d.token, mood: () => 'party' }],
    captions: [
      { from: .15, line: `Otra vuelta al campo: cobrás ƒ${GO_AMOUNT}.` },
      { from: SAVE + .2, line: 'Antes de gastar…', rule: 'Primero guardo, después gasto.' },
    ],
    cues: [{ at: .1, sound: 'passGo' }, { at: SAVE + .75, sound: 'buy' }],
    paint: (st, t, rich) => t < SAVE ? arrive(st, t, rich) : save(st, t, rich),
  }
}
