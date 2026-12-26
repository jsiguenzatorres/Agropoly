// Los dos Servicios BFA: antes de poner más dinero se revisa. La raíz en la milpa, la salud en el hato.
import { clamp, mix, smooth } from '../intro/motion'
import { bounce, pop, strideFeet } from './moves'
import { alive, dad, house, mom, place, plant, rect, spark } from './props'
import { HOURS, type Stage } from './stage'
import { clipboard, lens, mascot, pasture } from './things'
import type { Scene, SceneData } from './types'

const LOOK = 2, END = 4.4

function fence(width: number) {
  for (let x = -width / 2; x <= width / 2; x += 90) rect('#8A5A2B', x - 6, -112, 12, 112, 3)
  for (const y of [-98, -56]) rect('#A9753F', -width / 2 - 14, y, width + 28, 14, 4)
}
/** El fondo: la milpa, o el corral con la casa atrás. */
function land(st: Stage, t: number, rich: number, cattle: boolean) {
  pasture(st, t, HOURS.dia, { rays: rich, sun: [.2, .17], milpa: !cattle })
  if (!cattle) return
  st.put([st.x(-3.1), 0, 3.2], () => place(0, 0, 1.4, 0, house)); st.put([0, 0, 1.7], () => fence(1100 * Math.max(.6, st.squeeze)))
}

function arrive(st: Stage, t: number, rich: number, cattle: boolean) {
  const u = smooth(t / LOOK), walk = smooth(t / 1.5), going = walk < .97
  st.look({ at: [0, 1, 0], yaw: mix(.52, .12, u), el: mix(.2, .07, u), dist: mix(7.2, 5.3, u), w: mix(6.4, 4.8, u), h: mix(3.8, 3.1, u) })
  st.frame(() => {
    land(st, t, rich, cattle)
    if (cattle) { st.shadow(0, .25, .5); st.figure('res', [0, 0, .25], 1.65, { rot: .04 * Math.sin(t * 3) }) }
    else { st.spot('#7F5230', 0, 0, .5); st.shadow(0, 0, .5); st.put([0, 0, 0], () => plant(300, { leaves: 6, size: .9, bow: 7 * Math.sin(t * 2.2) })) }
    const x = st.x(mix(3.9, 1.5, walk))
    if (cattle) { st.shadow(x, -.2, .4); st.put([x, 0, -.2], () => dad({ ...alive(t, 1), face: [-9, 3], mouth: 1.2, arm: [1, 1.5, 1.5], ...(going ? { feet: strideFeet(t, 2.3, 140, 48, -1) } : {}) })) }
    else { const f = going ? bounce(t, .34, .16) : { y: 0, sx: 1, sy: 1 }; st.shadow(x, -.2, .42, f.y); st.figure('tecnico', [x, f.y, -.2], 1.5, { sx: f.sx, sy: f.sy }) }
    st.put([x - .42, .72, -.45], () => clipboard(0))
    const [mx, mz] = st.squeeze < .75 ? [-.35, -1.6] : [st.x(-1.45), -.3]; st.shadow(mx, mz, .4); st.figure('yo', [mx, bounce(t, .42, .2).y, mz], st.squeeze < .75 ? .95 : 1.15)
    st.shadow(st.x(-2.4), .35, .4); st.put([st.x(-2.4), 0, .35], () => mom({ ...alive(t, 3), face: [8, 3], mouth: 1.2 }))
  })
  st.vignette(.34)
}

/** La revisión de cerca: la lupa enseña lo que no se ve a simple vista. */
function check(st: Stage, t: number, rich: number, cattle: boolean) {
  const b = t - LOOK, u = smooth(b / (END - LOOK)), open = pop(t, LOOK + .15, 2.2, .4), checks = Math.floor(clamp((b - .55) / 1.15) * 3.99)
  st.look({ at: [mix(.15, 0, u), 1.05, -.2], yaw: mix(-.34, -.06, u), el: mix(.16, .06, u), dist: mix(4.3, 3.9, u), w: mix(4.4, 4, u), h: mix(2.9, 2.65, u) })
  st.frame(() => {
    land(st, t, rich, cattle)
    const eye: [number, number, number] = cattle ? [st.x(.5), st.squeeze < .75 ? 2.05 : 1.45, -.45] : [st.x(.12), .72, -.55]
    if (cattle) { st.shadow(st.x(-.55), .1, .5); st.figure('res', [st.x(-.55), 0, .1], 1.75, { rot: .03 * Math.sin(t * 3) }) }
    else { st.spot('#7F5230', 0, 0, .6); st.shadow(0, .05, .5); st.put([0, 0, .05], () => plant(330, { leaves: 6, size: .9, bow: 5 * Math.sin(t * 2.2) })) }
    if (open > 0) st.put(eye, () => place(0, 0, Math.min(1.12, open) * (cattle ? .9 : .95), .05 * Math.sin(t * 3), () => lens(cattle, t)))
    const x = st.x(cattle ? 1.45 : 1.4)
    if (cattle) { st.shadow(x, -.1, .4); st.put([x, 0, -.1], () => dad({ ...alive(t, 1), face: [-9, 4], head: -.06, mouth: 1.3, arm: [1, 1.55, 1.55] })) }
    else { st.shadow(x, -.1, .42); st.figure('tecnico', [x, 0, -.1], 1.5, { rot: -.07 * smooth(b / .5) }) }
    st.put([x - .46, .62, -.5], () => clipboard(checks))
    const glad = bounce(t, .42, b > 1.6 ? .3 : .06)
    const [mx, mz] = st.squeeze < .75 ? [-.36, -1.5] : [st.x(-1.5), -.5]; st.shadow(mx, mz, .38, glad.y); st.figure('yo', [mx, glad.y, mz], st.squeeze < .75 ? .9 : 1.1, { sx: glad.sx, sy: glad.sy })
    for (let i = 0; i < 6; i++) { const v = (b - 1.7 - i * .06) / .7; if (v > 0 && v < 1) st.put([x - .46 + Math.cos(i) * v * .6, .75 + Math.sin(i * 1.9) * v * .6, -.55], () => spark(0, 0, 20 * Math.sin(Math.PI * v), '#FFF3B8')) }
  })
  st.vignette(.38)
}

export function servicio(d: SceneData, cattle: boolean): Scene {
  const calf = mascot(d.token, 'ternera')
  return {
    length: END,
    figures: [
      { name: 'yo', token: d.token, mood: t => t > LOOK + 1.6 ? 'party' : 'turn' },
      ...(cattle ? [{ name: 'res', token: calf, mood: () => 'party' as const }] : [{ name: 'tecnico', token: mascot(d.token, 'ternero'), mood: () => 'turn' as const }]),
    ],
    captions: [
      { from: .15, line: cattle ? 'Servicio BFA Ganadero: primero se revisa el hato.' : 'Servicio BFA Agrícola: primero se revisa la milpa.' },
      { from: LOOK + .3, line: cattle ? 'Animal sano, inversión cuidada.' : 'La raíz cuenta cómo está la tierra.', rule: 'Antes de invertir, pregunto.' },
    ],
    cues: [{ at: .1, sound: 'step' }, { at: LOOK + .15, sound: 'card' }, { at: LOOK + 1.7, sound: 'buy' }],
    paint: (st, t, rich) => t < LOOK ? arrive(st, t, rich, cattle) : check(st, t, rich, cattle),
  }
}
