import { prefersReducedMotion } from '../lib/device-tier'
import { useFxSettings } from '../lib/fx-settings'
import type { SceneId } from './types'

/** Las escenas se apagan con «Cámara cinematográfica» en los ajustes o si el equipo pide menos movimiento.
 *  En equipos lentos sí salen: el reproductor baja el detalle por su cuenta. */
export const scenesOn = () => useFxSettings.getState().cinematic && !prefersReducedMotion()

/** Las escenas ya vistas en la partida en curso, para que la lluvia y la carreta sepan si toca una. */
export const seen = new Set<SceneId>()
