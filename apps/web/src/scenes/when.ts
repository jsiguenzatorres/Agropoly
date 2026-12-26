import { prefersReducedMotion } from '../lib/device-tier'
import { useFxSettings } from '../lib/fx-settings'

/** Las escenas se apagan con «Cámara cinematográfica» en los ajustes o si el equipo pide menos movimiento.
 *  En equipos lentos sí salen: el reproductor baja el detalle por su cuenta. */
export const scenesOn = () => useFxSettings.getState().cinematic && !prefersReducedMotion()
