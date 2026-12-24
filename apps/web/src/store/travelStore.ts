import { create } from 'zustand'

// Mientras `active` es true, la ficha del tablero espera: primero se ve el viaje.
export const useTravelStore = create<{ active: boolean; setActive: (v: boolean) => void }>(set => ({
  active: false,
  setActive: active => set({ active }),
}))
