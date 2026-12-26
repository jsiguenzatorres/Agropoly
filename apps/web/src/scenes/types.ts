import type { TokenId } from '@agropoly/game-engine'
import type { Mood } from '../components/ui/TokenIcon'
import type { SfxName } from '../lib/sfx'
import type { Stage } from './stage'

export type SceneId =
  | 'emergencia' | 'banca' | 'imprevistos' | 'gana' | 'apoyo'
  | 'inicio' | 'cosecha' | 'agrario' | 'lujo' | 'canal' | 'agricola' | 'ganadero' | 'feria'

/** Lo que la escena cuenta de la partida real. */
export interface SceneData {
  token: TokenId; name: string; balance: number
  /** Las otras fichas que siguen jugando. */
  others: TokenId[]
  agencies: string[]; regions: number; upgrades: number
  bankrupt: boolean; winnerName: string | null
  /** Turnos perdidos en la banca (0 = recién llega). */
  benchTurn: number
}
export interface Figure { name: string; token: TokenId; mood: (t: number) => Mood }
export interface Caption { from: number; line: string; rule?: string; title?: string }
export interface Cue { at: number; sound: SfxName }
export interface Scene {
  length: number
  /** Desde dónde empieza la versión corta, para quien ya la vio en esta partida. */
  brief?: number
  figures: Figure[]; captions: Caption[]; cues: Cue[]
  /** Dibuja el instante `t`. `rich` baja de 1 a 0 en equipos lentos y apaga lo costoso. */
  paint: (st: Stage, t: number, rich: number) => void
}
export interface SceneArt { logo: CanvasImageSource | null }
