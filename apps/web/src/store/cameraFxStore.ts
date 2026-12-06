// Pide una toma corta de cámara (acercar y volver) hacia una casilla.
// La escena la escucha; si el jugador la tiene apagada, no pasa nada.

import { create } from 'zustand'

export type CameraShotKind = 'buy' | 'riesgo'

interface CameraFxStore {
  seq: number
  kind: CameraShotKind
  /** Posición de la casilla en el tablero (x, z). */
  focus: [number, number]
  trigger: (kind: CameraShotKind, focus: [number, number]) => void
}

export const useCameraFxStore = create<CameraFxStore>(set => ({
  seq: 0,
  kind: 'buy',
  focus: [0, 0],
  trigger: (kind, focus) => set(s => ({ seq: s.seq + 1, kind, focus })),
}))

/** Atajo: pide la toma solo si el jugador la tiene activa. */
export function requestCameraShot(
  kind: CameraShotKind,
  focus: [number, number],
  enabled: boolean,
): void {
  if (!enabled) return
  useCameraFxStore.getState().trigger(kind, focus)
}
