// Disparador de la sacudida de pantalla (mismo patrón que chipFxStore / moneyFlowStore).
// Cualquier parte del juego llama a shakeScreen(intensidad); el componente del tablero
// escucha y decide si aplicarla según los ajustes del jugador.

import { create } from 'zustand'

interface ShakeStore {
  /** Número de sacudidas pedidas (cambia en cada una, aunque la intensidad sea igual). */
  seq: number
  intensity: number
  trigger: (intensity: number) => void
}

export const useShakeStore = create<ShakeStore>(set => ({
  seq: 0,
  intensity: 0,
  trigger: intensity => set(s => ({ seq: s.seq + 1, intensity })),
}))

export function shakeScreen(intensity: number) {
  if (intensity > 0) useShakeStore.getState().trigger(Math.min(1, intensity))
}
