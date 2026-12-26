// La semilla de la próxima cosecha: quien no gana deja sembrada una idea y la encuentra brotada en la siguiente partida.
// Es simbólica (no da dinero ni ventaja) y en este dispositivo solo se guarda qué hábito quedó pendiente: ni nombres ni fechas.
import { HABITS, type HabitId } from './habits'

const KEY = 'agropoly:semilla'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const local = (): Store | null => { try { return window.localStorage } catch { return null } }

export function plantSeed(habit: HabitId, store: Store | null = local()) {
  try { store?.setItem(KEY, habit) } catch { /* sin espacio o modo privado: la partida sigue igual */ }
}
export function readSeed(store: Store | null = local()): HabitId | null {
  try { const v = store?.getItem(KEY); return v && Object.hasOwn(HABITS, v) ? v as HabitId : null } catch { return null }
}
export function clearSeed(store: Store | null = local()) {
  try { store?.removeItem(KEY) } catch { /* nada que limpiar */ }
}
