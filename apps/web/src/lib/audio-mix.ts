// Lógica pura del audio de la Fase 5 · Bloque 5 (sin Tone ni DOM: se prueba en node).
// Decide QUÉ suena (ambiente por región, tensión) y a QUÉ nivel (mezcla, atenuación al hablar).

import { WEALTH_VICTORY } from '@agropoly/game-engine'

// ─── Ambiente por región (5.1) ───────────────────────────────────────────────

export type AmbienceLayer = 'viento' | 'grillos' | 'pajaros' | 'oleaje'
export const AMBIENCE_LAYERS: readonly AmbienceLayer[] = ['viento', 'grillos', 'pajaros', 'oleaje']

/**
 * Capa principal de cada casilla (índice = id de casilla, 0–39).
 * Occidente cafetalero → grillos; zonas de café → pájaros; costa y golfo → oleaje; resto → viento.
 * Es una asignación sonora, no un dato del juego: el motor no tiene regiones.
 */
export const TILE_AMBIENCE: readonly AmbienceLayer[] = [
  /*  0 */ 'viento',
  /*  1 */ 'grillos', 'grillos', 'grillos', 'grillos',          // Ahuachapán, Atiquizaya
  /*  5 */ 'viento', 'pajaros', 'pajaros', 'viento', 'oleaje', // Chalchuapa (café), Metapán, Sonsonate
  /* 10 */ 'viento',
  /* 11 */ 'pajaros', 'pajaros', 'pajaros', 'viento',          // Santa Tecla, Opico (café), Chalatenango
  /* 15 */ 'viento', 'viento', 'viento', 'viento', 'viento',
  /* 20 */ 'grillos', 'oleaje', 'oleaje', 'pajaros', 'pajaros',// Usulután (costa), Jucuapa, Berlín (café)
  /* 25 */ 'viento', 'grillos', 'grillos', 'grillos', 'oleaje',// San Miguel, Gotera, La Unión (golfo)
  /* 30 */ 'viento', 'viento', 'viento', 'viento', 'viento',
  /* 35 */ 'viento', 'viento', 'viento', 'viento', 'viento',
]

export type AmbienceMix = Record<AmbienceLayer, number>

/** Pesos objetivo (0..1) de cada capa al estar en la casilla `tileId`. Siempre hay un poco de viento de fondo. */
export function ambienceMix(tileId: number): AmbienceMix {
  const main = TILE_AMBIENCE[((tileId % 40) + 40) % 40] ?? 'viento'
  const mix: AmbienceMix = { viento: 0, grillos: 0, pajaros: 0, oleaje: 0 }
  mix[main] = 1
  if (main !== 'viento') mix.viento = main === 'oleaje' ? 0.25 : 0.3
  return mix
}

/** Ajuste fijo de cada capa para que ninguna tape a la música (lineal, antes de los volúmenes del jugador). */
export const LAYER_TRIM: Record<AmbienceLayer, number> = {
  viento: 0.5, grillos: 0.1, pajaros: 0.45, oleaje: 0.55,
}

export const CROSSFADE_SECONDS = 2

// ─── Volúmenes y atenuación (5.3) ────────────────────────────────────────────

export interface Volumes { master: number; music: number; ambience: number; ambienceOn: boolean }

export const DUCK_MUSIC = 0.4       // ≈ −8 dB mientras habla una mascota
export const DUCK_AMBIENCE = 0.3    // ≈ −10 dB

export function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0
}

/** Lineal → decibeles; por debajo del piso se considera silencio. */
export function linearToDb(x: number, floorDb = -60): number {
  if (!(x > 0)) return floorDb
  return Math.max(floorDb, 20 * Math.log10(x))
}

/** Ganancia lineal de la música (0..1). */
export function musicLevel(v: Volumes, ducked: boolean): number {
  return clamp01(v.master) * clamp01(v.music) * (ducked ? DUCK_MUSIC : 1)
}

/** Ganancia lineal de una capa de ambiente. 0 si el ambiente está apagado. */
export function ambienceLevel(layer: AmbienceLayer, mix: AmbienceMix, v: Volumes, ducked: boolean): number {
  if (!v.ambienceOn) return 0
  return clamp01(mix[layer]) * LAYER_TRIM[layer]
    * clamp01(v.master) * clamp01(v.ambience) * (ducked ? DUCK_AMBIENCE : 1)
}

// ─── Tensión (5.2) ───────────────────────────────────────────────────────────

export const LOW_BALANCE_ENTER = 300
export const LOW_BALANCE_EXIT = 400
export const NEAR_WIN_ENTER = WEALTH_VICTORY * 0.85   // ƒ4,250
export const NEAR_WIN_EXIT = WEALTH_VICTORY * 0.8     // ƒ4,000

export interface TensionEntry { balance: number; netWorth: number }

/**
 * ¿Hay tensión? Entra si ALGUIEN tiene saldo bajo o está cerca de la meta de patrimonio;
 * sale con un margen (histéresis) para que la música no parpadee entre pistas.
 */
export function nextTension(prev: boolean, players: readonly TensionEntry[]): boolean {
  if (prev) {
    return players.some(p => p.balance < LOW_BALANCE_EXIT || p.netWorth >= NEAR_WIN_EXIT)
  }
  return players.some(p => p.balance < LOW_BALANCE_ENTER || p.netWorth >= NEAR_WIN_ENTER)
}

export type MusicTrack = 'playing' | 'tension' | 'victory' | 'bankrupt'

export function chooseTrack(s: { gameOver: boolean; humanBankrupt: boolean; tense: boolean }): MusicTrack {
  if (s.gameOver) return 'victory'
  if (s.humanBankrupt) return 'bankrupt'
  return s.tense ? 'tension' : 'playing'
}

// ─── Segundo plano (5.4) ─────────────────────────────────────────────────────

/** Qué hacer con el contexto de audio al cambiar la visibilidad de la pestaña. */
export function backgroundAction(hidden: boolean, engineOn: boolean): 'suspend' | 'resume' | 'none' {
  if (!engineOn) return 'none'
  return hidden ? 'suspend' : 'resume'
}

// ─── Pájaros (5.1) ───────────────────────────────────────────────────────────

export interface Chirp { freq: number; glideTo: number; offset: number; dur: number }

/** Un canto corto de 2–4 notas agudas que suben un poco. */
export function chirpPattern(rng: () => number = Math.random): Chirp[] {
  const n = 2 + Math.floor(rng() * 3)
  const base = 2400 + rng() * 1200
  const out: Chirp[] = []
  let t = 0
  for (let i = 0; i < n; i++) {
    const freq = base * (1 + (rng() - 0.3) * 0.18)
    const dur = 0.06 + rng() * 0.05
    out.push({ freq, glideTo: freq * (1.08 + rng() * 0.12), offset: t, dur })
    t += dur + 0.04 + rng() * 0.05
  }
  return out
}

/** Segundos hasta el siguiente canto (2 a 6.5). */
export function nextBirdDelay(rng: () => number = Math.random): number {
  return 2 + rng() * 4.5
}
