import { apoyo } from './apoyo'
import { banca } from './banca'
import { canal } from './canal'
import { cosecha } from './cosecha'
import { emergencia } from './emergencia'
import { feria } from './feria'
import { gana } from './gana'
import { imprevistos } from './imprevistos'
import { agrario, lujo } from './impuestos'
import { inicio } from './inicio'
import { servicio } from './servicio'
import type { Scene, SceneArt, SceneData, SceneId } from './types'

const SCENES: Record<SceneId, (d: SceneData, art: SceneArt) => Scene> = {
  emergencia, banca, imprevistos, gana, apoyo, inicio, cosecha, agrario, lujo, canal, feria,
  agricola: d => servicio(d, false), ganadero: d => servicio(d, true),
}
export const createScene = (id: SceneId, d: SceneData, art: SceneArt) => SCENES[id](d, art)
