// Movimiento de las escenas cortas. Todo sale de la hora de la escena, sin guardar estado: cualquier instante
// se puede dibujar solo, y la versión breve puede empezar a la mitad.
import { clamp, smooth } from '../intro/motion'
import type { Foot } from '../intro/puppets'

const PI = Math.PI
/** De 0 a 1 con rebote, como un resorte que se suelta en `at`. */
export function pop(t: number, at: number, speed = 2.2, damp = .42) {
  const u = t - at
  if (u <= 0) return 0
  const w = 2 * PI * speed, d = w * Math.sqrt(1 - damp * damp)
  return 1 - Math.exp(-damp * w * u) * (Math.cos(d * u) + damp * w / d * Math.sin(d * u))
}
/** Vibración que se apaga sola: golpes, frenazos, sustos. */
export const shake = (t: number, at: number, speed = 3, fade = 4) => t <= at ? 0 : Math.exp(-fade * (t - at)) * Math.sin(2 * PI * speed * (t - at))
/** Altura de un salto, y 0 fuera de él. */
export const leap = (t: number, at: number, long: number, high: number) => { const u = (t - at) / long; return u <= 0 || u >= 1 ? 0 : 4 * high * u * (1 - u) }
/** Saltos seguidos: altura y aplastamiento al caer. */
export function bounce(t: number, each: number, high: number, shift = 0) {
  const u = ((t / each + shift) % 1 + 1) % 1, a = clamp((u - .16) / .68), y = 4 * high * a * (1 - a)
  const flat = u < .16 ? Math.sin(PI * u / .16) : u > .84 ? Math.sin(PI * (u - .84) / .16) * .7 : 0
  return { y, sx: 1 + .1 * flat, sy: 1 - .13 * flat, u }
}
export const fade = (t: number, from: number, to: number) => smooth((t - from) / (to - from))
/** Aparece y se va. */
export const during = (t: number, a: number, b: number, edge = .15) => Math.min(fade(t, a, a + edge), 1 - fade(t, b - edge, b))

/** Pies de quien corre o camina en su lugar (el mundo se mueve por debajo). `dir` = hacia dónde mira. */
export function strideFeet(t: number, pace: number, long: number, lift: number, dir: number, away: readonly [number, number] = [0, 0]): Foot[] {
  return [0, .5].map((half, i) => {
    const u = ((t * pace + half) % 1 + 1) % 1
    if (u < .5) return { x: away[i] + dir * long * (.5 - 2 * u), lift: 0, pitch: dir * .5 * clamp((u - .36) / .14), dir }
    const s = (u - .5) * 2
    return { x: away[i] + dir * long * (smooth(s) - .5), lift: lift * Math.sin(PI * s) ** .8, pitch: dir * (.6 * (1 - s) - .3 * Math.sin(PI * clamp((s - .4) / .6))), dir }
  })
}
/** Vaivén de brazos y cuerpo al correr, a compás con los pies. */
export const swing = (t: number, pace: number) => Math.sin(2 * PI * (t * pace + .1))
export const bob = (t: number, pace: number) => Math.abs(Math.sin(2 * PI * t * pace))
