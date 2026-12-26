// Final de quien no gana: la mala cosecha, el respaldo del BFA que devuelve el color al campo y el nuevo brote.
// Dos versiones: quien quebró ve su campo seco; quien solo quedó atrás ve su finca en pie.
import { clamp, mix, noise, smooth } from '../intro/motion'
import { L } from '../intro/pen'
import { bounce, fade, pop, shake } from './moves'
import { alive, corn, dad, fork, house, kid, leaf, mom, pig, plant, roadSign, sack, sis, spark } from './props'
import { between, grass, HOURS, type Stage } from './stage'
import type { Scene, SceneData } from './types'

const BACKING = 2.35, NEW = 5.35, END = 8.9, SPROUT = NEW + .35
const cracks = (st: Stage, alpha: number) => { for (let i = 0; i < 26; i++) st.put([(noise(i) - .5) * 9 * st.squeeze, .01, (noise(i + 40) - .5) * 7], () => L('rgba(74,48,24,.55)', 3, 'M-30 0L-8 5L6 -3L30 3M-8 5L-14 12M6 -3L14 -9'), { alpha }) }

/** Alguien solo, chiquito en un campo grande, visto desde lo alto; la cámara baja hasta quedar a su lado. */
function low(st: Stage, t: number, rich: number, d: SceneData) {
  const u = smooth(t / BACKING), broke = d.bankrupt, h = broke ? HOURS.seco : HOURS.tarde
  st.look({ at: [0, mix(.5, .95, u), 0], yaw: mix(.5, -.06, u), el: mix(broke ? .95 : .5, .1, u), dist: mix(12, 5.6, u), w: mix(9, 4.9, u), h: mix(5.6, 2.9, u) })
  st.frame(() => {
    st.sky(h, t, { sun: [.35, .16], rays: rich * (broke ? 0 : 1) }); st.ground(h)
    if (broke) cracks(st, 1); else grass(st, 40, 5, '#A5AD30', t, 0)
    for (let i = 0; i < 52; i++) { const x = (i % 13 - 6) * 1.05 + noise(i) * .5, z = 2 + Math.floor(i / 13) * 1.35 + noise(i + 8) * .4; if (!broke || noise(i + 20) > .35) corn(st, st.x(x), z, broke ? 1.25 + .35 * noise(i) : 1.35 + .3 * noise(i), { kind: broke ? 'seca' : 'verde', lean: (broke ? .16 : .03) + .05 * Math.sin(t * 1.3 + i) }) }
    if (!broke) { st.put([st.x(-3.6), 0, 1.6], house); d.agencies.slice(0, 2).forEach((n, i) => { const p = [st.x([2.7, -2.1][i]), 0, [1.1, .8][i]] as const; st.shadow(p[0], p[2], .5); st.put(p, () => roadSign(n)) }) }
    if (broke) for (let i = 0; i < 14; i++) { const x = ((noise(i) * 9 + t * 1.5) % 9) - 4.5; st.put([x, .25 + 1.6 * noise(i + 5) + .2 * Math.sin(t * 3 + i), (noise(i + 9) - .5) * 5], () => leaf(0, 0, 17, t * 3 + i), { alpha: .7 }) }
    st.shadow(st.x(.55), .1, .45); st.put([st.x(.55), 0, .1], () => dad({ ...alive(t, 1), flip: true, head: mix(.3, .2, u), lean: .06, mouth: broke ? .12 : .6, eye: .62, face: [7, 10], y: 8, arm: [.08, .05, .05] }, fork))
    if (!broke) { st.shadow(st.x(1.6), -.1, .4); st.put([st.x(1.6), 0, -.1], () => kid({ ...alive(t, 2), face: [-7, 3], mouth: .7 })) }
    st.shadow(st.x(-1.6), -.2, .35); st.put([st.x(-1.6), 0, -.2], () => pig(broke ? .02 : clamp(d.balance / 1500, .08, .8), { sad: broke, size: .85 }))
    st.shadow(st.x(-.5), -.35, .38); st.figure('yo', [st.x(-.5), 0, -.35], 1.15, { rot: .04 * Math.sin(t * 2) })
  })
  st.veil(h.near, h.shade * .4); st.vignette(.46)
}

/** Don Fomento y Maicita llegan a contraluz con la semilla, y a su paso vuelve el color. */
function backing(st: Stage, t: number, rich: number, d: SceneData) {
  const b = t - BACKING, u = clamp(b / (NEW - BACKING)), from = d.bankrupt ? HOURS.seco : HOURS.tarde, light = between(from, HOURS.alba, fade(b, .3, 2.1))
  const z = mix(9.5, .4, smooth(b / 1.75)), R = b < .25 ? 0 : 15 * smooth((b - .25) / 2.3), drop = pop(b, 1.8, 2.2, .4)
  st.look({ at: [0, mix(.95, 1.1, u), mix(2.4, .2, smooth(u))], yaw: mix(-.3, .16, smooth(u)), el: mix(-.07, .12, smooth(u)), dist: mix(5.2, 6.4, u), w: mix(4.9, 5.7, u) / st.squeeze ** .3, h: mix(2.8, 3.25, u), roll: mix(-.03, 0, u) }, [0, shake(b, 1.86, 9, 9) * 6])
  st.frame(() => {
    st.sky(light, t, { sun: [0, mix(.03, .15, smooth(u))], rays: rich * fade(b, .1, 1) }); st.ground(between(from, HOURS.alba, fade(b, 1.2, 2.6)))
    if (d.bankrupt) cracks(st, 1 - fade(b, .7, 1.6))
    if (R > .1) st.spot('#8DBB3B', 0, z + .6, R * .62, .6 * (1 - fade(b, 1.7, 2.8))); grass(st, 40, 4.5, d.bankrupt && b < 1 ? '#B08E52' : '#8FB52C', t, 1)
    for (let i = 0; i < 80; i++) {   // al paso de la semilla, lo seco reverdece
      const s = i % 2 ? 1 : -1, x = s * (1.55 + (i % 5) * .85 + noise(i) * .5) * Math.max(.62, st.squeeze), q = -1.4 + Math.floor(i / 5) * .72 + noise(i + 7) * .3, near = Math.hypot(x, q - z), k = clamp((R * 1.05 - near) / 1.1), up = pop(k, 0, .8, .42), w = .06 * Math.sin(t * 2 + i) + .35 * k * (1 - k)
      if (st.squeeze < .75 && q < .4) continue   // en vertical, nada delante de las mascotas
      if (k < 1) corn(st, x, q, d.bankrupt ? 1.25 + .3 * noise(i + 3) : 1.2 + .2 * noise(i + 3), { kind: d.bankrupt ? 'seca' : 'verde', lean: w, alpha: 1 - k })
      if (k > 0) corn(st, x, q, (1.75 + .4 * noise(i + 3)) * mix(d.bankrupt ? .35 : .7, 1, Math.min(1.1, up)), { lean: w, alpha: Math.min(1, k * 2.5) })
    }
    for (let i = 0; i < 34; i++) { const a = noise(i) * Math.PI * 2, r = R * .55 * (.8 + .3 * noise(i + 5)); if (R > 1) st.put([Math.sin(a) * r * .5, .3 + 1.9 * noise(i + 2) * fade(b, .3, 1.4), z + Math.cos(a) * r * .5], () => leaf(0, 0, 20, t * 3 + i), { alpha: 1 - fade(b, 2.2, 3) * .6 }) }
    const walks = b < 1.75, f = walks ? bounce(b, .35, .1) : { y: 0, sx: 1, sy: 1 }, m = walks ? bounce(b, .35, .1, .5) : { y: 0, sx: 1, sy: 1 }, gap = .84 + .25 * clamp(drop), aside = st.squeeze < .75 ? -1.62 : -2.05 * st.squeeze
    st.shadow(-gap, z, .42, f.y); st.shadow(gap, z, .42, m.y)
    st.figure('fomento', [-gap, f.y, z], 1.65, { sx: f.sx, sy: f.sy }); st.figure('maicita', [gap, m.y, z], 1.55, { sx: m.sx, sy: m.sy })
    const carry = walks ? .22 + .5 * (f.y + m.y) : .22 * (1 - clamp(drop)); st.shadow(0, z + .1, .5); st.put([0, Math.max(0, carry), z + .1], () => sack({ size: 1.35 * (walks ? 1 : 1 + .1 * shake(b, 1.86, 3, 6)) }))
    for (let i = 0; i < 6; i++) { const v = (b - 1.86 - i * .05) / .9; if (v > 0 && v < 1) st.put([(noise(i) - .5) * 1.5, .4 + 1.4 * v * noise(i + 3), z - .1], () => spark(0, 0, 30 * Math.sin(Math.PI * v), '#FFF3B8')) }
    const own = b > 1.9 ? bounce(b, .45, .3).y : 0; st.shadow(aside, -.3, .38, own); st.figure('yo', [aside, own, -.3], 1.15)
  })
  st.veil(from.near, from.shade * .3 * (1 - u)); st.vignette(.44)
}

function sprout(st: Stage, t: number, rich: number) {
  const b = t - NEW, e = smooth((b - .55) / 2.2), wide = Math.max(.62, st.squeeze), up = pop(t, SPROUT, 1.9, .38)
  st.look({ at: [0, mix(.42, 1.35, e), 0], yaw: mix(.5, -.24, smooth(b / 3.2)), el: mix(.3, .2, e), dist: mix(2.4, 8.2, e), w: mix(2.4, 8.2, e), h: mix(1.55, 4.3, e) }, [0, shake(t, SPROUT, 10, 10) * 4])
  st.frame(() => {
    st.sky(HOURS.alba, t, { sun: [-.12, .17], rays: rich }); st.ground(HOURS.alba); grass(st, 60, 4, '#8FB52C', t, .2, .9)
    for (let i = 0; i < 48; i++) { const a = (i / 48 - .5) * 4.2, r = 4.8 + (i % 3) * .9; corn(st, Math.sin(a) * r * wide, Math.cos(a) * r, 1.35 + .4 * noise(i), { lean: .05 * Math.sin(t * 2 + i) }) }
    st.spot('#5C3A20', 0, 0, .55); for (let i = 0; i < 12; i++) st.spot('#7A4F2A', Math.cos(i * .55) * .5, Math.sin(i * .55) * .42, .07 + .03 * noise(i))
    if (up > 0) st.put([0, .02, 0], () => plant(150 * up, { leaves: 2, size: .92 * clamp(up, .01, 1.3), bow: 8 * Math.sin(t * 2.4) }))
    for (let i = 0; i < 10; i++) { const v = (t - SPROUT - i * .02) / .7; if (v > 0 && v < 1) st.put([Math.cos(i * .63) * .8 * v, .35 + .8 * v * Math.abs(Math.sin(i * 1.7)), -.1], () => spark(0, 0, 17 * Math.sin(Math.PI * v), '#FFF3B8')) }
    const at = (x: number, z: number, draw: () => void) => { st.shadow(x * wide, z, .45); st.put([x * wide, 0, z], draw) }, glad = 1.2 + .15 * Math.sin(t * 3)
    at(-1.95, .7, () => dad({ ...alive(t, 1), face: [9, 7], head: .12, mouth: glad, arm: [.9, 1.3, 1.1] }, fork)); at(-2.8, .5, () => sis({ ...alive(t, 4), face: [6, 8], head: .14, mouth: glad }))
    at(1.05, .95, () => kid({ ...alive(t, 2), face: [-7, 9], head: -.14, mouth: glad, armL: [-.7, -1.25, -1.1] })); at(1.95, .7, () => mom({ ...alive(t, 3), face: [-7, 6], head: -.08, mouth: glad }))
    const p = bounce(b, .55, .4); st.shadow(-1.1 * wide, .3, .4, p.y); st.figure('yo', [-1.1 * wide, p.y, .3], 1.2, { sx: p.sx, sy: p.sy })
    st.shadow(2.95 * wide, .35, .42); st.figure('fomento', [2.95 * wide, 0, .35], 1.5); st.shadow(-3.65 * wide, .2, .42); st.figure('maicita', [-3.65 * wide, 0, .2], 1.42)
    for (let i = 0; i < 26; i++) { const y = 4.6 - ((b * .7 + noise(i) * 5) % 5); if (y > .1) st.put([(noise(i + 60) - .5) * 9 * wide, y, (noise(i + 90) - .5) * 6 + 1], () => leaf(0, 0, 20, t * 2 + i), { alpha: .9 }) }
  })
  st.vignette(.3)
}

export function apoyo(d: SceneData): Scene {
  const n = d.agencies.length, stands = n ? `Tu finca sigue en pie: ${n} ${n === 1 ? 'agencia' : 'agencias'}.` : 'Tu finca sigue en pie.'
  return {
    length: END,
    figures: [
      { name: 'yo', token: d.token, mood: t => t < BACKING + 1.8 ? 'sad' : 'party' },
      { name: 'fomento', token: 'ternero', mood: t => t < NEW ? 'turn' : 'party' }, { name: 'maicita', token: 'ternera', mood: t => t < NEW ? 'turn' : 'party' },
    ],
    captions: [
      { from: .1, line: d.bankrupt ? 'Esta cosecha no se dio. A cualquiera le pasa.' : d.winnerName ? `Esta vez ganó ${d.winnerName}. ${stands}` : stands },
      { from: BACKING + .5, line: 'No empezás de cero:', rule: 'en el juego, el BFA respalda tu próxima siembra.' },
      { from: SPROUT + .5, title: 'Tu próxima cosecha', line: 'Tu semilla ya brotó y te espera en la próxima partida.' },
    ],
    cues: [{ at: .1, sound: 'land' }, { at: BACKING + 1.86, sound: 'land' }, { at: SPROUT, sound: 'achievement' }, { at: SPROUT + .9, sound: 'passGo' }],
    paint: (st, t, rich) => t < BACKING ? low(st, t, rich, d) : t < NEW ? backing(st, t, rich, d) : sprout(st, t, rich),
  }
}
