// Matemática pura de la escenografía viva (Bloque 4). Sin Three ni React: se prueba en node.
// Todo se calcula a partir del tiempo, así no hay estado que sincronizar.

// ─── Ciclo de luz (4.1) ──────────────────────────────────────────────────────

/** Duración de un "día" completo de la luz del tablero. */
export const DAY_CYCLE_SECONDS = 240

export interface DayLight {
  /** Intensidad de la luz direccional (sol). */
  sun: number
  /** Intensidad de la luz ambiente. */
  ambient: number
  /** Color del sol (#rrggbb): crema de día, dorado al "atardecer". */
  sunColor: string
  /** Posición del sol: gira despacio para que las sombras se muevan. */
  sunPos: [number, number, number]
}

/** Valores de la luz estática actual del tablero (calidad baja o sin escenario vivo). */
export const STATIC_LIGHT: DayLight = {
  sun: 1.4, ambient: 0.5, sunColor: '#FDF8EE', sunPos: [6, 10, 6],
}

const SUN_DAY = '#FDF8EE'
const SUN_GOLD = '#FFCB7A'

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Mezcla dos colores #rrggbb; k se limita a [0, 1]. */
export function lerpHex(a: string, b: string, k: number): string {
  const t = Math.min(1, Math.max(0, k))
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0')
  return `#${c(ar, br)}${c(ag, bg)}${c(ab, bb)}`
}

/**
 * Luz del tablero en el segundo `t`. El rango es corto a propósito: nunca se
 * oscurece (el tablero siempre se lee) y la intensidad queda ±10 % de la actual.
 */
export function dayLight(t: number): DayLight {
  const phase = ((t % DAY_CYCLE_SECONDS) + DAY_CYCLE_SECONDS) % DAY_CYCLE_SECONDS / DAY_CYCLE_SECONDS
  const wave = (Math.sin(phase * Math.PI * 2 - Math.PI / 2) + 1) / 2   // 0 al inicio, 1 a mitad
  const angle = Math.PI / 4 + (phase - 0.5) * 1.2                       // barrido de ~69°
  const radius = 8.5
  return {
    sun: 1.3 + 0.2 * (1 - wave),
    ambient: 0.46 + 0.08 * (1 - wave),
    sunColor: lerpHex(SUN_DAY, SUN_GOLD, wave * 0.8),
    sunPos: [Math.cos(angle) * radius, 10, Math.sin(angle) * radius],
  }
}

// ─── Sombras de nubes (4.1) ──────────────────────────────────────────────────

export const CLOUD_COUNT = 4
const CLOUD_RANGE = 10       // las nubes recorren de -10 a +10 en X
const CLOUD_LANES = [-3.1, 1.2, -0.4, 3.0]

export interface CloudState { x: number; z: number; scale: number; opacity: number }

/** Posición, tamaño y opacidad de la nube `i` (0..CLOUD_COUNT-1) en el segundo `t`. */
export function cloudState(i: number, t: number): CloudState {
  const speed = 0.16 + (i % 3) * 0.05            // unidades por segundo
  const span = CLOUD_RANGE * 2
  const raw = ((i * 5.3 + t * speed) % span + span) % span
  const x = raw - CLOUD_RANGE
  const edge = Math.min(raw, span - raw)         // distancia al borde del recorrido
  const fade = Math.min(1, edge / 2.5)           // entra y sale suavemente
  return {
    x,
    z: CLOUD_LANES[i % CLOUD_LANES.length],
    scale: 2.4 + (i % 2) * 0.9,
    opacity: 0.16 * fade,
  }
}

// ─── Clima por zona (4.4) ────────────────────────────────────────────────────

/** Casillas en zona alta: llevan neblina. */
export const HIGHLAND_TILES: readonly number[] = [8, 14, 24]   // Metapán, Chalatenango, Berlín
/** Casillas de costa/golfo: llevan brillo de sol. */
export const COAST_TILES: readonly number[] = [9, 21, 29]      // Sonsonate, Usulután, La Unión

export interface PatchState { dx: number; dz: number; opacity: number }

/** Neblina: deriva despacio y respira entre 0.07 y 0.17 de opacidad. */
export function fogState(i: number, t: number): PatchState {
  return {
    dx: Math.sin(t * 0.21 + i * 1.7) * 0.18,
    dz: Math.cos(t * 0.17 + i * 2.3) * 0.12,
    opacity: 0.12 + 0.05 * Math.sin(t * 0.5 + i),
  }
}

/** Brillo de costa: late entre 0.06 y 0.2 de opacidad. */
export function glintState(i: number, t: number): PatchState {
  return { dx: 0, dz: 0, opacity: 0.13 + 0.07 * Math.sin(t * 1.1 + i * 2) }
}

// ─── Fichas con vida propia (4.2) ────────────────────────────────────────────

export interface TokenIdle {
  /** Balanceo lateral de la pieza (rad). */
  rotZ: number
  /** Giro suave (rad). */
  rotY: number
  /** Escala vertical (respiración). */
  scaleY: number
  /** Ángulo de la cola / hoja (rad). */
  tail: number
}

/** Animación en reposo de cada ficha. `t` ya trae el desfase de cada jugador. */
export function tokenIdle(tokenId: string, t: number): TokenIdle {
  switch (tokenId) {
    case 'maiz':    return { rotZ: Math.sin(t * 1.6) * 0.07, rotY: 0, scaleY: 1, tail: Math.sin(t * 2.2) * 0.25 }
    case 'cafe':    return { rotZ: 0, rotY: t * 0.9, scaleY: 1 + Math.sin(t * 2.4) * 0.04, tail: 0 }
    case 'vaca':    return { rotZ: 0, rotY: Math.sin(t * 0.7) * 0.18, scaleY: 1, tail: Math.sin(t * 4.5) * 0.55 }
    case 'tractor': return { rotZ: Math.sin(t * 26) * 0.012, rotY: 0, scaleY: 1, tail: 0 }
    case 'milpa':   return { rotZ: Math.sin(t * 1.9) * 0.1, rotY: 0, scaleY: 1, tail: 0 }
    case 'pez':     return { rotZ: Math.sin(t * 1.3) * 0.05, rotY: Math.sin(t * 0.9) * 0.2, scaleY: 1, tail: Math.sin(t * 8) * 0.5 }
    case 'verduras': return { rotZ: Math.sin(t * 1.7) * 0.06, rotY: 0, scaleY: 1 + Math.sin(t * 3.1) * 0.05, tail: 0 }
    case 'cerdo':    return { rotZ: Math.sin(t * 2.6) * 0.06, rotY: Math.sin(t * 0.8) * 0.2, scaleY: 1, tail: 0 }
    case 'ternero':  return { rotZ: 0, rotY: Math.sin(t * 0.9) * 0.22, scaleY: 1 + Math.sin(t * 2.8) * 0.05, tail: 0 }
    case 'ternera':  return { rotZ: Math.sin(t * 1.5) * 0.07, rotY: Math.sin(t * 0.6) * 0.18, scaleY: 1, tail: 0 }
    default:        return { rotZ: 0, rotY: 0, scaleY: 1, tail: 0 }
  }
}

// ─── Construcciones (4.3) ────────────────────────────────────────────────────

/** Vaivén de la bandera del Centro de Servicio BFA (rad). */
export function flagSwing(t: number): number {
  return Math.sin(t * 3.2) * 0.35 + Math.sin(t * 7.1) * 0.08
}

/** Rebote de salida (0 → 1 con un pequeño pasón). Para que lo construido "aparezca". */
export function easeOutBack(k: number): number {
  const t = Math.min(1, Math.max(0, k))
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

export const POP_SECONDS = 0.4

/** Escala de una construcción recién levantada, `elapsed` segundos después de aparecer. */
export function popScale(elapsed: number): number {
  return Math.max(0.01, easeOutBack(elapsed / POP_SECONDS))
}

// ─── Cámara cinematográfica corta (4.5) ──────────────────────────────────────

export const CINEMATIC_SECONDS = 1.1     // ≤ 1.2 s (R del plan)
export const CINEMATIC_ZOOM = 0.2        // +20 % de acercamiento en el punto máximo
export const CINEMATIC_PAN = 0.35        // cuánto del camino hacia la casilla se desplaza la vista

/** 0 → 1 → 0 durante la toma; 0 fuera de ella. */
export function cinematicBump(elapsed: number): number {
  if (elapsed <= 0 || elapsed >= CINEMATIC_SECONDS) return 0
  const s = Math.sin((Math.PI * elapsed) / CINEMATIC_SECONDS)
  return s * s
}

/** Factor de zoom de la cámara (1 = normal). */
export function cinematicZoom(elapsed: number): number {
  return 1 + CINEMATIC_ZOOM * cinematicBump(elapsed)
}
