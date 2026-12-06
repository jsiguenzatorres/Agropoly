# ADR-001 — Partida rápida de ~15 min

- **Estado:** PROPUESTO — **no implementado. Requiere aprobación de BFA antes de tocar código.**
- **Fecha:** 2026-12-05
- **Bloque:** Fase 5 · Bloque 9 (`MOBILE_PLAN.md`)

## Contexto

La partida clásica termina cuando alguien llega a un patrimonio neto de **ƒ5,000** (`WEALTH_VICTORY` en `packages/game-engine/src/board.ts`) o los demás quiebran, partiendo de ƒ1,500 (`STARTING_BALANCE`). En móvil, en aulas de 40 min o capacitaciones cortas, eso puede ser largo. Una partida rápida (~15 min) ayudaría a escuelas y talleres.

## Qué toca (por eso va aparte)

`WEALTH_VICTORY` es una **condición de victoria**. Cambiarla es cambiar una regla del juego educativo, y la regla R1 de la Fase 5 prohíbe hacerlo sin aprobación institucional.

## Propuesta (a validar con BFA)

| Aspecto | Clásica (sin cambios) | Rápida (propuesta) |
|---|---|---|
| Meta de patrimonio | ƒ5,000 | ƒ3,000 *(a calibrar con simulación)* |
| Dinero inicial | ƒ1,500 | ƒ1,500 (igual) |
| Selector | Por defecto | Opción en el lobby |
| Multijugador | Sin cambios | La sala guarda el modo y lo muestra a todos |

Alternativas por evaluar: meta menor + límite de rondas (gana quien tenga más patrimonio al final); o mantener la meta y empezar con propiedades repartidas.

## Diseño técnico (si se aprueba)

1. `WEALTH_VICTORY` pasa a ser `WEALTH_VICTORY_BY_MODE = { classic: 5000, quick: <valor> }`; `WEALTH_VICTORY` se conserva = clásica para no romper nada.
2. El modo viaja en el estado de partida (`GameState.mode`), con valor por defecto `classic` para partidas guardadas y salas existentes.
3. `gameStore` y `GameRoom` leen la meta según el modo; `audio-mix.ts` (tensión musical) también.
4. Pruebas del motor para ambos modos y simulación de 30+ partidas rápidas midiendo duración (turnos por jugador) antes de fijar el valor.
5. Texto breve para facilitadores (aula/capacitación).

## Riesgos

- Una meta menor favorece a quien compra rápido temprano; hay que simular el balance entre estrategias.
- Dos metas confunden el ranking/logros: las estadísticas y logros deben registrar el modo.
- Contenido educativo: BFA debe confirmar que la versión rápida mantiene el mensaje pedagógico.

## Decisión pendiente de BFA

1. ¿Se aprueba una modalidad rápida? 2. ¿Con qué meta o límite de rondas? 3. ¿Cuenta para ranking y logros?
