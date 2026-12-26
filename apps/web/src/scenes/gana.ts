// Final de quien gana: la semilla, el camino que recorrió con el BFA y la cosecha.
import { clamp, mix, noise, smooth } from '../intro/motion'
import { g } from '../intro/pen'
import { bounce, fade, pop, shake } from './moves'
import { agency, airborne, alive, CHEER, coin, corn, dad, fork, house, kid, leaf, mom, place, plant, rect, roadSign, sis, spark, tractor, wateringCan } from './props'
import { between, grass, HOURS, type Stage } from './stage'
import type { Scene, SceneArt, SceneData } from './types'

const ROAD = 2.25, HARVEST = 5.15, END = 9
const DROP = .3, LAND = .78, SPROUT = 1.5
const DAWN = HOURS.alba, DAY = HOURS.dia, DUSK = between(HOURS.alba, HOURS.tarde, .22)

/** Primerísimo plano a ras del suelo: la moneda cae, la riegan y brota. */
function seed(st: Stage, t: number, rich: number) {
  const u = smooth(t / ROAD), fall = clamp((t - DROP) / (LAND - DROP)), grown = pop(t, SPROUT, 2.2, .38)
  st.look({ at: [mix(-.05, .1, u), mix(.36, .5, u), 0], yaw: mix(-.45, .22, u), el: mix(.62, .03, smooth(t / 1.5)), dist: mix(2.3, 2.7, u), w: mix(2.1, 2.7, u), h: mix(1.35, 1.75, u) }, [0, shake(t, LAND, 9, 10) * 5])
  st.frame(() => {
    st.sky(DAWN, t, { sun: [.12, mix(.02, .1, u)], rays: rich }); st.ground(DAWN); grass(st, 60, 3.4, '#8FB52C', t, .7, .9)
    for (let i = 0; i < 18; i++) corn(st, st.x((i % 9 - 4) * 1.1 + noise(i) * .4), 5 + Math.floor(i / 9) * 1.5, .7 + .2 * noise(i), { lean: .04 * Math.sin(t * 2 + i) })
    st.spot('#5C3A20', 0, 0, .52); st.spot('#3E2614', 0, 0, .3 * (1 - fade(t, LAND + .1, LAND + .45))); for (let i = 0; i < 12; i++) st.spot('#7A4F2A', Math.cos(i * .55) * .47, Math.sin(i * .55) * .4, .07 + .03 * noise(i))
    const stand = (x: number, z: number, draw: () => void) => { st.shadow(st.x(x), z, .42); st.put([st.x(x), 0, z], draw) }
    stand(1.05, .75, () => kid({ ...alive(t, 2), face: [-7, 9], head: -.2, lean: -.16 * (1 - .6 * grown), mouth: mix(.8, 1.35, clamp(grown)), armL: [mix(-1.15, -.6, fade(t, DROP, LAND)), mix(-1.5, -.9, fade(t, DROP, LAND)), -.9] }))
    stand(2, 1.7, () => mom({ ...alive(t, 3), face: [-7, 5], head: -.06, mouth: 1.2 })); stand(-1.9, 1.9, () => dad({ ...alive(t, 1), face: [9, 7], head: .1, mouth: 1.15 }, fork))
    if (fall < 1) st.put([.04 * Math.sin(t * 6), mix(1.75, .05, fall * fall), 0], () => coin(0, 0, 15, t * 13, .3))
    else st.put([0, .02, .01], () => spark(0, -8, 80 * Math.exp(-(t - LAND) * 5) * Math.min(1, (t - LAND) * 20)))
    const pour = fade(t, 1, 1.15) * (1 - fade(t, 1.6, 1.78)), can = fade(t, .85, 1.1) * (1 - fade(t, 1.65, 1.95))
    if (can > 0) {
      st.put([-.52, mix(1.75, 1.02, can), -.06], () => place(0, 0, .72, .62 * pour, wateringCan))
      if (pour > .1) for (let i = 0; i < 16; i++) { const q = (t * 2.6 + i / 16) % 1; st.put([mix(-.17, .1, q) + (noise(i) - .5) * .2 * q, .98 - .94 * q * q, -.08], () => { g.fillStyle = 'rgba(190,232,250,.9)'; g.beginPath(); g.ellipse(0, 0, 2.6, 6, .25, 0, 7); g.fill() }) }
    }
    if (grown > 0) st.put([0, .02, -.02], () => plant(95 * grown, { leaves: 2, size: .56 * clamp(grown, .01, 1.3), bow: 6 * Math.sin(t * 3) }))
    for (let i = 0; i < 7; i++) { const v = (t - SPROUT - .05 - i * .02) / .6; if (v > 0 && v < 1) st.put([Math.cos(i * .9) * .5 * v, .3 + .55 * v * Math.abs(Math.sin(i * 2)) , -.1], () => spark(0, 0, 13 * Math.sin(Math.PI * v), '#FFF3B8')) }
  })
  st.vignette(.4)
}

/** La cámara vuela por el camino y se levantan los letreros de las agencias de quien ganó. */
function road(st: Stage, t: number, rich: number, signs: string[], art: SceneArt) {
  const u = (t - ROAD) / (HARVEST - ROAD), go = mix(0, 38, u * .75 + .25 * smooth(u)), light = between(DAWN, DAY, smooth(u * 1.4)), wide = Math.max(.62, st.squeeze)
  st.look({ at: [Math.sin(u * 5) * .5, mix(1.05, 2.3, smooth(u)), go], yaw: .11 * Math.sin(u * 6.2), el: mix(.02, .2, smooth(u)), dist: 5, w: 5.8, h: 3.5, roll: -.075 * Math.cos(u * 6.2) })
  st.frame(() => {
    st.sky(light, t, { sun: [0, mix(.09, .2, u)], rays: rich }); st.ground(light, { rows: 1.2, center: 0 })
    st.strip('#A87A42', -1.25 * wide, 1.25 * wide, go - 8, go + 70, .01); st.strip('#C99A5C', -1.1 * wide, 1.1 * wide, go - 8, go + 70, .012); for (const s of [-1, 1]) st.strip('#AD8046', s * .5 * wide - .1, s * .5 * wide + .1, go - 8, go + 70, .014)
    const first = Math.floor((go - 5) / 1.15)
    for (let i = first; i < first + 25; i++) for (const s of [-1, 1]) for (let r = 0; r < 2; r++) corn(st, s * (3.5 + r * 1.2 + noise(i * 2 + r) * .6) * wide, i * 1.15 + noise(i + r) * .4, (1.55 + .4 * noise(i * 3 + r + s)) * mix(.6, 1.15, u), { lean: .05 * Math.sin(t * 2 + i) })
    const rise = (z: number) => pop(t, ROAD + (z - 12) / 38 * (HARVEST - ROAD) - .1, 2.1, .4)
    const side = (z: number, s: number, x: number, draw: () => void, size = 1) => { const p = rise(z); if (z > go - 4.5 && p > .01) { st.shadow(s * x * wide, z, .6 * size); st.put([s * x * wide, 0, z], () => { g.scale(size, size * p); draw() }) } }
    signs.forEach((n, i) => side(5 + i * 39 / Math.max(3, signs.length), i % 2 ? 1 : -1, 1.95, () => roadSign(n), 1.25))
    side(9, 1, 3.2, () => agency(art.logo), 1.9); side(24, -1, 3.2, () => agency(art.logo), 1.9); side(17, -1, 3.3, house, 1.7); side(35, 1, 3.3, house, 1.7); side(29, 1, 2.6, () => tractor(t * 4), 1.2)
    st.put([0, 0, 55], () => plant(1250, { leaves: 9, size: 3.5 }))
    for (let i = 0; i < 26; i++) { const z = go - 4 + (noise(i) * 24 + t * 3) % 24; st.put([(noise(i + 7) - .5) * 7, .6 + 2.8 * noise(i + 3) + .3 * Math.sin(t * 2 + i), z], () => leaf(0, 0, 15, t * 2 + i)) }
    const f = bounce(t, .36, .5); st.shadow(.25 * Math.sin(u * 7), go + 1, .4, f.y); st.figure('yo', [.25 * Math.sin(u * 7), f.y, go + 1], 1.15, { sx: f.sx, sy: f.sy, rot: .06 * Math.cos(u * 6) })
  })
  st.vignette(.3)
}

function harvest(st: Stage, t: number, rich: number) {
  const b = t - HARVEST, u = clamp(b / (END - HARVEST)), e = smooth(u), wide = Math.max(.6, st.squeeze)
  st.look({ at: [0, mix(1.7, 1.75, e), 0], yaw: mix(-.62, .26, e), el: mix(-.13, .13, smooth((b - .7) / 2.6)), dist: mix(6.4, 9.6, e), w: mix(6.4, 8.8, e), h: mix(3.9, 5, e), roll: mix(.05, 0, e) }, [0, shake(b, .05, 8, 7) * 8])
  st.frame(() => {
    st.sky(DUSK, t, { sun: [.1, .22], rays: rich }); st.ground(DUSK, { from: 2.4 }); st.spot('#E9D27A', 0, 0, 3.4 * wide, .3); grass(st, 44, 5, '#A5AD30', t, 0)
    for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, r = 5 + (i % 3) * .8; if (Math.cos(a) > -.35) corn(st, Math.sin(a) * r * wide, Math.cos(a) * r, 1.8 + .4 * noise(i), { lean: .05 * Math.sin(t * 2 + i) }) }
    const tall = 610 * pop(b, -.12, 1.5, .42); st.shadow(0, .9, 1.3); st.put([0, 0, .9], () => plant(Math.max(1, tall), { leaves: 9, coins: 6, size: 1.75 * Math.min(1.1, tall / 610), bow: 14 * Math.sin(t * 1.7), spin: t * 1.6 }))
    const jump = (each: number, high: number, shift: number) => { const q = bounce(b, each, high, shift); return { up: q.y * 150 / .27, low: (1 - q.sy) * 120 } }
    const at3 = (x: number, z: number, up: number, draw: () => void) => { st.shadow(x * wide, z, .45, up * .0018); st.put([x * wide, 0, z], draw) }
    const a = jump(.62, .5, .1), c = jump(.52, .62, .55), k = jump(.5, .66, .3), m = jump(.7, .2, .8)
    at3(-1.75, .05, a.up, () => dad({ ...alive(t, 1), y: a.low - a.up, feet: airborne(-80, 82, a.up), face: [8, -6], mouth: 1.5, arm: [2.2, 2.65 + .15 * Math.sin(t * 9), 2.8], hatY: -a.up * .12, hat: -.1 }, fork))
    at3(-2.75, -.3, c.up, () => sis({ ...alive(t, 4), y: c.low - c.up, feet: airborne(-56, 74, c.up), mouth: 1.45, arm: -.2, load: -22, face: [4, -6] })); at3(1.7, .05, m.up, () => mom({ ...alive(t, 3), y: m.low - m.up, feet: airborne(-42, 92, m.up, -1), mouth: 1.5, face: [-5, -5], head: .06, veg: .05 * Math.sin(t * 8) }))
    at3(2.7, -.3, k.up, () => kid({ ...alive(t, 2), ...CHEER, y: k.low - k.up, feet: airborne(-66, 66, k.up, -1), mouth: 1.45, face: [-4, -6] }))
    st.shadow(0, -1.05, .8); st.put([0, 0, -1.05], () => { rect('#6B4322', -92, -64, 184, 64, 6); for (let i = 0; i < 3; i++) { rect('#A9753F', -98, -66 + i * 22, 196, 18, 4); rect('#C98F4E', -98, -66 + i * 22, 196, 6, 3) } leaf(0, -34, 52) })   // el cajón de la cosecha hace de podio
    const p = bounce(b, .66, .55, .2); st.figure('yo', [0, .42 + p.y, -1.05], 1.45, { sx: p.sx, sy: p.sy })
    if (st.vw > st.vh) for (const s of [-1, 1]) { const q = bounce(b, .6, .4, s * .2); st.shadow(s * 3.7 * wide, -.9, .4, q.y); st.figure(s < 0 ? 'fomento' : 'maicita', [s * 3.7 * wide, q.y, -.9], 1.35) }
    const n = Math.round(mix(34, 95, rich))
    for (let i = 0; i < n; i++) {   // lluvia de hojas y monedas
      const y = 6.2 - ((b * (1 + noise(i + 3)) + noise(i) * 6.4) % 6.4), x = (noise(i + 60) - .5) * 9 + .4 * Math.sin(t * 2 + i), z = (noise(i + 90) - .5) * 7 + .6
      if (y > .05) st.put([x * wide, y, z], () => i % 4 ? leaf(0, 0, 26, t * 2.4 + i) : coin(0, 0, 13, t * 6 + i, i))
    }
    for (let i = 0; i < 5; i++) { const v = (b * .8 + i * .21) % 1; st.put([(noise(i + 5) - .5) * 5 * wide, 2.2 + 2 * noise(i), .5], () => spark(0, 0, 38 * Math.sin(Math.PI * v), 'rgba(255,250,220,.9)', v)) }
  })
  st.vignette(.3)
}

export function gana(d: SceneData, art: SceneArt): Scene {
  const signs = d.agencies.slice(0, 8), bits = [`${d.agencies.length} ${d.agencies.length === 1 ? 'agencia' : 'agencias'}`, d.regions > 0 && `${d.regions} ${d.regions === 1 ? 'región' : 'regiones'}`, d.upgrades > 0 && `${d.upgrades} ${d.upgrades === 1 ? 'mejora' : 'mejoras'}`].filter(Boolean)
  const path = bits.length > 1 ? `${bits.slice(0, -1).join(', ')} y ${bits[bits.length - 1]}` : bits[0]
  return {
    length: END,
    figures: [
      { name: 'yo', token: d.token, mood: t => t > HARVEST ? 'party' : 'turn' },
      ...(d.token === 'ternero' ? [] : [{ name: 'fomento', token: 'ternero' as const, mood: () => 'party' as const }]), ...(d.token === 'ternera' ? [] : [{ name: 'maicita', token: 'ternera' as const, mood: () => 'party' as const }]),
    ],
    captions: [
      { from: .1, line: 'Empezaste con ƒ1,500 y una semilla.' },
      { from: ROAD + .1, line: d.agencies.length ? `El BFA te acompañó: ${path}.` : 'El BFA te acompañó en todo el camino.' },
      { from: HARVEST + .15, title: `¡Ganaste, ${d.name}!`, line: 'Tu trabajo dio fruto, y el BFA creció con vos.' },
    ],
    cues: [{ at: LAND, sound: 'land' }, { at: SPROUT, sound: 'achievement' }, { at: ROAD, sound: 'passGo' }, { at: HARVEST, sound: 'win' }],
    paint: (st, t, rich) => t < ROAD ? seed(st, t, rich) : t < HARVEST ? road(st, t, rich, signs, art) : harvest(st, t, rich),
  }
}
