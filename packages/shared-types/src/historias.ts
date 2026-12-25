// Historias del Campo. Viven aquí para que el servidor las siembre (y BFA pueda editarlas) y la app
// las muestre aunque no haya conexión.

export interface Historia {
  mascotaId:       string
  nombre:          string
  rubro:           string
  zona:            string
  saludo:          string
  origen:          string
  rubroDescripcion: string
  rubroStatLabel:  string
  rubroStatValue:  string
  rubroStatNote:   string
  desafios:        string[]
  bfaProducto:     string
  bfaDescripcion:  string
  retoJugador:     string
  // Indicates the content still uses default seed text and BFA hasn't validated yet
  pendingReview:   boolean
  /** 'persona' = historia de gente o microempresas; sin valor = capítulo de una mascota. */
  tipo?:            'persona' | 'mascota'
  emoji?:           string
  /** Narrador cuya voz lee la historia (id de mascota). */
  narrador?:        string
}

/** Personajes FICTICIOS, creados para enseñar los objetivos del juego y del BFA. Pendientes de validación. */
export const HISTORIAS_PERSONAS: Historia[] = [
  {
    mascotaId: 'persona_rosa',
    tipo: 'persona',
    emoji: '🍳',
    narrador: 'la_vaquita',
    nombre: 'Doña Rosa',
    rubro: 'Pupusería de mercado',
    zona: 'Oriente: mercado de San Miguel',
    saludo: 'Pase adelante. Soy Rosa, y con mi comal he sacado adelante a mi familia.',
    origen: 'Empecé con un comal prestado en una esquina del mercado. Vendía bien, pero el dinero del negocio y el de la casa se me iban juntos y nunca sabía cuánto ganaba.',
    rubroDescripcion: 'Un puesto de comida vive del día a día: comprar temprano, vender fresco y guardar algo para cuando las ventas bajan.',
    rubroStatLabel: 'Su meta',
    rubroStatValue: 'Un puesto propio y formal',
    rubroStatNote: 'Separar el dinero del negocio del de la casa',
    desafios: ['Vender todos los días para poder comprar al siguiente', 'Un prestamista que cobraba carísimo', 'No tener ahorro para una emergencia', 'Manejar todo en efectivo'],
    bfaProducto: 'Crédito Banca Micro y Mi Cuenta Simple',
    bfaDescripcion: 'Con un microcrédito compró un comal más grande y una refrigeradora. Con su cuenta guarda cada día una parte antes de gastar.',
    retoJugador: 'Como Rosa: antes de comprar otro contrato, dejá siempre un colchón de Dinero Fomento. Sin reserva, un imprevisto te hace vender lo que ya tenías.',
    pendingReview: true,
  },
  {
    mascotaId: 'persona_chepe',
    tipo: 'persona',
    emoji: '🌽',
    narrador: 'don_fomento',
    nombre: 'Don Chepe',
    rubro: 'Maíz y frijol',
    zona: 'Chalatenango',
    saludo: 'Buenas, joven. Soy Chepe. Sembrar es apostarle al cielo, pero se puede apostar con cabeza.',
    origen: 'Heredé dos manzanas de mi papá. Un año la sequía me dejó sin cosecha y sin con qué volver a sembrar. Ahí entendí que no bastaba con trabajar duro.',
    rubroDescripcion: 'El grano básico se siembra una o dos veces al año. Hay que pagar semilla y abono meses antes de ver el primer centavo.',
    rubroStatLabel: 'Su meta',
    rubroStatValue: 'Sembrar sin miedo a la sequía',
    rubroStatNote: 'Crédito para producir y seguro para resistir',
    desafios: ['Sequía en plena floración', 'Comprar insumos antes de vender', 'Vender barato por necesidad', 'Volver a empezar después de perder'],
    bfaProducto: 'Crédito Banca Agro y Produce Seguro',
    bfaDescripcion: 'El crédito agrícola le permite comprar semilla y abono a tiempo. El seguro le da respaldo cuando el clima juega en contra.',
    retoJugador: 'Mirá el medidor del clima como lo mira Chepe: en buen tiempo invertí, y antes de una tormenta guardá.',
    pendingReview: true,
  },
  {
    mascotaId: 'persona_marlon',
    tipo: 'persona',
    emoji: '🥬',
    narrador: 'don_cafe',
    nombre: 'Marlon',
    rubro: 'Hortalizas de un joven emprendedor',
    zona: 'La Libertad',
    saludo: '¡Qué onda! Soy Marlon. Empecé con un huerto en el patio y una alcancía.',
    origen: 'Al salir de bachillerato quería mi propio ingreso. Sembré rábano y cilantro en el patio de mi abuela y aprendí a anotar cada gasto.',
    rubroDescripcion: 'Las hortalizas dan cosechas cortas: se gana poco cada vez, pero muchas veces al año. La clave es reinvertir con orden.',
    rubroStatLabel: 'Su meta',
    rubroStatValue: 'Invernadero propio',
    rubroStatNote: 'Primero ahorrar, después crecer',
    desafios: ['No tener historial de crédito', 'La tentación de gastar la ganancia', 'Plagas en cultivos pequeños', 'Encontrar compradores fijos'],
    bfaProducto: 'Cuenta de Ahorro y App BFA Móvil',
    bfaDescripcion: 'Ahorra cada venta en su cuenta y revisa su saldo desde el teléfono. Ese orden le abre la puerta a su primer crédito.',
    retoJugador: 'Comprá barato y mejorá seguido: muchas propiedades pequeñas bien cuidadas también te llevan a la meta, como las cosechas cortas de Marlon.',
    pendingReview: true,
  },
  {
    mascotaId: 'persona_yesenia',
    tipo: 'persona',
    emoji: '🏪',
    narrador: 'la_canche',
    nombre: 'Niña Yesenia',
    rubro: 'Tienda de barrio',
    zona: 'Sonsonate',
    saludo: '¡Hola! Soy Yesenia. Mi tienda es pequeña, pero aquí se abastece toda la colonia.',
    origen: 'Abrí la tienda en la sala de mi casa. Cerré una vez porque fiaba demasiado y no llevaba cuentas. La volví a abrir con un plan.',
    rubroDescripcion: 'Una tienda gana por rotación: mucho producto que entra y sale. Si el dinero se queda en fiado, los estantes se quedan vacíos.',
    rubroStatLabel: 'Su meta',
    rubroStatValue: 'Ampliar la tienda',
    rubroStatNote: 'Dar empleo a alguien de la colonia',
    desafios: ['El fiado que no regresa', 'Estantes vacíos por falta de capital', 'Perder medio día yendo a pagar recibos', 'Competir con negocios grandes'],
    bfaProducto: 'Crédito Banca PYME y pago de colectores',
    bfaDescripcion: 'Con el crédito surtió la tienda y compró un congelador. Los canales del BFA le ahorran viajes y le ayudan a llevar sus cuentas.',
    retoJugador: 'Como Yesenia, buscá ingresos que se repitan: los canales y servicios del tablero cobran una y otra vez.',
    pendingReview: true,
  },
  {
    mascotaId: 'persona_alvarado',
    tipo: 'persona',
    emoji: '🧀',
    narrador: 'la_canche',
    nombre: 'Las hermanas Alvarado',
    rubro: 'Quesería artesanal',
    zona: 'Morazán',
    saludo: 'Somos tres hermanas. Ana hace el queso, Delmy lleva las cuentas y Sonia vende.',
    origen: 'Comenzamos comprando leche a un vecino y vendiendo queso casa por casa. Entramos a un grupo de ahorro comunitario y ahí juntamos el primer capital.',
    rubroDescripcion: 'La leche no espera: hay que procesarla el mismo día. Con equipo adecuado se aprovecha más y se vende más lejos.',
    rubroStatLabel: 'Su meta',
    rubroStatValue: 'Sala de procesamiento',
    rubroStatNote: 'Ahorro en grupo y crédito responsable',
    desafios: ['Producto que se arruina rápido', 'Cumplir con higiene y permisos', 'Ponerse de acuerdo para invertir', 'Proteger a la familia si alguien falta'],
    bfaProducto: 'Ahorro comunitario, Crédito Banca Agro y BFA Vida',
    bfaDescripcion: 'El grupo de ahorro les dio disciplina; el crédito, un cuarto frío. El seguro de vida protege a la familia que depende del negocio.',
    retoJugador: 'Diversificá y ahorrá como las tres: completar un grupo de propiedades vale más que comprar sin plan.',
    pendingReview: true,
  },
]

export const HISTORIAS_MASCOTAS: Historia[] = [
  {
    mascotaId: 'maicita', nombre: 'Maicita', rubro: 'Maíz', zona: 'Oriente: Usulután, San Miguel, La Unión',
    saludo: '¡Pues qué onda! Soy Maicita, la mazorca que alimenta cada hogar salvadoreño.',
    origen: 'Vengo de los maizales del oriente, donde la tierra todavía huele a tortilla recién hecha. Desde antes que llegara el BFA en 1973, mi familia ha sembrado el maíz que mantiene viva la mesa de El Salvador.',
    rubroDescripcion: 'El maíz no es solo un cultivo: es identidad. De cada cosecha sale el atol, la tortilla, los tamales — y miles de familias viven de él.',
    rubroStatLabel: 'Producción nacional anual', rubroStatValue: '≈ 700,000 TM', rubroStatNote: 'Cultivo de seguridad alimentaria',
    desafios: ['Sequías cada vez más largas', 'Costo creciente de fertilizantes', 'Precios bajos al productor', 'Plagas como el gusano cogollero'],
    bfaProducto: 'Crédito Granos Básicos BFA',
    bfaDescripcion: 'Financiamiento para insumos, semilla certificada y avío de cosecha — diseñado para el ciclo del maíz y frijol.',
    retoJugador: 'En AGROPOLY, completar el grupo de Occidente te da renta múltiple: igual que diversificar tu cosecha protege tu finca en la vida real.',
    pendingReview: true,
  },
  {
    mascotaId: 'don_cafe', nombre: 'Don Café', rubro: 'Café', zona: 'Cordilleras Apaneca-Ilamatepec y Tecapa-Chinameca',
    saludo: 'Buen día, joven. Soy Don Café — el grano que puso a El Salvador en el mapa del mundo.',
    origen: 'Mi historia es la historia del país: durante el siglo XX llegué a representar más de la mitad de las exportaciones nacionales. Hoy, aunque la roya y los precios me golpean, sigo dando trabajo en las alturas cafetaleras.',
    rubroDescripcion: 'El café salvadoreño es de altura, sombra y tradición. Cada quintal pasa por manos de pequeños caficultores que luchan por mantener la calidad ante la roya y el cambio climático.',
    rubroStatLabel: 'Aporte histórico al PIB', rubroStatValue: '≈ 5% (años pico)', rubroStatNote: 'Hoy menor pero estratégico',
    desafios: ['Roya y broca', 'Volatilidad del precio internacional', 'Renovación de cafetales viejos', 'Falta de relevo generacional'],
    bfaProducto: 'Crédito Renovación de Cafetales',
    bfaDescripcion: 'Financiamiento BFA para renovar plantaciones, sembrar variedades resistentes a roya y mejorar productividad.',
    retoJugador: 'En el juego, invertir en hoteles te da rentas muy altas — pero requiere paciencia. Lo mismo pasa con renovar un cafetal: la cosecha tarda 3 años, pero rinde por décadas.',
    pendingReview: true,
  },
  {
    mascotaId: 'la_vaquita', nombre: 'La Vaquita BFA', rubro: 'Ganadería y lácteos', zona: 'Sonsonate, La Unión, Chalatenango',
    saludo: '¡Muuu! Soy La Vaquita BFA — el orgullo del establo salvadoreño desde 1973.',
    origen: 'El BFA me dio nombre porque desde su fundación impulsó la modernización ganadera. Hoy somos miles de productores familiares que abastecemos leche, queso y carne para todo el país.',
    rubroDescripcion: 'El sector lácteo emplea decenas de miles de familias. La leche fresca de Sonsonate y Chalatenango llega cada mañana a las queserías artesanales que sostienen la economía rural.',
    rubroStatLabel: 'Ganaderos en el país', rubroStatValue: '≈ 27,000 productores', rubroStatNote: 'Mayoría son familias pequeñas',
    desafios: ['Costo de alimento balanceado', 'Calidad sanitaria del hato', 'Pasturas afectadas por sequía', 'Competencia de lácteos importados'],
    bfaProducto: 'Crédito Ganadero BFA',
    bfaDescripcion: 'Financiamiento para adquisición de vientres, mejoramiento genético, equipo de ordeño e infraestructura.',
    retoJugador: 'En AGROPOLY, construir casas antes que hoteles es estrategia segura. Igual que un ganadero: primero el establo y el pasto, luego la planta procesadora.',
    pendingReview: true,
  },
  {
    mascotaId: 'don_fomento', nombre: 'Don Fomento', rubro: 'Mecanización y agronegocio', zona: 'Llanuras y zonas planas: Zapotitán, Bajo Lempa, San Miguel',
    saludo: 'Bienvenido al campo, amigo. Soy Don Fomento — la maquinaria que modernizó el agro salvadoreño.',
    origen: 'Llegué con la fundación del BFA en 1973, cuando el país necesitaba pasar del azadón al tractor. Desde entonces represento el agronegocio organizado: caña, arroz, hortalizas a escala.',
    rubroDescripcion: 'La mecanización agrícola multiplica la productividad. Un tractor moderno hace en una mañana el trabajo de diez peones — pero el acceso a maquinaria sigue siendo limitado para muchos.',
    rubroStatLabel: 'Productos financiables BFA', rubroStatValue: 'Tractores, cosechadoras, riego', rubroStatNote: 'Maquinaria para producir más',
    desafios: ['Alto costo inicial de equipo', 'Mantenimiento técnico especializado', 'Capacitación de operadores', 'Repuestos importados'],
    bfaProducto: 'Crédito Equipos y Maquinaria Agrícola',
    bfaDescripcion: 'Financiamiento para adquirir maquinaria nueva o usada y pagarla con lo que produce.',
    retoJugador: 'En el juego, comprar propiedades caras al inicio limita tu flujo pero da renta alta después. La mecanización funciona igual: gran inversión, gran retorno multianual.',
    pendingReview: true,
  },
  {
    mascotaId: 'la_canche', nombre: 'La Canche', rubro: 'Agricultura familiar diversificada', zona: 'Cabañas, Chalatenango, Morazán',
    saludo: '¡Hola, vos! Soy La Canche — la milpa diversificada de la agricultura familiar.',
    origen: 'Represento a las familias que siembran maíz, frijol, ayote, loroco y hortalizas en parcelas pequeñas. Somos la mayoría de productores del país, los que mantenemos viva la cocina salvadoreña con productos frescos.',
    rubroDescripcion: 'La agricultura familiar abastece los mercados locales y garantiza variedad nutricional. No producimos a gran escala, pero somos la columna vertebral del consumo interno.',
    rubroStatLabel: 'Productores familiares', rubroStatValue: '≈ 325,000 familias', rubroStatNote: 'Pieza clave de seguridad alimentaria',
    desafios: ['Acceso limitado a mercados', 'Pérdidas post-cosecha', 'Falta de riego', 'Vulnerabilidad climática'],
    bfaProducto: 'Programa Agricultura Familiar',
    bfaDescripcion: 'Créditos pequeños, asistencia técnica y capacitación BFA orientados al pequeño productor diversificado.',
    retoJugador: 'En AGROPOLY, tener variedad de propiedades baratas también gana partidas — no solo las caras. La diversificación es estrategia, tanto en el tablero como en la milpa.',
    pendingReview: true,
  },
  {
    mascotaId: 'la_tormenta', nombre: 'La Tormenta', rubro: 'Resiliencia climática', zona: 'Zonas vulnerables: Bajo Lempa, costa, valles bajos',
    saludo: '⛈️ Soy La Tormenta — el reto climático que toda finca salvadoreña aprende a enfrentar.',
    origen: 'No soy mascota, soy realidad. Desde el huracán Mitch en 1998 hasta las tormentas tropicales recientes, mi paso ha redefinido cómo el agro debe planificar. El BFA respondió creando productos de recuperación post-desastre.',
    rubroDescripcion: 'El cambio climático intensifica fenómenos extremos: sequías más largas, tormentas más fuertes. La resiliencia ya no es opcional — es supervivencia productiva.',
    rubroStatLabel: 'Eventos relevantes SV', rubroStatValue: 'Mitch (1998), Ida (2009), Bonnie (2022)', rubroStatNote: 'Cada uno marcó política agrícola',
    desafios: ['Pérdida total de cosecha', 'Daño a infraestructura productiva', 'Descapitalización del productor', 'Adaptación de cultivos al nuevo clima'],
    bfaProducto: 'Seguro Agropecuario + Crédito Recuperación',
    bfaDescripcion: 'Seguro ante eventos climáticos y crédito para reactivar la producción después de un desastre.',
    retoJugador: 'En el juego, la carta climática puede multiplicar tu cosecha o arruinarla. Igual en la vida real: el agricultor que tiene seguro y reserva, sobrevive y crece.',
    pendingReview: true,
  },
]

export const HISTORIAS_SEED: Historia[] = [...HISTORIAS_PERSONAS, ...HISTORIAS_MASCOTAS]
