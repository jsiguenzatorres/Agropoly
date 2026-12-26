// Imprevistos: se vara el tractor y la alcancía llega corriendo. La alcancía es tan gorda como la reserva de quien juega.
import { clamp, mix, noise, smooth } from '../intro/motion'
import { oval } from '../intro/pen'
import { bounce, during, fade, leap, pop, shake, strideFeet, swing } from './moves'
import { airborne, alive, CHEER, cloudPuff, coin, corn, dad, kid, pig, place, rect, spark, tractor, wrench } from './props'
import { grass, HOURS, type Stage } from './stage'
import type { Scene, SceneData } from './types'

const LIGHT = HOURS.tarde
const BANG = .95, PIG = 1.5, HELP = 2.7, FIXED = 3.75, PAY = 3.05
const SIZE = 1.7

/** Avanza parejo y frena de golpe al vararse. */
const drive = (t: number) => t < BANG ? 5.2 * (t - BANG) : .42 * (1 - Math.exp(-(t - BANG) * 6))

function crops(st: Stage, t: number, middle: number) {
  for (let i = -9; i <= 9; i++) for (let r = 0; r < 3; r++) {
    const x = Math.round(middle) + i * .95 + noise(i + r * 31) * .4
    corn(st, x, 1.9 + r * 1.3, 1.7 + .35 * noise(i * 3 + r), { lean: .05 * Math.sin(t * 1.5 + x) })
  }
}
function driver(t: number) {
  const jolt = shake(t, BANG, 3.4, 4)
  place(-48, -60, 1, 0, () => dad({ ...alive(t, 1), size: .1, lean: .03 + .16 * jolt, head: .16 * jolt, mouth: t < BANG ? 1.1 : .2, eye: t < BANG ? 1 : 1.25, face: [8, t < BANG ? -2 : 3], hatY: -70 * Math.max(0, leap(t, BANG, .7, 1)), hat: .3 * jolt, arm: [1.1, 1.75, 1.6], grip: [560, 1130] }))
}
function smoke(st: Stage, t: number, x: number, z: number, from: number, to: number) {
  for (let i = 0; i < 16; i++) {
    const age = t - from - i * .13
    if (age < 0 || from + i * .13 > to) continue
    const u = age / 1.7
    if (u < 1) st.put([x + .12 * Math.sin(i * 2) + .5 * u, 1.9 + 2.3 * u, z - .02], () => cloudPuff(17 + 46 * u, i % 2 ? '#59626E' : '#77818B'), { alpha: .8 * (1 - u) ** 1.2 })
  }
}

function breakdown(st: Stage, t: number, rich: number) {
  const x = drive(t), hit = fade(t, BANG, BANG + .22)
  st.look({ at: [mix(x + .5, x + .15, hit) / st.squeeze, mix(1.15, 1.25, hit), 0], yaw: mix(-.5, -.12, smooth(t / PIG)), el: mix(.02, .07, hit), dist: mix(5.4, 4.2, hit), w: mix(5.4, 3.9, hit) / st.squeeze ** .3, h: mix(3, 2.5, hit), roll: .07 * hit * Math.cos((t - BANG) * 5) }, [shake(t, BANG, 13, 7) * 13, shake(t, BANG, 11, 7) * 16])
  st.frame(() => {
    st.sky(LIGHT, t, { sun: [-.35, .16], rays: rich }); st.ground(LIGHT, { from: 1.2 }); st.strip('#B98A4E', x - 30, x + 30, -.75, .75, .01); st.strip('#A87A42', x - 30, x + 30, -.42, -.2, .012); grass(st, 30, 7, '#8FA02E', t, 0)
    crops(st, t, x)
    for (let i = -4; i < 6; i++) corn(st, i * 2.6 - 3 + noise(i + 5) * .9, -2.9 - .4 * noise(i), .75)
    const y = t < BANG ? .018 * Math.abs(Math.sin(t * 26)) : 0, sag = pop(t, BANG, 2.4, .3)
    st.shadow(x, 0, 1.35); st.put([x, y, 0], () => tractor(x * 2.2, sag, SIZE, () => driver(t)))
    if (t < BANG) for (let i = 0; i < 7; i++) { const u = (t * 2.4 + i / 7) % 1; st.put([x - 1 - u * 1.4, .1 + .35 * u, .05], () => cloudPuff(10 + 26 * u, '#D9B98A'), { alpha: .6 * (1 - u) }) }
    if (t > BANG) {
      const b = t - BANG
      if (b < .3) st.put([x + .95, 1.35, -.1], () => { for (const [r, c] of [[1, '#FF9A3C'], [.68, '#FFD04A'], [.36, '#FFF6D0']] as const) spark(0, 0, 190 * r * Math.sin(Math.PI * Math.min(1, b / .3)), c, b * 3) })
      for (let i = 0; i < 9; i++) {   // tuercas que saltan hacia la cámara
        const vx = (noise(i) - .42) * 4.2, vy = 3 + 2.4 * noise(i + 9), vz = -2.2 - 3.4 * noise(i + 4), q = 1.3 + vy * b - 7.5 * b * b
        if (q > 0) st.put([x + .8 + vx * b, q, vz * b], () => place(0, 0, 1, b * (6 + 9 * noise(i + 2)), () => { rect('#D8DDE2', -10, -9, 20, 18, 5); oval('#6B7680', 0, 0, 4.5, 4.5) }))
      }
    }
    smoke(st, t, x + .75, 0, BANG, 9)
    // En el celular va junto a la llanta, para que quepa
    const f = bounce(t, .36, .3), [fx, fz] = st.squeeze < .75 ? [x - .42, -1.15] : [x - 2.1, -.5]
    st.shadow(fx, fz, .35, f.y); st.figure('yo', [fx, f.y + .5 * leap(t, BANG + .05, .4, 1), fz], 1.05, { sx: f.sx, sy: f.sy, rot: .08 })
  })
  st.vignette(.4)
}

function gallop(st: Stage, t: number, rich: number, fat: number) {
  const u = (t - PIG) / (HELP - PIG), from = st.squeeze < .75 ? -1.2 : -3.4, x = mix(from, .85, u ** .85), z = mix(7.6, -1.15, u ** .8), run = t * 15
  st.look({ at: [mix(-.7, .2, u), mix(.72, .62, u), 0], yaw: mix(.3, .05, u), el: -.09, dist: 4.1, w: 3.7 / st.squeeze ** .2, h: 2.35, roll: mix(-.09, .05, u) }, [0, Math.abs(Math.sin(run)) * mix(1, 9, u ** 2)])
  st.frame(() => {
    st.sky(LIGHT, t, { sun: [-.12, .13], rays: rich }); st.ground(LIGHT); grass(st, 44, 4, '#8FA02E', t, 1.5)
    for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1; corn(st, s * (2.3 + noise(i) * 1.4) * Math.max(.7, st.squeeze) - 1, -1.2 + i * .42, 1.75 + .3 * noise(i + 3), { lean: .05 * Math.sin(t * 2 + i) }) }
    for (let i = 0; i < 12; i++) {   // polvareda
      const a = t - i * .055, v = (a - PIG) / (HELP - PIG), age = i * .055 / .66
      if (v > 0) st.put([st.x(mix(from, .85, v ** .85)) - .35, .08 + .4 * age, mix(7.6, -1.15, v ** .8) + .1], () => cloudPuff(13 + 34 * age, '#DDBB86'), { alpha: .65 * (1 - age) })
    }
    const s = swing(t, 2.7)
    st.shadow(st.x(x), z, .5); st.put([st.x(x), 0, z], () => pig(fat, { run, size: 1.15 }))
    for (let i = 0; i < 4; i++) { const q = (t * 2.2 + i / 4) % 1; st.put([st.x(x) - .25 * q, 1 + .75 * q * (1 - q) * 4, z - .02], () => coin(0, 0, 11, t * 9 + i), { alpha: 1 - q * .6 }) }
    st.put([st.x(x - 1.35), 0, z + 1.5], () => kid({ ...alive(t, 2), flip: true, y: -8 * Math.abs(s), lean: -.16, mouth: 1.2, feet: strideFeet(t, 2.7, 165, 66, -1), armL: [-.5 - .8 * s, -1.6, -1.6], armR: [2.3 + .2 * s, 2.7, 2.7] }))
    const f = bounce(t, .32, .42); st.figure('yo', [st.x(x - 2.1), f.y, z + .9], 1.05, { sx: f.sx, sy: f.sy, rot: .1 })
  })
  st.vignette(.42)
}

function rescue(st: Stage, t: number, rich: number, fat: number) {
  const u = clamp((t - HELP) / 1.9), e = smooth(u), left = mix(fat, fat * .55, fade(t, PAY, FIXED)), ok = pop(t, FIXED, 2.6, .35)
  st.look({ at: [mix(.5, .25, e), mix(.95, 1.15, e), 0], yaw: mix(.42, -.16, e), el: mix(.5, .13, e), dist: mix(8.4, 6.2, e), w: mix(6.6, 5.7, e) / st.squeeze ** .25, h: mix(3.9, 3.05, e), roll: mix(.05, 0, e) }, [0, shake(t, FIXED, 9, 8) * 6])
  st.frame(() => {
    st.sky(LIGHT, t, { sun: [-.12, .2], rays: rich }); st.ground(LIGHT, { from: 1.4 }); st.strip('#B98A4E', -40, 40, -.75, .75, .01); grass(st, 34, 5, '#8FA02E', t, 0); crops(st, t, 0)
    const tx = st.x(-1.15), up = .16 * leap(t, FIXED, .4, 1)
    st.shadow(tx, 0, 1.35, up); st.put([tx, up, 0], () => tractor(2, 1 - ok, SIZE)); smoke(st, t, tx + .75, 0, BANG, FIXED - .3)
    for (let i = 0; i < 9; i++) {   // las monedas van de la alcancía al motor
      const v = (t - PAY - i * .07) / .5
      if (v > 0 && v < 1) st.put([mix(st.x(1.7), tx + .8, v), .95 + 1.25 * 4 * v * (1 - v) * .8 + .25 * v, mix(-.55, -.2, v)], () => coin(0, 0, 15, t * 10 + i))
    }
    const w = during(t, FIXED - .55, FIXED + .15, .12); if (w > 0) st.put([tx + .75, 1.75, -.15], () => place(0, 0, 1.5 * w, Math.sin(t * 22) * .5, wrench))
    for (let i = 0; i < 6; i++) { const v = (t - FIXED - i * .03) / .55; if (v > 0 && v < 1) st.put([tx + .8 + Math.cos(i * 1.05) * v * 1.1, 1.5 + Math.sin(i * 1.05) * v * .9, -.2], () => spark(0, 0, 30 * Math.sin(Math.PI * v))) }
    const joy = t > FIXED ? 330 * leap(t, FIXED + .08, .44, .5) : 0, glad = pop(t, FIXED, 2.6, .5)
    st.shadow(st.x(.55), .1, .45); st.put([st.x(.55), 0, .1], () => dad({ ...alive(t, 1), flip: true, y: -joy, feet: airborne(-80, 82, joy), face: [8, mix(4, -4, glad)], head: mix(.12, -.05, glad), mouth: mix(.3, 1.45, clamp(glad)), arm: [mix(.5, 2.2, glad), mix(2.5, 2.75, glad), 2.85], grip: [262, 1290], hatY: -joy * .1 }))
    const tip = -.3 * during(t, PAY - .1, FIXED - .1, .2); st.shadow(st.x(1.85), -.55, .5); st.put([st.x(1.85), leap(t, HELP + .02, .3, .18), -.55], () => pig(left, { flip: true, tilt: tip + .04 * Math.sin(t * 24) * during(t, PAY, FIXED), size: 1.05 }))
    st.shadow(st.x(2.75), .15, .4); st.put([st.x(2.75), 0, .15], () => kid({ ...alive(t, 2), y: -joy * .9, feet: airborne(-66, 66, joy * .9, -1), face: [-6, -3], mouth: 1.2, ...(t > FIXED ? CHEER : { armL: [-1.1, -1.7, -1.6] }) }))
    const f = t > FIXED ? bounce(t - FIXED, .42, .35) : { y: 0, sx: 1, sy: 1 }; st.shadow(st.x(-2.5), -.75, .36, f.y); st.figure('yo', [st.x(-2.5), f.y, -.75], 1.15, { sx: f.sx, sy: f.sy })
  })
  st.vignette(.36)
}

export function imprevistos(d: SceneData): Scene {
  const fat = clamp(d.balance / 1500, .05, 1), poor = d.balance < 200
  return {
    length: 4.75, brief: HELP, figures: [{ name: 'yo', token: d.token, mood: t => t > FIXED ? 'party' : t > BANG && t < PIG ? 'sad' : 'turn' }],
    captions: [
      { from: BANG + .05, line: '¡Imprevisto! A cualquiera se le vara el tractor.' },
      { from: PIG + .1, line: poor ? 'La alcancía viene flaquita…' : '¡Ahí viene la alcancía!' },
      { from: PAY, line: poor ? 'Alcanzó por poquito.' : 'La reserva pagó el arreglo.', rule: poor ? 'Hoy empiezo a llenar mi reserva.' : 'Para esto era la reserva.' },
    ],
    cues: [{ at: BANG, sound: 'bankruptcy' }, { at: PIG + .2, sound: 'step' }, { at: PAY, sound: 'buy' }, { at: FIXED, sound: 'achievement' }],
    paint: (st, t, rich) => t < PIG ? breakdown(st, t, rich) : t < HELP ? gallop(st, t, rich, fat) : rescue(st, t, rich, fat),
  }
}
