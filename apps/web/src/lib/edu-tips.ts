export interface EduTip {
  icon: string
  title: string
  body: string
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export const EDU_TIPS = {
  go_pass: (): EduTip => pick([
    {
      icon: '💰',
      title: 'Crédito BFA productivo',
      body: 'El BFA tiene créditos agrícolas para siembra, cosecha y compra de insumos. Preguntá las condiciones en tu agencia antes de firmar.',
    },
    {
      icon: '🏦',
      title: 'Cuenta de ahorro rural',
      body: 'Una cuenta de ahorro te ayuda a guardar la cosecha para después. Preguntá las condiciones en tu agencia BFA.',
    },
    {
      icon: '📈',
      title: 'Reinvertir el ƒ200',
      body: 'Cada vez que recibís ƒ200, considerá reinvertir en propiedades. El interés compuesto es tu mejor aliado.',
    },
  ]),

  buy: (): EduTip => pick([
    {
      icon: '🌾',
      title: 'Activo productivo',
      body: 'Las propiedades agrícolas generan renta pasiva. Diferente al consumo: la tierra trabaja por vos.',
    },
    {
      icon: '🏘️',
      title: 'Grupo completo = renta x2',
      body: 'Tener todas las propiedades de un grupo duplica la renta base y habilita construir mejoras.',
    },
    {
      icon: '🎯',
      title: 'Diversificación',
      body: 'No pongás todo en un solo grupo. La diversificación protege contra eventos negativos (Tarjetas de Imprevistos).',
    },
  ]),

  pay_rent: (): EduTip => pick([
    {
      icon: '💸',
      title: 'Costo de oportunidad',
      body: 'Pagar renta es perder ingreso. Por eso conviene ser dueño, no inquilino, cuando es viable.',
    },
    {
      icon: '🔄',
      title: 'Flujo de caja',
      body: 'En el campo y en el juego: cuidá el flujo de caja. Tener efectivo previene quiebras inesperadas.',
    },
  ]),

  pay_tax: (): EduTip => pick([
    {
      icon: '🏛️',
      title: 'Impuestos rurales',
      body: 'Los impuestos agrarios financian caminos, riego e infraestructura que beneficia al productor. Es inversión colectiva.',
    },
    {
      icon: '📋',
      title: 'Planificación fiscal',
      body: 'Reservá un 10-15% de tu ingreso agrícola para obligaciones tributarias. Evita sorpresas.',
    },
  ]),

  cosecha: (): EduTip => pick([
    {
      icon: '🌽',
      title: 'Buenos años de cosecha',
      body: 'En años de buena cosecha, ahorrá para los años malos. Preguntá en el BFA por el depósito a plazo.',
    },
    {
      icon: '🤝',
      title: 'Cooperativas BFA',
      body: 'Asociarse a cooperativas reduce costos de insumos y mejora precios de venta. El BFA financia cooperativas.',
    },
  ]),

  riesgo: (): EduTip => pick([
    {
      icon: '🌪️',
      title: 'Seguro agrícola BFA',
      body: 'Un seguro agrícola protege tu inversión cuando el clima juega en contra. Preguntá en el BFA qué cubre.',
    },
    {
      icon: '⚖️',
      title: 'Fondo de emergencia',
      body: 'Tené siempre un fondo de 3-6 meses de gastos. Los riesgos en el campo son reales e impredecibles.',
    },
  ]),

  jail: (): EduTip => ({
    icon: '🚨',
    title: 'Línea de crédito de emergencia',
    body: 'Si el clima te golpea, acercate al BFA a preguntar qué apoyo hay para tu caso.',
  }),

  build: (): EduTip => pick([
    {
      icon: '🏗️',
      title: 'Crédito para mejoras',
      body: 'Las mejoras (silos, riego, invernaderos) aumentan tu productividad. Preguntá en el BFA cómo financiarlas.',
    },
    {
      icon: '📊',
      title: 'Renta exponencial',
      body: 'Cada casa multiplica la renta. Hotel = 5x casas. Construir es el camino más rápido al dominio del tablero.',
    },
  ]),
} as const
