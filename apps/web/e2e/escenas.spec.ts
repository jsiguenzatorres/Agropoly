import { test, expect, type Page } from '@playwright/test'

// Las escenas cortas: a quién le salen, en qué orden y cuándo no.
// Las jugadas se simulan cambiando la partida guardada en memoria, para no depender de los dados.

test.describe.configure({ mode: 'default', timeout: 60_000 })   // de una en una: dibujar varias escenas a la vez ahoga al navegador de pruebas

async function play(page: Page, seed?: string) {
  // Sin el tablero 3D, que en un navegador sin tarjeta gráfica no deja correr nada más
  await page.route('**/components/three/GameScene.tsx*', r => r.fulfill({ contentType: 'application/javascript', body: 'export default () => null' }))
  await page.addInitScript(s => { if (s && !sessionStorage.getItem('puesta')) { sessionStorage.setItem('puesta', '1'); localStorage.setItem('agropoly:semilla', s) } }, seed)
  await page.goto('/lobby')
  await page.fill('input[placeholder="Nombre del jugador"]', 'Ana')
  await page.getByRole('button', { name: /Iniciar Partida/ }).click()
  await page.getByRole('button', { name: /saltar intro/i }).click()
  if (seed) return
  const check = page.getByTestId('check-skip')
  await check.click({ timeout: 8000 })
}
type Change = 'tormenta' | 'turno perdido' | 'gana la compu' | 'gano' | 'quiebro' | 'cae la compu'
const happen = (page: Page, what: Change) => page.evaluate(async change => {
  const path = '/src/store/gameStore.ts', { useGameStore } = await import(/* @vite-ignore */ path)
  useGameStore.setState((s: { pending: string; game: { winner: string | null; players: { id: string; isAI: boolean; position: number; jailed: boolean; jailTurns: number; bankrupt: boolean; balance: number }[] } }) => {
    const me = s.game.players.find(p => !p.isAI)!, other = s.game.players.find(p => p.isAI)!
    if (change === 'tormenta') Object.assign(me, { position: 10, jailed: true, jailTurns: 0 }), s.pending = 'end'
    if (change === 'turno perdido') me.jailTurns++
    if (change === 'cae la compu') Object.assign(other, { position: 10, jailed: true })
    if (change === 'quiebro') Object.assign(me, { bankrupt: true, balance: 0 })
    if (change === 'gano' || change === 'gana la compu') s.game.winner = change === 'gano' ? me.id : other.id, s.pending = 'game_over'
  })
}, what)
const scene = (page: Page, id: string) => page.locator(`[data-testid=scene][data-scene=${id}]`)

test('la tormenta lleva a la banca, y cada turno perdido se ve desde ahí', async ({ page }) => {
  await play(page)
  await happen(page, 'tormenta')
  await expect(scene(page, 'emergencia')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Te toca la banca.')).toBeVisible({ timeout: 15_000 })
  await expect(scene(page, 'emergencia')).toHaveCount(0, { timeout: 15_000 })
  await expect(page.getByTestId('on-bench')).toHaveCount(1)
  await happen(page, 'turno perdido')
  await expect(scene(page, 'banca')).toBeVisible({ timeout: 20_000 })
  await page.keyboard.press('Escape')   // se salta con el teclado
  await expect(scene(page, 'banca')).toHaveCount(0)
})

test('lo que le pasa a otro jugador no interrumpe', async ({ page }) => {
  await play(page)
  await happen(page, 'cae la compu')
  await expect(page.getByTestId('on-bench')).toHaveCount(1)
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('scene')).toHaveCount(0)
})

test('al ganar, primero la cosecha y después el resultado completo', async ({ page }) => {
  await play(page)
  await happen(page, 'gano')
  await expect(scene(page, 'gana')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('RESULTADO FINAL')).toHaveCount(0)
  await scene(page, 'gana').dispatchEvent('click')
  await expect(page.getByText('RESULTADO FINAL')).toBeVisible()
  await expect(page.getByTestId('seed-waiting')).toHaveCount(0)
})

test('quien no gana recibe el respaldo y su semilla brota en la siguiente partida', async ({ page }) => {
  await play(page)
  await happen(page, 'gana la compu')
  await expect(scene(page, 'apoyo')).toBeVisible({ timeout: 20_000 })
  await scene(page, 'apoyo').dispatchEvent('click')
  await expect(page.getByTestId('seed-waiting')).toBeVisible()
  await play(page, 'ahorrar')
  await expect(page.getByTestId('seed-card')).toContainText('Primero guardo, después gasto.')
  await page.getByRole('button', { name: /A sembrar otra vez/ }).click()
  await expect(page.getByTestId('seed-card')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('agropoly:semilla'))).toBeNull()
})

test('al quebrar, el respaldo sale antes del aviso', async ({ page }) => {
  await play(page)
  await happen(page, 'quiebro')
  await expect(scene(page, 'apoyo')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('😔 Quebraste')).toHaveCount(0)
  await scene(page, 'apoyo').dispatchEvent('click')
  await expect(page.getByText('😔 Quebraste')).toBeVisible()
})

test('con «reducir movimiento» no hay escenas y el resultado sale directo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await play(page)
  await happen(page, 'gana la compu')
  await expect(page.getByText('RESULTADO FINAL')).toBeVisible()
  await expect(page.getByTestId('scene')).toHaveCount(0)
  await expect(page.getByTestId('seed-waiting')).toBeVisible()
})

/** Lleva mi ficha a una casilla sin tirar los dados. */
const land = (page: Page, position: number) => page.evaluate(async position => {
  const path = '/src/store/gameStore.ts', { useGameStore } = await import(/* @vite-ignore */ path)
  useGameStore.setState((s: { pending: string; game: { players: { isAI: boolean; position: number }[] } }) => { s.game.players.find(p => !p.isAI)!.position = position; s.pending = 'end' })
}, position)

test('cada casilla especial tiene su escena, una vez por partida, e Inicio al dar la vuelta', async ({ page }) => {
  // Sin el recorrido en 3D de la carreta, por lo mismo que el tablero
  await page.route('**/components/three/BoardCinematicScene.tsx*', r => r.fulfill({ contentType: 'application/javascript', body: 'export default ({ onDone }) => { setTimeout(onDone, 0); return null }' }))
  await play(page)
  const see = async (position: number, id: string) => {
    await land(page, position)
    await expect(scene(page, id)).toBeVisible({ timeout: 20_000 })
    await scene(page, id).dispatchEvent('click')
    await expect(page.getByTestId('scene')).toHaveCount(0)
  }
  await see(4, 'agrario')
  await see(12, 'agricola')
  await see(20, 'feria')
  await land(page, 17)   // Tarjeta Cosecha: la primera vez
  await expect(scene(page, 'cosecha')).toBeVisible({ timeout: 20_000 })
  await scene(page, 'cosecha').dispatchEvent('click')
  await land(page, 21)
  await land(page, 17)   // la segunda vez ya no interrumpe
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('scene')).toHaveCount(0)
  await land(page, 39)
  await see(3, 'inicio')   // dio la vuelta
})
