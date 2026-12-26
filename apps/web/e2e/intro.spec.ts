import { test, expect } from '@playwright/test'

test('la introducción termina sobre el logo y deja el menú listo, una sola vez por apertura', async ({ page }) => {
  test.setTimeout(60_000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/')
  const intro = page.getByTestId('intro'), start = page.getByRole('button', { name: 'Nueva Partida' })
  await expect(intro).toBeVisible()
  await expect(start).toBeHidden()

  // El menú ya ocupa su lugar por debajo: el logo no se mueve cuando la introducción llega a él
  const logo = page.locator('h1 img')
  const place = await logo.boundingBox()
  await expect(start).toBeVisible({ timeout: 40_000 })
  await expect(intro).toHaveCount(0, { timeout: 10_000 })
  expect(await logo.boundingBox()).toEqual(place)
  expect(errors).toEqual([])

  // Al ir a otra pantalla y volver no se repite, pero se puede volver a ver desde el pie
  await page.getByRole('button', { name: /Logros/ }).click()
  await expect(page).toHaveURL(/achievements/)
  await page.goBack()
  await expect(start).toBeVisible({ timeout: 6000 })
  await expect(intro).toHaveCount(0)
  await page.getByRole('button', { name: 'Ver la introducción' }).click()
  await expect(intro).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(intro).toHaveCount(0)
  await expect(start).toBeVisible()
})

test('un toque salta la introducción', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('intro').click()
  await expect(page.getByTestId('intro')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Nueva Partida' })).toBeVisible()
})

test('con «reducir movimiento» no hay introducción', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Nueva Partida' })).toBeVisible({ timeout: 6000 })
  await expect(page.getByTestId('intro')).toHaveCount(0)
})

test('si falta una imagen de la introducción, el menú aparece igual', async ({ page }) => {
  await page.route('**/capas-intro.webp', r => r.abort())
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Nueva Partida' })).toBeVisible({ timeout: 8000 })
  await expect(page.getByTestId('intro')).toHaveCount(0)
})

test('quien abre la aplicación en otra pantalla no ve la introducción al ir al menú', async ({ page }) => {
  await page.goto('/achievements')
  await expect(page.getByText(/Mis Logros/)).toBeVisible()
  await page.evaluate(() => { history.pushState({}, '', '/'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(page.getByRole('button', { name: 'Nueva Partida' })).toBeVisible({ timeout: 6000 })
  await expect(page.getByTestId('intro')).toHaveCount(0)
})
