# AGROPOLY BFA — Propuesta de educación financiera

**Estado al 25 de diciembre de 2026:** fases 0 y 1 hechas, sección Aprende hecha y feria de muestra hecha, todo en `main` y publicado en la web. **Los textos todavía no los ha validado el BFA** (E42). La fase 2 y el resto de la feria son propuesta. Ninguna regla cambió. Lo que necesita decisión está **al final**.

## La idea en una frase

Que el jugador aprenda de **lo que decide y de lo que le pasa después**, no de los textos que lee.

> **Decidí → Viví la consecuencia → Entendé por qué → Llevátelo a tu vida**

## 1. Qué enseñaba el juego antes de estos cambios

La página oficial de AGROPOLY dice que el juego trata sobre **ahorro, microcrédito, créditos, Cuenta Fomentito, Cuenta Simple y seguros** [1]. En las reglas digitales no existe ninguno: no se puede ahorrar, pedir un crédito con interés ni asegurarse. Solo se mencionan en textos.

### El juego premia lo contrario de lo que aconseja

El tutorial dice "Reserva de efectivo siempre" y un consejo recomienda un fondo de emergencia. Se simularon 4,000 partidas entre computadoras con la **misma estrategia**, sentadas al azar, cambiando solo cuánto dinero guarda cada una:

| Reserva que mantiene | Partidas que gana (lo parejo sería 25 %) |
|---|---|
| ƒ0, gasta todo | **29 %** |
| ƒ150 | 28 % |
| ƒ300 | 25 % |
| ƒ500 | **18 %** |

La causa es que quedarse sin efectivo casi no cuesta: se hipoteca y se recupera pagando 10 % más. Quien juega para ganar aprende a no guardar nada. **Por eso agregar más consejos o preguntas no alcanza.**

### Otros problemas encontrados

Los números 1 a 4 y 6 a 8 quedaron corregidos en las fases 0 y 1. El 5 se resuelve en la fase 2, porque cambia cómo se cuenta el patrimonio.

| # | Problema | Dónde |
|---|---|---|
| 1 | La tarjeta "Crédito BFA aprobado. Cobra ƒ200" enseña que un crédito es un regalo: nunca se devuelve. | `game-engine/src/cards.ts` (c01) |
| 2 | En 9 de las 10 preguntas del juego la respuesta correcta es la **B** y las opciones no se barajan. | `web/src/lib/glosario.ts`, `QuizModal.tsx` |
| 3 | Los consejos salen al azar según la casilla, sin mirar qué hizo el jugador ni cuánto dinero tiene. | `GameHUD.tsx`, `edu-tips.ts` |
| 4 | El consejo "Costo de oportunidad" define mal el concepto; otro habla de interés compuesto, que no existe en el juego. | `edu-tips.ts` |
| 5 | El glosario define patrimonio como "bienes menos deudas", pero el juego cuenta en ƒ0 una propiedad hipotecada. | `game-engine/src/rules.ts` (`getNetWorth`) |
| 6 | Las preguntas solo salen jugando solo, y no se guarda si la respuesta fue correcta. | `gameStore.ts` |
| 7 | El panel tiene "Conceptos vistos", pero el juego nunca envía ese dato: siempre marca 0. | evento `concept_learned` |
| 8 | El Modo Educativo viene apagado. | `lobby.tsx` |

Los problemas 6 y 7 significan que hoy **no se puede demostrar** la meta de 5,000 personas capacitadas al año.

## 2. Qué funciona según la evidencia

| Hallazgo | Qué implica para AGROPOLY |
|---|---|
| Agricultores de China que jugaron un juego de seguros contrataron un seguro real **48 % más**. Los autores lo atribuyen a haber vivido la experiencia en el juego, no a que se les explicaran los beneficios [2]. | El seguro y el "año malo" tienen que **vivirse** en la partida. |
| La educación financiera funciona mejor en el "momento enseñable", ligada a una decisión inmediata, y peor cuando es obligatoria [3]. | Hablar justo antes de decidir. Nada que bloquee el juego. |
| En un experimento con universitarios (lo terminaron 488 de 704), una simulación de inversiones con avisos breves sobre sus decisiones logró un efecto de 0.5 desviaciones, contra 0.25–0.30 de la simulación sola [4]. Es un estudio preliminar. | Los avisos ayudan si hablan de la jugada. |
| Las reglas simples dieron más resultado que la contabilidad formal en microempresarios con menos formación [5]. | Cinco reglas de oro, no 30 definiciones. |
| Un juego financiero digital enseñó **lo mismo o un poco menos** que un folleto en conocimiento [6]. | El juego solo no basta: hace falta el cierre y un facilitador. |

**Expectativa realista:** los estudios encuentran efectos positivos pero modestos sobre la conducta. Una partida abre la puerta; no "capacita" por sí sola.

### El BFA ya tiene la mitad del camino

- Su programa "Educación Financiera con enfoque Rural", con la Sparkassenstiftung alemana, usa **simuladores de ahorro y de microempresa**, y en 2022 tenía 50 facilitadores [7]. La página del programa sigue publicada, con videos de junio de 2025 [13].
- El simulador de ahorro de esa fundación pone a cada equipo a manejar el presupuesto de una familia, con una **meta elegida al inicio** e imprevistos [8]. El de agricultores maneja el riesgo con ahorro, crédito y seguro [9].

La propuesta toma esa mecánica probada y la lleva al tablero de AGROPOLY.

### Por qué importa en El Salvador (encuesta del BCR, 2025)

- Si pierde su ingreso, 27.1 % cubre una semana o menos y otro 34.7 % hasta un mes [10].
- Solo 22.4 % tiene algún seguro, y 54.9 % de los préstamos fue para consumo [11].
- La alfabetización financiera obtuvo 14.3 de 21 puntos [12].

## 3. Qué se enseña: cinco hábitos

Cada uno tiene una regla de oro que se repite con las mismas palabras en todo el juego.

| Hábito | Regla de oro | Cómo se vive en la partida | Módulo del programa BFA [7] |
|---|---|---|---|
| **Ahorrar** | "Primero guardo, después gasto." | Cuenta Fomentito, reserva | Ventajas del ahorro |
| **Planear** | "Antes de comprar, miro cuánto me queda." | Compras, mejoras, meta familiar | Presupuesto familiar |
| **Pedir prestado con cabeza** | "Pido para producir y sé cuánto devuelvo en total." | Crédito, hipoteca | Uso de productos; microempresa |
| **Protegerse** | "No pongo todo en un solo lugar y aseguro lo que no podría volver a pagar." | Seguro, año malo | Uso de productos |
| **Preguntar** | "Si prometen mucho y rápido, pregunto y desconfío." | Tarjetas de oferta engañosa | Derechos y deberes del usuario |

## 4. La propuesta: tres piezas

### Pieza A — Maicita pregunta en el momento justo *(no cambia reglas; hecha)*

Reemplaza los consejos al azar. Aparece solo cuando la jugada tiene algo que enseñar, con los números de **ese** jugador, y nunca impide jugar.

| Cuándo | Qué dice | Si después pasa algo |
|---|---|---|
| Va a comprar y le quedaría menos de ƒ200 | "Te van a quedar ƒ80. Un imprevisto cuesta ƒ119 en promedio. ¿Comprás igual?" | "Te faltan ƒ70. En el turno 6 te quedaste con ƒ80 por comprar Metapán." |
| Acaba de hipotecar | "Recibís ƒ100 y para recuperarla pagás ƒ110. ¿Para qué la vas a usar?" | Al levantarla: "Ese dinero te costó ƒ10." |
| Puja por encima del valor | "Ya pasaste su precio (ƒ200). ¿Cuánto es tu máximo?" | En el cierre, si pagó de más |
| Todo invertido en un solo grupo | "Si nadie cae ahí, no te entra nada." | Si pasa 3 vueltas sin cobrar renta |
| Le entra dinero y tiene hipotecas | "¿Qué te conviene primero: pagar o comprar?" | — |
| Resistió un golpe gracias a su reserva | "Pagaste ƒ200 sin vender nada. Para eso era la reserva." | — |

- Máximo **una pregunta cada tres turnos** y ninguna repetida en la partida, para que no canse.
- También debe **felicitar** la buena decisión, no solo advertir.
- Funciona sin Internet: son reglas fijas, sin inteligencia artificial.

### Pieza B — "Tu finca en tres decisiones" *(no cambia reglas; hecha)*

Al terminar, antes de "Nueva partida":

1. **Las tres decisiones que más pesaron**, con su efecto en ƒ. Por ejemplo: "Guardaste ƒ300 en el turno 9 y eso evitó hipotecar Sonsonate".
2. **Tus cinco hábitos:** lo hiciste bien, a medias o por practicar.
3. **Un compromiso para la vida real**, a elegir entre tres. Por ejemplo: "Esta semana voy a anotar en qué gasto". No se guarda con nombre.

Para grupos, una **hoja del facilitador** imprimible: 10 minutos de preguntas, 30 de partida y 15 de conversación, con tres preguntas de cierre: ¿qué decisión cambiarías?, ¿te ha pasado algo parecido en tu casa?, ¿qué vas a hacer distinto?

### Pieza C — Modo "Finca Familiar" *(cambia reglas: requiere aprobación del BFA)*

Es la pieza que hace que guardar **deje de ser un castigo** y que asegurarse **convenga**. Sería **opcional**, igual que el límite de turnos; el modo clásico queda intacto.

Cada vuelta al tablero es **un año de la finca**. Al pasar por INICIO se abre una sola pantalla, **Cierre de año**, de unos 20 segundos:

1. Cobrás tus ƒ200.
2. Pagás la cuota del crédito, si tenés uno.
3. **Ahorrás:** elegís cuánto queda en tu Cuenta Fomentito. Gana 10 % por año y se puede retirar cuando quieras.
4. **Te asegurás o no:** la prima cuesta 2.5 % del valor de tus propiedades.
5. **Sale el clima del año:** en 1 de cada 6 toca un año malo y perdés 30 % del valor de tus propiedades. Si tenés seguro, pagás solo la quinta parte.

Además:

- **Meta familiar** elegida al empezar (los estudios de los hijos, el riego, la casa). Cumplirla da un reconocimiento propio, aunque no ganés la partida.
- **Crédito para producir**, solo para comprar o mejorar. Antes de firmar muestra el total: "Recibís ƒ300, pagás 3 cuotas de ƒ115: devolvés ƒ345". Reemplaza la tarjeta del "crédito regalado".

#### Comprobado en simulación

Se simularon 4,000 partidas entre computadoras, sentadas al azar, con los números de arriba:

| Cómo juega | Gana | Quiebra |
|---|---|---|
| Gasta todo, sin seguro | 20 % | 15 % |
| Gasta todo, con seguro | 26 % | 10 % |
| Guarda ƒ300, sin seguro | 24 % | 10 % |
| **Guarda ƒ300 y se asegura** | **30 %** | **8 %** |

- **Control:** sin las reglas nuevas, tener o no seguro da lo mismo (27 y 27 %; 23 y 22 %), así que la diferencia viene de las reglas.
- **Si todos se aseguran, guardar ya no hace perder, pero tampoco da una ventaja clara:** guardar ƒ0, ƒ200, ƒ400 u ƒ800 gana entre 24 y 27 %. Lo que sí cambia son las ventas de apuro: de 2.4 por partida sin reserva a 0.3 con ƒ400.
- **La partida casi no se alarga:** alrededor de 4 % más turnos.

**Límites de esta prueba:** son computadoras, no personas; no se intercambiaron propiedades; el margen de error es de unos 1.5 puntos; y **el crédito y la meta familiar no se simularon todavía**.

**Honestidad con el jugador:** con una prima a precio completo, quien se aseguraba ganaba **menos** y las quiebras casi no bajaban. Por eso aquí cuesta la mitad: es un seguro subsidiado, y la pantalla debe decirlo. El 10 %, la prima y el crédito son **números del juego**, no condiciones del BFA; eso también se avisa.

## 5. Aprende Educación Financiera BFA y La Feria de Don Fomento

### Qué enseña el BFA y cómo quedó aplicado

El programa del banco tiene seis módulos con videos cortos [13]. Todo lo que dice el juego parte de ahí, resumido con palabras propias. **El BFA tiene que validar los textos antes de usarlos con público.**

| Módulo del BFA | Lo central | Dónde está en el juego |
|---|---|---|
| 1. Cuidando Nuestros Recursos | Necesidades y deseos, gastos hormiga, presupuesto con 10 % para ahorro, esperar 24 horas, anotar gastos una semana | Hábito Planear · compromisos del cierre · 2 puestos de la feria |
| 2. Ahorrando Para Nuestro Futuro | Meta con fecha y monto; diferencia entre colchón, alcancía e institución financiera | Hábito Ahorrar · 1 puesto |
| 3. El Buen Manejo de la Deuda | Deuda que produce o que consume; mirar el costo total y no la cuota | Hábito Pedir prestado con cabeza · 1 puesto |
| 4. Asegurando el Bienestar de Nuestra Familia | Riesgo es probabilidad por efecto; ahorro y seguro según el golpe | Hábito Protegerse · 1 puesto |
| 5. Yo y Mi Negocio | Plan de ganancias, flujo de efectivo, dinero del negocio aparte del de la casa | 1 puesto. **El tablero todavía no lo enseña** |
| 6. Finanzas Plateadas | Retiro, fondo de emergencia, canales electrónicos seguros | Hábito Preguntar · 1 puesto |

Cambios que salieron de esta revisión: la meta del 10 % en el compromiso de ahorro, y al final de cada partida se recomienda el módulo que más le sirve a ese jugador.

**Límite de la revisión:** de los videos se leyó lo que aparece en pantalla, no el audio. El portal de educación financiera de la Superintendencia no respondió el día de la consulta.

### La sección del menú *(hecha)*

Botón **Aprende Educación Financiera BFA** en la portada. Cada módulo tiene la idea central, cuatro puntos, algo para hacer esta semana, su puesto en la feria y el enlace al video oficial. Todo funciona sin Internet, menos los videos.

### El juego adicional: La Feria de Don Fomento

**La idea.** Una colección de juegos de segundos, como las que popularizó WarioWare [14]: una sola palabra dice qué hacer, y cada juego se mira y se juega distinto. Aquí es una feria patronal: cada módulo del BFA es un **puesto**, Don Fomento es el anfitrión y cada acierto enciende un foco de la feria.

**Tres diferencias a propósito**, porque el fin es enseñar:

1. **Nadie queda eliminado.** Quien más falla es quien más necesita seguir jugando.
2. **Después de cada juego se dice la idea en una frase**, se gane o se pierda. Lo que se gana debe ser lo que conviene hacer en la vida.
3. **Hay modo con calma, sin reloj**, para personas mayores o que leen despacio.

**Lo que no hace:** un juego de diez segundos sirve para reconocer una situación, no para aprender a hacer un presupuesto. Por eso acompaña al tablero y a los módulos; no los reemplaza.

#### Los juegos

Los 7 marcados ✅ ya se pueden jugar como muestra. Los demás son propuesta.

| Módulo | Orden | Cómo se juega | Qué deja | Estado |
|---|---|---|---|---|
| 1 | **¡Aplastá!** | Desde arriba: tocar solo las hormigas que se llevan gastos pequeños, no las de lo necesario | Lo pequeño de todos los días suma | ✅ |
| 1 | **¡Aguantá!** | Un anuncio insiste: se gana **sin tocar nada** | Esperar 24 horas | ✅ |
| 1 | ¡Repartí! | Llenar tres frascos: fijo, variable y ahorro | El presupuesto empieza por lo fijo y el ahorro | Propuesta |
| 2 | **¡Guardá!** | De lado: mover la alcancía, atrapar monedas y esquivar antojos | Apartar primero | ✅ |
| 2 | ¡Dividí! | Partir una meta en cuotas de ahorro hasta que quepan en el mes | Una meta con fecha se vuelve posible | Propuesta |
| 2 | ¡Elegí! | Llevar el dinero al colchón, la alcancía o la agencia según para qué es | Cada lugar tiene ventajas y riesgos | Propuesta |
| 3 | **¡Compará!** | Dos ofertas frente a frente: cuál cuesta menos en total | Cuota por meses | ✅ |
| 3 | ¡Clasificá! | Banda que avanza: deuda que produce o que solo consume | Para qué se pide | Propuesta |
| 3 | ¡Frená! | Carreta cuesta abajo: frenar antes de que las cuotas pasen de lo que sobra | Saber cuánto se puede pagar | Propuesta |
| 4 | **¡Cubrite!** | Cae un golpe: escoger el escudo que lo cubre | Ahorro para lo pequeño, seguro para lo grande | ✅ |
| 4 | ¡Encontrá! | Con lupa: hallar en la póliza lo que no cubre | Leer antes de firmar | Propuesta |
| 4 | ¡Ordená! | Ubicar riesgos según qué tan probables y qué tan graves son | Qué cubrir primero | Propuesta |
| 5 | **¡Separá!** | Deslizar cada gasto a la casa o al negocio | Saber si el negocio gana | ✅ |
| 5 | ¡Cobrá! | Poner precio a las pupusas sin quedar debajo del costo | La ganancia sale después de los costos | Propuesta |
| 5 | ¡Equilibrá! | Mover cobros y pagos para que la caja nunca llegue a cero | Vender no es lo mismo que tener efectivo | Propuesta |
| 6 | **¡Colgá!** | Pantalla de teléfono: contestar lo normal y colgar la estafa | Nadie serio pide la clave ni un adelanto | ✅ |
| 6 | ¡Cortá! | Revisar mensajes y cortar el enlace falso | Mirar la dirección antes de tocar | Propuesta |
| 6 | ¡Cerrá! | Cerrar la sesión y tapar la clave antes de que alguien mire | Cuidar los canales electrónicos | Propuesta |

**Juego grande, "El mes de la familia"** *(propuesta)*: cierra la vuelta y dura cerca de un minuto. Llega el ingreso, se reparte, aparecen un antojo, una oferta de crédito, un golpe y una llamada sospechosa. Usa las seis ideas juntas; es donde se ve si se aprendió.

#### Formas de jugar

| Forma | Para quién | Estado |
|---|---|---|
| Vuelta completa, cada una más rápida | Una persona | ✅ |
| Un solo puesto | Quien acaba de leer un módulo | ✅ |
| Con calma, sin reloj | Mayores, lectura lenta | ✅ |
| Duelo en el mismo celular, pantalla partida | Dos personas | Propuesta |
| Feria en grupo, todos el mismo juego a la vez | 2 a 6 en línea, o un taller con proyector | Propuesta |

**Con el tablero:** se puede ofrecer mientras se espera en la sala o al terminar. Meterla *dentro* de la partida con premios cambia las reglas y necesita aprobación del BFA; además, no conviene pagar ƒ por acertar (sección 8).

#### Otros temas después

La feria se arma con una lista de juegos, así que otro tema es **otra lista y otros colores**, no otro programa. El candidato natural es el Programa de Educación Ambiental del BFA (agricultura sostenible, tecnología agropecuaria) [15]. Primero conviene terminar y probar esta.

## 6. Cómo medir que funciona

| Qué | Cómo |
|---|---|
| Conocimiento | Las mismas 5 preguntas antes y después, una por hábito, con las opciones barajadas |
| Conducta en el juego | Cuánto le queda al comprar, ventas de apuro, si se aseguró, si comparó el costo del crédito |
| Mejora | La misma medida entre la primera y la tercera partida. *El dato se guarda; falta mostrarlo en el panel* |
| Vida real | En los grupos con facilitador, una pregunta un mes después: ¿cumpliste tu compromiso? |

**Persona capacitada** (propuesta para la meta de 5,000): terminó una partida, vio su cierre y respondió bien 4 de las 5 preguntas. El panel ya la cuenta, pero como no se guardan nombres, **quien juega dos días distintos se cuenta dos veces**: es una aproximación.

Como hay menores de edad, todo se guarda **sin nombre** y sumado.

## 7. Plan de trabajo

**Modelo** = con cuál conviene ejecutar cada tarea.

### Fase 0 — Dejar de enseñar mal *(hecha)*

| # | Tarea | Modelo |
|---|---|---|
| E01 | Barajar las opciones de las preguntas (ya se hace en el reto diario). | Haiku |
| E02 | Corregir los consejos y preguntas equivocados. **Falta que el BFA los valide.** | Sonnet |
| E03 | Tarjeta c01: cambiar el texto para que no sea un crédito regalado, sin tocar el monto. | Haiku |

### Fase 1 — Piezas A y B *(hecha)*

| # | Tarea | Modelo |
|---|---|---|
| E10 | `web/src/lib/coach.ts`: funciones puras que miran la partida y dicen qué hábito toca, con pruebas. Sirve para jugar solo y en línea. | Opus |
| E11 | `web/src/lib/diary.ts`: diario de decisiones que une cada decisión con su consecuencia. | Opus |
| E12 | `CoachCard.tsx` reemplaza a `EduTipOverlay`, con la voz de Maicita. | Sonnet |
| E13 | Cierre "Tu finca en tres decisiones" en `VictoryScreen.tsx`. | Sonnet |
| E14 | Preguntas de antes y después, y sección Aprendizaje en el panel. | Sonnet |
| E15 | Hoja del facilitador imprimible. | Haiku |
| E16 | Modo Educativo encendido de entrada; se puede apagar. | Haiku |

### Fase 2 — Modo Finca Familiar *(requiere aprobación del BFA, grande)*

| # | Tarea | Modelo |
|---|---|---|
| E20 | Simular crédito y meta familiar, y ajustar los números **antes** de programar pantallas. | Opus |
| E21 | Motor: `closeYear()` en `game-engine`, estado nuevo en el servidor y patrimonio = bienes menos deudas (solo en este modo). | Opus |
| E22 | Pantalla Cierre de año. En línea usa el reloj del turno; si alguien no contesta, se repite lo del año anterior. | Sonnet |
| E23 | Tres rivales con personalidad: ahorrador, arriesgado y equilibrado (ya estaban en la propuesta original del juego). | Sonnet |
| E24 | Tarjetas de oferta engañosa para el hábito "Preguntar". | Haiku |
| E25 | Pruebas de extremo a extremo y comprobar que el modo clásico no cambió. | Sonnet |

### Fase 3 — Piloto

Un grupo de 20 a 30 jóvenes y uno de empleados, con facilitador. Comparar las preguntas de antes y después, y corregir lo que no se entienda. Lo organiza el BFA.

### Fase 4 — Aprende y La Feria *(contenido por validar con el BFA)*

| # | Tarea | Modelo | Estado |
|---|---|---|---|
| E40 | Sección Aprende con los seis módulos, desde la portada. | Opus | Hecha |
| E41 | Feria de muestra: 7 juegos, los 6 módulos, modo con calma y pruebas. | Opus | Hecha |
| E42 | El BFA valida textos, nombre de la feria y ejemplos de estafa. | — | Pendiente del BFA |
| E43 | Probar la muestra con 5 a 10 personas, incluidas mayores: ¿entienden la orden sin ayuda?, ¿recuerdan la idea al día siguiente? | — | Pendiente |
| E44 | Los 11 juegos que faltan, sobre el patrón de `web/src/feria/games.tsx`. | Sonnet | Propuesta |
| E45 | Juego grande "El mes de la familia". | Opus | Propuesta |
| E46 | Duelo en el mismo celular. | Sonnet | Propuesta |
| E47 | Feria en grupo en línea (sala nueva, mismo reloj para todos). | Opus | Propuesta |
| E48 | Medir por juego cuántos aciertan, sin nombre, y mostrarlo en el panel. Hoy la feria no guarda nada en el servidor. | Sonnet | Propuesta |
| E49 | Voces y sonidos propios de la feria. | Sonnet | Propuesta |
| E50 | Videos dentro del juego para la red interna, **si el BFA entrega los archivos**. | Sonnet | Propuesta |

Orden recomendado: E42 y E43 antes que E44. Es más barato corregir 7 juegos que 18.

### Fase 5 — Escenas cortas *(textos por validar con el BFA)*

Animaciones breves, con la figura de quien juega como protagonista y una idea para llevar. No cambian reglas ni regalan dinero. Las ve solo la persona a quien le pasa, se saltan con un toque y no salen con «reducir movimiento» ni con las animaciones apagadas.

| # | Tarea | Modelo | Estado |
|---|---|---|---|
| E60 | Reproductor con cámara (`web/src/scenes/`), Emergencia Climática e Imprevistos. La segunda vez en la misma partida sale solo el remate. | Opus | Hecha |
| E61 | La banca: quien pierde turnos espera sentado, en la escena y en el tablero, viendo jugar a los demás. | Opus | Hecha |
| E62 | Final de quien gana (la gran cosecha) y de quien no gana (el respaldo del BFA). La idea por practicar queda como semilla y brota al empezar la próxima partida. | Opus | Hecha |
| E63 | El BFA valida los textos. El respaldo dice «en el juego» para que nadie lo lea como un crédito prometido. | — | Pendiente del BFA |
| E64 | Las otras casillas: Inicio (al caer o al dar la vuelta), Tarjeta Cosecha, Impuesto Agrario, Impuesto de Lujo, Canal BFA, Servicio BFA Agrícola y Ganadero, y Feria del Campo. Cada una sale **una vez por partida**, para no interrumpir a cada rato. | Sonnet | Hecha |
| E65 | Ajustes de texto de las casillas después de verlas en partida (las pruebas salieron con E64). | Haiku | Pendiente |

## 8. Lo que no recomiendo

- **Más preguntas sueltas.** Interrumpen y no cambian cómo se juega. El reto diario ya cubre ese espacio.
- **Un tutor con inteligencia artificial.** La red del BFA no tiene Internet y podría dar un consejo financiero equivocado en nombre del banco.
- **Usar tasas reales del BFA.** Cambian, y el juego se volvería publicidad desactualizada.
- **Pagar ƒ por responder bien.** Mezcla premio con aprendizaje y desbalancea la partida.

## 9. Decisiones

| # | Decisión | Recomendación |
|---|---|---|
| F1 | ¿Empezar con las fases 0 y 1? | Aprobado y hecho. |
| F2 | ¿Llevar el modo Finca Familiar al BFA? | **Sí, como modo opcional**, con la tabla de la simulación. Sin él, el juego sigue premiando gastar todo. |
| F3 | ¿Para quién se escribe primero? | **Jóvenes de 9 a 19 años**, el público oficial. Los adultos usan lo mismo con otros ejemplos. |
| F4 | ¿Se puede usar el nombre Cuenta Fomentito dentro de las reglas? | Lo decide el BFA; ya aparece en su página de AGROPOLY. |
| F5 | ¿Publicar Aprende y la feria de muestra? | Publicado el 25 de diciembre de 2026. Falta que el BFA valide los textos, porque hablan en su nombre. |
| F6 | ¿Completar los 18 juegos? | **Después de probar la muestra** con personas reales. |
| F7 | ¿Se queda el nombre "La Feria de Don Fomento"? | Lo decide el BFA. Conviene no usar nombres, personajes ni dibujos de Nintendo: solo se toma la idea de juegos cortos. |

## Fuentes

1. BFA, [página oficial de AGROPOLY](https://www.bfa.gob.sv/agropoly/).
2. Cai y Song, 2013, [Do Hypothetical Experiences Affect Real Financial Decisions?](https://mpra.ub.uni-muenchen.de/46862/) (resumen).
3. Kaiser y Menkhoff, 2017, [Does Financial Education Impact Financial Literacy and Financial Behavior, and If So, When?](https://documents1.worldbank.org/curated/en/144551502300810101/pdf/WPS8161.pdf), Banco Mundial. Analiza 126 estudios.
4. Iannotta, Hartinger y Agasisti, 2026, [Pop-ups Pay Off](https://download.uni-mainz.de/RePEc/pdf/Discussion_Paper_2603.pdf). Sin revisión por pares.
5. Drexler, Fischer y Schoar, 2014, [Keeping It Simple](https://www.aeaweb.org/articles?id=10.1257/app.6.2.1).
6. RAND, 2012, [Can Games Build Financial Capability?](https://www.rand.org/content/dam/rand/pubs/working_papers/2012/RAND_WR963.pdf) (juego Farm Blitz, 207 participantes).
7. La Página, 6 de octubre de 2022, [BFA es pionero en educación financiera con enfoque rural](https://lapagina.com.sv/nacionales/bfa-es-pionero-en-educacion-financiera-con-enfoque-rural/).
8. Sparkassenstiftung, [Savings Game](https://www.sparkassenstiftung.de/en/media/news/detail/savings-game-sparkassenstiftung-fuer-internationale-kooperation-extends-its-offer-of-business-simulation-games-487).
9. Sparkassenstiftung, [Farmers Business Game](https://www.sparkassenstiftung.de/en/products/business-games/farmers-business-game).
10. El Mundo, 10 de enero de 2026, [encuesta del BCR: gastos sin ingresos](https://diario.elmundo.sv/economia/el-34-7-de-los-salvadorenos-puede-cubrir-sus-gastos-hasta-un-mes-sin-endeudarse-si-pierde-sus-ingresos).
11. El Mundo, 7 de enero de 2026, [encuesta del BCR: ahorro, préstamos y seguros](https://diario.elmundo.sv/economia/casi-la-mitad-de-los-salvadorenos-ya-tiene-cuenta-de-ahorro).
12. El Diario de Hoy, 24 de enero de 2026, [encuesta del BCR: ahorro y alfabetización financiera](https://www.eldiariodehoy.com/negocios/ingresos-insuficientes-frenan-el-ahorro-segun-encuesta-del-banco-central-de-reserva/58467/2026/).
13. BFA, [Programa de Educación Financiera](https://www.bfa.gob.sv/programas/programa-de-educacion-financiera/), seis módulos con videos.
14. Wikipedia, [WarioWare](https://en.wikipedia.org/wiki/WarioWare), referencia de los juegos de segundos.
15. BFA, [Programa de Educación Ambiental](https://www.bfa.gob.sv/programas/programa-de-educacion-ambiental/).
16. Superintendencia del Sistema Financiero, 2020, [Alertas de fraude](https://ssf.gob.sv/descargas/Alertas_de_Fraude/Alertas_de_Fraude_septiembre.pdf). Base de los casos de "¡Colgá!".
