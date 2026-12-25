// Contenido y reglas de La Feria de Don Fomento, sin pantalla: así se puede probar.
// Cambiar una situación o agregar otra es editar estas listas. PENDIENTE: revisión del BFA.

import { seededShuffle } from '../lib/daily-challenge'

const pick = <T,>(list: readonly T[], n: number, seed: number): T[] => seededShuffle(list, seed).slice(0, n)

/** Segundos de un juego: cada vuelta va un poco más rápido, sin bajar de 60 %. */
export const secondsAt = (base: number, level: number) => base * Math.max(0.6, 0.88 ** (level - 1))

// ── Módulo 1: gastos hormiga ──
export interface Ant { icon: string; name: string; leak: boolean }
const LEAKS: readonly Ant[] = [
  { icon: '🥤', name: 'soda', leak: true }, { icon: '🍬', name: 'dulces', leak: true },
  { icon: '🍟', name: 'boquitas', leak: true }, { icon: '☕', name: 'café de la calle', leak: true },
  { icon: '🎰', name: 'rifa', leak: true },
]
const NEEDS: readonly Ant[] = [
  { icon: '💊', name: 'medicina', leak: false }, { icon: '🌽', name: 'maíz', leak: false },
  { icon: '📚', name: 'útiles', leak: false }, { icon: '🚌', name: 'pasaje', leak: false },
]
export const ants = (seed: number, level: number): Ant[] =>
  seededShuffle([...pick(LEAKS, Math.min(5, 2 + level), seed), ...pick(NEEDS, 2, seed)], seed)

// ── Módulo 1: esperar 24 horas ──
export const TEMPTATIONS = [
  { icon: '📱', text: '¡ÚLTIMO CELULAR!', small: 'Solo por hoy' },
  { icon: '👟', text: '¡SEGUNDO PAR A MITAD!', small: 'Quedan 2' },
  { icon: '📺', text: '¡LLÉVELA SIN PRIMA!', small: 'La oferta termina ya' },
] as const

// ── Módulo 2: guardar antes que gastar ──
export const COINS_NEEDED = 4
/** Lo que cae: de cada tres, dos son monedas y uno es un antojo. */
export function falling(seed: number, i: number): { icon: string | null; coin: boolean; col: number } {
  const antojo = i % 3 === 2
  const col = seededShuffle([0, 1, 2], seed + i * 7919)[0]!
  return { icon: antojo ? pick(LEAKS, 1, seed + i)[0]!.icon : null, coin: !antojo, col }
}

// ── Módulo 3: comparar el total ──
export interface Loan { months: number; fee: number }
/** En cada par, la primera es la que cuesta menos en total. No siempre es la de cuota más alta. */
export const LOAN_PAIRS: ReadonlyArray<readonly [Loan, Loan]> = [
  [{ months: 6, fee: 20 }, { months: 12, fee: 12 }],
  [{ months: 5, fee: 30 }, { months: 10, fee: 20 }],
  [{ months: 4, fee: 50 }, { months: 10, fee: 25 }],
  [{ months: 3, fee: 40 }, { months: 12, fee: 15 }],
  [{ months: 10, fee: 10 }, { months: 5, fee: 25 }],
  [{ months: 10, fee: 20 }, { months: 6, fee: 40 }],
]
export const loanTotal = (l: Loan) => l.months * l.fee
export const loans = (seed: number): Loan[] => seededShuffle(pick(LOAN_PAIRS, 1, seed)[0]!, seed)

// ── Módulo 4: cada riesgo con su protección ──
export type Shield = 'cosecha' | 'salud' | 'casa' | 'ahorro'
export const SHIELDS: Record<Shield, { icon: string; name: string }> = {
  cosecha: { icon: '🌽', name: 'Seguro de cosecha' },
  salud: { icon: '🩺', name: 'Seguro médico' },
  casa: { icon: '🏠', name: 'Seguro de vivienda' },
  ahorro: { icon: '🐷', name: 'Ahorro de emergencia' },
}
const RISKS: ReadonlyArray<{ icon: string; text: string; shield: Shield }> = [
  { icon: '🌵', text: 'La sequía secó la milpa', shield: 'cosecha' },
  { icon: '🌧️', text: 'Llovió de más y se perdió el frijol', shield: 'cosecha' },
  { icon: '🤒', text: 'Operaron a tu mamá', shield: 'salud' },
  { icon: '🔥', text: 'Se quemó la casa', shield: 'casa' },
  { icon: '🔌', text: 'Se arruinó la plancha', shield: 'ahorro' },
  { icon: '🚲', text: 'Se ponchó la bicicleta', shield: 'ahorro' },
]
export const risks = (seed: number) => pick(RISKS, 3, seed)

// ── Módulo 5: dinero del negocio y dinero de la casa ──
const EXPENSES: ReadonlyArray<{ icon: string; text: string; business: boolean }> = [
  { icon: '📦', text: 'Mercadería para la tienda', business: true },
  { icon: '🧾', text: 'Recibo de luz del local', business: true },
  { icon: '🛍️', text: 'Bolsas para los clientes', business: true },
  { icon: '🛵', text: 'Envío de un pedido', business: true },
  { icon: '🎒', text: 'Mochila de tu hija', business: false },
  { icon: '🍲', text: 'Almuerzo de la familia', business: false },
  { icon: '👟', text: 'Zapatos de tu hijo', business: false },
  { icon: '🎂', text: 'Pastel de cumpleaños', business: false },
]
export const expenses = (seed: number) => pick(EXPENSES, 4, seed)

// ── Módulo 6: llamadas y mensajes (señales de las alertas de fraude de la SSF) ──
export interface Call { from: string; text: string; fake: boolean; why: string }
const FAKE: readonly Call[] = [
  { from: 'Número desconocido', text: '¡Ganó un premio! Deposite $25 para recibirlo.', fake: true, why: 'Para dar un premio no piden una transferencia.' },
  { from: '“El banco”', text: 'Detectamos un fraude. Dígame su clave para detenerlo.', fake: true, why: 'El banco no pide claves por teléfono ni por mensaje.' },
  { from: 'Crédito Exprés', text: 'Su crédito está aprobado. Pague $40 por adelantado.', fake: true, why: 'Ninguna financiera pide dinero antes de entregar un crédito.' },
  { from: '“Su banco”', text: 'Su cuenta se bloqueó. Entre a este enlace y ponga sus datos.', fake: true, why: 'Los enlaces que piden datos son una trampa. Llamá vos al banco.' },
]
const REAL: readonly Call[] = [
  { from: 'Casa comunal', text: 'La charla de ahorro es el sábado a las 9.', fake: false, why: 'No pide claves, datos ni dinero.' },
  { from: 'Agencia', text: 'Le recordamos su cita de mañana en la agencia.', fake: false, why: 'No pide claves, datos ni dinero.' },
]
export const calls = (seed: number, level: number): Call[] =>
  seededShuffle([...pick(FAKE, level > 1 ? 2 : 1, seed), ...pick(REAL, 1, seed)], seed)
