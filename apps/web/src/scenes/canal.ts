// Canal BFA: el banco cerca de la casa, y la clave que no se le da a nadie.
import { clamp, mix, smooth } from '../intro/motion'
import { g } from '../intro/pen'
import { bounce, during, pop, shake, strideFeet } from './moves'
import { alive, dad, house, mom, place, sis, spark } from './props'
import { HOURS, type Stage } from './stage'
import { boothBack, boothFront, bubble, mascot, pasture, phone, stamp } from './things'
import type { Scene, SceneData } from './types'

const LIGHT = HOURS.dia
const CALL = 2.1, NO = CALL + 1.15, END = 4.6

/** El puesto del banco en el caserío, con su atención de siempre. */
function village(st: Stage, t: number) {
  for (const [x, s] of [[-3.3, 1.5], [3.4, 1.35]] as const) st.put([st.x(x), 0, 2], () => place(0, 0, s, 0, house))
  st.shadow(0, .2, 1.3)
  st.put([0, 0, .25], () => boothBack())
  st.put([.1, 0, .12], () => sis({ ...alive(t, 4), size: .25, face: [-4, -4], head: -.06, mouth: 1.3 }))
  st.put([0, 0, 0], () => boothFront('CANAL BFA'))
}

function arrive(st: Stage, t: number, rich: number) {
  const u = smooth(t / CALL), walk = smooth(t / 1.6), going = walk < .97
  st.look({ at: [0, mix(1.05, 1.3, u), 0], yaw: mix(-.46, -.06, u), el: mix(.22, .05, u), dist: mix(8.6, 5.5, u), w: mix(7.6, 4.9, u), h: mix(4.3, 3.2, u) })
  st.frame(() => {
    pasture(st, t, LIGHT, { rays: rich, sun: [-.2, .17] }); village(st, t)
    const x = mix(3.6, 1.75, walk)
    st.shadow(st.x(x), -.3, .4); st.put([st.x(x), 0, -.3], () => mom({ ...alive(t, 3), face: [-7, 0], mouth: 1.3, veg: going ? .1 * Math.sin(t * 12) : 0, ...(going ? { feet: strideFeet(t, 2.3, 120, 46, -1, [-10, 10]) } : {}) }))
    const b = bounce(t, .38, .28), px = mix(-3.2, -1.55, walk), pz = st.squeeze < .75 ? -1.6 : -.55; st.shadow(st.x(px), pz, .38, b.y); st.figure('yo', [st.x(px), b.y, pz], st.squeeze < .75 ? .95 : 1.15, { sx: b.sx, sy: b.sy })
    st.shadow(st.x(-2.55), .2, .38); st.figure('amigo', [st.x(-2.55), 0, .2], 1.15, { rot: .06 * Math.sin(t * 6) })
  })
  st.vignette(.34)
}

/** Llaman pidiendo la clave: la respuesta es no. */
function call(st: Stage, t: number, rich: number) {
  const u = smooth((t - CALL) / (END - CALL)), slam = pop(t, NO, 2.6, .33), ring = during(t, CALL + .1, NO, .1)
  st.look({ at: [mix(.2, 0, u), 1.45, -.2], yaw: mix(.3, .08, u), el: 0, dist: mix(4.7, 4.3, u), w: mix(4.5, 4, u), h: mix(3.1, 2.8, u) }, [shake(t, NO + .08, 10, 8) * 12, shake(t, NO + .08, 8, 8) * 9])
  st.frame(() => {
    pasture(st, t, LIGHT, { rays: rich, sun: [-.1, .17] }); village(st, t)
    const shaking = ring * .14 * Math.sin(t * 48)
    st.put([st.x(-.95), 1.55, -.55], () => { g.rotate(shaking); phone() })
    for (let i = 0; i < 3; i++) if (ring > 0) st.put([st.x(-.95) + (i - 1) * .36, 2.05 + (i === 1 ? .08 : 0), -.55], () => spark(0, 0, 22 * Math.max(0, Math.sin(t * 11 + i * 2)), '#FFF3B8'), { alpha: ring })
    const say = pop(t, CALL + .35, 2.2, .4)
    const thin = st.squeeze < .75   // en vertical, el globo y el sello al centro y un poco más chicos
    if (say > 0) st.put([thin ? .08 : st.x(.62), thin ? 2.6 : 2.45, -.6], () => place(0, 0, Math.min(1.1, say) * (thin ? .76 : 1), 0, () => bubble('“Soy del banco,', '¿me das tu clave?”')))
    if (slam > 0) st.put([thin ? .2 : st.x(1.1), 1.8, -.75], () => place(0, 0, (1 + 1.6 * (1 - clamp(slam))) * (thin ? .8 : 1), -.16, () => stamp('¡NO!')), { alpha: clamp(slam * 1.5) })
    st.shadow(st.x(-1.95), -.2, .42); st.put([st.x(-1.95), 0, -.2], () => dad({ ...alive(t, 1), face: [9, 0], mouth: t < NO ? .6 : 1.3, head: t < NO ? .06 : -.04, arm: [1.25, 1.9, 1.9], grip: [260, 1280] }))
    const no = bounce(t - NO, .3, .28), b = t > NO ? no : { y: 0, sx: 1, sy: 1 }
    const [mx, mz] = st.squeeze < .75 ? [.5, -1.15] : [st.x(1.5), -.7]; st.shadow(mx, mz, .36, b.y); st.figure('yo', [mx, b.y, mz], st.squeeze < .75 ? .9 : 1.1, { sx: b.sx, sy: b.sy, rot: t > NO ? .1 * Math.sin((t - NO) * 16) * Math.exp(-(t - NO) * 2) : 0 })
  })
  st.vignette(.4)
}

export function canal(d: SceneData): Scene {
  return {
    length: END, figures: [{ name: 'yo', token: d.token, mood: t => t > CALL && t < NO ? 'turn' : 'party' }, { name: 'amigo', token: mascot(d.token, 'ternero'), mood: () => 'turn' }],
    captions: [
      { from: .15, line: 'El banco cerca de tu casa: pagos, retiros y ahorro.' },
      { from: CALL + .15, line: '¿Te piden la clave por teléfono?' },
      { from: NO + .1, line: 'Tu clave es solo tuya.', rule: 'Nadie serio pide la clave ni un adelanto.' },
    ],
    cues: [{ at: CALL + .15, sound: 'click' }, { at: CALL + .55, sound: 'click' }, { at: NO, sound: 'jail' }],
    paint: (st, t, rich) => t < CALL ? arrive(st, t, rich) : call(st, t, rich),
  }
}
