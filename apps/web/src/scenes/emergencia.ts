// Emergencia Climática: llega la tormenta, la hoja del BFA se abre como paraguas y la ficha termina en la banca.
import { clamp, mix, noise, smooth } from '../intro/motion'
import { g } from '../intro/pen'
import { benchFigures, paintBench } from './banca'
import { bounce, fade, pop, shake, strideFeet, swing } from './moves'
import { alive, corn, dad, kid, mom, pig, umbrella } from './props'
import { grass, HOURS, type Stage } from './stage'
import type { Scene, SceneData } from './types'

const STORM = HOURS.tormenta
const RUN = 1.3, BENCH = 3.35, OPEN = 1.62, BOLT = .5

function field(st: Stage, t: number, gust: number) {
  for (let i = 0; i < 46; i++) {
    const row = Math.floor(i / 10), x = (i % 10 - 4.5) * 1.15 + noise(i) * .5 + (row % 2) * .5, z = 1.7 + row * 1.25 + noise(i + 5) * .4
    corn(st, st.x(x) * 1.25, z, 1.8 + .4 * noise(i + 2), { lean: gust * (.8 + .4 * Math.sin(t * 9 + i * 1.7)) })
  }
}
/** Relámpago suave: un solo destello que se apaga despacio. */
const flash = (t: number, at: number) => t < at ? 0 : .42 * Math.exp(-(t - at) * 5)

function running(st: Stage, t: number, rich: number) {
  const u = t / RUN, go = -5.4 + 4.6 * u, pace = 2.5
  st.look({ at: [mix(-3.4, -1.4, u), .95, 0], yaw: mix(-.42, -.24, u), el: -.05, dist: 4.4, w: 5, h: 2.6, roll: mix(.075, .03, u) }, [Math.sin(t * 31) * 2, Math.sin(t * 27) * 2])
  st.frame(() => {
    st.sky(STORM, t, { clouds: 15, drift: .16 }); st.ground(STORM); grass(st, 34, 5, '#5D7E34', t * 3, 0); field(st, t, .34)
    for (let i = 0; i < 9; i++) corn(st, st.x(-7 + i * 1.5 + noise(i) * .6), -2.55 - .5 * noise(i + 3), .62 + .16 * noise(i + 6), { lean: .42 + .1 * Math.sin(t * 10 + i) })
    const s = swing(t, pace), y = -9 * Math.abs(s)
    const runner = (x: number, z: number, draw: () => void) => { st.shadow(st.x(x), z, .42); st.put([st.x(x), 0, z], draw) }
    runner(go - 1.35, .5, () => mom({ ...alive(t, 3), flip: true, y, lean: -.12, mouth: .5, feet: strideFeet(t + .1, pace, 170, 60, -1, [-10, 10]), skirt: -.1 * s, veg: .1 * s, crate: .03 * s, hat: .12 }))
    runner(go - .1, .1, () => dad({ ...alive(t, 1), y, lean: .15, mouth: .4, feet: strideFeet(t, pace, 200, 70, 1, [-10, 12]), arm: [.5 - .9 * s, 1.5 - .8 * s, 1.8 - .8 * s], grip: [260 + 110 * s, 1130 - 40 * s], hat: -.12, hatY: -6 }))
    runner(go + 1.15, -.25, () => kid({ ...alive(t, 2), flip: true, y, lean: -.18, mouth: .5, feet: strideFeet(t + .2, pace * 1.1, 160, 70, -1), armL: [-.4 - .8 * s, -1.5 - .5 * s, -1.4], armR: [.4 - .8 * s, 1.5 - .5 * s, 1.4], hat: .1 }))
    const b = bounce(t, .34, .42); st.shadow(st.x(go + 2.3), -.6, .4, b.y); st.figure('yo', [st.x(go + 2.3), b.y, -.6], 1.1, { sx: b.sx, sy: b.sy, rot: .1 })
  })
  st.rain(t, .5 * rich + .3, -.6); st.veil('#EAF2FF', flash(t, BOLT)); st.vignette(.6)
}

function shelter(st: Stage, t: number, rich: number) {
  const u = (t - RUN) / (BENCH - RUN), o = pop(t, OPEN, 1.7, .4), gust = .2 * Math.sin(t * 7) * (1 - .5 * o)
  st.look({ at: [0, 1.42, 0], yaw: mix(.52, -.2, smooth(u)), el: mix(-.2, -.12, u), dist: mix(5.9, 5, u), w: mix(6.2, 5.3, u), h: mix(3.9, 3.35, u), roll: mix(-.06, .015, smooth(u)) }, [0, shake(t, OPEN + .08, 10, 9) * 9])
  st.frame(() => {
    st.sky(STORM, t, { clouds: 15, drift: .1 }); st.ground(STORM); st.spot('#C9D8A0', 0, 0, st.x(2.5), .22 * fade(t, OPEN, OPEN + .4)); grass(st, 30, 4, '#5D7E34', t * 2, 0); field(st, t, .26)
    const jump = pop(t, OPEN, 2.4, .5), low = 1 - jump
    st.shadow(0, 0, .5)
    st.put([0, 0, 0], () => dad({ ...alive(t, 1), y: 16 * low, lean: -.02 + .03 * gust, head: -.06, face: [-3, -7], mouth: mix(.4, 1.15, clamp(jump)), grip: [mix(230, 178, jump), mix(1120, 950, jump)], arm: [.5, 1.2, 1.3], hat: .04 * gust }, () => {
      g.lineCap = 'round'; for (const [c, w, x] of [['#5E8C2A', 34, 0], ['#8CC03C', 12, -7]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, 170); g.lineTo(x, -mix(180, 540, jump)); g.stroke() }
    }))
    st.put([-.42, mix(1.62, 2.5, jump), 0], () => umbrella(800 * Math.max(.62, st.squeeze), o, Math.sin(t * 8) + 4 * shake(t, OPEN, 3, 3)), { bias: -.05 })
    const near = (x: number, z: number, s: number, draw: () => void) => { const h = Math.max(0, 1 - fade(t, RUN + .1, OPEN + .3)); st.shadow(st.x(x), z, .4); st.put([st.x(x * (1 + h * .7)), 0, z], draw, { lean: .02 * gust * s }) }
    near(-1.15, -.15, 1, () => kid({ ...alive(t, 2), flip: true, face: [-4, -7], head: -.08, mouth: mix(.4, 1.2, clamp(jump)), armL: [-.5, -1.5, -1.7], armR: [.4, .6, .5] }))
    near(1.12, -.1, -1, () => mom({ ...alive(t, 3), face: [-5, -6], head: .06, mouth: mix(.4, 1.15, clamp(jump)), skirt: .1 * gust, veg: .1 * gust }))
    near(2.15, -.35, -1, () => pig(.6, { flip: true, size: .82, tilt: .05 * Math.sin(t * 14) * (1 - clamp(jump)) }))
    const b = bounce(t - RUN, .36, .4 * (1 - fade(t, 2, 2.3))), x = mix(-3.6, -2.05, smooth((t - RUN) / .75)); st.shadow(st.x(x), -.6, .4, b.y); st.figure('yo', [st.x(x), b.y, -.6], 1.15, { sx: b.sx, sy: b.sy })
    if (rich > .3) for (let i = 0; i < 16; i++) {   // gotas que rebotan en la hoja
      const q = (t * 2.6 + noise(i)) % 1, a = (noise(i + Math.floor(t * 2.6 + noise(i)) * 7) - .5) * 1.9
      st.put([a * 2.1 * Math.max(.62, st.squeeze) + a * q * .3, 2.92 - a * a * .62 + .3 * q * (1 - q) * 4, -.05], () => { g.fillStyle = `rgba(222,238,248,${.8 * (1 - q) * clamp(o)})`; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill() }, { bias: -.2 })
    }
  })
  st.rain(t, .8 * rich + .25, -.35); st.veil('#EAF2FF', flash(t, 2.45) * .7); st.vignette(.5)
}

export function emergencia(d: SceneData): Scene {
  return {
    length: BENCH + 2.35, brief: BENCH, figures: benchFigures(d, BENCH),
    captions: [
      { from: .15, line: '¡Viene la tormenta!' },
      { from: OPEN, line: '¡Todos bajo la hoja!', rule: 'Aseguro lo que no podría volver a pagar.' },
      { from: BENCH + .1, line: 'Te toca la banca.', rule: 'Mirá cómo juegan y planeá tu próxima siembra.' },
    ],
    cues: [{ at: BOLT, sound: 'jail' }, { at: OPEN, sound: 'card' }, { at: BENCH + .42, sound: 'land' }],
    paint: (st, t, rich) => t < RUN ? running(st, t, rich) : t < BENCH ? shelter(st, t, rich) : paintBench(st, t - BENCH, rich, d, 0, true),
  }
}
