// Los cinco hábitos que enseña el juego. Cada regla se repite siempre con las mismas palabras: en los
// avisos de Maicita, en el cierre de la partida y en la hoja del facilitador.
// PENDIENTE: revisión de los textos por el BFA (ver docs/EDUCACION_FINANCIERA.md).

import type { ModuleId } from './aprende'

export type HabitId = 'ahorrar' | 'planear' | 'credito' | 'proteger' | 'preguntar'

export interface Habit {
  id: HabitId
  icon: string
  name: string
  /** Regla de oro: corta, en primera persona, para recordarla fuera del juego. */
  rule: string
  /** Lo que la persona puede hacer esta semana. */
  commitment: string
  /** Qué preguntar en la agencia (sin tasas ni promesas). */
  askBfa: string
  /** Módulo del programa del BFA donde se amplía. */
  module: ModuleId
  /** Clave del glosario que se repasa. */
  concept: string
  /** Pregunta del banco del reto diario que mide este hábito. */
  questionId: string
}

export const HABITS: Record<HabitId, Habit> = {
  ahorrar: {
    id: 'ahorrar', icon: '🌽', name: 'Ahorrar',
    rule: 'Primero guardo, después gasto.',
    commitment: 'Apartar una parte antes de gastar: la meta es llegar al 10 %',
    askBfa: 'Preguntá en tu agencia BFA cómo abrir una cuenta de ahorro.',
    module: 2, concept: 'ahorro', questionId: 'q24',
  },
  planear: {
    id: 'planear', icon: '📝', name: 'Planear',
    rule: 'Antes de comprar, miro cuánto me queda.',
    commitment: 'Anotar durante una semana en qué se va el dinero',
    askBfa: 'Preguntá en tu agencia BFA por las charlas de presupuesto familiar.',
    module: 1, concept: 'presupuesto', questionId: 'q02',
  },
  credito: {
    id: 'credito', icon: '🤝', name: 'Pedir prestado con cabeza',
    rule: 'Pido para producir y sé cuánto devuelvo en total.',
    commitment: 'Antes de pedir prestado, preguntar cuánto devuelvo en total',
    askBfa: 'Antes de firmar un crédito, pedí en tu agencia BFA el total que vas a devolver.',
    module: 3, concept: 'credito', questionId: 'q03',
  },
  proteger: {
    id: 'proteger', icon: '☂️', name: 'Protegerse',
    rule: 'No pongo todo en un solo lugar y aseguro lo que no podría volver a pagar.',
    commitment: 'Hablar en casa sobre qué haríamos en una emergencia',
    askBfa: 'Preguntá en tu agencia BFA qué seguros hay y qué cubre cada uno.',
    module: 4, concept: 'diversificacion', questionId: 'q13',
  },
  preguntar: {
    id: 'preguntar', icon: '🔍', name: 'Preguntar',
    rule: 'Si prometen mucho y rápido, pregunto y desconfío.',
    commitment: 'Consultar con alguien de confianza antes de aceptar una oferta',
    askBfa: 'Si te ofrecen algo en nombre del banco, confirmalo en tu agencia BFA.',
    module: 6, concept: 'riesgo', questionId: 'q23',
  },
}

export const HABIT_IDS = Object.keys(HABITS) as HabitId[]
