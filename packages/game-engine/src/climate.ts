import type { ClimateFace } from './board'

// El clima no cambia en cada tirada ni cada cierto tiempo: se queda unas jugadas y
// cambia al azar, con más probabilidad mientras más lleva. Tormenta y arcoíris son
// poco frecuentes, duran poco y nunca vienen uno detrás del otro.

export interface Weather {
  face: ClimateFace
  age: number   // tiradas que lleva este clima
}

export const INITIAL_WEATHER: Weather = { face: 'sol', age: 0 }

export function isExtremeWeather(face: ClimateFace): boolean {
  return face === 'tormenta' || face === 'arcoiris'
}

/** Probabilidad (0 a 1) de que el clima cambie en la próxima tirada. */
export function changeChance(face: ClimateFace, age: number): number {
  if (isExtremeWeather(face)) return age < 2 ? 0 : 0.5
  if (age < 3) return 0
  return Math.min(0.6, Math.round((0.15 + (age - 3) * 0.1) * 100) / 100)
}

/** Clima que queda después de una tirada. */
export function nextWeather(current: Weather, rng: () => number = Math.random): Weather {
  if (rng() >= changeChance(current.face, current.age)) return { face: current.face, age: current.age + 1 }
  const r = rng()
  if (isExtremeWeather(current.face)) return { face: r < 0.5 ? 'sol' : 'lluvia', age: 0 }
  const otherCalm: ClimateFace = current.face === 'sol' ? 'lluvia' : 'sol'
  const face: ClimateFace = r < 0.7 ? otherCalm : r < 0.85 ? 'tormenta' : 'arcoiris'
  return { face, age: 0 }
}
