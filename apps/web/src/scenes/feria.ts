// Feria del Campo: la casilla de descanso. Noche de rueda, banderines y venta; aquí no se cobra ni se paga.
import { mix, noise, smooth } from '../intro/motion'
import { oval } from '../intro/pen'
import { bounce, fade } from './moves'
import { alive, dad, kid, mom, sack, sis, spark } from './props'
import type { Hour, Stage } from './stage'
import { bunting, marketStall, mascot, tag, wheel } from './things'
import type { Scene, SceneData } from './types'

const SELL = 2.15, END = 4.5
const NIGHT: Hour = { sky: ['#0B1640', '#2A2A6E', '#8A5190'], volcano: '#1B1F4D', hills: '#1A2450', far: '#34406A', near: '#26303F', row: '#323D5E', cloud: '#FFFFFF', cloudAlpha: 0, sun: '#FFF6D0', glow: 0, shade: 0 }

/** Cielo con estrellas y cohetes, y el suelo del predio. */
function night(st: Stage, t: number, rich: number) {
  st.sky(NIGHT, t, { clouds: 0, sun: [.3, .1] })
  for (let i = 0; i < 70; i++) { const s = 1 + 1.6 * noise(i + 9) * (1 + .5 * Math.sin(t * 5 + i)); oval('#FFF9DE', noise(i) * st.vw, noise(i + 100) * st.vh * .42, s, s) }
  for (const [born, fx, fy, color] of [[.35, .18, .17, '#FFD04A'], [1.25, .82, .12, '#FF7BA8'], [2.55, .24, .13, '#8FE3B0'], [3.2, .76, .2, '#9CC9FF']] as const) {
    const v = (t - born) / 1.1
    if (v <= 0 || v >= 1 || !rich) continue
    const R = Math.min(st.vw, st.vh) * .13 * Math.sqrt(v), size = Math.min(st.vw, st.vh) * .006 * (1 - v)
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; oval(color, st.vw * fx + Math.cos(a) * R, st.vh * fy + Math.sin(a) * R + v * v * R * .5, size, size) }
  }
  st.ground(NIGHT, { from: 1.2 })
}
function glowFloor(st: Stage) { st.spot('#FFB347', 0, 1, 2.6, .16); st.spot('#FFD47A', 0, .6, 1.4, .16) }

/** La rueda sube ante los ojos. */
function rise(st: Stage, t: number, rich: number) {
  const u = smooth(t / SELL)
  st.look({ at: [mix(-.5, 0, u), mix(.75, 1.75, u), mix(.3, 1.4, u)], yaw: mix(-.34, .08, u), el: mix(.04, -.1, u), dist: mix(5.2, 7.4, u), w: mix(4.8, 6.8, u), h: mix(3.1, 4.3, u) })
  st.frame(() => {
    night(st, t, rich); glowFloor(st)
    st.shadow(0, 3, 1.6); st.put([0, 0, 3], () => wheel(t * .55))
    st.shadow(st.x(-1.75), .5, .9); st.put([st.x(-1.75), 0, .5], () => marketStall())
    st.put([st.x(-1.75), 0, .62], () => mom({ ...alive(t, 3), face: [7, 0], mouth: 1.3 }))
    st.shadow(st.x(1.45), .2, .35); st.put([st.x(1.45), 0, .2], () => sis({ ...alive(t, 4), size: .24, face: [-6, -9], head: .12, mouth: 1.4 }))
    st.shadow(st.x(2.15), .35, .35); st.put([st.x(2.15), 0, .35], () => kid({ ...alive(t, 2), size: .24, face: [-7, -10], head: -.1, mouth: 1.4, armL: [-2.2, -2.4, -2.3] }))
    const b = bounce(t, .4, .34), mz = st.squeeze < .75 ? -1.5 : -.6; st.shadow(st.x(.15), mz, .4, b.y); st.figure('yo', [st.x(.15), b.y, mz], st.squeeze < .75 ? .95 : 1.15, { sx: b.sx, sy: b.sy })
    const az = st.squeeze < .75 ? -1.1 : -.35; st.shadow(st.x(.95), az, .38); st.figure('amigo', [st.x(.95), bounce(t, .4, .26, .5).y, az], st.squeeze < .75 ? .9 : 1.05)
  })
  bunting(st.vw, st.vh * .055, st.vh * .03, t)
  st.vignette(.42)
}

/** La venta: lo de la casa de un lado, lo de la siembra del otro. */
function share(st: Stage, t: number, rich: number) {
  const b = t - SELL, u = smooth(b / (END - SELL)), split = smooth(fade(b, .35, 1.15))
  st.look({ at: [0, mix(.9, 1, u), 0], yaw: mix(.32, -.08, u), el: mix(.2, .08, u), dist: mix(4.6, 5.1, u), w: mix(4.5, 5, u), h: mix(2.9, 3.2, u) })
  st.frame(() => {
    night(st, t, rich); glowFloor(st)
    st.put([st.x(2.6), 0, 3.4], () => wheel(t * .55))
    st.shadow(0, .65, .9); st.put([0, 0, .65], () => marketStall())
    st.put([st.x(.1), 0, .8], () => mom({ ...alive(t, 3), face: [-4, 5], head: -.06, mouth: 1.35 }))
    for (const [side, word] of [[-1, 'la casa'], [1, 'la siembra']] as const) {
      const x = st.x(side * mix(.2, 1.15, split)), hop = 4 * split * (1 - split) * .55
      st.shadow(x, -.35, .34, hop); st.put([x, hop, -.35], () => sack({ size: .9 }))
      if (split > .9) st.put([x, 0, -.62], () => tag(word))
    }
    st.shadow(st.x(-1.95), 0, .45); st.put([st.x(-1.95), 0, 0], () => dad({ ...alive(t, 1), face: [8, 5], head: .08, mouth: 1.3, arm: [.8, 1.2, 1.1] }))
    const p = bounce(t, .42, .26); const [mx, mz] = st.squeeze < .75 ? [0, -2.1] : [st.x(2.3), -.2]; st.shadow(mx, mz, .38, p.y); st.figure('yo', [mx, p.y, mz], st.squeeze < .75 ? .75 : 1.1, { sx: p.sx, sy: p.sy })
    for (let i = 0; i < 14; i++) st.put([(noise(i + 40) - .5) * 4 * st.squeeze, .5 + noise(i + 41) * 2.1, -.2 + noise(i + 42)], () => spark(0, 0, 12 * Math.max(0, Math.sin(t * 4 + i * 2)), '#FFE9A8'))
  })
  bunting(st.vw, st.vh * .06, st.vh * .03, t)
  st.vignette(.42)
}

export function feria(d: SceneData): Scene {
  return {
    length: END, figures: [{ name: 'yo', token: d.token, mood: () => 'party' }, { name: 'amigo', token: mascot(d.token, 'ternera'), mood: () => 'party' }],
    captions: [
      { from: .15, line: '¡Noche de feria! Hoy se descansa: aquí no se paga nada.' },
      { from: SELL + .25, line: 'Cuando vendas tu cosecha…', rule: 'una parte para la casa, otra para la siembra.' },
    ],
    cues: [{ at: .1, sound: 'passGo' }, { at: SELL + .35, sound: 'land' }, { at: SELL + 1.15, sound: 'buy' }],
    paint: (st, t, rich) => t < SELL ? rise(st, t, rich) : share(st, t, rich),
  }
}
