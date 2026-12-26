// Movimiento de la introducción: resortes, inercia y pasos calculados una sola vez al empezar.
// Cada pista guarda su valor para todo el recorrido, así cualquier instante se dibuja igual siempre.

export const START = -3
export const END = 15.2
const DT = 1 / 120
const N = Math.ceil((END + .3 - START) / DT)
const PI = Math.PI

export type Track = Float32Array
export type Fn = (t: number) => number

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export const smooth = (u: number) => { const v = clamp(u); return v * v * (3 - 2 * v) }
/** Avance 0→1 entre dos instantes, con salida y llegada suaves. */
export const ramp = (t: number, from: number, to: number) => smooth((t - from) / (to - from))
export const noise = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

export const track = (f: Fn): Track => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = f(START + i * DT); return a }
export const at = (a: Track, t: number) => { const u = clamp((t - START) / DT, 0, N - 2), i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i) }
/** Valor que cambia de golpe en cada instante indicado; se usa como meta de un resorte. */
export const keys = (k: readonly (readonly [number, number])[]): Fn => t => { let v = k[0][1]; for (const [a, b] of k) if (t >= a) v = b; return v }
export const sum = (...as: Track[]): Track => as[0].map((_, i) => as.reduce((v, a) => v + a[i], 0))
export const firstTime = (a: Track, value: number) => { for (let i = 0; i < N; i++) if (a[i] >= value) return START + i * DT; return END * 2 }

/** Resorte que persigue una meta: da anticipo, rebote y asentamiento propios. */
export function spring(goal: Fn, freq: number | Fn, damping: number): Track {
  const a = new Float32Array(N), h = DT / 4
  let x = goal(START), v = 0
  for (let i = 0; i < N; i++) {
    a[i] = x
    const t = START + i * DT, o = goal(t), w = 2 * PI * (typeof freq === 'number' ? freq : freq(t))
    for (let s = 0; s < 4; s++) { v += (w * w * (o - x) - 2 * damping * w * v) * h; x += v * h }
  }
  return a
}

/** Masa colgada de algo que se mueve: se queda atrás y oscila (pelo, sombrero, hojas, delantal). */
export function drag(arr: Track, freq: number, damping: number, gain: number): Track {
  const a = new Float32Array(N), w = 2 * PI * freq
  let x = 0, v = 0
  for (let i = 1; i < N - 1; i++) {
    a[i] = x
    const acc = (arr[i + 1] - 2 * arr[i] + arr[i - 1]) / DT / DT
    v += (-gain * acc - w * w * x - 2 * damping * w * v) * DT; x += v * DT
  }
  a[N - 1] = x
  return a
}

export function blur(arr: Track, seconds: number): Track {
  const r = Math.ceil(seconds * 3 / DT), k: number[] = []
  let total = 0
  for (let i = -r; i <= r; i++) { const v = Math.exp(-.5 * (i * DT / seconds) ** 2); k.push(v); total += v }
  return arr.map((_, i) => { let v = 0; for (let j = -r; j <= r; j++) v += arr[clamp(i + j, 0, N - 1)] * k[j + r]; return v / total })
}

export interface WalkPlan { t0: number; T: number; n: number; stride: number; x1: number; dir: 1 | -1; stance: [number, number]; lift: number; dip: number; float?: number }

/** Caminar: cada pie se planta y no patina; el cuerpo sigue a los pies. `scale` = tamaño del personaje en la escena. */
export function walk({ t0, T, n, stride, x1, dir, stance, lift, dip, float = 0 }: WalkPlan, scale: number) {
  const X = x1 / scale, at0 = (k: number) => X - dir * stride * (n - k), end = t0 + n * T
  const steps: { t: number; to: number; last: boolean }[][] = [[], []]
  for (let k = 0; k < n; k++) { const f = (k + n) % 2; steps[f].push({ t: t0 + k * T, to: k >= n - 2 ? X + stance[f] : at0(k + 1) + dir * stride * .5, last: k >= n - 2 }) }
  const from = [0, 1].map(f => at0(0) + dir * stride * (steps[f][0].t === t0 ? -.5 : .5))
  const x = blur(track(t => at0(0) + dir * stride * clamp((t - t0) / T, 0, n)), T * .33)
  const going: Fn = t => smooth((t - t0) / T) * smooth((end + T * .2 - t) / (T * .7))
  const y = track(t => going(t) * (dip * (.5 + .5 * Math.cos(2 * PI * (t - t0) / T)) - float * (.5 - .5 * Math.cos(2 * PI * (t - t0) / T))))
  const foot = (f: number, t: number) => {
    let x0 = from[f], r = { x: x0, lift: 0, pitch: 0, dir: dir as number }
    const facing = f ? 1 : -1
    for (const s of steps[f]) {
      if (t < s.t) break
      const u = clamp((t - s.t) / (T * .96)), e = u < 1 ? mix(smooth(u), u, .35) : 1
      r = {
        x: mix(x0, s.to, e), lift: lift * Math.pow(Math.sin(PI * u), .85) + float * .5 * Math.sin(PI * u),
        pitch: dir * (.75 * Math.sin(PI * clamp(u / .75)) * (1 - u) - .32 * Math.sin(PI * clamp((u - .45) / .55))), dir,
      }
      if (s.last && facing !== dir) { const c = Math.cos(PI * u); r.dir = dir * (Math.abs(c) < .4 ? .4 * (c < 0 ? -1 : 1) : c) }
      x0 = s.to
    }
    return r
  }
  const phase: Fn = t => going(t) * Math.sin(PI * (t - t0) / T + (n % 2 ? 0 : PI))
  return { x, y, foot, phase, going, end }
}

export type Jump = readonly [time: number, length: number, height: number]
export function jumps(list: readonly Jump[]) {
  const air = track(t => { let v = 0; for (const [tj, D, H] of list) { const u = (t - tj) / D; if (u > 0 && u < 1) v = 4 * H * u * (1 - u) } return v })
  const crouch = spring(t => {
    let v = 0
    for (const [tj, D, H] of list) { if (t > tj - .2 && t < tj - .04) v = H * .55 + 14; if (t > tj + D - .01 && t < tj + D + .1) v = H * .5 + 12 }
    return v
  }, 5, .55)
  return { air, crouch }
}

export const blink = (list: readonly number[]): Fn => t => {
  let v = 1
  for (const b of list) { const u = (t - b) / .17; if (u > 0 && u < 1) v = Math.min(v, Math.abs(1 - 2 * u) ** 1.5) }
  return Math.max(v, .06)
}

export const wind: Fn = t => .5 * Math.sin(t * 1.15) + .3 * Math.sin(t * 2.3 + 1) + .2 * Math.sin(t * 3.7 + 2)
