// Cuándo se muestra la introducción: una vez por cada apertura de la aplicación (no al volver al menú),
// y nunca si la persona pidió menos movimiento en su sistema o apagó la cámara cinematográfica en Ajustes.
import { prefersReducedMotion } from '../lib/device-tier'
import { useFxSettings } from '../lib/fx-settings'

/** La página con la que se abrió la aplicación: quien entra por un enlace a una sala no ve la introducción al salir. */
function openedAtMenu() {
  const entry = performance.getEntriesByType('navigation')[0]
  return !entry || new URL(entry.name).pathname === '/'
}

let seen = false

export const markIntroSeen = () => { seen = true }
export const introWanted = () => !seen && openedAtMenu() && !prefersReducedMotion() && useFxSettings.getState().cinematic
