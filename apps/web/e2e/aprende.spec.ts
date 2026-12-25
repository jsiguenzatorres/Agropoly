import { test, expect, type Page } from '@playwright/test'

/** Juega el puesto que esté en pantalla. */
async function play(page: Page, id: string | null) {
  const click = (selector: string) => page.locator(selector).first().dispatchEvent('click')
  if (id === 'hormigas') while (await page.locator('[data-leak=true]').count() > 0) await click('[data-leak=true]')
  else if (id === 'cuotas') await click('[data-best=true]')
  else if (id === 'escudos') for (let i = 0; i < 3; i++) await click('[data-testid=feria-escudo][data-right=true]')
  else if (id === 'llamadas') for (let i = 0; i < 2; i++) await click('[data-right=true]')
  else if (id === 'cajas') for (let i = 0; i < 4; i++) {
    const business = await page.getByTestId('feria-gasto').getAttribute('data-business')
    await page.keyboard.press(business === 'true' ? 'ArrowRight' : 'ArrowLeft')
  }
  // 'esperar' se gana sin tocar; 'alcancia' termina con el reloj
}

test('del menú a los módulos y a un puesto', async ({ page }) => {
  await page.goto('/')
  await page.click('body')
  await page.getByRole('button', { name: /Aprende Educación Financiera/ }).click()
  await expect(page.getByTestId('modulo')).toHaveCount(6)
  await page.getByText('El Buen Manejo de la Deuda').click()
  await expect(page.getByText('Cuidado con la cuota pequeña')).toBeVisible()
  await page.locator('#modulo-3').getByRole('link', { name: /Jugar este puesto/ }).click()
  await page.getByTestId('feria-empezar').click()
  await expect(page.getByTestId('feria')).toHaveAttribute('data-phase', 'juego', { timeout: 6000 })
  await play(page, 'cuotas')
  await expect(page.getByText('¡Foco encendido!')).toBeVisible()
  await page.getByTestId('feria-seguir-puesto').click()
  await expect(page.getByText('¡Toda la feria encendida!')).toBeVisible()
})

test('una vuelta completa a la feria', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/feria')
  await page.getByTestId('feria-empezar').click()
  const feria = page.getByTestId('feria')
  for (let i = 0; i < 7; i++) {
    await expect(feria).toHaveAttribute('data-phase', 'juego', { timeout: 6000 })
    // El juego tiene que llenar su espacio: sin altura, lo que se mueve no se ve
    const field = (await page.getByTestId('feria-cancha').boundingBox())!
    const game = (await page.locator('[data-testid=feria-cancha] > div > *').first().boundingBox())!
    expect(game.height).toBeGreaterThan(field.height * 0.85)
    await play(page, await feria.getAttribute('data-game'))
    await expect(feria).toHaveAttribute('data-phase', 'respuesta', { timeout: 20_000 })
    await page.getByTestId('feria-seguir-puesto').click()
  }
  await expect(page.getByTestId('feria-final')).toContainText(/6 de 7|Toda la feria/)
})
