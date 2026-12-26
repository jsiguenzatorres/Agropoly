import { apoyo } from './apoyo'
import { banca } from './banca'
import { emergencia } from './emergencia'
import { gana } from './gana'
import { imprevistos } from './imprevistos'
import type { Scene, SceneArt, SceneData, SceneId } from './types'

const SCENES: Record<SceneId, (d: SceneData, art: SceneArt) => Scene> = { emergencia, banca, imprevistos, gana, apoyo }
export const createScene = (id: SceneId, d: SceneData, art: SceneArt) => SCENES[id](d, art)
