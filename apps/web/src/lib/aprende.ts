// Los seis módulos del Programa de Educación Financiera del BFA, resumidos con nuestras palabras para
// leerlos sin Internet. Los nombres son los oficiales. Fuentes: los videos y notas de bfa.gob.sv
// (ver docs/EDUCACION_FINANCIERA.md). PENDIENTE: visto bueno del BFA a estos resúmenes.

export type ModuleId = 1 | 2 | 3 | 4 | 5 | 6

export interface LearnModule {
  id: ModuleId
  icon: string
  color: string
  name: string
  idea: string
  points: Array<{ title: string; text: string }>
  thisWeek: string
  url: string
}

const SITE = 'https://www.bfa.gob.sv/'

export const MODULES: readonly LearnModule[] = [
  {
    id: 1, icon: '🧺', color: '#1B6B2F', name: 'Cuidando Nuestros Recursos',
    idea: 'Saber en qué se va el dinero es el primer paso para que alcance.',
    points: [
      { title: 'Necesidad o deseo', text: 'Primero comida, vivienda, salud, educación y transporte. Los gustos van después, y se planean.' },
      { title: 'Gastos hormiga', text: 'La soda, los dulces o el café de cada día parecen poco, pero sumados al mes son una fuga.' },
      { title: 'Presupuesto familiar', text: 'Anotá todo lo que entra, separá los gastos fijos de los que cambian y apartá al menos el 10 % para ahorro.' },
      { title: 'La regla de las 24 horas', text: 'Si no es urgente, esperá un día antes de comprar. Muchas veces las ganas se pasan.' },
    ],
    thisWeek: 'Anotá siete días seguidos cada gasto pequeño. Al final, sumalos.',
    url: `${SITE}modulo-1-cuidando-nuestros-recursos/`,
  },
  {
    id: 2, icon: '🐷', color: '#B8700B', name: 'Ahorrando Para Nuestro Futuro',
    idea: 'Ahorrar es apartar una parte de lo que entra, no guardar lo que sobre.',
    points: [
      { title: 'Ponele nombre a la meta', text: 'Decidí para qué ahorrás y para cuándo: a corto, mediano o largo plazo.' },
      { title: 'Cotizá y dividí', text: 'Preguntá el precio en varios lugares y dividilo entre los meses que faltan. Eso es lo que hay que guardar cada mes.' },
      { title: '¿Dónde guardar?', text: 'Bajo el colchón está a mano, pero se daña o se pierde. La alcancía ayuda a no tocarlo, pero se la pueden robar. En una institución financiera está más seguro y puede ganar intereses, aunque retirarlo tome más tiempo.' },
      { title: 'Fondo de emergencia', text: 'Un ahorro aparte para enfermedades y reparaciones evita tener que endeudarse.' },
    ],
    thisWeek: 'Escribí una meta con su precio y su fecha, y calculá cuánto guardar cada mes.',
    url: `${SITE}modulo-2-ahorrando-para-nuestro-futuro/`,
  },
  {
    id: 3, icon: '🤝', color: '#A93226', name: 'El Buen Manejo de la Deuda',
    idea: 'Un crédito ayuda si produce o evita un gasto mayor. Lo que importa es cuánto devolvés en total.',
    points: [
      { title: 'Deuda buena y deuda mala', text: 'Buena es la que puede aumentar tus ingresos o evitarte costos. Mala, la que paga consumo que no deja nada.' },
      { title: 'Mirá el costo real', text: 'La tasa nominal es solo el interés. La tasa efectiva incluye todo lo que cuesta el crédito: con esa se compara.' },
      { title: 'Cuidado con la cuota pequeña', text: 'Una cuota baja por muchos meses puede salir más cara. Multiplicá la cuota por los meses.' },
      { title: 'Lejos de los usureros', text: 'Acudí a instituciones financieras legales y no te endeudés más allá de lo que ganás.' },
    ],
    thisWeek: 'Sumá todas tus cuotas del mes y comparalas con lo que te entra.',
    url: `${SITE}modulo-3-el-buen-manejo-de-la-deuda/`,
  },
  {
    id: 4, icon: '☂️', color: '#0B6E99', name: 'Asegurando el Bienestar de Nuestra Familia',
    idea: 'No se puede evitar todo lo malo, pero sí prepararse para que no nos tumbe.',
    points: [
      { title: 'Medí el riesgo', text: 'Pensá qué tan probable es y cuánto daño haría. Eso dice por dónde empezar.' },
      { title: 'Prepararse', text: 'Cuidar la salud, ahorrar y proteger el medio ambiente también es protegerse.' },
      { title: '¿Qué es un seguro?', text: 'Pagás una prima y, si ocurre un daño que el contrato cubre, la aseguradora te responde.' },
      { title: 'Tipos de seguro', text: 'Microseguros: básicos y económicos. Completos: cubren más y cuestan más. Paramétricos: para pérdidas del campo por el clima.' },
    ],
    thisWeek: 'Hablá con tu familia: ¿qué haríamos si alguien se enferma o se pierde la cosecha?',
    url: `${SITE}modulo-4-asegurando-el-bienestar-de-nuestra-familia/`,
  },
  {
    id: 5, icon: '🏪', color: '#7A2E7A', name: 'Yo y Mi Negocio',
    idea: 'Un negocio necesita clientes, cuentas claras y efectivo disponible.',
    points: [
      { title: 'Conocé tu mercado', text: 'Mirá quién compra, qué necesita y qué hace bien la competencia.' },
      { title: 'Cuentas separadas', text: 'El dinero del negocio no es el de la casa. Si se mezclan, no sabés si ganás.' },
      { title: 'Cuatro pasos', text: 'Hacé un plan de ganancias, hacé uno de efectivo, comparalos con lo que pasó de verdad y corregí a tiempo.' },
      { title: 'Con qué empezar', text: 'Ahorros propios, préstamos de instituciones financieras o programas de apoyo con asesoría o capital semilla.' },
    ],
    thisWeek: 'Usá dos bolsas o dos cuadernos: uno para el negocio y otro para la casa.',
    url: `${SITE}modulo-5-yo-y-mi-negocio/`,
  },
  {
    id: 6, icon: '📱', color: '#4A5A68', name: 'Finanzas Plateadas',
    idea: 'Para la edad del retiro y para quien la acompaña: gastos claros, ahorro y cuentas seguras.',
    points: [
      { title: 'Presupuesto para el retiro', text: 'Con los años cambian los gastos. Hacé la lista de lo que entra y de lo que sale, y ajustala.' },
      { title: 'Un ahorro para imprevistos', text: 'Da tranquilidad y evita endeudarse por una medicina o una reparación.' },
      { title: 'Banca desde el teléfono', text: 'Sirve para pagar servicios, hacer transferencias y consultar saldos sin viajar.' },
      { title: 'Cuidá tus claves', text: 'No las compartás con nadie, activá la verificación en dos pasos, no entrés a tus cuentas desde wifi público y no abrás enlaces sospechosos.' },
    ],
    thisWeek: 'Enseñale a una persona mayor de tu familia a reconocer una llamada falsa.',
    url: `${SITE}modulo-6-finanzas-plateadas/`,
  },
]

export const moduleById = (id: ModuleId): LearnModule => MODULES[id - 1]!
export const moduleAnchor = (id: ModuleId): string => `modulo-${id}`
