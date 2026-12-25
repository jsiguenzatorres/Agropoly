import { create } from 'zustand'
import { useTravelStore } from './travelStore'

// Qué se está mostrando ahora mismo (dados, clima, ficha caminando, intro, subasta).
// Mientras haya algo, los narradores y los jugadores de la computadora esperan su turno.

const MAX_HOLD_MS = 25_000   // seguro: una bandera olvidada no puede dejar la partida trabada
const timers = new Map<string, ReturnType<typeof setTimeout>>()

interface PresentationState {
  busy: string[]
  /** Carta a la vista: los personajes callan para no cortar su lectura (no bloquea los botones). */
  cardOpen: boolean
  setCardOpen: (open: boolean) => void
  /** Lista para juntar dinero abierta: el globo del personaje se oculta para no taparla. */
  panelOpen: boolean
  setPanelOpen: (open: boolean) => void
  /** Maicita está preguntando algo sobre la jugada: los demás personajes esperan. */
  coachOpen: boolean
  setCoachOpen: (open: boolean) => void
  setBusy: (key: string, on: boolean, maxMs?: number) => void
  reset: () => void
}

export const usePresentationStore = create<PresentationState>((set, get) => ({
  busy: [],
  cardOpen: false,
  setCardOpen: cardOpen => set({ cardOpen }),
  panelOpen: false,
  setPanelOpen: panelOpen => set({ panelOpen }),
  coachOpen: false,
  setCoachOpen: coachOpen => set({ coachOpen }),
  setBusy(key, on, maxMs = MAX_HOLD_MS) {
    clearTimeout(timers.get(key))
    timers.delete(key)
    if (on && Number.isFinite(maxMs)) timers.set(key, setTimeout(() => get().setBusy(key, false), maxMs))
    const has = get().busy.includes(key)
    if (on && !has) set({ busy: [...get().busy, key] })
    if (!on && has) set({ busy: get().busy.filter(k => k !== key) })
  },
  reset() {
    timers.forEach(clearTimeout)
    timers.clear()
    set({ busy: [], cardOpen: false, panelOpen: false, coachOpen: false })
  },
}))

export function isScreenBusy(): boolean {
  return usePresentationStore.getState().busy.length > 0 || useTravelStore.getState().active
}
